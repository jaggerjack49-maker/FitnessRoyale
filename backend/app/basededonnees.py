"""Base de données — la « mémoire » du backend.

DEUX MOTEURS SUPPORTÉS, choisis automatiquement :
- Par défaut (aucune variable d'environnement) : SQLite, un simple fichier
  (fitness_royale.db) — comportement inchangé pour le développement local
  et pour TOUS les tests automatisés (rapides, zéro dépendance réseau).
- Si `DATABASE_URL` est définie (hébergement — voir "Hébergement du
  backend" dans CLAUDE.md) : PostgreSQL, via psycopg. Pensé pour un Postgres
  gratuit externe (ex. Neon) couplé à un serveur web sans disque persistant
  (ex. Render gratuit) — décision du 20/08/2026 (Hafiz : hébergement
  gratuit, mais les comptes/perfs doivent survivre aux redémarrages).

DÉCISION DE CONCEPTION — pour que les 70+ fonctions de ce fichier n'aient
PAS à connaître le moteur utilisé, toute la différence est concentrée ici,
dans une poignée d'outils :
- `connexion()` ouvre le bon moteur et renvoie un objet `.execute(sql, params)`
  qui se comporte PAREIL des deux côtés (mêmes paramètres `?`, même accès
  `dict(ligne)` / `ligne["colonne"]`, même `.lastrowid`, même `.rowcount`).
- `ErreurIntegrite` remplace `sqlite3.IntegrityError` — le code appelant
  (main.py) n'a plus besoin de savoir quel moteur a levé l'erreur.
- Chaque requête continue de s'écrire avec `?` (comme avant) ; `_traduire()`
  la convertit en `%s` UNIQUEMENT si le moteur est Postgres.

⚠️ NON TESTÉ EN CONDITIONS RÉELLES CONTRE POSTGRES au moment de l'écriture
(pas de Docker/psql installé localement pour valider — même situation que
pour Fly.io en son temps). À valider une fois qu'un vrai `DATABASE_URL` Neon
est disponible. Le mode SQLite, lui, reste couvert par toute la suite de tests.
"""

import json
from datetime import datetime
import os
import sqlite3
import threading
from contextlib import contextmanager
from pathlib import Path

import psycopg
from psycopg.rows import dict_row

# DOSSIER DE DONNÉES (mode SQLite uniquement) : en local, le fichier vit dans
# backend/ comme avant. En hébergement SANS Postgres (ex. Fly.io avec un
# volume persistant), FITNESS_ROYALE_DATA_DIR pointe vers ce disque.
_DOSSIER_DONNEES = Path(os.environ.get("FITNESS_ROYALE_DATA_DIR") or (Path(__file__).parent.parent))
CHEMIN_DB = _DOSSIER_DONNEES / "fitness_royale.db"

# Le choix du moteur est relu À CHAQUE appel de connexion() (comme CHEMIN_DB),
# pour rester modifiable depuis les tests via une variable d'environnement.


def _moteur_actuel() -> str:
    return "postgres" if os.environ.get("DATABASE_URL") else "sqlite"


class ErreurIntegrite(Exception):
    """Une contrainte UNIQUE (ou autre contrainte d'intégrité) a été violée —
    même exception quel que soit le moteur, pour que main.py n'ait jamais à
    importer sqlite3 ni psycopg."""


def _traduire(sql: str) -> str:
    """SQLite utilise `?` comme paramètre, Postgres `%s` — une seule écriture
    de requête (toujours avec `?`) sert donc les deux moteurs."""
    return sql.replace("?", "%s") if _moteur_actuel() == "postgres" else sql


class _CurseurAdapte:
    """Enveloppe un vrai curseur (sqlite3 ou psycopg) pour que `.lastrowid`
    fonctionne PAREIL des deux côtés, à partir du `RETURNING id` ajouté aux
    requêtes (voir les fonctions creer_* plus bas). Tout le reste
    (`.fetchone()`, `.fetchall()`, `.rowcount`, l'itération...) est délégué
    tel quel : les deux moteurs suivent la même spec Python (DB-API 2.0).

    PIÈGE RÉSOLU : la ligne RETURNING doit être lue IMMÉDIATEMENT après
    l'exécution (voir _ConnexionAdaptee.execute ci-dessous), pas seulement
    quand `.lastrowid` est lu. Sur SQLite, un INSERT ... RETURNING laisse le
    curseur dans un état « statement en cours » tant que sa ligne n'est pas
    consommée — un commit() pendant ce temps échoue avec
    `OperationalError: cannot commit transaction - SQL statements in progress`."""

    def __init__(self, curseur, moteur, lastrowid_precalcule=None, a_returning=False):
        self._curseur = curseur
        self._moteur = moteur
        self._lastrowid_cache = lastrowid_precalcule
        self._a_returning = a_returning

    def __getattr__(self, nom):
        return getattr(self._curseur, nom)

    def __iter__(self):
        return iter(self._curseur)

    @property
    def lastrowid(self):
        if self._a_returning:
            return self._lastrowid_cache
        return self._curseur.lastrowid


class _ConnexionAdaptee:
    """Enveloppe sqlite3.Connection OU psycopg.Connection derrière la même
    interface `.execute(sql, params)` — la SEULE différence que le reste de
    ce fichier a besoin de connaître."""

    def __init__(self, conn, moteur):
        self._conn = conn
        self._moteur = moteur

    def execute(self, sql, params=()):
        sql_traduit = _traduire(sql)
        if self._moteur == "sqlite":
            try:
                curseur = self._conn.execute(sql_traduit, params)
            except sqlite3.IntegrityError as e:
                raise ErreurIntegrite(str(e)) from e
        else:
            curseur = self._conn.cursor()
            try:
                curseur.execute(sql_traduit, params)
            except psycopg.errors.UniqueViolation as e:
                raise ErreurIntegrite(str(e)) from e
        a_returning = "returning" in sql_traduit.lower()
        lastrowid_precalcule = None
        if a_returning:
            ligne = curseur.fetchone()
            lastrowid_precalcule = ligne["id"] if ligne else None
        return _CurseurAdapte(curseur, self._moteur, lastrowid_precalcule, a_returning)

    def commit(self):
        self._conn.commit()

    def rollback(self):
        self._conn.rollback()

    def close(self):
        self._conn.close()


# RÉSERVE DE CONNEXIONS POSTGRES (« pool ») — ajoutée le 25/08/2026.
#
# POURQUOI : ce fichier ouvre une connexion par appel de fonction
# (`with connexion() as conn:`). Sur SQLite c'est quasi gratuit (un fichier
# local), mais vers un Postgres DISTANT (Neon) chaque ouverture coûte une
# négociation réseau + TLS + authentification — mesuré à ~2,5 s en pratique.
# `lire_tous_les_joueurs()` ouvrant une connexion PAR JOUEUR, `GET /joueurs`
# mettait 15 s avec seulement 5 joueurs (et aurait empiré à chaque nouveau
# joueur) — bien au-delà du délai d'attente de l'app, d'où les « aborted »
# et les inscriptions qui aboutissaient côté serveur mais paraissaient
# échouer côté téléphone.
#
# La réserve garde quelques connexions OUVERTES et les prête à tour de rôle :
# on ne paie l'ouverture qu'une fois, pas à chaque requête.
# `max_size` reste petit — l'offre gratuite de Neon limite le nombre de
# connexions simultanées, et un seul petit serveur web les consomme.
_reserve_postgres = None
_verrou_reserve = threading.Lock()


def _obtenir_reserve():
    """Crée la réserve au PREMIER besoin (pas à l'import) — sinon les tests,
    qui tournent en SQLite, tenteraient de joindre un Postgres inexistant."""
    global _reserve_postgres
    if _reserve_postgres is None:
        with _verrou_reserve:
            if _reserve_postgres is None:  # re-test : un autre thread a pu la créer
                from psycopg_pool import ConnectionPool

                reserve = ConnectionPool(
                    os.environ["DATABASE_URL"],
                    min_size=1,
                    max_size=4,
                    kwargs={"row_factory": dict_row},
                    # ⚠️ LA CONNEXION GARDÉE EN RÉSERVE MEURT PENDANT LA NUIT
                    # (bug du 23/09/2026, mesuré : après 7 minutes sans
                    # requête, le PREMIER appel qui touche la base renvoyait
                    # une erreur 500 en moins d'une seconde, et le suivant
                    # passait). L'offre gratuite de Neon SUSPEND la base après
                    # quelques minutes : elle ferme les connexions de son
                    # côté, mais la réserve, elle, continuait de distribuer
                    # ces connexions MORTES sans le savoir.
                    # `check` vérifie chaque connexion (un simple SELECT 1)
                    # avant de la prêter : si elle est morte, la réserve la
                    # jette et en ouvre une neuve — ce qui réveille Neon au
                    # passage. Le coût est un aller-retour par emprunt,
                    # négligeable à côté d'un écran vide.
                    check=ConnectionPool.check_connection,
                    open=False,
                )
                reserve.open()
                _reserve_postgres = reserve
    return _reserve_postgres


@contextmanager
def connexion():
    """Ouvre une connexion à la base (les lignes se comportent comme des
    dictionnaires, quel que soit le moteur).

    Utiliser avec `with connexion() as conn:` — valide (commit) ou annule
    (rollback) automatiquement en sortant du bloc.

    SQLite : la connexion est ouverte puis FERMÉE à chaque fois (sinon le
    fichier reste verrouillé, surtout gênant sous Windows) — inchangé.
    Postgres : la connexion est EMPRUNTÉE à la réserve ci-dessus puis rendue,
    jamais fermée (voir le commentaire de `_obtenir_reserve`)."""
    moteur = _moteur_actuel()
    if moteur == "sqlite":
        conn_brute = sqlite3.connect(CHEMIN_DB)
        conn_brute.row_factory = sqlite3.Row
        conn_brute.execute("PRAGMA foreign_keys = ON")
        conn = _ConnexionAdaptee(conn_brute, moteur)
        try:
            yield conn
            conn.commit()
        except Exception:
            conn.rollback()
            raise
        finally:
            conn.close()
    else:
        # `.connection()` valide (commit) ou annule (rollback) tout seul en
        # sortant du bloc, puis rend la connexion à la réserve.
        with _obtenir_reserve().connection() as conn_brute:
            yield _ConnexionAdaptee(conn_brute, moteur)


@contextmanager
def _conn_ou_neuve(conn=None):
    """La connexion déjà ouverte qu'on me passe, sinon une neuve (13/11/2026).

    Sert à RÉUTILISER une seule connexion pour plusieurs lectures d'affilée
    (`donnees_entrainement`) : chaque emprunt à la réserve coûte un
    aller-retour de vérification vers la base distante."""
    if conn is not None:
        yield conn
    else:
        with connexion() as neuve:
            yield neuve


def base_repond() -> bool:
    """La BASE répond-elle vraiment ? (21/09 → 23/09/2026)

    `/sante` ne renvoyait qu'une constante : il prouvait que le serveur web
    était debout, PAS que Postgres l'était. Or sur l'offre gratuite, Neon
    SUSPEND sa base après quelques minutes sans requête, et la réveiller prend
    plusieurs secondes — pendant lesquelles l'app, elle, coupait ses appels au
    bout de 12 s et se croyait hors-ligne (voir CLAUDE.md, 23/09/2026).

    La requête la plus simple qui soit : si elle passe, toute la chaîne
    (serveur + réserve de connexions + base) est réveillée."""
    with connexion() as conn:
        conn.execute("SELECT 1").fetchone()
    return True


def _colonne_existe(conn, table: str, colonne: str) -> bool:
    if _moteur_actuel() == "sqlite":
        return any(ligne["name"] == colonne for ligne in conn.execute(f"PRAGMA table_info({table})"))
    lignes = conn.execute(
        "SELECT column_name FROM information_schema.columns WHERE table_name = ? AND column_name = ?",
        (table, colonne),
    ).fetchall()
    return len(lignes) > 0


def _table_existe(conn, table: str) -> bool:
    if _moteur_actuel() == "sqlite":
        return conn.execute(
            "SELECT name FROM sqlite_master WHERE type='table' AND name = ?", (table,)
        ).fetchone() is not None
    return conn.execute(
        "SELECT table_name FROM information_schema.tables WHERE table_name = ?", (table,)
    ).fetchone() is not None


def _migrer_schema_duels(conn):
    """Recrée duels/duel_rounds si l'ANCIEN schéma est détecté (sans colonne
    'code' — duels créés directement avec les 2 joueurs, sans code à partager).

    Base de dev, pas de vraies données à préserver : les duels de test
    existants sont perdus (voir décision dans CLAUDE.md)."""
    if _table_existe(conn, "duels") and not _colonne_existe(conn, "duels", "code"):
        conn.execute("DROP TABLE IF EXISTS duel_rounds")
        conn.execute("DROP TABLE IF EXISTS duels")


_TABLES_BASE = [
        """            CREATE TABLE IF NOT EXISTS joueurs (
                id     INTEGER PRIMARY KEY AUTOINCREMENT,
                pseudo TEXT NOT NULL UNIQUE,
                sexe   TEXT NOT NULL CHECK (sexe IN ('homme', 'femme')),
                poids  REAL NOT NULL,
                salle  TEXT,
                points INTEGER NOT NULL DEFAULT 0
            )""",
        """            CREATE TABLE IF NOT EXISTS performances (
                id        INTEGER PRIMARY KEY AUTOINCREMENT,
                joueur_id INTEGER NOT NULL REFERENCES joueurs(id) ON DELETE CASCADE,
                exercice  TEXT NOT NULL,
                valeur    REAL NOT NULL,
                statut    TEXT NOT NULL DEFAULT 'declare'
                          CHECK (statut IN ('declare', 'communaute', 'salle')),
                UNIQUE (joueur_id, exercice)  -- une seule perf (la meilleure) par exercice
            )""",
        """            -- Un duel BO3 en ligne : premier à 2 rounds gagnés (règles dans duels.py).
            -- Créé par le challenger seul (adversaire_id NULL, statut 'en_attente')
            -- avec un code à partager ; l'adversaire rejoint avec ce code
            -- (POST /duels/rejoindre), ce qui passe le duel en 'en_cours'.
            CREATE TABLE IF NOT EXISTS duels (
                id            INTEGER PRIMARY KEY AUTOINCREMENT,
                code          TEXT UNIQUE,
                challenger_id INTEGER NOT NULL REFERENCES joueurs(id) ON DELETE CASCADE,
                adversaire_id INTEGER REFERENCES joueurs(id) ON DELETE CASCADE,
                recompense    INTEGER NOT NULL DEFAULT 100,
                statut        TEXT NOT NULL DEFAULT 'en_attente'
                              CHECK (statut IN ('en_attente', 'en_cours', 'termine')),
                gagnant_id    INTEGER REFERENCES joueurs(id)
            )""",
        """            -- Les 3 rounds d'un duel (créés vides, remplis quand on les joue).
            -- {cote}_debut = horodatage où CE joueur a appuyé sur "je commence
            -- ma série" — sert à afficher un chrono en direct à l'adversaire
            -- (voir "Statut en direct des duels" dans CLAUDE.md). NULL tant
            -- qu'il n'a pas commencé son tour sur ce round.
            CREATE TABLE IF NOT EXISTS duel_rounds (
                id                INTEGER PRIMARY KEY AUTOINCREMENT,
                duel_id           INTEGER NOT NULL REFERENCES duels(id) ON DELETE CASCADE,
                numero            INTEGER NOT NULL CHECK (numero IN (1, 2, 3)),
                choisi_par        TEXT NOT NULL
                                  CHECK (choisi_par IN ('challenger', 'adversaire', 'ia')),
                exercice          TEXT,
                charge            REAL,
                reps_challenger   INTEGER,
                reps_adversaire   INTEGER,
                challenger_debut  TEXT,
                adversaire_debut  TEXT,
                UNIQUE (duel_id, numero)
            )""",
        """            -- Une séance d'entraînement (sert à valider les défis avec de VRAIES dates).
            CREATE TABLE IF NOT EXISTS seances (
                id        INTEGER PRIMARY KEY AUTOINCREMENT,
                joueur_id INTEGER NOT NULL REFERENCES joueurs(id) ON DELETE CASCADE,
                date      TEXT NOT NULL,   -- format 'AAAA-MM-JJ'
                minutes   INTEGER NOT NULL CHECK (minutes > 0)
            )""",
        """            -- Défis validés : un défi ne peut être validé qu'UNE fois par période.
            -- periode = '2026-07-19' (jour) ou '2026-S29' (semaine).
            CREATE TABLE IF NOT EXISTS defis_valides (
                id        INTEGER PRIMARY KEY AUTOINCREMENT,
                joueur_id INTEGER NOT NULL REFERENCES joueurs(id) ON DELETE CASCADE,
                type      TEXT NOT NULL CHECK (type IN ('jour', 'semaine')),
                periode   TEXT NOT NULL,
                points    INTEGER NOT NULL,
                titre     TEXT,
                UNIQUE (joueur_id, type, periode)
            )""",
        """            -- Une session = un token de connexion actif pour un joueur.
            -- Pas d'expiration pour l'instant (projet perso) ; se déconnecter
            -- supprime la ligne (voir supprimer_session).
            CREATE TABLE IF NOT EXISTS sessions (
                token     TEXT PRIMARY KEY,
                joueur_id INTEGER NOT NULL REFERENCES joueurs(id) ON DELETE CASCADE,
                cree_le   TEXT NOT NULL
            )""",
        """            -- Une preuve vidéo pour une perf : en attente d'un vote de la
            -- communauté (voir videos.py pour la règle de décision).
            CREATE TABLE IF NOT EXISTS preuves_video (
                id        INTEGER PRIMARY KEY AUTOINCREMENT,
                joueur_id INTEGER NOT NULL REFERENCES joueurs(id) ON DELETE CASCADE,
                exercice  TEXT NOT NULL,
                fichier   TEXT NOT NULL,
                statut    TEXT NOT NULL DEFAULT 'en_attente'
                          CHECK (statut IN ('en_attente', 'validee', 'refusee')),
                cree_le   TEXT NOT NULL
            )""",
        """            -- Le vote d'un autre joueur sur une preuve vidéo.
            CREATE TABLE IF NOT EXISTS votes_video (
                id        INTEGER PRIMARY KEY AUTOINCREMENT,
                video_id  INTEGER NOT NULL REFERENCES preuves_video(id) ON DELETE CASCADE,
                votant_id INTEGER NOT NULL REFERENCES joueurs(id) ON DELETE CASCADE,
                valide    INTEGER NOT NULL,
                UNIQUE (video_id, votant_id)
            )""",
        """            -- Chat de clan : un message posté dans le clan d'une SALLE.
            -- Réservé aux membres (joueur.salle == salle du message).
            CREATE TABLE IF NOT EXISTS messages_clan (
                id        INTEGER PRIMARY KEY AUTOINCREMENT,
                salle     TEXT NOT NULL,
                joueur_id INTEGER NOT NULL REFERENCES joueurs(id) ON DELETE CASCADE,
                texte     TEXT NOT NULL,
                cree_le   TEXT NOT NULL
            )""",
        """            -- Section "Entraînement" — INDÉPENDANTE du barème Fitness Royale (aucun lien
            -- avec la table performances). Un programme = une liste d'exercices
            -- en texte libre, avec un objectif séries x reps pour chacun.
            CREATE TABLE IF NOT EXISTS programmes (
                id        INTEGER PRIMARY KEY AUTOINCREMENT,
                joueur_id INTEGER NOT NULL REFERENCES joueurs(id) ON DELETE CASCADE,
                nom       TEXT NOT NULL,
                cree_le   TEXT NOT NULL
            )""",
        """            CREATE TABLE IF NOT EXISTS programme_exercices (
                id            INTEGER PRIMARY KEY AUTOINCREMENT,
                programme_id  INTEGER NOT NULL REFERENCES programmes(id) ON DELETE CASCADE,
                exercice      TEXT NOT NULL,
                ordre         INTEGER NOT NULL,
                series_cibles INTEGER NOT NULL,
                reps_cibles   INTEGER NOT NULL
            )""",
        """            -- Une séance loggée (le "workout log") — éventuellement liée à un
            -- programme, mais programme_id peut être NULL (séance libre).
            CREATE TABLE IF NOT EXISTS entrainements (
                id           INTEGER PRIMARY KEY AUTOINCREMENT,
                joueur_id    INTEGER NOT NULL REFERENCES joueurs(id) ON DELETE CASCADE,
                programme_id INTEGER REFERENCES programmes(id) ON DELETE SET NULL,
                date         TEXT NOT NULL,
                cree_le      TEXT NOT NULL
            )""",
        """            -- Chaque série réellement effectuée pendant un entraînement loggé.
            CREATE TABLE IF NOT EXISTS series_journal (
                id              INTEGER PRIMARY KEY AUTOINCREMENT,
                entrainement_id INTEGER NOT NULL REFERENCES entrainements(id) ON DELETE CASCADE,
                exercice        TEXT NOT NULL,
                numero_serie    INTEGER NOT NULL,
                reps            INTEGER NOT NULL,
                poids           REAL NOT NULL
            )""",
        """            -- Validation SANS VIDÉO n°1 : code à partager avec un partenaire de
            -- salle PRÉSENT au moment de la perf (comme le code des duels en
            -- ligne). Le partenaire saisit le code sur SON téléphone -> la perf
            -- passe en "salle". Un code = une seule perf, usage unique.
            CREATE TABLE IF NOT EXISTS codes_validation (
                id        INTEGER PRIMARY KEY AUTOINCREMENT,
                joueur_id INTEGER NOT NULL REFERENCES joueurs(id) ON DELETE CASCADE,
                exercice  TEXT NOT NULL,
                code      TEXT NOT NULL UNIQUE,
                statut    TEXT NOT NULL DEFAULT 'en_attente' CHECK (statut IN ('en_attente', 'validee')),
                cree_le   TEXT NOT NULL
            )""",
        """            -- Validation SANS VIDÉO n°2 : vote communauté sur une perf DÉCLARÉE
            -- (sans preuve jointe) -- même règle "premier vote décide" que pour
            -- les vidéos, mais sur la seule confiance. UNIQUE empêche un même
            -- votant de voter deux fois sur la même perf tant qu'elle est en attente.
            CREATE TABLE IF NOT EXISTS votes_perf_declaree (
                id        INTEGER PRIMARY KEY AUTOINCREMENT,
                joueur_id INTEGER NOT NULL REFERENCES joueurs(id) ON DELETE CASCADE,
                exercice  TEXT NOT NULL,
                votant_id INTEGER NOT NULL REFERENCES joueurs(id) ON DELETE CASCADE,
                valide    INTEGER NOT NULL,
                UNIQUE (joueur_id, exercice, votant_id)
            )""",
    ]


def _executer_creation_table(conn, sql):
    """Exécute un CREATE TABLE en traduisant `INTEGER PRIMARY KEY
    AUTOINCREMENT` (syntaxe SQLite) en `SERIAL PRIMARY KEY` (Postgres) si
    besoin -- seule différence de dialecte entre les deux moteurs sur ces
    définitions de table, donc une simple substitution de texte suffit.
    BUG CORRIGÉ (25/08/2026, trouvé en déployant sur Render+Neon) : les
    tables ajoutées à `initialiser()` APRÈS coup (cycles, planning...)
    exécutaient leur CREATE TABLE brut, sans passer par cette traduction
    -- ça plantait sur Postgres avec `syntax error at or near
    "AUTOINCREMENT"`. Toute nouvelle table doit passer par cette fonction
    (ou vivre dans `_TABLES_BASE`), jamais par un `conn.execute()` direct."""
    if _moteur_actuel() == "postgres":
        sql = sql.replace("INTEGER PRIMARY KEY AUTOINCREMENT", "SERIAL PRIMARY KEY")
    conn.execute(sql)


def _executer_tables_base(conn):
    """Crée les 16 tables du schéma initial, une par une (portable SQLite/
    Postgres — `executescript()` n'existe que sur SQLite)."""
    for statement in _TABLES_BASE:
        _executer_creation_table(conn, statement)


def initialiser():
    """Crée les tables si elles n'existent pas. Appelé au démarrage du serveur."""
    with connexion() as conn:
        _migrer_schema_duels(conn)
        _executer_tables_base(conn)
        # Migration : ajoute la colonne mot de passe si la base existait déjà avant
        # (impossible d'ajouter une colonne via CREATE TABLE IF NOT EXISTS).
        if not _colonne_existe(conn, "joueurs", "mot_de_passe_hash"):
            conn.execute("ALTER TABLE joueurs ADD COLUMN mot_de_passe_hash TEXT")
        # Migration : ajoute les colonnes de chrono en direct si la base existait déjà.
        if not _colonne_existe(conn, "duel_rounds", "challenger_debut"):
            conn.execute("ALTER TABLE duel_rounds ADD COLUMN challenger_debut TEXT")
        if not _colonne_existe(conn, "duel_rounds", "adversaire_debut"):
            conn.execute("ALTER TABLE duel_rounds ADD COLUMN adversaire_debut TEXT")
        # Migration : le CODE DE SECOURS pour "mot de passe oublié" — haché
        # comme un mot de passe (jamais stocké en clair), usage unique.
        if not _colonne_existe(conn, "joueurs", "code_recuperation_hash"):
            conn.execute("ALTER TABLE joueurs ADD COLUMN code_recuperation_hash TEXT")
        # Migration : compte ADMINISTRATEUR (mode test). 0 = joueur normal.
        # Ne s'active JAMAIS depuis l'app — uniquement à la main en base
        # (voir "Mode test" dans CLAUDE.md), pour qu'un joueur ne puisse pas
        # se l'accorder tout seul.
        if not _colonne_existe(conn, "joueurs", "admin"):
            conn.execute("ALTER TABLE joueurs ADD COLUMN admin INTEGER NOT NULL DEFAULT 0")
        # Migration : marque les joueurs CRÉÉS PAR LE MODE TEST, pour pouvoir
        # tous les supprimer d'un coup sans toucher aux vrais comptes.
        if not _colonne_existe(conn, "joueurs", "est_test"):
            conn.execute("ALTER TABLE joueurs ADD COLUMN est_test INTEGER NOT NULL DEFAULT 0")
        # Migration : les JOURS de la semaine d'un programme d'entraînement
        # (texte JSON, ex. '["lundi", "jeudi"]' — NULL si aucun jour choisi).
        if not _colonne_existe(conn, "programmes", "jours"):
            conn.execute("ALTER TABLE programmes ADD COLUMN jours TEXT")
        # Migration : programme planifié sur PLUSIEURS SEMAINES (calendrier).
        # duree_semaines = NULL -> programme permanent, sans fin prévue.
        # date_debut ('AAAA-MM-JJ') = NULL -> pas encore planifié dans le temps.
        if not _colonne_existe(conn, "programmes", "duree_semaines"):
            conn.execute("ALTER TABLE programmes ADD COLUMN duree_semaines INTEGER")
        if not _colonne_existe(conn, "programmes", "date_debut"):
            conn.execute("ALTER TABLE programmes ADD COLUMN date_debut TEXT")
        # LA CLÉ LOCALE D'UNE SÉANCE (08/11/2026) — l'identifiant « local-… »
        # que l'app donne à une séance terminée. Il sert à reconnaître une
        # séance DÉJÀ REÇUE quand l'app la renvoie (réponse perdue en route,
        # délai dépassé) : sans elle, chaque renvoi créait un doublon.
        # NULL pour toutes les séances d'avant : comportement inchangé.
        if not _colonne_existe(conn, "entrainements", "cle_locale"):
            conn.execute("ALTER TABLE entrainements ADD COLUMN cle_locale TEXT")
        # La DURÉE RÉELLE d'une séance, en minutes (10/11/2026), mesurée par le
        # chrono de l'app. NULL pour une séance d'avant, ou dont la durée n'a
        # pas pu être mesurée honnêtement (voir src/logic/seanceLibre.js).
        if not _colonne_existe(conn, "entrainements", "duree_minutes"):
            conn.execute("ALTER TABLE entrainements ADD COLUMN duree_minutes INTEGER")
        # LES NOTES D'UN EXERCICE PENDANT LA SÉANCE (03/12/2026, demande de
        # Hafiz : « l'ajout de notes sur l'exercice pendant la séance »).
        # Une note par exercice et par séance (« siège cran 4 », « épaule
        # gauche sensible »). Une TABLE plutôt qu'un JSON dans `entrainements` :
        # le NOM de l'exercice est son identifiant, et il faut pouvoir le
        # renommer partout (`renommer_exercice_partout`) d'un simple UPDATE.
        _executer_creation_table(conn, """
            CREATE TABLE IF NOT EXISTS notes_seance (
                id INTEGER PRIMARY KEY AUTOINCREMENT,
                entrainement_id INTEGER NOT NULL REFERENCES entrainements(id) ON DELETE CASCADE,
                exercice TEXT NOT NULL,
                note TEXT NOT NULL,
                UNIQUE (entrainement_id, exercice)
            )
        """)
        # Le RIR RESSENTI d'une série (11/11/2026, demande de Hafiz : « noter
        # l'effort ressenti pendant la série via le RIR »). Facultatif : NULL
        # quand on ne l'a pas noté. À ne pas confondre avec `rir_cible` de
        # `programme_exercices`, qui est l'effort VISÉ par le programme.
        if not _colonne_existe(conn, "series_journal", "rir"):
            conn.execute("ALTER TABLE series_journal ADD COLUMN rir INTEGER")
        # LE TABLEAU DE PROGRESSION (04/10/2026) — trois ajouts, tous additifs.
        # 1) Une FOURCHETTE de reps (« 5 - 10 ») : `reps_cibles` reste le bas,
        #    `reps_cibles_max` le haut. NULL = objectif simple, comportement
        #    strictement inchangé pour tous les programmes existants.
        if not _colonne_existe(conn, "programme_exercices", "reps_cibles_max"):
            conn.execute("ALTER TABLE programme_exercices ADD COLUMN reps_cibles_max INTEGER")
        # REPOS ET EFFORT VISÉ par exercice (08/11/2026) : deux colonnes
        # facultatives. NULL = pas fixé, comportement inchangé pour tous les
        # programmes existants.
        if not _colonne_existe(conn, "programme_exercices", "repos_secondes"):
            conn.execute("ALTER TABLE programme_exercices ADD COLUMN repos_secondes INTEGER")
        if not _colonne_existe(conn, "programme_exercices", "rir_cible"):
            conn.execute("ALTER TABLE programme_exercices ADD COLUMN rir_cible INTEGER")
        # 2) La séance isolée peut finir par une semaine de DÉCHARGE.
        if not _colonne_existe(conn, "programmes", "avec_deload"):
            conn.execute("ALTER TABLE programmes ADD COLUMN avec_deload INTEGER DEFAULT 0")
        # CYCLE = un programme COMPLET sur la semaine (ex. « Mon PPL ») : il
        # groupe plusieurs SÉANCES, une par jour travaillé, chacune avec ses
        # propres exercices. Une séance est un `programme` classique portant le
        # jour concerné (jours = ["mardi"]) — le cycle ne fait que les
        # rassembler sous un même nom, pour pouvoir le poser d'un coup dans le
        # calendrier (tous ses jours se remplissent automatiquement).
        _executer_creation_table(conn, """
            CREATE TABLE IF NOT EXISTS cycles (
                id        INTEGER PRIMARY KEY AUTOINCREMENT,
                joueur_id INTEGER NOT NULL REFERENCES joueurs(id) ON DELETE CASCADE,
                nom       TEXT NOT NULL,
                cree_le   TEXT NOT NULL
            )
        """)
        # 3) Les réglages du BLOC, sur le programme complet : combien de
        #    semaines, et faut-il finir par une décharge. Sans ça, le tableau
        #    repartait à 4 semaines sans décharge à chaque ouverture.
        if not _colonne_existe(conn, "cycles", "duree_semaines"):
            conn.execute("ALTER TABLE cycles ADD COLUMN duree_semaines INTEGER")
        if not _colonne_existe(conn, "cycles", "avec_deload"):
            conn.execute("ALTER TABLE cycles ADD COLUMN avec_deload INTEGER DEFAULT 0")
        # DÉMARRER UN BLOC = poser une DATE DE DÉBUT sur le programme complet.
        # `programmes` avait déjà la sienne (planification au calendrier) ;
        # `cycles` en manquait, or c'est le cycle qu'on démarre comme un bloc.
        if not _colonne_existe(conn, "cycles", "date_debut"):
            conn.execute("ALTER TABLE cycles ADD COLUMN date_debut TEXT")
        # LES CASES CORRIGÉES À LA MAIN (« l'app propose, je corrige »).
        # Une case = (la SÉANCE, l'exercice, la semaine). `semaine` est du
        # TEXTE parce que la colonne de décharge porte la clé 'decharge' à
        # côté de '1', '2'… — un entier n'aurait pas pu la nommer.
        # ⚠️ Le NOM de l'exercice est la clé ici aussi : `renommer_exercice_partout`
        # traite donc cette table (voir « Le NOM d'un exercice est son identifiant »).
        _executer_creation_table(conn, """
            CREATE TABLE IF NOT EXISTS cibles_semaine (
                id            INTEGER PRIMARY KEY AUTOINCREMENT,
                joueur_id     INTEGER NOT NULL REFERENCES joueurs(id) ON DELETE CASCADE,
                programme_id  INTEGER NOT NULL REFERENCES programmes(id) ON DELETE CASCADE,
                exercice      TEXT NOT NULL,
                semaine       TEXT NOT NULL,
                series        INTEGER,
                reps          INTEGER,
                poids         REAL,
                UNIQUE (programme_id, exercice, semaine)
            )
        """)
        # D'OÙ VIENT CETTE CASE ? 'plan' = écrite par l'app au démarrage du
        # bloc (ou par un recalcul de la suite) ; 'manuel' = corrigée à la main.
        # ⚠️ LA DISTINCTION EST INDISPENSABLE depuis que démarrer un bloc FIGE
        # tout le tableau : sans elle, toutes les cases seraient « corrigées à
        # la main » et un recalcul de la suite écraserait les vraies
        # corrections de Hafiz. Les lignes écrites AVANT cette colonne étaient
        # toutes des corrections manuelles, d'où ce DEFAULT.
        if not _colonne_existe(conn, "cibles_semaine", "origine"):
            conn.execute(
                "ALTER TABLE cibles_semaine ADD COLUMN origine TEXT DEFAULT 'manuel'")
        _executer_creation_table(conn, """
            CREATE TABLE IF NOT EXISTS cycle_programmes (
                id           INTEGER PRIMARY KEY AUTOINCREMENT,
                cycle_id     INTEGER NOT NULL REFERENCES cycles(id) ON DELETE CASCADE,
                programme_id INTEGER NOT NULL REFERENCES programmes(id) ON DELETE CASCADE,
                UNIQUE (cycle_id, programme_id)
            )
        """)
        # VOLUME par GROUPE MUSCULAIRE : combien de SÉRIES par semaine je veux
        # faire sur chaque « body part » (ex. Pectoraux : 12). Le comptage des
        # séries réellement faites se calcule côté app à partir des séances
        # loggées — seul l'OBJECTIF est stocké ici.
        _executer_creation_table(conn, """
            CREATE TABLE IF NOT EXISTS objectifs_series (
                id            INTEGER PRIMARY KEY AUTOINCREMENT,
                joueur_id     INTEGER NOT NULL REFERENCES joueurs(id) ON DELETE CASCADE,
                groupe        TEXT NOT NULL,
                series_cibles INTEGER NOT NULL CHECK (series_cibles > 0),
                UNIQUE (joueur_id, groupe)
            )
        """)
        # Les exercices étant en TEXTE LIBRE, l'app devine leur groupe
        # musculaire par mots-clés. Cette table garde les CORRECTIONS de
        # l'utilisateur (ex. « Mon exo bizarre » -> Dos), qui priment.
        # COMMENT CET EXERCICE DOIT-IL PROGRESSER ? (24/09/2026)
        # `modes` = les axes autorisés, en JSON : ["series"], ["reps","poids"]…
        # Rangé PAR EXERCICE (et non par programme) : c'est le mouvement qui
        # progresse, quel que soit le programme où on le croise — même logique
        # que `groupes_exercices`. Le NOM est la clé (voir « Le NOM d'un
        # exercice est son identifiant »), donc `renommer_exercice_partout`
        # doit traiter cette table aussi.
        _executer_creation_table(conn, """
            CREATE TABLE IF NOT EXISTS progressions_exercices (
                id INTEGER PRIMARY KEY AUTOINCREMENT,
                joueur_id INTEGER NOT NULL REFERENCES joueurs(id) ON DELETE CASCADE,
                exercice TEXT NOT NULL,
                modes TEXT NOT NULL,
                UNIQUE (joueur_id, exercice)
            )
        """)

        _executer_creation_table(conn, """
            CREATE TABLE IF NOT EXISTS groupes_exercices (
                id        INTEGER PRIMARY KEY AUTOINCREMENT,
                joueur_id INTEGER NOT NULL REFERENCES joueurs(id) ON DELETE CASCADE,
                exercice  TEXT NOT NULL,
                groupe    TEXT NOT NULL,
                UNIQUE (joueur_id, exercice)
            )
        """)
        # UN EXERCICE DANS PLUSIEURS GROUPES (15/11/2026) : les groupes AJOUTÉS
        # au principal, en JSON (« ["Triceps"] »). NULL = aucun. Le principal
        # reste dans `groupe` : un ancien APK, qui ne lit que lui, continue de
        # fonctionner comme avant.
        if not _colonne_existe(conn, "groupes_exercices", "groupes_en_plus"):
            conn.execute("ALTER TABLE groupes_exercices ADD COLUMN groupes_en_plus TEXT")
        # PLANNING par DATE PRÉCISE (calendrier interactif) : « le 2026-08-21,
        # je fais le programme X ». Complète les jours RÉCURRENTS d'un programme
        # (colonne jours ci-dessus) — les deux se cumulent à l'affichage.
        # Les PROGRAMMES PARTAGÉS : ceux que l'admin met à disposition.
        # Ils ne sont PAS publics (correction du 02/09/2026, demande de
        # Hafiz : « je ne veux pas que tout le monde voie le programme »).
        # On ne les découvre qu'avec un CODE à partager — même principe que
        # les codes de duel et de validation de perf, et le code est même
        # produit par la même fonction (`regles_duels.generer_code`).
        # DIFFÉRENCE IMPORTANTE avec ces deux-là : ce code n'est PAS à usage
        # unique. Il est fait pour être donné à plusieurs personnes, et sert
        # tant que l'admin ne le retire pas.
        # Un joueur ne peut que LIRE le programme puis s'en faire une copie
        # personnelle — jamais modifier l'original.
        #
        # DÉCISION : le contenu (les séances, leurs jours, leurs exercices)
        # est stocké en JSON dans UNE colonne, au lieu de deux tables liées
        # comme les cycles d'un joueur. Un programme officiel n'est pas un
        # objet vivant : personne ne le modifie séance par séance, on le
        # publie et on le copie. C'est exactement la même forme que les
        # modèles standards côté app (src/data/programmesStandards.js), donc
        # l'app les affiche avec le même code, sans conversion.
        _executer_creation_table(conn, """
            CREATE TABLE IF NOT EXISTS programmes_officiels (
                id          INTEGER PRIMARY KEY AUTOINCREMENT,
                code        TEXT UNIQUE,
                nom         TEXT NOT NULL,
                description TEXT NOT NULL DEFAULT '',
                contenu     TEXT NOT NULL,   -- JSON [{nom, jours, exercices}]
                auteur_id   INTEGER REFERENCES joueurs(id) ON DELETE SET NULL,
                cree_le     TEXT NOT NULL
            )
        """)
        # Migration : le CODE de partage, pour les bases où la table
        # programmes_officiels existait déjà sans lui (elle est née la veille,
        # quand le catalogue était encore public). Un programme publié avant
        # n'a donc pas de code et n'est plus accessible à personne — c'est
        # exactement le comportement voulu : rien ne doit rester visible sans
        # code. À placer APRÈS la création de la table, sinon on tenterait
        # d'ALTER une table qui n'existe pas encore sur une base neuve.
        if not _colonne_existe(conn, "programmes_officiels", "code"):
            conn.execute("ALTER TABLE programmes_officiels ADD COLUMN code TEXT")

        _executer_creation_table(conn, """
            CREATE TABLE IF NOT EXISTS planning (
                id           INTEGER PRIMARY KEY AUTOINCREMENT,
                joueur_id    INTEGER NOT NULL REFERENCES joueurs(id) ON DELETE CASCADE,
                date         TEXT NOT NULL,   -- 'AAAA-MM-JJ'
                programme_id INTEGER NOT NULL REFERENCES programmes(id) ON DELETE CASCADE,
                UNIQUE (joueur_id, date, programme_id)
            )
        """)

        # ---- Nutrition (18/09/2026) : journal des repas, objectif du jour,
        # et compteur d'analyses photo (voir app/nutrition.py). La PHOTO n'est
        # jamais gardée : seul le résultat chiffré l'est, dans `repas`.
        _executer_creation_table(conn, """
            CREATE TABLE IF NOT EXISTS repas (
                id        INTEGER PRIMARY KEY AUTOINCREMENT,
                joueur_id INTEGER NOT NULL REFERENCES joueurs(id) ON DELETE CASCADE,
                date      TEXT NOT NULL,   -- 'AAAA-MM-JJ', le jour du joueur
                cree_le   TEXT NOT NULL,
                nom       TEXT NOT NULL,
                source    TEXT NOT NULL CHECK (source IN ('photo', 'manuel')),
                aliments  TEXT NOT NULL,   -- liste JSON [{nom, portion, grammes, kcal, ...}]
                kcal      INTEGER NOT NULL,
                proteines REAL NOT NULL,
                glucides  REAL NOT NULL,
                lipides   REAL NOT NULL
            )
        """)
        _executer_creation_table(conn, """
            CREATE TABLE IF NOT EXISTS objectifs_nutrition (
                joueur_id INTEGER PRIMARY KEY REFERENCES joueurs(id) ON DELETE CASCADE,
                kcal      INTEGER,
                proteines INTEGER
            )
        """)
        # Objectifs de GLUCIDES et de LIPIDES (11/11/2026, demande de Hafiz) :
        # migration additive, NULL = pas d'objectif (comme kcal et protéines).
        for colonne in ("glucides", "lipides"):
            if not _colonne_existe(conn, "objectifs_nutrition", colonne):
                conn.execute(f"ALTER TABLE objectifs_nutrition ADD COLUMN {colonne} INTEGER")
        # Une ligne par photo ENVOYÉE à l'IA (qu'elle aboutisse ou non) : c'est
        # ce qui coûte de l'argent, donc ce qui est plafonné par jour.
        _executer_creation_table(conn, """
            CREATE TABLE IF NOT EXISTS analyses_nutrition (
                id        INTEGER PRIMARY KEY AUTOINCREMENT,
                joueur_id INTEGER NOT NULL REFERENCES joueurs(id) ON DELETE CASCADE,
                date      TEXT NOT NULL,
                cree_le   TEXT NOT NULL
            )
        """)

        # ---- Bilan des duels (13/11/2026) : victoires et défaites RÉELLES.
        # Un duel EN DIRECT (un seul téléphone, pass-and-play) n'existait que
        # dans la mémoire de l'app : il disparaissait au rafraîchissement
        # suivant, ses points avec. On le garde ici. `rounds` = liste JSON
        # [{exercice, charge, choisiPar, mesReps, sesReps}], du point de vue
        # du joueur qui a enregistré le duel.
        _executer_creation_table(conn, """
            CREATE TABLE IF NOT EXISTS duels_direct (
                id         INTEGER PRIMARY KEY AUTOINCREMENT,
                joueur_id  INTEGER NOT NULL REFERENCES joueurs(id) ON DELETE CASCADE,
                adversaire TEXT NOT NULL,
                gagne      INTEGER NOT NULL,
                recompense INTEGER NOT NULL DEFAULT 0,
                rounds     TEXT NOT NULL,
                cree_le    TEXT NOT NULL
            )
        """)
        # Un duel EN LIGNE n'avait pas de date : impossible de le ranger avec
        # les duels en direct dans un seul historique. Les duels d'avant
        # gardent NULL (ils passent en fin de liste).
        if not _colonne_existe(conn, "duels", "cree_le"):
            conn.execute("ALTER TABLE duels ADD COLUMN cree_le TEXT")
        # ---- COACHING (15/11/2026) : les demandes venues du SITE WEB.
        # Ce ne sont PAS des joueurs : la personne qui remplit le formulaire
        # n'a pas de compte — c'est justement le but, elle en est encore à
        # demander un coaching. D'où une table à part, sans `joueur_id`.
        # `contact` est un e-mail OU un téléphone, tel qu'il a été saisi. Il
        # sert à reconnaître une demande en double, donc toute comparaison
        # passe par LOWER(TRIM(...)), jamais par une égalité brute : c'est la
        # leçon déjà payée quatre fois (nom d'exercice, salle, pseudo).
        _executer_creation_table(conn, """
            CREATE TABLE IF NOT EXISTS demandes_coaching (
                id                INTEGER PRIMARY KEY AUTOINCREMENT,
                cree_le           TEXT NOT NULL,
                prenom            TEXT NOT NULL,
                contact           TEXT NOT NULL,
                objectif          TEXT NOT NULL,
                niveau            TEXT NOT NULL,
                jours_par_semaine INTEGER NOT NULL,
                materiel          TEXT NOT NULL,
                formule           TEXT,
                age               INTEGER,
                poids             REAL,
                taille            INTEGER,
                limitations       TEXT,
                message           TEXT,
                statut            TEXT NOT NULL DEFAULT 'nouvelle'
            )
        """)



# ----- Bilan et historique des duels (13/11/2026) -----

def enregistrer_duel_direct(joueur_id: int, adversaire: str, gagne: bool,
                            recompense: int, rounds: list, cree_le: str) -> int:
    """Range un duel en direct terminé et crédite ses points s'il est gagné —
    en UNE transaction : pas de victoire sans ses points, ni l'inverse."""
    with connexion() as conn:
        curseur = conn.execute(
            "INSERT INTO duels_direct (joueur_id, adversaire, gagne, recompense, rounds, cree_le) "
            "VALUES (?, ?, ?, ?, ?, ?) RETURNING id",
            (joueur_id, adversaire, 1 if gagne else 0, recompense,
             json.dumps(rounds, ensure_ascii=False), cree_le),
        )
        if gagne and recompense:
            conn.execute("UPDATE joueurs SET points = points + ? WHERE id = ?",
                         (recompense, joueur_id))
        return curseur.lastrowid


def stats_duels(joueur_id: int, conn=None) -> dict:
    """Victoires et défaites : duels EN LIGNE terminés + duels EN DIRECT.

    Recalculé à chaque lecture, comme l'XP : aucun compteur à tenir à jour,
    donc rien qui puisse se désynchroniser. Un duel en ligne pas encore fini
    ne compte ni pour l'un ni pour l'autre. DEUX requêtes, une connexion."""
    with _conn_ou_neuve(conn) as c:
        en_ligne = c.execute(
            "SELECT "
            "  COALESCE(SUM(CASE WHEN gagnant_id = ? THEN 1 ELSE 0 END), 0) AS victoires, "
            "  COALESCE(SUM(CASE WHEN gagnant_id <> ? THEN 1 ELSE 0 END), 0) AS defaites "
            "FROM duels WHERE statut = 'termine' AND gagnant_id IS NOT NULL "
            "AND (challenger_id = ? OR adversaire_id = ?)",
            (joueur_id, joueur_id, joueur_id, joueur_id),
        ).fetchone()
        en_direct = c.execute(
            "SELECT "
            "  COALESCE(SUM(CASE WHEN gagne = 1 THEN 1 ELSE 0 END), 0) AS victoires, "
            "  COALESCE(SUM(CASE WHEN gagne = 0 THEN 1 ELSE 0 END), 0) AS defaites "
            "FROM duels_direct WHERE joueur_id = ?",
            (joueur_id,),
        ).fetchone()
    return {
        "victoires": int(en_ligne["victoires"]) + int(en_direct["victoires"]),
        "defaites": int(en_ligne["defaites"]) + int(en_direct["defaites"]),
    }


_CHOIX_VU_PAR = {
    # (qui a choisi l'exercice, de quel côté je suis) → libellé de CarteDuel
    ("challenger", "challenger"): "moi", ("adversaire", "challenger"): "lui",
    ("challenger", "adversaire"): "lui", ("adversaire", "adversaire"): "moi",
}


def historique_duels(joueur_id: int, limite: int = 30) -> list:
    """Mes duels, en ligne ET en direct, du plus récent au plus ancien, dans
    la forme qu'affiche l'app (`CarteDuel`) : {id, type, adversaire, statut
    ('gagné' | 'perdu' | 'en cours'), recompense, quand, rounds:[{exercice,
    charge, choisiPar ('moi'|'lui'|'ia'), mesReps, sesReps}]}.

    Un duel en ligne est raconté DE MON CÔTÉ : « mes reps » sont celles du
    challenger si je l'ai créé, de l'adversaire sinon. Seuls les rounds
    réellement joués (les deux scores connus) sont gardés. Un duel en attente
    d'adversaire n'est pas encore un duel : il n'y figure pas.

    QUATRE requêtes sur UNE connexion, quel que soit le nombre de duels (le
    motif N+1 a déjà vidé l'écran Entraînement le 23/09/2026)."""
    duels = []
    with connexion() as conn:
        lignes = [dict(r) for r in conn.execute(
            "SELECT d.*, jc.pseudo AS pseudo_challenger, ja.pseudo AS pseudo_adversaire "
            "FROM duels d "
            "JOIN joueurs jc ON jc.id = d.challenger_id "
            "LEFT JOIN joueurs ja ON ja.id = d.adversaire_id "
            "WHERE (d.challenger_id = ? OR d.adversaire_id = ?) AND d.statut <> 'en_attente' "
            "ORDER BY d.id DESC LIMIT ?",
            (joueur_id, joueur_id, limite),
        )]
        rounds_par_duel = {}
        if lignes:
            ids = [l["id"] for l in lignes]
            for r in conn.execute(
                "SELECT duel_id, numero, choisi_par, exercice, charge, reps_challenger, "
                f"reps_adversaire FROM duel_rounds WHERE duel_id IN ({_marques(len(ids))}) "
                "ORDER BY numero",
                tuple(ids),
            ):
                rounds_par_duel.setdefault(r["duel_id"], []).append(dict(r))
        for l in lignes:
            cote = "challenger" if l["challenger_id"] == joueur_id else "adversaire"
            autre = "adversaire" if cote == "challenger" else "challenger"
            rounds = []
            for r in rounds_par_duel.get(l["id"], []):
                if r["reps_challenger"] is None or r["reps_adversaire"] is None:
                    continue
                rounds.append({
                    "exercice": r["exercice"],
                    "charge": r["charge"],
                    "choisiPar": "ia" if r["choisi_par"] == "ia"
                                 else _CHOIX_VU_PAR[(r["choisi_par"], cote)],
                    "mesReps": r[f"reps_{cote}"],
                    "sesReps": r[f"reps_{autre}"],
                })
            if l["statut"] == "termine":
                statut = "gagné" if l["gagnant_id"] == joueur_id else "perdu"
            else:
                statut = "en cours"
            duels.append({
                "id": f"ligne-{l['id']}",
                "type": "en_ligne",
                "adversaire": l[f"pseudo_{autre}"] or "?",
                "statut": statut,
                "recompense": l["recompense"],
                "quand": l.get("cree_le"),
                "rounds": rounds,
            })
        for l in conn.execute(
            "SELECT * FROM duels_direct WHERE joueur_id = ? ORDER BY id DESC LIMIT ?",
            (joueur_id, limite),
        ):
            duels.append({
                "id": f"direct-{l['id']}",
                "type": "direct",
                "adversaire": l["adversaire"],
                "statut": "gagné" if l["gagne"] else "perdu",
                "recompense": l["recompense"],
                "quand": l["cree_le"],
                "rounds": json.loads(l["rounds"]) if l["rounds"] else [],
            })
    # Du plus récent au plus ancien ; un duel en ligne d'avant la date
    # (quand = None) passe à la fin.
    duels.sort(key=lambda d: d["quand"] or "", reverse=True)
    return duels[:limite]


# ----- Nutrition : journal des repas + objectif du jour (18/09/2026) -----

def _repas_depuis_ligne(ligne) -> dict:
    repas = dict(ligne)
    repas["aliments"] = json.loads(repas["aliments"]) if repas.get("aliments") else []
    return repas


def creer_repas(joueur_id: int, jour: str, cree_le: str, nom: str, source: str,
                aliments: list, totaux: dict) -> int:
    with connexion() as conn:
        curseur = conn.execute(
            "INSERT INTO repas (joueur_id, date, cree_le, nom, source, aliments, "
            "kcal, proteines, glucides, lipides) "
            "VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?) RETURNING id",
            (joueur_id, jour, cree_le, nom, source, json.dumps(aliments, ensure_ascii=False),
             totaux["kcal"], totaux["proteines_g"], totaux["glucides_g"], totaux["lipides_g"]),
        )
        return curseur.lastrowid


def lire_repas(repas_id: int) -> dict | None:
    with connexion() as conn:
        ligne = conn.execute("SELECT * FROM repas WHERE id = ?", (repas_id,)).fetchone()
        return _repas_depuis_ligne(ligne) if ligne else None


def repas_du_jour(joueur_id: int, jour: str) -> list:
    """Les repas d'une journée, dans l'ordre où ils ont été ajoutés."""
    with connexion() as conn:
        return [
            _repas_depuis_ligne(ligne)
            for ligne in conn.execute(
                "SELECT * FROM repas WHERE joueur_id = ? AND date = ? ORDER BY cree_le, id",
                (joueur_id, jour),
            )
        ]


def bilans_nutrition(joueur_id: int, depuis: str, jusqu_au: str) -> list:
    """Le JOURNAL NUTRITION (12/11/2026) : une ligne par jour NOTÉ entre deux
    dates incluses, du plus récent au plus ancien — {date, nb_repas, kcal,
    proteines_g, glucides_g, lipides_g}.

    UNE SEULE requête (GROUP BY), quel que soit le nombre de jours ou de repas :
    vers Neon, chaque requête est un aller-retour réseau (voir « LENTEUR
    POSTGRES », 25/08/2026). Les dates sont des textes 'AAAA-MM-JJ', donc
    comparables telles quelles."""
    with connexion() as conn:
        lignes = conn.execute(
            "SELECT date, COUNT(*) AS nb_repas, SUM(kcal) AS kcal, "
            "SUM(proteines) AS proteines, SUM(glucides) AS glucides, SUM(lipides) AS lipides "
            "FROM repas WHERE joueur_id = ? AND date >= ? AND date <= ? "
            "GROUP BY date ORDER BY date DESC",
            (joueur_id, depuis, jusqu_au),
        ).fetchall()
    return [
        {
            "date": l["date"],
            "nb_repas": int(l["nb_repas"]),
            "kcal": int(round(float(l["kcal"] or 0))),
            "proteines_g": round(float(l["proteines"] or 0), 1),
            "glucides_g": round(float(l["glucides"] or 0), 1),
            "lipides_g": round(float(l["lipides"] or 0), 1),
        }
        for l in lignes
    ]


def supprimer_repas(repas_id: int) -> None:
    with connexion() as conn:
        conn.execute("DELETE FROM repas WHERE id = ?", (repas_id,))


def objectifs_nutrition(joueur_id: int) -> dict:
    """{kcal, proteines, glucides, lipides} — None pour un objectif pas encore fixé."""
    with connexion() as conn:
        ligne = conn.execute(
            "SELECT kcal, proteines, glucides, lipides FROM objectifs_nutrition "
            "WHERE joueur_id = ?", (joueur_id,)
        ).fetchone()
        if ligne:
            return dict(ligne)
        return {"kcal": None, "proteines": None, "glucides": None, "lipides": None}


def definir_objectifs_nutrition(joueur_id: int, kcal, proteines,
                                glucides=None, lipides=None) -> None:
    """Remplace l'objectif du jour (ON CONFLICT … DO UPDATE : portable
    SQLite 3.24+ et Postgres)."""
    with connexion() as conn:
        conn.execute(
            "INSERT INTO objectifs_nutrition (joueur_id, kcal, proteines, glucides, lipides) "
            "VALUES (?, ?, ?, ?, ?) "
            "ON CONFLICT (joueur_id) DO UPDATE SET kcal = excluded.kcal, "
            "proteines = excluded.proteines, glucides = excluded.glucides, "
            "lipides = excluded.lipides",
            (joueur_id, kcal, proteines, glucides, lipides),
        )


def nb_analyses_du_jour(joueur_id: int, jour: str) -> int:
    with connexion() as conn:
        ligne = conn.execute(
            "SELECT COUNT(*) AS n FROM analyses_nutrition WHERE joueur_id = ? AND date = ?",
            (joueur_id, jour),
        ).fetchone()
        return ligne["n"]


def enregistrer_analyse(joueur_id: int, jour: str, cree_le: str) -> None:
    with connexion() as conn:
        conn.execute(
            "INSERT INTO analyses_nutrition (joueur_id, date, cree_le) VALUES (?, ?, ?)",
            (joueur_id, jour, cree_le),
        )


# ----- Programmes officiels (publiés par l'admin) -----

def creer_programme_officiel(code: str, nom: str, description: str,
                             contenu_json: str, auteur_id: int, cree_le: str) -> int:
    with connexion() as conn:
        curseur = conn.execute(
            "INSERT INTO programmes_officiels (code, nom, description, contenu, auteur_id, cree_le) "
            "VALUES (?, ?, ?, ?, ?, ?) RETURNING id",
            (code, nom, description, contenu_json, auteur_id, cree_le),
        )
        return curseur.lastrowid


def programme_officiel_par_code(code: str) -> dict | None:
    """Le SEUL moyen pour un joueur d'atteindre un programme partagé."""
    with connexion() as conn:
        ligne = conn.execute(
            "SELECT id, code, nom, description, contenu, cree_le "
            "FROM programmes_officiels WHERE code = ?", (code,)
        ).fetchone()
    return dict(ligne) if ligne else None


def programmes_officiels_de(auteur_id: int) -> list:
    """Ceux que MOI j'ai partagés — avec leurs codes, pour pouvoir les
    redonner. Réservé à leur auteur : personne d'autre n'a à voir cette liste."""
    with connexion() as conn:
        lignes = conn.execute(
            "SELECT id, code, nom, description, contenu, cree_le "
            "FROM programmes_officiels WHERE auteur_id = ? ORDER BY id DESC",
            (auteur_id,)
        ).fetchall()
    return [dict(ligne) for ligne in lignes]


def code_officiel_existe(code: str) -> bool:
    with connexion() as conn:
        return conn.execute(
            "SELECT 1 FROM programmes_officiels WHERE code = ?", (code,)
        ).fetchone() is not None


def supprimer_programme_officiel(programme_id: int) -> None:
    with connexion() as conn:
        conn.execute("DELETE FROM programmes_officiels WHERE id = ?", (programme_id,))


# ----- Renommer un exercice partout -----

def progressions_exercices(joueur_id: int) -> dict:
    """{ "développé couché": ["reps", "poids"], … } — vide = réglage par défaut."""
    with connexion() as conn:
        lignes = conn.execute(
            "SELECT exercice, modes FROM progressions_exercices WHERE joueur_id = ?",
            (joueur_id,),
        )
        resultat = {}
        for ligne in lignes:
            try:
                resultat[ligne["exercice"]] = json.loads(ligne["modes"])
            except (TypeError, ValueError):
                continue  # ligne abîmée : on l'ignore plutôt que de tout casser
        return resultat


def definir_progression_exercice(joueur_id: int, exercice: str, modes: list) -> None:
    """Enregistre les axes de progression d'un exercice. Une liste VIDE efface
    le réglage : l'exercice revient au comportement par défaut."""
    with connexion() as conn:
        if not modes:
            conn.execute(
                "DELETE FROM progressions_exercices WHERE joueur_id = ? AND exercice = ?",
                (joueur_id, exercice),
            )
            return
        conn.execute(
            "INSERT INTO progressions_exercices (joueur_id, exercice, modes) VALUES (?, ?, ?) "
            "ON CONFLICT (joueur_id, exercice) DO UPDATE SET modes = excluded.modes",
            (joueur_id, exercice, json.dumps(modes)),
        )


# ----- LE TABLEAU DE PROGRESSION : les cases corrigées à la main -----

def cibles_semaine_du_joueur(joueur_id: int, conn=None) -> list:
    """Toutes mes cases corrigées, d'un coup — UNE SEULE requête.

    Le tableau en a besoin en entier dès son ouverture : les demander case par
    case rejouerait le motif N+1 qui a fait disparaître l'onglet Entraînement
    le 23/09/2026."""
    with _conn_ou_neuve(conn) as conn:
        return [dict(l) for l in conn.execute(
            "SELECT programme_id, exercice, semaine, series, reps, poids, origine "
            "FROM cibles_semaine WHERE joueur_id = ?",
            (joueur_id,),
        )]


def definir_cible_semaine(joueur_id: int, programme_id: int, exercice: str,
                          semaine: str, series, reps, poids,
                          origine: str = "manuel") -> None:
    """Écrit (ou réécrit) UNE case du tableau. Les trois valeurs peuvent être
    None : une case où l'on ne corrige que la charge garde les séries et les
    reps calculées."""
    with connexion() as conn:
        _ecrire_case(conn, joueur_id, programme_id, exercice, semaine,
                     series, reps, poids, origine)


def _ecrire_case(conn, joueur_id, programme_id, exercice, semaine,
                 series, reps, poids, origine):
    """Le DELETE + INSERT d'une case, sur une connexion DÉJÀ ouverte.

    Extrait exprès : l'écriture en lot doit pouvoir poser 60 cases sans
    emprunter 60 connexions (le motif N+1 du 23/09/2026)."""
    conn.execute(
        "DELETE FROM cibles_semaine WHERE programme_id = ? AND exercice = ? AND semaine = ?",
        (programme_id, exercice, semaine),
    )
    conn.execute(
        "INSERT INTO cibles_semaine "
        "(joueur_id, programme_id, exercice, semaine, series, reps, poids, origine) "
        "VALUES (?, ?, ?, ?, ?, ?, ?, ?)",
        (joueur_id, programme_id, exercice, semaine, series, reps, poids, origine),
    )


def definir_cibles_lot(joueur_id: int, cases: list,
                       respecter_les_corrections: bool = True,
                       effacer_programmes: list | None = None) -> dict:
    """Écrit TOUT UN PLAN d'un coup — UNE SEULE connexion, quel que soit le
    nombre de cases (figer un bloc de 6 semaines x 10 exercices en fait 60).

    ⚠️ `respecter_les_corrections` EST LA RÈGLE QUI PROTÈGE LE TRAVAIL DE
    L'UTILISATEUR, et elle vit ICI, côté serveur, pas dans l'écran : une case
    qu'il a corrigée à la main n'est JAMAIS écrasée par un plan recalculé.
    Elle serait trop facile à oublier dans un appelant.
    """
    if not cases:
        return {"ecrites": 0, "preservees": 0}
    with connexion() as conn:
        # UN NOUVEAU BLOC (16/11/2026) : l'ancien plan de ces programmes est
        # EFFACÉ d'abord — corrections manuelles comprises. Elles portaient sur
        # les semaines de l'ANCIEN bloc (« semaine 2 » d'avant n'est pas la
        # semaine 2 d'après) : les garder ferait réapparaître de vieilles
        # charges dans le nouveau plan. Une requête, dans la même transaction.
        if effacer_programmes:
            ids = sorted({int(i) for i in effacer_programmes})
            trous = ", ".join("?" for _ in ids)
            conn.execute(
                "DELETE FROM cibles_semaine WHERE joueur_id = ? "
                "AND programme_id IN (" + trous + ")",
                (joueur_id, *ids),
            )
        manuelles = set()
        if respecter_les_corrections and not effacer_programmes:
            programmes = sorted({int(c["programme_id"]) for c in cases})
            trous = ", ".join("?" for _ in programmes)
            requete = (
                "SELECT programme_id, exercice, semaine FROM cibles_semaine "
                "WHERE joueur_id = ? AND origine = 'manuel' "
                "AND programme_id IN (" + trous + ")"
            )
            for ligne in conn.execute(requete, (joueur_id, *programmes)):
                manuelles.add((int(ligne["programme_id"]), ligne["exercice"],
                               str(ligne["semaine"])))
        # On trie D'ABORD en mémoire : cases protégées mises de côté, et une
        # même case envoyée deux fois n'est gardée qu'une fois (la dernière,
        # comme le faisait l'écriture case par case). Postgres refuse qu'un même
        # INSERT ... ON CONFLICT touche deux fois la même ligne.
        a_ecrire = {}
        preservees = 0
        for case in cases:
            cle = (int(case["programme_id"]), case["exercice"], str(case["semaine"]))
            if cle in manuelles:
                preservees += 1
                continue
            a_ecrire[cle] = (joueur_id, cle[0], cle[1], cle[2],
                             case.get("series"), case.get("reps"), case.get("poids"),
                             case.get("origine") or "plan")
        # ⚠️ UNE REQUÊTE PAR PAQUET, PAS DEUX PAR CASE (bug de Hafiz du
        # 10/11/2026 : « Bloc NON démarré… (Aborted) »). L'ancienne boucle
        # faisait un DELETE + un INSERT par case : un programme de 5 séances,
        # 30 exercices et 5 colonnes = 150 cases = 300 allers-retours vers Neon,
        # bien au-delà des 12 s de l'app. Une seule connexion ne suffisait pas :
        # c'est chaque REQUÊTE qui traverse le réseau.
        # `ON CONFLICT … DO UPDATE` (SQLite 3.24+ et Postgres) remplace la
        # case si elle existe déjà — la contrainte UNIQUE (programme_id,
        # exercice, semaine) de la table la désigne. Paquets de 100 cases :
        # 800 paramètres, sous la vieille limite SQLite de 999.
        lignes = list(a_ecrire.values())
        for debut in range(0, len(lignes), 100):
            paquet = lignes[debut:debut + 100]
            trous = ", ".join("(?, ?, ?, ?, ?, ?, ?, ?)" for _ in paquet)
            conn.execute(
                "INSERT INTO cibles_semaine "
                "(joueur_id, programme_id, exercice, semaine, series, reps, poids, origine) "
                "VALUES " + trous + " "
                "ON CONFLICT (programme_id, exercice, semaine) DO UPDATE SET "
                "joueur_id = excluded.joueur_id, series = excluded.series, "
                "reps = excluded.reps, poids = excluded.poids, origine = excluded.origine",
                tuple(valeur for ligne in paquet for valeur in ligne),
            )
    return {"ecrites": len(lignes), "preservees": preservees}


def effacer_cible_semaine(programme_id: int, exercice: str, semaine: str) -> None:
    """Rend la case au CALCUL : on efface la correction, on ne la remet pas à zéro."""
    with connexion() as conn:
        conn.execute(
            "DELETE FROM cibles_semaine WHERE programme_id = ? AND exercice = ? AND semaine = ?",
            (programme_id, exercice, semaine),
        )


def definir_bloc_programme(programme_id: int, duree_semaines, avec_deload: bool,
                           date_debut=None, arreter: bool = False) -> None:
    """TROIS états pour la date, et il faut les trois :
    - `date_debut` à None et `arreter` faux : la date n'est PAS touchée (régler
      la durée ne doit pas déplacer un bloc déjà commencé) ;
    - une date : on démarre le bloc ce jour-là ;
    - `arreter` vrai : on efface la date, le bloc n'est plus en cours.
    Sans le troisième, un bloc démarré par erreur serait impossible à arrêter.
    """
    with connexion() as conn:
        if arreter:
            conn.execute(
                "UPDATE programmes SET duree_semaines = ?, avec_deload = ?, "
                "date_debut = NULL WHERE id = ?",
                (duree_semaines, 1 if avec_deload else 0, programme_id),
            )
            return
        if date_debut is None:
            conn.execute(
                "UPDATE programmes SET duree_semaines = ?, avec_deload = ? WHERE id = ?",
                (duree_semaines, 1 if avec_deload else 0, programme_id),
            )
            return
        conn.execute(
            "UPDATE programmes SET duree_semaines = ?, avec_deload = ?, date_debut = ? "
            "WHERE id = ?",
            (duree_semaines, 1 if avec_deload else 0, date_debut, programme_id),
        )


def definir_bloc_cycle(cycle_id: int, duree_semaines, avec_deload: bool,
                       date_debut=None, arreter: bool = False) -> None:
    with connexion() as conn:
        if arreter:
            conn.execute(
                "UPDATE cycles SET duree_semaines = ?, avec_deload = ?, "
                "date_debut = NULL WHERE id = ?",
                (duree_semaines, 1 if avec_deload else 0, cycle_id),
            )
            return
        if date_debut is None:
            conn.execute(
                "UPDATE cycles SET duree_semaines = ?, avec_deload = ? WHERE id = ?",
                (duree_semaines, 1 if avec_deload else 0, cycle_id),
            )
            return
        conn.execute(
            "UPDATE cycles SET duree_semaines = ?, avec_deload = ?, date_debut = ? "
            "WHERE id = ?",
            (duree_semaines, 1 if avec_deload else 0, date_debut, cycle_id),
        )


# Le résultat d'un renommage qui n'a RIEN touché. UNE SEULE DÉFINITION de la
# forme de cette réponse : `main.py` la renvoie telle quelle quand le nouveau
# nom est identique à l'ancien, au lieu de réécrire les clés à la main.
# Les deux copies avaient déjà divergé le 04/10/2026, à l'ajout des cases du
# tableau de progression — une clé de plus ici, pas là.
RENOMMAGE_VIDE = {
    "programmes": 0, "series": 0, "groupes": 0, "progressions": 0, "cibles": 0, "notes": 0,
}


def renommer_exercice_partout(joueur_id: int, ancien: str, nouveau: str) -> dict:
    """Renomme un exercice dans TOUT ce qui appartient à ce joueur.

    POURQUOI CETTE FONCTION EXISTE : le NOM de l'exercice est son seul
    identifiant. Il est écrit tel quel dans trois tables — les exercices
    cibles d'un programme, les séries réellement loggées, et la correction
    manuelle de groupe musculaire. Renommer dans un seul programme cassait
    donc silencieusement les liens : l'historique, les records, la suggestion
    de charge et le comptage de séries continuaient de vivre sous l'ANCIEN
    nom, comme si l'exercice avait disparu et qu'un autre venait de naître.

    Tout se fait dans UNE SEULE connexion, donc une seule transaction : on ne
    veut pas d'un état où l'historique est renommé mais pas les programmes.

    Renvoie le compte de lignes touchées par table (utile pour dire à
    l'utilisateur ce qui a bougé).
    """
    with connexion() as conn:
        # Les exercices cibles, uniquement dans MES programmes.
        curseur = conn.execute(
            "UPDATE programme_exercices SET exercice = ? "
            "WHERE exercice = ? AND programme_id IN "
            "(SELECT id FROM programmes WHERE joueur_id = ?)",
            (nouveau, ancien, joueur_id),
        )
        programmes = curseur.rowcount

        # Les séries loggées, uniquement dans MES séances.
        curseur = conn.execute(
            "UPDATE series_journal SET exercice = ? "
            "WHERE exercice = ? AND entrainement_id IN "
            "(SELECT id FROM entrainements WHERE joueur_id = ?)",
            (nouveau, ancien, joueur_id),
        )
        series = curseur.rowcount

        # La correction manuelle de groupe musculaire. ATTENTION : la table
        # porte UNIQUE (joueur_id, exercice) — si le NOUVEAU nom a déjà sa
        # propre correction, un UPDATE violerait la contrainte. Dans ce cas
        # la correction du nouveau nom fait autorité et on jette l'ancienne.
        deja = conn.execute(
            "SELECT 1 FROM groupes_exercices WHERE joueur_id = ? AND exercice = ?",
            (joueur_id, nouveau),
        ).fetchone()
        if deja:
            conn.execute(
                "DELETE FROM groupes_exercices WHERE joueur_id = ? AND exercice = ?",
                (joueur_id, ancien),
            )
            groupes = 0
        else:
            curseur = conn.execute(
                "UPDATE groupes_exercices SET exercice = ? WHERE joueur_id = ? AND exercice = ?",
                (nouveau, joueur_id, ancien),
            )
            groupes = curseur.rowcount

        # Le type de progression suit le nom, exactement comme le groupe
        # musculaire ci-dessus (même contrainte UNIQUE, même arbitrage :
        # le réglage du NOUVEAU nom fait autorité s'il existe déjà).
        deja = conn.execute(
            "SELECT 1 FROM progressions_exercices WHERE joueur_id = ? AND exercice = ?",
            (joueur_id, nouveau),
        ).fetchone()
        if deja:
            conn.execute(
                "DELETE FROM progressions_exercices WHERE joueur_id = ? AND exercice = ?",
                (joueur_id, ancien),
            )
            progressions = 0
        else:
            curseur = conn.execute(
                "UPDATE progressions_exercices SET exercice = ? WHERE joueur_id = ? AND exercice = ?",
                (nouveau, joueur_id, ancien),
            )
            progressions = curseur.rowcount

        # LES CASES DU TABLEAU suivent le nom elles aussi — sinon un exercice
        # renommé perdrait silencieusement toutes ses corrections (le bug du
        # 04/09/2026, une table plus loin). La contrainte UNIQUE porte ici sur
        # (programme_id, exercice, semaine) : si le NOUVEAU nom a déjà une
        # correction sur la même case, c'est elle qui fait autorité.
        conn.execute(
            "DELETE FROM cibles_semaine WHERE joueur_id = ? AND exercice = ? "
            "AND (programme_id, semaine) IN "
            "(SELECT programme_id, semaine FROM cibles_semaine "
            " WHERE joueur_id = ? AND exercice = ?)",
            (joueur_id, ancien, joueur_id, nouveau),
        )
        curseur = conn.execute(
            "UPDATE cibles_semaine SET exercice = ? WHERE joueur_id = ? AND exercice = ?",
            (nouveau, joueur_id, ancien),
        )
        cibles = curseur.rowcount

        # LES NOTES DE SÉANCE suivent le nom (03/12/2026). UNIQUE porte sur
        # (entrainement_id, exercice) : si une même séance a déjà une note sous
        # le NOUVEAU nom, c'est elle qui fait autorité.
        conn.execute(
            "DELETE FROM notes_seance WHERE exercice = ? AND entrainement_id IN "
            "(SELECT entrainement_id FROM notes_seance WHERE exercice = ?) "
            "AND entrainement_id IN (SELECT id FROM entrainements WHERE joueur_id = ?)",
            (ancien, nouveau, joueur_id),
        )
        curseur = conn.execute(
            "UPDATE notes_seance SET exercice = ? WHERE exercice = ? AND entrainement_id IN "
            "(SELECT id FROM entrainements WHERE joueur_id = ?)",
            (nouveau, ancien, joueur_id),
        )
        notes = curseur.rowcount

    return {"programmes": programmes, "series": series, "groupes": groupes,
            "progressions": progressions, "cibles": cibles, "notes": notes}


def creer_joueur(pseudo: str, sexe: str, poids: float, salle: str | None,
                 mot_de_passe_hash: str | None = None) -> int:
    """Crée un joueur. mot_de_passe_hash=None pour les joueurs de démo (ne peuvent pas se connecter)."""
    with connexion() as conn:
        curseur = conn.execute(
            "INSERT INTO joueurs (pseudo, sexe, poids, salle, mot_de_passe_hash) "
            "VALUES (?, ?, ?, ?, ?) RETURNING id",
            (pseudo, sexe, poids, salle, mot_de_passe_hash),
        )
        return curseur.lastrowid


def pseudo_deja_pris(pseudo: str) -> bool:
    """Ce pseudo est-il déjà pris, À LA CASSE ET AUX ESPACES PRÈS ?

    Trouvé par l'audit du 06/09/2026 : la comparaison était EXACTE, donc
    « Champion », « champion », « CHAMPION » et « Champion » (espace final)
    formaient QUATRE comptes distincts, indiscernables à l'écran. Le
    classement affichait cinq lignes visuellement identiques.
    C'est le même piège que la salle de gym et le nom d'exercice : une saisie
    libre qui sert d'identifiant, comparée telle quelle.

    On compare en LOWER(TRIM(...)) — portable SQLite et Postgres, et surtout
    ça n'oblige PAS à réécrire les comptes déjà créés.
    """
    with connexion() as conn:
        return conn.execute(
            "SELECT 1 FROM joueurs WHERE LOWER(TRIM(pseudo)) = LOWER(TRIM(?))",
            (pseudo,),
        ).fetchone() is not None


def lire_joueur_par_pseudo(pseudo: str) -> dict | None:
    """Pour la connexion : retrouve un joueur par son pseudo (avec son hash de mot de passe)."""
    with connexion() as conn:
        ligne = conn.execute("SELECT * FROM joueurs WHERE pseudo = ?", (pseudo,)).fetchone()
        return dict(ligne) if ligne else None


def changer_mot_de_passe(joueur_id: int, nouveau_hash: str) -> None:
    """Remplace le hash du mot de passe (le mot de passe lui-même n'arrive jamais ici)."""
    with connexion() as conn:
        conn.execute(
            "UPDATE joueurs SET mot_de_passe_hash = ? WHERE id = ?", (nouveau_hash, joueur_id)
        )


def definir_code_recuperation(joueur_id: int, code_hash: str | None) -> None:
    """Enregistre le hash du code de secours (None = effacer, ex. après usage)."""
    with connexion() as conn:
        conn.execute(
            "UPDATE joueurs SET code_recuperation_hash = ? WHERE id = ?", (code_hash, joueur_id)
        )


def supprimer_sessions_du_joueur(joueur_id: int) -> None:
    """Déconnecte le joueur PARTOUT (tous ses tokens) — utilisé après un
    "mot de passe oublié" : si quelqu'un d'autre avait la main sur le compte,
    ses sessions volées meurent en même temps que l'ancien mot de passe."""
    with connexion() as conn:
        conn.execute("DELETE FROM sessions WHERE joueur_id = ?", (joueur_id,))


def lire_joueur(joueur_id: int) -> dict | None:
    """Un joueur avec toutes ses performances, au même format que le front.

    Ne contient JAMAIS le hash du mot de passe (voir lire_joueur_par_pseudo
    pour la connexion, qui elle en a besoin)."""
    with connexion() as conn:
        ligne = conn.execute("SELECT * FROM joueurs WHERE id = ?", (joueur_id,)).fetchone()
        if ligne is None:
            return None
        joueur = dict(ligne)
        joueur.pop("mot_de_passe_hash", None)
        joueur.pop("code_recuperation_hash", None)
        joueur["performances"] = {
            p["exercice"]: {"valeur": p["valeur"], "statut": p["statut"]}
            for p in conn.execute(
                # ORDRE FIXE (15/11/2026) : sans ORDER BY, Postgres renvoie une
                # perf MODIFIÉE en dernier (une mise à jour y crée une nouvelle
                # version de la ligne) — la perf qu'on venait d'enregistrer
                # « disparaissait » tout en bas de la liste de l'app.
                "SELECT * FROM performances WHERE joueur_id = ? ORDER BY id", (joueur_id,)
            )
        }
        # Les titres viennent des défis validés (ex. « Guerrier de la semaine »).
        joueur["titres"] = [
            ligne["titre"]
            for ligne in conn.execute(
                "SELECT titre FROM defis_valides WHERE joueur_id = ? AND titre IS NOT NULL "
                "ORDER BY id",
                (joueur_id,),
            )
        ]
        return joueur


def lire_tous_les_joueurs() -> list:
    """Tous les joueurs avec leurs perfs et titres — même format que lire_joueur().

    EN 3 REQUÊTES AU TOTAL (joueurs, perfs, titres), pas 2 par joueur : la
    version d'origine appelait `lire_joueur()` en boucle, ce qui rouvrait une
    connexion et refaisait 2 requêtes POUR CHAQUE joueur. Invisible sur SQLite
    (fichier local), mais très coûteux vers un Postgres distant où chaque
    aller-retour se paie en latence réseau — et le coût grandissait avec le
    nombre de joueurs. Ici il ne bouge plus : 3 requêtes, 5 joueurs ou 500."""
    with connexion() as conn:
        joueurs = []
        par_id = {}
        for ligne in conn.execute("SELECT * FROM joueurs ORDER BY id"):
            joueur = dict(ligne)
            joueur.pop("mot_de_passe_hash", None)
            joueur.pop("code_recuperation_hash", None)
            joueur["performances"] = {}
            joueur["titres"] = []
            joueurs.append(joueur)
            par_id[joueur["id"]] = joueur
        for perf in conn.execute("SELECT * FROM performances ORDER BY id"):
            joueur = par_id.get(perf["joueur_id"])
            if joueur is not None:
                joueur["performances"][perf["exercice"]] = {
                    "valeur": perf["valeur"], "statut": perf["statut"],
                }
        # Les titres viennent des défis validés (ex. « Guerrier de la semaine »).
        for ligne in conn.execute(
            "SELECT joueur_id, titre FROM defis_valides WHERE titre IS NOT NULL ORDER BY id"
        ):
            joueur = par_id.get(ligne["joueur_id"])
            if joueur is not None:
                joueur["titres"].append(ligne["titre"])
        return joueurs


def enregistrer_performance(joueur_id: int, exercice: str, valeur: float, statut: str) -> None:
    """Ajoute ou remplace la perf du joueur sur cet exercice."""
    with connexion() as conn:
        conn.execute(
            """INSERT INTO performances (joueur_id, exercice, valeur, statut)
               VALUES (?, ?, ?, ?)
               ON CONFLICT (joueur_id, exercice)
               DO UPDATE SET valeur = excluded.valeur, statut = excluded.statut""",
            (joueur_id, exercice, valeur, statut),
        )


def changer_statut_performance(joueur_id: int, exercice: str, statut: str) -> bool:
    """Vérification d'une perf (communauté ou salle). Renvoie False si perf introuvable."""
    with connexion() as conn:
        curseur = conn.execute(
            "UPDATE performances SET statut = ? WHERE joueur_id = ? AND exercice = ?",
            (statut, joueur_id, exercice),
        )
        return curseur.rowcount > 0


def ajouter_points(joueur_id: int, points: int) -> None:
    """Points de compétition (duels + défis) — servent au départage."""
    with connexion() as conn:
        conn.execute(
            "UPDATE joueurs SET points = points + ? WHERE id = ?", (points, joueur_id)
        )


# ----- Duels BO3 en ligne -----

def creer_duel_en_attente(challenger_id: int, recompense: int, code: str) -> int:
    """Crée un duel EN ATTENTE d'adversaire, avec ses 3 rounds vides
    (R1 challenger, R2 adversaire, R3 IA). Peut lever une erreur si le code
    existe déjà (contrainte UNIQUE) — à l'appelant de réessayer avec un autre code."""
    with connexion() as conn:
        curseur = conn.execute(
            "INSERT INTO duels (challenger_id, recompense, code, cree_le) VALUES (?, ?, ?, ?) RETURNING id",
            (challenger_id, recompense, code, datetime.now().isoformat(timespec="milliseconds")),
        )
        duel_id = curseur.lastrowid
        for numero, choisi_par in [(1, "challenger"), (2, "adversaire"), (3, "ia")]:
            conn.execute(
                "INSERT INTO duel_rounds (duel_id, numero, choisi_par) VALUES (?, ?, ?)",
                (duel_id, numero, choisi_par),
            )
        return duel_id


def lire_duel_par_code(code: str) -> dict | None:
    with connexion() as conn:
        ligne = conn.execute("SELECT id FROM duels WHERE code = ?", (code,)).fetchone()
    return lire_duel(ligne["id"]) if ligne else None


def rejoindre_duel(duel_id: int, adversaire_id: int) -> None:
    """L'adversaire rejoint un duel en attente : le duel passe 'en_cours'."""
    with connexion() as conn:
        conn.execute(
            "UPDATE duels SET adversaire_id = ?, statut = 'en_cours' WHERE id = ?",
            (adversaire_id, duel_id),
        )


def lire_duel(duel_id: int) -> dict | None:
    """Un duel avec ses 3 rounds dans l'ordre."""
    with connexion() as conn:
        ligne = conn.execute("SELECT * FROM duels WHERE id = ?", (duel_id,)).fetchone()
        if ligne is None:
            return None
        duel = dict(ligne)
        duel["rounds"] = [
            dict(r)
            for r in conn.execute(
                "SELECT numero, choisi_par, exercice, charge, reps_challenger, reps_adversaire, "
                "challenger_debut, adversaire_debut "
                "FROM duel_rounds WHERE duel_id = ? ORDER BY numero",
                (duel_id,),
            )
        ]
        return duel


def duels_du_joueur(joueur_id: int) -> list:
    """Tous les duels où le joueur est challenger ou adversaire (récents d'abord)."""
    with connexion() as conn:
        ids = [
            ligne["id"]
            for ligne in conn.execute(
                "SELECT id FROM duels WHERE challenger_id = ? OR adversaire_id = ? "
                "ORDER BY id DESC",
                (joueur_id, joueur_id),
            )
        ]
    return [lire_duel(duel_id) for duel_id in ids]


def choisir_exercice_round(duel_id: int, numero: int, exercice: str, charge: float) -> None:
    """Fixe l'exercice/charge d'un round et RÉINITIALISE ses reps ET ses chronos
    — utile aussi bien pour le premier choix que pour rejouer un round à égalité."""
    with connexion() as conn:
        conn.execute(
            """UPDATE duel_rounds
               SET exercice = ?, charge = ?, reps_challenger = NULL, reps_adversaire = NULL,
                   challenger_debut = NULL, adversaire_debut = NULL
               WHERE duel_id = ? AND numero = ?""",
            (exercice, charge, duel_id, numero),
        )


def demarrer_round(duel_id: int, numero: int, cote: str, quand: str) -> None:
    """Signale que CE joueur commence sa série sur ce round — sert à afficher
    un chrono en direct à l'adversaire. cote : 'challenger' ou 'adversaire'."""
    assert cote in ("challenger", "adversaire")
    colonne = f"{cote}_debut"
    with connexion() as conn:
        conn.execute(
            f"UPDATE duel_rounds SET {colonne} = ? WHERE duel_id = ? AND numero = ?",
            (quand, duel_id, numero),
        )


def enregistrer_mes_reps(duel_id: int, numero: int, cote: str, reps: int) -> None:
    """Chaque joueur soumet SES PROPRES reps indépendamment (vrai duel à deux
    téléphones — pas de saisie groupée). cote : 'challenger' ou 'adversaire'."""
    assert cote in ("challenger", "adversaire")
    colonne = f"reps_{cote}"
    with connexion() as conn:
        conn.execute(
            f"UPDATE duel_rounds SET {colonne} = ? WHERE duel_id = ? AND numero = ?",
            (reps, duel_id, numero),
        )


def terminer_duel(duel_id: int, gagnant_id: int) -> None:
    """Marque le duel terminé et enregistre le vainqueur."""
    with connexion() as conn:
        conn.execute(
            "UPDATE duels SET statut = 'termine', gagnant_id = ? WHERE id = ?",
            (gagnant_id, duel_id),
        )


# ----- Séances (pour les défis) -----

def ajouter_seance(joueur_id: int, date: str, minutes: int) -> int:
    with connexion() as conn:
        curseur = conn.execute(
            "INSERT INTO seances (joueur_id, date, minutes) VALUES (?, ?, ?) RETURNING id",
            (joueur_id, date, minutes),
        )
        return curseur.lastrowid


def enregistrer_seance_du_jour(joueur_id: int, date: str, minutes: int) -> None:
    """UNE séance par JOUR (24/09/2026) : si le joueur s'entraîne deux fois le
    même jour, on ajoute les minutes à la séance existante au lieu d'en créer
    une seconde.

    POURQUOI : le défi de la semaine demande « 4 séances » — si deux
    entraînements du même jour comptaient double, on validerait le défi sans
    avoir mis les pieds à la salle quatre fois. Une séance = une JOURNÉE
    d'entraînement, ce qui est aussi ce que compte déjà l'XP (dates distinctes,
    voir `xp.py`)."""
    with connexion() as conn:
        ligne = conn.execute(
            "SELECT id, minutes FROM seances WHERE joueur_id = ? AND date = ?",
            (joueur_id, date),
        ).fetchone()
        if ligne is None:
            conn.execute(
                "INSERT INTO seances (joueur_id, date, minutes) VALUES (?, ?, ?)",
                (joueur_id, date, minutes),
            )
        else:
            conn.execute(
                "UPDATE seances SET minutes = ? WHERE id = ?",
                (ligne["minutes"] + minutes, ligne["id"]),
            )


def seances_du_joueur(joueur_id: int) -> list:
    """Toutes les séances du joueur : [{date, minutes}, ...] (récentes d'abord)."""
    with connexion() as conn:
        return [
            dict(ligne)
            for ligne in conn.execute(
                "SELECT id, date, minutes FROM seances WHERE joueur_id = ? "
                "ORDER BY date DESC, id DESC",
                (joueur_id,),
            )
        ]


# ----- Défis validés -----

def defi_deja_valide(joueur_id: int, type_defi: str, periode: str) -> bool:
    with connexion() as conn:
        ligne = conn.execute(
            "SELECT id FROM defis_valides WHERE joueur_id = ? AND type = ? AND periode = ?",
            (joueur_id, type_defi, periode),
        ).fetchone()
        return ligne is not None


def enregistrer_defi(joueur_id: int, type_defi: str, periode: str,
                     points: int, titre: str | None) -> None:
    with connexion() as conn:
        conn.execute(
            "INSERT INTO defis_valides (joueur_id, type, periode, points, titre) "
            "VALUES (?, ?, ?, ?, ?)",
            (joueur_id, type_defi, periode, points, titre),
        )


# ----- Authentification -----

def definir_mot_de_passe(joueur_id: int, mot_de_passe_hash: str) -> None:
    with connexion() as conn:
        conn.execute(
            "UPDATE joueurs SET mot_de_passe_hash = ? WHERE id = ?",
            (mot_de_passe_hash, joueur_id),
        )


def creer_session(token: str, joueur_id: int, cree_le: str) -> None:
    with connexion() as conn:
        conn.execute(
            "INSERT INTO sessions (token, joueur_id, cree_le) VALUES (?, ?, ?)",
            (token, joueur_id, cree_le),
        )


def joueur_id_pour_token(token: str) -> int | None:
    with connexion() as conn:
        ligne = conn.execute(
            "SELECT joueur_id FROM sessions WHERE token = ?", (token,)
        ).fetchone()
        return ligne["joueur_id"] if ligne else None


def supprimer_session(token: str) -> None:
    with connexion() as conn:
        conn.execute("DELETE FROM sessions WHERE token = ?", (token,))


# ----- Preuves vidéo (upload + vote communauté) -----

def creer_preuve_video(joueur_id: int, exercice: str, fichier: str, cree_le: str) -> int:
    with connexion() as conn:
        curseur = conn.execute(
            "INSERT INTO preuves_video (joueur_id, exercice, fichier, cree_le) VALUES (?, ?, ?, ?) RETURNING id",
            (joueur_id, exercice, fichier, cree_le),
        )
        return curseur.lastrowid


def lire_video(video_id: int) -> dict | None:
    with connexion() as conn:
        ligne = conn.execute("SELECT * FROM preuves_video WHERE id = ?", (video_id,)).fetchone()
        return dict(ligne) if ligne else None


def videos_en_attente(exclure_joueur_id: int) -> list:
    """Vidéos en attente de vote, sauf les tiennes (tu ne peux pas voter sur toi-même)."""
    with connexion() as conn:
        return [
            dict(ligne)
            for ligne in conn.execute(
                "SELECT pv.*, j.pseudo FROM preuves_video pv "
                "JOIN joueurs j ON j.id = pv.joueur_id "
                "WHERE pv.statut = 'en_attente' AND pv.joueur_id != ? "
                "ORDER BY pv.id DESC",
                (exclure_joueur_id,),
            )
        ]


def enregistrer_vote(video_id: int, votant_id: int, valide: bool) -> None:
    with connexion() as conn:
        conn.execute(
            "INSERT INTO votes_video (video_id, votant_id, valide) VALUES (?, ?, ?)",
            (video_id, votant_id, 1 if valide else 0),
        )


def resoudre_video(video_id: int, statut: str) -> None:
    assert statut in ("validee", "refusee")
    with connexion() as conn:
        conn.execute("UPDATE preuves_video SET statut = ? WHERE id = ?", (statut, video_id))


# ----- Chat de clan (par salle) -----

def envoyer_message_clan(salle: str, joueur_id: int, texte: str, cree_le: str) -> int:
    with connexion() as conn:
        curseur = conn.execute(
            "INSERT INTO messages_clan (salle, joueur_id, texte, cree_le) VALUES (?, ?, ?, ?) RETURNING id",
            (salle, joueur_id, texte, cree_le),
        )
        return curseur.lastrowid


def messages_du_clan(salle: str, limite: int = 200) -> list:
    """Messages du clan, du plus ancien au plus récent, avec le pseudo de l'auteur."""
    with connexion() as conn:
        return [
            dict(ligne)
            for ligne in conn.execute(
                "SELECT mc.id, mc.salle, mc.joueur_id, j.pseudo, mc.texte, mc.cree_le "
                "FROM messages_clan mc JOIN joueurs j ON j.id = mc.joueur_id "
                "WHERE LOWER(TRIM(mc.salle)) = LOWER(TRIM(?)) ORDER BY mc.id ASC LIMIT ?",
                (salle, limite),
            )
        ]


# ----- Entraînement : programmes (créés par le joueur, pas de modèles pré-faits) -----

def creer_programme(joueur_id: int, nom: str, cree_le: str,
                    jours: list | None = None,
                    duree_semaines: int | None = None,
                    date_debut: str | None = None) -> int:
    """jours = jours de la semaine prévus pour ce programme (ex. ["lundi", "jeudi"]),
    stockés en JSON — liste vide ou None si l'utilisateur n'en a pas choisi.
    duree_semaines + date_debut = planification sur plusieurs semaines (calendrier),
    tous les deux optionnels (None = programme permanent / non planifié)."""
    with connexion() as conn:
        curseur = conn.execute(
            "INSERT INTO programmes (joueur_id, nom, cree_le, jours, duree_semaines, date_debut) "
            "VALUES (?, ?, ?, ?, ?, ?) RETURNING id",
            (joueur_id, nom, cree_le, json.dumps(jours) if jours else None,
             duree_semaines, date_debut),
        )
        return curseur.lastrowid


def ajouter_exercice_programme(programme_id: int, exercice: str, ordre: int,
                               series_cibles: int, reps_cibles: int,
                               reps_cibles_max: int | None = None,
                               repos_secondes: int | None = None,
                               rir_cible: int | None = None) -> None:
    """`reps_cibles_max` = le HAUT d'une fourchette (« 5 - 10 »). None = objectif
    simple, comme avant — aucun programme existant ne change de comportement.
    `repos_secondes` / `rir_cible` (08/11/2026) : le repos après chaque série
    et l'effort visé. None = pas fixé."""
    with connexion() as conn:
        conn.execute(
            "INSERT INTO programme_exercices "
            "(programme_id, exercice, ordre, series_cibles, reps_cibles, reps_cibles_max, "
            "repos_secondes, rir_cible) "
            "VALUES (?, ?, ?, ?, ?, ?, ?, ?)",
            (programme_id, exercice, ordre, series_cibles, reps_cibles, reps_cibles_max,
             repos_secondes, rir_cible),
        )


def _marques(n: int) -> str:
    """« ?, ?, ? » pour un IN (...) — `_traduire` les convertit pour Postgres."""
    return ", ".join("?" * n)


def _programmes_par_ids(conn, ids: list) -> dict:
    """Plusieurs programmes d'un coup, en DEUX requêtes, sur une connexion déjà
    ouverte (23/09/2026). Voir `entrainements_du_joueur` ci-dessous pour la
    raison : un emprunt de connexion par programme coûtait un aller-retour
    réseau chacun vers la base distante."""
    if not ids:
        return {}
    programmes = {}
    for ligne in conn.execute(
        f"SELECT * FROM programmes WHERE id IN ({_marques(len(ids))})", tuple(ids)
    ):
        p = dict(ligne)
        # Le JSON stocké redevient une vraie liste pour l'app (toujours une
        # liste, jamais None — plus simple à afficher côté front).
        p["jours"] = json.loads(p["jours"]) if p.get("jours") else []
        p["exercices"] = []
        programmes[p["id"]] = p
    for ligne in conn.execute(
        "SELECT programme_id, exercice, ordre, series_cibles, reps_cibles, reps_cibles_max, "
        "repos_secondes, rir_cible "
        f"FROM programme_exercices WHERE programme_id IN ({_marques(len(ids))}) ORDER BY ordre",
        tuple(ids),
    ):
        exercice = dict(ligne)
        parent = programmes.get(exercice.pop("programme_id"))
        if parent is not None:
            parent["exercices"].append(exercice)
    return programmes


def lire_programme(programme_id: int) -> dict | None:
    """Un programme avec la liste ordonnée de ses exercices cibles."""
    with connexion() as conn:
        return _programmes_par_ids(conn, [programme_id]).get(programme_id)


def programmes_du_joueur(joueur_id: int, conn=None) -> list:
    """Les programmes du joueur, les plus récents d'abord.

    TROIS requêtes sur UNE connexion, quel que soit le nombre de programmes."""
    with _conn_ou_neuve(conn) as conn:
        ids = [
            r["id"] for r in conn.execute(
                "SELECT id FROM programmes WHERE joueur_id = ? ORDER BY id DESC", (joueur_id,)
            )
        ]
        programmes = _programmes_par_ids(conn, ids)
    return [programmes[pid] for pid in ids if pid in programmes]


def supprimer_programme(programme_id: int) -> None:
    with connexion() as conn:
        conn.execute("DELETE FROM programmes WHERE id = ?", (programme_id,))


def changer_poids(joueur_id: int, poids: float) -> None:
    """Change le poids de corps d'un joueur (donc sa catégorie de poids)."""
    with connexion() as conn:
        conn.execute("UPDATE joueurs SET poids = ? WHERE id = ?", (poids, joueur_id))


def changer_salle(joueur_id: int, salle: str | None) -> None:
    """Change la salle de gym d'un joueur.

    Jusqu'au 01/09/2026 la salle n'existait que CÔTÉ APP (voir CLAUDE.md) :
    la modifier ne changeait rien sur le serveur. Ça ne se voyait pas tant que
    le champ vivait au Profil, mais il a déménagé dans l'onglet Clan — or le
    chat de clan vérifie la salle CÔTÉ SERVEUR. Sans cette fonction, changer
    de salle dans l'app faisait répondre 403 au chat.
    """
    with connexion() as conn:
        conn.execute("UPDATE joueurs SET salle = ? WHERE id = ?", (salle, joueur_id))


def renommer_programme(programme_id: int, nom: str) -> None:
    with connexion() as conn:
        conn.execute("UPDATE programmes SET nom = ? WHERE id = ?", (nom, programme_id))


def renommer_cycle(cycle_id: int, nom: str) -> None:
    """Renomme un programme COMPLET (14/11/2026). Ses séances gardent leur nom :
    « Push » reste « Push », seul le nom du programme qui les groupe change."""
    with connexion() as conn:
        conn.execute("UPDATE cycles SET nom = ? WHERE id = ?", (nom, cycle_id))


def remplacer_exercices_programme(programme_id: int, exercices: list) -> None:
    """Remplace TOUTE la liste d'exercices cibles d'un programme (édition des
    séries × reps depuis la semaine type). exercices = [{exercice,
    series_cibles, reps_cibles}, ...] dans l'ordre voulu."""
    with connexion() as conn:
        conn.execute("DELETE FROM programme_exercices WHERE programme_id = ?", (programme_id,))
        for ordre, exo in enumerate(exercices, start=1):
            conn.execute(
                "INSERT INTO programme_exercices "
                "(programme_id, exercice, ordre, series_cibles, reps_cibles, reps_cibles_max, "
                "repos_secondes, rir_cible) "
                "VALUES (?, ?, ?, ?, ?, ?, ?, ?)",
                (programme_id, exo["exercice"], ordre, exo["series_cibles"],
                 exo["reps_cibles"], exo.get("reps_cibles_max"),
                 exo.get("repos_secondes"), exo.get("rir_cible")),
            )


def changer_jours_programme(programme_id: int, jours: list) -> None:
    """Remplace les jours RÉCURRENTS d'un programme (semaine type) — liste vide = aucun jour."""
    with connexion() as conn:
        conn.execute(
            "UPDATE programmes SET jours = ? WHERE id = ?",
            (json.dumps(jours) if jours else None, programme_id),
        )


# ----- Cycles : un programme complet réparti sur la semaine -----

def creer_cycle(joueur_id: int, nom: str, cree_le: str) -> int:
    with connexion() as conn:
        curseur = conn.execute(
            "INSERT INTO cycles (joueur_id, nom, cree_le) VALUES (?, ?, ?) RETURNING id",
            (joueur_id, nom, cree_le),
        )
        return curseur.lastrowid


def rattacher_programme_au_cycle(cycle_id: int, programme_id: int) -> None:
    with connexion() as conn:
        conn.execute(
            "INSERT INTO cycle_programmes (cycle_id, programme_id) VALUES (?, ?) ON CONFLICT (cycle_id, programme_id) DO NOTHING",
            (cycle_id, programme_id),
        )


def lire_cycle(cycle_id: int) -> dict | None:
    """Un cycle avec ses séances (programmes complets, dans l'ordre des jours)."""
    with connexion() as conn:
        ligne = conn.execute("SELECT * FROM cycles WHERE id = ?", (cycle_id,)).fetchone()
        if ligne is None:
            return None
        cycle = dict(ligne)
        ids = [
            r["programme_id"]
            for r in conn.execute(
                "SELECT programme_id FROM cycle_programmes WHERE cycle_id = ? ORDER BY id",
                (cycle_id,),
            )
        ]
        # Les séances d'un coup, sur la MÊME connexion (23/09/2026) : une par
        # une, chacune coûtait un aller-retour réseau vers la base distante.
        programmes = _programmes_par_ids(conn, ids)
    cycle["seances"] = [programmes[pid] for pid in ids if pid in programmes]
    return cycle


def cycles_du_joueur(joueur_id: int, conn=None) -> list:
    """Les cycles du joueur avec leurs séances — QUATRE requêtes sur UNE
    connexion, quel que soit le nombre de cycles et de séances (23/09/2026)."""
    with _conn_ou_neuve(conn) as conn:
        cycles = [dict(r) for r in conn.execute(
            "SELECT * FROM cycles WHERE joueur_id = ? ORDER BY id DESC", (joueur_id,)
        )]
        if not cycles:
            return []
        ids = [c["id"] for c in cycles]
        liens = []
        for r in conn.execute(
            "SELECT cycle_id, programme_id FROM cycle_programmes "
            f"WHERE cycle_id IN ({_marques(len(ids))}) ORDER BY id",
            tuple(ids),
        ):
            liens.append((r["cycle_id"], r["programme_id"]))
        programmes = _programmes_par_ids(conn, [pid for _, pid in liens])
        par_cycle = {}
        for cycle_id, programme_id in liens:
            if programme_id in programmes:
                par_cycle.setdefault(cycle_id, []).append(programmes[programme_id])
        for cycle in cycles:
            cycle["seances"] = par_cycle.get(cycle["id"], [])
    return cycles


def supprimer_cycle(cycle_id: int, avec_seances: bool = True) -> None:
    """Supprime le cycle. avec_seances=True supprime aussi ses programmes-séances
    (comportement voulu : un cycle et ses séances forment un tout)."""
    with connexion() as conn:
        if avec_seances:
            ids = [
                r["programme_id"]
                for r in conn.execute(
                    "SELECT programme_id FROM cycle_programmes WHERE cycle_id = ?", (cycle_id,)
                )
            ]
            for programme_id in ids:
                conn.execute("DELETE FROM programmes WHERE id = ?", (programme_id,))
        conn.execute("DELETE FROM cycles WHERE id = ?", (cycle_id,))


# ----- Mode test (comptes administrateurs) -----

def creer_joueur_test(pseudo: str, sexe: str, poids: float, salle: str | None,
                      points: int = 0) -> int:
    """Crée un joueur FACTICE (marqué est_test = 1) pour peupler le classement.
    Sans mot de passe : personne ne peut s'y connecter."""
    with connexion() as conn:
        curseur = conn.execute(
            "INSERT INTO joueurs (pseudo, sexe, poids, salle, points, est_test) "
            "VALUES (?, ?, ?, ?, ?, 1) RETURNING id",
            (pseudo, sexe, poids, salle, points),
        )
        return curseur.lastrowid


def supprimer_joueurs_test() -> int:
    """Supprime TOUS les joueurs factices (jamais les vrais comptes).
    Renvoie combien ont été supprimés."""
    with connexion() as conn:
        curseur = conn.execute("DELETE FROM joueurs WHERE est_test = 1")
        return curseur.rowcount


def definir_points(joueur_id: int, points: int) -> None:
    """Fixe les points à une valeur exacte (ajouter_points, lui, incrémente)."""
    with connexion() as conn:
        conn.execute("UPDATE joueurs SET points = ? WHERE id = ?", (points, joueur_id))


def effacer_performances(joueur_id: int) -> int:
    """Efface toutes les perfs d'un joueur — pour repartir de zéro en test."""
    with connexion() as conn:
        curseur = conn.execute("DELETE FROM performances WHERE joueur_id = ?", (joueur_id,))
        return curseur.rowcount


# ----- XP : compteurs d'activité (voir xp.py pour le barème) -----

def nb_jours_actifs(joueur_id: int) -> int:
    """Nombre de JOURS où le joueur s'est entraîné.

    On compte les DATES DISTINCTES, en réunissant les deux traces possibles :
    - `seances` : une durée déclarée depuis le Profil ;
    - `entrainements` : une séance loggée dans l'onglet Entraînement.
    Compter les dates distinctes évite de compter deux fois la même journée
    si les deux traces existent (ce qui arrivera quand les séances du Profil
    seront enfin envoyées au serveur — voir "À faire" dans CLAUDE.md)."""
    with connexion() as conn:
        ligne = conn.execute(
            """SELECT COUNT(*) AS n FROM (
                   SELECT date FROM seances WHERE joueur_id = ?
                   UNION
                   SELECT date FROM entrainements WHERE joueur_id = ?
               )""",
            (joueur_id, joueur_id),
        ).fetchone()
        return ligne["n"] if ligne else 0


def defis_valides_par_type(joueur_id: int) -> dict:
    """{'jour': 3, 'semaine': 1} — combien de défis de chaque type validés."""
    with connexion() as conn:
        return {
            ligne["type"]: ligne["n"]
            for ligne in conn.execute(
                "SELECT type, COUNT(*) AS n FROM defis_valides WHERE joueur_id = ? "
                "GROUP BY type",
                (joueur_id,),
            )
        }


def nb_duels_gagnes(joueur_id: int) -> int:
    with connexion() as conn:
        ligne = conn.execute(
            "SELECT COUNT(*) AS n FROM duels WHERE gagnant_id = ? AND statut = 'termine'",
            (joueur_id,),
        ).fetchone()
        return ligne["n"] if ligne else 0


# ----- Volume : objectifs de séries par groupe musculaire -----

def objectifs_series_du_joueur(joueur_id: int, conn=None) -> list:
    with _conn_ou_neuve(conn) as conn:
        return [
            dict(ligne)
            for ligne in conn.execute(
                "SELECT groupe, series_cibles FROM objectifs_series WHERE joueur_id = ? "
                "ORDER BY groupe",
                (joueur_id,),
            )
        ]


def remplacer_objectifs_series(joueur_id: int, objectifs: list) -> None:
    """Remplace TOUS les objectifs du joueur (liste vide = plus aucun objectif).
    objectifs = [{groupe, series_cibles}, ...]"""
    with connexion() as conn:
        conn.execute("DELETE FROM objectifs_series WHERE joueur_id = ?", (joueur_id,))
        for objectif in objectifs:
            conn.execute(
                "INSERT INTO objectifs_series (joueur_id, groupe, series_cibles) VALUES (?, ?, ?)",
                (joueur_id, objectif["groupe"], objectif["series_cibles"]),
            )


def groupes_exercices_du_joueur(joueur_id: int, conn=None) -> list:
    with _conn_ou_neuve(conn) as conn:
        lignes = conn.execute(
            "SELECT exercice, groupe, groupes_en_plus FROM groupes_exercices "
            "WHERE joueur_id = ? ORDER BY id",
            (joueur_id,),
        ).fetchall()
    resultat = []
    for ligne in lignes:
        try:
            en_plus = json.loads(ligne["groupes_en_plus"]) if ligne["groupes_en_plus"] else []
        except (TypeError, ValueError):
            en_plus = []
        resultat.append({
            "exercice": ligne["exercice"], "groupe": ligne["groupe"],
            "groupes_en_plus": en_plus if isinstance(en_plus, list) else [],
        })
    return resultat


def definir_groupe_exercice(joueur_id: int, exercice: str, groupe: str,
                            groupes_en_plus: list | None = None) -> list:
    """Associe (ou réassocie) un exercice à son groupe PRINCIPAL et, si
    `groupes_en_plus` est donné, à ses groupes EN PLUS (15/11/2026).
    `groupes_en_plus` à None = on ne touche pas aux groupes en plus déjà posés
    (c'est ce qu'envoie un ancien APK, qui ne les connaît pas). Le principal est
    toujours retiré des groupes en plus : il compte déjà. Renvoie la liste
    enregistrée."""
    with connexion() as conn:
        if groupes_en_plus is None:
            ligne = conn.execute(
                "SELECT groupes_en_plus FROM groupes_exercices WHERE joueur_id = ? AND exercice = ?",
                (joueur_id, exercice),
            ).fetchone()
            try:
                groupes_en_plus = json.loads(ligne["groupes_en_plus"]) if ligne and ligne["groupes_en_plus"] else []
            except (TypeError, ValueError):
                groupes_en_plus = []
        propres = []
        for g in groupes_en_plus:
            if g != groupe and g not in propres:
                propres.append(g)
        conn.execute(
            """INSERT INTO groupes_exercices (joueur_id, exercice, groupe, groupes_en_plus)
               VALUES (?, ?, ?, ?)
               ON CONFLICT (joueur_id, exercice) DO UPDATE SET groupe = excluded.groupe,
                   groupes_en_plus = excluded.groupes_en_plus""",
            (joueur_id, exercice, groupe, json.dumps(propres, ensure_ascii=False) if propres else None),
        )
    return propres


# ----- Planning par date précise (calendrier interactif) -----

def planifier_lot(joueur_id: int, elements: list) -> list:
    """Place PLUSIEURS programmes sur plusieurs dates d'un coup (poser un cycle
    complet type PPL depuis le calendrier). elements = [{date, programme_id}].
    Les doublons (déjà planifiés) sont ignorés silencieusement. Renvoie les
    lignes réellement créées."""
    crees = []
    with connexion() as conn:
        for element in elements:
            curseur = conn.execute(
                "INSERT INTO planning (joueur_id, date, programme_id) VALUES (?, ?, ?) ON CONFLICT (joueur_id, date, programme_id) DO NOTHING RETURNING id",
                (joueur_id, element["date"], element["programme_id"]),
            )
            # PAS `curseur.rowcount` : peu fiable pour un INSERT...RETURNING
            # ignoré par ON CONFLICT DO NOTHING selon le moteur — `lastrowid`
            # (déduit de la ligne RETURNING, voir _CurseurAdapte) dit
            # directement si une ligne a vraiment été créée (None sinon).
            if curseur.lastrowid is not None:
                crees.append({
                    "id": curseur.lastrowid, "joueur_id": joueur_id,
                    "date": element["date"], "programme_id": element["programme_id"],
                })
    return crees


def planifier(joueur_id: int, date_jour: str, programme_id: int) -> int:
    """Place un programme sur une date précise. Peut lever ErreurIntegrite
    si ce programme est déjà planifié ce jour-là (contrainte UNIQUE)."""
    with connexion() as conn:
        curseur = conn.execute(
            "INSERT INTO planning (joueur_id, date, programme_id) VALUES (?, ?, ?) RETURNING id",
            (joueur_id, date_jour, programme_id),
        )
        return curseur.lastrowid


def lire_planification(planning_id: int) -> dict | None:
    with connexion() as conn:
        ligne = conn.execute("SELECT * FROM planning WHERE id = ?", (planning_id,)).fetchone()
        return dict(ligne) if ligne else None


def deplanifier(planning_id: int) -> None:
    with connexion() as conn:
        conn.execute("DELETE FROM planning WHERE id = ?", (planning_id,))


def planning_du_joueur(joueur_id: int, conn=None) -> list:
    """Toutes les planifications par date du joueur, par date croissante."""
    with _conn_ou_neuve(conn) as conn:
        return [
            dict(ligne)
            for ligne in conn.execute(
                "SELECT * FROM planning WHERE joueur_id = ? ORDER BY date, id",
                (joueur_id,),
            )
        ]


# ----- Entraînement : journal de séance (workout log) -----

def creer_entrainement(joueur_id: int, programme_id: int | None, jour: str, cree_le: str) -> int:
    with connexion() as conn:
        curseur = conn.execute(
            "INSERT INTO entrainements (joueur_id, programme_id, date, cree_le) VALUES (?, ?, ?, ?) RETURNING id",
            (joueur_id, programme_id, jour, cree_le),
        )
        return curseur.lastrowid


def ajouter_serie(entrainement_id: int, exercice: str, numero_serie: int,
                  reps: int, poids: float) -> None:
    with connexion() as conn:
        conn.execute(
            "INSERT INTO series_journal (entrainement_id, exercice, numero_serie, reps, poids) "
            "VALUES (?, ?, ?, ?, ?)",
            (entrainement_id, exercice, numero_serie, reps, poids),
        )


def _lire_entrainement(conn, entrainement_id: int) -> dict | None:
    ligne = conn.execute("SELECT * FROM entrainements WHERE id = ?", (entrainement_id,)).fetchone()
    if ligne is None:
        return None
    entrainement = dict(ligne)
    entrainement["series"] = [
        dict(r) for r in conn.execute(
            "SELECT exercice, numero_serie, reps, poids, rir FROM series_journal "
            "WHERE entrainement_id = ? ORDER BY id",
            (entrainement_id,),
        )
    ]
    # Les notes par exercice (03/12/2026) : { exercice: note }, {} si aucune.
    entrainement["notes"] = {
        r["exercice"]: r["note"] for r in conn.execute(
            "SELECT exercice, note FROM notes_seance WHERE entrainement_id = ? ORDER BY id",
            (entrainement_id,),
        )
    }
    return entrainement


def _ecrire_notes(conn, entrainement_id: int, notes: dict | None) -> None:
    """Remplace les notes d'une séance — UNE requête pour toutes (le motif
    « une requête par élément » a déjà coûté cher, voir le 10/11/2026)."""
    conn.execute("DELETE FROM notes_seance WHERE entrainement_id = ?", (entrainement_id,))
    lignes = [(entrainement_id, exo, note) for exo, note in (notes or {}).items()]
    if lignes:
        conn.execute(
            "INSERT INTO notes_seance (entrainement_id, exercice, note) VALUES "
            + ", ".join(["(?, ?, ?)"] * len(lignes)),
            tuple(v for ligne in lignes for v in ligne),
        )


def _ajuster_seance_du_jour(conn, joueur_id: int, jour: str, ecart: int) -> None:
    """Corrige les minutes de la séance du jour après la correction ou la
    suppression d'un entraînement (14/11/2026).

    La séance du jour ADDITIONNE les minutes de tous les entraînements de la
    journée (voir `enregistrer_seance_du_jour`) : on lui retire donc l'ancienne
    contribution et on lui ajoute la nouvelle (`ecart` = nouvelle − ancienne).
    Si plus AUCUN entraînement n'existe ce jour-là et qu'il ne reste plus de
    minutes, la séance du jour disparaît : ce jour n'a plus été entraîné."""
    seance = conn.execute(
        "SELECT id, minutes FROM seances WHERE joueur_id = ? AND date = ?",
        (joueur_id, jour),
    ).fetchone()
    if seance is None:
        return
    minutes = max(0, seance["minutes"] + ecart)
    reste = conn.execute(
        "SELECT COUNT(*) AS n FROM entrainements WHERE joueur_id = ? AND date = ?",
        (joueur_id, jour),
    ).fetchone()["n"]
    if reste == 0 and minutes == 0:
        conn.execute("DELETE FROM seances WHERE id = ?", (seance["id"],))
    else:
        conn.execute("UPDATE seances SET minutes = ? WHERE id = ?", (minutes, seance["id"]))


def corriger_entrainement(entrainement_id: int, series: list, duree_minutes: int | None,
                          ecart_minutes: int, notes: dict | None = None) -> dict:
    """Remplace les séries (et la durée) d'une séance DÉJÀ ENREGISTRÉE
    (14/11/2026). Tout dans UNE transaction : séries, durée et séance du jour."""
    with connexion() as conn:
        actuel = _lire_entrainement(conn, entrainement_id)
        conn.execute("DELETE FROM series_journal WHERE entrainement_id = ?", (entrainement_id,))
        conn.execute(
            "INSERT INTO series_journal (entrainement_id, exercice, numero_serie, reps, poids, "
            "rir) VALUES " + ", ".join(["(?, ?, ?, ?, ?, ?)"] * len(series)),
            tuple(v for s in series for v in (
                entrainement_id, s["exercice"], s["numero_serie"], s["reps"], s["poids"],
                s.get("rir"))),
        )
        conn.execute("UPDATE entrainements SET duree_minutes = ? WHERE id = ?",
                     (duree_minutes, entrainement_id))
        # Les notes ne changent QUE si la correction en apporte (03/12/2026) :
        # un ancien APK, qui n'en envoie pas, ne les efface pas.
        if notes is not None:
            _ecrire_notes(conn, entrainement_id, notes)
        _ajuster_seance_du_jour(conn, actuel["joueur_id"], actuel["date"], ecart_minutes)
        return _lire_entrainement(conn, entrainement_id)


def supprimer_entrainement(entrainement_id: int, minutes_retirees: int) -> None:
    """Supprime une séance DÉJÀ ENREGISTRÉE et ses séries (14/11/2026), et
    retire ses minutes de la séance du jour — dans la même transaction.
    Les séries sont effacées explicitement : on ne compte pas sur la cascade,
    que SQLite n'applique que si les clés étrangères sont activées."""
    with connexion() as conn:
        actuel = _lire_entrainement(conn, entrainement_id)
        if actuel is None:
            return
        conn.execute("DELETE FROM series_journal WHERE entrainement_id = ?", (entrainement_id,))
        conn.execute("DELETE FROM notes_seance WHERE entrainement_id = ?", (entrainement_id,))
        conn.execute("DELETE FROM entrainements WHERE id = ?", (entrainement_id,))
        _ajuster_seance_du_jour(conn, actuel["joueur_id"], actuel["date"], -minutes_retirees)


def lire_entrainement(entrainement_id: int) -> dict | None:
    """Une séance loggée avec toutes ses séries réellement effectuées."""
    with connexion() as conn:
        return _lire_entrainement(conn, entrainement_id)


def _memes_series(a: list, b: list) -> bool:
    """Deux listes de séries identiques, dans le même ordre (poids comparés en
    nombres : 100 et 100.0 sont la même charge)."""
    if len(a) != len(b):
        return False
    return all(
        x["exercice"] == y["exercice"] and int(x["numero_serie"]) == int(y["numero_serie"])
        and int(x["reps"]) == int(y["reps"]) and float(x["poids"]) == float(y["poids"])
        for x, y in zip(a, b)
    )


def enregistrer_entrainement_complet(joueur_id: int, programme_id: int | None, jour: str,
                                     cree_le: str, series: list, minutes: int,
                                     cle_locale: str | None = None,
                                     duree_minutes: int | None = None,
                                     notes: dict | None = None) -> dict:
    """Enregistre UNE séance terminée — d'un seul bloc (08/11/2026).

    Retour de Hafiz : « 14 séances gardées sur ce téléphone », qui ne
    partaient jamais. TROIS défauts de l'ancien enregistrement, corrigés ici :

    1. UN PROGRAMME SUPPRIMÉ ENTRE-TEMPS FAISAIT TOUT REFUSER. Une séance
       attendant dans la file du téléphone pointe vers son programme ; si ce
       programme a été supprimé depuis, la clé étrangère rejetait l'insertion
       (erreur 500), et ce À CHAQUE renvoi, pour toujours. Le lien vers le
       programme n'est qu'une étiquette : on le retire (comme le fait déjà
       `ON DELETE SET NULL` pour une séance déjà enregistrée) et on garde les
       séries, qui sont ce qui compte. Même traitement pour un programme qui
       n'est pas à ce joueur.

    2. UNE SÉANCE DÉJÀ REÇUE ÉTAIT RECRÉÉE. Si la réponse du serveur se perd
       (délai dépassé alors que l'enregistrement a réussi), l'app renvoie la
       séance — et le serveur en créait une deuxième. La `cle_locale` (l'id
       « local-… » de l'app) la fait reconnaître : on renvoie celle qui existe.
       Pour les séances envoyées AVANT cette clé, on reconnaît une séance du
       même jour aux séries STRICTEMENT identiques (mêmes exercices, numéros,
       reps et charges, dans le même ordre) — refaire exactement la même
       séance deux fois le même jour, au kilo près, n'arrive pas.

    3. UNE CONNEXION PAR SÉRIE. L'ancien code empruntait une connexion pour
       la séance, puis une PAR SÉRIE, puis une pour la séance du jour : le
       motif qui a déjà fait disparaître l'onglet le 23/09/2026. Ici tout tient
       dans UNE connexion et UNE transaction : soit la séance est enregistrée
       entière (séries + séance du jour), soit rien ne l'est.

    Renvoie la séance enregistrée (ou celle déjà reçue), avec ses séries."""
    with connexion() as conn:
        # 2. Déjà reçue ?
        if cle_locale:
            ligne = conn.execute(
                "SELECT id FROM entrainements WHERE joueur_id = ? AND cle_locale = ?",
                (joueur_id, cle_locale),
            ).fetchone()
            if ligne is not None:
                return _lire_entrainement(conn, ligne["id"])
            for candidat in conn.execute(
                "SELECT id FROM entrainements WHERE joueur_id = ? AND date = ? "
                "AND cle_locale IS NULL ORDER BY id",
                (joueur_id, jour),
            ).fetchall():
                existant = _lire_entrainement(conn, candidat["id"])
                if _memes_series(existant["series"], series):
                    conn.execute("UPDATE entrainements SET cle_locale = ? WHERE id = ?",
                                 (cle_locale, candidat["id"]))
                    existant["cle_locale"] = cle_locale
                    return existant

        # 1. Le programme existe-t-il encore, et est-il à ce joueur ?
        if programme_id is not None:
            proprio = conn.execute(
                "SELECT id FROM programmes WHERE id = ? AND joueur_id = ?",
                (programme_id, joueur_id),
            ).fetchone()
            if proprio is None:
                programme_id = None

        # 3. Tout d'un bloc.
        entrainement_id = conn.execute(
            "INSERT INTO entrainements (joueur_id, programme_id, date, cree_le, cle_locale, "
            "duree_minutes) VALUES (?, ?, ?, ?, ?, ?) RETURNING id",
            (joueur_id, programme_id, jour, cree_le, cle_locale, duree_minutes),
        ).lastrowid
        if series:
            conn.execute(
                "INSERT INTO series_journal (entrainement_id, exercice, numero_serie, reps, poids, "
                "rir) VALUES " + ", ".join(["(?, ?, ?, ?, ?, ?)"] * len(series)),
                tuple(v for s in series for v in (
                    entrainement_id, s["exercice"], s["numero_serie"], s["reps"], s["poids"],
                    s.get("rir"))),
            )
        # Les notes par exercice (03/12/2026), dans la même transaction.
        _ecrire_notes(conn, entrainement_id, notes)
        # La séance du jour (même règle que `enregistrer_seance_du_jour` : UNE
        # par jour, minutes additionnées), dans la même transaction.
        seance = conn.execute(
            "SELECT id, minutes FROM seances WHERE joueur_id = ? AND date = ?",
            (joueur_id, jour),
        ).fetchone()
        if seance is None:
            conn.execute("INSERT INTO seances (joueur_id, date, minutes) VALUES (?, ?, ?)",
                         (joueur_id, jour, minutes))
        else:
            conn.execute("UPDATE seances SET minutes = ? WHERE id = ?",
                         (seance["minutes"] + minutes, seance["id"]))
        return _lire_entrainement(conn, entrainement_id)


def entrainements_du_joueur(joueur_id: int, conn=None) -> list:
    """Les séances loggées du joueur, les plus récentes d'abord.

    ⚠️ C'ÉTAIT LE BUG DU 23/09/2026 (« je n'ai plus mes séances ni mon
    programme »). Cette fonction demandait les identifiants, puis appelait
    `lire_entrainement` pour CHACUN — donc un EMPRUNT DE CONNEXION PAR SÉANCE.
    Sur SQLite c'est gratuit ; vers la base distante, chaque emprunt coûte un
    aller-retour réseau. Le chargement grandissait donc avec le nombre de
    séances, jusqu'à dépasser les 12 s de délai de l'app : l'écran se
    retrouvait vide — d'autant plus vite que le joueur s'entraînait. Un compte
    neuf, lui, ne voyait jamais le problème.
    C'est EXACTEMENT le piège noté le 25/08/2026 (« LENTEUR POSTGRES : une
    connexion par appel, ça ne pardonne pas à distance »), qui avait déjà coûté
    `lire_tous_les_joueurs` — et la même recette le règle : un nombre FIXE de
    requêtes, recollées en mémoire.
    DEUX requêtes, une seule connexion, quel que soit le nombre de séances."""
    with _conn_ou_neuve(conn) as conn:
        seances = [dict(r) for r in conn.execute(
            "SELECT * FROM entrainements WHERE joueur_id = ? ORDER BY date DESC, id DESC",
            (joueur_id,),
        )]
        if not seances:
            return []
        ids = [s["id"] for s in seances]
        par_seance = {}
        for r in conn.execute(
            "SELECT entrainement_id, exercice, numero_serie, reps, poids, rir FROM series_journal "
            f"WHERE entrainement_id IN ({_marques(len(ids))}) ORDER BY id",
            tuple(ids),
        ):
            serie = dict(r)
            par_seance.setdefault(serie.pop("entrainement_id"), []).append(serie)
        # Les notes (03/12/2026) : une TROISIÈME requête, toujours fixe.
        notes = {}
        for r in conn.execute(
            "SELECT entrainement_id, exercice, note FROM notes_seance "
            f"WHERE entrainement_id IN ({_marques(len(ids))}) ORDER BY id",
            tuple(ids),
        ):
            notes.setdefault(r["entrainement_id"], {})[r["exercice"]] = r["note"]
        for seance in seances:
            seance["series"] = par_seance.get(seance["id"], [])
            seance["notes"] = notes.get(seance["id"], {})
    return seances


def dernieres_series_pour_exercice(joueur_id: int, exercice: str, avant_date: str) -> dict | None:
    """Pour la SURCHARGE PROGRESSIVE : les séries du dernier entraînement (avant
    avant_date) où cet exercice a été loggé. None si jamais fait avant cette date."""
    with connexion() as conn:
        ligne = conn.execute(
            "SELECT e.id, e.date FROM entrainements e "
            "JOIN series_journal sj ON sj.entrainement_id = e.id "
            "WHERE e.joueur_id = ? AND sj.exercice = ? AND e.date < ? "
            "ORDER BY e.date DESC, e.id DESC LIMIT 1",
            (joueur_id, exercice, avant_date),
        ).fetchone()
        if ligne is None:
            return None
        series = [
            dict(r) for r in conn.execute(
                "SELECT numero_serie, reps, poids FROM series_journal "
                "WHERE entrainement_id = ? AND exercice = ? ORDER BY numero_serie",
                (ligne["id"], exercice),
            )
        ]
        return {"date": ligne["date"], "series": series}


# ----- Validation sans vidéo n°1 : code partagé avec un partenaire présent -----

def creer_code_validation(joueur_id: int, exercice: str, code: str, cree_le: str) -> int:
    with connexion() as conn:
        curseur = conn.execute(
            "INSERT INTO codes_validation (joueur_id, exercice, code, cree_le) VALUES (?, ?, ?, ?) RETURNING id",
            (joueur_id, exercice, code, cree_le),
        )
        return curseur.lastrowid


def lire_code_validation(code: str) -> dict | None:
    """Le code avec le pseudo du propriétaire de la perf (pour l'affichage côté partenaire)."""
    with connexion() as conn:
        ligne = conn.execute(
            "SELECT cv.*, j.pseudo FROM codes_validation cv "
            "JOIN joueurs j ON j.id = cv.joueur_id WHERE cv.code = ?",
            (code,),
        ).fetchone()
        return dict(ligne) if ligne else None


def valider_code(code_id: int) -> None:
    with connexion() as conn:
        conn.execute("UPDATE codes_validation SET statut = 'validee' WHERE id = ?", (code_id,))


# ----- Validation sans vidéo n°2 : vote communauté sur simple confiance -----

def perfs_declarees_en_attente(exclure_joueur_id: int) -> list:
    """Perfs 'declare' des AUTRES joueurs, SANS vidéo en attente dessus (si une
    vidéo est déjà en attente, on préfère qu'elle serve de base au vote --
    plus rigoureuse qu'un simple vote de confiance)."""
    with connexion() as conn:
        return [
            dict(ligne)
            for ligne in conn.execute(
                "SELECT p.joueur_id, j.pseudo, j.sexe, p.exercice, p.valeur "
                "FROM performances p JOIN joueurs j ON j.id = p.joueur_id "
                "WHERE p.statut = 'declare' AND p.joueur_id != ? "
                "AND NOT EXISTS ("
                "  SELECT 1 FROM preuves_video pv "
                "  WHERE pv.joueur_id = p.joueur_id AND pv.exercice = p.exercice "
                "  AND pv.statut = 'en_attente'"
                ") "
                "ORDER BY p.id DESC",
                (exclure_joueur_id,),
            )
        ]


def enregistrer_vote_perf(joueur_id: int, exercice: str, votant_id: int, valide: bool) -> None:
    """Peut lever ErreurIntegrite si ce votant a déjà voté sur cette perf
    (contrainte UNIQUE) -- à l'appelant de la traduire en erreur HTTP claire."""
    with connexion() as conn:
        conn.execute(
            "INSERT INTO votes_perf_declaree (joueur_id, exercice, votant_id, valide) "
            "VALUES (?, ?, ?, ?)",
            (joueur_id, exercice, votant_id, 1 if valide else 0),
        )


# ----- L'écran Entraînement en UN appel (13/11/2026) -----

def donnees_entrainement(joueur_id: int) -> dict:
    """Tout ce que l'onglet Entraînement affiche, sur UNE SEULE connexion.

    Avant, l'app envoyait 7 demandes en parallèle : 7 requêtes HTTP, 7
    vérifications de session, 7 emprunts de connexion — sur un serveur
    gratuit qui n'a qu'un dixième de processeur et une réserve de 4
    connexions, les demandes faisaient la queue. Ici : une demande, une
    session vérifiée, une connexion, ~13 requêtes en tout, quel que soit le
    volume (chaque lecture garde son nombre fixe de requêtes)."""
    with connexion() as conn:
        return {
            "programmes": programmes_du_joueur(joueur_id, conn),
            "entrainements": entrainements_du_joueur(joueur_id, conn),
            "planning": planning_du_joueur(joueur_id, conn),
            "cycles": cycles_du_joueur(joueur_id, conn),
            "objectifs_series": objectifs_series_du_joueur(joueur_id, conn),
            "groupes_exercices": groupes_exercices_du_joueur(joueur_id, conn),
            "cibles_semaine": cibles_semaine_du_joueur(joueur_id, conn),
        }


# ----- Coaching : les demandes venues du site web (15/11/2026) -----

# Les quatre états d'une demande, de sa réception à son traitement.
STATUTS_DEMANDE = ("nouvelle", "en_cours", "acceptee", "refusee")

# Les colonnes qu'une demande porte, dans l'ordre où on les écrit.
_CHAMPS_DEMANDE = (
    "prenom", "contact", "objectif", "niveau", "jours_par_semaine",
    "materiel", "formule", "age", "poids", "taille", "limitations", "message",
)


def creer_demande_coaching(cree_le: str, champs: dict) -> int:
    """Enregistre une demande de coaching et renvoie son numéro."""
    colonnes = ", ".join(_CHAMPS_DEMANDE)
    trous = ", ".join("?" for _ in _CHAMPS_DEMANDE)
    valeurs = [champs.get(nom) for nom in _CHAMPS_DEMANDE]
    with connexion() as conn:
        curseur = conn.execute(
            f"INSERT INTO demandes_coaching (cree_le, {colonnes}) "
            f"VALUES (?, {trous}) RETURNING id",
            (cree_le, *valeurs),
        )
        return curseur.lastrowid


def demande_coaching_recente(contact: str, depuis: str) -> bool:
    """Ce contact a-t-il DÉJÀ écrit depuis `depuis` (un horodatage ISO) ?

    Comparaison NORMALISÉE (LOWER + TRIM, qui existent à l'identique sur
    SQLite et Postgres) : « Jean@Mail.com » et « jean@mail.com » sont la même
    personne. Sans ça, le garde-fou anti-doublon se contournerait avec une
    simple majuscule.
    """
    with connexion() as conn:
        ligne = conn.execute(
            "SELECT id FROM demandes_coaching "
            "WHERE LOWER(TRIM(contact)) = LOWER(TRIM(?)) AND cree_le >= ? "
            "LIMIT 1",
            (contact, depuis),
        ).fetchone()
        return ligne is not None


def demandes_coaching() -> list:
    """Toutes les demandes, la plus récente d'abord. UNE seule requête."""
    with connexion() as conn:
        return [dict(ligne) for ligne in conn.execute(
            "SELECT * FROM demandes_coaching ORDER BY cree_le DESC, id DESC"
        )]


def changer_statut_demande(demande_id: int, statut: str) -> bool:
    """Passe une demande à un autre état. Faux si elle n'existe pas."""
    with connexion() as conn:
        curseur = conn.execute(
            "UPDATE demandes_coaching SET statut = ? WHERE id = ? RETURNING id",
            (statut, demande_id),
        )
        return curseur.lastrowid is not None
