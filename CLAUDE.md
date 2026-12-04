# Fitness Royale

App de fitness compétitive, esprit « Clash Royale dans la vraie vie ». Marque : Fitness Royale — « FIGHT FOR IT ».
RENOMMAGE DU 26/08/2026 (demande de Hafiz) : la marque « Club SP » a disparu de TOUT l'affichage —
on dit désormais « barème Fitness Royale », et l'en-tête d'accueil comme l'écran de connexion ne
portent plus que FITNESS ROYALE + le slogan. Seuls restent des identifiants INTERNES : le fichier
`src/data/clubSP.js` (chemin d'import, renommer toucherait ~10 fichiers pour rien) et les sections
datées ci-dessous, qui gardent le vocabulaire de leur époque.
LIRE `docs/CONTEXTE.md` : c'est le document de référence (vision, barème complet, roadmap 6 mois).
Hafiz (le créateur) est débutant en programmation : expliquer simplement, commenter le code en français.

## État actuel (v0.7 — comptes, duels en ligne, vidéo, chat de clan, avatar évolutif, entraînement)

- ORDRE DES ONGLETS (revu le 26/08/2026) : Profil · Perfs · Paliers · Compétition · Entraînement ·
  Clan — défini par le tableau `ONGLETS` en tête d'App.js, réordonner ce tableau suffit.
- Écrans : Profil (rang global + rang catégorie, salle de gym éditable, perfs, séances), Performances (saisie + statuts), Entraînement (programmes + journal de séance, voir section dédiée), Paliers (barème complet par exercice, échelle dépliable, prochain objectif), Compétition (classements — global / par poids / par exercice / salles — + défis + duels)
- Le classement AFFICHE uniquement le RANG (1er, 2e…) — jamais les moyennes de paliers (calcul interne)
- Plus de « niveau » ni de « points » : le rang et la ligue suffisent
- Salle de gym : champ libre dans l'onglet CLAN (déplacé du Profil le 01/09/2026 — la salle EST
  le clan). Sert au chat de clan, au classement des membres et au classement par salle.
  Depuis le 01/09/2026 elle est VRAIMENT enregistrée côté serveur (`PUT /joueurs/{id}/salle`) :
  ce n'est plus un champ local.
- POINTS de compétition (duels + défis) : DÉPARTAGE des égalités uniquement, jamais le critère principal
- Défis récurrents : journalier (+20 pts) et hebdomadaire (+100 pts + titre) — RÉELS de bout en
  bout depuis le 24/09/2026 : le serveur les vérifie sur les vraies séances et l'app les valide
  TOUTE SEULE dès qu'ils sont atteints (plus aucun bouton « Valider »). La simulation locale qui
  restait pour le mode hors-ligne a disparu avec lui le 26/09/2026.
- Titres (ex. « Guerrier de la semaine ») : gagnés via défis, affichés au Profil (encore simulés côté front)
- Classement Salles : palier moyen des membres de chaque salle, départage aux points cumulés
- DUELS (src/logic/duels.js) : charge fixe, le plus de reps gagne, premier à 2 victoires.
  R1 choisi par le challenger, R2 par l'adversaire, R3 (départage) par l'IA.
  DEUX façons de jouer maintenant : le duel EN DIRECT (pass-and-play, un seul téléphone, arbitré
  par ce téléphone, voir ci-dessous) et le duel EN LIGNE (deux téléphones séparés, vrai compte
  requis, via un code à partager — voir "Duels en ligne à deux téléphones" plus bas).
  Le départage joué par l'IA a été retiré le 26/09/2026 : il ne servait qu'aux duels de
  démonstration, les seuls à rester « en cours ».
- DUEL EN DIRECT (src/components/DuelDirect.js) : pass-and-play sur UN téléphone (les deux joueurs
  en salle), le téléphone arbitre. FAIT : le duel à DEUX téléphones existe (code à partager, voir
  "Duels en ligne à deux téléphones") — synchronisé par polling, pas encore par WebSocket (voir
  "À faire" si le besoin de vrai temps réel se fait sentir).
- Barèmes Club SP dans `src/data/clubSP.js` — hommes Bronze→Royal (6), femmes Bronze→Titan (5)
  (« Royal » remplace l'ancien nom « Olympe »)
- Logique dans `src/logic/classement.js` : palier par exercice, ligue = palier moyen,
  classement global par RANG (1er, 2e…) basé sur le PALIER MOYEN (pas la somme) + relatif par CATÉGORIES DE POIDS (-60/-70/-80/-90/+90 kg), rang au palier moyen dans chaque catégorie
- Preuve de performance (`src/data/statuts.js`) : Déclaré (suivi perso, hors classement) /
  Vérifié communauté (vidéo) / Vérifié salle (partenaire). Seul le vérifié compte pour
  l'ARÈNE, la ligue et les classements global / par poids / salles. EXCEPTION depuis le 03/12/2026 :
  le classement PAR EXERCICE et les TITRES comptent toutes les perfs, la vérification ne donnant
  qu'un badge « VÉRIFIÉ » (voir « Trois nouveautés : log, notes, titres sans vérification »).
  VÉRIFIÉ COMMUNAUTÉ = une VRAIE vidéo + un vrai vote d'un AUTRE joueur (voir "Upload vidéo +
  validation communauté" plus bas). Plus aucune auto-validation simulée : elle n'existait que pour
  le mode hors-ligne, supprimé le 26/09/2026.
- État partagé : `mesPerfs` vit dans App.js, passé en props. Il n'y a PLUS de données factices
  côté app (`src/data/mockData.js` supprimé le 26/09/2026) : tout vient du serveur, y compris les
  5 joueurs de démonstration du classement, qu'il crée lui-même à son premier démarrage.
- ⚠️ IL FAUT UN SERVEUR POUR LANCER L'APP (26/09/2026) : plus de mode hors-ligne, donc en
  développement le backend doit tourner À CÔTÉ d'`npx expo start`, sinon on n'arrive qu'à l'écran
  « Serveur injoignable ». Voir la section dédiée plus bas.
- Test : `npx expo start` (SANS --tunnel si tu veux tester avec le backend local, voir plus bas)
  avec Expo Go.

- Calories : ESTIMÉES depuis le temps d'entraînement (~8 kcal/min), pas de vraie mesure
- Séances : enregistrées CÔTÉ SERVEUR depuis le 24/09/2026, au moment où l'entraînement est envoyé
  (une séance par JOUR, minutes cumulées — voir « Lot du 24/09/2026 »). `mesSeances` dans App.js
  n'est plus qu'un reflet de ce que le serveur renvoie, et c'est ce qui fait marcher à la fois le
  compteur du Profil et les défis.

## Branchement backend (front ↔ API) — fait le 20/07/2026

- `src/api.js` : le client HTTP vers le backend FastAPI. Toutes les fonctions (joueurs, perfs,
  vérifications, classements, + duels/séances/défis pour un usage futur) lèvent une erreur si le
  serveur ne répond pas sous 4 secondes (timeout) — App.js les attrape et repasse en mode hors-ligne.
- ADRESSE DU SERVEUR : détectée automatiquement via `Constants.expoConfig.hostUri` (l'IP de ton PC
  sur le réseau local, fournie par Expo). **Ça ne marche QU'EN MODE LAN** (`npx expo start` sans
  `--tunnel`) : le téléphone et le PC doivent être sur le même Wi-Fi. En mode `--tunnel`, le
  téléphone ne peut pas joindre directement ton PC sur le port 8000 → l'app bascule automatiquement
  en mode hors-ligne (c'est normal, pas un bug). Pour forcer une adresse précise, modifier
  `expo.extra.apiUrl` dans `app.json`.
- BUG CORRIGÉ (20/07/2026) : l'adresse du serveur était calculée UNE SEULE FOIS au chargement de
  `api.js` (`const BASE_URL = ...`). Si `Constants.expoConfig` n'était pas encore rempli à cet
  instant précis (ça peut arriver selon la façon dont l'app est ouverte, ex. lien `exp://` collé
  dans le navigateur du téléphone plutôt que scan QR), l'adresse retombait silencieusement sur
  `localhost` — qui, sur un téléphone, désigne le téléphone lui-même, jamais le PC. Résultat :
  "mode hors-ligne" en boucle, alors que le réseau/pare-feu étaient corrects. Corrigé en
  recalculant l'adresse à CHAQUE appel (`obtenirBaseUrl()`) au lieu d'une constante figée au
  démarrage, et en vérifiant plusieurs sources Expo possibles (`hostUri`, `expoGoConfig.debuggerHost`,
  `manifest.hostUri`, `manifest2...hostUri`) pour couvrir différentes versions/modes de connexion
  d'Expo Go. L'adresse actuellement utilisée est maintenant affichée dans la bannière hors-ligne
  de l'app (`api.adresseServeur()`) pour diagnostiquer plus vite si ça se reproduit.
- SI ÇA NE MARCHE TOUJOURS PAS malgré un bon réseau : vérifier le pare-feu Windows. Les règles
  auto-créées pour `python.exe` par une invite interactive sont parfois scopées à UN SEUL profil
  réseau (ex. seulement "Public") — si tu changes ton réseau de Public à Privé (recommandé pour
  un réseau domestique), l'ancienne règle ne s'applique plus. Solution robuste : créer une règle
  explicite pour le port, valable sur tous les profils :
  `New-NetFirewallRule -DisplayName "Fitness Royale Backend" -Direction Inbound -Protocol TCP -LocalPort 8000 -Action Allow`
  (nécessite PowerShell en administrateur). Pour tester si le blocage vient du réseau ou de l'app,
  ouvrir `http://<IP-DU-PC>:8000/sante` dans le NAVIGATEUR du téléphone — si ça affiche
  `{"statut":"ok"}`, le réseau est bon et le problème est côté app (comme ci-dessus) ; sinon
  c'est un vrai blocage réseau (pare-feu ou isolation Wi-Fi du routeur).
- BUG CORRIGÉ (23/07/2026) : « Objects are not valid as a React child » au lancement de l'app,
  dans la bannière "Mode hors-ligne" (`App.js`), sur l'affichage de `api.adresseServeur()`.
  Cause probable : sur le téléphone testé, une des sources lues par `obtenirBaseUrl()` (l'API
  historique `Constants.manifest`, gardée en repli pour compatibilité) ne renvoyait pas une vraie
  chaîne de caractères dans ce contexte précis (comportement qui semble varier selon la version
  d'Expo Go). Corrigé en rendant `obtenirBaseUrl()` totalement défensive : chaque source est
  validée avec `chaineValide()` (doit être une vraie chaîne non vide, sinon ignorée), toute la
  fonction est protégée par un `try/catch`, et `adresseServeur()` force `String(...)` en dernier
  rempart — impossible désormais qu'autre chose qu'une chaîne soit renvoyée.
  PROFITE-EN AUSSI : `messageErreurDepuis()` dans `api.js` transforme aussi TOUJOURS le `detail`
  d'une erreur serveur (chaîne, ou liste d'erreurs de validation Pydantic 422) en texte lisible
  avant de le lever comme erreur — même genre de garde-fou, pour une autre source possible du
  même type de plantage.
- OUTIL DE DIAGNOSTIC AJOUTÉ (23/07/2026) : `src/components/LimiteErreur.js`, un composant
  "Error Boundary" React qui enveloppe toute l'app (`App.js`). Si un écran plante au rendu,
  il affiche le message ET la vraie pile de COMPOSANTS (pas la pile technique de React) —
  ça a permis de localiser précisément le bug ci-dessus sans accès à un ordinateur de dev.
  Reste en place en permanence : utile pour tout futur bug de rendu.
- COMPTES (depuis le 20/07/2026) : l'auto-création anonyme de "Hafiz" n'existe plus — il faut un
  vrai compte (pseudo + mot de passe). Voir section "Comptes sécurisés" ci-dessous pour le détail.
- DÉCISION : les CLASSEMENTS (global/poids/salles) ne passent PAS par les endpoints
  `/classement/...` du serveur — l'app récupère juste la LISTE des joueurs (`GET /joueurs`) et
  recalcule le classement EN LOCAL avec `src/logic/classement.js` (déjà testé, déjà utilisé par
  tous les écrans, gère le `moi: true` pour la mise en avant). Ça évite de dupliquer l'affichage
  (couleurs de ligue, badges, mise en forme) pour deux formats de données différents.
- DÉCISION : les POINTS et TITRES restent 100% gérés en LOCAL (comme avant le branchement), parce
  que les duels et défis affichés dans l'app sont encore simulés côté front (voir plus haut). Le
  serveur a bien un compteur de points par joueur (pour les AUTRES joueurs de démo, ex. IronMax
  520 pts), mais celui de "Hafiz" n'est pas encore relié aux boutons de l'app.
- Écran de chargement (« ⏳ Connexion au serveur… ») pendant la tentative de connexion initiale ;
  bannière discrète (« 📡 Mode hors-ligne ») affichée en haut de l'app tant que le serveur n'est
  pas joignable. Si une requête échoue APRÈS la connexion initiale (perf ajoutée en cours de
  route…), l'app repasse silencieusement hors-ligne sans effacer ce que l'utilisateur vient de saisir.
- Dépendance ajoutée : `expo-constants` (détection de l'IP du serveur).

## Comptes sécurisés — fait le 20/07/2026

- Inscription (`POST /auth/inscription`) et connexion (`POST /auth/connexion`) : pseudo + mot de
  passe. Le mot de passe est haché avec PBKDF2-HMAC-SHA256 (200 000 itérations, sel aléatoire par
  compte) — voir `backend/app/auth.py`. DÉCISION : PBKDF2 via `hashlib` (bibliothèque standard de
  Python) plutôt que `bcrypt`, pour éviter d'installer une dépendance compilée (parfois pénible à
  installer sous Windows) — PBKDF2 avec autant d'itérations est tout aussi reconnu comme sûr.
- Connexion réussie → un TOKEN opaque (chaîne aléatoire) est renvoyé et doit être envoyé dans
  l'en-tête `Authorization: Bearer <token>` sur les appels suivants. Le token est stocké dans une
  table `sessions` (pas de JWT — plus simple à comprendre et à invalider : `POST /auth/deconnexion`
  supprime juste la ligne). DÉCISION : pas d'expiration automatique des tokens pour l'instant (projet
  perso, pas de vrais enjeux de sécurité en production) — seule la déconnexion explicite invalide un token.
- `GET /auth/moi` renvoie le profil du joueur connecté à partir du token — utilisé par l'app pour
  vérifier qu'une session sauvegardée est encore valide.
- BUG CORRIGÉ (26/07/2026) : `mesDuels`, `defisFaits` et `mesSeances` (tous des états 100% LOCAUX
  côté app, jamais envoyés au serveur) ne se réinitialisaient PAS en changeant de compte — un
  nouveau compte voyait les duels/défis simulés du compte précédent (ou de mockData.js au tout
  premier lancement). Cause : ces états vivent dans le composant racine `AppInterne`, qui ne
  redémarre pas à la connexion (seul l'écran affiché change entre ConnexionScreen et les onglets).
  Corrigé en les remettant à zéro explicitement dans `entrerEnLigne()` (App.js), appelée à
  CHAQUE connexion/inscription réussie.
- PROPRIÉTÉ : chaque joueur ne peut modifier QUE ses propres données. Protégé par
  `auth.verifier_proprietaire` sur : ajouter une perf, ajouter une séance, valider un défi.
  Une tentative de modifier les données d'un AUTRE joueur renvoie 403.
- DÉCISION IMPORTANTE : un joueur ne peut plus valider SA PROPRE performance en tant que
  "communauté" (403 si tenté) — la vérification communauté n'a de sens que si c'est quelqu'un
  d'autre qui valide. En revanche, la vérification "salle" (partenaire) reste auto-appliquée par
  le joueur affilié (`moi.affilieSalle` côté front) : il n'existe pas encore de vrai compte "salle
  partenaire" distinct pour porter cette action, donc on garde cette simplification jusqu'à ce que
  ce système existe. CONSÉQUENCE CÔTÉ FRONT : le bouton "Envoyer une vidéo" (auto-validation) a
  disparu de l'écran Perfs pour un compte connecté — remplacé par un texte "🕒 En attente" — car il
  échouerait systématiquement. Il ne reste actif qu'en mode hors-ligne (pure simulation locale,
  comme avant). La vraie validation par un AUTRE joueur arrivera avec la tâche "upload vidéo".
- ÉCRAN APP : `src/screens/ConnexionScreen.js` — bascule Se connecter / Créer un compte, avec les
  champs pseudo/mot de passe (+ sexe/poids/salle à l'inscription). Affiché par App.js UNIQUEMENT
  si le serveur répond mais qu'aucune session valide n'est trouvée (si le serveur est injoignable,
  l'app saute directement en mode hors-ligne — pas de compte à proposer si personne ne répond).
- PERSISTANCE : le token est sauvegardé dans `AsyncStorage` (`@react-native-async-storage/async-storage`,
  ajouté comme dépendance) sous la clé `fitnessRoyale.token`, pour ne pas avoir à se reconnecter à
  chaque lancement de l'app. Un bouton "🚪 Se déconnecter" (bas de l'écran Profil) l'efface.
- DONNÉES ABSENTES DES VRAIS COMPTES : `serieJours`, `stats` (victoires/défaites), `affilieSalle`
  ne sont pas encore suivis côté serveur pour un vrai compte (seulement dans mockData.js) — App.js
  leur donne des valeurs par défaut neutres (0, {0,0}, false) pour un compte fraîchement connecté,
  afin que les écrans ne plantent pas. Le taux de victoire affiche "—" plutôt qu'un NaN% si
  victoires+défaites = 0.
- CORRECTION DE BUG (découverte en testant les comptes) : `basededonnees.py` ouvrait une connexion
  SQLite par fonction mais ne la fermait JAMAIS (`with connexion() as conn:` ne fait que
  commit/rollback en Python, pas fermer la connexion) — ça bloquait la suppression du fichier de
  base sous Windows. Corrigé en transformant `connexion()` en vrai gestionnaire de contexte
  (`@contextmanager`) qui ferme la connexion en sortant du bloc `with`.
- MIGRATION DE DONNÉES : l'ancien "Hafiz" créé avant l'existence des comptes (sans mot de passe) a
  été supprimé de la base de dev — il ne pouvait plus jamais se connecter (mot de passe NULL) et
  aurait bloqué le pseudo "Hafiz" pour une vraie inscription. Si tu relances l'app, inscris-toi
  avec un nouveau mot de passe — tes anciennes perfs de test (bench 160kg, etc.) ne sont plus là,
  c'est normal.
- Tests : `backend/tests/test_auth.py` (hachage, sessions, pas de fuite du hash) et
  `backend/tests/test_api_auth.py` (tests d'intégration HTTP complets via `fastapi.testclient` —
  nouvelle dépendance `httpx` ajoutée à `requirements.txt` pour ça). Les deux utilisent une base de
  données TEMPORAIRE (jamais `fitness_royale.db`), en redirigeant `db.CHEMIN_DB` avant les tests.

## Duels en ligne à deux téléphones — fait le 20/07/2026

Le duel BO3 backend (créé plus tôt) est maintenant un VRAI duel en ligne, jouable à deux
téléphones séparés, avec écran dans l'app :

- Flux : le CHALLENGER crée un duel (`POST /duels/creer`, connexion requise) et reçoit un CODE à
  6 caractères (ex. "K7XPQR", sans 0/O/1/I/L pour éviter les confusions) à partager par n'importe
  quel moyen (verbalement, message…). L'ADVERSAIRE le rejoint avec ce code
  (`POST /duels/rejoindre`), ce qui passe le duel de "en_attente" à "en_cours".
- DÉCISION IMPORTANTE — synchronisation SANS WebSocket : chaque joueur soumet SES PROPRES
  répétitions indépendamment depuis SON téléphone (`POST /duels/{id}/rounds/{n}/mes-reps`), le
  round ne se résout que quand les DEUX ont soumis. Pas de temps réel (pas de WebSocket) : l'app
  re-consulte `GET /duels/{id}` toutes les 3 secondes (polling) pour voir les coups de l'autre.
  Le vrai temps réel (push serveur) reste une amélioration future si besoin.
- Règles IDENTIQUES à `src/logic/duels.js` : charge fixe, le plus de reps gagne, BO3, R1 choisi
  par le challenger, R2 par l'adversaire (`POST /duels/{id}/rounds/{1|2}/choisir-exercice`,
  refusé si ce n'est pas ton tour), R3 tiré par l'IA (`POST /duels/{id}/rounds/3/tirer-ia`, charge
  Bronze accessible aux deux). Égalité de reps → personne ne marque, le round reste rejouable
  (re-choisir l'exercice réinitialise les reps du round). Dès 2 victoires, le duel se termine et
  la récompense est ajoutée aux points du vainqueur automatiquement.
- Tables SQLite `duels` (+ colonne `code` UNIQUE, `adversaire_id` NULLABLE tant que personne n'a
  rejoint, statuts 'en_attente'/'en_cours'/'termine') et `duel_rounds` (inchangée). Voir
  `backend/app/basededonnees.py`.
- MIGRATION DE DONNÉES : l'ancien schéma des duels (créés directement avec les 2 joueurs connus,
  sans code) a été recréé — les 2 duels de test de la toute première vérification manuelle du
  backend ont été perdus. Base de dev, sans conséquence (voir `_migrer_schema_duels` dans
  `basededonnees.py`).
- ÉCRAN APP : `src/components/DuelEnLigne.js` — créer/rejoindre par code, jouer son tour (choisir
  l'exercice quand c'est ton tour, entrer tes reps), avec polling automatique. Accessible depuis
  l'onglet Compétition → Défis → "🌐 Duel en ligne", uniquement si connecté (compte réel requis,
  contrairement au duel en direct pass-and-play qui reste local/simulé sur un seul téléphone).
- Après un duel en ligne gagné, `rafraichirMonProfil()` (App.js) recharge les points depuis le
  serveur — contrairement aux duels/défis simulés, les points des VRAIS duels sont gérés par le
  serveur, donc l'app doit les resynchroniser après coup.
- Tests : `backend/tests/test_duels.py` (logique pure : code, verrouillage de round) et
  `backend/tests/test_api_duels.py` (intégration HTTP complète : création, jonction, tours,
  victoire directe, départage, garde-fous — spectateur, mauvais tour, double-jonction…).
- BUG DE TEST DÉCOUVERT ET CORRIGÉ : `db.CHEMIN_DB` est une variable globale du module —
  la rediriger au niveau du FICHIER de test (au lieu de `setUpClass`) faisait que le dernier
  fichier de test importé écrasait le chemin pour tous les autres tests tournant dans le même
  process, mélangeant les comptes entre fichiers de test. Corrigé dans `test_api_auth.py` et
  `test_api_duels.py` (redirection dans `setUpClass`/`tearDownClass`, comme le faisait déjà
  `test_auth.TestSessions`).

## Statut en direct des duels (chrono de série) — fait le 06/08/2026

Demande de Hafiz après avoir testé les duels en ligne : « pas de moyen de vérifier la
performance ». Deux idées écartées avant de choisir celle-ci :
- Vidéo obligatoire par round : trop lourd (upload + attente d'un vote comme pour les perfs).
- Compteur "+1 rep" tapé en direct : IMPOSSIBLE en pratique (ex. développé couché — les mains
  sont occupées par la barre, pas par le téléphone), objection de Hafiz.
- RETENU : un simple statut/chrono en direct, sans preuve formelle mais interactif et jouable
  les mains libres pendant l'effort.
- Flux : une fois l'exercice/charge du round choisis, chaque joueur appuie sur
  "🔴 Je commence ma série" (`POST /duels/{id}/rounds/{n}/commencer`, connexion requise) juste
  avant de poser le téléphone. Le serveur horodate ce côté (`challenger_debut` ou
  `adversaire_debut` dans `duel_rounds`, colonnes ISO ajoutées par migration additive dans
  `basededonnees.py`). L'ADVERSAIRE voit alors, via le polling existant (3s), un chrono qui
  tourne ("🏋️ est en train de faire sa série… Ns") calculé CÔTÉ CLIENT à partir de cet
  horodatage (pas de flux vidéo/audio, juste une présence). Une fois la série finie, le joueur
  appuie sur "⏹ Terminé" (affiche alors le champ de reps, comme avant) puis valide son total —
  la logique de victoire du round n'a PAS changé (le plus de reps gagne), le chrono est purement
  informatif/interactif, jamais utilisé pour trancher.
- Les horodatages sont remis à NULL à chaque nouveau choix d'exercice pour ce round
  (`choisir_exercice_round`) — donc aussi à chaque replay d'un round à égalité, comme les reps.
- ÉCRAN APP : `src/components/DuelEnLigne.js` — nouvel état local `montrerSaisieReps` (passe à
  `true` seulement après "Terminé") et une horloge locale (`setInterval` 1s) qui recalcule les
  secondes écoulées à l'affichage ; le statut de l'ADVERSAIRE (pas commencé / en cours avec son
  propre chrono / déjà fini) est affiché en permanence pendant que je joue mon round, pas
  seulement après avoir soumis mes reps.
- Tests : 5 nouveaux tests dans `backend/tests/test_api_duels.py` (horodatage enregistré côté
  serveur, refus si l'exercice n'est pas encore choisi, refus pour un spectateur, le chrono ne
  change JAMAIS le résultat d'un round à lui seul, remise à zéro au replay). Suite complète :
  119 tests, tous OK.
- BUG CORRIGÉ (09/08/2026) : le chrono affichait "NaNs" sur ANDROID uniquement (fonctionnait
  sur iOS). Cause : `datetime.now().isoformat()` côté serveur produit une précision en
  MICROSECONDES (6 chiffres, ex. `"...T20:15:48.123456"`) — hors de la grammaire stricte du
  format date-heure ISO définie par la norme JS (exactement 3 chiffres de milliseconde). Le
  moteur JS d'Android (Hermes) rejette cette chaîne (`new Date(...)` → `Invalid Date`,
  `.getTime()` → `NaN`), alors que le moteur iOS est plus tolérant et l'acceptait quand même.
  Corrigé à la racine en forçant partout `datetime.now().isoformat(timespec="milliseconds")`
  (`backend/app/main.py`, 5 endroits : chrono de duel, vidéo, chat de clan, programmes,
  entraînements) pour ne générer QUE des horodatages au format standard. Garde-fou ajouté en
  plus côté app (`secondesDepuis()` dans `DuelEnLigne.js`) : si jamais une date était quand même
  illisible, affiche 0 au lieu de "NaN" — pour qu'un futur cas similaire ne casse plus l'affichage.

## Rafraîchissement automatique (classement, profil, vidéos) — fait le 09/08/2026

BUG SIGNALÉ par Hafiz : après avoir voté "valider" sur des vidéos d'autres joueurs, les vidéos
restaient affichées dans "Vidéos à valider" et le classement (Compétition) ne reflétait pas le
changement de statut. Vérifié empiriquement en tapant directement sur l'API (script one-shot,
sans passer par l'app) : le SERVEUR fonctionnait parfaitement (le vote change bien le statut de
la perf en "communaute" et `GET /joueurs` le reflète immédiatement). Le bug était donc 100% côté
app :
- `joueursServeur` (base du classement affiché dans Compétition/Profil) et mon propre profil
  (`mesPerfs`/`mesPoints`/`mesTitres`) n'étaient chargés QU'UNE SEULE FOIS, au démarrage de l'app
  ou à la connexion — jamais réactualisés ensuite. Résultat : même quand le serveur était à jour
  (mon statut de perf changé par le vote d'un autre joueur, un adversaire qui gagne des points…),
  rien ne bougeait à l'écran tant qu'on ne redémarrait pas complètement l'app.
- Corrigé dans `App.js` : nouveau `useEffect` qui re-consulte le serveur toutes les 10 secondes
  (même approche "polling, pas de WebSocket" que les duels en ligne et le chat de clan) tant que
  l'app est en ligne — recharge `listerJoueurs()` (classement) et, si connecté, `monProfil()`
  (mes perfs/points/titres). IMPORTANT : ne touche PAS `maSalle` dans ce rafraîchissement — ce
  champ est volontairement LOCAL (voir plus haut) et un re-fetch périodique aurait sans arrêt
  écrasé une modification de salle faite dans l'app par la valeur (obsolète) du serveur.
- Idem pour la liste "Vidéos à valider" (`PerformancesScreen.js`) : re-consultée toutes les
  10 secondes en tâche de fond (silencieusement, sans spinner, pour ne pas faire clignoter la
  liste), plutôt que seulement au premier chargement de l'écran.
- Le vote lui-même restait déjà instantané pour le VOTANT (la vidéo disparaît immédiatement de
  sa propre liste, mise à jour locale optimiste) — ce correctif concerne les autres écrans/comptes
  qui devaient jusqu'ici attendre un redémarrage de l'app pour voir le changement.

## Défis récurrents (backend) — fait le 20/07/2026

- `backend/app/defis.py` : défi du jour (séance ≥30 min AUJOURD'HUI) et défi de la semaine
  (≥4 séances dans la semaine ISO en cours), basés sur les VRAIES séances enregistrées
  (table `seances`, endpoint `POST/GET /joueurs/{id}/seances`) et la vraie date du jour —
  fini la simulation, le serveur vérifie pour de vrai. Testé dans `backend/tests/test_defis.py`.
  Un défi ne peut être validé qu'une fois par période (jour ou semaine ISO) : table
  `defis_valides`, contrainte UNIQUE (joueur, type, période).
- Endpoints : `GET /joueurs/{id}/defis` (état des 2 défis : réussi ? déjà validé ?),
  `POST /joueurs/{id}/defis/{jour|semaine}/valider` (renvoie 400 si pas réussi, 409 si déjà
  validé ; sinon ajoute les points + le titre pour le défi de la semaine).
- PAS ENCORE branché au front (les boutons "Valider" de l'app restent une simulation locale).

## Upload vidéo + validation communauté — fait le 20/07/2026

Avant, "vérifier une perf par la communauté" était juste un bouton qui flippait le statut sans
aucune preuve. Maintenant, il faut une VRAIE vidéo et un vote d'un AUTRE joueur :

- Flux : le joueur ajoute une perf (statut 'declare'), puis joint une vraie vidéo prise dans sa
  pellicule (`expo-image-picker`) → upload réel du FICHIER (pas juste une URL) vers le serveur
  (`POST /joueurs/{id}/performances/{exercice}/video`, multipart). La perf reste 'declare' tant
  que personne n'a voté — CONFORME à la philosophie du projet (docs/CONTEXTE.md : le classement
  ne doit compter que du vérifié).
- DÉCISION IMPORTANTE — règle de vote "premier arrivé, premier servi" : le PREMIER autre joueur
  qui vote décide, pas de quorum. "Valider" fait vraiment passer la perf en statut 'communaute'
  (compte au classement) ; "refuser" clôt cette tentative (le joueur peut réessayer avec une
  nouvelle vidéo). Choisi pour rester simple — un vrai système à quorum (ex. 3 votes) est une
  amélioration possible si le besoin se fait sentir, notée dans "À faire".
- Stockage : les fichiers vidéo sont sauvegardés sur le DISQUE du serveur (`backend/videos/`,
  créé automatiquement au démarrage), avec un nom de fichier généré aléatoirement (jamais le nom
  fourni par le client — sécurité contre les chemins malveillants). Extensions autorisées : .mp4,
  .mov, .m4v, .avi, .webm. Taille max : 50 Mo. Dépendance ajoutée : `python-multipart` (nécessaire
  à FastAPI pour lire les fichiers envoyés en formulaire).
- Endpoints : `POST /joueurs/{id}/performances/{exercice}/video` (upload, connexion + propriété
  requises), `GET /videos/en-attente` (les vidéos des AUTRES à voter — jamais les tiennes),
  `GET /videos/{id}/fichier` (sert le fichier, pour le lire dans l'app), `POST /videos/{id}/voter`
  (connexion requise, interdit de voter sur sa propre vidéo, interdit de revoter après résolution).
- ÉCRAN APP : dans `src/screens/PerformancesScreen.js` — bouton "📹 Joindre une vidéo" sur une
  perf non vérifiée (ouvre le sélecteur de vidéos du téléphone), et une section "🎥 Vidéos à
  valider" listant les vidéos des autres joueurs avec un lecteur vidéo intégré
  (`expo-av`) et des boutons Valider/Refuser. Dépendances ajoutées : `expo-image-picker`,
  `expo-av`.
- Tests : `backend/tests/test_videos.py` (validation d'extension, génération de nom de fichier)
  et `backend/tests/test_api_videos.py` (intégration HTTP complète AVEC upload multipart réel :
  upload, garde-fous de propriété, liste filtrée, vote qui fait vraiment passer la perf en
  "communaute", interdiction de voter sur soi-même/de revoter). Base de données ET dossier vidéo
  redirigés vers des emplacements temporaires pendant les tests (jamais `backend/videos/` ni
  `fitness_royale.db`).

### AUCUN stockage permanent des vidéos — fait le 20/08/2026

Demande de Hafiz : « je ne veux même pas que les vidéos soient stockées ». Clarifié ensemble :
la vidéo reste un moyen de preuve valide, mais le FICHIER ne doit jamais rester sur le serveur
au-delà du temps nécessaire à un vote.

- `regles_videos.supprimer_fichier(nom_fichier)` (`backend/app/videos.py`) efface le fichier du
  DISQUE — appelée dans `POST /videos/{id}/voter` (main.py) juste après avoir résolu le vote,
  que la perf soit validée OU refusée. Idempotente (`unlink(missing_ok=True)`).
- CE QUI RESTE EN BASE, CE QUI DISPARAÎT DU DISQUE : la ligne `preuves_video` (statut, qui a
  voté, quand) n'est PAS supprimée — c'est une trace légère, pas un fichier. Seul le contenu
  binaire disparaît. `GET /videos/{id}/fichier` renvoie donc 404 après résolution (le code
  gérait déjà ce cas : `chemin.exists()` avant de servir le fichier — aucun changement là).
- AUCUN changement côté app : `PerformancesScreen.js` retire déjà la vidéo de la liste locale
  dès que le vote est envoyé (mise à jour optimiste), donc il ne redemande jamais un fichier
  déjà résolu.
- LIMITE CONNUE (assumée, pas dans le périmètre demandé) : une vidéo qui reste indéfiniment
  "en_attente" (personne ne vote) reste stockée tant que ça dure — pas de nettoyage automatique
  par ancienneté pour l'instant. À revoir si le besoin se présente.
- Tests : 3 nouveaux dans `test_api_videos.py` — le fichier disparaît du disque après validation
  ET après refus (`chemin.exists()` avant/après + `GET /fichier` → 404), et la TRACE en base
  (statut de la perf) survit bien à la suppression du fichier. Suite complète : 194 tests, OK.

## Validation sans vidéo — fait le 09/08/2026

Demande de Hafiz : « crée un moyen de valider les perfs sans passer par la vidéo ». Deux
mécanismes ajoutés en parallèle de la vidéo (qui reste disponible) :

**1. Code partenaire (comme les duels en ligne)** — pour un partenaire de salle PRÉSENT au
moment de la perf :
- Flux : le joueur génère un code à usage unique pour SA perf déclarée
  (`POST /joueurs/{id}/performances/{exercice}/code-validation`, connexion + propriété requises,
  refusé si la perf est déjà vérifiée) — même génération de code que les duels
  (`regles_duels.generer_code()`, réutilisée telle quelle). Il le partage verbalement à son
  partenaire, qui le saisit sur SON téléphone (`POST /validations/rejoindre`, connexion requise,
  refusé si c'est sa propre perf ou si le code a déjà servi) → la perf passe directement en
  "salle". Table `codes_validation` (voir `basededonnees.py`).
- DÉCISION : contrairement au vote vidéo/communauté, ce chemin donne le statut "salle" (pas
  "communaute") — cohérent avec le sens du statut existant (un partenaire physiquement présent),
  et c'est un premier vrai pas vers le "vrai système de salle partenaire" noté dans "À faire"
  (reste néanmoins n'importe quel autre joueur, pas encore un compte "salle" certifié).

**2. Vote communauté sans preuve jointe** — sur simple confiance, comme le vote vidéo mais sans
vidéo à regarder :
- Flux : dès qu'une perf est 'declare', elle apparaît automatiquement dans la liste
  `GET /performances/a-valider-sans-video` de TOUS LES AUTRES joueurs (pas besoin d'une action
  de l'auteur pour la "soumettre" — elle y est déjà). Même règle "premier vote décide" que la
  vidéo : `POST /joueurs/{id}/performances/{exercice}/voter-sans-video` fait passer la perf en
  "communaute" si validé, ne change rien si refusé (la perf reste 'declare', quelqu'un d'autre
  peut revoter plus tard). Table `votes_perf_declaree` (contrainte UNIQUE par (perf, votant) —
  empêche un même votant de voter deux fois tant que la perf reste en attente).
- DÉCISION IMPORTANTE : une perf qui a déjà une VIDÉO en attente n'apparaît PAS dans cette liste
  (filtre `NOT EXISTS` sur `preuves_video` dans `perfs_declarees_en_attente()`) — on préfère que
  le vote se base sur la vidéo (plus rigoureuse) si elle existe, pour éviter qu'un joueur valide
  "à l'aveugle" une perf qui a justement une preuve disponible juste à côté.
- Ce mécanisme est le PLUS FACILE À ABUSER des trois (aucune preuve, juste la confiance) — accepté
  comme compromis volontaire pour un projet perso, noté explicitement dans le code.
- ÉCRAN APP : `src/screens/PerformancesScreen.js` — sur chaque perf non vérifiée, deux boutons
  "📹 Vidéo" / "🔑 Code partenaire" (le code généré s'affiche en grand dans la carte, avec un
  lien "Fermer" une fois partagé) ; une carte "🔑 Valider la perf d'un partenaire" (champ de
  saisie de code, même style que rejoindre un duel) ; une section "🤝 Perfs à valider (sans
  preuve)" listant les perfs déclarées des autres avec Valider/Refuser (même style que "Vidéos à
  valider", sans lecteur vidéo). Rafraîchie automatiquement toutes les 10s comme le reste (voir
  "Rafraîchissement automatique").
- Tests : `backend/tests/test_api_validation.py` — 13 tests d'intégration HTTP (flux complet des
  deux mécanismes, garde-fous de propriété/auto-vote/double-vote/code déjà utilisé, exclusion
  d'une perf avec vidéo en attente). Suite complète : 136 tests, tous OK.

## Chat de clan — fait le 20/07/2026

Chaque salle de gym = un clan avec son propre chat, réservé à ses membres :

- DÉCISION : le chat est scopé par SALLE (texte libre du profil), pas par un vrai objet "clan" en
  base — plus simple, cohérent avec le reste de l'app (classement Salles fonctionne pareil).
  Réservé aux MEMBRES : le serveur vérifie que `courant.salle == salle` du chat demandé (403
  sinon) — un joueur sans salle, ou d'une autre salle, ne peut ni lire ni écrire.
- Endpoints : `GET /clans/{salle}/messages` (les 200 derniers messages, chronologiques),
  `POST /clans/{salle}/messages` (connexion + appartenance à la salle requises).
- ÉCRAN APP : nouvel onglet "💬 Clan" (le dernier) — `src/screens/ClanScreen.js`.
  Bulles de discussion façon messagerie, rafraîchissement automatique toutes les 4 secondes
  (polling, même approche que les duels en ligne — pas de WebSocket). Si pas connecté ou pas de
  salle renseignée, affiche une explication au lieu du chat.
- Tests : `backend/tests/test_api_clan.py` (intégration HTTP complète : membre peut lire/écrire,
  non-membre refusé en lecture ET en écriture, joueur sans salle n'a accès à aucun clan, ordre
  chronologique, message vide refusé).

## Avatar évolutif — fait le 20/07/2026

L'apparence de l'avatar change selon la ligue (palier moyen), du gris terne (Aucune) à l'aura
violette du Royal :

- `src/components/AvatarJoueur.js` : cercle avec l'initiale du pseudo, entouré d'un anneau dont
  la couleur ET l'épaisseur augmentent avec la ligue (`couleursLigues` de `clubSP.js`, déjà
  utilisées ailleurs dans l'app), une lueur (ombre colorée) à partir de Gold, et un petit emblème
  (🥉🥈🥇⭐⚡👑) qui apparaît en incrustation à partir de Bronze.
  ⚠️ PÉRIMÉ DEPUIS LE 08/11/2026 : l'emblème est l'ICÔNE DE L'ARÈNE de la ligue (dessinée,
  teintée à sa couleur) et le disque n'est plus cyan — voir « La DA de l'Entraînement sur les
  cinq autres onglets ».
- DÉCISION : pas de vraies illustrations (personnage, équipement) — ça demanderait de vrais
  visuels dessinés sur mesure, hors de portée de ce qui peut être généré ici. L'évolution se joue
  sur la couleur/l'anneau/l'emblème, qui est déjà un signal visuel clair et cohérent avec le reste
  de l'identité visuelle de l'app (mêmes couleurs de ligue que le classement). Noté dans "À faire"
  si de vraies illustrations sont voulues plus tard.
- Utilisé dans l'écran Profil (grand format, 72px) et dans chaque ligne du classement (petit
  format, 36px) — l'avatar de tout le monde évolue, pas seulement le tien.

## Entraînement (programmes + journal de séance) — fait le 26/07/2026

Nouvel onglet "💪 Entraînement" — un outil de suivi perso, complètement
SÉPARÉ du système de paliers Club SP :

- DÉCISION IMPORTANTE — INDÉPENDANCE TOTALE du barème Club SP : rien dans cette section ne touche
  à la table `performances` ni au classement. Les exercices sont en texte libre (pas besoin de
  coller aux noms exacts du barème). L'utilisateur met à jour ses perfs OFFICIELLES à la main dans
  l'onglet Perfs, séparément. Vérifié par test (`test_api_entrainement.py`) : logger une séance ne
  change jamais `performances`.
- **Programmes** : créés de zéro par l'utilisateur (pas de modèles pré-faits) — un nom + une liste
  d'exercices, chacun avec un objectif séries × reps. `POST /joueurs/{id}/programmes`,
  `GET /joueurs/{id}/programmes`, `GET /programmes/{id}`, `DELETE /programmes/{id}`.
- **Journal de séance (workout log)** : pendant une séance, on logue chaque série réellement faite
  (exercice, numéro de série, reps, poids) — soit depuis un programme (liste pré-remplie), soit en
  "séance libre" (exercices ajoutés à la volée). Une séance loggée est datée.
  `POST /joueurs/{id}/entrainements` (toutes les séries d'un coup), `GET /joueurs/{id}/entrainements`.
- **Surcharge progressive v2** (`src/logic/surchargeProgressive.js`, demande de Hafiz du
  12/08/2026) — trois aides affichées sous CHAQUE exercice pendant une séance, toutes calculées
  CÔTÉ APP depuis `entrainements` (aucun endpoint, marche hors-ligne) :
  1. **Suggestion de charge** (`suggererProchaineSerie`) — double progression : tant que
     l'objectif de reps du programme n'est pas atteint on propose +1 rep à charge égale ; une
     fois atteint on monte la charge (+2,5 kg, ou +1 kg sous 20 kg) et on revient à l'objectif
     de reps. Exercice au poids du corps (poids 0) : on ne propose que des reps en plus.
     Affiché « 🎯 Aujourd'hui : 102.5 kg × 8 reps — objectif de 8 reps atteint à 100 kg ».
  2. **Record personnel** (`recordPersonnel`) — la série la plus lourde jamais faite (à poids
     égal, celle avec le plus de reps). `bat_le_record()` compare les séries saisies dans la
     séance EN COURS au record : le badge « 🏆 NOUVEAU RECORD ! » apparaît en direct, avant même
     d'avoir terminé la séance. Section récapitulative « 🏆 Mes records » dans l'accueil
     (`tousLesRecords`, triée du plus lourd au plus léger).
  3. **Détection de stagnation** (`detecterStagnation`) — si sur les 3 dernières séances de cet
     exercice la charge max n'a jamais dépassé celle de la plus ancienne des trois, alerte
     « ⚠️ Bloqué à 100 kg depuis 3 séances ». Disparaît dès que la charge repart.
  - DÉCISION : ces trois fonctions reçoivent TOUT l'historique, SANS filtrer sur la date du jour.
    La séance en cours n'est pas encore dans `entrainements` (elle vit dans `seriesLoggees`
    jusqu'à « Terminer »), donc aucun risque de se comparer à soi-même — et si une séance a déjà
    été loggée le même jour, elle est bien prise en compte (un premier essai filtrait
    `date < aujourd'hui` et affichait un record périmé après une 2e séance dans la journée).
    `trouverDernieresSeries` (le « Dernière fois : … » historique) garde lui son filtre par date.
  - Vérifié : historique squat bloqué à 100 kg × 3 séances → les 3 aides s'affichent ensemble ;
    saisir 102,5 kg déclenche « 🏆 NOUVEAU RECORD ! » en direct ; après enregistrement, la
    suggestion passe à 105 kg et l'alerte de stagnation disparaît.
- **Surcharge progressive (v1, endpoint historique)** : `GET /joueurs/{id}/exercices/{exercice}/dernier?avant=AAAA-MM-JJ`
  renvoie les séries du dernier entraînement contenant cet exercice, AVANT la date donnée (jamais
  la séance en cours). Le FRONT calcule en fait ça localement à partir de la liste déjà chargée
  (`trouverDernieresSeries` dans `EntrainementScreen.js`) — marche aussi hors-ligne, évite un
  aller-retour réseau supplémentaire à chaque exercice. L'indicateur ↑/=/↓ compare le poids maxi
  loggé aujourd'hui à celui de la dernière fois.
- DÉCISION — lien avec le compteur hebdo du Profil : une séance loggée depuis cet onglet appelle
  `ajouterSeanceLocale(minutes)` dans `App.js`, qui alimente le même `mesSeances` que le bouton
  "➕ Séance" du Profil. Comme il n'y a pas de champ durée dans le journal de séance, la durée est
  ESTIMÉE (≈3 min par série, 20 min minimum) — simplification pour ne pas demander deux fois la
  même info à l'utilisateur. Reste LOCAL comme le reste de `mesSeances` (pas encore envoyé au
  serveur, voir "À faire").
- Mode hors-ligne : programmes et séances vivent d'abord en état local (React), avec synchro au
  serveur en tâche de fond si connecté (même schéma que `ajouterPerf` : mise à jour optimiste,
  l'échec réseau ne bloque rien). Hors-ligne, tout fonctionne mais rien n'est sauvegardé au
  redémarrage de l'app (pas de persistance locale via AsyncStorage pour l'instant).
- Tests : `backend/tests/test_api_entrainement.py` — 14 tests d'intégration HTTP (créer/lister/
  supprimer un programme, garde-fous de propriété, logger une séance libre ou depuis un programme,
  historique dans le bon ordre, calcul correct des dernières séries avant une date donnée).

## Critère de classement : la polyvalence récompensée — fait le 09/08/2026

Demande de Hafiz : « les plus haut dans le classement sont ceux qui ont des performances dans
le plus d'exercices possible, et la ligue finale représente ta moyenne dans tous les exercices ».
- AVANT : le palier moyen (= score de classement = ligue affichée) se calculait UNIQUEMENT sur
  les exercices que le joueur avait VÉRIFIÉS. Conséquence : un joueur avec UN SEUL exercice au
  palier max (ex. Royal) avait la même moyenne (donc le même rang potentiel) qu'un joueur maxé
  sur TOUS les exercices — rien ne récompensait la polyvalence.
- MAINTENANT : `moyennePaliers()` (`src/logic/classement.js`, portage identique dans
  `backend/app/logique.py`) divise la somme des paliers vérifiés par le NOMBRE TOTAL d'exercices
  du barème (15, homme comme femme) — PAS par le nombre d'exercices vérifiés. Un exercice non
  vérifié compte donc pour 0 dans la moyenne. UNE SEULE formule suffit à obtenir les deux
  effets demandés : (1) plus un joueur a de perfs vérifiées, plus sa moyenne (et son rang)
  monte — à niveau égal par exercice, la polyvalence gagne ; (2) la ligue affichée EST déjà
  cette moyenne sur la totalité du barème, donc "atteindre Royal" veut maintenant dire "être au
  palier Royal en moyenne sur les 15 exercices", pas sur un seul.
- CONSÉQUENCE IMPORTANTE : les ligues sont mécaniquement beaucoup plus dures à atteindre
  qu'avant (il faut des perfs vérifiées sur BEAUCOUP d'exercices, pas juste 1 ou 2) — c'est le
  comportement voulu, mais bon à savoir si un joueur de test semble "redescendre" de ligue après
  ce changement : c'est normal, pas un bug.
- Le classement par salle (`classerSalles`) utilise déjà `moyennePaliers()` en interne, donc
  hérite automatiquement de la même règle sans changement de code séparé.
- Tests : `test_logique.py` mis à jour (moyenne de Hafiz recalculée : 11 paliers vérifiés / 15
  exercices = 0.73, ligue "Bronze" au lieu de "Gold") + nouveau test dédié
  `test_la_polyvalence_prime_sur_un_seul_exercice_pousse_a_fond` qui vérifie noir sur blanc
  qu'un joueur avec 4 exercices à Gold passe DEVANT un joueur avec 1 seul exercice à Royal.
  Suite complète : 120 tests, tous OK.

## Classement par exercice — fait le 09/08/2026

Demande de Hafiz : « comme pour le classement au poids du corps on devrait ajouter un classement
par exercices » — un 4e mode dans Compétition, à côté de Global / Par poids / Salles.

- `classerParExercice(joueurs, exercice)` (`src/logic/classement.js`, portage identique
  `classer_par_exercice()` dans `backend/app/logique.py`) : classe les joueurs ayant une perf
  VÉRIFIÉE sur CET exercice précis, par PALIER atteint sur cet exercice (pas la moyenne globale).
  `listeExercicesClassement` exporte la liste des 15 exercices (identique aux deux sexes).
- DÉCISION IMPORTANTE — départage aux POINTS, jamais à la valeur brute (kg/reps) : à palier
  égal sur un exercice, comparer les kg directement entre un homme et une femme serait injuste
  (échelles de barème différentes, ex. Gold homme = 100kg au développé couché contre 45kg chez
  la femme) — le palier normalise déjà cette différence, comme partout ailleurs dans l'app. Une
  première version départageait à la valeur brute ; corrigée avant même d'arriver en test manuel
  (repérée en écrivant le test croisé homme/femme, voir `test_classement_par_exercice`).
  Les joueurs sans perf vérifiée sur l'exercice choisi sont simplement absents de cette liste
  (pas de "0" affiché).
- ÉCRAN APP : `CompetitionScreen.js` — nouveau mode "🏋️ Par exercice" avec un sélecteur déroulant
  (même composant visuel que le choix d'exercice ailleurs dans l'app) pour choisir LEQUEL des
  15 exercices afficher ; défaut = premier exercice de la liste. Chaque ligne montre la valeur
  brute (kg ou reps) ET le palier atteint sur CET exercice (ex. "125 kg • Legend"), contrairement
  au classement global qui n'affiche jamais de valeur — ici c'est la perf de l'exercice affiché,
  pas le score interne de classement, donc pas de souci à la montrer.
- Tests : `test_logique.py` — classement correct par palier, perfs non vérifiées exclues,
  départage aux points vérifié explicitement entre un homme et une femme à palier égal.
  Suite complète : 123 tests, tous OK.

## Hébergement du backend (Fly.io) — fait le 09/08/2026

Objectif de Hafiz : pouvoir utiliser Fitness Royale (mobile ET une future version web) « n'importe
où », pas seulement sur le Wifi du PC. Ça demande d'héberger le backend sur un vrai serveur
internet à une adresse FIXE (au lieu du PC local détecté automatiquement par IP LAN).

- DÉCISION — Fly.io plutôt que Render/Railway : le backend utilise SQLite (un simple FICHIER)
  ET stocke les vidéos uploadées directement sur le DISQUE du serveur. La plupart des offres
  gratuites (Render en particulier) ont un disque ÉPHÉMÈRE — tout est effacé à chaque
  redéploiement/redémarrage, ce qui perdrait tous les comptes et vidéos. Fly.io propose des
  VOLUMES PERSISTANTS à faible coût (quelques dollars/mois grand max pour un usage perso, carte
  bancaire requise même pour rester dans les limites gratuites). Alternative notée pour plus tard :
  migrer vers une base Postgres + un stockage objet managés (Supabase/Neon/R2) permettrait un
  hébergement 100% gratuit sur Render, mais demande une réécriture de `basededonnees.py` et
  `videos.py` — pas fait pour l'instant, gardé en tête si le besoin de scaler se présente.
- CHANGEMENT DE CODE (minimal, pour garder le comportement local identique) : `basededonnees.py`
  et `videos.py` lisent maintenant la variable d'environnement `FITNESS_ROYALE_DATA_DIR` pour
  savoir où vivent la base SQLite et le dossier des vidéos. Si elle n'est PAS définie (cas normal
  en local), rien ne change : même chemin qu'avant (`backend/`). En hébergement, le `Dockerfile`
  la fixe à `/data`, qui correspondra au volume persistant Fly.io monté à cet endroit.
- CORS ajouté (`CORSMiddleware`, ouvert à tous les domaines) dans `main.py` — nécessaire pour
  qu'un futur frontend WEB hébergé sur un domaine différent du backend puisse l'appeler (le
  navigateur bloque sinon les requêtes entre domaines différents). Ne concerne PAS l'app mobile
  (Expo Go / APK) : seuls les navigateurs appliquent cette règle.
- Nouveaux fichiers : `backend/Dockerfile` (image de prod, sans `--reload`) et
  `backend/.dockerignore` (exclut tests/, la base et les vidéos LOCALES de l'image).
- ÉTAPES MANUELLES (Hafiz doit les faire lui-même — création de compte + carte bancaire,
  impossible à faire à sa place) :
  1. Installer flyctl : `powershell -Command "iwr https://fly.io/install.ps1 -useb | iex"`
     (puis rouvrir le terminal pour que la commande `fly` soit reconnue).
  2. `fly auth signup` (ou `fly auth login` si déjà un compte) — ouvre le navigateur.
  3. Depuis le dossier `backend/` : `fly launch` — détecte le Dockerfile, demande un nom
     d'appli (unique sur Fly, ex. `fitness-royale-api`) et une région (ex. `cdg` = Paris) ;
     répondre NON à la création d'une base Postgres/Redis proposée (pas besoin, on garde
     SQLite) et NON à "déployer maintenant" (il manque encore le volume).
  4. Créer le volume persistant : `fly volumes create fitness_royale_data --region <région
     choisie à l'étape 3> --size 1` (1 Go, largement suffisant pour commencer).
  5. Ouvrir le `fly.toml` généré et ajouter (mêmes noms que l'étape 4 et le Dockerfile) :
     ```toml
     [mounts]
       source = "fitness_royale_data"
       destination = "/data"
     ```
  6. Déployer : `fly deploy` (pas besoin de Docker installé en local — Fly construit l'image
     à distance si aucun Docker local n'est détecté).
  7. Vérifier : ouvrir `https://<nom-de-l-appli>.fly.dev/sante` dans un navigateur → doit
     afficher `{"statut":"ok"}`. C'est la nouvelle ADRESSE FIXE du backend.
- À FAIRE ENSUITE (pas fait dans cette tâche, prochaine étape séparée) : brancher l'app sur cette
  adresse fixe au lieu de l'IP LAN auto-détectée — soit en définissant `expo.extra.apiUrl` dans
  `app.json` pour un futur build APK (voir `src/api.js`, cette source est déjà prioritaire sur
  la détection automatique), soit comme base de l'URL utilisée par la future version web.

## Hébergement gratuit : Render + Neon (double moteur SQLite/Postgres) — fait le 24/08/2026

Suite de « Hébergement du backend (Fly.io) » ci-dessus : Fly.io demande une carte bancaire même
pour rester dans les limites gratuites. Demande de Hafiz : un hébergement **gratuit**, à
condition que la base de comptes/perfs **survive** aux redémarrages (pas d'option éphémère).

- DÉCISION — Render (serveur web gratuit) + Neon (Postgres gratuit), pas Fly.io : Render offre
  750h/mois gratuites SANS carte bancaire, mais SANS disque persistant — or le backend stockait
  jusqu'ici tout (comptes, perfs, vidéos) dans un simple fichier SQLite sur ce disque, qui serait
  donc effacé à chaque redémarrage. Solution : sortir la base de données du serveur web et la
  confier à Neon, un Postgres géré gratuit qui ne pause ni n'expire jamais (contrairement à
  Supabase gratuit — pause après 7 jours d'inactivité — et à l'offre Postgres gratuite de Render
  elle-même — expire après 30 jours). Recherché et comparé le 24/08/2026.
- COMPROMIS ACCEPTÉ PAR HAFIZ — le réveil du serveur : Render gratuit MET EN VEILLE le service
  après 15 min sans requête, et met jusqu'à ~1 minute à répondre à la requête qui le réveille.
  Alternative (Fly.io toujours actif, payant) proposée et REFUSÉE par Hafiz au profit du gratuit :
  « Oui, je gère l'attente dans l'app » — d'où le nouvel écran « 🔄 Réveil du serveur… » côté app
  (voir plus bas) plutôt qu'un vrai serveur toujours réveillé.
- ⚠️ RISQUE IDENTIFIÉ, PAS ENCORE TRAITÉ — vidéos en attente de vote : le disque de Render étant
  éphémère, une vidéo tout juste uploadée (voir « Upload vidéo… — AUCUN stockage permanent ») peut
  disparaître si le serveur se met en veille (ou redémarre) AVANT qu'un autre joueur ait voté
  dessus — pas de perte pour les vidéos déjà tranchées (elles sont de toute façon supprimées après
  coup), mais une vidéo en attente perdue forcerait à la re-uploader. Pas bloquant pour un usage
  perso à faible fréquence, mais à garder en tête si le besoin de fiabiliser se présente (ex.
  stocker les vidéos en attente sur un stockage externe comme Neon/S3 plutôt que le disque local).

### Double moteur de base de données (`backend/app/basededonnees.py`)

- DÉCISION DE CONCEPTION : plutôt que de réécrire le fichier pour Postgres (cassant SQLite), les
  77 fonctions d'accès aux données restent quasi INCHANGÉES — toute la différence entre les deux
  moteurs est concentrée dans une poignée d'outils en tête de fichier :
  - `_moteur_actuel()` : lit la variable d'environnement `DATABASE_URL` — absente = SQLite
    (comportement inchangé, y compris pour TOUTE la suite de tests, aucune dépendance réseau) ;
    présente = Postgres, via `psycopg`.
  - `connexion()` ouvre le bon moteur mais renvoie toujours un objet `.execute(sql, params)` qui
    se comporte PAREIL des deux côtés (mêmes `?` en paramètres — `_traduire()` les convertit en
    `%s` uniquement côté Postgres —, même accès `ligne["colonne"]`, même `.lastrowid`).
  - `ErreurIntegrite` remplace `sqlite3.IntegrityError` partout où le code appelant (main.py)
    doit réagir à une violation de contrainte UNIQUE — il n'a donc plus jamais besoin de savoir
    quel moteur est actif. `main.py` n'importe même plus `sqlite3`.
  - `_TABLES_BASE` + `_executer_tables_base()` remplacent l'ancien bloc `executescript()` (SQLite
    uniquement) par une liste de `CREATE TABLE` exécutés un par un ; sur Postgres,
    `INTEGER PRIMARY KEY AUTOINCREMENT` devient `SERIAL PRIMARY KEY` par simple substitution de
    texte (seule vraie différence de dialecte entre les deux moteurs sur ce bloc).
    ⚠️ RÈGLE À RETENIR : toute création de table DOIT passer par
    `_executer_creation_table()` (ou vivre dans `_TABLES_BASE`), JAMAIS par un `conn.execute()`
    direct — sinon elle contourne cette traduction et plante sur Postgres (voir le bug du
    25/08/2026 ci-dessous).
  - Les `INSERT OR IGNORE` (syntaxe SQLite) sont devenus `ON CONFLICT (...) DO NOTHING`
    (portable, supporté par SQLite 3.24+ ET Postgres).
  - Chaque INSERT dont le code appelant a besoin de l'id généré porte maintenant `RETURNING id`
    (portable aussi, SQLite 3.35+ le supporte) au lieu de dépendre de `cursor.lastrowid`
    (spécifique à SQLite, inexistant sur Postgres).
- BUG DÉCOUVERT ET CORRIGÉ EN TESTANT (24/08/2026) : ajouter `RETURNING id` partout a cassé la
  suite de tests SQLite (`sqlite3.OperationalError: cannot commit transaction - SQL statements
  in progress`, 14 échecs). Cause : sur SQLite, un `INSERT ... RETURNING` laisse le curseur dans
  un état « requête en cours » tant que sa ligne de résultat n'est pas lue — `commit()` échoue
  si une requête est encore « en cours » sur la connexion. Corrigé en lisant IMMÉDIATEMENT cette
  ligne dans `_ConnexionAdaptee.execute()` (dès l'exécution, pour les deux moteurs, pas seulement
  à la lecture de `.lastrowid`) — `_CurseurAdapte` expose ensuite la valeur déjà lue. Repéré la
  fonction fautive `planifier_lot()` teste maintenant `curseur.lastrowid is not None` plutôt que
  `curseur.rowcount == 1` (peu fiable pour un INSERT ignoré par `ON CONFLICT DO NOTHING RETURNING`).
  Suite complète re-testée après coup : 194 tests, tous OK — comportement SQLite strictement
  inchangé.
- BUG DÉCOUVERT ET CORRIGÉ AU PREMIER VRAI DÉPLOIEMENT (25/08/2026) :
  `psycopg.errors.SyntaxError: syntax error at or near "AUTOINCREMENT"` au démarrage sur
  Render+Neon. Cause : 5 tables ajoutées à `initialiser()` APRÈS la migration (`cycles`,
  `cycle_programmes`, `objectifs_series`, `groupes_exercices`, `planning`) appelaient
  `conn.execute()` directement avec leur `CREATE TABLE` brut — elles contournaient donc la
  traduction `AUTOINCREMENT` → `SERIAL` qui ne vivait que dans `_executer_tables_base()`, la
  boucle du schéma de base. Le piège venait de la FORME du code : la traduction était enfouie
  dans une fonction dédiée au seul `_TABLES_BASE`, rien n'empêchait d'ajouter une table à côté.
  Corrigé en extrayant la traduction dans `_executer_creation_table(conn, sql)`, utilisée par
  TOUTES les créations de tables (schéma de base ET ajouts ultérieurs) — un seul chemin possible.
- Dépendance ajoutée : `psycopg[binary]` (`backend/requirements.txt`).
- ✅ VALIDÉ EN CONDITIONS RÉELLES (25/08/2026) contre le vrai Neon, après le correctif ci-dessus :
  `GET /sante` → `{"statut":"ok"}` et `GET /joueurs` renvoie les 5 joueurs de démo avec leurs
  performances — donc les tables ont bien été CRÉÉES sur Postgres *et* remplies (une vraie
  écriture, pas juste un démarrage). Le chemin SQLite reste couvert par toute la suite de tests.

### Réveil du serveur, côté app (`src/api.js`, `App.js`)

- `verifierConnexion(onReveil)` (`src/api.js`) tente d'abord un appel rapide (`DELAI_MAX_MS`,
  4s — le cas normal, serveur déjà éveillé ou en LAN local sans mise en veille). S'il échoue,
  appelle `onReveil()` puis retente avec un délai bien plus patient (`DELAI_REVEIL_MS`, 55s) —
  assez pour couvrir le réveil Render le plus lent observé en pratique (~1 min).
  Le helper interne `appel()`/`get()` accepte désormais un délai en paramètre (au lieu d'une
  constante figée) uniquement pour permettre ce cas précis ; tous les autres appels de l'app
  gardent le délai court habituel (une vraie coupure ne doit pas faire attendre l'utilisateur
  une minute sur une action normale, seulement sur la toute première connexion).
- `App.js` : nouvel état `reveil`, passé comme callback à `verifierConnexion()` au démarrage.
  L'écran de chargement affiche « 🔄 Réveil du serveur… (jusqu'à 1 min) » au lieu de
  « ⏳ Connexion au serveur… » pendant ce second essai — pour ne pas laisser croire à une panne.

### Déploiement effectif — fait le 25/08/2026

Les comptes externes ont été créés par Hafiz (impossible à faire à sa place), le reste enchaîné
dans la foulée. Tout est en place :

- **GitHub** : https://github.com/jaggerjack49-maker/FitnessRoyale (`origin`, branche `master`).
  Le dépôt local n'avait AUCUN commit avant le 25/08/2026 — Git n'avait jamais servi sur ce
  projet ; le premier commit couvre donc tout l'état v0.7 d'un coup. Render se branche sur ce
  dépôt et REDÉPLOIE AUTOMATIQUEMENT à chaque `git push` sur `master` (utile à savoir : pousser
  du code backend cassé met le serveur en ligne hors service).
- **Neon** : projet Postgres gratuit, `DATABASE_URL` posée UNIQUEMENT dans les variables
  d'environnement du service Render (jamais dans le code ni dans le dépôt — elle contient le mot
  de passe de la base).
- **Render** : service `fitnessroyale`, adresse fixe **https://fitnessroyale.onrender.com**.
  Root Directory `backend`, Build `pip install -r requirements.txt`, Start
  `uvicorn app.main:app --host 0.0.0.0 --port $PORT`, plan Free.
  PIÈGE RENCONTRÉ : le champ « Root Directory » n'avait pas été pris en compte à la création du
  service → `Could not open requirements file`. Il se corrige dans Settings → Build & Deploy,
  puis « Manual Deploy » (changer un réglage ne redéploie pas tout seul).

### L'app parle au serveur en ligne — fait le 25/08/2026

- `expo.extra.apiUrl` (app.json) et `API_URL` (eas.json, profils preview ET production) pointent
  désormais sur `https://fitnessroyale.onrender.com` au lieu de l'IP du PC. Comme cette source
  est la PREMIÈRE lue par `obtenirBaseUrl()` (`src/api.js`), l'app utilise le serveur en ligne
  PARTOUT — Expo Go, version web et APK — sans dépendre du Wi-Fi de la maison ni du PC allumé.
  Ça rend caduque l'alerte « si l'IP du PC change, refaire un build » de la section « APK Android
  installable » : l'adresse est maintenant fixe.
- `usesCleartextTraffic` (plugin `expo-build-properties`, app.json) a été RETIRÉ : il n'existait
  que pour autoriser le `http://` non chiffré vers le PC, or Render est en `https://`. La
  dépendance `expo-build-properties` reste installée (inutilisée) au cas où.
- POUR REDÉVELOPPER CONTRE LE BACKEND LOCAL : mettre `expo.extra.apiUrl` à `null` dans app.json —
  la détection automatique de l'IP du PC reprend la main (mode LAN uniquement). C'est écrit en
  commentaire en tête de `src/api.js`.
- ⚠️ PIÈGE QUI A COÛTÉ DU TEMPS — le CACHE DE TRANSFORMATION DE METRO : après avoir changé
  `extra.apiUrl` dans app.json, la version web continuait d'aller sur `localhost:8000`. La
  config était pourtant juste (`npx expo config --type public` affichait la bonne adresse) et
  le bundle « simple » (`AppEntry.bundle?platform=web&dev=true`) la contenait bien — mais le
  bundle RÉELLEMENT chargé par le navigateur (avec ses paramètres complets, dont
  `transform.engine=hermes`) portait encore `"extra":{"apiUrl":{}}`, une valeur périmée servie
  depuis le cache. Redémarrer le serveur, vider `.expo/` ou le cache du navigateur NE SUFFIT
  PAS : le manifeste est inliné à la TRANSFORMATION, dont le cache vit ailleurs. Il faut
  supprimer `node_modules/.cache` ET `%TEMP%/metro-cache` (+ `%TEMP%/metro-file-map-*`), ou
  lancer `npx expo start --clear`. À refaire à chaque modification de `extra` dans app.json.
  LEÇON DE MÉTHODE : le symptôme (« l'app ignore extra.apiUrl ») ressemblait à un bug de code,
  et une première « correction » de `obtenirBaseUrl()` a été écrite puis ANNULÉE — c'est en
  comparant le bundle servi à la config résolue, puis en lisant `Constants.expoConfig.extra`
  DANS le navigateur (`{"apiUrl":{}}`), que la vraie cause est apparue. Vérifier ce que le
  runtime reçoit vraiment avant de corriger le code qui le lit.
- ⚠️ LA BASE NEON EST VIERGE : les comptes de test créés jusqu'ici (Hafiz, The Jaggerjack…)
  vivaient dans le fichier SQLite LOCAL (`backend/fitness_royale.db`, ignoré par Git) — ils ne
  sont PAS sur Neon, qui ne contient que les 5 joueurs de démo insérés automatiquement au
  premier démarrage. Il faut donc SE RÉINSCRIRE sur le serveur en ligne, et re-passer le compte
  en admin à la main (voir « Mode test ») — mais côté Postgres cette fois, pas avec la commande
  `sqlite3` de cette section.
- APK REFAIT le 25/08/2026 (`npx eas-cli build --platform android --profile preview`) : il pointe
  sur Render, réutilise la clé de signature existante (s'installe par-dessus l'ancien). PIÈGE DE
  MÉTHODE rencontré en surveillant le build : `eas build:view` n'accepte PAS `--non-interactive`
  (contrairement à `eas build`) — la boucle de surveillance échouait en silence et laissait croire
  que le build était bloqué alors qu'il avait réussi. Vérifier le statut avec
  `npx eas-cli build:view <id> --json`.

### ⚠️ LENTEUR POSTGRES : une connexion par appel, ça ne pardonne pas à distance (25/08/2026)

Premier vrai test depuis l'APK : impossible de se connecter NI de créer un compte — l'app
affichait « aborted », puis « ce compte existe déjà » au deuxième essai. Symptôme trompeur :
l'inscription RÉUSSISSAIT côté serveur, mais l'app abandonnait avant de recevoir la réponse.

- MESURÉ (curl, serveur déjà chaud) : `GET /sante` ~1 s, mais `GET /joueurs` **15 s**, de façon
  constante — donc pas un réveil de serveur, une vraie lenteur de fond.
- CAUSE RACINE : `connexion()` ouvre une connexion NEUVE à chaque appel. Sur SQLite (fichier
  local) c'est quasi gratuit, ce qui a rendu le problème invisible pendant toute la migration ;
  vers Neon, chaque ouverture coûte ~2,5 s (réseau + TLS + authentification). Et
  `lire_tous_les_joueurs()` appelait `lire_joueur()` en boucle → **une connexion PAR JOUEUR**.
  5 joueurs = 6 connexions = 15 s, et le coût AUGMENTAIT à chaque inscription (20 joueurs
  auraient donné ~50 s).
- CORRIGÉ EN TROIS TEMPS :
  1. **Réserve de connexions** (`psycopg_pool.ConnectionPool`, `_obtenir_reserve()`) : les
     connexions Postgres sont empruntées puis rendues, plus jamais rouvertes. `max_size=4` —
     l'offre gratuite de Neon limite les connexions simultanées. Créée au PREMIER besoin, pas à
     l'import, sinon les tests (SQLite) tenteraient de joindre un Postgres inexistant.
     Le chemin SQLite garde l'ouverture/fermeture à chaque appel (sinon le fichier reste
     verrouillé sous Windows). Dépendance : `psycopg[binary,pool]`.
  2. `lire_tous_les_joueurs()` : **3 requêtes fixes** (joueurs, perfs, titres, recollées en
     mémoire) au lieu de 2 par joueur — le coût ne dépend plus du nombre de joueurs.
  3. Délai d'attente de l'app (`DELAI_MAX_MS`, `src/api.js`) porté de 4 s à **12 s** : même avec
     un serveur rapide, Neon gratuit met la base en VEILLE après quelques minutes d'inactivité et
     le premier accès qui la réveille peut dépasser 4 s sans que rien ne soit en panne.
- LEÇON GÉNÉRALE : un motif d'accès aux données parfaitement sain sur SQLite peut être ruineux
  sur une base DISTANTE. Ce qui était gratuit (ouvrir une connexion, faire N+1 requêtes) se paie
  désormais en latence réseau. À surveiller pour toute nouvelle fonction qui boucle sur des
  joueurs en appelant une autre fonction de `basededonnees.py`.

## Version web — fait le 10/08/2026

Objectif de Hafiz : « créer l'application » → une version utilisable dans un NAVIGATEUR
(ordinateur ou téléphone), en plus de l'app mobile Expo Go. Grâce à Expo, c'est la MÊME app
(mêmes écrans, même code) rendue en site web par `react-native-web` — aucun écran n'a été réécrit.

- Dépendances ajoutées : `react-dom`, `react-native-web`, `@expo/metro-runtime`
  (installées via `npx expo install`, versions alignées sur le SDK Expo 54).
- `app.json` : ajout de `"web": { "bundler": "metro" }`.
- LANCER LA VERSION WEB : `npx expo start --web` (le backend doit tourner à côté, comme pour
  le mobile : `uvicorn app.main:app --app-dir backend --host 0.0.0.0`). Le site s'ouvre sur
  `http://localhost:8081`. Sur le web, l'app parle au serveur via le repli `localhost:8000`
  de `obtenirBaseUrl()` (`src/api.js`) — normal, le navigateur tourne sur le même PC que le
  serveur. Le CORS ouvert ajouté pour Fly.io (voir "Hébergement") couvre déjà le cas web.
- SEUL CHANGEMENT DE CODE : `joindreVideo()` dans `src/api.js` — le format d'upload
  `{uri, name, type}` est propre à React Native et ne marche pas dans un navigateur. Sur le
  web (`Platform.OS === 'web'`), on lit maintenant le fichier choisi (`fetch(uri).blob()`)
  et on l'envoie comme un vrai fichier, avec l'extension déduite du type MIME (l'URI web est
  un identifiant aléatoire sans extension). Le chemin mobile est inchangé.
- Vérifié dans le navigateur : inscription, profil, classements OK ; pas d'erreur console.
  Aucun `Alert.alert` dans le code (il serait muet sur web) — les erreurs passent par des
  états React affichés à l'écran, ce qui marche partout.
- À FAIRE ENSUITE (séparé) : héberger cette version web sur internet (ex. `npx expo export
  --platform web` produit un dossier `dist/` statique, à servir n'importe où) et la brancher
  sur l'adresse Fly.io via `expo.extra.apiUrl` — pour l'instant elle n'est utilisable qu'en
  local, PC + navigateur sur la même machine (ou même Wi-Fi via l'IP du PC).

## APK Android installable (EAS Build) — configuré le 10/08/2026

⚠️ SECTION EN PARTIE PÉRIMÉE depuis le 25/08/2026 : tout ce qui parle de l'IP DU PC
(192.168.100.45), du pare-feu et de `usesCleartextTraffic` ne s'applique PLUS — le serveur est
maintenant hébergé en ligne à une adresse fixe et l'app pointe dessus. Voir « L'app parle au
serveur en ligne » plus haut. Le reste (comment lancer un build EAS) reste valable.

Objectif de Hafiz : une vraie app installable sur téléphone, sans Expo Go. Construite dans le
cloud par EAS Build (service Expo, gratuit avec file d'attente — compte Expo requis, pas de
carte bancaire). DÉCISION HISTORIQUE (remplacée) : l'APK pointait sur l'IP DU PC
(192.168.100.45:8000) — il ne marchait donc que sur le Wi-Fi de la maison, avec le PC allumé et
le backend lancé.

- `eas.json` : profil "preview" → un APK installable directement (`buildType: "apk"`), avec la
  variable d'environnement `API_URL` (l'adresse du serveur intégrée à la construction).
  Le profil "production" (AAB pour le Play Store, plus tard) a la même variable.
- `app.config.js` (NOUVEAU) : config dynamique qui complète app.json — injecte `API_URL` dans
  `extra.apiUrl` À LA CONSTRUCTION seulement. En dev (Expo Go / web), la variable n'existe pas
  → `apiUrl` reste null → détection automatique de l'IP comme avant, rien ne change.
- `expo-build-properties` (dépendance ajoutée) : plugin configuré dans app.json avec
  `usesCleartextTraffic: true` — SANS ça, un APK Android refuse silencieusement toute connexion
  `http://` (non chiffrée) ; nécessaire tant que le serveur est local (Fly.io sera en https,
  on pourra alors retirer cette option).
- Pare-feu : la règle "Fitness Royale Backend" (port 8000, tous profils) existe déjà — vérifiée.
- ATTENTION : si l'IP du PC change (192.168.100.45 aujourd'hui), l'APK ne trouve plus le serveur
  → mettre à jour `eas.json` et refaire un build, ou réserver l'IP dans la box.
- ÉTAPES MANUELLES (Hafiz — compte requis, impossible à faire à sa place) :
  1. Créer un compte gratuit sur https://expo.dev/signup
  2. `npx eas-cli login` (pseudo + mot de passe du compte Expo)
  3. `npx eas-cli build --platform android --profile preview` — répondre OUI à "create a new
     project" (1re fois) et OUI à "generate a new Android Keystore" (EAS garde la clé de
     signature pour tous les builds suivants). ~10-20 min d'attente dans le cloud.
  4. À la fin, un lien + QR code : l'ouvrir sur le téléphone pour télécharger et installer
     l'APK (autoriser "sources inconnues" si Android le demande).
- REFAIRE UN BUILD après ajout de fonctionnalités : re-lancer la commande de l'étape 3,
  réinstaller le nouvel APK par-dessus l'ancien (les données restent côté serveur, rien n'est
  perdu). Les changements PUREMENT côté backend ne demandent PAS de nouveau build.

## Mots de passe : changement + « mot de passe oublié » (code de secours) — fait le 12/08/2026

Demande de Hafiz après avoir oublié les mots de passe de tous ses comptes de test (réinitialisés
à la main ce jour-là : les 4 comptes → `royale123`).

- **Changer son mot de passe** (connecté) : `POST /auth/changer-mot-de-passe` (ancien + nouveau —
  l'ancien est exigé même avec un token valide, pour qu'un téléphone déverrouillé ne suffise pas
  à s'approprier le compte). ÉCRAN : Profil → carte « 🔒 Sécurité du compte » (repliée par défaut).
- **Mot de passe oublié** : PAS d'e-mail dans l'app → mécanisme du CODE DE SECOURS. Un code
  (8 caractères, même générateur que les codes de duel) est créé à l'INSCRIPTION et affiché UNE
  SEULE FOIS (écran « Compte créé ! » avec bouton « C'est noté »). Côté serveur, seul son HASH
  est stocké (PBKDF2, comme un mot de passe) — impossible de le réafficher, seulement d'en
  regénérer un (bouton dans « Sécurité du compte »). `POST /auth/mot-de-passe-oublie` (pseudo +
  code + nouveau mdp, sans connexion) : code à USAGE UNIQUE, toutes les sessions existantes sont
  supprimées (déconnexion partout si le compte était compromis), et la réponse reconnecte
  directement (même forme que /auth/connexion). Lien « Mot de passe oublié ? » sur l'écran de
  connexion → formulaire dédié.
- ATTENTION : les comptes créés AVANT cette fonctionnalité n'ont PAS de code de secours — il faut
  se connecter puis en générer un dans « Sécurité du compte » pour être couvert.
- Colonne `code_recuperation_hash` sur `joueurs` (migration additive), jamais exposée par l'API.
- Tests : 7 nouveaux dans `test_api_auth.py` (usage unique, sessions tuées, regénération…).

## Entraînement v2 : jours, modèles standards, calendrier multi-semaines, rappel — fait le 12/08/2026

Demandes de Hafiz (4 en une) : jours de la semaine sur les programmes, modèles standards type
Push Pull Legs avec composition hebdomadaire proposée, calendrier pour planifier un programme
sur plusieurs semaines, et rappel d'entraînement à heure fixe avec notification.

- **Jours de la semaine** : colonne `jours` (JSON, ex. `["lundi","jeudi"]`) sur `programmes` +
  puces Lun-Dim dans le formulaire « Nouveau programme ». Le serveur valide les noms de jours
  (400 sinon — liste `JOURS_SEMAINE` dans main.py, dupliquée dans
  `src/data/programmesStandards.js`, à garder synchronisées).
- **UN PROGRAMME = UN CYCLE COMPLET SUR LA SEMAINE** (refonte du 12/08/2026, demande de Hafiz :
  « dans ce programme on va devoir obligatoirement choisir les exercices et les jours… quand on
  va vouloir l'insérer dans le calendrier, les jours seront impactés automatiquement »).
  L'écran « ➕ Nouveau programme » se fait en 3 temps : (1) un nom, (2) les JOURS d'entraînement
  — OBLIGATOIRES, (3) pour CHAQUE jour coché, sa séance (nom + exercices avec séries × reps).
  Un jour sans exercice bloque l'enregistrement.
- MODÈLE DE DONNÉES — tables `cycles` + `cycle_programmes` : un cycle GROUPE des programmes
  existants, chacun étant une séance portant ses jours (`jours = ["lundi"]`). DÉCISION : pas de
  nouvelle table d'exercices — une séance reste un `programme` ordinaire, donc elle apparaît
  aussi dans la semaine type et reste posable seule au calendrier. Endpoints
  `POST/GET /joueurs/{id}/cycles` et `DELETE /cycles/{id}` (supprime le cycle ET ses séances,
  elles n'existent que pour lui). Une séance accepte PLUSIEURS jours (`jours: [...]`) pour les
  cycles type PPL 6j où « Push » revient le lundi ET le jeudi.
- **Modèles standards** (`src/data/programmesStandards.js`) : PPL 6j, PPL 3j, Full Body 3j,
  Upper/Lower 4j. « Utiliser ce modèle » crée maintenant un CYCLE complet à moi (même objet
  qu'un programme créé à la main, juste pré-rempli) — modifiable jour par jour ensuite.
  DÉCISION : les modèles vivent CÔTÉ FRONT (pas de table serveur) — ce ne sont que des
  pré-remplissages.
- **Poser un programme dans le calendrier remplit tous ses jours** : « ➕ Placer un programme ce
  jour » propose UNE séance (un seul jour) ou un PROGRAMME COMPLET — mes cycles + les modèles
  standards, ramenés à la même forme par `cyclesPlacables`. La date cliquée devient le « jour 1 » ;
  `placerModeleAuPlanning()` génère toutes les dates sur N semaines et les envoie d'un coup
  (`POST /joueurs/{id}/planning/lot`). Vérifié : « Mon PPL maison » (Lun/Mer/Ven) posé le lundi
  07/09 sur 3 semaines → 9 dates créées, chaque séance sur son bon jour.
- Dans « Mes programmes », les cycles s'affichent en cartes 📋 (une ligne par séance avec ses
  jours et un bouton Démarrer) ; les séances isolées (créées depuis la semaine type, hors cycle)
  restent listées en dessous — `programmesSeuls` les distingue via les ids des séances de cycles.
- **Calendrier multi-semaines** : colonnes `duree_semaines` + `date_debut` sur `programmes`
  (optionnelles ; une durée sans date de début = début aujourd'hui). Badge « semaine 2/4 » sur
  les cartes programmes ; un programme planifié disparaît du calendrier après sa dernière
  semaine. Le calcul (`planificationProgramme`) est 100% local dans EntrainementScreen.
  HISTORIQUE : une 1re version (liste des 7 prochains jours) a été REJETÉE par Hafiz en test
  (« je ne vois pas le calendrier », « quand on clique sur lundi on devrait pouvoir mettre un
  programme », « je veux un vrai calendrier interactif ») — remplacée le 12/08/2026 par la
  SEMAINE TYPE + le CALENDRIER MENSUEL ci-dessous.
- **Semaine type = ÉDITEUR DIRECT de la séance du jour** (composant `EditeurJour`) : 7 lignes
  Lundi-Dimanche ; toucher un jour ouvre un formulaire où l'utilisateur ÉCRIT LUI-MÊME la séance
  — un nom libre, puis autant d'exercices qu'il veut (nom + séries + reps, avec « + Ajouter un
  exercice » et ✕ pour retirer une ligne), plus « 🗑 Vider ce jour » qui le repasse en repos.
  HISTORIQUE : une 1re version proposait de COCHER un programme existant (PPL/Push…) dans une
  liste — rejetée par Hafiz (« supprime l'option de mettre le programme PPL ou push… on pourra
  juste cliquer sur le jour et mettre le nom et le programme qu'on peut faire ce jour nous-mêmes,
  le nombre d'exercices, les répétitions et les séries »). Le choix parmi les programmes existants
  reste disponible, mais UNIQUEMENT dans le calendrier.
- **Chaque jour de la semaine type est INDÉPENDANT** : enregistrer la séance d'un jour dont le
  programme est partagé avec d'autres jours (cas hérité, ex. un « Push » sur lundi ET jeudi)
  DÉTACHE ce jour et lui crée sa propre séance — éditer lundi ne modifie jamais jeudi à son insu.
  En interne, une séance de jour reste un `programme` avec `jours = [ce jour]` (aucune nouvelle
  table) : elle apparaît donc aussi dans « Mes programmes » et est réutilisable dans le calendrier.
- Endpoints d'édition : `PUT /programmes/{id}/nom` (renommer), `PUT /programmes/{id}/exercices`
  (remplace toute la liste), `PUT /programmes/{id}/jours` — propriété vérifiée sur les trois (403).
- **Calendrier mensuel interactif** : vraie grille du mois (◀ ▶ pour naviguer), point « • » sur
  les jours ayant un programme (récurrent OU posé à cette date), ✅ si séance loggée, contour or
  = aujourd'hui. Largeur bornée à 380px (`blocCalendrier`) : sans ça les cases (1/7 de l'écran)
  devenaient énormes sur grand écran (retour de Hafiz « le calendrier est trop gros »). Toucher
  une DATE ouvre son détail : programmes du jour avec EXERCICES COMPLETS et leurs séries × reps
  (étiquette « chaque mercredi » / « ce jour uniquement »), bouton « Démarrer cette séance » si
  c'est aujourd'hui, ✕ pour retirer une planification ponctuelle.
- **Modifier une séance DEPUIS le calendrier** (demande de Hafiz du 12/08/2026) : bouton
  « ✏️ Modifier » sur chaque séance du jour → même éditeur que la semaine type (nom, exercices,
  séries × reps, ajouter/retirer une ligne). DÉCISION — un seul composant `EditeurSeance`
  partagé par la semaine type ET le calendrier (au lieu de dupliquer le formulaire) ; il reçoit
  `programme`, les libellés, et un `onSauvegarder(nom, exercices)`.
- ATTENTION — la modification s'applique PARTOUT : une séance est le même objet quelle que soit
  la date où elle est prévue, donc la retoucher change tous les jours récurrents et toutes les
  dates posées qui l'utilisent. L'éditeur AFFICHE UN AVERTISSEMENT en jaune quand c'est le cas
  (« utilisée plusieurs jours de la semaine et à N autres dates »), calculé depuis `planning` et
  `programme.jours`. Vérifié : renommer « Push » en « Push lourd » et passer le développé couché
  à 6×3 depuis le 07/09 se reflète bien sur lundi ET jeudi de la semaine type.
- **Placer un CYCLE complet depuis le calendrier** (demande de Hafiz : « si le PPL dure six jours,
  quand tu cliques sur le premier jour, tous les autres jours concernés seront déjà impactés ») :
  « ➕ Placer un programme ce jour » propose soit UN programme (un seul jour), soit un CYCLE
  standard (PPL 6j, Full Body…) + un nombre de semaines. La date cliquée devient le « jour 1 » du
  cycle : `placerModeleAuPlanning()` crée les programmes manquants (réutilisés PAR NOM s'ils
  existent déjà, sans jours récurrents) puis pose toutes les dates d'un coup via
  `POST /joueurs/{id}/planning/lot` (doublons ignorés, max 200 dates). Vérifié : PPL 6j sur
  2 semaines à partir du lundi 17/08 → 12 dates créées (Push Lun/Jeu, Pull Mar/Ven, Legs Mer/Sam).
- Table `planning` (joueur_id, date, programme_id, UNIQUE les trois) + endpoints
  `GET/POST /joueurs/{id}/planning`, `POST /joueurs/{id}/planning/lot`, `DELETE /planning/{id}` —
  garde-fous : date valide, programme À SOI uniquement (403), doublon même jour (409 en unitaire,
  ignoré en lot). Les planifications par date et les jours récurrents se CUMULENT à l'affichage.
- **Volume : objectif de SÉRIES par groupe musculaire** (demande de Hafiz du 12/08/2026, « fixer
  un nombre de sets par body part » + comptabilisation). Section « 🎯 Séries par groupe
  musculaire » (repliée par défaut) en haut de l'onglet Entraînement :
  - **L'objectif** (ex. Pectoraux 12/semaine) est stocké côté serveur — table `objectifs_series`
    (UNIQUE joueur+groupe), endpoints `GET/PUT /joueurs/{id}/objectifs-series` (le PUT REMPLACE
    toute la liste ; un champ laissé vide = groupe non suivi). 12 groupes fixes
    (`GROUPES_MUSCULAIRES` dans main.py = `groupesMusculaires` dans
    `src/data/groupesMusculaires.js`, à garder synchronisés — 400 si groupe inconnu).
  - **Le COMPTAGE est calculé CÔTÉ APP** (`compterSeriesParGroupe`) à partir des séances déjà
    chargées, sur la semaine en cours (lundi→dimanche via `lundiDeLaSemaine`). DÉCISION : pas
    d'endpoint de comptage — l'app a déjà tout l'historique, ça évite un aller-retour et ça
    marche hors-ligne. Affichage : barre de progression par groupe, verte + ✅ une fois
    l'objectif atteint.
  - **Rattacher un exercice à un groupe** : les exercices étant en TEXTE LIBRE, `deviner_groupe()`
    devine par MOTS-CLÉS. ORDRE DES RÈGLES CRITIQUE : les expressions spécifiques passent avant
    les générales, sinon « leg curl » (ischios) serait pris par « curl » (biceps) et « soulevé de
    terre jambes tendues » (ischios) par « soulevé de terre » (dos).
  - Un exercice non reconnu n'est compté NULLE PART, mais l'app le liste sous « ❓ Exercices non
    classés » avec les 12 groupes à choisir ; le choix est enregistré (table `groupes_exercices`,
    `PUT /joueurs/{id}/groupes-exercices/{exercice}`) et PRIME toujours sur la détection auto.
  - Vérifié : séance de 3 séries de développé couché + 2 tractions + 1 exo inconnu → Pectoraux
    3/12, Dos 2/16 ; l'exo inconnu classé en Biceps fait passer Biceps de 0/8 à 1/8.
  - **RÉSUMÉ VISIBLE SANS DÉPLIER** (12/08/2026) : des puces « Pectoraux 0/12 · Dos 0/16 »
    s'affichent sous le titre même quand la section est repliée (verte + ✅ si l'objectif est
    atteint) — on doit voir où on en est d'un coup d'œil, sans action.
  - **RAPPEL DE SUIVI hebdomadaire** (demande de Hafiz : « un rappel pour le suivi ») : une
    notification une fois par semaine (jour + heure au choix, dimanche 19:00 par défaut) dont le
    MESSAGE PORTE L'ÉTAT RÉEL (« Pectoraux 8/12 · Dos 14/16 »). À distinguer du rappel
    d'ENTRAÎNEMENT existant, qui dit d'aller s'entraîner ; celui-ci dit où on en est.
  - PIÈGE TECHNIQUE RÉSOLU : le contenu d'une notification locale est FIGÉ au moment où on la
    programme. Le rappel est donc REPROGRAMMÉ après chaque séance enregistrée
    (`rafraichirRappelSuivi`), sinon il annoncerait des chiffres périmés.
  - AUTRE PIÈGE : `cancelAllScheduledNotificationsAsync()` annulerait les DEUX familles de
    rappels. `notifications.js` mémorise donc les identifiants par famille
    (`fitnessRoyale.idsNotifications` dans AsyncStorage) et n'annule que la famille visée —
    désactiver le point hebdo ne casse plus le rappel de séance.
  - Le calcul du volume de la semaine a été REMONTÉ avant les vues dans `EntrainementScreen` :
    la reprogrammation se fait depuis l'écran de séance, où les variables de la vue accueil
    n'existaient pas (ça aurait planté).
  - NON TESTÉ EN RÉEL (comme le rappel d'entraînement) : les notifications sont des no-op sur
    web et la carte y est cachée — à vérifier sur téléphone avec un nouvel APK.
- **Rappel d'entraînement** (`src/notifications.js`, dépendance `expo-notifications`) :
  notifications LOCALES hebdomadaires (comme un réveil — aucun serveur, marche app fermée).
  Carte « 🔔 Rappel d'entraînement » : puces de jours + heure (18:00), permission demandée à
  l'activation, config persistée dans AsyncStorage (`fitnessRoyale.rappel`). CACHÉE SUR WEB
  (expo-notifications ne programme pas de notification dans un navigateur ; toutes les fonctions
  de notifications.js sont des no-op sur web). NON TESTÉ EN RÉEL sur téléphone au moment de
  l'écriture — à vérifier avec l'APK (les notifications locales ne marchent pas toujours dans
  Expo Go selon la version d'Android).
- Vérifié dans le navigateur (version web) : sécurité du compte (changement + code affiché),
  parcours « mot de passe oublié » complet, modèle PPL → 3 programmes créés, calendrier correct
  (Legs le mercredi…), programme « 4 semaines » avec badge sem. 1/4. Suite backend : 147 tests OK.

## Entraînement v3 : chacun son rôle (calendrier / Mes programmes) — fait le 27/08/2026

Trois demandes de Hafiz en une, toutes dans `EntrainementScreen.js`. Le fil conducteur : la
même séance était éditable à DEUX endroits et démarrable à DEUX endroits, ce qui brouillait tout.

**1. La croix ne supprime plus sur-le-champ** (« lorsqu'on enregistre un programme, la croix ne
doit pas la supprimer immédiatement »). Un programme d'une semaine entière pouvait disparaître
sur une fausse manœuvre. La croix ARME maintenant une question posée dans la carte
(`ConfirmationSuppression`, nouveau petit composant), un second geste confirme.
DÉCISION : pas d'`Alert.alert` — il est MUET sur le web, où Hafiz teste (convention déjà posée
dans le projet : tous les messages passent par des états React affichés à l'écran).
Ouvrir la question ferme l'éditeur en cours (`setProgrammeEnEdition(null)`), pour ne pas poser
une question de suppression sous un formulaire ouvert.

**2. La SEMAINE TYPE disparaît dès qu'un programme est en service** (« si un programme est
enregistré et utilisé, la semaine type disparaît »). `programmeEnService` traduit « enregistré
ET utilisé » par : il existe un cycle, OU une séance qui se répète chaque semaine
(`jours` non vide), OU au moins une date posée au calendrier. Tant que rien de tout ça n'existe,
la semaine type reste le moyen le plus simple d'écrire sa semaine ; dès qu'un programme prend le
relais, elle ferait doublon.
⚠️ CONSÉQUENCE À CONNAÎTRE : la semaine type était le SEUL endroit où créer une séance de jour
à la volée. Une fois masquée, on passe par « + Nouveau programme » ou par « ✏️ Modifier » dans
« Mes programmes ». Elle réapparaît si on supprime tout.

**3. Un seul rôle par écran** (« le calendrier ne propose que de démarrer la session donc
l'onglet Mes programmes montre le programme et ne propose que de le modifier ») :
- CALENDRIER = montrer et DÉMARRER. Le bouton « ✏️ Modifier » et son `EditeurSeance` en sont
  retirés. Il garde la croix qui retire une planification PONCTUELLE — ce n'est pas une
  suppression de programme, juste un retrait de date, donc pas de confirmation dessus.
- MES PROGRAMMES = montrer et MODIFIER. Les boutons « Démarrer » y sont remplacés par
  « ✏️ Modifier », qui ouvre l'éditeur SOUS la ligne concernée (cycles comme séances isolées).
  Une ligne d'explication apparaît en tête de section (seulement s'il y a au moins un programme)
  pour dire où démarrer.
- `noteReutilisation(programme)` remplace le calcul qui vivait dans le calendrier : c'est
  l'avertissement « ⚠️ cette séance est utilisée sur N jours et N dates, tes modifications s'y
  appliqueront partout ». Une séance reste LE MÊME OBJET partout où elle est prévue.

DÉMARRER UNE SÉANCE, désormais : depuis le calendrier en touchant la date du JOUR, ou par
« 🏋️ Démarrer une séance libre ». (Le bouton du calendrier n'apparaît que pour aujourd'hui —
comportement inchangé, mais il devient le chemin principal, à surveiller au test.)

**4. Dérouler un programme, et en sortir** (même jour, après test de Hafiz : « il faut une
option pour dérouler le programme d'entraînement et une option pour sortir du programme »).
- DÉROULER : dans « Mes programmes », toucher une séance affiche ses exercices avec leurs
  séries × reps, en lecture seule (`seanceDeroulee`). Il fallait jusque-là ouvrir l'éditeur pour
  simplement REGARDER ce qu'on avait prévu — conséquence directe du point 3, qui avait retiré
  l'affichage détaillé du calendrier sans le remettre ailleurs.
- SORTIR : `sortirDuProgramme(seances)` retire les jours récurrents ET les dates posées d'un
  programme, SANS le supprimer. `programmeEnService` retombe donc à faux et la semaine type
  revient ; le programme reste dans « Mes programmes », prêt à être reposé au calendrier.
  C'était le manque créé par le point 2 : on ne pouvait plus quitter un programme qu'en le
  SUPPRIMANT. Le bouton n'apparaît que si le programme occupe vraiment la semaine
  (`cycleEnService`), sinon il n'aurait rien à libérer.
  Confirmation en deux temps comme la suppression, mais en OR et non en rouge : ça ne détruit
  rien (`ConfirmationSuppression` accepte `libelleConfirmer` et `couleur`).
- SORTIR D'UNE SÉANCE EN COURS : le lien gris « Abandonner », en bas de l'écran de séance,
  existait déjà mais Hafiz ne l'avait pas trouvé. Devenu un vrai bouton bordé,
  « 🚪 Sortir du programme (sans enregistrer) ».

VÉRIFIÉ : le bundle Metro compile et l'app démarre sans erreur console. Le parcours à l'écran
n'a PAS été rejoué (il demande un compte connecté) — à confirmer sur l'APK.

## Entraînement v4 : deux bugs de fond + le compteur de séries — fait le 28/08/2026

Retour de Hafiz après avoir testé l'APK de la v3. Deux des cinq points étaient de VRAIS BUGS,
tous les deux introduits par la v3 elle-même — et tous les deux SILENCIEUX, ce qui les rendait
difficiles à décrire autrement que par « ça ne marche pas ».

**1. BUG — « lorsqu'on quitte un programme, la semaine type doit revenir » (elle ne revenait
jamais).** `programmeEnService` testait `cycles.length > 0`. Or « Sortir du programme » ne
SUPPRIME pas le cycle : il lui retire seulement ses jours et ses dates. La condition restait
donc vraie pour toujours. Corrigé en demandant qu'un cycle occupe RÉELLEMENT la semaine
(`cycles.some(cycleEnService)`, la fonction existait déjà pour décider d'afficher le bouton
« Sortir »). LEÇON : `cycleEnService` disait déjà la bonne chose au bon endroit — le bug venait
d'avoir écrit une SECONDE définition, plus grossière, de la même idée quelques lignes plus loin.

**2. BUG — « quand on place un programme dans le calendrier, ça ne marche pas ».**
`placerModeleAuPlanning` génère les dates par `for (const jour of seance.jours)`. Si les séances
n'ont PLUS de jours, la boucle ne tourne pas une seule fois : zéro date posée, et rien à l'écran
ne le signalait. Or c'est exactement l'état d'un cycle dont on vient de « sortir » (bug n°1 =
la cause, celui-ci = la conséquence), et aussi celui des cycles que cette fonction crée
elle-même (elle les crée avec `jours: []`, la répétition venant des dates posées). Corrigé :
ces séances sont réparties sur des jours CONSÉCUTIFS à partir de la date choisie, dans leur
ordre — poser un programme fait toujours quelque chose. Et si la liste de dates finit quand
même vide, un message le dit au lieu de ne rien faire.

**3. Démarrer depuis n'importe quel jour du calendrier.** Le bouton « 🏋️ Démarrer cette séance »
était conditionné à `cestAujourdhui` : toucher une autre date n'offrait rien du tout — ce que la
v3 avait rendu très visible en faisant du calendrier LE chemin pour démarrer. Il s'affiche
maintenant sur toute date qui a une séance (libellé « Démarrer cette séance maintenant » quand
ce n'est pas aujourd'hui : la séance est enregistrée au jour où on la fait, pas à la date
touchée).

**4. Afficher le détail du PROGRAMME ENTIER.** La v3 permettait de dérouler une séance à la
fois ; voir sa semaine complète demandait autant de gestes qu'il y a de jours. Un interrupteur
« ▼ Voir le détail / ▲ Masquer le détail » sur la carte du programme déroule toutes ses séances
d'un coup (`cyclesDeroules`). Le déroulé séance par séance reste disponible — une séance est
ouverte si SON détail est ouvert OU celui du programme.

**5. Le compteur de séries de la semaine.** La section « 🎯 Séries par groupe musculaire »
comptait déjà juste (`compterSeriesParGroupe`), mais il fallait la déplier pour voir quoi que ce
soit, et le résumé replié était plafonné à 6 groupes. Désormais : un TOTAL toujours visible sous
le titre (« 28 séries cette semaine · 3 séances »), et plus aucun groupe travaillé n'est masqué.
Le calcul, lui, n'a pas changé — il reste fait CÔTÉ APP depuis les séances réellement loggées
de la semaine en cours (lundi→dimanche), sans aller-retour serveur.

## Arènes façon Clash Royale (écran Paliers) — fait le 12/08/2026

Demande de Hafiz : « pour la partie paliers j'aimerais qu'on construise un système d'arène comme
dans Clash Royale ». L'onglet Paliers s'ouvre maintenant sur la PROGRESSION, avant le barème.

- DÉCISION FONDAMENTALE — AUCUN nouveau score : une arène = une LIGUE Club SP déjà existante,
  simplement habillée d'un nom, d'un emblème et d'un seuil affichable. L'arène est déterminée par
  `ligueJoueur()` (palier moyen sur TOUS les exercices du barème), donc tout reste cohérent avec
  le classement, le profil et l'avatar. `src/data/arenes.js` ne contient que de la présentation
  + 3 petits calculs d'affichage.
- **RENOMMAGE (12/08/2026, vision Arena Pass de Hafiz)** : les arènes portent désormais ses noms,
  mappés 1-pour-1 sur les ligues — 🚪 DÉBUT (Aucune), 🌱 INITIATION (Bronze), 🔥 FORGE (Silver),
  ⚔️ COLOSSE (Gold), 🏆 TITAN (Legend), 💎 OLYMPE (Titan), 👑 ROYALE (Royal). Chaque arène porte
  un `titre` affichable au profil (Recrue, Fighter, Gladiator, Titan, Olympien, Royal) et un
  `decor` (description de l'ambiance visée). ATTENTION au piège de vocabulaire : l'arène 🏆 TITAN
  correspond à la ligue **Legend**, et 💎 OLYMPE à la ligue **Titan** — les deux échelles sont
  décalées d'un cran, ne pas les confondre en lisant le code.
- Le SOMMET s'appelle 👑 ROYALE, pas « LÉGENDE » (correction de Hafiz du 12/08/2026) : le rang
  ultime porte le nom de la marque, comme l'app elle-même. Cohérent avec la décision plus
  ancienne d'avoir renommé la ligue « Olympe » en « Royal ».
- LA ROUTE DES ARÈNES (`src/components/RouteArenes.js`) : la carte de progression VERTICALE
  demandée par Hafiz (« le joueur voit littéralement où il va »), affichée du SOMMET vers le BAS
  avec des flèches ⬆️ entre les étapes, une pastille colorée par emblème (estompée si verrouillée)
  et ✅ / 📍 / 🔒. Utilisée par l'écran Paliers ; conçue pour être réutilisable ailleurs.
- ADAPTATION AUTOMATIQUE AU SEXE : `arenesDuBareme()` coupe la liste au NOMBRE DE PALIERS du
  barème (femmes 5 → s'arrêtent à La Forge des Titans, hommes 6 → jusqu'au Trône Royal), plutôt
  que de tester le sexe en dur : si un barème change un jour, les arènes suivent toutes seules.
  Vérifié par un petit script sur les deux barèmes.
- SEUILS : `ligueJoueur()` fait `Math.round(moyenne)`, donc on entre dans l'arène N dès que la
  moyenne atteint N − 0,5 (`seuilMoyenne`). Converti en nombre de paliers affichable pour un
  barème de 15 exercices : Bronze 8, Silver 23, Gold 38, Legend 53, Titan 68, Royal 83.
- ÉCRAN (`PaliersScreen.js`) : (1) grande carte de l'arène actuelle — emblème, nom, devise, barre
  de progression à la couleur de la ligue, et surtout « il te manque N paliers à faire vérifier »
  (`paliersManquants`), volontairement ACTIONNABLE plutôt qu'un pourcentage abstrait ;
  (2) « Le parcours » — toutes les arènes du sommet vers la base, ✅ franchie / 📍 actuelle /
  🔒 verrouillée (emblème estompé) ; (3) le barème par exercice, INCHANGÉ, sous « Mes paliers
  par exercice ».
- Vérifié : compte sans perf → 🚪 Le Vestiaire, « il te manque 8 paliers » ; après 12 perfs
  vérifiées au palier Silver (score 24/15 = 1,6) → 🥈 La Salle d'Argent, Bronze et Vestiaire ✅,
  « il te manque 14 paliers » pour Gold (38 − 24), barre à 10 % en argent.

### Visuel de l'arène + arène sur le Profil — fait le 12/08/2026

Demande de Hafiz : « l'arène devrait être présentée dès qu'on entre dans l'app donc au centre de
profil. et je veux une représentation graphique de l'arène ».

- **L'arène est maintenant en haut du Profil** (premier écran de l'app), juste sous l'en-tête —
  avant la salle de gym. `CarteArene` prend une prop `compacte` (utilisée par le Profil : masque
  la devise) ; l'écran Paliers affiche la même carte en version complète.
- DÉCISION — UN SEUL composant partagé (`src/components/CarteArene.js`) entre Profil et Paliers,
  + `areneDuJoueur(joueur)` qui fait tout le calcul en un appel (via `etatArene()` dans
  `arenes.js`). Impossible que les deux écrans divergent. NOTE : `arenes.js` reste un fichier de
  DONNÉES — il ne connaît pas `logic/classement.js` ; c'est `CarteArene` qui lui fournit
  moyenne/scoreSP/ligue en paramètres.
- **Le visuel** (`src/components/AreneVisuel.js`) est DESSINÉ EN SVG (`react-native-svg`,
  nouvelle dépendance), pas une image. Raison : 7 arènes × plusieurs résolutions d'images à
  dessiner à la main, ça alourdit l'app et il faudrait un graphiste ; en SVG tout est généré à
  partir de la seule couleur de ligue (`teinter()` fabrique les dégradés), c'est net sur tous
  les écrans et une nouvelle arène coûte quelques lignes. Ça lève partiellement la limite notée
  dans « Avatar évolutif » (pas d'illustrations) : on ne dessine pas un personnage, mais un DÉCOR.
- **Le décor s'enrichit avec la ligue** (comme les arènes de Clash Royale) : niveau 0 une porte
  (vestiaire, tout en gris) ; 1+ gradins avec rangées de spectateurs ; 2+ projecteurs et
  faisceaux ; 3+ bannières suspendues ; 4+ colonnes et fronton de temple ; 5+ braseros allumés ;
  6 couronne et rayons. Vérifié en montant le compte de test : Silver → 6 paths / 1 rect ;
  Gold → 8 paths / 3 rects (les 2 bannières apparaissent).
- Le cadre utilise `aspectRatio: 320/180` (le ratio du viewBox) + `maxWidth: 380` : le dessin
  remplit toujours son cadre sans bande vide, du téléphone au grand écran (une 1re version à
  hauteur fixe laissait des bandes latérales sur desktop).
- ATTENTION APK : `react-native-svg` est un module NATIF — l'APK déjà installé ne l'a pas, il
  FAUT refaire un build EAS pour voir l'arène sur téléphone (la version web et Expo Go, elles,
  fonctionnent immédiatement).

### De vraies illustrations à la place du SVG — fait le 26/08/2026, refait le 27/08/2026

Demande de Hafiz (« voici le style que je veux pour les arènes ») : une maquette façon Clash
Royale, 6 arènes isométriques peintes.

- DÉCISION — abandon du dessin SVG pour `AreneVisuel` : le SVG ne sait produire que des formes
  géométriques ; la pierre texturée, les ombres peintes et les matières de la maquette ne sont
  pas atteignables par le code. Une première tentative de SVG isométrique (plateau, tours,
  bannières dessinés à la main) a été écrite puis REMPLACÉE par les vraies images.
- LE DÉCOUPAGE EST UN SCRIPT : `scripts/decouper_arenes.py` (Pillow + numpy), à relancer depuis
  la racine du projet si la maquette change. Il prend automatiquement la maquette la PLUS
  RÉCENTE de `maquette-arène/` (dossier VERSIONNÉ exprès), retire le fond, isole les 6 arènes et
  écrit les 7 PNG de `assets/arenes/`. Plus rien à refaire à la main.
- L'arène 0 (DÉBUT) n'existe pas dans la maquette : c'est INITIATION désaturée et assombrie.
- LE FOND TRANSPARENT EST ESSENTIEL : la carte pose l'image sur SA propre couleur, donc aucun
  raccord n'est visible.
- CE QUI EST PERDU par rapport au SVG : le décor ne s'enrichit plus PROGRESSIVEMENT par le code
  (l'ancien SVG ajoutait gradins/projecteurs/braseros selon le niveau) — chaque arène est
  maintenant une image figée. En pratique c'est mieux : la maquette fait déjà cette montée en
  décor à la main. Reste une lueur à la couleur de la ligue derrière l'image, pour garder le lien
  avec le code couleur du reste de l'app.
- `react-native-svg` sert à cette lueur (dégradé radial), et à rien d'autre dans ce composant.

#### La 2e maquette (propre) a tout simplifié — 27/08/2026

Retour de Hafiz après avoir testé l'APK : « seule l'arène OLYMPE rend vraiment bien », et
« je remarque comme un cercle au centre de l'image ». Trois causes, trois correctifs.

**1. Le cercle** — la lueur derrière l'image était une `View` ronde à 16 % d'opacité : un APLAT,
donc un contour net, bien visible par-dessus le fond transparent de l'illustration. Remplacée par
un vrai DÉGRADÉ RADIAL (`RadialGradient` de `react-native-svg`) qui s'éteint progressivement.

**2. Les arènes ne s'affichaient pas à la même taille** — leurs rapports largeur/hauteur allaient
de 1,17 (OLYMPE) à 1,40 (INITIATION) alors que le cadre est fixe. Avec `resizeMode="contain"`,
seule celle dont le format collait au cadre le remplissait ; les autres paraissaient rapetissées.
Corrigé en posant toutes les arènes sur une TOILE IDENTIQUE (512 × 470), calées en bas (le socle
est l'ancre visuelle). Le cadre de `AreneVisuel` porte exactement ce format.

**3. La 1re maquette était inexploitable proprement, Hafiz en a régénéré une SANS TEXTE.**
C'était la vraie cause de fond. Sur la maquette du 26/08, un bandeau de titre (« ARÈNE 3 /
COLOSSE »), une ligne de trophées et une devise étaient peints PAR-DESSUS chaque illustration.
Il fallait donc les effacer, et TOUTES les méthodes essayées abîmaient quelque chose :
- effacer un rectangle → arrachait le décor (nuages, cristaux, mur) ;
- reboucher par diffusion → bavures grises ;
- ne garder que le plus gros bloc d'un seul tenant → supprimait drapeaux, arbres, cristaux ;
- reconstruire par symétrie en recopiant le côté droit → drapeaux et statues DUPLIQUÉS, pire que
  tout. **Ne pas réessayer cette piste.**
Seule OLYMPE s'en sortait bien, parce que son bandeau ne couvrait que des nuages — faciles à
reconstituer. D'où le constat de Hafiz.
La maquette du 27/08 (`ChatGPT Image Aug 27, 2026, 06_08_26 AM.png`) n'a AUCUN texte ni cadre :
tout ce travail de retouche a disparu, et avec lui ses dégâts. Les 7 arènes sont désormais
COMPLÈTES et intactes. LEÇON : quand une image source est polluée, il vaut mieux la régénérer
proprement que s'acharner à la réparer par code.

**Ce que fait le script maintenant** (bien plus simple qu'avant) :
- Il ne découpe PLUS en cases de 512×512 : sur cette maquette les arènes débordent de leur case.
  Il enlève le fond sur l'image ENTIÈRE, puis isole les 6 blocs d'un seul tenant — chaque bloc
  EST une arène, quelle que soit sa position. Il vérifie qu'il en trouve exactement 6 et les
  remet dans l'ordre de lecture d'après leur centre.
- Le fond est retiré par propagation depuis les bords, BORNÉE à la famille « bleu sombre » :
  sans ce garde-fou la propagation part dans la pierre des murs, tout aussi sombre, et troue les
  arènes. Ça emporte au passage le halo lumineux autour de chaque arène.
- Palette réduite à 200 couleurs. Poids total : 1,5 Mo pour les 7 images (contre 0,36 Mo avant,
  mais pour une toile plus grande et un décor entièrement conservé).
### Deux corrections d'affichage — faites le 25/08/2026

- `RouteArenes` : le titre porté par l'arène (« Recrue », « Gladiator »…) n'est plus rappelé sur
  chaque étape — il est déjà sur la carte en haut de l'écran et chargeait la route pour rien.
- `ProfilScreen` : le lien « Classements › » devient « Voir tout › » — le mot était répété juste
  à côté du titre du bloc « CLASSEMENT — TOP 3 ».

### Profil : « Mes performances » est repliable — fait le 27/08/2026

Retour de Hafiz : « mes performances prend trop de place ». La liste fait jusqu'à 15 lignes et
repoussait tout le bas du profil (stats de la semaine, bilan compétition, sécurité, mode test)
très loin. Elle est désormais REPLIÉE PAR DÉFAUT derrière un en-tête cliquable (▼/▲), comme
« 🔒 Sécurité du compte » juste en dessous et comme les objectifs de séries de l'onglet
Entraînement. Un RÉSUMÉ CHIFFRÉ reste visible sans rien déplier (« 4 vérifiées sur 11 saisies ») —
même principe que les puces de volume : on doit voir où on en est d'un coup d'œil.
L'état `perfsOuvertes` est local à `ProfilScreen` (il n'a pas à survivre à un changement d'onglet).

## XP : la jauge d'activité (socle de l'Arena Pass) — fait le 12/08/2026

Première brique de la vision « Arena Pass » (voir `docs/VISION_ARENA_PASS.md`, qui contient la
roadmap complète : Pass gratuit/premium, récompenses partenaires, saisons, matchmaking).

- **RÈGLE FONDATRICE tranchée par Hafiz** : « arène et palier/ligue c'est pareil ; l'XP augmente
  juste en fonction des séances que tu fais, de tes compétitions et des défis que tu gagnes ».
  Donc : l'ARÈNE = la LIGUE = les perfs VÉRIFIÉES (inchangé). L'XP est une jauge SÉPARÉE qui ne
  touche NI l'arène, NI la ligue, NI le classement. Le mérite sportif fixe le rang, l'assiduité
  débloquera les récompenses. C'est ce qui protège l'ADN « seul le vérifié compte » tout en
  autorisant une boucle de progression quotidienne.
- Barème (`backend/app/xp.py`) : séance +20, défi du jour +20, défi de la semaine +100, duel
  gagné +50. Les perfs vérifiées ne donnent PAS d'XP — elles font monter d'arène, c'est déjà
  leur récompense.
- DÉCISION D'ARCHITECTURE : l'XP est **recalculée à la volée** depuis les données déjà en base
  (`nb_jours_actifs`, `defis_valides_par_type`, `nb_duels_gagnes`) — PAS de compteur incrémenté,
  PAS de table d'événements. Conséquences : impossible de double-compter, impossible de
  désynchroniser, et changer le barème met tout le monde à jour instantanément. Coût : un petit
  calcul par lecture, négligeable à cette échelle.
- `nb_jours_actifs` compte les DATES DISTINCTES en réunissant `seances` et `entrainements` :
  une même journée tracée deux fois (séance déclarée + séance loggée) ne compte qu'une fois.
  Important pour plus tard, quand les séances du Profil seront enfin envoyées au serveur.
- Endpoints : `GET /joueurs/{id}/xp` (total + détail par source), et `xp` ajouté à `/auth/moi`.
  Affichée discrètement sur la carte d'arène (« ⚡ 80 XP d'activité ») pour que personne ne croie
  qu'elle fait monter d'arène.
- Tests : `backend/tests/test_api_xp.py` — 7 tests, dont
  `test_l_xp_ne_change_ni_la_ligue_ni_le_classement` qui VERROUILLE la règle fondatrice (un
  joueur à 200 XP d'activité reste en ligue « Aucune », un joueur à 0 XP avec des perfs vérifiées
  est en Bronze). Suite complète : 178 tests, tous OK.
- PIÈGE RENCONTRÉ en écrivant ces tests : une seule perf vérifiée ne donne PAS de ligue
  (1 palier / 15 exercices = 0,07 → arrondi à 0) — conséquence normale de « la polyvalence
  récompensée ». Il faut ~8 perfs vérifiées pour sortir de « Aucune ».

## Écran d'accueil : direction artistique du designer — fait le 12/08/2026

Design importé depuis un projet claude.ai/design (`Fitness Royale.dc.html`) via le MCP
`claude_design`. Les deux autres fichiers du projet (`ios-frame.jsx`, `support.js`) sont
l'infrastructure du designer (cadre iPhone de prévisualisation, moteur de rendu) — rien à porter.

- PÉRIMÈTRE : d'abord l'accueil seul, puis **TOUTE L'APP** (« mets la DA partout », 12/08/2026).
- `src/designSystem.js` : la palette de la maquette (fond #0c0b0f, cartes #17161d, or #e8b23a,
  texte #f2f0ea) — la SOURCE UNIQUE de la DA.
- DÉCISION CLÉ pour propager sans tout réécrire : `src/theme.js` ne définit PLUS ses couleurs,
  il RÉEXPORTE celles de `designSystem.js` en gardant EXACTEMENT les mêmes clés (`colors.fond`,
  `colors.or`, `colors.carte`…). Les ~8 écrans qui importent `colors` reçoivent donc la DA sans
  qu'une seule ligne d'écran ne change. Changer la DA reteinte toute l'app depuis un fichier.
- Les COULEURS DE LIGUE (`clubSP.js`) passent aussi à celles de la maquette : Bronze #cd8a4b,
  Silver #c0c4cc, Gold #e8b23a, Legend #b06ef5, Titan #55c8f0, Royal #ff5470 (Legend devient
  violet et Royal rose — inversé par rapport à l'ancienne palette). Elles pilotent l'avatar
  évolutif, les losanges, le décor SVG de l'arène et les lignes de classement d'un seul coup.
- BARRE D'ONGLETS : les emojis ont laissé place à un LOSANGE qui s'allume en or sur l'onglet
  actif, avec des libellés plus petits et plus gras (style de la maquette).
  ⚠️ PÉRIMÉ DEPUIS LE 08/09/2026 : le losange a lui-même cédé la place à de vraies icônes
  dessinées, voir « Barre d'onglets : la piste Arène » plus bas.
- Vérifié écran par écran dans le navigateur après la bascule (Profil, Perfs, Entraînement,
  Paliers, Compétition, Clan) : fond global bien à #0c0b0f, couleurs de ligue correctes
  (GOLD = rgb(232,178,58)), 6 losanges dans la barre, aucune erreur.
- `src/components/Losange.js` : le carré tourné à 45°, motif de marque de la maquette, décliné
  à toutes les tailles (nom d'arène, lignes de classement…).
- `src/components/CarteArenAccueil.js` : la mise en scène du palier — aura qui PULSE derrière
  l'avatar (`Animated.loop`, `useNativeDriver` pour rester fluide), nom d'arène encadré de deux
  losanges, barre de progression et « Encore N paliers à faire vérifier ».
- Structure de l'accueil : en-tête CLUB SP / FITNESS ROYALE + badge série, carte d'arène,
  3 tuiles (perfs vérifiées / exos suivis / rang global), bouton « ARÈNE — LANCER UN DUEL »
  (→ onglet Compétition via la nouvelle prop `allerA`, passée par App.js), TOP 3 du classement.
  Tout le reste de l'ancien écran est CONSERVÉ dessous (salle, séances, bilan, sécurité,
  déconnexion).
- L'ancienne carte « Progression vers la ligue » a été SUPPRIMÉE : la carte d'arène dit la même
  chose en mieux. Seule l'info de catégorie de poids a été gardée, sous forme de bandeau.
- POLICES : la maquette utilise Archivo + JetBrains Mono. Installation REFUSÉE par Hafiz — on
  approche le rendu avec les poids système (900), un `letterSpacing` serré et une monospace
  système pour les chiffres (`monospace` dans designSystem.js).
- NON REPRIS de la maquette, volontairement : son écran Arène repose sur un bouton
  « +1 RÉPÉTITION » tapé pendant l'effort — mécanisme déjà ÉCARTÉ par Hafiz (« les mains sont
  occupées par la barre », voir « Statut en direct des duels »). Le chrono de série reste la
  solution retenue. Ses onglets de classement (Amis / France / Monde) n'existent pas non plus
  côté serveur (on a global / poids / exercice / salles).

## Icône de l'app — faite le 27/08/2026

Constat de Hafiz en installant l'APK : « l'apk n'a pas d'icône ». Cause : `app.json` ne portait
AUCUN champ `icon` ni `android.adaptiveIcon` — Expo retombait donc sur son image par défaut.
Ça n'avait rien cassé jusque-là parce que rien ne le signale : un build réussit sans icône.

- LE LOGO EST UNE IMAGE FOURNIE PAR HAFIZ (`icones/ChatGPT Image Aug 27, 2026, 06_36_18 PM.png`,
  dossier versionné exprès) : couronne + haltère, « FITNESS » en argent, « ROYALE » en or, buste
  en bas, sur une tuile noire à coins arrondis. HISTORIQUE : un premier jet dessiné au code (le
  losange or de la barre d'onglets avec « FR » évidé) a été fait puis REMPLACÉ le même jour quand
  Hafiz a envoyé ce logo. Avant ça, le badge doré de l'écran Perfs avait aussi été proposé et
  refusé. Le script sait retrouver seul l'image la plus récente du dossier : si le logo change,
  on dépose et on relance.
- `scripts/generer_icone.py` fabrique les TROIS fichiers depuis cette image — recadrage de la
  tuile compris, rien à préparer à la main.
  ⚠️ ILS NE SONT PAS INTERCHANGEABLES, c'est le piège de cette tâche :
  - `assets/icon.png` : l'icône classique, **opaque** (iOS retire la transparence et afficherait
    du noir à la place). C'est la tuile entière ; le système lui arrondit les coins par-dessus,
    invisible puisqu'ils sont déjà noirs.
  - `assets/adaptive-icon.png` : le PREMIER PLAN de l'icône adaptative Android, sur fond
    **transparent** (la couleur de fond est donnée à part dans `app.json`). Android la masque en
    cercle, carré arrondi ou goutte selon le téléphone, et ne garde qu'un cercle central de
    ~66 % — le logo est donc réduit pour tenir dedans. Le calcul mesure le RAYON RÉEL du dessin,
    pas sa boîte : les coins du logo étant vides, se baser sur la boîte l'aurait rapetissé pour
    rien. C'est normal qu'il paraisse petit quand on ouvre le fichier seul.
  - Les bords de la tuile sont ESTOMPÉS et `adaptiveIcon.backgroundColor` vaut exactement la
    couleur de la tuile (**#060708**, mesurée par le script, pas le #0c0b0f de la DA) : sans ça
    on verrait un carré sombre se détacher du fond.
  - `assets/favicon.png` : la pastille d'onglet de la version web.
- Vérifié avec `npx expo config --type public` : les trois chemins sont bien résolus.
- NON FAIT, à voir si le besoin se présente : l'écran de démarrage n'a toujours qu'une couleur
  (`splash.backgroundColor`), pas d'image. À noter aussi que cette couleur (#0F1218) date d'avant
  la DA du designer et ne correspond PAS au fond de l'app (#0c0b0f) — écart visible une fraction
  de seconde au lancement.

## Mode test (compte administrateur) — fait le 20/08/2026

Demande de Hafiz : « un compte spécial où je pourrai pratiquement tout faire pour mieux tester
l'app, notamment le système de ranking ». Tester le classement demande plusieurs joueurs à des
niveaux variés — remplir 15 exercices à la main pour chacun était impraticable.

- COMMENT DEVENIR ADMIN : colonne `admin` sur `joueurs` (migration additive), qui ne s'active
  **QUE À LA MAIN EN BASE** — jamais depuis l'app, jamais à l'inscription (test dédié :
  `test_l_inscription_ne_rend_jamais_admin`). Commande utilisée le 20/08/2026 :
  ```
  python -c "import sqlite3; c=sqlite3.connect('backend/fitness_royale.db'); c.execute(\"UPDATE joueurs SET admin=1 WHERE pseudo IN ('Hafiz','The Jaggerjack')\"); c.commit()"
  ```
  (la colonne n'existe qu'APRÈS un premier `db.initialiser()` — lancer le serveur une fois avant).
  Comptes admin actuels EN LOCAL (SQLite) : **Hafiz** et **The Jaggerjack**.
  ⚠️ SUR LE SERVEUR EN LIGNE (Neon/Postgres depuis le 25/08/2026), la commande ci-dessus ne
  s'applique PAS : la base n'est plus un fichier SQLite, et elle est VIERGE (aucun de ces deux
  comptes n'y existe — voir « L'app parle au serveur en ligne »). Il faut d'abord s'inscrire
  depuis l'app, puis passer le compte en admin côté Postgres, au choix :
  - depuis l'éditeur SQL de la console Neon (le plus simple, rien à installer) :
    `UPDATE joueurs SET admin = 1 WHERE pseudo = 'TonPseudo';`
  - ou en local, avec la même `DATABASE_URL` :
    `python -c "import os,psycopg; c=psycopg.connect(os.environ['DATABASE_URL']); c.execute(\"UPDATE joueurs SET admin=1 WHERE pseudo='TonPseudo'\"); c.commit()"`
- `backend/app/modetest.py` + endpoints `/admin/*`, tous protégés par `auth.utilisateur_admin`
  (403 sinon) :
  - `POST /admin/mes-perfs` {palier 0-6, nb_exercices} — me place à un palier, perfs déjà
    VÉRIFIÉES. **Efface d'abord les perfs existantes** : sinon un ancien exercice à un palier
    plus haut fausserait la moyenne qu'on cherche justement à contrôler. palier 0 = tout effacer.
  - `POST /admin/mes-points` {points} — FIXE les points (≠ `ajouter_points` qui incrémente),
    pour tester le départage à palier moyen égal.
  - `POST /admin/joueurs-test` {nombre, palier_min, palier_max, sexe} — crée des joueurs
    factices préfixés `TEST-`. Ils font varier LE NOMBRE D'EXERCICES vérifiés (60-100 % du
    barème) en plus du palier : sans ça tous les joueurs d'un même palier auraient la même
    moyenne et le classement serait un paquet d'ex æquo, ce qui ne testerait rien.
  - `DELETE /admin/joueurs-test` — supprime tous les joueurs marqués `est_test = 1`, jamais les
    vrais comptes.
- **AUTO-VALIDATION D'UNE PERF (20/08/2026)** : un admin peut valider SA PROPRE perf en
  « communauté ». C'est une EXCEPTION explicite à la règle de fond (« on ne valide pas sa propre
  perf, ça n'a de sens que si quelqu'un d'autre valide ») — sans elle, tester le classement
  obligerait à jongler entre deux comptes pour chaque perf saisie à la main. L'exception vit
  dans `verifier_performance` (`… and not courant.get("admin")`) et NE CHANGE RIEN pour un
  joueur ordinaire, ce que verrouille `test_un_compte_normal_ne_peut_toujours_pas_s_auto_valider`.
  Côté app : bouton « 🛠 Valider (admin) » à BORDURE ROUGE sur chaque perf non vérifiée de
  l'écran Perfs (affiché seulement si `moi.admin`), à côté des chemins normaux « 📹 Vidéo » et
  « 🔑 Code partenaire » — la couleur évite de le confondre avec une vraie validation.
  Vérifié : admin → 200 et la perf passe en « 👥 Vérifié communauté » en un clic ;
  compte normal → 403.
- À noter : le mode test remplit déjà toutes les perfs d'un coup (`/admin/mes-perfs`) ; ce bouton
  sert au cas complémentaire — valider UNE perf précise saisie à la main.
- Les joueurs factices n'ont PAS de mot de passe : impossible de s'y connecter (test dédié).
- ÉCRAN : `src/components/PanneauModeTest.js`, affiché en bas du Profil **uniquement si
  `moi.admin`** (bordure rouge pour qu'on ne le confonde pas avec le reste). `App.js` expose
  `rechargerDepuisServeur()` (extraite du rafraîchissement périodique des 10 s) pour que l'effet
  d'une action soit visible tout de suite au lieu d'attendre le prochain tick.
- Vérifié dans le navigateur : « Titan » → 15 perfs · ligue Titan instantanément ; « Générer »
  → 8 joueurs TEST- répartis (TITAN, LEGEND…) qui apparaissent au classement ; « Tout supprimer »
  → 21 joueurs redescendus à 13, aucun TEST- restant, Hafiz et TestWeb intacts. Et depuis un
  compte NON admin, les 4 endpoints répondent bien 403.
- Tests : `backend/tests/test_api_modetest.py` — 11 tests, dont le refus complet pour un compte
  normal et `test_palier_sur_une_partie_des_exercices_seulement` (5 exercices à Royal sur 15 →
  ligue Silver, pas Royal : verrouille « la polyvalence récompensée »). Suite : 191 tests, OK.

### UN SEUL VOCABULAIRE À L'ÉCRAN : arènes, jamais ligues (20/08/2026)

Bug d'ergonomie signalé par Hafiz en testant : « je me suis mis à Olympe pourtant ça affiche
ligue Titan titre Olympien ». Le calcul était juste (l'arène 💎 OLYMPE **est** la ligue Titan,
les deux échelles sont décalées d'un cran) — le problème est que le mot « Titan » désigne DEUX
choses : l'arène de rang 4 et la ligue de rang 5. Afficher les deux côte à côte ressemblait donc
à une incohérence.

RÈGLE POSÉE : les noms de LIGUES (Bronze, Silver, Gold, Legend, Titan, Royal) sont désormais du
vocabulaire **INTERNE** — ils restent la clé de calcul et de couleur, mais ne s'affichent plus
jamais à l'utilisateur au niveau global. Partout on montre le nom d'ARÈNE, via
`areneDeLaLigue(ligue).nom`. Corrigé à quatre endroits :
- `PanneauModeTest` : les boutons portaient les noms de ligues (cliquer « Titan » envoyait dans
  l'arène OLYMPE) → ils portent maintenant les noms et emblèmes d'arènes ;
- `CarteArene` : « Ligue Titan · titre Olympien » → « Titre « Olympien » » ;
- `CompetitionScreen` : les lignes de classement affichaient `joueur.ligue` ;
- `ProfilScreen` : le TOP 3 de l'accueil aussi.
EXCEPTION ASSUMÉE : le barème PAR EXERCICE (écran Paliers) garde les noms de ligues, car c'est
une autre échelle — le palier d'UN mouvement, pas l'arène globale.
Vérifié : bouton 💎 OLYMPE → accueil « OLYMPE », Paliers « 💎 OLYMPE · Titre Olympien »,
classement « OLYMPE • 88 kg ». Plus aucune mention de « Titan » nulle part.

## Lot du 01/09/2026 : onze demandes de Hafiz en une

Toutes issues d'un même retour après test de l'APK. Regroupées ici parce
qu'elles se répondent : plusieurs déplacent une fonction d'un écran à un autre.

### Le fil conducteur : chaque écran son rôle

- **La salle de gym déménage au Clan.** Le champ vivait au Profil ; la salle EST
  le clan, il est donc dans l'onglet Clan (« ma salle doit être réservé à la
  partie clan »). ⚠️ CONSÉQUENCE QU'IL A FALLU TRAITER : la salle n'existait
  que CÔTÉ APP (limite connue, notée de longue date dans « À faire »). Tant
  qu'elle était au Profil ça ne se voyait pas ; posée à côté du chat — qui,
  lui, vérifie l'appartenance CÔTÉ SERVEUR — la changer aurait fait répondre
  403 au chat. D'où le nouvel endpoint `PUT /joueurs/{id}/salle`
  (+ `db.changer_salle`, `api.changerSalle`). La ligne correspondante de
  « À faire » est donc levée.
- **Le Clan devient un vrai écran de clan** : la carte « ma salle », un
  classement des MEMBRES de la salle (`classer` filtré sur la salle — mêmes
  règles que le classement global, aucun calcul nouveau), et le chat, sous un
  sélecteur Membres / Chat.
- **La touche VS du Profil ouvre directement les duels.** Elle amenait sur
  l'onglet Compétition, donc sur le CLASSEMENT. `allerA(cle, { duel: true })`
  incrémente un compteur `demandeDuel` que `CompetitionScreen` surveille pour
  basculer sur l'onglet Défis. DÉCISION : un compteur plutôt qu'un booléen —
  un booléen resterait vrai et rouvrirait les duels à chaque rendu.

### Deux écrans allégés

- **Profil → « 🏅 Mes titres »** (repliable) : voir la section dédiée plus bas.
- **Perfs → « Enregistrées » est repliable**, avec le résumé « 4 vérifiées sur
  11 saisies » visible sans déplier — même motif qu'au Profil.
- **Perfs → la validation SANS PREUVE est supprimée.** C'était le chemin le
  plus facile à abuser des trois (un vote de confiance sans aucune preuve,
  compromis assumé à l'époque). Restent la VIDÉO et le CODE PARTENAIRE, qui
  demandent tous deux une preuve. ⚠️ Les endpoints backend
  (`/performances/a-valider-sans-video`, `/voter-sans-video`) SONT GARDÉS :
  plus rien ne les appelle, mais les retirer casserait
  `test_api_validation.py` sans rien gagner.

### Trois corrections dans Compétition

- **Classement par poids : du plus lourd au plus léger.** Une seule ligne,
  `ordreCategories` dans `classement.js` — `classerParCategories` en découle.
- **« Semaine 29 »**, figée en dur dans le sous-titre depuis les tout débuts,
  est retirée.
- **« Développé couché affiché deux fois ».** Il n'y a PAS de doublon dans le
  barème (vérifié : 15 clés distinctes). Le sélecteur d'exercice affichait le
  choix courant dans son en-tête ET dans la liste ouverte juste en dessous.
  Corrigé : l'en-tête dit « Choisis un exercice… » quand la liste est ouverte,
  et le choix courant est marqué d'un point plein. (À savoir si le retour
  revient : deux exercices commencent par les mêmes mots — « Développé couché »
  et « Développé couché prise serrée » — ce sont bien deux exercices
  différents du barème, pas un bug.)

### Performances attendues pour la prochaine séance

`LigneExercicePrevu` (EntrainementScreen) affiche sous chaque exercice prévu la
charge à viser — la MÊME `suggererProchaineSerie` qu'on voyait déjà pendant la
séance, mais montrée AVANT d'y aller : on sait quoi charger en arrivant à la
salle. Aucun calcul ni endpoint nouveau, tout se déduit de l'historique déjà
chargé (marche hors-ligne). Utilisée aux TROIS endroits qui listent des
exercices (détail du calendrier, séance déroulée, cycle déroulé) — un seul
composant, pas trois copies. Rien ne s'affiche pour un exercice jamais loggé :
mieux vaut rien qu'un chiffre inventé.

### Les titres (`src/logic/titres.js`, section repliable au Profil)

- DÉCISION FONDATRICE, la même que pour l'XP : **aucun nouveau score, aucune
  table.** Un titre n'est que la LECTURE du classement par exercice
  (`classerParExercice`, déjà utilisé par Compétition). Il se recalcule donc
  tout seul dès qu'une perf est vérifiée, et il ne PEUT PAS se désynchroniser
  du classement affiché ailleurs.
- Trois marches par exercice (🥇🥈🥉) → jusqu'à 45 titres possibles. Un
  exercice sur lequel personne n'a de perf vérifiée n'en décerne aucun : pas
  de « N°1 » d'un classement vide.
- **Libellés SANS GENRE** (« N°1 · Développé couché », pas Roi/Reine) : le
  titre décrit un rang, pas la personne qui le porte.
- `titresAPortee()` liste en plus les exercices où le podium est le plus
  proche, avec le palier à viser — actionnable, contrairement à un « pas
  encore obtenu ».

### Programmes partagés : l'admin partage, on récupère AVEC UN CODE

Demande : « je pourrai créer des programmes et les autres utilisateurs pourront
juste les coller ».

⚠️ CORRIGÉ DÈS LE LENDEMAIN (02/09/2026) : la première version en faisait un
CATALOGUE PUBLIC, visible de tous dans « Programmes standards ». Hafiz : « je
ne veux pas que tout le monde voie le programme. Il faut une option, un code
par exemple ». Le partage passe donc par un CODE, comme les duels en ligne et
la validation d'une perf par un partenaire — même générateur
(`regles_duels.generer_code`), déjà éprouvé deux fois dans l'app.
- **Il n'existe AUCUN endpoint qui liste les programmes partagés.** Sans le
  code, un joueur ne peut même pas savoir qu'un programme existe. C'est une
  NON-fonctionnalité, donc facile à réintroduire par accident : un test dédié
  (`test_aucun_moyen_de_lister_les_programmes_des_autres`) la verrouille.
  Seul l'admin peut lister — et uniquement SES propres partages, avec leurs
  codes, pour pouvoir les redonner.
- **DIFFÉRENCE avec les deux autres codes de l'app : celui-ci n'est PAS à usage
  unique.** Il est fait pour être donné à plusieurs personnes et sert tant que
  l'admin ne le retire pas. Retirer le partage invalide le code, mais ne touche
  pas aux copies déjà faites.
- Côté app : une carte « 🔑 Programme partagé » (pour tout le monde) où l'on
  entre le code ; le programme s'affiche AVANT d'être copié — on ne récupère
  pas un programme sans savoir ce qu'il contient. Côté admin, le bouton devient
  « 🔑 Partager par code » et une section « 🛠 Mes programmes partagés » affiche
  les codes en grand.
- Migration : la colonne `code` est ajoutée à `programmes_officiels` (table née
  la veille). Elle doit être placée APRÈS la création de la table dans
  `initialiser()`, sinon on tenterait d'ALTER une table inexistante sur une
  base neuve. Un programme publié avant cette migration n'a pas de code et
  n'est donc plus accessible à personne — comportement voulu.

- Table `programmes_officiels`. **DÉCISION : le contenu est stocké en JSON dans
  UNE colonne**, au lieu de deux tables liées comme les cycles d'un joueur. Un
  programme officiel n'est pas un objet vivant — personne ne le modifie séance
  par séance, on le publie et on le copie. Et c'est exactement la forme des
  modèles standards côté app (`src/data/programmesStandards.js`), donc l'app
  les affiche et les copie AVEC LE MÊME CODE, sans conversion : « copier » est
  simplement `appliquerModele`, qui existait déjà.
- Endpoints : `GET /programmes-officiels` (ouvert à tous — c'est du catalogue,
  rien de personnel), `POST` et `DELETE /admin/programmes-officiels`
  (`auth.utilisateur_admin`, 403 sinon).
- **PAS DE FORMULAIRE SÉPARÉ pour l'admin** : il construit un programme
  normalement, puis le publie d'un bouton « 🛠 Publier pour tous » (bordure
  rouge, comme le reste du mode test) sur la carte du cycle. Un programme est
  ordinaire jusqu'à ce qu'il soit publié.
- Retirer un programme du catalogue **ne touche pas aux copies déjà faites** :
  ce sont les programmes des joueurs depuis le jour où ils les ont copiés.
  Verrouillé par un test dédié.
- Tests : `backend/tests/test_api_programmes_officiels.py` — 15 tests.
  Suite complète : **209 tests, tous OK.**

## Trois retours d'APK — faits le 02/09/2026

Captures à l'appui (`docs/Screenshot_2026-09-01-*.jpg`), donc trois constats
nets plutôt que des impressions.

**1. « On voit toujours le détail du programme ».** L'interrupteur « ▼ Voir le
détail » de la v4 ne repliait que les EXERCICES : la carte d'un cycle listait
quand même ses cinq séances, avec leurs boutons « ✏️ Modifier ». Replié veut
maintenant dire replié : le nom du programme et un résumé (« 5 séances ·
Lun Mar Mer »), rien d'autre. LEÇON : « voir le détail » avait été compris
comme « voir les exercices » alors que pour Hafiz le détail commençait à la
liste des séances.

**2. Le clavier cachait les champs de saisie pendant la séance.** On tapait ses
reps sans voir ce qu'on écrivait. La vue de séance est désormais enveloppée
dans un `KeyboardAvoidingView` ET porte une grande marge basse
(`paddingBottom: 340`) : sur iOS le contenu remonte, sur Android — où la
fenêtre est simplement redimensionnée — la marge donne de quoi FAIRE DÉFILER
le champ au-dessus du clavier. `keyboardShouldPersistTaps="handled"` en plus,
pour que « + Série » réponde du premier coup au lieu de servir à fermer le
clavier.

**3. La saisie d'une série est conservée pour la suivante.** `ajouterSerie`
vidait les champs après chaque série. Or les séries d'un même exercice se font
presque toujours à la même charge et au même nombre de reps (la capture montre
quatre fois « 15 kg × 16 reps » d'affilée) : il fallait tout retaper à chaque
fois. Les valeurs restent, on ne corrige un champ que quand ça change vraiment.

## Volume par groupe musculaire : deux bugs silencieux — 03/09/2026

Signalé par Hafiz : « lundi j'ai fait des unilatéral raises, elles n'ont pas
été prises en compte comme série d'épaules ; mardi des leg curl, pas
comptabilisées dans ischio ».

**LA CAUSE : la détection cherchait ses mots-clés N'IMPORTE OÙ dans le texte**
(`texte.includes(mot)`), sans respecter les limites de mots. Conséquences,
toutes silencieuses :
- « uni**lat**éral raises » contenait `lat` (mot-clé prévu pour « lat
  pulldown ») → rangé dans le **DOS**. Les séries n'étaient donc pas perdues,
  elles étaient comptées **dans le mauvais groupe** — ce qui est pire, parce
  que ça fausse deux compteurs à la fois sans rien signaler.
- « ab**dos** » tombait dans le même piège → Dos au lieu d'Abdos.
- Un tiret suffisait à tout casser : « leg-curl » n'était pas reconnu comme
  « leg curl » et repartait en Biceps via `curl`.

**LE CORRECTIF** (`src/data/groupesMusculaires.js`) :
- `normaliser()` : minuscules, accents retirés (NFD), toute la ponctuation
  remplacée par des espaces. « Leg-curl », « LEG CURL » et « leg curl »
  deviennent la même chose.
- `contientExpression()` : un mot-clé ne correspond plus que s'il apparaît en
  MOT ENTIER (ou suite de mots entiers), avec un pluriel toléré sur chacun.
  C'est ce qui règle `lat` / `dos` définitivement.
- **Vocabulaire ANGLAIS ajouté partout.** Hafiz nomme ses exercices en anglais
  (« unilateral raises », « overhead triceps extension », « leg curl ») ; une
  liste uniquement française ne pouvait pas marcher. Attention à l'ORDRE, qui
  compte toujours : `leg raise`/`calf raise`/`leg press` sont tranchés AVANT
  les règles générales `raise` (épaules) et `presse` (quadriceps).
- Vérifié sur 38 cas français et anglais, dont les deux signalés.

**UN SECOND MANQUE, découvert en corrigeant le premier** : l'écran ne
proposait de classer QUE les exercices non reconnus. Un exercice **mal** rangé
— exactement le cas d'« unilateral raises » — n'apparaissait donc nulle part
et était **impossible à corriger**. La section liste maintenant TOUS les
exercices de la semaine avec le groupe où ils comptent (`exercicesDeLaPeriode`
remplace `exercicesNonClasses`), et n'importe lequel peut être réaffecté ; une
correction manuelle est marquée ✏️ et prime toujours sur la détection.
Un exercice compté nulle part est en plus signalé EN ROUGE sans avoir à
déplier la section — le silence était le vrai défaut de cette fonctionnalité.

## Trois défauts d'affichage + un bug de date — 03/09/2026

**1. « Pourquoi ces espaces ? »** (capture à l'appui : une carte de programme
presque entièrement vide, avec la croix qui dépasse du cadre à droite).
Le nom du programme et TROIS boutons (« Voir le détail », « Partager par
code », ✕) se disputaient la même ligne. Le nom, en `flex: 1`, était le seul à
pouvoir rétrécir : comprimé à une largeur quasi nulle, il se repliait sur des
dizaines de lignes invisibles — d'où les grands vides — pendant que les
boutons, eux, débordaient. Corrigé en mettant le NOM SUR SA PROPRE LIGNE et
les actions en dessous, dans une ligne qui passe à la ligne (`flexWrap`).
LEÇON : `flex: 1` sur un texte ne le protège pas, il le désigne au contraire
comme la seule chose qui peut être écrasée.

**2. Le ✅ du calendrier était rogné.** `marqueurJour` imposait
`fontSize: 9, height: 12` : un emoji a besoin de plus de place que sa taille
de police. Remplacé par `minHeight` + `lineHeight`, qui réservent la place
sans jamais couper.

**3. BUG DE DATE — le ✅ apparaissait sur un jour où l'on n'avait rien fait.**
`aujourdhui()` renvoyait la date **UTC** (`toISOString`), alors que les cases
du calendrier utilisent la date **LOCALE** (`enISO`). Le piège était connu :
l'avertissement était écrit noir sur blanc juste au-dessus de `enISO`… mais
n'avait été appliqué qu'à `enISO`. Aux heures où les deux divergent (avant 2 h
du matin en France), une séance terminée était datée de la VEILLE, et le ✅ se
posait donc sur la mauvaise case. Les deux passent maintenant par le même
calcul. À SURVEILLER : `aujourdhui()` sert aussi à dater les séances envoyées
au serveur et à filtrer l'historique — ce correctif touche donc plus que le
calendrier.

**4. La carte « ma salle de gym » quitte la vue Membres du Clan.** Elle y
faisait doublon avec le titre de l'écran (« 💬 Clan <nom> »). Elle reste
affichée quand on n'a PAS encore de salle — sans quoi on ne pourrait jamais en
rejoindre une — et, une fois dans un clan, derrière un lien discret
« ⚙️ Changer de salle » : c'est le seul moyen de changer de clan ou d'en
sortir, la retirer complètement aurait enfermé l'utilisateur.

## Le NOM d'un exercice est son identifiant — 04/09/2026

Deux demandes de Hafiz, dont la seconde touche au modèle de données.

### Modifier une série pendant la séance

On ne pouvait qu'AJOUTER : une faute de frappe obligeait à sortir de la séance
en perdant tout. Toucher une série l'ouvre maintenant en modification (reps,
charge, 🗑). Ces séries vivent dans `seriesLoggees` (état local) jusqu'à
« Terminer », donc aucun appel serveur ici — la séance part d'un bloc à la fin.
Deux pièges traités : les numéros de série sont RENUMÉROTÉS après une
suppression (sinon « Série 1, Série 3 » partait tel quel au serveur), et les
champs texte sont reconvertis en nombres à la fermeture (un champ vidé aurait
donné NaN).
⚠️ RESTE À FAIRE : modifier une séance DÉJÀ ENREGISTRÉE (l'historique) — la
ligne correspondante de « À faire » n'est donc levée qu'à moitié.

### Renommer un exercice le renomme PARTOUT

Demande : « si on modifie les noms des exercices du programme, cela doit
impacter toutes les fois où l'exercice est mentionné ».

LE FOND DU PROBLÈME : il n'existe AUCUNE table d'exercices. Le nom, en texte
libre, EST l'identifiant — et il est recopié dans trois tables :
`programme_exercices`, `series_journal` et `groupes_exercices`. Le changer dans
un programme cassait donc silencieusement tous les liens : historique, record
personnel, suggestion de charge et comptage de séries continuaient de vivre
sous l'ANCIEN nom, comme si l'exercice avait disparu et qu'un autre venait de
naître.

- `PUT /joueurs/{id}/exercices/{ancien}/nom` renomme dans les trois tables, en
  UNE SEULE transaction — on ne veut pas d'un état où l'historique est renommé
  mais pas les programmes. Uniquement chez le joueur courant
  (`verifier_proprietaire` + filtres `WHERE ... IN (SELECT ... WHERE joueur_id)`).
- PIÈGE TRAITÉ : `groupes_exercices` porte `UNIQUE (joueur_id, exercice)`. Si le
  NOUVEAU nom a déjà sa propre correction de groupe, un UPDATE violerait la
  contrainte — on garde alors la correction du nouveau nom et on jette l'ancienne.
- LE BARÈME N'EST PAS CONCERNÉ : les perfs Fitness Royale sont un AUTRE espace
  de noms (voir « Entraînement — INDÉPENDANCE TOTALE »). Verrouillé par
  `test_le_renommage_ne_touche_pas_les_performances_du_bareme`.
- CÔTÉ APP, ON PROPOSE, ON N'IMPOSE PAS. `detecterRenommages()` ne compare que
  si la liste garde la même longueur et le même ordre : un nom qui change à la
  même position est un renommage probable. Une carte demande alors
  « Renommer partout » ou « Seulement ici ».
  POURQUOI NE PAS LE FAIRE TOUT SEUL : renommer RÉÉCRIT L'HISTORIQUE, et
  « remplacer un exercice par un autre mouvement » est indiscernable d'un
  renommage vu du code. Seul l'utilisateur sait s'il s'agit du même exercice.
- Tests : `backend/tests/test_api_renommage_exercice.py` — 9 tests.
  Suite complète : **218 tests, tous OK.**

### Audit : la même classe de problème ailleurs

⚠️ LES POINTS 1 ET 2 ONT ÉTÉ CORRIGÉS LE 04/09/2026 (voir la section suivante).
Les points 3 à 5 restent des chantiers ouverts.

Recherche demandée par Hafiz (« parcours toute l'application et relève des
problèmes de ce genre »). Le motif recherché : une VALEUR recopiée à plusieurs
endroits, qu'on peut modifier à un seul — ou une divergence qui ne se signale
pas. Classées par gravité, à traiter dans un lot séparé.

1. **LA SALLE EST UNE CHAÎNE BRUTE, exactement le même bug** (le plus grave).
   `classerSalles` regroupe par `j.salle` tel quel et `/clans/{salle}/messages`
   compare la chaîne à l'identique. Donc « Iron Temple », « iron temple » et
   « Iron Temple » (espace final) sont TROIS clans différents : deux membres de
   la même salle ne se voient jamais, ni au classement ni au chat. Et changer
   sa salle abandonne silencieusement les messages de l'ancienne, qui restent
   sous l'ancienne chaîne. À l'inscription (`main.py:331`), la salle n'est même
   pas `strip()`. PISTE : normaliser (trim + casse) pour la COMPARAISON tout en
   gardant l'orthographe saisie pour l'affichage, et proposer les salles
   existantes en autocomplétion plutôt qu'un champ libre.
2. **Une suppression qui échoue côté serveur revient toute seule.**
   `retirerDuPlanning`, `supprimerCycle`, `supprimerProgramme` retirent
   l'élément localement puis avalent l'erreur réseau (« Pas grave : supprimé
   localement »). Au prochain chargement, l'élément réapparaît sans explication.
   PISTE : signaler l'échec comme le fait déjà `sauvegarderProgramme`
   (« gardé en local, l'envoi au serveur a échoué »).
3. **Deux listes recopiées entre front et back** : `GROUPES_MUSCULAIRES` /
   `groupesMusculaires` et `JOURS_SEMAINE` / `joursSemaine`. VÉRIFIÉ LE
   04/09/2026 : elles sont identiques aujourd'hui — c'est un risque, pas un bug
   en cours. Une divergence donnerait un 400 incompréhensible côté app.
   PISTE : faire servir la liste par le serveur, ou un test qui compare les deux
   fichiers.
4. **Le classement est écrit deux fois** (`src/logic/classement.js` et
   `backend/app/logique.py`, « portage exact »). Les deux sont testés
   séparément, mais rien ne garantit qu'ils restent d'accord : un changement de
   règle appliqué d'un seul côté passerait inaperçu, l'app recalculant les
   classements en local (voir « Branchement backend »). PISTE : des cas de test
   COMMUNS aux deux, décrits dans un fichier de données partagé.
5. **Un exercice retiré d'un programme reste dans l'historique** — normal et
   voulu (l'historique est un journal), mais il continue d'apparaître dans
   « 🏆 Mes records » et dans le comptage de séries de la semaine. Pas un bug ;
   à savoir si la liste des records devient longue.

## La salle normalisée + les suppressions qui parlent — 04/09/2026

Les deux premiers points de l'audit de la veille, corrigés sur demande de Hafiz.

### 1. La salle cesse d'être une chaîne brute

C'était le MÊME bug que le nom d'exercice, en plus grave : la salle sert
d'identifiant de clan (classement par salle ET accès au chat) et n'était
comparée que par égalité exacte. « Iron Temple », « iron temple » et
« Iron Temple » (espace final) formaient donc TROIS clans : deux membres de la
même salle ne se voyaient jamais.

- `cle_salle()` / `cleSalle()` (portage identique dans `backend/app/logique.py`
  et `src/logic/classement.js`) : espaces normalisés + minuscules. C'est la
  forme utilisée pour COMPARER et REGROUPER.
- `nom_salle_affiche()` / `nomSalleAffiche()` : la même normalisation d'espaces
  mais SANS toucher à la casse — c'est ce qu'on montre à l'écran. Le classement
  affiche l'orthographe du premier membre rencontré, jamais « iron temple ».
- LES ACCENTS SONT VOLONTAIREMENT CONSERVÉS : deux noms qui ne diffèrent que
  par un accent sont bien plus souvent DIFFÉRENTS que le même nom mal
  orthographié. Choix opposé à celui fait pour les exercices, où l'on retire
  les accents — parce que là on compare à une liste FERMÉE de mots-clés, alors
  qu'ici on compare deux saisies libres entre elles.
- CÔTÉ BASE, deux mesures complémentaires : la salle est nettoyée À L'ÉCRITURE
  (inscription et `PUT /joueurs/{id}/salle`), et le chat compare en
  `LOWER(TRIM(...))` — ce qui rend les messages écrits AVANT ce correctif
  toujours accessibles, sans rien réécrire en base. `LOWER` et `TRIM` existent
  à l'identique sur SQLite et Postgres.
- PRÉVENTION EN PLUS : l'écran Clan propose les salles DÉJÀ UTILISÉES sous
  forme de puces à toucher (déduites des joueurs déjà chargés, aucun appel
  serveur). La normalisation rattrape la casse et les espaces, pas une faute de
  frappe — « Iron Templ » resterait un clan à part.
- Tests : `backend/tests/test_salle_normalisee.py` — 11 tests, dont
  `test_changer_la_casse_de_sa_salle_ne_perd_pas_le_chat` (le cas le plus
  vicieux) et `test_un_membre_d_une_autre_salle_reste_refuse` (la normalisation
  ne doit pas ouvrir le chat à tout le monde).

### 2. Une suppression qui échoue ne disparaît plus en silence

`retirerDuPlanning`, `supprimerCycle` et `supprimerProgramme` retiraient
l'élément à l'écran puis AVALAIENT l'erreur réseau (« pas grave, supprimé
localement »). L'élément revenait donc tout seul au prochain chargement, sans
la moindre explication : l'app et le serveur divergeaient en silence.
Ces trois fonctions font maintenant deux choses : elles le DISENT, et elles
RESYNCHRONISENT immédiatement (`chargerTout()`) pour que l'écran remontre la
vérité du serveur tout de suite plutôt qu'au prochain passage sur l'onglet.

Suite complète : **229 tests, tous OK.**

## Les trois derniers points de l'audit — 04/09/2026

Points 3, 4 et 5 de l'audit du 03/09. Le point 4 a trouvé DEUX vraies
divergences dès sa première exécution.

### 3. Les listes recopiées ne peuvent plus diverger sans qu'on le sache

`backend/tests/test_listes_partagees.py` lit les fichiers JS et compare
`groupesMusculaires` / `joursSemaine` aux constantes de `main.py`. La
duplication N'EST PAS supprimée — faire servir ces listes par le serveur
ajouterait un appel réseau à un écran qui marche hors-ligne — elle devient
IMPOSSIBLE À OUBLIER. Vérifié en introduisant une divergence exprès : le test
échoue bien, avec un message qui dit quoi faire.

### 4. Les deux classements sont vérifiés l'un contre l'autre

Le classement existe en double depuis toujours (`logique.py` / `classement.js`,
« portage exact »). Chacun avait ses tests, mais rien ne comparait les deux —
et c'est l'APP qui calcule les classements affichés.

- Les cas vivent dans UN SEUL fichier, `backend/tests/harnais/cas_classement.json`,
  lu par les deux côtés : impossible de tester deux choses différentes.
- `harnais/harnais_classement.mjs` exécute le VRAI code de l'app avec Node ;
  `test_parite_front_back.py` fait passer les mêmes cas dans Python et compare.
- PIÈGE TECHNIQUE : `classement.js` importe `'../data/clubSP'` SANS extension
  (convention de Metro), ce que Node refuse. `harnais/resolveur.mjs` complète
  l'extension via `registerHooks` — on n'a pas touché au code de l'app pour
  l'amour d'un test.
- Le test s'IGNORE si Node est absent : la suite backend doit rester lançable
  sans l'outillage de l'app.

**DEUX DIVERGENCES TROUVÉES IMMÉDIATEMENT :**

**(a) `estVerifiee()` était écrite à l'envers.** Elle acceptait TOUT SAUF
`'non_verifie'`. Or le serveur n'emploie pas ce mot : sa base n'autorise que
`'declare'`, `'communaute'` et `'salle'`. Une perf DÉCLARÉE arrivant du serveur
était donc comptée comme VÉRIFIÉE — en contradiction frontale avec la règle
fondatrice (« seul le vérifié compte »), qui gouverne ligue, arène, classement
et titres.
NUANCE HONNÊTE : ce n'était PAS un bug visible. `statutDepuisAPI()` (src/api.js)
traduit `'declare'` en `'non_verifie'` à l'entrée, et les 9 points d'entrée
passent bien par `joueurDepuisAPI`. Mais il suffisait d'UN chemin oubliant la
traduction pour fausser tout le classement sans le moindre signal.
`estVerifiee` énumère désormais ce qui COMPTE (`STATUTS_VERIFIES`, miroir de
`logique.py`) au lieu d'exclure ce qui ne compte pas.

**(b) L'ordre des catégories de poids se contredisait depuis trois jours.**
Le 01/09, `ordreCategories` est passé du plus lourd au plus léger côté app —
mais `ORDRE_CATEGORIES` (`logique.py`) est resté dans l'ancien ordre. Latent
pour l'app (elle recalcule en local) mais l'API `/classement/categories`
répondait autre chose que ce que le produit affiche. Corrigé.
C'est exactement le scénario que ce test devait attraper ; il l'a trouvé le
jour même de son écriture.

### 5. Renommer un exercice depuis ses records

⚠️ ANNULÉ LE 09/09/2026 sur demande de Hafiz — voir « Les records
redeviennent en lecture seule » plus bas. Ce qui suit décrit l'état du
04/09 au 09/09.

Le renommage n'était atteignable que depuis l'éditeur d'un programme. Un
exercice qui ne vit PLUS que dans l'historique — retiré du programme, ou mal
tapé une seule fois — était donc IMPOSSIBLE à corriger : il restait à jamais
dans « 🏆 Mes records » et dans le comptage de séries, sous son nom fautif.
Toucher un record ouvrait un champ de renommage, qui appelait le même
`renommerExercicePartout` que l'éditeur.

Suite complète : **239 tests, tous OK.**

## Audit général : sondes adversariales — 06/09/2026

Demande de Hafiz : « effectue beaucoup de tests multiples et des audits, relève
des problèmes en proposant des améliorations ». Méthode : des SONDES qui
essaient de casser l'app (76 endpoints balayés côté serveur, entrées dégradées
côté logique), pas une relecture de code. Trois familles de problèmes trouvées
et corrigées, plus des points signalés sans être traités.

### 1. TOUTES les données personnelles se lisaient sans connexion

Le plus grave. L'ÉCRITURE était parfaitement verrouillée — sonde vérifiée :
**15 tentatives d'écriture dans les données d'un autre joueur, 15 refus**, et
ses données intactes après coup. Mais la LECTURE ne l'était NULLE PART : il
suffisait de connaître un numéro de joueur (un entier) pour lire, **sans même
être connecté**, ses programmes, son journal de séances, son calendrier, ses
objectifs, ses cycles, ses duels, ses défis, son XP. Vérifié en dumpant le
journal d'entraînement d'un joueur en anonyme.

C'était une ASYMÉTRIE, pas un choix : rien dans le projet ne dit que ces
données sont publiques.

- 12 endpoints protégés par `verifier_proprietaire` + `Depends(utilisateur_courant)`.
- LE CLASSEMENT RESTE OUVERT (`/joueurs`, `/classement/*`, `/bareme/*`) —
  c'est son rôle. Une contre-épreuve le verrouille explicitement, pour qu'on
  ne « sécurise » pas un jour ce qui doit rester public.
- EFFET DE BORD VOULU : un id inexistant renvoie désormais 403 comme un id qui
  ne m'appartient pas — on ne peut plus sonder la base en comparant les codes.
- AUCUN IMPACT SUR L'APP : vérifié, elle n'appelle ces endpoints qu'avec
  `moi.id`. Les tests existants ont dû être adaptés — ils affirmaient
  l'ancien comportement, c'est-à-dire l'absence de protection.
- Tests : `backend/tests/test_api_lecture_privee.py` — 7 tests.

### 2. Les pseudos : TROISIÈME occurrence du même motif

Après le nom d'exercice (04/09) et la salle de gym (04/09), voici la même
erreur une troisième fois : **une saisie libre qui sert d'identifiant,
comparée telle quelle**. La sonde a créé cinq comptes distincts —
« Champion », « champion », « CHAMPION », « Champion » (espace final),
« Champion » (espaces autour) — **visuellement identiques au classement**.
Un pseudo fait uniquement d'espaces passait aussi.

- `db.pseudo_deja_pris()` compare en `LOWER(TRIM(...))`, donc sans réécrire
  les comptes existants ; le pseudo est nettoyé de ses espaces à l'écriture.
- Accents CONSERVÉS, comme pour la salle : « Rene » et « René » sont deux
  personnes différentes.
- Tests : `backend/tests/test_api_pseudo_unique.py` — 8 tests.

⚠️ LEÇON À RETENIR POUR LA SUITE : dès qu'une saisie libre sert à identifier
ou regrouper quelque chose, il faut une fonction de comparaison normalisée,
AVANT d'écrire la première ligne qui l'utilise. Trois fois le même bug en trois
jours.

### 3. Huit familles de plantage sur des données incomplètes

Sondes d'entrées dégradées (séance sans `series`, `null` dans une liste, joueur
sans `performances`, nom d'exercice qui n'est pas une chaîne…) passées dans la
logique de l'app exécutée par Node. Toutes levaient une exception.

POURQUOI C'EST GRAVE malgré l'absence de bug visible : ces fonctions sont au
pied de TOUT l'affichage. `perfsVerifiees` alimente ligue, arène, classement et
titres ; `suggererProchaineSerie` et `recordPersonnel` tournent PENDANT la
séance. Une exception y déclenche l'Error Boundary — un écran d'erreur à la
place de l'app, au moment précis où l'on s'entraîne. Ces aides sont du
CONFORT : elles doivent se taire sur une donnée bancale, jamais casser l'écran.

Durcis : `perfsVerifiees`, `classerParExercice` (donc tous les titres, qui en
découlent), `seancesAvec`, `recordPersonnel`, `tousLesRecords`,
`compterSeriesParGroupe`, `exercicesDeLaPeriode`, `normaliser`.
- Tests : `test_robustesse_front.py` + `harnais/harnais_robustesse.mjs` —
  ~80 entrées dégradées, le test échoue dès qu'un seul plantage reparaît.

### Ce que l'audit a trouvé SAIN (contre-épreuves utiles)

- **Propriété en écriture** : 15/15 refusées. Le modèle est solide.
- **Sessions** : token inventé, en-tête malformé, token après déconnexion →
  401 dans les trois cas.
- **Validation** : poids corporel (hors 30-300 refusé), reps/poids d'une série
  (0, négatif, absurde refusés), date d'entraînement mal formée (400), pseudo
  trop court/long (422), mot de passe < 4 (422), exercice hors barème (400).
- **Cas limites** : joueur inexistant (404), sexe inconnu au barème (404),
  classements sur liste vide (`[]`, pas d'exception).
- **La règle fondatrice tient** : 8 perfs DÉCLARÉES → ligue « Aucune ».
- Une date vide sur un entraînement est remplacée par la date du jour — pas
  une faille, un défaut acceptable.

### Signalés, NON corrigés (décision à prendre)

1. ✅ CORRIGÉ LE 14/11/2026 (plafond = 3 × le palier le plus haut, voir « Plafond des perfs… »).
   **Une perf à 1 000 000 000 kg est acceptée** (`valeur` n'a pas de plafond).
   Non exploitable pour tricher — « la polyvalence récompensée » plafonne
   l'effet d'un seul exercice, la ligue reste « Aucune » — mais ça pollue
   l'affichage. PISTE : un maximum par exercice, ex. 3× le palier le plus haut.
2. **Mot de passe minimum : 4 caractères.** Faible. PISTE : passer à 8, en
   sachant que ça n'invalide pas les comptes existants.
3. **Un joueur seul classé sur un exercice rafle un « 🥇 N°1 ».** Logique mais
   discutable quand il n'y a aucun concurrent. PISTE : exiger 2 ou 3 joueurs
   classés pour décerner un titre.
4. **Le CORS est ouvert à tous les domaines** (`allow_origins=["*"]`, posé pour
   la future version web). Sans conséquence tant que l'API exige un token
   `Authorization` (pas de cookie de session), mais à resserrer le jour où le
   site web sera hébergé.

Suite complète : **255 tests, tous OK.**

## Écran de chargement illustré — 06/09/2026

Demande de Hafiz : utiliser l'illustration qu'il a fournie comme fond pendant
le réveil et la connexion au serveur. Nouveau composant
`src/components/EcranChargement.js`, préparation par
`scripts/preparer_fond_chargement.py` (même convention que les arènes et
l'icône : on dépose l'image dans `icones/`, on relance le script).

- LE SCRIPT COUPE LE BANDEAU PEINT que contenait l'illustration
  (« INITIALISATION DU SERVEUR… », une barre de progression, « PLUS FORTS
  ENSEMBLE »), et l'app pose le sien au même endroit. DEUX RAISONS :
  1. le message doit CHANGER — « Connexion au serveur… » puis « Réveil du
     serveur… / il dormait, jusqu'à 1 minute, c'est normal ». C'est
     précisément cette phrase qui évite de croire à une panne (voir
     « Réveil du serveur, côté app ») ; un texte peint ne peut pas la porter ;
  2. une barre FIGÉE à 65 % pendant une minute d'attente donne exactement
     l'impression de blocage qu'on cherche à éviter.
- La barre de l'app est donc ANIMÉE et volontairement INDÉTERMINÉE : un
  reflet doré qui balaie la piste en aller-retour. On ne connaît pas la durée
  d'un réveil, on ne prétend pas afficher un pourcentage.
- Motif d'animation : `Animated.loop(Animated.sequence([aller, retour]))`,
  le même que l'aura pulsante de `CarteArenAccueil` — on ne dépend d'aucune
  remise à zéro implicite entre deux passages.
- PNG 2,1 Mo → **JPEG 305 ko** : aucune transparence n'est utile pour un fond.
- `App.js` enveloppe l'écran dans un `View style={styles.conteneur}` : avec un
  simple fragment `<>`, l'image n'a aucune hauteur à remplir. Et `fond` porte
  `width/height: '100%'` EN PLUS de `flex: 1` — vérifié en les retirant, le bas
  de l'écran redevient noir sur le web.

⚠️ PIÈGE DE MÉTHODE À RETENIR (m'a coûté trois faux diagnostics) :
**dans le volet navigateur masqué, `requestAnimationFrame` est en pause**,
donc AUCUNE animation React Native ne progresse — pas même un `Animated.timing`
nu. J'ai d'abord cru à une boucle cassée, puis à `useNativeDriver`, et écrit
deux fois des commentaires affirmant une cause jamais démontrée. C'est une
sonde (`window.__sonde` comptant les ticks d'un `addListener`, plus un timing
témoin) qui a tranché : zéro tick partout, y compris sur le témoin. LEÇON :
avant de conclure qu'une animation est cassée, vérifier que l'environnement
d'observation la fait tourner.
L'animation reste donc À CONFIRMER SUR L'APK — le rendu statique des deux
états, lui, est vérifié en capture.

## Entraînement v5 : la séance ne se perd plus — 07/09/2026

Cinq demandes de Hafiz en une, toutes autour du même constat : l'entraînement
était la partie la plus fragile de l'app. Le fil conducteur : **une séance
n'appartient ni à son programme, ni à l'écran qui l'affiche, ni au réseau.**

### 1. Les performances survivent à tout, y compris à un programme refait à zéro

⚠️ CÔTÉ SERVEUR, C'ÉTAIT DÉJÀ VRAI et ça n'a pas changé : `entrainements`
porte `programme_id ... ON DELETE SET NULL` (et non CASCADE). Supprimer un
programme ou un cycle entier ne touche donc jamais aux séries loggées —
vérifié avant d'écrire une ligne de code, puis verrouillé par
`backend/tests/test_historique_survit.py` (3 tests). C'est un simple mot-clé
dans une définition de table, exactement le genre de détail qu'on change sans
y penser en réécrivant un schéma.
Les records et les suggestions de charge se retrouvent par le NOM de
l'exercice (le seul identifiant qui existe, voir « Le NOM d'un exercice est
son identifiant »), donc un programme recréé repart avec tout son historique.

**LA VRAIE PERTE ÉTAIT CÔTÉ APP, et elle était double :**
- la séance EN COURS vivait dans l'état React de `EntrainementScreen`. Or
  App.js ne monte que l'onglet affiché : **toucher « Profil » au milieu d'une
  séance effaçait toutes les séries saisies**, sans le moindre avertissement.
  Fermer l'app faisait pire.
- une séance TERMINÉE hors-ligne n'était ajoutée qu'à l'état local, et
  `chargerTout()` remplaçait ensuite toute la liste par celle du serveur — qui
  ne l'avait jamais reçue. Elle disparaissait donc **au moment précis où l'on
  se reconnectait**, c'est-à-dire là où l'on croyait justement qu'elle était
  enfin sauvegardée.

### 2. `src/stockageSeance.js` — deux mémoires locales (AsyncStorage)

- **La séance en cours** (`fitnessRoyale.seanceEnCours`) : réécrite à chaque
  changement. C'est le seul moyen de survivre à une fermeture brutale
  (batterie, Android qui récupère la mémoire).
- **La file d'attente** (`fitnessRoyale.seancesAEnvoyer`) : les séances
  TERMINÉES que le serveur n'a pas encore accusé réception.
  ORDRE CRITIQUE dans `terminerSeance` : on écrit dans la file **avant** de
  tenter l'envoi. Une séance ne sort de la file que sur confirmation du
  serveur — on préfère la renvoyer une fois de trop que la perdre.
  `viderLaFileDAttente()` la rejoue à chaque `chargerTout()`.
- **`idStockage` — le piège qui a demandé un second correctif.** Tout est
  rangé PAR JOUEUR. Mais si l'app redémarre SANS réseau, elle n'a personne à
  qui demander qui est connecté : elle retombe sur l'identité de démonstration
  (mockData, `moi.id` = 1). Une séance faite dans cet état aurait été rangée
  sous un compte fictif et serait restée invisible — donc jamais envoyée — au
  retour du réseau, exactement le scénario visé par la demande. D'où
  `memoriserJoueurConnecte()` : on retient le dernier compte réellement
  connecté sur ce téléphone. C'est un simple numéro, jamais une preuve
  d'identité (le serveur exige toujours le token et vérifie la propriété).
  `EntrainementScreen` reçoit donc `idStockage` en plus de `moi` : le
  STOCKAGE local utilise `idStockage`, les appels au SERVEUR gardent `moi.id`.
- Tests : `test_stockage_seance.py` + `harnais/harnais_stockage_seance.mjs`
  (9 cas : relecture à l'identique, cloisonnement entre comptes, mémoire
  corrompue, file qui ne se vide que sur confirmation). Le harnais utilise
  `harnais/faux_asyncstorage.mjs`, un AsyncStorage en mémoire vers lequel
  `resolveur.mjs` redirige le module natif.

### 3. « Si on se reconnecte, on est lancé directement sur la séance »

`EntrainementScreen` sait relire la séance interrompue — mais ça ne sert à
rien tant qu'on ne REGARDE pas cet onglet, et l'app s'ouvre sur le Profil.
C'est donc **App.js** qui vérifie au démarrage s'il existe une séance en cours
et bascule sur l'onglet Entraînement. Uniquement au démarrage : on ne rapatrie
pas l'utilisateur de force s'il vient de quitter la séance pour aller ailleurs.

⚠️ CONSÉQUENCE : « 🚪 Sortir sans enregistrer » doit maintenant EFFACER
explicitement la mémoire (`abandonnerSeance`), sinon on serait renvoyé sur
cette séance au prochain lancement.

### 4. Les jours de la semaine, modifiables et projetés sur le mois

LA PROJECTION EXISTAIT DÉJÀ (le calendrier interroge `planificationProgramme`
case par case, qui ne regarde que `programme.jours`) — ce qui manquait était le
moyen de CHANGER ces jours après coup : il fallait supprimer le programme et le
recréer. Un composant `ChoixJoursSeance` (7 puces) apparaît maintenant quand on
déroule une séance dans « Mes programmes », sur les cycles comme sur les
séances isolées. Cocher « mardi » remplit tous les mardis du calendrier, tout
de suite et sans rien à « appliquer ».
Vérifié dans le navigateur : Push Lun/Jeu → points sur 3, 7, 10, 14, 17, 21,
24, 28 ; on ajoute Mardi → 1, 3, 7, 8, 10, 14, 15, 17, 21, 22, 24, 28, 29, et
le serveur enregistre `["lundi", "mardi", "jeudi"]`.

### 5. Rattraper un jour manqué (`src/logic/rattrapage.js`)

AUCUNE NOUVELLE TABLE, AUCUN NOUVEL ÉTAT — même parti pris que les titres et
l'XP : ce qui se recalcule tout seul ne peut pas se désynchroniser. Une séance
prévue le jour J est FAITE si une séance a été loggée ce jour-là (peu importe
laquelle), RATTRAPÉE si le MÊME programme a été loggé plus tard dans la
semaine, MANQUÉE sinon. Seuls les jours DÉJÀ PASSÉS comptent.
Un garde-fou non évident : on ne reproche pas un jour ANTÉRIEUR à la création
du programme — cocher « lundi » un mercredi ferait sinon apparaître le lundi
précédent comme manqué.
Rattraper enregistre la séance **au jour où on la fait** : on ne réécrit pas
le calendrier, on comble le trou. Un bandeau le dit pendant la séance.
Le calendrier marque ces jours d'un `!` rouge (au lieu du `•`).

POURQUOI CE CALCUL VIT DANS `src/logic/` ET PAS DANS L'ÉCRAN : il ne montre
quelque chose que les jours où l'on a effectivement raté une séance —
impossible à provoquer sur commande sans mentir à l'horloge (le jour où il a
été écrit était un lundi, donc la section était forcément vide). Sorti de
l'écran, il se teste sur des dates choisies : `test_rattrapage.py` +
`harnais/cas_rattrapage.json` (9 cas). `planificationProgramme` et
`programmesPrevusLe` ont déménagé là aussi — deux copies de la même règle
finiraient par diverger.

### 6. Ajouter un exercice à un programme EN COURS D'UTILISATION

Le champ « ajouter un exercice » n'apparaissait qu'en séance LIBRE : avec un
programme, une machine occupée ou un exercice ajouté au débotté n'avait aucune
place où être noté. Il est désormais toujours là, et un exercice hors
programme propose « ➕ Ajouter au programme "X" ».
ON PROPOSE, ON N'IMPOSE PAS : un exercice de dépannage n'a pas à entrer dans
le programme. L'objectif séries × reps est DÉDUIT de ce qu'on vient de faire
(nombre de séries loggées, reps de la dernière) — la seule information honnête
disponible à cet instant.
Vérifié : 2 séries de face pull en séance → « face pull 2 × 15 » ajouté au
programme côté serveur.

### 7. Un jour libre du calendrier propose de FAIRE, pas seulement de planifier

Ajouté le 08/09/2026, demande de Hafiz : « en cliquant sur un jour on doit
pouvoir choisir un workout du programme et le faire ce jour si on n'est pas
dans un programme déjà fixé ».

Toucher un jour SANS séance prévue ne proposait que « ➕ Placer un programme ce
jour » — qui PLANIFIE. Pour s'entraîner il fallait donc planifier, ressortir,
retoucher le jour, puis démarrer : trois gestes pour dire « aujourd'hui je fais
ça ». Un bouton « 🏋️ Faire une séance de mes programmes » ouvre maintenant la
liste des séances enregistrées ; en toucher une la démarre directement.

DEUX CHOIX QUI SE RESSEMBLENT, À NE PAS CONFONDRE (ils sont volontairement
côte à côte, avec deux états séparés) :
- « 🏋️ Faire une séance… » (`choixSeanceAFaire`) — on s'entraîne MAINTENANT,
  rien n'est ajouté au calendrier ;
- « ➕ Placer un programme ce jour » (`choixProgrammeOuvert`) — on remplit le
  calendrier pour plus tard, on ne s'entraîne pas.
Ouvrir l'un referme l'autre.

LE CHOIX N'APPARAÎT QUE SI LE JOUR EST LIBRE (`blocs.length === 0`), ce qui est
exactement la condition posée par la demande. Quand une séance est déjà fixée
ce jour-là, elle porte déjà son propre « 🏋️ Démarrer cette séance » juste
au-dessus — deux boutons de démarrage sur le même écran ne feraient qu'hésiter.

La séance reste enregistrée AU JOUR OÙ ON LA FAIT, jamais à la date touchée —
même règle que « Démarrer cette séance » (v4) et que le rattrapage. Le libellé
le dit quand la date choisie n'est pas aujourd'hui.

### Ce qui a été vérifié dans l'app, et comment

Parcours complet joué dans le navigateur contre un backend LOCAL (jamais la
base de production) : séance démarrée, série saisie, changement d'onglet →
séance intacte ; rechargement complet de la page → l'app rouvre DIRECTEMENT
sur la séance ; serveur coupé, app redémarrée hors-ligne, séance terminée →
rangée dans la file sous le vrai compte et non sous l'identité de
démonstration ; serveur rallumé → la séance part et apparaît côté serveur.
La seule chose forcée à la main est l'AFFICHAGE de la section « à rattraper »
(un lundi, aucun jour de la semaine n'est encore passé) ; sa LOGIQUE, elle,
est couverte par les 9 cas du harnais.

Suite complète : **260 tests, tous OK.**

## Barre d'onglets : la piste « Arène » — 08/09/2026

Consigne de Hafiz, fournie clés en main (un fichier à copier + 4 modifications
précises dans App.js). Le losange de la maquette du 12/08 disait bien « onglet
actif », mais pas DE QUOI parle l'onglet : les six cases étaient identiques au
losange près, donc illisibles sans lire les libellés.

- `src/components/IconesOnglets.js` : six icônes redessinées avec
  `react-native-svg` (déjà installé pour l'arène — aucune dépendance ajoutée),
  exportées par une table `ICONES_ONGLETS` rangée par la MÊME CLÉ que le
  tableau `ONGLETS` d'App.js. Les deux doivent rester d'accord.
  Chaque icône prend `{ taille, couleur }` : App.js décide de la couleur (or
  si actif, gris sinon), le fichier ne connaît aucune couleur en dur.
- LES TRACÉS VIENNENT DE **LUCIDE** (licence ISC, lucide.dev) : `user-round`,
  `trending-up`, `crown`, `trophy`, `dumbbell`, `users-round`. Ils sont RECOPIÉS
  dans le fichier plutôt qu'importés de `lucide-react-native` — six icônes ne
  justifient pas une dépendance de plus (le projet en compte volontairement
  peu). Le `stroke` et le `strokeWidth` (2,25) sont posés une seule fois sur le
  `<Svg>` du composant `Cadre` et hérités par les tracés : une seule grille
  24×24 et un seul trait pour les six, donc un alignement optique sans réglage
  au cas par cas.
- ATTENTION AU VOCABULAIRE : Paliers = une COURONNE, Compétition = un TROPHÉE.
  Ce ne sont pas les métaphores les plus évidentes (on attendrait un podium et
  des épées), mais ce sont celles retenues dans la maquette — la variante
  `swords` et la variante `medal` y figurent explicitement comme écartées.
- ⚠️ PÉRIMÉ DEPUIS LE 08/11/2026 (la barre est devenue une capsule flottante, le liseré a
  disparu — voir « La DA de l'Entraînement sur les cinq autres onglets »).
  L'onglet actif porte TROIS signaux : l'or, un liseré au-dessus, et une
  pastille voilée d'or à 8 %. Le liseré est en `position: 'absolute'` avec
  `top: -8` — il déborde volontairement sur le `paddingVertical` de la barre,
  pour ne pas décaler l'icône vers le bas quand il apparaît.
- LIBELLÉS RACCOURCIS : « Compétition » → « Compét. », « Entraînement » →
  « Entraîn. ». Les longs passaient à la ligne dans leur case et déformaient la
  hauteur de toute la barre.
- Les emojis ont disparu du tableau `ONGLETS` (le champ `emoji` n'existe plus).
  ATTENTION : les EN-TÊTES d'écran (« ⚔️ Compétition », « 💪 Entraînement ») en
  gardent, eux — ce sont d'autres endroits, ils n'ont pas été touchés.

D'OÙ VIENT CETTE PISTE : une maquette Claude Design de Hafiz
(« Onglets du bas - icônes.dc.html »), qui proposait TROIS pistes — 1a « ligne
sobre », 1b « losange conservé » (l'icône vivant dans le losange de la marque,
tourné à 45°), 1c « Arène ». C'est la 1c qui a été retenue et qui est
implémentée ici. La maquette a été livrée en zip dans `icones/`, avec le
fichier d'icônes tout prêt et les 4 modifications d'App.js décrites une par
une ; `support.js` est l'infrastructure du canevas du designer — rien à porter,
comme pour l'import de DA du 12/08/2026.

⚠️ ACCÈS AU PROJET DESIGN : le MCP `DesignSync` a refusé la lecture faute
d'autorisation, et `/design-login` ne peut pas s'ouvrir depuis l'app Desktop
(commande à panneau interactif). L'extension Claude n'était pas non plus
connectée à Chrome. C'est le ZIP déposé à la main qui a débloqué la situation —
c'est la voie la plus simple si ça se reproduit.

PIÈGE DE DESSIN RENCONTRÉ (sur une première version faite à la main, avant que
la maquette n'arrive) : des épées croisées dessinées en polygones, pointes et
pommeaux séparés, se chevauchaient à 20 px et ne se lisaient plus que comme un
gribouillis — visible seulement une fois la barre à l'écran, jamais dans le
code. LEÇON générale pour ce projet : une icône se juge à sa TAILLE RÉELLE,
jamais sur son `viewBox`.

À SAVOIR : `accessibilityState={{ selected }}` ne produit pas d'`aria-selected`
sur React Native Web. Sans conséquence sur mobile (la cible), mais inutile de
chercher l'attribut dans le DOM de la version web.

Vérifié dans le navigateur (format mobile, backend local) : les six icônes se
lisent, et l'état actif suit bien quand on change d'onglet.

## Onglet Perfs : la maquette « NOUVELLE PERF » — 09/09/2026

Deuxième import depuis le projet Claude Design de Hafiz (le même que la DA du
12/08 : `Fitness Royale.dc.html`, livré en zip dans `icones/` avec la capture
de l'écran sélectionné). L'artboard visé est **SAISIE**, le formulaire d'ajout
de performance en haut de l'onglet Perfs.

### Ce qui a été repris tel quel

- Titre **« NOUVELLE PERF »**, le second mot en or.
- Libellés en petites capitales très espacées (11 px, gras 800, `letterSpacing`
  1,5, gris) au lieu des libellés en casse normale d'avant.
- **Le libellé du champ PORTE l'unité** : « CHARGE (KG) POUR 10 REPS » ou
  « NOMBRE DE RÉPÉTITIONS ». Il remplace la phrase d'explication séparée qui
  vivait au-dessus du champ — une ligne de moins pour la même information.
- Champ de valeur à **bordure OR** (`da.bordureOrDouce`) et chiffres en chasse
  fixe : c'est le seul endroit où l'on tape, la maquette le désigne ainsi.
  Placeholder « ex. 85 » = le DEUXIÈME palier du barème de l'exercice choisi,
  comme dans le prototype — un ordre de grandeur atteignable, pas un chiffre
  en l'air.
- Bloc **« STATUT DE LA PERF »** : trois puces sur une ligne + une phrase
  d'explication dessous.
- Grand bouton or **« ENREGISTRER LA PERF »**.
- Le message sous le bouton (« Perf enregistrée : … », « Entre une valeur
  valide d'abord. »).

### ⚠️ L'ÉCART ASSUMÉ : les trois puces INFORMENT, elles ne choisissent pas

⚠️ REFUSÉ PAR HAFIZ LE 14/09/2026 — voir « Perfs : le statut se choisit
vraiment » plus bas. Ce qui suit décrit l'état du 09/09 au 14/09.

Chez le designer, ces boutons CHOISISSENT le statut au moment de la saisie.
**L'app ne peut pas le permettre** — un joueur ne valide pas sa propre perf (le
serveur répond 403, voir « Comptes sécurisés »), et le vote « sans preuve » a
justement été retiré le 01/09/2026. Un sélecteur libre serait donc un mensonge :
soit il ne changerait rien, soit il ferait échouer l'enregistrement.

Ici, la puce ALLUMÉE est celle qui s'appliquera vraiment (« VÉRIFIÉ SALLE » si
`moi.affilieSalle`, « DÉCLARÉ` sinon) ; les deux autres disent comment les
ATTEINDRE après coup — vidéo, ou code partenaire, depuis « Enregistrées ».
Toucher une puce affiche son explication, exactement comme dans la maquette.

UNE SEULE DÉFINITION de cette règle : `statutALEnregistrement` sert à la fois à
allumer la puce et à `soumettrePerf`. Réécrire le ternaire aux deux endroits
aurait permis à l'affichage de mentir sur ce qui est enregistré — le motif que
ce projet a déjà payé (voir `cycleEnService`, bug du 28/08).

### Ce qui a été AJOUTÉ par la maquette : l'aperçu de palier

Pendant la frappe, une carte annonce ce que vaut la valeur saisie et ce qu'il
manque pour la marche suivante : « PALIER SILVER · Prochain palier Gold :
10 × 100 kg », ou « SOUS BRONZE · Encore 5 kg pour Bronze », ou « Palier
maximum atteint sur cet exercice. »
Aucun calcul nouveau : c'est `palierExercice` et le barème de `clubSP.js`, déjà
utilisés partout — donc impossible que l'aperçu contredise ce qu'affichera la
liste une fois la perf enregistrée.
C'est ici l'EXCEPTION connue au vocabulaire « arènes, jamais ligues » (voir
20/08/2026) : le palier d'UN exercice garde son nom de ligue.

### Deux autres changements de comportement

- **Le bouton ne reste plus muet.** `soumettrePerf` faisait un `return` sans
  rien dire si l'exercice ou la valeur manquait : on appuyait, rien ne se
  passait, aucune explication. Il dit maintenant lequel des deux manque.
- **La carte « les 3 paliers de vérification » a disparu.** Elle listait déjà
  les trois statuts sous le formulaire, en moins lisible et sans dire comment
  les obtenir. Le bloc « STATUT DE LA PERF » porte la même information, mieux.
  La phrase d'introduction de l'écran (« Non affilié : fais vérifier tes
  perfs… ») a sauté pour la même raison — les explications sont maintenant
  attachées aux puces.

### Deux écarts mineurs, volontaires

1. **Le bouton or est un APLAT, pas un dégradé** (`#f2c95c` → `#e8b23a` dans la
   maquette). React Native ne fait pas de dégradé CSS et `expo-linear-gradient`
   serait une dépendance de plus dans un projet qui tient à en avoir peu — les
   deux ors sont voisins, et l'ombre dorée porte l'essentiel de l'effet.
2. **Le titre d'écran « Mes performances » et son badge restent.** La maquette
   n'a que le formulaire sur cette page ; notre onglet porte aussi la liste des
   perfs enregistrées, les vidéos à valider et le code partenaire. Le badge est
   par ailleurs une image fournie par Hafiz (26/08). « NOUVELLE PERF » titre
   donc la CARTE du formulaire, pas l'écran.

⚠️ NON REPRIS : la barre de navigation de la maquette (5 onglets + un « + »
central) — l'app en a 6 et sa barre vient d'être refaite le 08/09 sur une autre
maquette du même projet (voir « Barre d'onglets : la piste Arène »). Rien à
changer là.

Vérifié dans le navigateur (format mobile, backend local) : « Développé
couché » + 88 kg → libellé « CHARGE (KG) POUR 10 REPS », aperçu « PALIER
SILVER · Prochain palier Gold : 10 × 100 kg », enregistrement confirmé par le
message et par le serveur (`statut: declare`), et un appui à vide affiche
« Choisis d'abord un exercice. »

## Volume : un groupe musculaire se déplie sur ses dernières séries — 09/09/2026

Demande de Hafiz : « on doit pouvoir cliquer sur les séries par groupe
musculaire et elles vont afficher les dernières séries en date ».

CE QUI MANQUAIT : le compteur annonçait « Pectoraux 3/12 » mais jamais
LESQUELLES. Impossible de vérifier ce qui avait été compté — donc impossible de
repérer un exercice rangé dans le mauvais groupe autrement qu'en fouillant tout
l'historique à la main. C'est le prolongement direct du bug du 03/09 (« unilatéral
raises » comptées dans le Dos) : on avait rendu le mauvais classement
CORRIGEABLE, il devient maintenant VISIBLE.

- `dernieresSeriesDuGroupe()` (`src/data/groupesMusculaires.js`) — la logique
  vit avec le reste du classement par groupe, pas dans l'écran.
  Une LIGNE = une date + un exercice, avec toutes ses séries de ce jour-là :
  regrouper ainsi évite d'aligner huit lignes identiques quand on a fait quatre
  fois le même développé couché. Bornée à 8 lignes — on veut les DERNIÈRES
  séries, pas tout l'historique.
- ⚠️ CONTRAIREMENT AU COMPTEUR, la liste n'est PAS limitée à la semaine en
  cours. La question posée est « qu'est-ce que j'ai fait en dernier sur ce
  groupe » ; un groupe peu travaillé n'aurait rien à montrer sinon. La phrase
  sous la liste le dit (« toutes semaines confondues ») pour qu'on ne croie pas
  à une incohérence avec le compteur juste au-dessus.
- DEUX CHEMINS vers le même détail : la barre du groupe quand la section est
  dépliée, et la PUCE du résumé quand elle est repliée — toucher une puce
  ouvre la section ET déplie ce groupe, ce qui est le chemin le plus court
  entre « Pectoraux 3/12 » et « lesquelles ? ». Un seul groupe ouvert à la fois
  (`groupeDeploye`).
- La fonction est ajoutée au harnais de robustesse
  (`harnais/harnais_robustesse.mjs`) comme ses voisines : elle s'affiche
  PENDANT qu'on consulte son volume, donc une exception y remplacerait l'onglet
  par l'écran d'erreur (voir « Audit général », 06/09/2026).

Vérifié dans le navigateur (backend local) : toucher la puce « Épaules » ouvre
la section sur ce groupe et affiche « lundi 7 septembre · face pull —
30 kg × 15 · 30 kg × 15 » ; toucher « Pectoraux » referme Épaules et montre
« 100 kg × 8 ». Suite complète : 260 tests, tous OK.

AU PASSAGE : c'est ce jour-là que la section « ⏳ À rattraper cette semaine »
s'est déclenchée TOUTE SEULE pour la première fois (séance Push prévue lundi et
mardi, non faite) — elle n'avait pu être vérifiée que par forçage le 07/09,
faute d'un jour passé dans la semaine.

## Les records redeviennent en lecture seule — 09/09/2026

Demande de Hafiz : « au niveau des records on ne doit pas pouvoir renommer les
exercices ». Le champ de renommage ajouté le 04/09 (point 5 de l'audit) est
retiré de « 🏆 Mes records ».

POURQUOI C'ÉTAIT GÊNANT : toucher une ligne de record ouvrait un champ dont
la validation RÉÉCRIT L'HISTORIQUE PARTOUT — programmes, séries loggées,
comptage par groupe. Un geste lourd derrière une simple consultation, et
déclenchable par erreur en faisant défiler la liste. La section ne fait plus
que montrer.

`renommerExercicePartout` (côté serveur) et `appliquerRenommages` (côté app)
ne bougent PAS : renommer reste possible depuis l'éditeur d'un programme, où
l'on est déjà en train de modifier quelque chose et où la carte demande
explicitement « Renommer partout » ou « Seulement ici ».

⚠️ CE QUE ÇA REMET SUR LA TABLE : le manque que le point 5 de l'audit avait
justement comblé. Un exercice retiré de tous les programmes, ou mal tapé une
seule fois, n'est de nouveau plus corrigeable depuis l'app — il reste dans les
records et dans le comptage de séries sous son nom fautif. C'est un compromis
accepté (le geste dangereux pesait plus lourd que le cas rare), pas un oubli :
si le besoin revient, il faudra un chemin explicite, pas un champ caché
derrière un appui sur une ligne d'affichage.

Vérifié dans le navigateur : la liste des records n'ouvre plus aucun champ, et
la phrase « Un nom mal tapé ? Touche l'exercice… » a disparu.

## Perfs : le statut se choisit vraiment — 14/09/2026

Retour de Hafiz sur la version du 09/09 (puces purement informatives) : « non,
on doit pouvoir choisir, mais bien sûr on ne peut pas valider sa propre perf ».

LA RÉCONCILIATION : choisir un statut à la saisie = choisir son CHEMIN DE
PREUVE, pas s'attribuer le résultat. La perf part TOUJOURS en « déclaré »
(ou « salle » pour un `affilieSalle`, règle inchangée) ; le choix DÉCLENCHE la
suite, juste après l'enregistrement :
- **DÉCLARÉ** → rien de plus.
- **VÉRIFIÉ COMMUNAUTÉ** → le sélecteur de vidéo s'ouvre ; la vidéo part en
  attente du vote d'un AUTRE joueur (même `choisirEtEnvoyerVideo` que le bouton
  de « Enregistrées »).
- **VÉRIFIÉ SALLE** → un code partenaire s'affiche ; le partenaire le saisit
  sur SON téléphone (même `genererCode` que dans la liste).
La validation reste donc faite par quelqu'un d'autre, exactement comme avant —
seul le point de départ a changé : le formulaire au lieu de la liste.

TROIS POINTS NON ÉVIDENTS :
- **On ATTEND le serveur** (`await ajouterPerf(...)`) avant de générer le code
  ou de joindre la vidéo : les deux endpoints refusent une perf qu'il ne
  connaît pas encore. `ajouterPerf` (App.js) était déjà asynchrone, il suffisait
  de l'attendre.
- **Le code s'affiche DANS le formulaire**, sous le bouton qui l'a déclenché
  (`derniereSaisie` borne ce retour à la perf qu'on vient d'enregistrer).
  Affiché seulement dans « Enregistrées », il serait resté invisible : cette
  liste est REPLIÉE par défaut depuis le 01/09.
- **Hors-ligne**, pas de serveur pour recevoir une vidéo ni émettre un code :
  « communauté » garde la simulation locale qui existait déjà dans ce mode, et
  « salle » enregistre en « déclaré » en disant que le code demande une
  connexion — un code sans second téléphone connecté n'a aucun sens.

`parcoursEffectif` (affilié → « salle », sinon la puce touchée) est la SEULE
définition du choix : elle allume la puce ET pilote `soumettrePerf`. Le choix
revient à « déclaré » après chaque enregistrement, pour qu'une deuxième perf
saisie dans la foulée n'ouvre pas le sélecteur de vidéo par surprise.
`choisirEtEnvoyerVideo` renvoie désormais `true`/`false` : le message dit si la
vidéo est vraiment partie, ou si l'utilisateur a refermé le sélecteur.

Vérifié dans le navigateur (backend local) : Squat 120 kg + « VÉRIFIÉ SALLE » →
code `W6VFMJ` affiché sous le bouton, perf stockée côté serveur en
`statut: declare` ; tentative de valider cette perf avec son PROPRE code →
**403**, statut toujours `declare`. Choisir « VÉRIFIÉ COMMUNAUTÉ » allume bien
cette puce seule (fond `#55c8f0`) et affiche son explication. NON JOUÉ : le
sélecteur de vidéo lui-même — c'est une boîte de dialogue du système,
impossible à piloter depuis le volet navigateur ; il s'agit du même
`choisirEtEnvoyerVideo` que le bouton existant de la liste.
Suite complète : 260 tests, tous OK.

## Glisser entre les onglets — 14/09/2026

Demande de Hafiz : « pouvoir scroller horizontalement entre les onglets au lieu
d'être obligé de cliquer sur les onglets ».

- App.js pose les six écrans CÔTE À CÔTE dans un `ScrollView` horizontal
  `pagingEnabled` : la page suit le doigt et se cale sur l'onglet voisin, comme
  dans Clash Royale. AUCUNE dépendance ajoutée (pas de `react-native-pager-view`,
  module natif qui aurait exigé un build et ne marche pas sur web).
- DEUX SENS DE SYNCHRONISATION, un seul état (`ongletActif`) :
  - toucher un onglet, `allerA(...)` ou la reprise d'une séance au démarrage
    changent `ongletActif` → un effet fait défiler jusqu'à la page ;
  - glisser fait défiler → `surDefilementPages` attend que le défilement se
    POSE (120 ms sans nouvel évènement) avant de changer d'onglet. Sans ce
    délai, chaque pixel du glissement ferait basculer l'onglet actif et
    clignoter la barre. Le même mécanisme sert au téléphone et au web, où
    l'évènement « fin d'élan » n'est pas fiable.
- `renduEcran(cle)` remplace les six `{ongletActif === '…' && …}` : le rendu
  d'un écran est rangé par la clé du tableau `ONGLETS`.

⚠️ CHANGEMENT DE FOND — LES ÉCRANS RESTENT EN PLACE. Avant, seul l'onglet
affiché existait ; les autres étaient DÉTRUITS à chaque changement. Pour pouvoir
glisser vers une page, elle doit exister à côté. Conséquences :
- un écran n'est créé qu'à sa PREMIÈRE visite (`ongletsVisites`), pour ne pas
  tout charger au démarrage ; ensuite il reste — on retrouve son défilement,
  ses dépliages et sa saisie en revenant ;
- les écrans qui interrogent le serveur en boucle reçoivent `actif` et se
  METTENT EN PAUSE hors écran : `ClanScreen` (chat, 4 s) et
  `PerformancesScreen` (vidéos à valider, 10 s). En revenant, `actif` repasse
  à vrai et ils rechargent tout de suite. Sans ça, tous tourneraient en même
  temps contre le serveur gratuit.
- `EntrainementScreen` ne recharge plus ses données à chaque retour sur l'onglet
  (il ne les charge qu'à la connexion). Sans conséquence aujourd'hui : ce sont
  les données du joueur, modifiées uniquement depuis cet écran. À surveiller si
  un jour elles peuvent changer ailleurs.
- La perte de séance au changement d'onglet, corrigée le 07/09 par la mémoire
  locale, ne peut de toute façon plus se produire par ce chemin.

PIÈGE WEB TRAITÉ : une page posée dans un défilement horizontal ne prend PAS
d'elle-même toute la hauteur sur web — elle se tasserait à la taille de son
contenu et son défilement vertical cesserait de marcher. La hauteur est donc
MESURÉE (`onLayout` du conteneur) et imposée à chaque page, comme la largeur.
Vérifié : page à 658 px pour un conteneur de 658 px.

Vérifié dans le navigateur (backend local) : 6 pages côte à côte ; un
glissement vers la page 2 fait passer l'onglet actif de Profil à Perfs et
affiche « NOUVELLE PERF » ; toucher « Clan » allume bien l'onglet Clan.
⚠️ NON VÉRIFIÉ : le défilement ANIMÉ déclenché par le toucher d'un onglet. Dans
le volet navigateur masqué, un `scrollTo` — même lancé à la main sur l'élément
DOM, hors de l'app — ne bouge pas, alors qu'une affectation directe de
`scrollLeft` marche : c'est l'environnement d'observation (même famille que le
piège de l'animation du 06/09), pas le code. Sur téléphone, `scrollTo` est
natif. À CONFIRMER SUR L'APK : toucher un onglet éloigné doit faire glisser la
page jusqu'à lui.
Suite complète : 260 tests, tous OK.

## Garder sa place quand une vue change (Entraînement, Compétition, Clan) — 14/09/2026

Signalé par Hafiz : ouvrir une séance de l'« Historique » (tout en bas de
l'onglet Entraînement) puis en sortir ramenait l'affichage TOUT EN HAUT. Puis
« et les autres onglets ? » — le même défaut existait ailleurs :
- **Compétition** : revenir de « Défis » au classement, changer de mode
  (Global / Par poids / Par exercice / Salles) ou fermer un duel remettait la
  liste en haut ;
- **Clan** : revenir du Chat à la liste des Membres aussi.
Profil, Perfs et Paliers ne sont PAS concernés : une seule page chacun, qui se
déplie sans jamais changer de vue (et depuis « Glisser entre les onglets », les
onglets eux-mêmes restent en place).

POURQUOI : quand une vue en remplace une autre à l'intérieur d'un onglet, sa
page est recréée (ou vidée puis re-remplie) et repart en haut. Ce n'est pas le
même mécanisme que le glissement entre onglets, qui garde les ONGLETS en place.

UN SEUL OUTIL, `src/usePlaceDefilement.js` (hook), plutôt que trois copies :
il retient la position de défilement DE CHAQUE VUE, rangée par une clé, et la
remet quand on revient sur cette vue. On étale ce qu'il renvoie sur le
`<ScrollView>` et on lui donne la MÊME clé en `key` :
- Entraînement : `usePlaceDefilement('accueil')` ; tous les retours à l'accueil
  en profitent (historique, séance terminée ou quittée, nouveau programme
  annulé).
- Compétition : une clé par vue de la liste (`classement-global`,
  `classement-salles`… et `defis`) — chaque mode de classement garde sa propre
  position. Un duel ouvert, lui, repart toujours en haut
  (`memoriser: false`) : le rouvrir au milieu n'aurait aucun sens.
- Clan : `usePlaceDefilement('membres')`. Le chat n'en a pas besoin, il descend
  déjà tout seul au dernier message.
La première version, écrite directement dans l'Entraînement, a été remplacée
par ce hook dans la foulée — même règle, un seul endroit.

TROIS PIÈGES, trouvés en vérifiant — le premier jet ne marchait pas du tout :
- **Sans `key`, React RÉUTILISE le même `<ScrollView>`** d'une vue à l'autre.
  Le contenu plus court de l'autre vue ramène le défilement à 0 sur CET élément,
  et comme il n'est pas neuf, rien ne signale qu'il faut remettre la place.
  La `key` est donc indispensable. Elle n'est PAS renvoyée par le hook : React
  19 avertit quand une `key` arrive par un `{...}` — c'est l'écran qui la pose.
- **`onContentSizeChange` ne suffit pas** : sur web, il repose sur un
  `ResizeObserver`, qui peut ne jamais se déclencher (c'est le cas dans le
  volet navigateur masqué, comme `requestAnimationFrame`). La place est remise
  dès le MONTAGE du ScrollView, dans sa `ref` ; `onContentSizeChange` reste en
  renfort pour le téléphone, si le contenu finit de s'afficher un peu après.
- **La `ref` doit être une fonction STABLE** (`useCallback` sans dépendance).
  Une fonction recréée à chaque rendu est rappelée à chaque rendu : on
  ramènerait l'utilisateur en arrière à chaque dépliage de section. Stable,
  elle n'est appelée qu'au montage — exactement quand une vue est recréée.
Pendant 400 ms après la remise en place, les évènements de défilement sont
ignorés : la page neuve, encore à 0, écraserait sinon la position cherchée.

⚠️ LEÇON DE MÉTHODE : deux premiers essais ont semblé RÉUSSIR alors que le code
ne faisait rien. L'élément réutilisé gardait son `scrollTop` tant que le
navigateur ne recalculait pas la page — et le script de test ne lisait rien
pendant l'affichage de l'autre vue. C'est un ESPION sur
`Element.prototype.scroll` (zéro appel de l'app) qui a démasqué ces faux
positifs. Vérifier que le code AGIT, pas seulement que le résultat a l'air bon.

Vérifié dans le navigateur (backend local, format 420 × 520, sans aucune cale,
page recalculée à chaque étape, espion sur `scroll`) :
- Entraînement : bas de page (1049 px) → séance de l'historique → retour :
  l'app remet 1049 ;
- Compétition : classement global à 907 px → Défis → Classement : 907 ;
  → Salles (repart en haut, 0) → Global : 907 ; défis à 146 px → duel en
  direct (ouvert en haut) → « Annuler » : 146 ;
- Clan : « ⚙️ Changer de salle » déplié pour allonger la liste (trop peu de membres en local sinon), membres à 131 px → Chat → Membres : 131.
Suite complète : 260 tests, tous OK.

## Calendrier : un jour bouclé montre ce qui a été FAIT — 15/09/2026

Bug signalé par Hafiz : « même quand on termine une séance, il affiche les
perfs attendues sur ce jour alors que la séance est bouclée ».

LA CAUSE : deux parties du calendrier ne suivaient pas la même règle. La CASE
passait bien à ✅ (au moins une séance enregistrée ce jour-là — la règle du
rattrapage, `src/logic/rattrapage.js`), mais le DÉTAIL du jour ne regardait que
le PRÉVU : il continuait d'afficher la séance avec ses « 🎯 Attendu » (calculés
à partir de l'historique, donc déjà décalés vers la PROCHAINE séance) et
« 🏋️ Démarrer cette séance ». Le calendrier disait « fait » et réclamait la
séance juste en dessous.

LE CORRECTIF (`EntrainementScreen.js`) : le détail applique la MÊME règle que
la case (`jourBoucle` = une séance enregistrée à cette date).
- Un jour bouclé affiche le RÉALISÉ (`ResumeSeanceFaite`) : « ✅ Push (faite) »
  puis, par exercice, les séries vraiment faites (« 102.5 kg × 8 · 102.5 kg × 7 »).
  Une séance sans programme s'affiche « Séance libre ».
- L'attendu et le bouton « Démarrer » ne s'affichent plus d'eux-mêmes. Ils
  restent accessibles derrière un lien discret (« Voir ce qui était prévu », ou
  « Faire une autre séance ce jour » si rien n'était prévu), pour une 2e séance
  le même jour.
- Ce « prévu » rouvert se REFERME dès qu'on touche un autre jour
  (`useEffect` sur `jourOuvert`). PIÈGE trouvé en vérifiant : une première
  version rangeait seulement la date rouverte, en affirmant que ça suffisait —
  mais aller sur un autre jour puis revenir rouvrait le prévu.
- Un jour PAS encore fait (futur, ou manqué) est inchangé : attendu + Démarrer.

Vérifié dans le navigateur (backend local) : mardi 15, Push prévue et rien
d'enregistré → attendu + « Démarrer » (normal) ; séance Push enregistrée ce
jour-là → la case passe à ✅ et le détail affiche « ✅ Push (faite) » avec les
séries réelles, sans attendu ni « Démarrer » ; le lien réaffiche le prévu ;
jeudi 17 (non fait) garde attendu + « Démarrer maintenant » ; revenir sur le 15
remontre le réalisé. Suite complète : 260 tests, tous OK.

## Duel de pompes, étape 1 : le prototype du compteur — 15/09/2026

Demande de Hafiz : un duel EN LIGNE de pompes (« celui qui en fait le plus en
1 minute »), chacun face à sa caméra, avec une barre de progression par joueur
« comme dans les jeux de combat (Street Fighter) », et à terme un appel vidéo
en direct façon FaceTime.

DÉCISIONS PRISES AVEC HAFIZ (dans cet ordre) :
- **Comptage de face par la caméra** (« un détecteur de mouvement »), pas le
  nez sur l'écran ni l'adversaire qui compte. Raison de fond : les deux joueurs
  font leurs pompes EN MÊME TEMPS, mains au sol — personne ne peut taper « +1 »,
  même objection que pour le développé couché (voir « Statut en direct des
  duels »).
- **D'abord sans vidéo** : le duel et ses barres, puis l'appel vidéo en étape 2.
- **Prototype du compteur AVANT le duel** : tout le jeu repose sur un comptage
  fiable ; autant le savoir avant de construire le reste.

### Comment ça marche

- **Détection** : MediaPipe Pose Landmarker (Google), modèle « lite », qui
  repère 33 points du corps. On en garde 6 : épaules, coudes, poignets.
- **Dans une PAGE WEB intégrée à l'app** (`src/pompes/pageDetection.js`) :
  sur téléphone dans un `WebView` (`src/components/CameraPompes.js`), sur la
  version web dans un `<iframe>` (`CameraPompes.web.js` — Expo choisit le bon
  fichier et n'embarque jamais `react-native-webview` sur le web).
  POURQUOI pas un module natif (Vision Camera + MediaPipe natif) : plusieurs
  dépendances natives lourdes, pas de version web, rien de testable ici. Et
  surtout, l'appel vidéo de l'étape 2 pourra vivre dans CETTE MÊME page
  (la caméra y est déjà ouverte).
  Dépendance ajoutée : `react-native-webview` (13.15.0, via `npx expo install`).
- MediaPipe (1.0.1) et le modèle sont téléchargés AU LANCEMENT (CDN jsDelivr +
  stockage Google), versions FIGÉES dans `pageDetection.js` pour que la
  détection ne change pas toute seule. Il faut donc Internet — le cas de toute
  façon pour un duel en ligne.
- **La page ne compte pas** : elle envoie les 6 points de chaque image à l'app
  (`postMessage`). Le COMPTAGE vit dans `src/logic/compteurPompes.js`, en
  JavaScript ordinaire, donc TESTABLE. (Réinjecter ce code dans la page aurait
  été impossible de toute façon : le moteur JS d'Android, Hermes, ne garde pas
  le texte source des fonctions.)
- **La règle** : angle du coude épaule-coude-poignet, mesuré en **3D**
  (coordonnées « monde » de MediaPipe — de face, un angle mesuré à plat sur
  l'image serait écrasé par la perspective). ~170° bras tendus, ~80° pliés.
  Une pompe = un cycle HAUT → BAS → HAUT, comptée en remontant.
- **Quatre garde-fous**, réglables dans `REGLAGES_POMPES` :
  1. deux seuils (bas ≤ 100°, haut ≥ 150°) : entre les deux, rien ne bouge ;
  2. une phase n'est acquise qu'après 150 ms ;
  3. une pompe dure au moins 500 ms (d'un « haut » au suivant) ;
  4. il faut être passé par le haut avant de descendre.
  Perdre la personne un instant (visage trop près de l'objectif, tout en bas)
  ne fait pas perdre la phase acquise.

### L'écran de test (`src/components/TestPompes.js`)

Compétition → Défis → « 🧪 Tester le compteur de pompes ». Compteur géant sur
l'image, bras dessinés en or quand ils sont bien vus, et des informations de
RÉGLAGE en direct (angle des coudes, phase haut/bas) : si le compteur se
trompe, elles disent pourquoi. Bouton « Test 1 minute » (score figé à la fin)
et remise à zéro.
- La caméra ne tourne QUE si l'onglet Compétition est à l'écran : App.js lui
  passe maintenant `actif` (les onglets restent en place pour le glissement,
  une caméra allumée hors écran viderait la batterie).
- Permission `android.permission.CAMERA` ajoutée à `app.json`, demandée avant
  d'afficher la page ; texte iOS via `cameraPermission` du plugin
  `expo-image-picker`.

### ⚠️ LEÇON : des tests qui passaient pour de MAUVAISES raisons

Premier jet du harnais : 17 cas sur 17 au vert. Puis vérification en
DÉSACTIVANT chaque garde-fou — et deux tests passaient TOUJOURS :
- « une image mal détectée » : une image isolée ne peut jamais confirmer une
  phase (il en faut au moins deux), quel que soit le réglage des 150 ms ;
- « cycles trop rapides » : leurs « bas » de 132 ms étaient bloqués par la
  règle des 150 ms, pas par celle des 500 ms qu'on voulait vérifier ;
- et « un angle qui tremble » oscillait si vite que c'était la règle des
  500 ms, et non la double limite, qui l'arrêtait.
Les mouvements ont été refaits pour isoler UN garde-fou à la fois, et chacun
fait maintenant échouer son test quand on le retire : bruit de 3 images (0 → 1
sans la règle des 150 ms), cycles de 460 ms (1 → 4 sans la règle des 500 ms),
tremblement lent (0 → 6 avec un seuil unique). Un test vert ne prouve rien
tant qu'on ne l'a pas vu ÉCHOUER pour la bonne raison.

Tests : `backend/tests/test_compteur_pompes.py` +
`harnais/harnais_compteur_pompes.mjs` (mouvements simulés image par image,
géométrie, données abîmées). Suite complète : 261 tests, tous OK.

### Ce qui est vérifié, et ce qui ne l'est PAS

Vérifié dans le navigateur (backend local) : l'écran s'ouvre depuis Défis,
MediaPipe et le modèle se chargent (la page passe à « Ouverture de la
caméra »), et l'absence de caméra dans le volet de test donne un message clair
(« Accès à la caméra refusé… ») au lieu de planter.
⚠️ NON VÉRIFIÉ : la détection sur une VRAIE personne en train de faire des
pompes — le volet navigateur n'a pas de caméra. C'est justement le but de ce
prototype : Hafiz l'essaie sur son téléphone (nouvel APK : `react-native-webview`
est un module natif), et on ajuste `REGLAGES_POMPES` d'après ce que montrent
l'angle et la phase affichés. Le projet open source qui a inspiré cette
approche avertit lui-même que sa détection n'avait pas été validée sur une
vraie personne.

ÉTAPES SUIVANTES prévues : (2) le duel — créer/rejoindre par code, compte à
rebours commun, une minute, deux barres de combat synchronisées (compteur
envoyé en continu au serveur, lu par l'autre téléphone chaque seconde) ;
(3) l'appel vidéo en direct, dans la même page web.

## BUG « toutes mes séances ont disparu » : un chargement raté qui se cachait — 16/09/2026

Signalé par Hafiz juste après l'APK du 15/09 : « toutes les séances que j'avais
faites ont disparu, ainsi que le programme que j'avais créé ».

**RIEN N'AVAIT DISPARU DU SERVEUR.** Vérifié avant de toucher au code : aucun
commit ne modifiait `backend/app` depuis le 12/09, le serveur en ligne répondait,
et le compte de Hafiz (Jaggerjack, id 10) était intact avec ses 15 perfs.
Installer un APK par-dessus l'ancien ne touche pas non plus au serveur (même
clé de signature, le stockage du téléphone est conservé). C'est l'ÉCRAN qui
n'avait pas réussi à charger les données — et qui le cachait.

TROIS DÉFAUTS CUMULÉS dans `EntrainementScreen.js`, le premier introduit par
« Glisser entre les onglets » (14/09) :
1. **Le chargement n'était plus jamais retenté.** L'effet ne dépendait que de
   `[estConnecte]` : un seul chargement, à la connexion. Tant que l'écran était
   RECRÉÉ à chaque visite de l'onglet, chaque visite réessayait sans qu'on le
   sache. Depuis que les écrans restent en place, un premier chargement raté
   (serveur Render ou base Neon qui se réveillent, délai de 12 s dépassé)
   restait raté jusqu'à ce qu'on relance complètement l'app.
   ⚠️ LEÇON : garder les écrans en place a supprimé un comportement sur lequel
   le code comptait SANS LE DIRE. La section du 14/09 avait bien noté « ne
   recharge plus ses données à chaque retour sur l'onglet… à surveiller » — en
   le jugeant sans conséquence, sans penser au cas où ce PREMIER chargement
   échoue.
2. **Une seule demande en échec jetait tout.** Six demandes partaient ensemble
   (`Promise.all`) : si UNE échouait — les objectifs de séries, par exemple —
   les séances et programmes pourtant bien reçus étaient jetés aussi.
3. **L'écran mentait.** L'erreur s'affichait tout en BAS de la page, et en haut
   on lisait « Aucune séance loggée pour l'instant » et « Aucun programme pour
   l'instant » — exactement ce qu'on verrait si tout avait été effacé.

LE CORRECTIF :
- App.js passe `actif` à l'Entraînement ; les données sont rechargées à CHAQUE
  retour sur l'onglet (`[estConnecte, actif, moi.id]`), comme avant le 14/09.
- Après un échec, nouvel essai AUTOMATIQUE : 5 s, 15 s, puis toutes les 30 s,
  tant que l'onglet est à l'écran (`etatChargement`, `tentativesChargement`).
  Un verrou (`chargementEnCours`) empêche deux chargements simultanés.
- `Promise.allSettled` : chaque demande réussie est gardée, même si une autre
  échoue ; seul un chargement COMPLET compte comme réussi.
- Un bandeau EN HAUT de l'écran dit la vérité : « ⏳ Chargement de tes séances
  et programmes… », ou « ⚠️ … n'ont pas pu être chargés — ils ne sont PAS
  perdus : l'app réessaie toute seule » avec « ↻ Réessayer maintenant ».
- Tant que le chargement n'a pas RÉUSSI (`donneesIncertaines`), plus de
  « Aucune séance » ni « Aucun programme » : un écran vide ne prouve rien.
  RESTE PERFECTIBLE : le compteur de volume affiche encore « 0 série cette
  semaine » pendant un échec (le bandeau juste au-dessus l'explique).

Vérifié dans le navigateur, en REPRODUISANT le scénario (backend local, compte
de test) : app connectée sur le Profil ; serveur COUPÉ ; ouverture de
l'Entraînement → bandeau d'échec en haut + bouton « Réessayer », plus aucun
« Aucune séance / Aucun programme » ; serveur RALLUMÉ, sans rien toucher →
l'essai automatique ramène le programme Push et les 3 séances de l'historique.

SI ÇA SE REPRODUIT : relancer complètement l'app refait un premier chargement
(c'était déjà le contournement avec l'APK du 15/09). Si le bandeau reste en
échec alors que le serveur répond (`/sante`), regarder les demandes une par
une : l'une d'elles échoue pour une autre raison qu'un délai.

## Retour Android + diagnostic du compteur de pompes — 16/09/2026

### Le geste « retour » ne ferme plus l'app

Signalé par Hafiz : « quand on glisse retour arrière sur l'écran, il sort de
l'app complètement ». Rien n'était branché sur le retour d'Android : il
appliquait son comportement par défaut, fermer l'app, depuis N'IMPORTE QUEL
écran. D'autant plus gênant depuis qu'on glisse pour changer d'onglet : le
geste retour part du bord de l'écran et se déclenche facilement sans le vouloir.

- `src/useRetour.js` : un petit hook `useRetour(condition, gerer)`. Actif
  uniquement tant que `condition` est vraie ; `gerer` renvoie `true` s'il a
  traité le retour. Ne fait RIEN hors Android — sur le web, `BackHandler`
  n'existe pas et affiche une erreur dès qu'on s'y abonne (vérifié dans le
  code de react-native-web).
- ORDRE : Android appelle d'abord le DERNIER abonné. Une sous-vue qui s'ouvre
  s'abonne après App.js et passe donc en premier. Le gestionnaire est gardé
  dans une ref pour ne PAS se réabonner à chaque rendu, ce qui bouleverserait
  cet ordre.
- LES SOUS-VUES d'abord :
  - Entraînement : ferme le détail d'une séance passée ou le formulaire de
    nouveau programme (sa saisie est GARDÉE, contrairement à « Annuler »).
    ⚠️ JAMAIS la séance en cours : le retour passe alors à App.js, qui ramène
    au Profil — la séance reste intacte dans son onglet.
  - Compétition : ferme le test de pompes. Pas les DUELS (on perdrait une
    partie en cours) : même principe que la séance.
  - Clan : du chat, on revient aux membres.
- PUIS App.js, selon `src/logic/retour.js` (`decisionRetour`, logique pure) :
  hors Profil → retour au Profil ; sur le Profil → un premier retour affiche
  « Appuie encore une fois pour quitter », seul un second dans les 2 s quitte.
- Tests : `backend/tests/test_retour.py` + `harnais/harnais_retour.mjs`
  (8 cas, dont une horloge incohérente et des données manquantes).
- ⚠️ NON TESTÉ SUR TÉLÉPHONE : le geste retour n'existe pas dans le navigateur
  de vérification. Seule la règle (harnais) et l'absence d'erreur sur le web
  sont vérifiées.

### Le compteur de pompes : « tout apparaissait mais le compteur ne marchait pas »

Premier retour de Hafiz sur le prototype du 15/09 : caméra, bras dessinés en
or et angle affiché — donc la DÉTECTION marche ; c'est la RÈGLE de comptage qui
ne se déclenche pas. Cause la plus probable : de face, la perspective écrase
l'angle, et le mouvement réel n'atteint jamais « bras pliés ≤ 100° » ou
« bras tendus ≥ 150° » — la phase ne bascule alors jamais et le compteur reste
à 0. PAS ENCORE CORRIGÉ À L'AVEUGLE : on ne règle pas des seuils sans connaître
les vrais angles.

- DIAGNOSTIC AJOUTÉ à l'écran de test : « Depuis la remise à zéro — Plus petit
  angle · Plus grand ». Impossible de lire un angle qui bouge en pleine pompe ;
  ces deux nombres se lisent APRÈS quelques pompes et disent directement quel
  seuil n'est pas atteint.
- Vérifié dans le navigateur en SIMULANT 3 pompes (168 relevés de bras envoyés
  depuis la page de détection elle-même, le même chemin que la vraie caméra) :
  compteur à 3, « Plus petit angle : 80° · Plus grand : 170° ». La chaîne
  page → app → compteur → affichage est donc bonne : il ne reste que le
  réglage des seuils sur un vrai mouvement.
- PISTE si les angles réels sont trop écrasés : des seuils RELATIFS au
  mouvement observé (auto-calibration sur le min/max récents), ou un second
  signal plus fiable de face — la distance verticale épaule-poignet rapportée à
  la longueur du bras. À décider sur données réelles.

### ⚠️ Quota de build EAS épuisé — RÉSOLU le 06/10/2026 (section historique)

Le 16/09/2026, EAS a refusé le build : « This account has used its Android
builds from the Free plan this month », remise à zéro le **1er octobre 2026**.
Les correctifs du 16/09 (chargement de l'Entraînement, retour Android,
diagnostic des pompes) sont commités mais PAS dans un APK.
- Pour tester SANS build : **Expo Go** (Play Store) + `npx expo start --tunnel`
  sur le PC. `react-native-webview` fait partie des modules intégrés à Expo Go
  pour le SDK 54 (`node_modules/expo/bundledNativeModules.json`), donc le
  compteur de pompes y tourne a priori — NON VÉRIFIÉ sur téléphone. L'app y
  parle au serveur Render comme l'APK (`extra.apiUrl`).
- Autres options, à décider par Hafiz : attendre le 1er octobre, ou prendre
  l'abonnement Expo « Starter » (payant). Un build LOCAL sur le PC est possible
  mais lourd (outils Android), et un APK signé avec une AUTRE clé ne s'installe
  pas par-dessus l'actuel : il faudrait désinstaller, ce qui effacerait les
  séances pas encore envoyées au serveur.

✅ **LE QUOTA S'EST BIEN REMIS À ZÉRO** : un APK a été construit le 06/10/2026
sans rien payer (voir « APK du 06/10/2026 » plus bas). Les trois semaines de
correctifs décrites dans les sections 16/09 → 06/10 comme « pas encore dans un
APK » Y SONT donc. Tout ce qui suit dans cette section reste vrai pour la
prochaine fois que le quota mensuel sera atteint.

## Nutrition : journal alimentaire + calories estimées par l'IA en photo — 18/09/2026

Demande de Hafiz : « intégrer une IA qui pourra estimer les calories des
aliments avec la caméra ». DÉCISIONS PRISES AVEC LUI : un JOURNAL alimentaire
avec un OBJECTIF du jour (kcal + protéines), dans une SECTION de l'onglet
Entraînement (pas de 7e onglet), analysé par **Claude Opus 5** (le plus précis,
~3 centimes par photo ; Sonnet 5 à ~1 centime lui a été proposé et écarté).

### Le parcours

📷 photo (ou galerie, ou saisie ✍️ à la main) → la photo est RÉDUITE à 1024 px
sur le téléphone (`expo-image-manipulator`, NOUVELLE dépendance native :
quelques centaines de Ko au lieu de 3 à 5 Mo) → envoyée au SERVEUR → Claude
l'analyse avec un FORMAT DE RÉPONSE IMPOSÉ (sorties structurées : liste
d'aliments, portion, grammes, kcal, protéines, glucides, lipides, confiance,
remarque) → un BROUILLON s'affiche : on relit, on corrige les grammes
(calories et macros suivent), on retire ce qui est faux, PUIS on l'ajoute au
journal. Rien n'est enregistré sans cette relecture : c'est une ESTIMATION
(huile, sauces et poids exact ne se voient pas), et l'écran le dit.

### ⚠️ La clé d'API : UNIQUEMENT sur Render

L'accès à Claude se fait avec une clé SECRÈTE et PAYANTE (compte sur
console.anthropic.com, crédits prépayés — à créer par Hafiz, impossible à
faire à sa place). Comme `DATABASE_URL`, elle vit UNIQUEMENT dans les variables
d'environnement du service Render (`ANTHROPIC_API_KEY`) : jamais dans le code,
jamais dans le dépôt, jamais dans l'app, jamais collée dans une conversation.
L'app n'appelle JAMAIS l'IA directement : elle passe par le serveur.
SANS CLÉ, tout le reste marche : l'analyse répond 503 « L'analyse des repas
n'est pas encore configurée sur le serveur », et le journal (saisie à la main,
objectif) fonctionne.

### Côté serveur

- `backend/app/nutrition.py` : l'appel à Claude (`client.beta.messages.create`,
  modèle `claude-opus-5`, `output_config` = effort « medium » + schéma JSON
  imposé). Client créé au PREMIER besoin (le serveur et les tests démarrent
  sans clé). Paquet `anthropic` 1.x ajouté à `requirements.txt` — il utilise
  `httpx2`, qui cohabite sans problème avec le `httpx` des tests.
  - REPRISE EN CAS DE REFUS activée (`betas=["server-side-fallback-2026-07-01"]`,
    `fallbacks="default"`), recommandée pour Opus 5 : si le modèle décline une
    photo, l'API relance la demande sur un autre modèle dans le même appel.
  - Refus final, réponse coupée, JSON illisible, erreurs de l'API (clé refusée,
    trop de demandes, panne, délai) → messages en FRANÇAIS lisibles tels quels.
  - `normaliser_analyse` : textes nettoyés, nombres positifs et bornés, aliments
    sans nom écartés, TOTAUX TOUJOURS RECALCULÉS (jamais l'addition de l'IA).
  - VÉRIFIÉ dans le paquet installé (et pas seulement dans la doc) que
    `fallbacks` accepte `"default"`, que `output_config` accepte `effort` +
    `format`, et que l'en-tête bêta est connu : le faux client des tests
    accepte n'importe quel paramètre, il n'aurait rien détecté.
- Tables `repas` (aliments en JSON + totaux), `objectifs_nutrition` (une ligne
  par joueur, `ON CONFLICT … DO UPDATE`), `analyses_nutrition` (une ligne par
  photo ENVOYÉE à l'IA). Toutes via `_executer_creation_table`.
- Routes (toutes réservées au propriétaire) : `POST /joueurs/{id}/nutrition/analyser`
  (analyse SANS enregistrer), `POST /joueurs/{id}/repas` (totaux recalculés
  côté serveur), `GET /joueurs/{id}/repas?date=` (repas + totaux + objectifs
  du jour), `DELETE /repas/{id}`, `GET/PUT /joueurs/{id}/objectifs-nutrition`.
- GARDE-FOUS CONTRE LA FACTURE : **15 analyses par jour et par joueur**
  (`QUOTA_ANALYSES_PAR_JOUR`), comptées AVANT l'appel (un appel raté peut
  coûter) ; format et base64 vérifiés AVANT l'IA ; sans clé, rien n'est compté.
- LA PHOTO N'EST GARDÉE NULLE PART (même principe que les vidéos de perfs) :
  seul le résultat chiffré est enregistré, et seulement après relecture.
- Le « jour » du journal est celui du TÉLÉPHONE (`enISO`, date locale, comme le
  calendrier) ; le compteur d'analyses, lui, suit le jour du serveur.

### Côté app

- `src/components/CarteNutrition.js` : bilan du jour (kcal / protéines avec
  barres, « il te reste … »), objectif, boutons 📷 / 🖼 / ✍️, brouillon à relire,
  journal avec suppression en deux temps. Rechargée à chaque retour sur
  l'onglet (leçon du bug du 16/09).
- `src/logic/nutrition.js` : les calculs du brouillon, testés par
  `test_nutrition_front.py` + `harnais/harnais_nutrition.mjs`. PIÈGE TRAITÉ :
  ajuster une portion repart TOUJOURS des valeurs d'origine de l'IA (`base`),
  sinon 150 g → 333 g → 77 g → 150 g accumulait des erreurs d'arrondi.
- `src/api.js` : délai d'attente DÉDIÉ de 100 s pour l'analyse (Opus 5 réfléchit
  10 à 30 s) ; les 12 s habituels l'auraient coupée en plein travail.

### Vérifié / NON vérifié

Tests : `test_nutrition.py` (faux client : réponse normale, refus, réponse
coupée, JSON illisible, erreurs de l'API, sans clé), `test_api_nutrition.py`
(droits, quota, 503 sans clé non compté, photo sans nourriture → 422, journal,
totaux recalculés, suppression privée, objectifs), `test_nutrition_front.py`.
Suite complète : **284 tests, tous OK.**
Navigateur (backend local, sans clé) : objectif 2400 kcal / 160 g enregistré ;
repas à la main 250 kcal / 20 g → « 250 / 2400 kcal · 20 / 160 g », barres à
10,4 % et 12,5 %, « Il te reste 2150 kcal » ; suppression en deux temps ;
l'analyse sans clé répond bien 503 avec le message prévu. Aucune erreur console.
⚠️ NON VÉRIFIÉ : un VRAI appel à Claude (aucune clé sur le PC de dev — chaque
appel coûte) et la prise de photo elle-même (boîte de dialogue du système,
impossible à piloter depuis le navigateur de vérification). Premier essai réel
= quand Hafiz aura posé `ANTHROPIC_API_KEY` sur Render. Et comme toutes les
nouveautés depuis le 16/09, il a fallu attendre le 06/10/2026 pour un APK
(quota EAS) — Expo Go ou la version web entre-temps. C'est DANS l'APK depuis.

## Une séance est datée du jour où elle a été FAITE — 21/09/2026

Bug signalé par Hafiz : « quand on lance une séance et qu'on oublie de
l'enregistrer le jour même et qu'on l'enregistre le jour suivant, elle est
enregistrée comme séance du jour suivant, ce qui n'est pas correct ».

LA CAUSE, en une ligne : `terminerSeance` datait la séance avec `aujourdhui()`,
c'est-à-dire la date AU MOMENT D'APPUYER SUR « TERMINER ». Rien, nulle part, ne
retenait le jour où le travail avait été fait — ni l'état de l'écran, ni la
mémoire locale (`ecrireSeanceEnCours` gardait le programme, les exercices, les
séries et les champs de saisie, mais aucune date).

⚠️ CE QUE ÇA FAUSSAIT EN CHAÎNE, toujours en silence : le ✅ du calendrier se
posait sur le mauvais jour, le jour réel passait pour MANQUÉ (« ⏳ À rattraper
cette semaine », voir `src/logic/rattrapage.js`), et une séance du dimanche
enregistrée le lundi basculait dans le volume de la SEMAINE SUIVANTE
(`compterSeriesParGroupe` va du lundi au dimanche).

### La règle : le jour où l'on a fait le PLUS DE SÉRIES

`src/logic/dateSeance.js` — logique pure, donc testable sur des dates choisies
(on ne peut pas mentir à l'horloge depuis l'écran). Chaque série retient le jour
(local) où elle a été SAISIE, et `jourDeLaSeance` garde le jour le plus fourni ;
à égalité, le plus ANCIEN (celui où la séance a commencé).
- séries faites lundi, « Terminer » touché mardi → **lundi** (le cas signalé) ;
- séance ouverte lundi mais réellement faite mardi → **mardi**.

POURQUOI PAS SIMPLEMENT LA DATE DE DÉBUT (c'était le premier réflexe) : une
séance laissée ouverte par oubli, avec zéro ou une série d'essai, serait alors
datée d'un jour où l'on n'a rien fait — on remplacerait un faux jour par un
autre. `dateDebutSeance` reste gardé, mais comme simple REPLI (séance commencée
avant ce correctif : aucune de ses séries ne porte de jour).

### Trois points non évidents

- **Le serveur ne voit RIEN de nouveau.** Le `jour` d'une série est une
  information locale à l'app ; `seriesSansJour()` la retire avant l'envoi.
  Aucune migration, aucun champ ajouté à `series_journal` — vérifié en base
  après coup (mêmes colonnes qu'avant).
- **UNE SEULE DÉFINITION du jour d'enregistrement** (`jourEnregistrement` dans
  `EntrainementScreen`) : elle sert à l'AFFICHAGE et à `terminerSeance`.
  L'écran ne peut donc pas annoncer un jour et en enregistrer un autre — le
  projet a déjà payé une seconde définition divergente (voir `cycleEnService`,
  bug du 28/08/2026).
- **ON PRÉVIENT, ON N'IMPOSE PAS.** Quand le jour retenu n'est pas aujourd'hui,
  un bandeau le dit en clair (« 📅 Cette séance a été faite le dimanche
  20 septembre : c'est à ce jour-là qu'elle sera enregistrée ») et propose
  « L'enregistrer au lundi 21 septembre (aujourd'hui) ›`, réversible
  (`daterAujourdhui`, mémorisé avec la séance). Une séance à cheval sur
  plusieurs jours le dit aussi (`joursTravailles`).
- Le bandeau de RATTRAPAGE promettait « elle sera enregistrée aujourd'hui » : il
  dit maintenant « au jour où tu la fais », sinon les deux bandeaux se
  contredisaient.

### Vérifié

Tests : `backend/tests/test_date_seance.py` + `harnais/harnais_date_seance.mjs`
(19 cas : le cas signalé, la séance travaillée le lendemain, les égalités, les
replis, et des données abîmées — un jour mal formé, une série nulle, autre
chose qu'une liste : la règle se rabat, elle ne plante jamais, leçon de l'audit
du 06/09). **Chaque règle a été vue ÉCHOUER pour la bonne raison** : dater du
jour de l'enregistrement casse le cas de Hafiz, départager à l'égalité vers le
plus récent casse le cas d'égalité, prendre la date de début casse le cas
« travaillée le lendemain ». Suite complète : **285 tests, tous OK.**

Navigateur (backend LOCAL, compte de test local) : séance libre démarrée, 3
séries saisies → la mémoire locale porte bien `dateDebut` et un `jour` par
série ; la séance est ensuite remise dans l'état « faite le 20, laissée
ouverte » et l'app relancée → elle rouvre la séance avec « Sera enregistrée au
dimanche 20 septembre » ; « Terminer » → le serveur enregistre bien
`date = 2026-09-20`, le ✅ du calendrier se pose sur le 20 et le 21 garde son
simple « • » (prévu, pas fait). Chemin inverse : séance du 19 + « L'enregistrer
au lundi 21 septembre » → enregistrée au 21. Aucune erreur console.

## Version web hébergée (Render Static Site) — 21/09/2026

Demande de Hafiz : « comment je teste sur la version web avec mon téléphone ? ».
Réponse immédiate donnée : `npx expo start --web --tunnel`, qui produit une
adresse `https://….exp.direct` ouvrable depuis le navigateur du téléphone,
depuis n'importe quel réseau. DEUX RAISONS de préférer le tunnel à l'IP du PC
(`http://192.168.100.45:8081`) : aucune règle de pare-feu n'existe pour le port
8081 (seul 8000 en a une), et surtout un navigateur REFUSE LA CAMÉRA sur une
page `http://` — le compteur de pompes ne pourrait donc pas être essayé.
Limite du tunnel : l'adresse change à chaque relance et le PC doit rester
allumé. D'où l'hébergement ci-dessous, qui donne une adresse FIXE.

### ⚠️ LE BUG QUE ÇA A RÉVÉLÉ : un site web EXPORTÉ n'a pas de `Constants.expoConfig`

En préparant l'export, le site statique appelait `http://localhost:8000` au lieu
du serveur Render — vérifié dans le panneau réseau, pas deviné.
- CAUSE : sur le web, `expo-constants` lit le manifeste dans
  `process.env.APP_MANIFEST` (`ExponentConstants.web.js`). Ça fonctionne avec
  `expo start --web` (mode dev), mais dans un site produit par `expo export`,
  `Constants.expoConfig` ne donne RIEN. `obtenirBaseUrl()` (`src/api.js`) lisait
  donc `Constants.expoConfig?.extra?.apiUrl` en vain et tombait sur son dernier
  repli, `localhost:8000` — qui, pour un téléphone, désigne le téléphone.
- POURQUOI C'ÉTAIT INVISIBLE : le manifeste EST bien inliné dans le bundle
  (on y lit `"extra":{"apiUrl":"https://fitnessroyale.onrender.com"}`), donc un
  simple `grep` dans le fichier construit rassurait à tort. C'est la même
  famille de piège que le cache Metro du 25/08 : ce que contient le bundle ne
  dit pas ce que le code LIT à l'exécution.
- CORRECTIF : `app.config.js` recopie l'adresse dans
  `process.env.EXPO_PUBLIC_API_URL`, que Metro inline dans le code lui-même sur
  TOUTES les plateformes, et `obtenirBaseUrl()` lit cette source EN PREMIER.
  app.json (`expo.extra.apiUrl`) reste la SEULE valeur à modifier — mettre
  `null` pour redévelopper contre le backend local fonctionne comme avant.
  Vérifié dans le bundle reconstruit : l'adresse apparaît maintenant DANS le
  code (`const e=u("https://fitnessroyale.onrender.com")`), et le site servi en
  local atteint bien Render (`/sante` → `{"statut":"ok"}` en 313 ms, écran de
  connexion affiché au lieu du mode hors-ligne).

### Construire le site

`npm run build:web` (= `expo export --platform web`) produit `dist/` :
`index.html`, un bundle d'environ 1,1 Mo et les images (les 7 arènes, le fond de
chargement). `dist/` est dans `.gitignore` — c'est l'hébergeur qui construit.
`.node-version` fixe Node 22 pour que la construction soit reproductible.

### Le service Render (à créer par Hafiz — accès au compte)

Render → **New +** → **Static Site** → dépôt `jaggerjack49-maker/FitnessRoyale` :
- Branch `master`, Root Directory **vide** (la racine, pas `backend`)
- Build Command : `npm ci && npm run build:web`
- Publish Directory : `dist`
- Plan Free, puis Create Static Site.
- Facultatif (Redirects/Rewrites) : Source `/*`, Destination `/index.html`,
  Action **Rewrite** — utile seulement si une adresse autre que `/` est ouverte
  un jour ; l'app n'a qu'une page aujourd'hui.

DEUX CHOSES À SAVOIR :
- un Static Site Render est du fichier statique : il ne dort JAMAIS (contrairement
  au backend gratuit, qui garde son réveil d'environ 1 min à la première requête) ;
- il se reconstruit à chaque `git push` sur `master`, comme le backend.

### Ce que la version web ne fera jamais

Les notifications locales (rappels d'entraînement et de suivi) sont des no-op
sur web, et la carte est cachée — voir « Entraînement v2 ». Le compteur de
pompes, lui, a besoin d'une page en `https://` pour obtenir la caméra : l'adresse
Render en fournit une, contrairement à un test sur l'IP du PC en `http://`.

## Compteur de pompes : des seuils réglés sur TON mouvement — 21/09/2026

Deuxième retour de Hafiz sur le prototype : « le compteur de pompes ne
fonctionne toujours pas » (après le premier, du 16/09 : « tout apparaissait mais
le compteur ne marchait pas » — caméra, bras dessinés en or, angle affiché, et
0 pompe).

LA CAUSE, telle qu'elle était déjà soupçonnée le 16/09 : vu DE FACE, la
perspective écrase l'angle du coude. Le mouvement réel peut n'osciller
qu'entre ~120° et ~155°, sans jamais franchir les seuils FIXES écrits en dur
(bras pliés ≤ 100°, bras tendus ≥ 150°). La phase ne basculait donc jamais et
le compteur restait à zéro — sans que rien ne le signale.

### La règle ne suppose plus rien sur les valeurs

`src/logic/compteurPompes.js` — on n'impose plus d'angles : on OBSERVE les
8 dernières secondes, on prend le minimum et le maximum, et on pose les deux
seuils à l'intérieur de cette amplitude (30 % de chaque côté, le tiers du
milieu restant zone neutre). Chaque personne, chaque position de téléphone,
chaque angle de vue s'étalonne donc tout seul. Tant que le mouvement observé
est trop faible pour être étalonné (< 25°), on garde les anciens seuils fixes :
la toute première pompe d'une vue bien cadrée compte quand même.

DEUX SIGNAUX, choisis automatiquement (les deux vont dans le même sens :
GRAND = en haut) :
1. l'ANGLE DU COUDE, dès que son amplitude atteint 25° ;
2. sinon la DESCENTE — la hauteur épaule→poignet rapportée à la longueur du
   bras (`descenteBras`) : ~1 bras tendus, ~0,09 poitrine au sol. Elle sert
   quand l'angle ne bouge presque pas, cas extrême de la vue de face.
Les quatre garde-fous d'origine (deux seuils distincts, 150 ms par phase,
500 ms par pompe, passage obligé par le haut) sont inchangés.

⚠️ LIMITE ASSUMÉE, écrite noir sur blanc dans un test : un balancement RÉGULIER
de 30°, tenu plus longtemps que la fenêtre d'étalonnage, finit par être compté.
Sans repère absolu, c'est indiscernable de pompes peu profondes — et le choix
est délibéré : un compteur qui ne compte RIEN rend la fonctionnalité inutile,
alors qu'un faux comptage demande de se balancer en rythme pendant des
secondes devant la caméra.

### L'écran de test dit maintenant ce qu'il fait

`TestPompes.js` affiche « Amplitude vue » et « Étalonné : oui (angle) / pas
encore », et la phrase d'aide porte les seuils RÉELLEMENT utilisés (« en bas
sous 131°, en haut au-dessus de 145° ») au lieu des deux constantes. Si le
compteur reste à zéro, on sait immédiatement POURQUOI — c'est ce qui manquait
aux deux premiers allers-retours.

### Vérifié

Tests : `harnais/harnais_compteur_pompes.mjs` — 27 cas. Les nouveaux sont
DOUBLÉS de leur version « anciens seuils fixes », qui doit donner 0 : la preuve
que c'est bien l'étalonnage qui porte le résultat, pas un hasard de réglage
(même méthode que les garde-fous du 15/09). Mouvement écrasé 120°-155° → 3
pompes (0 avec les seuils fixes) ; 135°-165° → 2 ; mouvement ample → 3, comme
avant ; angle figé + descente qui bouge → le signal « descente » prend le
relais ; tremblement de 8° → 0 ; la fenêtre d'étalonnage reste bornée.
Suite complète : **285 tests, tous OK.**

DANS L'APP (navigateur, backend local) : l'écran de test a reçu un mouvement
écrasé SIMULÉ (3 cycles entre 155° et 120°, envoyés image par image depuis la
page de détection elle-même, donc par le vrai chemin des messages) → le
compteur affiche **3 pompes**, « Amplitude vue : 35° · Étalonné : oui (angle) »
et « Seuils réglés sur TON mouvement : en bas sous 131°, en haut au-dessus de
145° ». Le même mouvement donnait 0 avant ce correctif.
⚠️ TOUJOURS PAS VÉRIFIÉ SUR UNE VRAIE PERSONNE : le volet de vérification n'a
pas de caméra. C'est à Hafiz de le confirmer — désormais sur le site web
hébergé (https, donc caméra autorisée), sans attendre un APK.

## « Je n'ai plus mes séances » (2e fois) : la connexion gardée en réserve mourait — 23/09/2026

Signalé par Hafiz : séance faite le 22/09 sur l'APK, séance faite le 21/09 sur
le site web, et le 23/09 **plus aucune séance ni programme — sur l'APK ET sur
le site web**. Le « sur les deux versions » est ce qui distingue ce bug de
celui du 16/09 : un défaut d'un seul écran ne peut pas frapper deux
applications construites à des dates différentes.

### Ce qui a été vérifié AVANT de toucher au code

- `GET /joueurs` : le compte **Jaggerjack (id 10) est intact, avec ses
  15 perfs**, à côté des 5 joueurs de démo et de deux comptes plus récents.
  La base n'a donc pas été effacée, et le serveur n'est pas retombé sur une
  base SQLite éphémère (ce serait visible : seuls les joueurs de démo).
- `git log -- backend/app` : **aucun changement de backend depuis le 18/09**.
- Un seul chemin peut supprimer des `entrainements` : rien dans l'app ne le
  propose. Une perte réelle était donc déjà très improbable.

### LA MESURE QUI A TOUT EXPLIQUÉ

En laissant le serveur tranquille **7 minutes**, puis en appelant :

```
/sante   (ne touche PAS la base) : 1,7 s  → HTTP 200
/joueurs (PREMIÈRE requête base) : 0,9 s  → HTTP 500   ← le bug
/joueurs (juste après)           : 2,1 s  → HTTP 200
```

**Le premier appel qui touche la base après quelques minutes d'inactivité
échouait, systématiquement, et le suivant passait.** Ce n'est donc PAS une
lenteur (la piste que je suivais : 12 s de délai contre un réveil de 30 s) —
c'est une ERREUR IMMÉDIATE. Le correctif « attendre plus patiemment » que
j'étais en train d'écrire n'aurait rien réglé : il faut mesurer avant de
corriger, pas après.

### La cause : une connexion morte, prêtée comme si de rien n'était

La réserve de connexions Postgres (`psycopg_pool`, posée le 25/08 contre la
lenteur, voir « LENTEUR POSTGRES ») garde une connexion ouverte en
permanence (`min_size=1`). Or l'offre **gratuite de Neon SUSPEND la base**
après quelques minutes sans requête : Neon ferme alors les connexions de son
côté — mais la réserve, elle, n'en sait rien et continue de prêter une
connexion **morte**. D'où le 500 sur le premier emprunt, puis une connexion
neuve pour les suivants.

CE QUE ÇA DONNAIT DANS L'APP, et pourquoi les deux versions étaient touchées :
le premier appel de l'app après une nuit (`/auth/moi`, puis les chargements de
l'Entraînement) tombait sur ce 500. L'app basculait en **mode hors-ligne** —
donc sur le profil de démonstration, **sans programme ni séance** — ou
affichait un onglet Entraînement vide. Identique, à l'écran, à une perte de
données. C'est un bug **de serveur** : aucune version d'app n'y échappait.

- CORRECTIF : `check=ConnectionPool.check_connection` sur la réserve
  (`_obtenir_reserve`, `basededonnees.py`). La réserve teste chaque connexion
  (un `SELECT 1`) **avant de la prêter** ; une connexion morte est jetée et
  remplacée par une neuve, ce qui réveille Neon au passage. Coût : un
  aller-retour par emprunt. VÉRIFIÉ DANS LE PAQUET INSTALLÉ (psycopg_pool
  3.3.1) que `check_connection` existe bien, et pas seulement dans la doc.
- ⚠️ BONNE NOUVELLE POUR L'APK : c'est un correctif **côté serveur**. Il vaut
  donc immédiatement pour l'APK du 15/09 comme pour le site web — aucun build
  nécessaire (et il était de toute façon impossible avant le 01/10, quota EAS).

### Deux défauts secondaires corrigés au passage

1. **`/sante` ne prouvait rien sur la base** : il renvoie une constante. L'app
   l'appelait pour dire « le serveur répond », puis enchaînait sur le premier
   appel qui touche la base. Nouvel endpoint **`/sante-base`**, qui fait une
   VRAIE requête (`db.base_repond()`) et répond 503 si la base est muette ;
   `verifierConnexion()` (`src/api.js`) l'utilise désormais — la vérification
   de connexion porte enfin sur toute la chaîne.
2. **L'Entraînement réessayait trop vite** : après un échec, ses nouveaux
   essais (5 s, 15 s, 30 s) repartaient sans s'assurer que la base était
   réveillée. Il appelle maintenant `api.reveillerServeur()` (un
   `/sante-base` patient, 55 s) avant chaque réessai.

### Ce que ça change pour les séances faites entre-temps

Une séance terminée pendant la panne n'est PAS perdue : elle part d'abord dans
la file d'attente locale du téléphone ou du navigateur (voir « Entraînement
v5 »), et n'en sort qu'une fois le serveur confirmé. Elle repart donc toute
seule au premier chargement réussi — à condition de ne pas désinstaller l'app
ni effacer les données du navigateur.

### Vérifié

Tests : `backend/tests/test_api_sante.py` — 4 cas, dont
`test_sante_base_interroge_VRAIMENT_la_base` (si la base est muette,
`/sante-base` répond 503 pendant que `/sante` continue de dire « ok ») :
il empêche `/sante-base` de redevenir une constante. Suite : **289 tests, OK.**
Le chemin SQLite est inchangé — la réserve n'existe que pour Postgres.
EN CONDITIONS RÉELLES, le scénario exact a été REJOUÉ après déploiement —
8 minutes de silence, puis premier appel à la base :

```
AVANT : /joueurs (1re requête après la veille) : 0,9 s → HTTP 500
APRÈS : /joueurs (1re requête après la veille) : 4,5 s → HTTP 200
        /joueurs (juste après)                 : 1,8 s → HTTP 200
```

Les 4,5 s sont le réveil de Neon plus l'ouverture d'une connexion neuve :
largement sous le délai de 12 s de l'app, alors que l'erreur, elle, était
immédiate et fatale.

### L'écran dit enfin DE QUEL COMPTE il parle (23/09/2026)

Le correctif de la connexion morte n'a pas suffi : Hafiz, après déploiement,
« toujours pareil ». Troisième aller-retour sur le même symptôme sans jamais
disposer du fait le plus élémentaire — **quel compte l'écran a-t-il chargé, et
qu'a répondu le serveur ?** Trois causes très différentes donnent le même écran
vide : un chargement raté, un AUTRE compte connecté, ou un serveur réellement
vide.

L'onglet Entraînement affiche donc, UNIQUEMENT quand il n'a rien à montrer
(le seul cas où la question se pose) :
- « ✅ Chargement réussi — mais le serveur n'a renvoyé AUCUNE séance ni
  programme pour « <pseudo> » (compte n°<id>) », avec le rappel qu'on peut se
  déconnecter si ce n'est pas le bon compte ;
- en cas d'échec, le bandeau existant porte en plus le **détail de l'erreur** ;
- hors-ligne, le message est devenu honnête : il disait « tes programmes et
  séances restent sur ce téléphone », ce qui laissait croire que les données
  étaient locales ; il dit maintenant que l'app affiche un profil de
  **DÉMONSTRATION**, que ce ne sont PAS ses données, et que les vraies sont
  intactes sur le serveur.

Vérifié dans le navigateur (backend local) en rejouant les deux situations :
connecté sur un compte VIDE (« The Jaggerjack », n°23, 0 programme 0 séance) →
le bandeau nomme bien le compte ; serveur coupé → un seul message hors-ligne,
celui qui dit la vérité (les deux étaient empilés au premier jet, fusionnés
depuis).

⚠️ CES BANDEAUX N'ONT EXISTÉ QUE DANS LA VERSION WEB jusqu'à l'APK du
06/10/2026 (quota EAS) : avant cette date, c'était sur le site hébergé qu'il
fallait regarder pour diagnostiquer.

### LA VRAIE CAUSE : une connexion par séance (23/09/2026)

« Toujours pareil » après le correctif de la connexion morte — puis, grâce au
bandeau ci-dessus, le fait qui manquait depuis trois jours : **« n'ont pas pu
être chargés »**. Donc pas un compte différent, pas un serveur vide : un
chargement qui échoue.

`entrainements_du_joueur` demandait la liste des identifiants, puis appelait
`lire_entrainement` pour CHACUN — donc **un emprunt de connexion PAR SÉANCE**.
Idem pour `programmes_du_joueur`, `cycles_du_joueur` et les séances d'un cycle.
Sur SQLite c'est gratuit, ce qui l'a rendu invisible pendant des mois ; vers
Neon, chaque emprunt coûte un aller-retour réseau — et depuis le correctif de
la connexion morte, un aller-retour de vérification EN PLUS.

MESURÉ par un test qui compte les emprunts : **41 connexions pour 40 séances**
(contre 3 pour 2 séances). Ajoutons 13 emprunts pour les programmes, une
douzaine pour les cycles, le tout en parallèle sur une réserve de 4
connexions : le chargement dépassait les 12 s de délai de l'app. **Le bug
grandissait donc avec l'assiduité** — un compte neuf ne le voyait jamais, et
celui de Hafiz a fini par passer la limite.

C'est MOT POUR MOT le piège documenté le 25/08/2026 (« LENTEUR POSTGRES : une
connexion par appel, ça ne pardonne pas à distance »), qui s'achevait sur :
« À surveiller pour toute nouvelle fonction qui boucle sur des joueurs en
appelant une autre fonction de `basededonnees.py` ». La surveillance n'a pas eu
lieu — ces quatre fonctions existaient déjà et n'ont jamais été relues.

- CORRECTIF : un nombre FIXE de requêtes, recollées en mémoire (même recette
  que `lire_tous_les_joueurs`). `_programmes_par_ids(conn, ids)` charge
  plusieurs programmes en 2 requêtes ; `entrainements_du_joueur` en fait 2 ;
  `cycles_du_joueur` 4. **Une seule connexion chacun, quel que soit le volume.**
- Tests : `backend/tests/test_cout_lectures.py` — 7 cas qui COMPTENT LES
  EMPRUNTS (`CompteurConnexions` remplace `db.connexion` le temps d'un appel).
  Le cœur : lire 2 séances et en lire 40 doit coûter PAREIL. Vu échouer avec
  l'ancien code — « 3 pour 2, 41 pour 40 » — et les autres cas vérifient que le
  lot ne perd rien (séries complètes, ordre des dates, exercices, jours).
  Compter les connexions plutôt que chronométrer : une durée ne dirait rien en
  SQLite local, alors que les allers-retours sont ce qui se paie à distance.
  Suite complète : **296 tests, tous OK.**
- ⚠️ RESTE UN N+1 du même genre, non corrigé : `duels_du_joueur`
  (`basededonnees.py`). L'app ne l'appelle pas encore (l'historique des duels
  n'est pas affiché, voir « À faire »), mais il faudra le traiter le jour où
  cet écran existera.

## Lot du 24/09/2026 : quatre demandes de Hafiz

« Ajoute la possibilité d'ajouter une séance à un programme. De plus, les perfs
attendues à la prochaine séance devront être cohérentes avec le type de
progressive overload qu'on a choisi pour les exercices : les séries, les reps
ou le poids — on peut choisir un ou un mélange des 3. De plus, les défis
doivent se valider automatiquement lorsqu'ils sont atteints, et j'ai
l'impression que le comptabilisateur de séance au niveau du profil ne
fonctionne pas. »

### Les défis et le compteur du Profil : UNE SEULE CAUSE

Les deux dernières demandes n'en faisaient qu'une : **les séances n'existaient
que dans l'état React de l'app** — un tableau de MINUTES, sans dates, remis à
zéro à chaque connexion (`entrerEnLigne`) et jamais envoyé au serveur. D'où :
- le compteur « Cette semaine » du Profil repartait de zéro à chaque lancement
  (et ne filtrait même pas sur la semaine : il comptait tout depuis l'ouverture
  de l'app) ;
- les défis, qui lisent les séances DU SERVEUR (`backend/app/defis.py`,
  écrit dès le 20/07/2026), n'étaient donc JAMAIS réussis, quoi que le joueur
  fasse. Le bouton « Valider » de l'app était une simulation locale.

CORRECTIF — la séance naît là où elle est faite : **`POST /entrainements`
enregistre la séance du jour**, avec sa durée estimée (`backend/app/seances.py`,
≈3 min par série, 20 min minimum — la règle vivait dans l'app, elle est
maintenant à UN seul endroit). Conséquences :
- `db.enregistrer_seance_du_jour` garde **UNE séance par JOUR** et additionne
  les minutes. Sans ça, deux entraînements le même jour compteraient pour deux
  et valideraient « 4 séances cette semaine » sans y être allé quatre fois —
  c'est aussi la règle de l'XP (dates distinctes).
- l'app ne POSTe PLUS de séance de son côté : ce serait un double comptage.
  `ajouterSeanceLocale(minutes, jour)` affiche la durée tout de suite, puis
  relit la vérité du serveur.
- ⚠️ ORDRE IMPORTANT, trouvé en vérifiant : cet appel était fait AVANT l'envoi
  de l'entraînement, donc il relisait des séances que le serveur ne connaissait
  pas encore — le compteur restait figé sur la valeur d'avant. Il est
  maintenant fait APRÈS.

**Les défis se valident tout seuls** : `verifierDefis()` (App.js) lit l'état du
serveur, valide ceux qui sont réussis et pas encore validés, puis rafraîchit
points et titres. Appelé à la connexion, après chaque séance, et en arrivant
sur l'onglet Compétition. Le bouton « Valider » a disparu quand on est connecté
(il ne reste qu'en mode hors-ligne, où il n'y a personne pour vérifier) ; la
carte affiche « ✅ Fait » ou « ⏳ Pas encore : il se validera tout seul ».

Vérifié dans l'app (backend local) : séance de 10 séries → séance du jour créée
(30 min), **défi du jour validé automatiquement, +20 points**, carte « ✅ Fait »,
Profil « 1 séance · ≈240 kcal · 30 min ». Deux séances de plus le même jour →
toujours **1 séance**, 70 min, mis à jour SANS recharger l'app.

### Ajouter une séance à un programme

Un cycle était figé à sa création : ajouter un jour obligeait à tout supprimer
et tout refaire. Nouveau `POST /cycles/{id}/seances` (propriété vérifiée, jours
validés) et, dans « Mes programmes », un bouton **« ➕ Ajouter une séance »** qui
rouvre les composants existants (`ChoixJoursSeance` + `EditeurSeance`) — aucun
formulaire de plus à maintenir.
La séance ajoutée est un `programme` ordinaire portant ses jours, comme toutes
les autres : éditable, plaçable au calendrier, démarrable.
PIÈGE TRAITÉ EN VÉRIFIANT : sans jour coché, le serveur répond 422 et le
message partait dans `erreur`, affiché EN BAS de la page — donc invisible.
Le formulaire porte maintenant son propre message (« Choisis au moins un
jour »), et refuse avant même d'appeler le serveur.

### Le type de surcharge progressive, exercice par exercice

⚠️ PUCES RETIRÉES LE 08/11/2026 à la demande de Hafiz — voir « Repos, RIR et
ordre des exercices ». La règle de calcul reste dans surchargeProgressive.js,
mais l'app ne lit ni n'écrit plus le choix des axes : tout le monde suit la
double progression par défaut.

`src/logic/surchargeProgressive.js` — **un seul axe avance à la fois, dans
l'ordre séries → reps → poids**, et seuls les axes cochés bougent :
- ajouter une série se fait à charge et reps égales (le volume avant
  l'intensité), jusqu'à l'objectif de séries du programme ;
- puis une répétition de plus, jusqu'à l'objectif de reps ;
- puis la charge (+2,5 kg, ou +1 kg sous 20 kg), en repartant des objectifs.
La DOUBLE PROGRESSION d'origine (reps puis poids) est le réglage PAR DÉFAUT :
un exercice sans choix ne change pas de comportement. Poids du corps : l'axe
« poids » est ignoré, on ne promet pas une charge impossible.
- Le nombre de séries n'est annoncé QUE si on fait progresser les séries —
  sinon « 10 séries » ressemblerait à une consigne qu'on n'a pas demandée
  (constaté à l'écran, corrigé).
- LE CHOIX EST RANGÉ PAR EXERCICE (table `progressions_exercices`,
  `GET/PUT /joueurs/{id}/progressions-exercices`) : c'est le mouvement qui
  progresse, quel que soit le programme où on le croise — comme
  `groupes_exercices`. ⚠️ Le NOM étant l'identifiant, `renommer_exercice_partout`
  traite cette table aussi (test dédié : sans ça on recréait le bug du
  04/09/2026, une table plus loin).
- ÉCRAN : trois puces « Faire progresser : Séries / Reps / Poids » sous
  l'exercice PENDANT la séance — là où la suggestion se lit. Les « 🎯 Attendu »
  du calendrier et des programmes utilisent le MÊME calcul avec les mêmes
  axes : les deux ne peuvent pas se contredire.

### Vérifié

Tests : `test_api_seance_auto.py` (8 cas : séance créée avec l'entraînement,
un jour = une séance, défis réussis puis validés, estimation de durée),
`harnais/harnais_progression.mjs` + `test_progression.py` (19 cas : chaque axe
seul, les mélanges, l'ordre, le poids du corps, les réglages absurdes),
`test_api_renommage_exercice.py` (+1 cas). **306 tests, tous OK.**
Les deux règles ont été vues ÉCHOUER pour la bonne raison : ignorer les axes
choisis casse 17 cas, charger avant de monter les reps en casse 5.

Dans l'app (backend local) : séance « Épaules » (mercredi, élévations
latérales) ajoutée au programme « Mon PPL » et vérifiée en base ; puces
affichées sous l'exercice ; cocher « Séries » fait passer la suggestion de
« 8 reps à 102,5 kg » à « 11 séries × 8 reps à 100 kg — ajoute une série », et
le choix est enregistré côté serveur (`["series", "reps", "poids"]`).

⚠️ INCIDENT DE MÉTHODE À RETENIR : le commit de la première moitié a emporté
`app.json` avec `apiUrl: null` — la valeur que je pose le temps de vérifier
contre le backend LOCAL. Le prochain déploiement du site web aurait appelé
localhost (le bug du 21/09). Rien n'a été cassé en production (le site tournait
encore sur la construction précédente), et c'est corrigé — mais la leçon est
simple : **vérifier `git diff app.json` AVANT de commiter, pas après.**

## Le mode hors-ligne est supprimé — 26/09/2026

Demande de Hafiz, en une phrase : « on va supprimer le mode hors-ligne ».

### Ce qu'il faisait, et pourquoi il devait partir

Depuis le tout début, si le serveur ne répondait pas au démarrage, l'app entrait
QUAND MÊME : elle chargeait `src/data/mockData.js` — un joueur inventé (Hafiz,
5 perfs), un classement inventé, deux duels inventés — et affichait ses écrans
habituels. L'intention était bonne (« rien ne casse si le backend n'est pas
démarré »), mais le résultat était le pire possible : **un profil de
démonstration ressemble EXACTEMENT à son propre compte vidé de ses données.**

C'est ce qui a fait croire DEUX FOIS à Hafiz que tout avait été effacé (voir les
sections du 16/09 et du 23/09/2026) : mêmes onglets, même arène, mais plus une
séance ni un programme. Les deux fois, le serveur allait bien et rien n'avait
disparu. Le mode hors-ligne ne protégeait donc de rien — il rendait une panne
réseau indiscernable d'une perte de données.

Et il coûtait cher en code : chaque écran portait une version dégradée derrière
un drapeau `estConnecte` — défi validé pour de faux, perf « vérifiée » par
personne, programme « gardé en local » qui n'allait nulle part.

### Ce qui le remplace : on s'arrête, et on le dit

- **Au démarrage**, si le serveur ne répond pas, l'app affiche
  « SERVEUR INJOIGNABLE », la raison, **l'adresse appelée** (la première chose à
  vérifier) et un bouton **« ↻ RÉESSAYER »** qui rejoue exactement le démarrage.
  C'est le même écran illustré que l'attente (`EcranChargement`), avec un
  troisième état — pas une nouvelle page à maintenir.
- **En cours d'utilisation**, une action qui n'atteint pas le serveur n'est plus
  « gardée en local » : l'écran le DIT et se **resynchronise** sur la vérité du
  serveur (`chargerTout()`), comme le faisaient déjà les suppressions depuis le
  04/09/2026. Une perf refusée affiche « ⚠️ Perf NON enregistrée (…) » au lieu
  de rester à l'écran comme si elle était sauvée.
- ⚠️ LE MESSAGE D'ABORD, LE DÉTAIL ENSUITE : un premier jet mettait la phrase
  française en REPLI de `err.message` (`err.message || "…"`). Or le navigateur
  dit toujours quelque chose — « Failed to fetch » — donc la phrase n'était
  JAMAIS affichée. Vu à l'écran, corrigé : la phrase passe devant, le détail
  technique va entre parenthèses.

### CE QUI RESTE LOCAL, et n'est PAS un mode hors-ligne

`src/stockageSeance.js` ne bouge pas : la **séance en cours** et la **file des
séances terminées pas encore envoyées** restent dans AsyncStorage. C'est un
filet contre la PERTE (coupure en pleine salle, base Neon endormie, app fermée
pendant l'envoi), pas une app parallèle — une séance sort de la file seulement
quand le serveur confirme. Un test dédié empêche de les supprimer « pour finir
le ménage ».
En revanche, `memoriserJoueurConnecte` / `lireJoueurMemorise` ont disparu : ils
n'existaient que pour ranger une séance faite sous l'identité de démonstration.
Le compte est désormais toujours connu, donc `moi.id` suffit (le paramètre
`idStockage` d'`EntrainementScreen` disparaît avec eux).

### ⚠️ CE QU'ON PERD, ASSUMÉ

**Une séance interrompue n'est plus reprenable si l'app est relancée sans
réseau** : on reste bloqué à l'écran « Serveur injoignable ». Tant que l'app
n'est pas fermée, la séance continue normalement (elle vit dans l'écran, et sa
mémoire locale la protège d'un changement d'onglet). Si le besoin se présente,
il faudra un chemin explicite « continuer ma séance sans serveur » — pas le
retour d'un mode complet qui fait semblant d'être l'app.

### Le détail des suppressions

- `src/data/mockData.js` : **supprimé** (joueur, classement et duels factices).
  Les défis récurrents n'en avaient plus besoin : leurs libellés viennent du
  serveur (`GET /joueurs/{id}/defis`).
- `estConnecte` : le prop n'existe plus NULLE PART (Profil, Perfs, Entraînement,
  Compétition, Clan, CarteNutrition). Chaque branche « pas connecté » a été
  retirée, jamais la branche connectée.
- App.js : plus d'état `enLigne`, plus de bannière « 📡 Mode hors-ligne », plus
  de `validerDefi`/`defisFaits` (simulation locale), plus de `validerPerf`
  (auto-validation), plus de `jouerDepartage` (le départage IA des faux duels).
  `ajouterPerf` RENVOIE maintenant l'erreur au lieu de la ravaler.
- `PerformancesScreen` : le bouton « 📹 Envoyer une vidéo » qui validait la perf
  sur place a disparu — c'était une simulation. Restent les deux vrais chemins
  (vidéo à faire voter, code partenaire).
- `EntrainementScreen` : 9 gardes `!estConnecte || …` et 8 `if (!estConnecte)
  return;` retirés ; 13 messages « gardé en local » réécrits. Les ids
  provisoires `local-…` RESTENT : ce sont des placeholders d'affichage le temps
  que le serveur réponde (et, si la création échoue, ce qui reste à l'écran
  jusqu'à la resynchro), pas un stockage hors-ligne.

### Vérifié

Tests : `backend/tests/test_plus_de_mode_hors_ligne.py` — 5 cas qui verrouillent
une ABSENCE (même méthode que « aucun moyen de lister les programmes des
autres », 01/09/2026) : mockData n'existe plus, personne ne l'importe,
`estConnecte` n'est nulle part, App.js n'a plus d'état « hors-ligne » et a bien
l'écran d'échec, et la file d'attente des séances est toujours là. **Les cinq
ont été vus ÉCHOUER** en réintroduisant chaque régression une par une (fichier
recréé, import ajouté, `estConnecte` remis, `setEnLigne` remis, export de la
file retiré). Suite complète : **311 tests, tous OK.**

DANS L'APP (navigateur, backend LOCAL, compte de test local) :
- serveur coupé au démarrage → « SERVEUR INJOIGNABLE », la raison en français,
  l'adresse appelée, et « ↻ RÉESSAYER » ;
- « Réessayer » serveur toujours coupé → **un espion sur `fetch` montre 2 appels
  à `/sante-base`** (l'essai rapide puis l'essai patient) : le bouton AGIT, il ne
  repeint pas l'écran (leçon de méthode du 14/09) ;
- serveur rallumé puis « Réessayer » → l'app entre, `/auth/moi` →
  `/joueurs/36/seances` → `/défis` → `/joueurs`, et les six onglets s'affichent
  sur le VRAI compte (Profil, Perfs, Paliers, Compétition, Entraînement, Clan),
  sans une erreur console ;
- perf enregistrée serveur coupé → « ⚠️ Perf NON enregistrée (Squat · 10 × 123
  kg) : le serveur n'a pas répondu… » ; au retour du serveur, la liste réaffiche
  les 120 kg qu'il connaît, pas les 123 jamais enregistrés ;
- jour de semaine coché serveur coupé → la puce bouge, puis le bandeau du haut
  dit « n'ont pas pu être chargés » avec le détail « Changement NON enregistré
  côté serveur (Failed to fetch) » ; serveur rallumé, **l'essai automatique
  remet tout seul « Lun Mar Jeu »** — la puce fantôme disparaît.

⚠️ PIÈGE DE VÉRIFICATION rencontré : pour tester contre le backend local sans
toucher `app.json` (l'incident du 24/09), j'ai voulu passer `API_URL` par
`.claude/launch.json` — `cmd /c set "X=…" && …` s'est fait manger par le
lanceur (il a affiché tout l'environnement au lieu de définir la variable).
Repli sur la méthode documentée : `apiUrl` à `null` le temps du test, restauré
ensuite, `git diff app.json` vérifié AVANT le commit (vide).

## Passe de design sur l'onglet Entraînement — 01/10/2026

Première sortie de l'agent `designer-ux` (`.claude/agents/designer-ux.md`, créé
le même jour) : un spécialiste UI/UX qui REGARDE l'app dans les trois formats
(mobile 375 / tablette / grand écran) et corrige ce qui peut l'être.
Périmètre : l'onglet Entraînement, sa carte Nutrition, et l'écran de séance.

### ⚠️ LE BUG TROUVÉ EN CHEMIN : `{moi.admin && …}` affichait « 0 »

Un « 0 » nu s'affichait sur la carte de chaque programme, entre « Voir le
détail » et la croix rouge. Cause : **le drapeau `admin` arrive du serveur en
ENTIER (0 ou 1), pas en booléen** — vérifié dans la réponse de `/auth/moi`.
`{moi.admin && (…)}` vaut donc `0`, et React affiche ce nombre.

POURQUOI PERSONNE NE L'AVAIT VU : les deux comptes de Hafiz sont `admin = 1`,
donc la condition était toujours vraie chez lui. Il fallait un compte ORDINAIRE
pour le déclencher — c'est le compte de test `SondeTest` qui l'a révélé.

⚠️ ET CE N'EST PAS QU'UN DÉFAUT D'AFFICHAGE SUR TÉLÉPHONE : React Native crée
un nœud de texte pour un enfant numérique, et un texte nu hors d'un `<Text>`
lève « Text strings must be rendered within a `<Text>` component »
(`ReactNativeRenderer-prod.js`, branche HostText). Sur l'APK, un compte NON
admin aurait donc vu l'écran d'erreur (`LimiteErreur`) à la place de l'onglet —
non vérifié sur téléphone faute de build, mais le code du moteur est explicite.

Corrigé aux TROIS endroits, en `? … : null` comme le faisait déjà
`ProfilScreen` : `EntrainementScreen` (carte de cycle, « Mes programmes
partagés ») et `PerformancesScreen` (bouton « Valider (admin) »).
RÈGLE À RETENIR : **jamais `&&` avec une valeur qui vient de la base** — SQLite
et Postgres renvoient des 0/1, pas des booléens.

### Cibles tactiles : de 26 px à 38-47 px

Mesuré à l'écran (`getBoundingClientRect` sur tout ce qui est touchable) :
presque toutes les actions de l'onglet faisaient **26 à 38 px de haut**, pour un
minimum confortable de 44 (44 pt iOS / 48 dp Android). On s'entraîne debout,
une main occupée : c'est l'écran de l'app où viser est le plus difficile.

- « + Série » — LE bouton le plus pressé de l'app — : 36 → 46 px.
- Les croix de suppression : 32 → 40 px, **plus un `hitSlop`** sur les deux qui
  détruisent un programme entier (`ZONE_TACTILE`, défini une fois en tête de
  fichier) : la zone touchée déborde du dessin sans grossir le visuel.
  L'écart avec son voisin « Voir le détail » passe de 6 à 10 px — un geste
  destructeur ne doit pas se prendre par erreur.
- « ✏️ Modifier » / « ▼ Voir le détail » : 26 → 38 px ; flèches ◀ ▶ du
  calendrier : 32 → 42 ; « Rattraper maintenant » : 32 → 40 ; « Ajouter une
  séance », « Sortir de ce programme » : 35-36 → 42-43.
- Les cases du calendrier étaient DÉJÀ bonnes (47 × 47) : rien touché.

### L'écran de séance : la saisie passe devant le réglage

- **Les deux champs portent un libellé** (« RÉPÉTITIONS », « CHARGE (KG) »).
  Avant, « Reps » et « Kg » n'étaient que des PLACEHOLDERS : ils disparaissent
  dès qu'on tape, donc à la troisième série on ne sait plus lequel est lequel.
  Mêmes petites capitales espacées que l'onglet Perfs (maquette du 09/09/2026).
  Les chiffres sont plus gros et centrés (16 px, gras) : c'est la valeur qu'on
  relit en vitesse entre deux séries.
- **Les puces « Faire progresser » ne crient plus.** Un réglage qu'on touche une
  fois était en OR PLEIN, donc plus voyant que les champs remplis à chaque
  série. L'or plein reste le signal des ACTIONS ; un réglage actif se marque
  maintenant d'un voile or à 14 % + un contour or.
- **La date était en format machine** : « 2026-10-01 » en sous-titre, alors que
  la ligne juste en dessous — et tout le reste de l'app — écrit « jeudi
  1 octobre ». Même ligne, deux langues. Corrigé avec `libelleDate`.
- « 🚪 Sortir du programme (sans enregistrer) » s'affichait aussi en séance
  LIBRE, où il n'y a aucun programme : devient « Quitter la séance » dans ce cas.

### Nutrition : un bouton dit ce qu'il fait

« 🖼 » et « ✍️ » étaient deux emojis NUS, posés à côté d'un bouton qui, lui,
portait son texte : on ne pouvait que deviner. Ils passent sur leur propre
ligne avec leur libellé (« 🖼 Depuis mes photos », « ✍️ À la main »), et
l'action principale (« 📷 Photographier mon repas ») garde toute la largeur.
Le lien « 🎯 Modifier mon objectif du jour » n'avait qu'une `marginTop` : une
marge n'agrandit PAS la zone touchée, un `paddingVertical` si (26 → 42 px).

### ⏳ SIGNALÉ, PAS CORRIGÉ — la largeur de lecture sur grand écran

Mesuré en 1024 px : les paragraphes de l'onglet font **943 px de large**, soit
environ 140 caractères par ligne, là où 60-75 est confortable. Le correctif
tient en une ligne (une largeur maximale centrée sur le contenu), MAIS il
engage les SIX onglets : n'en caper qu'un seul ferait sauter la largeur en
glissant d'un onglet à l'autre, ce qui serait pire que le défaut. À décider
par Hafiz, puis à appliquer partout d'un coup.
(Le calendrier, lui, est déjà borné à 380 px depuis le 12/08/2026.)

### Vérifié

Trois formats × contenu réel (compte de test `SondeTest` : 3 programmes,
6 séances, 2 jours à rattraper) + **contenu hostile** inséré exprès dans la base
de dev : un nom de programme de 48 caractères et un nom d'exercice de 56. Le nom
long se replie sur deux lignes sans rien écraser — le correctif du 03/09/2026
(« le nom sur sa propre ligne ») tient. Aucun débordement horizontal réel aux
trois formats ; zéro erreur console. Suite backend : **311 tests, tous OK.**

⚠️ PIÈGE DE VÉRIFICATION, À CONNAÎTRE POUR LA PROCHAINE FOIS : dans le volet
navigateur, **la capture d'écran est RECADRÉE** (elle ne montrait que ~300 px
des 375 émulés). Deux « débordements » évidents à l'image — le sous-titre de
l'onglet, le bouton « Sortir… » — n'existaient PAS : `getBoundingClientRect` et
`document.body.scrollWidth` le prouvent. On juge l'esthétique à l'image, mais
JAMAIS la géométrie : celle-là se mesure. (`computer zoom` sur une région n'est
pas supporté par le volet, il renvoie la capture entière.)

## Tableau de progression semaine par semaine — 04/10/2026

Demande de Hafiz, image à l'appui (`icones/IMG_1703.PNG`, déposée dans le
dossier versionné comme les maquettes d'arènes) : « je veux qu'on puisse
visualiser les programmes de cette façon ». L'image est une grille de
périodisation — une ligne par exercice groupée par JOUR, une colonne par
SEMAINE (1 à 4 puis Deload), et dans chaque semaine séries / charge / cible.

### Ce qui a été tranché avec lui AVANT d'écrire une ligne

L'image contenait beaucoup de choses que l'app n'a pas. Deux questions posées,
deux réponses :
- **« L'app propose, je corrige »** — le tableau est PRÉ-REMPLI par le calcul,
  et chaque case reste modifiable à la main ; la valeur écrite prime.
- **Colonnes retenues** : Séries · Reps · Charge, **fourchettes de reps**
  (« 5 - 10 »), **semaine de décharge**. Le **RIR** de l'image est ÉCARTÉ —
  il n'existe nulle part dans l'app et demanderait de le saisir à chaque série
  pour servir à quelque chose.

### ⚠️ LA RÈGLE N'EST PAS RÉÉCRITE — c'est tout le sujet

`src/logic/projectionProgramme.js` ne contient AUCUNE règle de progression. Il
**rejoue `suggererProchaineSerie`** (surchargeProgressive.js) semaine après
semaine, en lui réinjectant la semaine projetée COMME SI elle avait été faite :

```
semaine 1 = suggestion(historique réel)
semaine 2 = suggestion(historique réel + semaine 1 projetée)
…
```

C'est le seul moyen d'être certain que le tableau et le « 🎯 Attendu » de
l'écran de séance ne se contrediront jamais. Ce projet a déjà payé une SECONDE
DÉFINITION divergente de la même idée (`cycleEnService`, bug du 28/08/2026) —
on ne recommence pas. Le premier cas du harnais verrouille cette égalité noir
sur blanc, et elle a été revérifiée DANS L'APP (voir « Vérifié » plus bas).

### Les règles ajoutées (et pourquoi)

- **Une fourchette de reps se grimpe par le HAUT** : avec « 5 - 10 », on monte
  les reps à charge égale jusqu'à 10, et on ne charge qu'ensuite. C'est la
  double progression classique, et c'est ce qui donne au tableau sa forme
  lisible : des semaines de reps, puis un saut de charge.
  `cibleDeReps(5, 10)` → 10 ; `cibleDeReps(8, null)` → 8 (comportement actuel
  inchangé pour un objectif simple).
- **La décharge par défaut** : moitié moins de séries, et la charge de la
  SEMAINE 1. Un protocole courant (on garde le mouvement, on enlève le volume),
  explicable en une phrase — ce qui suffit, puisque chaque case est corrigeable.
  Dans l'image, les décharges ne suivent aucune règle unique (une ligne revient
  à la charge de départ, une autre descend de moitié) : c'est un choix de coach,
  pas un calcul.
- **On n'invente jamais une charge de départ** : un exercice jamais loggé n'a
  AUCUNE ligne, et la case dit « jamais fait — rien à projeter ». Même règle que
  les « 🎯 Attendu » depuis le 01/09/2026.
- **Bornes** : 1 à 12 semaines. Au-delà, une projection qui suppose chaque
  semaine réussie exactement comme prévu ne veut plus rien dire. Une valeur
  absurde (0, null) retombe sur le défaut de 4 semaines.

### L'écran (`src/components/TableauProgression.js`)

Une VUE À PART ENTIÈRE (`vue === 'tableau'`), ouverte par un bouton
« 📊 Tableau » sur la carte d'un programme complet ou d'une séance isolée —
une grille n'aurait jamais tenu dans une carte.

⚠️ **LA COLONNE DES EXERCICES EST FIGÉE** à gauche pendant que les semaines
défilent horizontalement : sans ça, à la troisième semaine on ne sait plus de
quel exercice parle la ligne qu'on lit. Conséquence directe : ce sont DEUX
listes séparées, donc elles ne s'alignent que si chaque ligne fait exactement
la même hauteur des deux côtés — d'où les constantes `HAUTEUR_LIGNE`,
`HAUTEUR_JOUR`, `HAUTEUR_ENTETE`. Ne pas les remplacer par des hauteurs
automatiques : les deux colonnes se décaleraient.

Le bandeau de jour reprend la barre rouge de l'image en couleur de marque (or
voilé), la CHARGE est mise en avant (or, chasse fixe) parce que c'est le chiffre
qu'on vient chercher avant de s'approcher de la barre, et la colonne de décharge
a son propre fond. Une case corrigée à la main aura un fond bleuté — le style
existe déjà, la saisie arrive à l'étape suivante.

### Étape 2, faite le 05/10/2026 : « je corrige » devient vrai

Les trois manques de l'étape 1 sont comblés. Tout ce qui suit est ADDITIF :
un programme écrit avant ce jour se comporte exactement comme avant.

**1. Les cases se corrigent** — table `cibles_semaine` (joueur, programme,
exercice, semaine → séries / reps / charge), `GET/PUT/DELETE
/joueurs/{id}/cibles-semaine`. Toucher une case ouvre un éditeur PRÉ-REMPLI
avec la valeur calculée (on ne redemande pas de retaper ce qui est juste), et
« ↺ Rendre au calcul » efface la correction au lieu de la mettre à zéro.
- `semaine` est du **TEXTE** : la colonne de décharge porte la clé `'decharge'`
  à côté de `'1'`, `'2'`… — un entier n'aurait pas pu la nommer.
- Les trois valeurs sont FACULTATIVES : corriger la seule charge laisse les
  séries et les reps au calcul. Les trois vides = la case retourne au calcul.
- ⚠️ `renommer_exercice_partout` traite cette **CINQUIÈME** table : sans ça, un
  exercice renommé perdrait silencieusement toutes ses corrections (le bug du
  04/09/2026, une table plus loin). Vu échouer en retirant la ligne.
- UNE CORRECTION NE SE PROPAGE PAS aux semaines suivantes : corriger la
  semaine 2 ne recalcule pas les semaines 3 et 4, qui continuent de découler du
  CALCUL. C'est ce que dit l'écran (« ta valeur remplace cette case »), et
  c'est prévisible — mais c'est un choix, pas une évidence : à revoir si Hafiz
  attend que le reste du bloc suive sa correction.

**2. La fourchette de reps se saisit** — colonne `reps_cibles_max` sur
`programme_exercices` (NULL = objectif simple), un second champ de reps dans
l'éditeur de séance (« 8 → 12 »), facultatif. Une fourchette à l'envers (10 → 5)
ou égale au bas est rangée en objectif simple plutôt que refusée : ce n'est pas
une erreur qui mérite de bloquer une saisie.

**3. Les réglages du bloc sont enregistrés** — `duree_semaines` + `avec_deload`
sur `cycles` (programme complet) et sur `programmes` (séance isolée), via
`PUT /cycles/{id}/bloc` et `PUT /programmes/{id}/bloc`. Ouvrir le tableau
repart des réglages DE CE programme, pas du dernier consulté.

### ⚠️ UNE DIVERGENCE TROUVÉE PAR LA SUITE DE TESTS, ET SA VRAIE CAUSE

Ajouter la clé `cibles` au résultat du renommage a fait rougir un test
existant — et c'était justifié : **la forme de cette réponse était écrite à
DEUX endroits**. `main.py` renvoyait un dictionnaire de zéros écrit à la main
quand le nouveau nom est identique à l'ancien, pendant que
`basededonnees.py` en produisait un autre. Les deux ont divergé d'une clé.

Corrigé à la racine, pas en recopiant la clé : `db.RENOMMAGE_VIDE` est
désormais la SEULE définition de cette forme, et `main.py` la renvoie telle
quelle. C'est exactement le motif que ce projet paie en boucle (voir
`cycleEnService` le 28/08, `estVerifiee` le 04/09) — une seconde écriture de la
même idée finit toujours par mentir.

### Vérifié (étape 2)

Tests : `backend/tests/test_api_tableau.py` — **14 cas** (fourchette
enregistrée et relue, un programme sans fourchette inchangé, fourchette
absurde refusée en 422, case corrigée relue telle quelle, décharge traitée
comme une case ordinaire, case rendue au calcul, case vide qui efface, double
correction qui remplace, renommage qui emporte les cases, propriété en lecture
ET en écriture, bloc d'un programme, bloc d'un cycle). **Mutation vue
échouer** : retirer le renommage des cases casse exactement
`test_renommer_un_exercice_emporte_ses_cases`, et rien d'autre.
Suite complète : **326 tests, tous OK.**

DANS L'APP (navigateur, backend LOCAL, compte `SondeTest`, format mobile 375) :
- toucher la case « semaine 2 » du développé couché ouvre l'éditeur
  **pré-rempli** (2 / 8 / 107.5) ; charge passée à 140 → la case affiche 140,
  **les autres semaines restent calculées** (110, 112.5) ;
- la correction est bien **en base** (`cibles_semaine`), elle revient telle
  quelle après un **rechargement complet** de la page ;
- « ↺ Rendre au calcul » rend la case à 107.5 ;
- bloc passé à 6 semaines + décharge → `programmes.duree_semaines = 6`,
  `avec_deload = 1` en base, et la grille affiche 6 semaines puis la décharge
  (1 × 8 à 105 : moitié des séries, charge de la semaine 1) ;
- fourchette « 8 → 12 » saisie dans l'éditeur → enregistrée
  (`reps_cibles_max = 12`), le tableau affiche « 8 - 12 reps » et **monte les
  reps avant de charger** : 9, 10, 11, 12 à 102,5 kg, PUIS 12 à 105, 12 à
  107,5. C'est la forme exacte de l'image de référence.

⚠️ PIÈGE DE VÉRIFICATION rencontré (encore le volet masqué) : `computer
left_click` sur un onglet de la barre ne déclenchait rien, et la page du pager
restait à `scrollLeft = 0` — le défilement ANIMÉ ne tourne pas dans le volet
(même famille que le piège du 14/09). Le clic par le DOM (`element.click()`)
fonctionne, et on place la page en affectant `scrollLeft` directement.

### Vérifié

Tests : `backend/tests/test_projection.py` + `harnais/harnais_projection.mjs` —
16 cas. **Cinq mutations, cinq échecs au bon endroit** : viser le bas de la
fourchette casse les deux cas de fourchette ; ne pas réinjecter la semaine
projetée casse 8 cas (toutes les semaines deviendraient identiques) ; la case
manuelle qui ne prime plus casse son cas et lui seul ; la décharge retirée
casse le sien ; inventer une projection pour un exercice jamais fait casse les
deux cas qui l'interdisent. Suite complète : **312 tests, tous OK.**

⚠️ INCIDENT DE MÉTHODE, à retenir : la première passe de mutations a LAISSÉ UNE
MUTATION SUR LE DISQUE (les écritures Python n'étaient pas refermées, la
restauration n'a jamais atteint le fichier). Le test est repassé au vert avec
du code faux, et je ne l'ai vu que parce que deux mutations cassaient des cas
qu'elles n'auraient PAS dû toucher. Depuis : `with` à chaque écriture, et un
contrôle `fichier == propre` après chaque restauration. Un test vert ne prouve
rien si on ne sait pas quel code tournait.

DANS L'APP (navigateur, backend LOCAL, compte `SondeTest`, format mobile 375) :
- le tableau de « Push » s'ouvre, colonne EXERCICE figée, semaines qui
  défilent ; semaine 1 → 2 × 8 à **105 kg**, semaine 4 → **112,5 kg** ;
- **la promesse centrale vérifiée à l'écran** : dans « Mes programmes », le
  même exercice affiche « 🎯 Attendu : 8 reps à 105 kg », et face pull
  « 15 reps à 35 kg » — exactement les semaines 1 du tableau ;
- un exercice jamais fait (« elevations laterales ») affiche bien
  « jamais fait — rien à projeter » au lieu d'un chiffre inventé ;
- la décharge cochée ajoute sa colonne : 1 série × 8 reps à 105 kg (moitié des
  séries, charge de la semaine 1) ;
- un programme dont AUCUN exercice n'a d'historique (« Mon PPL ») affiche
  l'explication au lieu d'une grille vide ;
- aucune erreur console, aucun débordement horizontal en 768 px.

## Le BLOC : le tableau devient un plan daté — 06/10/2026

Demande de Hafiz : « il faut qu'on puisse maintenant créer des cycles… un cycle
sur un mois, avec des exercices comme un programme. Et vu qu'on peut déjà créer
des programmes, à partir du programme on peut faire le cycle qui sera visualisé
en tableau. »

⚠️ VOCABULAIRE — ON DIT **BLOC**, PAS « CYCLE ». Dans ce projet, `cycles` est
déjà le nom interne d'un programme complet qui groupe plusieurs séances
(« Mon PPL » et ses jours). Garder le mot « cycle » pour les deux aurait recréé
le piège « arène / ligue » du 20/08/2026 : un même mot pour deux choses, et des
écrans qui semblent se contredire. Un BLOC = un programme + une DATE DE DÉBUT +
N semaines (+ une décharge).

### Ce qui a été tranché avec lui AVANT d'écrire une ligne

- **« Le plan, mais qui se rattrape »** : le bloc est daté et suivi semaine par
  semaine, MAIS si on s'en écarte (semaine sautée, charge différente de ce qui
  était prévu), l'app le DIT et propose de recalculer la suite. Elle ne
  recalcule jamais dans le dos.
- **La fin de bloc : « on verra plus tard »** — rien n'est fait quand les
  N semaines sont passées, sinon que le bloc n'est plus « en cours ». Pas de
  bilan, pas de reconduction automatique.

### ⚠️ LA CONSÉQUENCE QUI COMMANDE TOUT : démarrer un bloc FIGE le plan

Jusqu'ici le tableau était une PROJECTION : il se recalculait depuis
l'historique à chaque ouverture. Pour qu'une séance puisse annoncer
« semaine 2 sur 4 — 8 reps à 105 kg », cette ligne doit EXISTER quelque part et
ne plus bouger — sinon elle se réajuste en silence et il n'y a plus de plan du
tout. Démarrer un bloc écrit donc TOUTES les cases dans `cibles_semaine`, et le
tableau cesse d'inventer : il LIT.

- **Une case enregistrée n'est donc plus forcément une correction.** D'où la
  colonne **`origine`** sur `cibles_semaine` : `'plan'` (écrite par le démarrage
  ou un recalcul) ou `'manuel'` (corrigée à la main). Sans elle, toutes les
  cases porteraient la marque bleue « tu l'as écrite » et cette marque ne
  voudrait plus rien dire. `DEFAULT 'manuel'` : les cases écrites AVANT ce jour
  étaient toutes des corrections, et elles doivent rester protégées.
- **UN SEUL APPEL pour tout le plan** (`PUT /joueurs/{id}/cibles-semaine/lot`,
  `db.definir_cibles_lot`). Figer 6 semaines × 10 exercices fait 60 cases :
  60 requêtes vers Neon dépasseraient le délai de l'app — le motif exact qui a
  fait disparaître l'onglet Entraînement le 23/09/2026. Un test COMPTE LES
  EMPRUNTS de connexion : 4 cases et 40 cases doivent coûter pareil.
- **La règle qui protège le travail de Hafiz vit CÔTÉ SERVEUR**
  (`respecter_les_corrections` dans `definir_cibles_lot`) : une case `'manuel'`
  n'est JAMAIS écrasée par un plan recalculé. Mise dans l'écran, elle aurait été
  trop facile à oublier dans un appelant.
- **`date_debut` ajoutée aux `cycles`** (les `programmes` l'avaient déjà) : c'est
  le programme complet qu'on démarre comme un bloc.
- **TROIS états pour la date**, et il faut les trois : `date_debut` à None = ne
  touche pas à la date (régler la durée ne doit pas déplacer un bloc déjà
  commencé) ; une date = démarrer ; `arreter: true` = effacer la date. Sans le
  troisième, un bloc démarré par erreur aurait été impossible à arrêter.
  Arrêter n'efface PAS les cases : le plan reste écrit, relisible, redémarrable.

### Les deux échelles qu'il ne faut pas confondre

Un programme complet porte la DATE et la DURÉE, mais ce sont ses SÉANCES
(« Push », « Pull ») qui portent les numéros sous lesquels vivent les cases du
plan. D'où `ecartsDuBlocComplet(bloc, idsSeances, …)` et
`ciblePrevueDansBloc(bloc, programmeId, …)` ; `ecartsDuBloc` et `ciblePrevue`
n'en sont que le cas particulier « une seule séance ». UNE SEULE définition de
chaque règle — deux écritures de « qu'est-ce qu'un écart » finiraient par se
contredire.

### Ce que « s'écarter » veut dire (il fallait le décider)

Deux sortes d'écart, et seulement deux, sinon l'app alerterait sur tout et
plus personne ne la croirait :
1. une **semaine PASSÉE** du bloc sans aucune séance de ce programme ;
2. une **charge différente** de celle prévue sur un exercice — plus lourde
   comme plus légère : les deux rendent la suite du plan fausse.
La semaine EN COURS n'est jamais signalée comme sautée (elle n'est pas finie),
et on ne compte qu'UN écart par exercice et par semaine.

### ⚠️ LE DÉFAUT TROUVÉ À L'ÉCRAN, et pas dans les tests

Première version de `semainesARecalculer` : « la semaine en cours et toutes
celles d'après ». Vérifié dans l'app, le scénario réel l'a cassée tout de suite :
séance faite en semaine 1 à **120 kg** au lieu des 105 prévus → « recalculer »
réécrivait la semaine 1 à **122,5**, et l'app signalait aussitôt un NOUVEL
écart (« 120 kg, le plan disait 122,5 ») **qu'on ne pouvait plus jamais
résoudre**. Le recalcul fabriquait exactement le problème qu'il devait régler.

Pire : mon propre commentaire au-dessus de la fonction affirmait « on ne
réécrit jamais le passé » — le code ne le tenait pas, parce que la semaine en
cours peut DÉJÀ être entraînée. La règle compare donc maintenant aux séances
réellement enregistrées : **une semaine déjà entraînée n'est jamais réécrite**,
même la semaine en cours, même la décharge. Une semaine faite est de
l'HISTOIRE ; sa ligne de plan est la trace de ce qui avait été demandé, pas une
prévision à rafraîchir.
LEÇON : les 43 cas du harnais étaient tous verts AVANT ce correctif. Aucun ne
jouait « la semaine en cours est déjà faite » — c'est le parcours à l'écran qui
l'a montré. Quatre cas ont été ajoutés, et la mutation qui remet l'ancienne
règle les fait bien rougir.

### Côté écran

- Le tableau porte un **panneau à trois états, jamais deux à la fois** :
  pas démarré (on propose « Aujourd'hui » / « Lundi prochain » puis
  « Démarrer le mardi 6 octobre ») · en cours (« 📍 SEMAINE 1 SUR 4 », dates de
  début et de fin en français) · en cours ET écarté (les écarts en clair, puis
  « ↻ Recalculer la suite du bloc »).
- **C'est le COMPOSANT qui fabrique les cases à figer** (`casesDuTableau`), pas
  l'écran : figer doit enregistrer EXACTEMENT ce que Hafiz a sous les yeux. Si
  l'écran refaisait le calcul de son côté, les deux pourraient divergir.
- ⚠️ **Recalculer ignore volontairement le plan en place** (`cibles: {}`) et
  repart de l'historique RÉEL. Sans ça on rejouerait le plan figé sur lui-même
  et le « recalcul » ne changerait jamais rien.
- La durée et la décharge sont **verrouillées** pendant qu'un bloc tourne (on
  l'arrête pour les changer) : les modifier en cours de route décalerait des
  semaines déjà entraînées.
- La colonne de la semaine en cours est marquée **📍** dans la grille, et la
  note de bas de tableau change de discours : « PROJECTION » avant le
  démarrage, « ton PLAN » après.
- **L'écran de séance LIT le plan** : bandeau « 📋 Semaine 1 sur 4 de ton bloc —
  les charges ci-dessous viennent de ton plan », puis sous chaque exercice
  « 📋 Semaine 1 : 2 séries × 8 reps à 105 kg — ton plan » (ou « — ta valeur »
  pour une case corrigée à la main). Le « 🎯 Aujourd'hui » calculé reste le
  comportement quand AUCUN bloc ne tourne, ou pour un exercice sans case.
- `blocDeLaSeance` regarde **le cycle D'ABORD**, le programme ensuite : sinon
  un « Push » gardant une vieille date de son temps de séance isolée
  contredirait le bloc en cours.

### Dates : tout le calcul est en UTC, volontairement

Une date ISO est un JOUR, pas un instant. `semaineDuBloc` et `finDuBloc`
travaillent en `Date.UTC`, pour éviter deux pièges déjà payés ici : le décalage
UTC/local du 03/09/2026, et le changement d'heure — un intervalle de 21 jours
mesure 503 ou 505 heures selon la saison et peut basculer d'une semaine.
⚠️ `test_bloc.py` RELANCE LE HARNAIS SOUS TROIS FUSEAUX
(Africa/Ouagadougou, Europe/Paris, Pacific/Auckland) et vérifie en plus que les
trois donnent le MÊME résultat. Raison : la machine de dev est en UTC+0 sans
changement d'heure, donc **le bug y est totalement invisible**. Vérifié en
mutant le calcul en heure locale — Ouagadougou reste tout vert, Paris casse le
cas du changement d'heure, Auckland casse les deux cas de fin de bloc. Un seul
fuseau de test n'aurait rien prouvé.

### Vérifié

Tests : `backend/tests/test_bloc.py` + `harnais/harnais_bloc.mjs` (**47 cas**
× 3 fuseaux) et `backend/tests/test_api_bloc.py` (**15 cas** : date de début
posée et relue, régler la durée ne déplace pas un bloc commencé, arrêter efface
la date sans perdre la durée, date invalide refusée, plan écrit en un appel,
**coût indépendant du nombre de cases**, correction manuelle qui survit à un
recalcul, case du plan bien remplacée, case d'avant la colonne `origine`
protégée, propriété en lecture et en écriture, renommage qui emporte les cases).
**Douze mutations vues échouer**, chacune sur son cas : le lot qui écrase les
corrections, l'origine mal posée, le `DEFAULT` changé, une connexion par case,
la date effacée par un réglage de durée, la propriété non vérifiée, le format de
date non contrôlé, et les quatre de la règle de recalcul.
Suite complète : **343 tests, tous OK.**

DANS L'APP (navigateur, backend LOCAL, compte `SondeTest`, format 420 px) —
parcours complet joué :
- tableau de « Push » → « ▶️ DÉMARRER CE BLOC », « Aujourd'hui » →
  « Démarrer le mardi 6 octobre » ; **deux appels seulement** (le plan en lot,
  puis les réglages), et en base **8 cases en `origine='plan'`** avec
  `date_debut = 2026-10-06` ;
- le panneau passe à « 📍 SEMAINE 1 SUR 4 — démarré le mardi 6 octobre,
  jusqu'au lundi 2 novembre » et la colonne 1 porte son 📍 ;
- séance démarrée depuis le calendrier → bandeau « 📋 Semaine 1 sur 4 » et
  « 📋 Semaine 1 : 2 séries × 8 reps à 105 kg — ton plan » (les « 🎯 Aujourd'hui »
  ont bien cédé la place) ; un exercice jamais fait n'affiche RIEN ;
- série saisie à **120 kg** (le plan disait 105), séance terminée → le tableau
  affiche « ⚠️ developpe couche : 120 kg en semaine 1, le plan disait 105 kg »
  et propose « ↻ Recalculer la suite du bloc » ;
- semaine 3 corrigée à la main à **150 kg**, puis recalcul → **la correction
  survit** (150 intacte), les semaines 2 et 4 repartent des 120 kg réels
  (125 / 130), et **la semaine 1, déjà faite, reste à 105** — le défaut décrit
  plus haut a été rejoué AVANT et APRÈS correctif pour le prouver ;
- un programme sans aucun historique (« Mon PPL ») refuse de figer du vide et
  garde son explication.
Aucune erreur console applicative.

⚠️ PIÈGES DE VÉRIFICATION rencontrés (volet navigateur), à connaître :
- **le volet replié donne `window.innerWidth === 0`** : toute la mise en page
  est dégénérée, aucun clic ni défilement ne fonctionne. Il faut imposer un
  format (`resize_window`) **puis RECHARGER** — React Native Web mesure sa
  largeur au montage et ne la recalcule pas tout seul ;
- **ce `TouchableOpacity` ne rend AUCUN `role="button"`** dans cette version de
  react-native-web : `closest('[role=button]')` ne trouve rien. Le touchable se
  reconnaît à son `tabIndex === 0`, et un simple `.click()` ne suffit pas — il
  faut la séquence `pointerdown / mousedown / pointerup / mouseup / click` ;
- **changer d'onglet demande un évènement de défilement explicite** :
  affecter `scrollLeft` ne réveille pas `surDefilementPages`, donc l'écran visé
  n'est jamais monté (`ongletsVisites`). Un
  `dispatchEvent(new Event('scroll'))` le déclenche.

## APK du 06/10/2026 : trois semaines de travail arrivent sur le téléphone

Demande de Hafiz, en deux mots : « crée un build ». Le quota mensuel gratuit
d'EAS s'étant remis à zéro le 1er octobre, le build est passé sans rien payer.

- `npx eas-cli build --platform android --profile preview --non-interactive --no-wait`
  → APK `preview`, construit en **5 min 49 s**.
  Build `54b2a7f6-4856-49b2-b4b6-4c4e56c465da`, app 0.1.0, runtime 54.0.0.
- Il réutilise la clé de signature existante (`Build Credentials JxY-3dtjYa`),
  donc il **s'installe par-dessus l'APK du 15/09** : rien n'est effacé, et les
  séances encore dans la file d'attente locale repartent normalement.
- ⚠️ `npx eas-cli` N'EST PAS INSTALLÉ dans le projet et `npx` refuse de le
  télécharger sans accord : il faut `npx --yes eas-cli@latest …`. Sans le
  `--yes`, la commande échoue sur « npx canceled due to missing packages ».
  Le compte Expo était déjà connecté (`jaggerjack49`), aucun mot de passe à
  saisir.
- Pour SURVEILLER le build : `eas build:view <id> --json` (il n'accepte
  toujours pas `--non-interactive`, piège du 25/08/2026), dans une boucle de
  tâche de fond plutôt qu'en attente bloquante.

### ⚠️ POURQUOI IL A FALLU POUSSER AVANT DE CONSTRUIRE

L'APK embarque le BLOC du 06/10, qui appelle des endpoints neufs
(`/joueurs/{id}/cibles-semaine/lot`, `arreter`, `date_debut` sur un cycle).
Construire sans déployer le serveur d'abord aurait livré une fonctionnalité qui
échoue sur le téléphone — exactement le genre de panne silencieuse qui a déjà
fait croire deux fois à une perte de données (16/09 et 23/09). D'où l'ordre :
`git push` (Render redéploie le backend ET le site web), puis le build.

RÈGLE À RETENIR : **un build n'a de sens qu'après le déploiement du serveur**
dès que la nouveauté touche à l'API. Le push lance un déploiement de quelques
minutes, le build en prend 10 à 20 : les lancer dans cet ordre les fait
travailler en parallèle.

Déploiement VÉRIFIÉ avant d'annoncer quoi que ce soit, sur le vrai serveur :
- `/sante-base` → `{"statut":"ok"}` en 3,0 s ;
- `PUT /joueurs/1/cibles-semaine/lot` → **401** (donc la route EXISTE et elle
  est protégée ; un 404 aurait dit « pas déployée ») ;
- `/openapi.json` : les quatre routes du bloc présentes, `BlocProgramme`
  expose bien `arreter` et `date_debut`, le schéma `PlanDuBloc` existe ;
- `/joueurs` renvoie 8 comptes dont `Jaggerjack` — donc les migrations
  Postgres (`origine` sur `cibles_semaine`, `date_debut` sur `cycles`) sont
  passées sans faire échouer le démarrage, comme l'avait fait l'`AUTOINCREMENT`
  du 25/08/2026.

### Ce que cet APK débloque enfin

Deux MODULES NATIFS ajoutés depuis le 15/09 ne pouvaient pas marcher sans
nouveau build — c'est ce qui rendait ce build nécessaire, pas seulement utile :
- `react-native-webview` (15/09) → le compteur de pompes devient essayable,
  avec ses seuils auto-étalonnés du 21/09. ⚠️ TOUJOURS PAS VÉRIFIÉ sur une
  vraie personne : c'est à Hafiz de trancher, le volet de dev n'a pas de caméra.
- `expo-image-manipulator` (18/09) → la photo de repas de la nutrition.
  ⚠️ L'analyse répondra « pas encore configurée sur le serveur » (503) tant que
  `ANTHROPIC_API_KEY` n'est pas posée dans les variables Render.
Plus, non natif mais jamais arrivé sur le téléphone : le bloc, le tableau de
progression, la date de séance corrigée (21/09), le retour Android (16/09), les
bandeaux honnêtes de l'Entraînement (16/09 et 23/09), la passe de design du
01/10. Et les **notifications locales** (rappels d'entraînement et de suivi)
n'ont toujours jamais été vérifiées en réel : c'est la première occasion.

## Historique : le TYPE de la séance, et une date lisible — 06/10/2026

Demande de Hafiz : « au niveau de l'historique on doit voir le type de la
séance réalisé en plus de la date ».

La liste n'affichait que `2026-10-06` et « 3 exercices · 8 séries » : impossible
de savoir si c'était un Push, un Pull ou une séance libre sans ouvrir chaque
carte. Elle affiche maintenant, sur deux lignes :

```
mardi 6 octobre
Push · 1 exercice · 1 série          ← « Push » en or
```

Et le détail d'une séance passée titre « 📅 Push » avec la date en sous-titre,
comme l'écran de séance.

- **UNE SEULE DÉFINITION du type** : `typeDeSeance(entrainement, programmes)`,
  utilisée par les TROIS endroits qui nomment une séance passée (le résumé du
  calendrier `ResumeSeanceFaite`, la liste de l'historique, le détail). Ce
  `find` tient sur une ligne — c'est précisément pourquoi il aurait été recopié
  trois fois, et ce projet paie en boucle les secondes écritures de la même
  idée (voir `cycleEnService` le 28/08, `estVerifiee` le 04/09).
- **LE TYPE VA SOUS LA DATE, PAS À CÔTÉ.** Un nom de programme de 46 caractères
  a été posé exprès en base pour vérifier : mis sur la même ligne que la date,
  il se serait battu pour la largeur, et c'est toujours le texte qui perd (bug
  du 03/09/2026, « pourquoi ces espaces ? »). Là il passe simplement à la ligne,
  et aucun débordement horizontal n'est mesuré.
- ⚠️ **UN PROGRAMME SUPPRIMÉ REDEVIENT « Séance libre »**, et c'est assumé :
  `entrainements` porte `programme_id … ON DELETE SET NULL` (le lien est coupé,
  les séries sont gardées — voir « Entraînement v5 »). Le NOM n'est stocké
  nulle part, donc on ne peut pas l'inventer après coup. Mieux vaut
  « Séance libre » qu'un nom faux.

**AU PASSAGE, un second défaut corrigé au même endroit** : les deux vues
affichaient la date en FORMAT MACHINE (`2026-10-06`) alors que tout le reste de
l'app écrit « mardi 6 octobre ». C'est exactement le défaut que le designer
avait relevé le 01/10 dans l'écran de séance — il en restait deux occurrences à
une ligne d'ici, que sa passe n'avait pas couvertes. Les deux passent par
`libelleDate`.

### Vérifié

Dans l'app (navigateur, backend LOCAL, compte `SondeTest`, format 420 px) :
l'historique affiche « mardi 6 octobre / Push · 1 exercice · 1 série » puis
« jeudi 24 septembre / Séance libre · 1 exercice · 3 séries » — les deux cas
(programme suivi et séance libre) sont présents dans les données de test ;
le détail titre « 📅 Push » avec « mardi 6 octobre » en dessous ; un nom de
46 caractères ne déborde pas. Suite backend : **343 tests, tous OK.**

⚠️ **PIÈGE DE VÉRIFICATION QUI M'A COÛTÉ DU TEMPS, à retenir** : en pleine
vérification, l'app a cessé d'accepter le jeton de session injecté — elle
l'effaçait au démarrage, écran de connexion. J'ai d'abord soupçonné une
régression de `api.js`, puis un jeton périmé (il répondait 200 en `curl`, et un
jeton NEUF créé en base échouait pareil). LA VRAIE CAUSE était la mienne :
j'avais remis `expo.extra.apiUrl` sur l'adresse Render « par prudence » pendant
le test, et la reconstruction Metro suivante a réinliné cette adresse — l'app
interrogeait donc le serveur EN LIGNE avec un jeton qui n'existe que dans la
base SQLite locale → 401 → jeton effacé.
C'est le piège du 25/08 sous un autre visage : **le bundle contenait les DEUX
adresses**, donc chercher la chaîne dedans ne prouvait rien. La bonne méthode
est celle déjà écrite : `apiUrl` à `null`, **vider `node_modules/.cache` et
`%TEMP%/metro-cache`**, redémarrer Metro, et seulement restaurer `app.json` une
fois le test fini (`git diff app.json` vide avant tout commit).

## Refonte de l'onglet Entraînement, passe 1 : un accueil qui tient — 26/10/2026

Demande de Hafiz, images à l'appui (16 captures déposées dans `icones/`,
IMG_1770→1777, 1781, 1782, 1823→1828) : « il restyle tout… on va intégrer un
mode séance libre et un autre mode où on conçoit son programme ». Ce qui le
gêne, en deux mots : **« trop chargé, trop long »** et **« ce n'est pas beau »**.

C'est la PASSE 1 sur 3. Les icônes (passe 2) et la bibliothèque d'exercices
(passe 3) ne sont PAS commencées.

### Le constat, mesuré avant de toucher à quoi que ce soit

L'onglet empilait HUIT sections dans une seule page qui défile : nutrition,
volume par groupe musculaire, semaine type, à rattraper, calendrier, mes
programmes, programme partagé, modèles standards, rappel, records, historique.
Mesuré en format téléphone (375 px, compte `SondeTest`, toutes les sections
REPLIÉES) : **2 450 px de haut, soit 3,3 écrans**. Le premier écran entier était
occupé par la carte Nutrition ; « 🏋️ Démarrer une séance libre » — l'action la
plus immédiate de l'onglet — arrivait en **10e position**, après les modèles
standards.

### Ce que l'accueil est devenu

Il ne reste que ce à quoi on répond en ouvrant l'onglet :

1. **DEUX GRANDES ENTRÉES, tout en haut** (modèle : la maquette IMG_1823) —
   « ▶ SÉANCE LIBRE / Démarre tout de suite, sans plan » en or plein, et
   « 📋 PROGRAMMES / N enregistrés · créer, modifier » bordée. Ce sont les deux
   modes demandés par Hafiz, et ils ne demandent plus aucun défilement.
2. **AUJOURD'HUI** — une carte par séance prévue ce jour : le nom, ses
   exercices en une phrase, et un gros bouton « ▶ DÉMARRER ». Si la journée est
   déjà bouclée, la carte passe au vert et dit ce qui a été fait ; si rien n'est
   prévu, une seule ligne le dit.
3. **CALENDRIER** — inchangé (grille, détail du jour, placer un programme).
4. **LE RESTE** — trois lignes à chevron vers trois sous-écrans, chacune
   portant son résumé chiffré pour ne pas avoir à ouvrir pour savoir.

Mesuré après, même compte, même format : **1 262 px, soit 1,7 écran**.

### Les quatre sous-écrans (`vue === …`)

RIEN N'A ÉTÉ SUPPRIMÉ : les sections ont été DÉPLACÉES telles quelles, sans
qu'une seule ligne de calcul soit touchée.
- **`'programmes'`** : « + NOUVEAU PROGRAMME » en tête (c'est ce qu'on vient y
  faire), puis mes cycles et séances isolées, la semaine type, les programmes
  standards, le programme partagé par code, et les partages de l'admin.
- **`'suivi'`** : séries par groupe musculaire + objectifs + exercices à
  classer + les deux rappels (entraînement et point hebdo).
- **`'historique'`** : mes records + l'historique. Il passe de **10 à 40
  séances** affichées : la limite à 10 n'existait que parce que la liste était
  coincée en bas de l'accueil.
- **`'nutrition'`** : la carte Nutrition, inchangée.

Chacun porte un en-tête « ‹ titre / sous-titre » (bouton rond de 44 px) et sa
PROPRE place de défilement (`usePlaceDefilement`) : revenir sur « Mes
programmes » après un tableau ne remonte pas tout en haut.

### La navigation en profondeur a enfin un sens

Avant, tous les écrans internes revenaient à l'accueil. Désormais le retour
remonte d'un cran : le tableau de progression → « Mes programmes », le détail
d'une séance passée → « Historique », « Nouveau programme » → « Mes
programmes ». Le retour Android (`useRetour`) suit exactement la même règle, et
l'accueil reste le seul endroit d'où le retour sort de l'onglet.
BONNE SURPRISE : les deux liens « ← Revenir à mes programmes » et « ← Retour à
l'historique » existaient DÉJÀ et promettaient ce comportement — ils disent
enfin la vérité.

### ⚠️ UN PIÈGE TRAITÉ : le prévu d'une journée bouclée

Le lien « Faire une autre séance » de la carte du jour ouvre la date dans le
calendrier ET demande d'y rouvrir le prévu. Or `useEffect(() =>
setPrevuAfficheLe(null), [jourOuvert])` — la garde posée le 15/09/2026 — aurait
effacé cette demande au rendu suivant, les deux états changeant ensemble.
Corrigé en ne remettant à zéro que si la date rangée n'est PAS celle qu'on
vient d'ouvrir. La règle du 15/09 est intacte, et **vérifiée à l'écran** :
aller sur le 27 puis revenir sur le 26 remontre bien le réalisé, avec son lien
« Voir ce qui était prévu ».

### La largeur maximale de lecture, sur LES SIX ONGLETS

C'était le chantier annoncé le 01/10/2026 et laissé ouvert (« 943 px de large,
~140 caractères par ligne »), approuvé depuis par Hafiz.
- `largeurMaxContenu = 560` dans `src/designSystem.js` — **une seule source**,
  comme les couleurs.
- Appliquée dans **App.js**, autour du contenu de CHAQUE page d'onglet. ⚠️ La
  page elle-même GARDE la largeur de la fenêtre : c'est elle que le défilement
  « page par page » cale, la borner aurait cassé le glissement entre onglets.
  C'est une colonne INTÉRIEURE qui est bornée et centrée.
- Mesuré en 1024 px : les six onglets donnent une colonne de **560 px centrée**
  (gauche 232, droite 792), et le plus long paragraphe tombe de 943 à **528 px**
  (~75 caractères). En 768 px : colonne de 560, marge de 104 de chaque côté.
  En 375 px : rien ne change, 560 ne s'applique jamais.
- Le calendrier, déjà borné à 380 px, est passé de `alignSelf: 'flex-start'` à
  `'center'` : collé à gauche dans une colonne de 560, il paraissait de travers.

### ⚠️ ON GARDE L'OR — les maquettes sont vertes

Les captures viennent d'une AUTRE app (« Epilog »). On en reprend la MISE EN
PAGE et la densité, jamais la palette : l'or de `designSystem.js` pilote aussi
l'arène, l'avatar, les ligues et le classement des cinq autres onglets, et le
vert y serait un corps étranger. Aucune couleur n'a été écrite en dur dans
l'écran ; deux clés ont été ajoutées au design system (`texteDoux` réexporté
par `theme.js`, `orVoileFort`).

### Détails corrigés en chemin

- Deux pluriels faux repérés à l'écran (« 1 séries », « 1 exo comptés nulle
  part »).
- Les flèches ◀ ▶ du calendrier mesuraient **42 px** — les deux dernières
  cibles sous la barre des 44. Passées à 44.
- Les phrases qui renvoyaient « au bas de cet écran » pour la séance libre
  pointent maintenant vers le haut de l'onglet.

### Vérifié

Trois formats (375 / 768 / 1024), compte `SondeTest` (3 programmes, 7 séances,
un bloc en cours) ET compte vide (`The Jaggerjack`), plus un **nom de programme
de 50 caractères** posé exprès en base : il se replie sur deux lignes, aucun
débordement horizontal mesuré (`getBoundingClientRect` sur tous les éléments,
`document.body.scrollWidth` égal à la fenêtre). Parcours joués : démarrer
depuis la carte du jour → séance → sortir → accueil ; accueil → programmes →
tableau → retour programmes ; accueil → historique → détail d'une séance →
retour historique ; journée bouclée → « Faire une autre séance » → le prévu
s'ouvre dans le calendrier. Les 39 cibles tactiles de l'accueil sont toutes à
44 px ou plus. **Zéro erreur console.** Suite backend : 343 tests, tous OK.

### Ce qui N'EST PAS fait, et pourquoi

- **Le résumé kcal du jour a quitté l'accueil.** Il vivait DANS
  `CarteNutrition` ; le sortir sans démonter ce composant aurait demandé de
  remonter son état. La ligne de l'accueil dit donc « Journal du jour · estimer
  un repas en photo », sans chiffres. À reprendre si ça manque à Hafiz.
- **Pas de durée estimée sur la carte du jour** (« ~67 min » dans la maquette) :
  la règle d'estimation vit côté serveur depuis le 24/09/2026, et la recopier
  dans l'écran créerait une SECONDE définition — le motif que ce projet paie en
  boucle. Il faudrait la faire servir par l'API.
- Les icônes (passe 2) et la bibliothèque d'exercices (passe 3).

## Refonte de l'onglet Entraînement, passe 2 : nos propres icônes — 07/11/2026

Demande de Hafiz, dans la même phrase que la refonte : « change les icônes et
**crée toi-même tes propres icônes** ». C'est la PASSE 2 sur 3 ; la passe 1
(réorganisation de l'accueil + largeur de lecture) est validée depuis le
26/10 (« oui ça me plaît »). La passe 3 — la bibliothèque d'exercices — n'est
PAS commencée.

### `src/components/Icones.js` : un SYSTÈME, pas une collection

~40 icônes dessinées à la main en `react-native-svg` (déjà installé depuis
l'arène — **aucune dépendance ajoutée**, le projet y tient).

- UNE SEULE grille 24×24, UN SEUL `EPAISSEUR_TRAIT = 2`, posés une fois sur le
  composant `Cadre` et hérités par tous les tracés. C'est ce qui donne un
  alignement optique sans réglage au cas par cas.
- La couleur est TOUJOURS reçue en prop — aucune couleur en dur, comme partout
  ailleurs depuis la DA du 12/08/2026.
- `LibelleIcone` accole une icône à un texte : c'est lui qui a remplacé les
  emojis collés devant les libellés de boutons.

⚠️ **CE FICHIER EST LE SOCLE DE LA PASSE 3.** Les pictogrammes d'exercices et
de matériel devront être dessinés DANS ce système (même grille, même trait),
sinon la bibliothèque aura l'air d'un assortiment dépareillé posé sur l'app.

### Pourquoi les emojis devaient partir

Un emoji **ne se teinte pas** (impossible de le passer en or quand l'onglet est
actif), **ne s'aligne pas** sur une grille, et **change de dessin** d'un
téléphone à l'autre — Android, iOS et le web n'affichent pas le même 🏋️.
Ils sont remplacés partout dans l'interface de l'onglet.
⚠️ GARDÉS VOLONTAIREMENT quand ils sont du CONTENU et non de l'interface : le
✅ d'un jour fait dans le calendrier, le 🔥 d'une série. Les retirer aurait
appauvri le sens sans rien gagner.
Vérifié après coup : les trois seuls emojis restants dans
`EntrainementScreen.js` sont dans des COMMENTAIRES, pas à l'écran.

### Les six icônes d'onglets sont redessinées

`IconesOnglets.js` ne recopie plus les tracés de Lucide : il réexporte les
icônes de `Icones.js`. `ICONES_ONGLETS` garde EXACTEMENT la même forme et les
mêmes clés — App.js n'a pas changé d'une ligne.
⚠️ **LES MÉTAPHORES SONT INCHANGÉES** : Paliers reste une COURONNE, Compétition
un TROPHÉE. Elles viennent d'une maquette de Hafiz lui-même (08/09/2026, où
`swords` et `medal` figurent explicitement comme écartées) — on change le
dessin, pas le sens.

### ⚠️ L'INCIDENT : le run de l'agent est mort en plein travail

L'agent `designer-ux` a été coupé par une **erreur réseau** (`ENOTFOUND`) avant
d'avoir vérifié quoi que ce soit, et il a rendu un rapport qui n'avait rien à
voir avec la tâche. MAIS il avait déjà écrit la quasi-totalité du code — le
dépôt n'était PAS propre, contrairement à ce qu'on aurait pu croire d'un run
« échoué ».

**Et il avait laissé `app.json` sur `apiUrl: null`** — la valeur qu'on pose le
temps de tester contre le backend LOCAL. C'est exactement l'incident du
24/09/2026 : commité tel quel, le déploiement suivant du site web aurait fait
appeler `localhost` à tout le monde. Restauré avec `git checkout -- app.json`
avant toute autre chose.

LEÇON DE MÉTHODE : **un run d'agent « échoué » n'est pas un run sans effet.**
Toujours lire `git status` après, et restaurer `app.json` AVANT de regarder le
reste. Le travail, lui, valait d'être gardé : il ne manquait que la
vérification, qui a donc été faite à la main.

### Vérifié (à la main, après la coupure)

- `cd backend && python -m unittest discover tests` → **343 tests, tous OK** ;
- format téléphone (390 px), compte `SondeTest`, backend LOCAL : **22 SVG** à
  l'écran, **plus un seul emoji d'interface** ;
- les six icônes de la barre mesurent **20 × 20 px** et se lisent chacune sans
  son libellé — c'est LE contrôle qui compte, celui que ce projet a déjà raté
  une fois (les épées illisibles du 08/09/2026) ;
- aucun débordement horizontal (`body.scrollWidth` = fenêtre) ;
- **zéro erreur console** ;
- `git diff app.json` vide avant le commit.

### ⏳ SIGNALÉ, PAS CORRIGÉ — le cyan des boutons secondaires

Vu à l'écran : les trois boutons « Rattraper maintenant » sont en **cyan vif**
(`colors.accent`, `boutonUtiliserModele`) et dominent la page, ce qui jure avec
l'identité or de l'app.
⚠️ CE N'EST PAS UNE RÉGRESSION de cette passe : ce style est **pré-existant**
(vérifié dans le diff — seul l'emoji a été remplacé sur ces lignes). Mais
`colors.accent` habille plusieurs boutons de l'onglet, donc le changer est une
décision de DA à prendre avec Hafiz, pas un détail à trancher en passant.

## Refonte de l'onglet Entraînement, passe 3 : la bibliothèque d'exercices — 07/11/2026

Dernière des trois passes demandées par Hafiz : « il y aura donc une liste
complète d'exercices avec des visuels ». (Passe 1 : l'accueil, validée le
26/10. Passe 2 : les icônes, le 07/11.)

### 96 exercices, et ce qu'ils règlent vraiment

`src/data/bibliothequeExercices.js` : 96 exercices sur les 12 groupes
musculaires (3 à 13 par groupe), chacun avec son groupe, son matériel et des
alias de recherche en anglais (« bench press » trouve « Développé couché » —
Hafiz nomme ses exercices en anglais, voir le correctif du 03/09/2026).

⚠️ **ELLE NE REMPLACE PAS LE TEXTE LIBRE, ELLE S'AJOUTE À CÔTÉ.** On peut
toujours taper le nom qu'on veut : c'est une règle de fond de l'app
(« Entraînement : INDÉPENDANCE TOTALE du barème »), et personne ne doit être
bloqué parce que sa machine n'est pas dans une liste. La phrase est écrite en
pied du panneau, là où on la lit au moment où on ne trouve pas son exercice.

CE QU'ELLE APPORTE VRAIMENT, et qui n'est pas du confort :
1. **Plus de fautes de frappe.** Le NOM d'un exercice EST son identifiant dans
   ce projet (04/09/2026) : « developé couché » et « développé couché » sont
   deux exercices pour l'app — deux historiques, deux records, deux
   suggestions de charge. Choisir dans une liste supprime le problème à la
   source.
2. **Le groupe musculaire est connu d'avance.** Il était jusqu'ici DEVINÉ par
   mots-clés, ce qui a déjà produit des classements silencieusement faux
   (« unilatéral raises » comptées dans le Dos, 03/09/2026). Une fiche le porte
   noir sur blanc.

L'ordre de décision devient : correction manuelle > fiche > mots-clés.
⚠️ SOYONS HONNÊTES : cet ordre ne change RIEN aujourd'hui, et c'est voulu — un
test exige que fiche et mots-clés soient d'accord partout où les mots-clés se
prononcent, donc les deux ordres donneraient le même résultat. Il est là comme
filet. Ce que la fiche apporte, c'est de répondre là où les mots-clés se
TAISENT (« Développé haltères assis » ne contient aucun mot-clé d'épaules, et
on ne peut pas ajouter « developpe » à la règle Épaules sans y envoyer aussi
le développé couché).

### ⚠️ LE TEST LE PLUS UTILE : fiche et mots-clés doivent être D'ACCORD

Un désaccord ne casse rien tout de suite (la fiche gagne à l'exécution) — il
pose une MINE. Le jour où le même exercice est tapé à la main au lieu d'être
choisi dans la liste, ses séries partent dans un AUTRE groupe que celles
d'avant : deux historiques pour un seul mouvement, sans un mot à l'écran.
Écrire la bibliothèque a donc demandé six corrections de mots-clés dans
`groupesMusculaires.js`, toutes trouvées par ce test :
- la règle **Avant-bras est remontée en tête de liste** : « Curl poignets
  barre » était attrapé par « curl » (biceps) ;
- ajout de `nordic` (Nordic curl partait en biceps), `kickback fessier` (avant
  la règle Triceps, qui possède « kickback »), `rowing menton` (avant la règle
  Dos, qui possède « rowing »), `abduction`, `step up`, `roue abdominale`,
  `burpee`, `marche du fermier`.

### Les visuels : le MATÉRIEL, pas l'exercice

8 pictogrammes dessinés dans le système de la passe 2 (`Icones.js`, section 5) :
barre, haltères, poulie, machine, poids du corps, élastique, kettlebell, cardio.

POURQUOI PAS UN DESSIN PAR EXERCICE : 96 pictogrammes à la main, c'est hors de
portée, et de vraies illustrations demanderaient un graphiste (même décision
que pour l'avatar évolutif ; les arènes n'ont de vraies images que parce que
Hafiz les a fournies). Surtout, à 28 px, « développé couché » et « développé
incliné » donneraient deux bonshommes identiques : un dessin par exercice
n'apporterait AUCUNE information. Le matériel, lui, se reconnaît d'un coup
d'œil, et c'est la question qu'on se pose en parcourant une liste.

⚠️ **TROIS PICTOGRAMMES ONT DÛ ÊTRE REDESSINÉS, ET TOUJOURS POUR LA MÊME
RAISON : ça ne se voyait qu'À L'ÉCRAN.** C'est la règle n°6 du système, payée
une fois de plus :
- **la barre et l'haltère étaient à l'envers.** La barre avait des disques en
  blocs épais rapprochés (donc elle ressemblait à un haltère) et l'haltère
  s'étalait sur toute la largeur en traits fins (donc à une barre). Les deux
  dessins étaient justes, chacun nommait l'autre. Corrigé : la barre est LONGUE
  ET FINE, l'haltère RAMASSÉ ET ÉPAIS ;
- **la poulie se lisait comme un bonhomme** — donc comme « poids du corps », sa
  voisine directe dans la liste (« Dips » et « Écarté à la poulie » se suivent
  chez les pectoraux). Une POUTRE au-dessus l'accroche au plafond : plus de
  doute ;
- **le kettlebell se lisait comme une goutte d'eau**, l'anse se perdant dans le
  corps évasé. Un cercle franc plus une anse détachée tiennent la lecture.

### Où elle s'ouvre

Un seul composant, `src/components/ChoixExercice.js`, branché aux TROIS
endroits où l'on tape un nom d'exercice (l'éditeur d'une séance, le formulaire
« Nouveau programme », l'ajout en pleine séance) et réutilisé en CONSULTATION
pour le sous-écran « Bibliothèque d'exercices », accessible depuis « Mes
programmes ». Trois formulaires de recherche auraient fini par divergir.

⚠️ **DEUX TEMPS, PAS UNE LISTE DE 96 LIGNES** : on choisit d'abord un groupe
(une grille qui tient sans défilement), puis on voit ses 3 à 13 exercices. Une
recherche court-circuite les deux temps. POURQUOI PAS UNE LISTE UNIQUE AVEC SON
PROPRE ASCENSEUR : le panneau vit DANS la page de l'onglet, qui défile déjà
verticalement — imbriquer deux défilements verticaux marche « à peu près »
selon la plateforme, et c'est invérifiable depuis le volet navigateur.

### Deux règles sorties des composants pour être testables

- `placerExerciceChoisi` (`src/logic/choixExercice.js`) : l'exercice va dans la
  première ligne VIDE, sinon dans une ligne neuve. Les deux éditeurs n'ont même
  pas la même forme de ligne, d'où le paramètre `ligneNeuve`.
- `dejaChoisi` (dans la bibliothèque) : **la comparaison est normalisée**, et ce
  cas a été trouvé À L'ÉCRAN. Le programme de test contenait « developpe
  couche » (tapé à la main, sans accents) et la bibliothèque proposait
  « Développé couché » SANS le griser : l'ajouter créait deux exercices pour un
  seul mouvement.
- `descriptionExercice` : « Pectoraux · Barre », mais « Cardio » tout court —
  pour le cardio, le groupe et le matériel portent le même nom et la ligne
  affichait « Cardio · Cardio ».
Un composant qui importe `react-native` ne peut pas être exécuté par Node, donc
pas être couvert par un harnais. Les règles de ce projet vivent là où on peut
les mettre à l'épreuve.

⚠️ `normaliserNomExercice` est RECOPIÉE dans la bibliothèque alors qu'elle
existe déjà dans `groupesMusculaires.js` — seul endroit du projet où je
m'autorise ça. L'importer créerait un CYCLE D'IMPORTS (groupesMusculaires a
besoin de la bibliothèque pour connaître le groupe d'un exercice), et un cycle
entre deux modules JS ne lève pas d'erreur : il laisse une des deux valeurs à
`undefined` au chargement, donc un plantage bien plus tard, très difficile à
relier à sa cause. Des cas de test comparent les deux sur les écarts d'écriture
courants.

### À SAVOIR POUR HAFIZ

Si un exercice existe déjà dans l'historique sous un nom DIFFÉRENT (par exemple
« developpe couche » sans accents), choisir la version de la bibliothèque
démarre un historique neuf — l'app affiche « Première fois sur cet exercice ».
C'est le comportement normal (le nom est l'identifiant) ; pour réunir les deux,
il faut renommer depuis l'éditeur d'un programme, qui propose « Renommer
partout » (04/09/2026).

### Vérifié

Tests : `backend/tests/test_bibliotheque.py` (4 cas) + `harnais_bibliotheque.mjs`
(~190 vérifications : intégrité des 96 fiches, groupes et matériels connus, noms
uniques, accord avec les mots-clés, ordre de décision du groupe, recherche par
alias et mots en désordre, filtre par groupe, tri, placement de l'exercice
choisi, « déjà dans la liste », description, et une trentaine d'entrées abîmées
qui ne doivent jamais planter). Le test Python vérifie en plus, par lecture de
fichier, que chaque matériel a son icône AU RÉPERTOIRE et une fonction qui la
dessine — `Icones.js` importe React, Node ne peut pas le charger.
**12 mutations vues échouer, chacune sur son cas** : fiche en désaccord, groupe
inexistant, doublon de nom, chacun des deux mots-clés ajoutés, `dejaChoisi` sans
accents, le doublon « Cardio · Cardio », la première ligne vide non servie, le
filtre par groupe inopérant, l'icône retirée du répertoire, le composant
d'icône renommé, et la bibliothèque qui importerait React.
Suite complète : **347 tests, tous OK.**

DANS L'APP (navigateur, backend LOCAL, compte `SondeTest`, 420 px puis 1024) :
le sous-écran affiche les 12 groupes avec leurs effectifs ; « Pectoraux » liste
ses 13 exercices avec leur pictogramme ; la fiche d'un exercice montre son
record ou « jamais noté » ; dans l'éditeur de « Push », « Développé couché » est
bien grisé « déjà dans la liste » face au « developpe couche » existant, et
choisir « Dips » puis « Pec deck » les ajoute en 3 × 10 **sans toucher aux
lignes déjà remplies** — vérifié CÔTÉ SERVEUR après enregistrement ; en séance
libre, « bench press » trouve « Développé couché » et l'ajoute à la séance ;
dans « Nouveau programme », le jour Mardi se remplit pareil. Aucun débordement
horizontal en 420 ni en 1024, toutes les cibles tactiles du panneau à 44 px ou
plus (le lien « ‹ tous les groupes », mesuré à 32, a été corrigé), et **zéro
erreur console après rechargement propre**.

## La DA de l'Entraînement sur les cinq autres onglets + la capsule — 08/11/2026

Demande de Hafiz : « change également la DA des autres onglets ainsi que les
emojis en t'inspirant de l'onglet Entraînement, et change la DA de la barre des
onglets en t'inspirant des images de l'appli que je t'ai envoyées ».

### La barre d'onglets devient une CAPSULE FLOTTANTE

Modèle : la barre de l'app de référence (`icones/IMG_1824` à `1828`) — une
capsule détachée des bords, gris sombre à liseré fin, et l'onglet actif posé
dans une PASTILLE arrondie teintée, icône ET libellé à la couleur d'accent.
- ⚠️ EN OR, PAS EN VERT : on reprend la mise en page, jamais la palette (même
  règle que la refonte de l'Entraînement — l'or pilote toute l'identité).
- ⚠️ DANS LE FLUX, PAS PAR-DESSUS LE CONTENU : posée sur la page comme dans la
  référence, elle cacherait le bas des six écrans, qu'il aurait fallu tous
  rembourrer pour que leur dernier bouton reste touchable. Le rendu est le
  même : une capsule sur le fond (le « socle » autour donne l'effet flottant).
- Bornée à `largeurMaxContenu` comme le contenu : en 1024 px, capsule de
  560 px centrée (mesuré : x = 232). Sinon, sur ordinateur, une barre de
  1000 px n'aurait plus rien d'une capsule.
- TOUS les onglets portent une bordure (transparente s'ils sont inactifs) :
  sans ça, l'actif serait 2 px plus haut et la rangée sautillerait.
- Le liseré or au-dessus de l'onglet actif (piste « Arène » du 08/09/2026)
  disparaît : la pastille dit déjà « c'est ici ».

### Ce qui a été repris de l'Entraînement, écran par écran

Les mêmes trois gestes partout :
1. **Plus un seul emoji d'interface** — tous remplacés par les icônes de
   `Icones.js` (`<Icone>`, `<TexteIcone>`, `<LibelleIcone>`).
2. **Les actions en OR, plus en CYAN.** Action principale = or plein (texte
   `da.orSombre`), action secondaire = voile d'or + liseré d'or. Le cyan
   (`colors.accent`) était aussi la couleur du statut « vérifié communauté » :
   en faire celle des boutons brouillait les deux sens.
3. **Les titres de section en petites capitales espacées** (« CETTE SEMAINE »,
   « DÉFIS RÉCURRENTS ») — le libellé de section de l'accueil de l'Entraînement.

Points marquants :
- **Compétition → Défis** : les trois entrées (duel en direct, duel en ligne,
  test de pompes) reprennent EXACTEMENT les lignes de raccourci de
  l'Entraînement (composant `EntreeDefi`) ; le duel en direct en OR PLEIN,
  comme « SÉANCE LIBRE ». Le sélecteur Classement / Défis et les quatre modes
  de classement prennent la pastille de la barre d'onglets.
- **Les médailles 🥇🥈🥉 deviennent UNE icône teintée** : `couleurMedaille(rang)`
  (`src/logic/titres.js`) — UNE SEULE DÉFINITION, utilisée par le Profil (Mes
  titres) ET les classements de la Compétition.
- **Les statuts de perf** (`src/data/statuts.js`) portent `icone` au lieu
  d'`emoji` : crayon (déclaré), clan (communauté), salle (salle).
- **Le chat du Clan** : ma bulle en voile d'or (le traitement de « ce qui est à
  moi » partout : ma ligne au classement, l'onglet actif), bouton d'envoi or
  avec un avion en papier.
- **L'écran d'erreur (`LimiteErreur`) reste en TEXTE PUR**, volontairement :
  c'est le filet qui s'affiche quand un écran plante — le faire dépendre du
  moteur SVG, c'est risquer qu'il plante à son tour si c'est lui qui a cassé.

### Les emblèmes d'ARÈNE et l'avatar

Décision revue en cours de route : je comptais garder les emblèmes d'arène
(🚪🌱🔥⚔️🏆💎👑) comme du « contenu ». Mais ce sont eux qui remplissaient tout
l'onglet Paliers (sept pastilles) et chaque ligne de classement (sur l'avatar).
Ils sont donc DESSINÉS (`arenes.js` porte `icone` au lieu d'`embleme`) :
porte, pousse, flamme, bouclier, trophée, diamant, couronne. Avantage décisif :
ils prennent la COULEUR DE LA LIGUE, ce qu'un emoji ne savait pas faire.
- ⚠️ COLOSSE est un BOUCLIER, pas deux épées croisées comme son emoji : c'est
  le dessin devenu gribouillis à 20 px le 08/09/2026.
- **L'avatar** (`AvatarJoueur`) : son badge d'emblème est désormais l'icône de
  L'ARÈNE de sa ligue (un emblème = une arène, partout) ; son disque n'est plus
  CYAN — la couleur la plus criarde de l'accueil, qui ne disait rien — mais une
  surface sombre, l'initiale portant la couleur de la ligue.
- La flamme de la SÉRIE (Profil) est dessinée elle aussi : l'icône existait
  désormais, garder l'emoji juste à côté n'avait plus de sens.

### L'Entraînement aussi, du coup

Une fois les cinq autres onglets passés à l'or, l'Entraînement — leur modèle —
était le SEUL à garder des boutons cyan (« Terminer la séance », « + Série »,
« Démarrer », « Rattraper maintenant », « Modifier »…). C'était le point signalé
à la passe 2 en le laissant à Hafiz ; sa demande de cohérence le tranche.
Le cyan RESTE là où il est une DONNÉE ou un REPÈRE, pas une action : barres de
volume, protéines de la Nutrition, jour choisi au calendrier, suggestion de
charge. « Sortir de ce programme » passe aussi en or — la doc du 27/08/2026 le
voulait déjà (« ça ne détruit rien »), le code l'avait mis en cyan.
Dans l'éditeur, « Ligne vide » devient NEUTRE : à côté de « Bibliothèque » en
or, deux boutons de même couleur n'auraient plus dit lequel préférer.
Le tableau de progression, oublié par la passe 2, a aussi perdu ses emojis.

### Seize icônes de plus dans `Icones.js`

Section 6 : médaille, salle, bulle, globe, balance, éclair, vidéo, cadenas, dé,
stop, drapeau, envoyer — et les quatre emblèmes d'arène manquants (porte,
pousse, flamme, diamant). Mêmes six règles que tout le fichier.
⚠️ UNE ICÔNE REJETÉE À L'ÉCRAN, encore : la barre (`mat-barre`) choisie pour
la puce « Exercice » de la Compétition se lisait comme une FLÈCHE ↔ à 18 px.
Remplacée par l'haltère ramassé. Règle n°6, payée une fois de plus.

### Le verrou : `backend/tests/test_pas_d_emoji_interface.py`

Un test qui échoue dès qu'un emoji réapparaît dans le code affiché (App.js +
src/), commentaires exclus. Seule exception : `src/notifications.js` — le texte
d'une notification du téléphone est du texte brut, il ne peut pas contenir de
dessin. Il cherche aussi le SÉLECTEUR DE VARIANTE EMOJI (U+FE0F), qui transforme
un symbole ordinaire en emoji : un premier inventaire fait sans lui avait laissé
passer « ▶️ DÉMARRER CE BLOC » — trouvé À L'ÉCRAN, pas par le script.
Vu échouer sur un emoji recollé dans un écran et sur le ▶️, et rester vert sur
un emoji simplement cité en commentaire (ligne ou bloc).
Les quatre champs `emoji` MORTS des programmes standards (aucun code ne les
lisait, vérifié) ont été supprimés plutôt qu'ajoutés aux exceptions.

### Vérifié

- `cd backend && python -m unittest discover tests` → **349 tests, tous OK** ;
- les 24 fichiers modifiés passés au parseur Babel du projet (un parseur ne
  voit pas une variable non importée : c'est la visite des écrans qui l'a vu) ;
- navigateur, backend LOCAL, compte `SondeTest`, 400 px puis 1024 px : les six
  onglets montés, **zéro emoji à l'écran, 98 icônes dessinées, aucun
  débordement**, aucune cible sous 38 px (le lien « Voir tout › » du Profil,
  mesuré à 14 px, a reçu un `hitSlop`) ; duel en direct, duel en ligne, test de
  pompes et tableau de progression ouverts sans écran d'erreur ; un message
  envoyé dans le chat du Clan accepté par le serveur ;
- **zéro erreur console** entre un rechargement propre et la fin de la visite.

⚠️ INCIDENT DE MÉTHODE : un commentaire JSX posé DEVANT un bouton, à
l'intérieur de `{allerA && ( … )}`, a cassé la compilation (deux expressions
dans une parenthèse qui n'en attend qu'une) — page blanche. Vu au rechargement,
corrigé en rentrant le commentaire dans le bouton. D'où le passage de TOUS les
fichiers au parseur avant la vérification finale.

## « Masquer » les séances à rattraper — 08/11/2026

Demande de Hafiz : « ajoute un moyen de supprimer l'affichage des séances à
rattraper, c'est encombrant ». Sur un compte qui rate quelques jours, la carte
rouge « À rattraper cette semaine » empilait une carte par séance manquée, en
plein milieu de l'accueil.

- Un bouton **« Masquer »** dans l'en-tête de la carte (bordé, gris : un geste
  qui ne détruit rien n'a pas à être rouge ; 40 px de haut).
- ⚠️ **IL MASQUE LES SÉANCES AFFICHÉES, PAS LA SECTION POUR TOUJOURS.** Chaque
  séance manquée a une clé (date prévue + programme, `cleRattrapage`) ; on
  retient celles qu'on a vues. Une séance manquée ENSUITE fait revenir la
  carte, avec elle seule. Raison : un « masquer pour toujours » touché par
  distraction ferait perdre l'info pour de bon — on ne saurait plus jamais
  qu'on a raté une séance.
- **Rien n'est perdu** : le calendrier garde son « ! » rouge sur les jours
  manqués (`datesManquees` continue de lire TOUTES les séances manquées ; seule
  la carte lit `manqueesVisibles`), et « Rattraper » reste possible depuis le
  jour du calendrier.
- Une PRÉFÉRENCE D'AFFICHAGE, donc dans AsyncStorage, par joueur
  (`fitnessRoyale.rattrapagesMasques.<id>`), jamais sur le serveur. Mémoire
  illisible → tout s'affiche, comme avant.
- Le ménage est automatique (`masquesAGarder`) : les clés d'une semaine passée
  sont jetées à chaque masquage, sinon la liste grossirait sans fin.
- Les trois règles vivent dans `src/logic/rattrapage.js`, pas dans l'écran.

Vérifié : `harnais_masquage_rattrapage.mjs` + `TestMasquageRattrapage`
(15 cas, dont des mémoires corrompues) ; **5 mutations vues échouer** chacune
sur son cas (clé sans le programme, tout masquer d'un coup, entrées abîmées non
filtrées, ménage qui ne jette rien, ménage qui jette le lundi). Suite complète :
**350 tests, tous OK.** Dans l'app (backend LOCAL, `SondeTest`, 400 px) : carte
« (3) » → « Masquer » → carte disparue, 3 clés en mémoire, les deux « ! »
toujours au calendrier ; carte toujours masquée après rechargement ; une clé
retirée de la mémoire (= une séance manquée « neuve ») → la carte revient avec
« (1) Épaules » seule. Zéro erreur console après rechargement propre.

À SAVOIR (vu au passage, pas touché) : sur ce compte de test, « Push prévue
lundi 2 novembre » apparaît DEUX fois — deux programmes distincts nommés
« Push » (ids 19 et 20) prévus le même jour. C'est fidèle aux données, pas un
doublon d'affichage.

## Trois retours d'APK : la file bloquée, le tableau, la stagnation — 08/11/2026

Deux captures de Hafiz (`icones/Screenshot_2026-11-07-19-3*.jpg`) et trois demandes :
« je ne comprends pas le message des 14 séances gardées dans le téléphone »,
« on n'arrive pas à voir les autres semaines après la semaine 1 », et « retire le
message qui indique qu'on est bloqué sur tel poids, c'est encombrant ».

### 1. « 14 séances gardées sur ce téléphone » : une file BLOQUÉE, pas un réseau absent

Le message disait « elles partiront au retour du réseau » — or le réseau allait
bien. REPRODUIT avant de corriger : une séance qui attend dans la file pointe
vers son programme ; si ce programme a été SUPPRIMÉ entre-temps, le serveur la
refusait (500, clé étrangère `programme_id`), à CHAQUE renvoi. Et
`viderLaFileDAttente` s'arrêtait (`break`) à la PREMIÈRE erreur, quelle qu'elle
soit : une seule séance refusée bloquait toutes les autres, pour toujours.
Rien n'était perdu (tout est dans la file du téléphone), mais rien ne partait.

CÔTÉ SERVEUR — `db.enregistrer_entrainement_complet` remplace les trois appels
séparés (`creer_entrainement` + un `ajouter_serie` PAR SÉRIE +
`enregistrer_seance_du_jour`) :
- **programme disparu ou pas à moi → étiquette retirée** (`programme_id` NULL),
  séries gardées. C'est le même sort que `ON DELETE SET NULL` réserve déjà à
  une séance enregistrée. Ça vaut aussi pour l'APK DÉJÀ INSTALLÉ : c'est ce
  correctif-là qui débloque les 14 séances de Hafiz, dès le déploiement.
- **jamais de doublon** : colonne `cle_locale` sur `entrainements` (l'id
  « local-… » de l'app, migration additive). Une séance renvoyée avec une clé
  déjà vue renvoie celle qui existe. Pour une séance reçue AVANT la clé (ancien
  serveur, réponse perdue), on la reconnaît à des séries STRICTEMENT identiques
  le même jour — seulement quand l'envoi porte une clé, donc seulement pour un
  RENVOI. Sans clé, comportement inchangé.
- **une connexion, une transaction** : séance, séries (un seul INSERT
  multi-lignes) et séance du jour, tout ou rien. L'ancien chemin empruntait
  une connexion par série — le motif du 23/09/2026.

CÔTÉ APP (`EntrainementScreen`, demande un nouvel APK) :
- la file distingue « le serveur n'a PAS RÉPONDU » (pas de `status` → on
  s'arrête, on réessaiera) de « le serveur a dit NON » (`status` → on note la
  raison et on PASSE À LA SUIVANTE) ;
- un verrou (`verrouFile`) empêche deux envois simultanés de la même séance ;
- le bandeau a quitté l'écran de séance (il encombrait l'effort) pour le haut
  de l'accueil, et dit la vérité : « Envoi au serveur de N séances… », ou
  « N séances n'ont pas encore été enregistrées (le serveur n'a pas répondu à
  temps) » + « Envoyer maintenant », ou « Le serveur a refusé N séances » + la
  RAISON + « Réessayer » / « Les effacer du téléphone » (confirmation en deux
  temps ; seules les séances REFUSÉES sont proposées à l'effacement).

Tests : `backend/tests/test_api_file_seances.py` — 9 cas (programme supprimé,
programme d'un autre, même clé deux fois, séance d'avant la clé reconnue, autre
séance du même jour non confondue, même clé chez deux joueurs, sans clé
inchangé, coût en connexions identique pour 2 et 30 séries). **8 mutations vues
échouer**, chacune sur son cas.
Navigateur (backend local, `SondeTest`) : file de 4 séances — n°1 sur un
programme inexistant, n°3 invalide (0 rep) — → 1, 2 et 4 partent (la n°4 malgré
le refus de la n°3), en base une seule fois chacune avec leur clé ; bandeau
« Le serveur a refusé 1 séance… Raison : une série contient une valeur
impossible » ; « Les effacer du téléphone » → question → file vide.

⚠️ À SAVOIR : si une séance de la file avait en réalité été reçue par l'ancien
serveur (réponse perdue) puis renvoyée avec succès, l'historique peut contenir
un DOUBLON d'avant ce correctif — le nouveau code n'en crée plus, il ne
nettoie pas ceux d'avant.

### 2. Le tableau de progression : une semaine à la fois

Le défilement HORIZONTAL des semaines ne marchait pas sur téléphone : le tableau
vit dans une page d'onglet, posée dans le défilement horizontal qui sert à
glisser entre onglets (14/09/2026) — deux défilements horizontaux imbriqués, et
sur Android c'est l'extérieur qui gagne. (Invisible sur le web, où les deux
cohabitent.) La colonne figée imposait aussi des hauteurs de ligne fixes qui
laissaient déborder les noms longs (visible sur la capture).
`TableauProgression` affiche maintenant UNE semaine, choisie par des puces
(« Sem. 1 … Décharge », qui passent à la ligne — aucun défilement horizontal),
la semaine en cours du bloc marquée « en cours » et choisie par défaut. Quatre
colonnes (exercice, séries, reps, kg), des lignes de hauteur libre, et sous
chaque exercice « +2,5 kg vs semaine d'avant » pour ne pas perdre la lecture
de la progression. Les constantes `HAUTEUR_*` ont disparu.

### 3. L'alerte « Bloqué à X kg depuis 3 séances » est retirée de la séance

Seul l'affichage disparaît ; `detecterStagnation` reste dans
`src/logic/surchargeProgressive.js` (et dans le harnais de robustesse), prête
pour un bilan si on la veut ailleurs.

Suite complète : **359 tests, tous OK.**

## Chrono de séance + une séance libre devient un programme — 08/11/2026

Deux demandes de Hafiz : « un chrono qui se lance automatiquement au début de
la séance » et « la possibilité d'ajouter les exercices d'une séance libre à un
nouveau programme qu'on veut créer ». Les règles vivent dans
`src/logic/seanceLibre.js` (testable sous Node), l'écran ne fait qu'afficher.

### Le chrono

- Il part TOUT SEUL dans `demarrerSeance` (`debutChrono = Date.now()`) : aucun
  bouton à penser à toucher.
- Il ne COMPTE PAS les secondes : il affiche l'écart entre maintenant et
  l'instant de départ (`secondesEcoulees`). Cet instant est mémorisé avec la
  séance en cours (`debutChrono` dans `stockageSeance`), donc le chrono reste
  juste après un changement d'onglet, une mise en veille ou une RELANCE de
  l'app — vérifié : départ reculé de 12 min, page rechargée → « 12:11 ».
- `ChronoSeance` est un COMPOSANT À PART, avec sa propre horloge (1 s) : dans
  l'écran, c'est tout `EntrainementScreen` (5 000 lignes) qui se serait
  redessiné chaque seconde pendant la saisie des séries. Il s'arrête quand
  l'onglet n'est pas à l'écran (`actif`).
- Une séance commencée AVANT ce correctif n'a pas d'instant de départ : on
  n'en invente pas, le chrono reste caché.
- AFFICHAGE SEULEMENT : la durée enregistrée côté serveur reste l'estimation
  (≈3 min par série). Utiliser la vraie durée serait possible, mais une séance
  oubliée ouverte une nuit donnerait 10 h d'entraînement — à décider avec
  Hafiz (voir « À faire »).

### Une séance libre devient un programme

- Bouton « Créer un programme avec ces exercices », à DEUX endroits avec le
  même composant (`CreerProgrammeDepuisSeance`) : pendant une séance LIBRE, et
  dans le détail d'une séance libre passée (historique) — on n'y pense pas
  toujours pendant l'effort. Absent sur une séance qui a déjà son programme.
- On VOIT ce qui sera créé avant de le créer : les exercices avec leur
  objectif, DÉDUIT de ce qui a été fait (`objectifDepuisSeries` : séries faites
  × reps de la dernière ; 3 × 10 pour un exercice ajouté mais pas fait). C'est
  la MÊME règle que « Ajouter au programme » pendant une séance programmée —
  elle a été sortie de l'écran pour n'exister qu'une fois.
- Le programme est une séance ISOLÉE, sans jour : on choisit ses jours ensuite
  dans « Mes programmes » (puces habituelles). Nom libre, « Séance du … » par
  défaut.
- PENDANT la séance, celle-ci est RATTACHÉE au programme créé : elle est
  enregistrée sous son nom, et la prochaine fois l'« Attendu » en découlera.
  Vérifié : séance libre Tractions + Rowing → « Pull du dimanche » créé
  (2 × 6, 1 × 12, sans jour), le titre de la séance change, et « Terminer »
  l'enregistre avec `programme_id` = le nouveau programme.

Tests : `backend/tests/test_seance_libre.py` + `harnais/harnais_seance_libre.mjs`
(19 cas : chrono, affichage au-delà d'une heure, horloge reculée, valeurs
abîmées, objectif déduit, ordre, doublons de nom, entrées nulles). 3 mutations
vues échouer. Suite complète : **360 tests, tous OK.**

## Repos, RIR et ordre des exercices — 08/11/2026

Demande de Hafiz : « on doit pouvoir fixer des temps de repos lorsqu'on crée le
programme et lorsqu'on termine une série le temps de repos s'active, et l'ordre
des exercices doit être pris en compte, et aussi on peut fixer l'effort, le RIR
par exemple. De plus, enlève la partie qui mentionnait faire progresser les
reps, séries ou le poids. »

### Côté serveur : deux colonnes facultatives

`repos_secondes` (0 à 900) et `rir_cible` (0 à 10) sur `programme_exercices`
(migration additive, NULL = pas fixé), dans `ExerciceProgramme` et donc partout
où un programme est écrit : programme isolé, cycle, ajout de séance, édition,
programmes partagés. **0 est une vraie valeur** des deux côtés (repos 0 =
enchaîner, RIR 0 = jusqu'à l'échec) : ne jamais écrire `|| null` dessus.
Tests : `backend/tests/test_api_repos_rir.py` (7 cas).

### Côté app : UNE forme de ligne pour les deux éditeurs

L'éditeur de séance et « Nouveau programme » avaient chacun leur ligne
d'exercice — l'un connaissait la fourchette de reps, l'autre non. Avec repos et
RIR en plus, deux copies auraient divergé : `src/logic/lignesProgramme.js`
(forme + conversion, testée) et `src/components/LigneExerciceEditable.js`
(l'affichage : flèches ▲▼, numéro, nom, croix ; puis SÉRIES / REPS / → MAX /
REPOS / RIR, chacun avec son libellé). Le repos se tape « 90 » ou « 1:30 » ;
vide = 1:30 par défaut (le champ affiche « — », pas « 1:30 », sinon on croit
qu'une valeur est réglée — vu à l'écran).

### Le minuteur de repos (`src/components/MinuteurRepos.js`)

- « + Série » le lance tout seul, avec le repos de CET exercice (1:30 si non
  fixé, rien si 0). −15 / +15 / Passer.
- Posé PAR-DESSUS la page, en bas, au-dessus de la barre d'onglets : on le voit
  où qu'on ait fait défiler.
- Il mémorise l'INSTANT DE FIN (comme le chrono) : juste après une mise en
  veille, et gardé avec la séance en cours (`repos` dans `stockageSeance`).
  Un repos fini pendant que l'app était fermée ne revient pas.
- Fin du repos : « REPOS TERMINÉ / Go ! » + UNE vibration (`Vibration`).
- Téléphone posé écran éteint : l'app ne peut ni vibrer ni s'afficher. Quand
  elle passe en ARRIÈRE-PLAN, une notification locale est programmée à la fin
  du repos (famille `'repos'` dans notifications.js), annulée au retour (sinon
  bannière + vibration en double). Permission demandée au premier repos.
  ⚠️ NON VÉRIFIÉ sur téléphone (le web n'a ni notifications ni arrière-plan).

### L'ordre des exercices compte

- Les exercices sont numérotés partout (« 1. », « 2. »…) : éditeur, séance,
  séances déroulées de « Mes programmes ».
- Le minuteur annonce la PROCHAINE ÉTAPE dans l'ordre (`prochaineEtape`,
  `src/logic/repos.js`) : on reste sur l'exercice tant que ses séries prévues
  ne sont pas faites, puis le PREMIER exercice de la liste qui en a encore — un
  exercice sauté plus haut repasse donc avant ceux d'en dessous.

### ⚠️ LE PIÈGE TROUVÉ À L'ÉCRAN : un déplacement pris pour trois renommages

`detecterRenommages` comparait les noms POSITION PAR POSITION. Dès qu'on a pu
réordonner, monter « Dips » de deux crans a fait proposer « élévations → Dips,
face pull → élévations, Dips → face pull » — et « Renommer partout » aurait
réécrit l'historique de trois exercices à tort. La règle compare maintenant des
ENSEMBLES (un nom disparu ↔ un nom apparu) et vit dans lignesProgramme.js,
testée ; l'ancienne règle fait rougir le harnais.

### Les puces « Faire progresser » sont retirées

Plus de puces sous l'exercice, plus de lecture des réglages enregistrés : les
suggestions suivent toutes la double progression (reps puis charge). Les
endpoints `/progressions-exercices` restent côté serveur, plus rien ne les
appelle (même choix que la validation sans preuve du 01/09/2026).

### Vérifié

Tests : `test_repos.py` + `harnais/harnais_repos.mjs` (~65 cas : durées, minuteur,
prochaine étape, lignes, déplacement, renommage vs déplacement, données
abîmées) et `test_api_repos_rir.py`. **7 mutations vues échouer**, chacune sur
son cas. Suite complète : **368 tests, tous OK.**
Navigateur (backend local, `SondeTest`, 420 puis 360 px) : repos 2:30 + RIR 2
et Dips monté en 2e enregistrés en base ; en séance, « 1. developpe couche /
Repos 2:30 · RIR 2 visé » ; 4 séries → « Prochain : Dips — série 1 », repos de
Dips à 1:00 ; −15 jusqu'à la fin → « REPOS TERMINÉ », une seule vibration ;
rechargement → repos repris au bon endroit ; un déplacement seul ne propose
plus de renommage ; « Nouveau programme » enregistre ordre, repos 3:00 et RIR 1.
Aucun débordement à 360 px, boutons du minuteur à 44 px, zéro erreur console.
⚠️ Demande un NOUVEL APK (et le serveur déployé avant, pour les colonnes).

## « Historique & records » devient « Progrès » : stats et graphiques — 08/11/2026

Demande de Hafiz : « au niveau de historique et records on devrait renommer ça
en progrès, il va regrouper les statistiques avec aussi la possibilité de voir
les performances sous forme de graphique ».

- Le raccourci de l'accueil s'appelle « Progrès » (icône `perfs`), et l'écran
  regroupe, de haut en bas : 4 CHIFFRES CLÉS (jours entraînés, moyenne par
  semaine sur les 8 dernières semaines terminées, semaines d'affilée, volume
  du mois), l'ACTIVITÉ des 12 dernières semaines (barres), la COURBE d'un
  exercice, puis « Mes records » et l'« Historique des séances » d'avant.
- La clé de vue reste `'historique'` : nom interne, le changer aurait touché le
  retour Android, la place de défilement et le détail d'une séance pour rien.
- AUCUN appel serveur : tout vient des séances déjà chargées
  (`src/logic/progres.js`, testé par `test_progres.py` +
  `harnais/harnais_progres.mjs`). Même parti pris que les records et le volume.

### Les règles de calcul (à connaître)

- Une SÉANCE = un JOUR entraîné (deux séances le même jour comptent pour une),
  comme le compteur du Profil et les défis.
- La courbe met UN POINT PAR JOUR : la meilleure charge, le meilleur 1RM estimé
  (formule d'Epley, poids × (1 + reps/30) — une tendance, l'écran le dit) ou le
  volume (Σ charge × reps). Exercice au POIDS DU CORPS (aucune charge jamais
  notée) : les mesures passent sur les répétitions, sinon la courbe serait une
  ligne plate à 0.
- Les semaines se calculent en UTC (`lundiISO`) : ni fuseau ni changement
  d'heure, comme le bloc du 06/10/2026.
- Semaines d'affilée : la semaine EN COURS encore vide ne casse pas la série
  (elle n'est pas finie).

### Les graphiques (`src/components/GraphiquesProgres.js`)

- react-native-svg (aucune dépendance ajoutée), une seule série par graphique,
  donc une seule couleur (l'or) et pas de légende. Traits de 2 px, points de
  8 px, grille discrète, barres arrondies en haut seulement.
- Pas un chiffre sur chaque point : on TOUCHE un point ou une barre pour le
  lire au-dessus du graphique (le plus récent par défaut). Chaque point a une
  zone de toucher qui va jusqu'au milieu de ses voisins : le plus proche gagne,
  sans chevauchement.
- Les points sont placés selon le VRAI CALENDRIER : un premier jet les espaçait
  régulièrement, et trois semaines de pause prenaient la même place qu'un jour.
- ⚠️ LA LARGEUR PART D'UNE ESTIMATION : le dessin a besoin de sa largeur, mesurée
  par `onLayout`. Dans le volet de test, après un rechargement, la mesure n'est
  jamais arrivée et les deux graphiques restaient VIDES. On part donc de la
  colonne de lecture moins les marges (tombée pile sur la vraie largeur à
  360 px), et la mesure corrige ensuite.
- Toucher un RECORD affiche sa courbe (toujours sans rien renommer, voir
  09/09/2026).

### Vérifié

31 cas dans le harnais, **5 mutations vues échouer** (fusion par jour, 1RM du
jour, bascule poids du corps, moyenne sur les semaines terminées, calcul du
lundi). Suite complète : **369 tests, tous OK.**
Navigateur (backend local, `SondeTest`, 400 puis 360 px) : chiffres clés,
barres et courbe affichés ; changer d'exercice, de mesure, passer à un
exercice au poids du corps (puces « Reps max / Reps totales ») et toucher un
record mettent bien la courbe à jour ; aucun débordement, zéro erreur console.

## L'écran de connexion passe à la DA — 08/11/2026

Demande de Hafiz : « la page de création du compte doit correspondre à la DA ».
`src/screens/ConnexionScreen.js` était resté dans l'ancienne palette (bouton et
onglet actif en CYAN, libellés en casse normale). Seule l'APPARENCE change : la
validation, les appels serveur et le code de secours sont identiques.

- Fond quasi noir avec une LUEUR DORÉE en dégradé radial derrière le logo,
  logo de l'app (`assets/logo-connexion.png`), slogan « FIGHT FOR IT » entre
  deux losanges.
- Sélecteur Se connecter / Créer un compte en CAPSULE, comme la barre d'onglets.
- Carte avec un titre à mot en or (« CONTENT DE TE REVOIR », « REJOINS
  L'ARÈNE », « MOT DE PASSE OUBLIÉ »), libellés en petites capitales espacées,
  grand bouton OR plein. Le code de secours s'affiche dans un cadre or.
- Colonne bornée à 420 px et centrée sur grand écran.
- ⚠️ LE LOGO : `icon.png` pèse 1,4 Mo — trop lourd pour un logo affiché à
  104 px (il serait embarqué dans le site et l'APK). `scripts/generer_icone.py`
  fabrique désormais aussi `logo-connexion.png` (240 px, 32 ko).
- ⚠️ ÉCARTÉ : un premier jet reprenait l'illustration de l'écran de chargement
  en fond. Elle contient déjà un grand logo PEINT, et le logo de l'écran se
  posait dessus (deux logos superposés, décalés différemment selon le format
  d'écran). Le fond uni ne dépend d'aucun format.
- RESTER CONNECTÉ : Hafiz a remarqué qu'il n'avait pas à retaper ses
  identifiants. C'est le comportement voulu depuis le 20/07/2026 (jeton gardé
  dans AsyncStorage, effacé par « Se déconnecter »). Options proposées
  (expiration après 30 jours, mot de passe à chaque ouverture, case « Rester
  connecté ») : il a choisi de GARDER le comportement actuel.

Vérifié dans le navigateur (390 px, serveur local) : connexion, création de
compte avec message d'erreur, écran « Compte créé » après une vraie inscription
d'un compte de test local ; cibles tactiles de 42 à 52 px, aucun débordement,
zéro erreur console. Suite : 369 tests, OK.

## Les Paramètres : un rouage flottant sur le Profil — 08/11/2026

Demande de Hafiz : « au niveau du profil on va ajouter un petit onglet flottant
en haut à droite qui fera office de paramètres ; on va y intégrer la partie
sécurité du compte ainsi que la déconnexion. On aura la partie compte, une
partie préférences, une partie notifications. »

- Un ROUAGE flottant (`IconeReglages`, nouvelle icône) en haut à droite du
  Profil, posé PAR-DESSUS la page : il reste visible quand on fait défiler.
  L'en-tête de marque porte une `marginRight` pour que le badge « SÉRIE » se
  range à sa gauche. ⚠️ Premier dessin rejeté à l'écran : des traits détachés
  autour d'un anneau se lisaient comme un SOLEIL — c'est maintenant un contour
  d'engrenage d'un seul trait.
- `src/components/Parametres.js` recouvre l'écran (retour Android = fermer ;
  `actif` est désormais passé au Profil par App.js) :
  - **COMPTE** : pseudo, sexe, poids et catégorie ; « Ma salle de gym » (mène à
    l'onglet Clan, où elle se change) ; la SÉCURITÉ (changer le mot de passe,
    regénérer le code de secours) et la DÉCONNEXION, toutes deux DÉMÉNAGÉES du
    bas du Profil. La déconnexion se confirme désormais en deux temps.
  - **PRÉFÉRENCES** : le repos par défaut du minuteur (0:45 → 3:00, utilisé
    quand le programme n'en fixe pas) et la vibration de fin de repos.
  - **NOTIFICATIONS** : le rappel d'entraînement et le point hebdo, DÉMÉNAGÉS de
    l'écran « Suivi & objectifs » de l'Entraînement, et la notification de fin
    de repos. Sur le web, une phrase dit qu'elles se règlent sur téléphone.
- `src/reglages.js` lit et écrit ces réglages (AsyncStorage, réglages DE CE
  TÉLÉPHONE, rien au serveur). Les deux rappels gardent leurs anciennes clés
  (`fitnessRoyale.rappel`, `fitnessRoyale.rappelSuivi`) : un rappel déjà réglé
  n'est pas perdu. La forme valide de chaque réglage est dans
  `src/logic/reglages.js`, testée (`test_reglages.py`) : une mémoire abîmée
  redevient un réglage valide, champ par champ.
- Les préférences s'appliquent TOUT DE SUITE : l'Entraînement s'y abonne
  (`ecouterPreferences`), sans relancer l'app.
- ⚠️ LE POINT HEBDO ET SES CHIFFRES : son message (« Pectoraux 8/12 ») ne peut
  être calculé que par l'Entraînement. Activé depuis les Paramètres, il part
  avec un message générique ; l'Entraînement le reprogramme dès que son résumé
  CHANGE (`resumeSuivi` + `reprogrammerRappelSuivi`), au chargement comme après
  une séance. L'ancien `rafraichirRappelSuivi` a disparu.
- Le panneau Mode test (admin) reste dans le Profil.

### ⚠️ INCIDENT : un compte de test créé sur le serveur EN LIGNE

En vérifiant l'écran de connexion, un compte « DA-Test-96271 » (n°15) a été
créé sur la base Neon de PRODUCTION. CAUSE : `app.json` avait été remis sur
l'adresse Render PENDANT que l'app de test tournait — Metro relit `app.json`
en direct et a basculé l'app sur la production sans rien dire. L'écran de
connexion n'ayant pas besoin du serveur pour s'afficher, rien ne l'a signalé.
RÈGLE : **arrêter l'app de test (preview `web`) AVANT de remettre `apiUrl`** ;
et pour vérifier où part l'app, lire `performance.getEntriesByType('resource')`
(le panneau réseau du volet ne montrait que les appels locaux).
À SUPPRIMER par Hafiz dans l'éditeur SQL de Neon (toutes les tables liées
suivent en `ON DELETE CASCADE`) :
`DELETE FROM joueurs WHERE id = 15 AND pseudo = 'DA-Test-96271';`

### Vérifié

`test_reglages.py` + `harnais/harnais_reglages.mjs` (26 cas) ; **4 mutations
vues échouer**. Suite complète : **370 tests, OK.**
Navigateur (390 px, serveur local, appels vérifiés vers localhost) : rouage
visible sans chevaucher le badge ; Paramètres ouverts ; repos par défaut passé
à 2:00 et vibration coupée puis remise, enregistrés ; sécurité dépliée ;
déconnexion confirmée puis annulée (jeton intact) ; une séance libre lance
bien un repos de 2:00 sans relancer l'app ; l'écran Suivi n'a plus les cartes
de rappel et renvoie vers les Paramètres. Aucun débordement, cibles ≥ 44 px
(la ligne « Changer mon mot de passe » mesurait 28 px, corrigée).
⚠️ NON VÉRIFIÉ : les notifications elles-mêmes et le retour Android (web).

## Quitter l'onglet Entraînement se confirme — 08/11/2026

Demande de Hafiz : « on doit demander une confirmation pour sortir de l'onglet
entraînement ». Question posée : seulement pendant une séance, ou toujours ?
Réponse : **TOUJOURS**.

- La règle (`sortieAConfirmer`, src/logic/retour.js, testée) : vrai dès qu'on
  part de l'Entraînement vers un AUTRE onglet. Arriver sur l'Entraînement, ou
  passer entre deux autres onglets, ne demande rien.
- App.js fait passer TOUS les changements d'onglet par `changerOnglet` : la
  barre, le GLISSEMENT entre pages, le retour Android (qui ramenait au Profil)
  et les liens internes (`allerA`). Une seule porte d'entrée, sinon un chemin
  oublié contournerait la question.
- La fenêtre « QUITTER L'ENTRAÎNEMENT ? » : « RESTER » en or plein (le choix
  sûr), « QUITTER » discret. Si une séance est en cours, elle le dit : la séance
  n'est PAS perdue (elle reste dans l'onglet et en mémoire).
- ⚠️ LE GLISSEMENT : quand la question arrive, la page a DÉJÀ glissé vers
  l'onglet voisin. « Rester » (ou le retour Android) la ramène sur
  l'Entraînement (`annulerSortie`). Vérifié par un espion sur `scroll` : la
  page revient bien à sa position.

Vérifié dans le navigateur (390 px, serveur local) : Profil → Perfs → Entraîn.
sans question ; Entraîn. → Clan par la barre : question, « Rester » garde
l'Entraînement, « Quitter » ouvre le Clan ; glissement vers le Clan pendant
une séance libre : question avec le message « séance pas perdue », « Rester »
ramène la page. Mutation vue échouer. Suite : 370 tests, OK.
⚠️ NON VÉRIFIÉ : le retour Android (pas de geste retour dans le navigateur).

## Trois retours d'APK : titre des Perfs, calendrier lisible, « LE RESTE » — 08/11/2026

Trois captures de Hafiz (`icones/Screenshot_2026-11-08-*`).

1. **L'en-tête « Mes performances »** portait encore le badge PEINT du
   26/08/2026 (`assets/icones/perfs.png`, couronne et étoiles en couleurs),
   seul de son espèce au milieu des icônes dessinées au trait or. Il devient
   « MES PERFORMANCES » (mot en or) avec l'icône de l'onglet Perfs dans une
   pastille ronde, comme le rouage du Profil. Le fichier image reste dans le
   dépôt mais n'est plus chargé.
2. **Le calendrier**, « on ne voit pas bien prévu, fait et autres » :
   - la légende était collée au titre sur la même ligne et DÉBORDAIT de
     l'écran sur téléphone (« ! MANQU… » coupé). Elle a sa propre ligne, qui
     passe à la ligne si besoin, et chaque entrée montre un ÉCHANTILLON de case
     (Prévu, Fait, Manqué, Aujourd'hui) ;
   - l'état se voit sur TOUTE la case, plus seulement par un signe de 11 px :
     fond vert pour un jour fait, contour rouge pour un jour manqué ; le
     « prévu » est un vrai disque de 7 px (le « • » d'avant était un caractère,
     minuscule selon la police du téléphone). Aujourd'hui (or) et la sélection
     (bleu) passent par-dessus. Cases et légende partagent les MÊMES styles
     (`caseFaite`, `caseManquee`, `pointPrevu`) : la légende ne peut pas
     montrer autre chose que la grille.
3. **« LE RESTE »** au-dessus des trois raccourcis (Suivi, Nutrition, Progrès)
   est retiré (« ça ne fait pas pro ») ; un simple espace les détache du
   calendrier.

Vérifié dans le navigateur (390 px, serveur local, preview arrêtée AVANT de
remettre `apiUrl`) : titre des Perfs, légende sur une ligne sans débordement,
cases faites/manquées/prévues lisibles, plus de « LE RESTE ». 370 tests, OK.

## Barre d'onglets : le libellé reste dans sa pastille — 08/11/2026

Retour de Hafiz (capture du 08/11) : « le cercle flottant ne couvre pas
entièrement certains onglets comme Entraînement ».

- CAUSE : sur son téléphone, la TAILLE DE TEXTE DU SYSTÈME grossit les
  libellés ; « Entraîn. » et « Compét. » devenaient plus larges que leur case,
  et rien ne bornait leur largeur — ils débordaient de la pastille ronde.
  Invisible dans le navigateur de test, qui n'applique pas ce réglage.
- CORRECTIF (App.js) : le libellé est borné à sa case (`width: 100%`), rétrécit
  un peu s'il ne tient pas (`adjustsFontSizeToFit`, jamais sous 80 %), et ne
  suit le réglage de taille du téléphone que jusqu'à ×1,15
  (`maxFontSizeMultiplier`). La pastille devient un RECTANGLE ARRONDI qui
  couvre toute la case (un cercle laisse dépasser un libellé un peu long).
  Mesuré à 320 px : chaque libellé tient dans sa case (« Compét. » est
  légèrement tronqué sur le web à cette largeur extrême — le web ne sait pas
  réduire la police ; Android, si).

### ⚠️ BUG TROUVÉ EN CHEMIN : « Quitter l'entraînement ? » en y ARRIVANT

En vérifiant la barre, la question de sortie est apparue alors qu'on venait de
toucher « Entraîn. ». Mesuré : quand l'app fait glisser la page vers un onglet
éloigné, elle TRAVERSE les onglets du milieu ; une pause de plus de 120 ms
pendant ce glissement (371 ms enregistrés dans le volet de test) faisait croire
à `surDefilementPages` que le DOIGT s'était arrêté sur « Paliers » — donc
« on quitte l'Entraînement ». Ce défaut existait avant la confirmation (il
aurait pu activer un onglet intermédiaire), la confirmation l'a rendu visible.
CORRECTIF : `defilerVersPage` retient la destination de chaque défilement lancé
par l'app ; tant qu'elle n'est pas atteinte, les positions intermédiaires sont
ignorées. Un vrai glissement (`onScrollBeginDrag`) annule l'attente, sinon elle
expire après 1,5 s. Vérifié : 3 allers-retours Profil ↔ Entraînement sans
question à l'arrivée et avec la question au départ ; un glissement vers le Clan
demande toujours, et « Rester » demande bien le retour à la page 4 (espion sur
`scroll`).
⚠️ PIÈGE DE VÉRIFICATION, encore : volet masqué = défilements animés figés
(page restée à 0 alors que l'onglet actif avait changé). Et un script coupé à
45 s CONTINUE de tourner en arrière-plan : il a mélangé l'état d'un test
suivant. Recharger la page avant de refaire un test.

## Tableau du bloc : l'éditeur sous la ligne, et les séances faites — 10/11/2026

Deux demandes de Hafiz : « lorsqu'on veut modifier une ligne les champs se
retrouvent tout en bas » et « le tableau doit être connecté aux séances du
programme lorsqu'on active par exemple 4 semaines… si en ce moment on fait une
séance, elle se répercute sur le tableau correspondant à la semaine du
programme ».

### 1. L'éditeur d'une case s'ouvre SOUS la ligne touchée

Il s'affichait en bas du tableau, loin de la ligne : sur un programme de dix
exercices il fallait le chercher. Il vit maintenant dans la grille, juste sous
la ligne, pleine largeur ; toucher la même ligne le referme. Une marge basse
de 340 px est ajoutée tant qu'il est ouvert (même parade au clavier Android
que l'écran de séance, 02/09/2026).

### 2. Ce qui a été FAIT s'affiche sous ce qui était PRÉVU

- `realiseDuBloc(bloc, idsSeances, entrainements)` (`src/logic/bloc.js`) range
  les séances du programme faites pendant le bloc sous la MÊME clé que le plan
  (`cleCase(séance, exercice, semaine)`) : nombre de séries et MEILLEURE série
  (la plus lourde, puis la plus longue — la règle des records). Une séance faite
  deux fois la même semaine (Push lundi ET jeudi) donne deux entrées. Une
  séance libre ne compte pas : elle ne dit rien du plan de ce programme.
- `comparaisonAuPlan(fait, prevu)` : 'atteint' (charge ET reps ET séries au
  niveau du plan ; une charge plus lourde avec quelques reps de moins compte
  comme atteinte) ou 'manque'.
- À l'écran : sous chaque exercice de la semaine affichée, « Fait le mar.
  10 nov. : 3 × 8 à 105 kg » en vert, ou « … — en dessous du plan » en rouge.
  Les puces de semaine portent « faite » quand la semaine a été entraînée.
- Rien n'est stocké en plus : ce sont les séances déjà chargées. Une séance
  qu'on termine apparaît donc TOUT DE SUITE dans la semaine du bloc où elle a
  été faite. Rien ne s'affiche tant que le bloc n'est pas démarré : sans date
  de début, une séance n'appartient à aucune semaine.

### Vérifié

`harnais_bloc.mjs` : 15 cas de plus (rangement par semaine, meilleure série,
deux séances la même semaine, séance libre exclue, hors bloc, décharge,
programme complet à plusieurs séances, bloc non démarré, données abîmées, et la
comparaison au plan), joués sous les 3 fuseaux de `test_bloc.py`. **3 mutations
vues échouer.**
Navigateur (390 px, serveur LOCAL, données posées par l'API locale : bloc
« Push » démarré le lundi 9 novembre, séance du 10) : semaine 1 « en cours »,
« Fait le mar. 10 nov. : 3 × 8 à 105 kg » en vert sous le développé couché,
« 1 × 12 à 35 kg — en dessous du plan » en rouge sous le face pull ; toucher la
ligne du face pull ouvre l'éditeur JUSTE EN DESSOUS, pré-rempli (1 / 15 / 35) ;
reps passées à 12 → case enregistrée en base (`origine = manuel`), éditeur
refermé, et la ligne « Fait » repasse au vert.

## « Bloc NON démarré (Aborted) » + le badge Série retiré — 10/11/2026

Deux captures de Hafiz (`icones/Screenshot_2026-11-08-20-*`).

### 1. Démarrer un bloc échouait : 300 requêtes sur UNE connexion

Message vu sur l'APK : « Bloc NON démarré : le serveur n'a pas pu enregistrer
le plan (Aborted) ». « Aborted » = l'app a abandonné au bout de 12 s.
CAUSE : `definir_cibles_lot` empruntait bien UNE seule connexion (le test du
06/10 le vérifiait), mais faisait encore un DELETE + un INSERT PAR CASE. Or
c'est chaque REQUÊTE qui traverse le réseau vers Neon, pas seulement chaque
connexion. Son programme (5 séances, 5 colonnes) fait facilement 150 cases =
300 allers-retours. Mesuré en test : **307 requêtes pour 150 cases**.
- CORRECTIF (`basededonnees.py`) : un seul `INSERT … VALUES (…), (…) ON CONFLICT
  (programme_id, exercice, semaine) DO UPDATE` par paquet de 100 cases
  (SQLite 3.24+ et Postgres ; 800 paramètres, sous la vieille limite de 999).
  La contrainte UNIQUE de la table désigne la case. Une case envoyée deux fois
  dans le même lot est dédoublonnée en mémoire (la dernière gagne) — Postgres
  refuse qu'un même INSERT touche deux fois la même ligne. 150 cases = 2 requêtes.
- La règle des corrections manuelles protégées est inchangée (elles sont
  écartées avant l'écriture).
- ⚠️ LEÇON : compter les CONNEXIONS ne suffit pas, il faut aussi compter les
  REQUÊTES. Nouveau test `test_le_nombre_de_REQUETES_ne_depend_pas_du_nombre_de_cases`
  (compte les appels à `_ConnexionAdaptee.execute`), vu échouer sur l'ancien
  code (27 requêtes pour 10 cases, 307 pour 150). + un test « même case deux
  fois dans un lot ». C'est un correctif SERVEUR : il vaut pour l'APK déjà
  installé dès le déploiement.

### 2. Le message lui-même

- `src/api.js` traduit les erreurs RÉSEAU pour toute l'app : « Aborted »
  devient « la connexion est trop lente », « Failed to fetch » devient « pas
  de connexion internet » (libellés revus dans la foulée, voir la section
  suivante). Toujours SANS `status`, pour que la file des séances distingue
  encore « pas de réponse » de « le serveur a dit non ».
- Le message s'affichait au bas de « Mes programmes », hors de vue : le tableau
  reçoit maintenant `erreur` et l'affiche dans un cadre rouge juste sous le
  panneau du bloc. Il est effacé à l'ouverture du tableau et à chaque nouvel
  essai. Nouveau libellé : « Le bloc n'a pas démarré : … Rien n'a été changé,
  tu peux réessayer. »
- Vérifié dans le navigateur (serveur local, réseau du lot bloqué exprès) :
  le message apparaît sous le panneau ; réseau rétabli → « SEMAINE 1 SUR 4 »,
  8 cases en base, plus de message.

### 3. Le badge « SÉRIE » quitte l'en-tête du Profil

Il était collé au rouage des Paramètres. Retiré (il affichait de toute façon
toujours « 0 j » : la série de jours n'est pas suivie côté serveur, voir
« À faire »).

## Plus jamais le mot « serveur » à l'écran — 10/11/2026

Demande de Hafiz, en voyant « Bloc NON démarré : le serveur n'a pas pu
enregistrer le plan » : « ne parle pas de serveur dans un message d'erreur ni
partout ailleurs ». Pour la personne qui s'entraîne, il n'y a pas de serveur :
il y a une connexion internet, et des choses enregistrées ou non.

- **38 textes réécrits** (trouvés avec le parseur Babel, pas à l'œil — une
  recherche texte remontait 96 lignes, surtout des noms de variables
  `moiServeur` et des commentaires) :
  - « Changement NON enregistré côté serveur (…) » → « Changement NON
    enregistré (…) » (et pareil pour réglage, case, programme) ;
  - « Le serveur n'a pas pu supprimer « X » » → « « X » n'a pas pu être
    supprimé » ;
  - les erreurs réseau (`src/api.js`) : « la connexion est trop lente »,
    « pas de connexion internet », « Une erreur est survenue (code 500) » ;
  - la file des séances : « Enregistrement de N séances… », « L'app n'a pas
    pu enregistrer N séances », « (la connexion était trop lente) » ;
  - l'écran de démarrage : « CONNEXION… », « CONNEXION EN COURS… » + « Première
    connexion de la journée — jusqu'à 1 minute », et en cas d'échec
    « CONNEXION IMPOSSIBLE » + « Fitness Royale a besoin d'internet ».
    L'ADRESSE APPELÉE n'y est plus affichée (c'était un outil de diagnostic,
    donc du vocabulaire de développeur) — en développement : `api.adresseServeur()`
    ou le panneau réseau du navigateur. Sur une coupure réseau, le message ne
    répète plus le détail entre parenthèses ; une vraie réponse d'erreur
    (avec un code) le garde ;
  - le bandeau d'un compte vide de l'Entraînement : « Aucune séance ni
    programme enregistré pour l'instant sur le compte « X » (n°N) ».
- **Côté backend**, deux messages renvoyés tels quels à l'app : « Vidéo
  introuvable : elle a peut-être déjà été jugée » et « L'analyse des repas en
  photo n'est pas encore disponible ».
- **VERROU** : `backend/tests/test_pas_de_serveur_a_l_ecran.py` — l'app via
  `harnais/textes_affiches.cjs` (parseur Babel : chaînes, gabarits, texte JSX,
  jamais les commentaires ni les noms de variables), le backend via `ast`
  (toutes les chaînes sauf les docstrings). Vu ÉCHOUER sur un « côté serveur »
  remis dans un écran et dans main.py. Le harnais accepte n'importe quel motif
  (`node textes_affiches.cjs <racine> <motif>`) : réutilisable le jour où un
  autre mot doit disparaître.
- Les commentaires, les noms de fonctions (`reveillerServeur`…) et ce fichier
  CLAUDE.md gardent le mot : c'est le vocabulaire du code, pas de l'écran.
- Vérifié dans le navigateur (app locale, aucun serveur lancé) : l'écran
  affiche « CONNEXION IMPOSSIBLE / Impossible de se connecter. Vérifie ta
  connexion internet, puis réessaie… ».

## La durée réelle d'une séance : historique + durée moyenne — 10/11/2026

Demande de Hafiz : « au niveau de l'historique on peut ajouter la durée de la
séance, et au niveau des stats on ajoute la durée moyenne des séances ».

### D'où vient la durée

Le CHRONO de séance (08/11/2026) donnait le DÉBUT. Restait la FIN, et ce
n'est PAS le moment où l'on touche « Terminer » : une séance oubliée ouverte et
terminée le lendemain durerait 12 heures (le risque noté le 08/11 dans
« À faire »). `dureeReelleMinutes(debut, series, maintenant)`
(`src/logic/seanceLibre.js`, testée) :
- chaque série retient son `instant` (en plus de son `jour`), et la fin
  retenue est la DERNIÈRE SÉRIE NOTÉE + 10 min de marge (dernière récup,
  rangement) — ou l'instant réel si l'on termine avant la fin de cette marge ;
- PAS DE MESURE (null) si le chrono n'a pas de départ, si aucune série ne porte
  d'instant (séance d'avant ce correctif), ou si le résultat dépasse 5 h (séance
  reprise le lendemain). On n'invente pas : mieux vaut pas de durée qu'une
  fausse.
- `instant`, comme `jour`, ne part jamais tel quel au serveur
  (`seriesSansJour` le retire) : la durée part À PART, dans `duree_minutes`.

### Côté serveur

- Colonne `duree_minutes` sur `entrainements` (migration additive, NULL pour
  les séances d'avant), champ facultatif `duree_minutes` (1 à 300) sur
  `POST /joueurs/{id}/entrainements`, relu par `SELECT *`.
- ⚠️ ELLE PRIME SUR L'ESTIMATION pour la séance du jour (≈3 min par série,
  `seances.py`), donc pour le compteur du Profil ET le défi du jour (≥ 30 min).
  Conséquence voulue mais à connaître : une séance courte chronométrée à
  18 min ne valide plus le défi du jour, alors que l'estimation lui aurait
  donné 20 min minimum. L'estimation reste le repli quand rien n'est mesuré.
- La file d'attente du téléphone envoie aussi la durée (`seance.duree_minutes`).

### À l'écran (Entraînement → Progrès)

- Historique : « Push · 3 exercices · 8 séries · 52 min », et le détail d'une
  séance « mardi 10 novembre · 52 min ». Format `dureeSeanceLisible`
  (`src/logic/progres.js`) : « 47 min », « 1 h 05 », jamais « 0 min ».
- Une 5e tuile « DURÉE MOYENNE » : moyenne des séances CHRONOMÉTRÉES seulement
  (une séance d'avant le chrono n'a pas de durée, la compter pour 0 ferait
  mentir la moyenne), avec « sur N séances chronométrées » dessous, ou « — /
  mesurée à ta prochaine séance » s'il n'y en a encore aucune.
- ⚠️ LES SÉANCES D'AVANT LE 10/11/2026 N'ONT PAS DE DURÉE : leur ligne
  d'historique reste sans minutes. Pas de saisie à la main pour l'instant.

### Vérifié

Tests : `test_api_duree_seance.py` (7 cas : rangée et relue, absente → null,
prime pour la séance du jour, sinon estimation, deux séances additionnées,
valeurs absurdes refusées, renvoi qui ne double pas les minutes) ; harnais
`seance_libre` (+10 cas : oubliée la nuit → dernière série + 10 min, reprise le
lendemain → null, désordre, données abîmées), `progres` (+6), `date_seance`
(+1). **4 mutations vues échouer** (fin = « Terminer », moyenne qui compte les
séances sans durée, `instant` envoyé au serveur, durée mesurée ignorée par le
serveur). Suite complète : **381 tests, tous OK.**
Navigateur (390 px, serveur LOCAL) : séance libre de 2 séries, départ reculé de
52 min dans la mémoire, dernière série il y a 2 min → l'app envoie
`duree_minutes: 52` et des séries sans `jour` ni `instant` ; historique
« Séance libre · … · 52 min » et « Push · … · 47 min », détail « mardi
10 novembre · 52 min », tuile « DURÉE MOYENNE 50 min — sur 2 séances
chronométrées ». Zéro erreur console.

## Nutrition : glucides et lipides à égalité avec calories et protéines — 11/11/2026

Demande de Hafiz : « dans la nutrition, ajoute aussi les glucides et les
lipides ». Les repas les ENREGISTRAIENT déjà (l'analyse photo les estime, la
table `repas` les garde depuis le 18/09/2026), mais l'écran ne les montrait
qu'en petit texte gris, sans objectif ni barre.

- **Côté serveur** : colonnes `glucides` et `lipides` sur `objectifs_nutrition`
  (migration additive juste après la création de la table, NULL = pas
  d'objectif), champs facultatifs dans `ObjectifsNutrition` (glucides 0-1000 g,
  lipides 0-500 g). `GET/PUT /joueurs/{id}/objectifs-nutrition` et le journal
  du jour renvoient désormais les QUATRE objectifs.
- **Côté écran** (`CarteNutrition.js`) :
  - le bilan du jour affiche quatre lignes de même forme (`LigneMacro`, table
    `MACROS`) : pastille de couleur, nom, « mangé / objectif », et une barre dès
    qu'un objectif est fixé. Sans objectif, la ligne montre quand même ce qui a
    été mangé ;
  - le formulaire d'objectif a quatre champs avec un LIBELLÉ chacun (un
    placeholder disparaît dès qu'on tape) ;
  - la saisie « À la main » prend aussi glucides et lipides ;
  - le total du brouillon d'une photo affiche G et L.
- Couleurs : calories en or, protéines en bleu (inchangé), glucides en violet et
  lipides en orangé — deux nouvelles clés `colors.macroGlucides` /
  `colors.macroLipides` dans `src/theme.js`. Ce sont des DONNÉES, jamais des
  boutons.
- Tests : `test_api_nutrition.py` (objectifs : les quatre valeurs relues,
  valeurs absurdes refusées en 422). Suite complète : **381 tests, tous OK.**
- Vérifié dans le navigateur (390 px, serveur LOCAL) : objectifs 2400 / 160 /
  280 / 75 enregistrés en base ; repas « Riz poulet » saisi à la main
  (650 kcal, 45 / 80 / 15 g) → quatre barres remplies (650 / 2400 kcal,
  45 / 160 g, 80 / 280 g, 15 / 75 g) et la ligne du journal « P 45 g · G 80 g ·
  L 15 g ». Aucun débordement, zéro erreur console.

## Séance : retirer un exercice + noter le RIR ressenti — 11/11/2026

Demande de Hafiz : « supprimer un exercice pendant la séance libre et pouvoir
noter l'effort ressenti pendant la série via le RIR ».

### Retirer un exercice de la séance

- Une croix ronde (40 px + `hitSlop`) à droite du nom de chaque exercice, dans
  l'écran de séance — séance libre ET séance d'un programme.
- Exercice SANS série notée : retiré tout de suite (rien à perdre). AVEC des
  séries : question en deux temps (`ConfirmationSuppression`, « Retirer « X » de
  la séance ? Sa série notée sera effacée. ») — sur un programme, elle précise
  que le programme, lui, ne change pas.
- `retirerExerciceDeSeance` retire l'exercice, ses séries, ses champs de saisie
  et une édition de série en cours. La séance en cours étant mémorisée à chaque
  changement, le retrait survit à une relance de l'app.

### Le RIR ressenti, série par série

- RIR = les reps qu'on avait encore en réserve (0 = jusqu'à l'échec). À NE PAS
  CONFONDRE avec `rir_cible` du programme (l'effort VISÉ, 08/11/2026) : celui-ci
  est l'effort RESSENTI, noté après coup.
- Serveur : colonne `rir` sur `series_journal` (migration additive, NULL = pas
  noté), champ facultatif `rir` (0 à 10) dans `SerieLoggee`, inséré par
  `enregistrer_entrainement_complet` et relu dans l'historique.
  **0 est une vraie valeur** (test dédié).
- App : une 3e case « RIR » à côté de RÉPÉTITIONS et CHARGE (« — » si vide), une
  ligne d'aide sous le PREMIER exercice seulement, et la série s'affiche
  « 100 kg × 8 reps · RIR 2 » pendant la séance ET dans le détail d'une séance
  passée (`libelleSerie`, une seule définition). Modifiable en touchant la série.
- Le RIR est VIDÉ après chaque série, contrairement aux reps et à la charge
  (gardées depuis le 02/09/2026) : l'effort change d'une série à l'autre, le
  garder ferait noter une valeur qu'on n'a pas ressentie.
- `lireRirSaisi` (`src/logic/seanceLibre.js`) : vide → `null` (pas noté), entier
  0-10 → nombre, tout le reste → `undefined` (refusé). Elle sert à la saisie, à
  la modification ET à l'envoi (`terminerSeance`), qui ne peuvent donc pas
  diverger.
- Rien n'utilise encore le RIR pour CALCULER (suggestion de charge, stats) :
  il est noté et relu, c'est tout. Piste si besoin : ne monter la charge que si
  le RIR des dernières séries le permet.

### Au passage : une saisie refusée se voit enfin

« Entre des reps et un poids valides » partait dans le message d'erreur GÉNÉRAL,
tout en bas de l'écran de séance — caché sous le minuteur de repos et la barre
d'onglets (mesuré : y = 736 sur 800). Les deux refus de saisie (reps/poids, RIR)
s'affichent maintenant DANS la carte de l'exercice, sous ses champs
(`erreurSaisie`).

### Vérifié

`test_api_rir_serie.py` (4 cas : rangé et relu, facultatif, 0 gardé, -1/11 →
422) ; harnais `seance_libre` (+11 cas) — **2 mutations vues échouer** (RIR 11
accepté, RIR non affiché). Suite complète : **385 tests, tous OK.**
Navigateur (390 px, serveur LOCAL, `SondeTest`) : Curl sans série retiré d'un
coup ; Squat et Dips avec séries → question, Dips retiré après « Oui, retirer » ;
RIR 12 refusé avec le message sous les champs de Curl ; séries « RIR 2 » et
« RIR 0 » puis la 2e modifiée en « RIR 1 » ; « Terminer » envoie seulement
Squat avec `rir: 2` et `rir: 1`, relus en base et affichés dans le détail de
l'historique. Zéro erreur console. ⚠️ Demande un NOUVEL APK (et le serveur
déployé avant, pour la colonne).

⚠️ INCIDENT DE MÉTHODE : une passe de mutation a fini par `git checkout` sur
`seanceLibre.js`, qui portait des changements NON COMMITÉS — les deux nouvelles
fonctions ont été effacées, puis restaurées depuis la copie faite avant la
mutation. Pour restaurer après une mutation : la COPIE, jamais `git checkout`
tant que le fichier a du travail en cours.

## Nutrition : naviguer de jour en jour + un JOURNAL des 30 derniers jours — 12/11/2026

Retour de Hafiz : « on ne peut toujours pas noter les glucides et les lipides à la main ni
même fixer les objectifs, et il faut un log pour la nutrition ».

- ⚠️ LA PREMIÈRE MOITIÉ N'ÉTAIT PAS UN BUG : la mise à jour glucides/lipides (commit du
  11/11/2026) était commitée mais PAS POUSSÉE — le site web et l'APK tournaient donc sur
  l'ancienne version. Le code marchait (vérifié le 11/11). LEÇON : quand Hafiz dit « toujours
  pas », vérifier d'abord `git log origin/master..HEAD` avant de chercher un bug.
- La saisie « À la main » porte maintenant un LIBELLÉ par champ (NOM, CALORIES, PROTÉINES,
  GLUCIDES, LIPIDES), comme les objectifs : avec des placeholders seuls, on ne voyait plus quel
  champ était lequel dès qu'on tapait. « Seuls le nom et les calories sont obligatoires. »
  Le lien d'objectifs dit enfin ce qu'il règle (« Fixer mes objectifs (calories, protéines,
  glucides, lipides) »).

### Le jour affiché se choisit (< jour >)

- La carte n'est plus figée sur aujourd'hui : flèches de 44 px pour reculer d'un jour (jamais
  dans le futur, la flèche droite s'éteint sur aujourd'hui), « Revenir à aujourd'hui ».
- Sur un jour passé on peut AJOUTER (photo ou à la main) ou RETIRER un repas : le repas part
  avec la date du jour AFFICHÉ (`date: jour` dans `ajouterAuJournal`) — c'est ce qui permet de
  noter un repas oublié la veille.
- Changer de jour vide ce qui était en cours (brouillon photo, saisie, suppression armée) :
  sinon un repas commencé pour lundi partirait sur mardi.
- Le titre « Nutrition » de la carte a disparu (doublon de l'en-tête de l'écran) : c'est le
  JOUR qui titre la carte.

### Le journal (`GET /joueurs/{id}/nutrition/historique?jours=30&jusqu_au=AAAA-MM-JJ`)

- Serveur : `db.bilans_nutrition` — UNE requête `GROUP BY date` (somme des kcal et macros,
  nombre de repas), quel que soit le nombre de jours. Fenêtre de 1 à 90 jours (400 sinon),
  bornes incluses ; `jusqu_au` = le jour LOCAL du téléphone. Un jour sans repas n'a pas de
  ligne. Réservé au propriétaire.
- Écran : une carte « Journal » sous la carte du jour — la MOYENNE des jours notés, puis une
  ligne par jour (du plus récent au plus ancien) : date, nombre de repas, kcal / objectif avec
  barre, badge « Objectif tenu » (±10 %) / « Sous l'objectif » / « Au-dessus », et P · G · L.
  Toucher un jour l'affiche dans la carte du haut et REMONTE l'écran (`onRemonter`, qui
  appelle `scrollTo` sur le ScrollView de la vue Nutrition — EntrainementScreen combine la ref
  de `usePlaceDefilement` avec la sienne).
- Les calculs vivent dans `src/logic/nutrition.js` (testés) :
  - `decalerJour(iso, n)` en UTC (ni fuseau ni changement d'heure, comme le bloc) ;
  - `moyennesNutrition(jours)` : moyenne des jours NOTÉS seulement — un jour sans repas n'est
    pas un jour à 0 kcal (même règle que la durée moyenne des séances, 10/11/2026) ;
  - `etatDuJour(kcal, objectif)` avec `TOLERANCE_OBJECTIF = 0.1`.
- Le jour affiché et le journal sont chargés ensemble en `Promise.allSettled` : l'un peut
  s'afficher si l'autre échoue (leçon du 16/09/2026). Ajouter/supprimer recharge les deux.
- L'objectif utilisé pour les badges est l'objectif ACTUEL (un seul objectif est stocké, pas
  d'historique d'objectifs) : changer son objectif reteinte tout le journal.

### Vérifié

`test_api_historique_nutrition.py` (6 cas : totaux par jour, fenêtre et bornes, compte vide,
vie privée 403/401, bornes absurdes 400, UNE seule requête pour 1 ou 30 repas) + 7 cas dans
`harnais_nutrition.mjs`. **4 mutations vues échouer** (moyenne qui compte les jours vides,
tolérance haute retirée, décalage de date faux, borne de début exclue). Suite complète :
**391 tests, tous OK.**
Navigateur (390 px, serveur LOCAL, `SondeTest`) : le journal affiche « Hier · 3 repas ·
2750 / 2400 kcal · Au-dessus », « Lundi 9 novembre · 900 · Sous l'objectif », moyenne 2150 ;
◀ ouvre hier avec ses 3 repas ; « Shaker whey » ajouté à la main sur hier → enregistré au
11/11 en base, hier passe à 4 repas / 2970 kcal et la moyenne à 2223 ; toucher « Lundi 9
novembre » l'affiche en haut et remonte l'écran (532 → 0). Aucun débordement, zéro erreur
console.
⚠️ PIÈGE DE VÉRIFICATION : `curl` dans Git Bash abîme les accents d'un corps JSON (« There
was an error parsing the body ») — pas un bug du serveur : le même repas envoyé en vrai UTF-8
(Python) passe. Poser les données de test avec Python, pas curl.

## Réveil gratuit du serveur (GitHub Actions) — 13/11/2026

Point 1b de la révision complète du 12/11/2026 : le serveur Render gratuit S'ENDORT après
15 min sans requête. Mesuré ce jour-là : **44 s** pour le réveiller. Et son disque est vidé à
chaque mise en veille, ce qui effaçait les vidéos de preuve en attente de vote.

- `.github/workflows/reveil-serveur.yml` : un robot GitHub Actions appelle
  `https://fitnessroyale.onrender.com/sante` toutes les 5 minutes (`3-58/5 * * * *`, décalé des
  heures rondes où GitHub saute des passages). Aussi déclenchable à la main (onglet Actions →
  « Réveil du serveur » → Run workflow).
- GRATUIT, SANS COMPTE À CRÉER : le dépôt est PUBLIC (vérifié : l'API GitHub répond sans
  connexion), et GitHub Actions est illimité pour un dépôt public. ⚠️ Si le dépôt passe un jour
  en PRIVÉ, ce robot consommerait ~8 600 minutes/mois, bien au-delà des 2 000 gratuites — il
  faudrait alors passer à un service externe (cron-job.org, UptimeRobot).
- ⚠️ `/sante` ET PAS `/sante-base`, exprès : `/sante` ne touche pas la base. Render reste
  éveillé, mais Neon peut continuer à s'endormir quand personne n'utilise l'app — une base tenue
  éveillée 24 h/24 dépasserait le quota de calcul gratuit de Neon. Son réveil ne coûte que 1 à
  4 s (et la réserve de connexions vérifie déjà chaque connexion avant de la prêter, voir le bug
  du 23/09/2026).
- Le robot ne fait JAMAIS échouer son exécution (il affiche seulement le code de réponse) : un
  échec enverrait un e-mail toutes les 5 minutes pendant une panne.
- Heures Render : un service éveillé en permanence consomme ~744 h sur les 750 h gratuites par
  mois. ⚠️ Un DEUXIÈME service web Render ferait dépasser ce quota (le Static Site du site web
  n'en consomme pas).
- LIMITES CONNUES :
  - GitHub peut retarder ou sauter des passages planifiés en période de charge : un réveil
    lent reste possible de temps en temps. L'écran « Connexion en cours… » de l'app reste donc
    en place.
  - GitHub DÉSACTIVE un workflow planifié après 60 jours sans activité sur un dépôt public. Un
    simple commit le maintient ; sinon, le réactiver dans l'onglet Actions.
  - Les vidéos en attente restent perdues à chaque REDÉPLOIEMENT (chaque `git push`). Le risque
    baisse beaucoup (plus de mise en veille), il ne disparaît pas — le vrai correctif reste un
    stockage externe (voir « Hébergement gratuit : Render + Neon »).

## Le poids de corps se modifie — 13/11/2026

Point 1c de la révision complète du 12/11/2026 : le poids était fixé à l'INSCRIPTION, pour
toujours — aucun écran ni aucune route ne permettait de le changer. Or c'est lui qui range le
joueur dans sa CATÉGORIE DE POIDS au classement : passé de 78 à 82 kg, on restait en -80 kg.

- Serveur : `PUT /joueurs/{id}/poids` (`PoidsJoueur`, mêmes bornes qu'à l'inscription :
  strictement entre 30 et 300 kg), propriétaire uniquement, arrondi au dixième ;
  `db.changer_poids`. Renvoie le joueur, comme `PUT /salle`.
- App : Paramètres → Compte → « Mon poids de corps » (icône balance, ligne dépliable comme la
  sécurité). Le champ s'ouvre PRÉ-REMPLI avec le poids actuel, accepte la virgule (« 78,5 »),
  et annonce le changement de catégorie AVANT d'enregistrer (« Tu passeras de la catégorie
  -90 kg à la catégorie -80 kg »). Après l'enregistrement, `onCompteChange` (= `rafraichir`
  d'App.js, passé par le Profil) recharge le profil ET le classement : la catégorie suit tout de
  suite, sans attendre le rafraîchissement des 10 s.
- `lirePoidsSaisi` (`src/logic/classement.js`) lit la saisie avec les MÊMES règles que le
  serveur (bornes, arrondi) : l'écran refuse avant d'envoyer, avec un message clair.
- PAS d'historique des pesées pour l'instant : on remplace le poids, on ne le journalise pas
  (le suivi avec courbe est le point 6 de la révision, à faire séparément).
- LIMITES DE CATÉGORIE INCLUSES (même jour, accord de Hafiz) : « -80 kg » veut dire « jusqu'à
  80 kg INCLUS », comme en compétition. Avant, 80,0 kg exactement tombait en « -90 kg »
  (`poids < 80`). `categoriePoids` (classement.js) et `categorie_poids` (logique.py) passent
  tous deux à `<=` ; un cas de parité `limites_de_categorie_incluses` (60, 70, 80, 80,1, 90,
  90,1 kg) et `test_la_limite_de_categorie_est_incluse` le verrouillent. Mutation vue échouer
  d'un côté comme de l'autre. ⚠️ Un joueur pesant pile 60, 70, 80 ou 90 kg change donc de
  catégorie au classement (il descend d'une catégorie).
- Tests : `test_api_poids.py` (6 cas : changé et relu, catégorie du classement qui suit, arrondi,
  valeurs absurdes, poids d'un autre 403, sans connexion 401) + `test_poids.py` /
  `harnais/harnais_poids.mjs` (13 cas). 4 mutations vues échouer (bornes, virgule,
  propriétaire, arrondi).
- Vérifié dans le navigateur (390 px, serveur LOCAL) : « lourd » refusé avec le message ;
  « 78,5 » → aperçu « -90 kg à -80 kg », enregistré (78,5 côté serveur), la ligne d'identité et
  le résumé passent à « 78,5 kg · catégorie -80 kg ». Aucun débordement, bouton de 46 px, zéro
  erreur console.

## Bilan des duels réel + écran Entraînement en une demande — 13/11/2026

Deux demandes de Hafiz : « on passe à ce qui affiche toujours 0 » (point 2 de la
révision du 12/11/2026) et « l'écran Entraînement prend un certain temps pour se
charger ».

### Victoires / défaites : enfin comptées

- Le « BILAN COMPÉTITION » du Profil affichait TOUJOURS 0 / 0 / « — » : App.js
  posait `stats: {victoires: 0, defaites: 0}` en dur, rien ne comptait côté
  serveur. `/auth/moi` porte maintenant `stats`, recalculé à chaque lecture
  (`db.stats_duels`, deux requêtes, aucun compteur — même parti pris que l'XP) :
  duels EN LIGNE terminés (gagnant = moi → victoire, sinon défaite ; un duel pas
  fini ne compte pas) + duels EN DIRECT.
- ⚠️ LE DUEL EN DIRECT ÉTAIT UN FANTÔME : il n'existait que dans l'état React
  (`mesDuels`). Ses « +150 points » étaient ajoutés à l'écran puis EFFACÉS au
  rafraîchissement suivant (10 s plus tard, `rechargerDepuisServeur` relit les
  points du serveur), et le duel disparaissait à la fermeture de l'app.
  Nouvelle table `duels_direct` (joueur, adversaire en texte libre, gagne,
  recompense, rounds JSON, cree_le) et `POST /joueurs/{id}/duels-direct` :
  - le VAINQUEUR est recalculé par le serveur à partir des rounds (premier à 2
    rounds gagnés) ; un duel sans vainqueur → 422. L'app n'envoie que
    l'adversaire et les rounds ;
  - la récompense est fixée côté serveur (`RECOMPENSE_DUEL_DIRECT = 150`, la
    valeur qu'annonce l'écran) et créditée dans la même transaction ;
  - ⚠️ LIMITE ASSUMÉE : un duel en direct reste DÉCLARATIF (un seul téléphone,
    l'adversaire n'a pas de compte). On peut donc s'inventer des victoires et
    des points — les points ne servent qu'au départage, comme avant. Les duels
    en direct ne donnent PAS d'XP (`nb_duels_gagnes` ne compte que les duels en
    ligne, inchangé).
- L'écran du duel ATTEND la réponse du serveur avant de se fermer ; en cas
  d'échec il reste ouvert avec « Duel NON enregistré : … Réessaie. ».
- **Historique** (`GET /joueurs/{id}/historique-duels`, `db.historique_duels`) :
  mes duels en ligne ET en direct, du plus récent au plus ancien, déjà dans la
  forme de `CarteDuel`. Un duel en ligne est raconté DE MON CÔTÉ (mes reps,
  « choisi par toi / par lui »), seuls les rounds joués sont gardés, un duel en
  attente d'adversaire n'y figure pas. QUATRE requêtes sur UNE connexion quel
  que soit le nombre de duels. Colonne `cree_le` ajoutée à `duels` (migration
  additive) pour ranger les deux sortes ensemble ; les duels en ligne d'avant
  n'ont pas de date et passent en fin de liste.
- App.js : `mesDuels` vient du serveur (`chargerDuels`, à la connexion et à
  chaque `rafraichirMonProfil`, qui met aussi à jour `moiServeur` pour que le
  bilan suive sans attendre le tick des 10 s).
- La série de jours (`serieJours`) n'est toujours pas calculée : elle n'est plus
  affichée nulle part depuis le retrait du badge (10/11/2026).

### L'écran Entraînement en UNE demande

- MESURÉ sur le serveur en ligne : `/sante` (sans base) ~1 s, `/sante-base`
  ~1,5-2,5 s, `/joueurs` ~2 s, à chaud. Le serveur gratuit n'a qu'un dixième de
  processeur et 4 connexions à la base ; l'onglet envoyait SEPT demandes en
  parallèle, chacune avec sa vérification de session et son emprunt de
  connexion vérifié — elles faisaient la queue.
- `GET /joueurs/{id}/donnees-entrainement` (`db.donnees_entrainement`) renvoie
  les sept listes d'un coup, lues sur UNE connexion (`_conn_ou_neuve` : les
  sept fonctions de lecture acceptent désormais une connexion déjà ouverte).
  Les sept routes séparées RESTENT : l'APK déjà installé les appelle encore.
- RECHARGEMENT DISCRET : une fois les données reçues, revenir sur l'onglet ne
  remet plus l'écran en « Chargement… » ; il se met à jour en arrière-plan, et
  un échec à ce moment-là ne cache pas les données affichées. Le bandeau ne sert
  plus qu'au premier chargement (ou à un premier chargement raté — le bug du
  16/09/2026 reste couvert). Changer de compte refait un chargement visible.
- ⚠️ LE PLUS GROS DU TEMPS RESTE LE RÉVEIL : à 14 h 09 (UTC) le serveur a mis
  35 s à répondre — le robot de réveil GitHub n'avait encore fait aucun passage
  planifié, seulement le lancement manuel de Hafiz à 13 h 35.

### Vérifié

Tests : `test_api_bilan_duels.py` (11 cas : compte neuf, duel en ligne compté
pour les deux joueurs, duel pas fini ignoré, duel direct gagné avec ses points,
perdu sans points, vainqueur recalculé, valeurs absurdes, propriété,
historique des deux sortes raconté de chaque côté, duel en attente absent,
historique privé) + 3 cas dans `test_cout_lectures.py` (l'écran Entraînement
sur UNE connexion, le lot identique aux lectures séparées, l'historique des
duels à coût fixe). **5 mutations vues échouer.** Suite complète : **413 tests,
tous OK.**
Navigateur (390 px, serveur LOCAL, `SondeTest`) : duel en direct gagné 2-0
contre « Karim » → « Enregistrer le duel » → l'historique l'affiche, le Profil
passe à 1 victoire · 0 défaite · 100 %, points 140 → 290 et TOUJOURS 290 après
le rafraîchissement des 10 s ; l'onglet Entraînement ne fait plus qu'UNE
demande (`/donnees-entrainement`), et y revenir ne réaffiche pas le bandeau de
chargement. Zéro erreur console.
⚠️ Le bilan et le rechargement discret demandent un NOUVEL APK ; le serveur doit
être déployé avant (nouvelles routes).

## L'onglet Entraînement découpé en fichiers — 13/11/2026

Proposé à la révision du 12/11/2026 (« l'écran Entraînement fait 5 580 lignes
dans un seul fichier »), demandé par Hafiz le 13/11. RIEN NE CHANGE À L'ÉCRAN :
le code est RECOPIÉ TEL QUEL, seul son emplacement change.

### Le nouveau rangement

- `src/screens/EntrainementScreen.js` (≈2 370 lignes, contre 5 600) : l'état,
  les effets et toutes les actions (charger, enregistrer, démarrer…), puis le
  choix de la vue à afficher.
- `src/screens/entrainement/` :
  - `vueAccueil`, `vueSeance`, `vueProgrammes`, `vueSuivi`, `vueProgres`,
    `vueNouveauProgramme`, `vueBibliotheque`, `vueDetailSeance` — une vue par
    fichier (le tableau et la nutrition, quelques lignes chacun, restent dans
    l'écran principal) ;
  - `outils.js` (dates, calendrier, `typeDeSeance`…), `composantsSeance.js`
    (chrono, confirmation en deux temps, séance faite…), `EditeurSeance.js`,
    `sousEcran.js` (en-tête des sous-écrans, lignes de raccourci) et
    `styles.js` (les styles partagés).

### ⚠️ Comment une vue reçoit ses données — À SAVOIR AVANT D'Y TOUCHER

- Une vue est une FONCTION DE RENDU, pas un composant : l'écran l'appelle
  directement (`return vueSeance(ctx);`). L'arbre affiché est donc exactement
  celui d'avant, et aucun état n'est remis à zéro.
- CONSÉQUENCE : **jamais de hook (useState, useEffect…) dans une vue.** Elle
  est appelée sous condition ; un hook y changerait l'ordre des hooks d'un
  rendu à l'autre. Un état nouveau se déclare dans EntrainementScreen.js.
- Chaque vue commence par `const { … } = ctx;` et ne lit QUE ça. L'écran
  fabrique DEUX paquets : `ctx` (avant les calculs de l'accueil, pour la séance,
  le nouveau programme et le détail d'une séance) puis `ctxAccueil` (= `ctx` +
  le bandeau d'état, les séances du jour, les rattrapages… calculés entre les
  deux). Une vue nouvelle ou un nom nouveau lu par une vue → l'ajouter AUSSI au
  paquet qui lui est passé.
- Le découpage a été fait par un script qui s'appuie sur l'analyse de portée de
  Babel (les noms lus par chaque vue, les imports nécessaires, l'absence de
  réaffectation d'une variable de l'écran depuis une vue) — jamais à la main.

### Vérifié

- `backend/tests/test_vues_entrainement.py` + `harnais/verifier_vues_entrainement.cjs` :
  aucun nom introuvable dans les 14 fichiers, aucun hook dans une vue, chaque
  nom lu par une vue présent dans son paquet. Vu ÉCHOUER sur un `useState`
  ajouté dans vueSeance.js, un nom retiré de `ctxAccueil` et un import supprimé
  dans vueProgres.js.
- Navigateur (390 px, serveur LOCAL, `SondeTest`) : accueil, Mes programmes
  (programme déroulé, éditeur ouvert), tableau de progression, bibliothèque
  (Pectoraux), nouveau programme, suivi, nutrition, progrès, détail d'une séance
  passée, et une séance libre avec une série notée (Dips 20 kg × 10, RIR 2) et
  le minuteur de repos — tout s'affiche et répond comme avant, aucune erreur de
  code en console. Suite complète : **414 tests, tous OK.**

## Plafond des perfs, séance enregistrée corrigeable, programme renommable — 14/11/2026

Trois demandes de Hafiz, prises dans la liste « ce qui reste » :
« fais la limite sur les valeurs de perfs, corriger une séance déjà enregistrée,
renommer un programme complet ».

### 1. Une perf ne peut plus dépasser 3 fois le palier le plus haut

Point 1 des « Signalés, NON corrigés » de l'audit du 06/09/2026 : 1 000 000 000 kg
au développé couché était accepté.
- RÈGLE : `valeur_max_exercice` (`backend/app/logique.py`) = `valeurMaxExercice`
  (`src/logic/classement.js`) = dernier palier du barème × `FACTEUR_PLAFOND` (3).
  Ex. homme développé couché : 145 × 3 = 435 kg ; femme traction prise large :
  15 × 3 = 45 reps. Assez large pour les plus forts, assez serré pour attraper
  un zéro de trop.
- Serveur : `POST /joueurs/{id}/performances` répond 400 au-delà (« Valeur trop
  haute… Vérifie qu'il n'y a pas un zéro de trop. »). Le mode test n'est pas
  concerné (il écrit des valeurs de paliers).
- Écran Perfs : l'aperçu de palier affiche « VALEUR TROP HAUTE — 435 kg au
  maximum, un zéro de trop ? » PENDANT la frappe, et le bouton refuse AVANT
  d'envoyer — la saisie reste à l'écran.
- PARITÉ : `test_parite_front_back.py` compare les plafonds des deux côtés pour
  CHAQUE exercice des deux barèmes (le harnais renvoie une clé `plafonds` à part
  des cas). Vu échouer avec un facteur 4 côté app.
- Tests : `test_api_plafond_perf.py` (4 cas : valeur absurde refusée et rien
  d'enregistré, plafond pile accepté / un cran au-dessus refusé, vraie grosse
  perf acceptée, plafond qui suit le barème du sexe). Vu échouer sans la
  vérification serveur.

### 2. Corriger ou supprimer une séance DÉJÀ ENREGISTRÉE

Avant, une séance enregistrée était figée : une charge mal tapée (500 kg au lieu
de 105) restait à vie dans l'historique, les records, les courbes et les
suggestions de charge.
- Serveur : `PUT /entrainements/{id}` (`CorrectionEntrainement` : la liste
  COMPLÈTE des séries, qui remplace l'ancienne, + `duree_minutes` facultative)
  et `DELETE /entrainements/{id}`. Propriétaire uniquement (403/401), 404 si
  la séance n'existe pas. La DATE et le PROGRAMME ne changent pas.
  - Les séries sont RENUMÉROTÉES par exercice dans l'ordre reçu : une série
    retirée ne laisse pas de trou (« Série 1, Série 3 »).
  - LA SÉANCE DU JOUR SUIT (compteur du Profil, défis) : elle additionne les
    minutes de tous les entraînements de la journée, donc on lui retire
    l'ancienne contribution et on ajoute la nouvelle (`_minutes_de` dans
    main.py : la durée mesurée, sinon l'estimation — la MÊME règle qu'à
    l'enregistrement). Supprimer le dernier entraînement d'un jour efface la
    séance de ce jour (`_ajuster_seance_du_jour`, basededonnees.py).
  - ⚠️ Un défi DÉJÀ validé le reste : ses points ne sont pas repris.
  - Tout en UNE transaction ; les séries sont effacées explicitement (on ne
    compte pas sur la cascade, que SQLite n'applique que si les clés étrangères
    sont activées).
- Écran : Entraînement → Progrès → une séance de l'historique → deux boutons,
  « Corriger la séance » (or) et « Supprimer » (rouge, confirmation en deux
  temps). La correction remplace l'affichage : une ligne par série
  (RÉPÉTITIONS / CHARGE (KG) / RIR + croix pour la retirer), puis la DURÉE
  (vide = estimée). Un refus dit QUELLE ligne pose problème
  (« Squat — série 2 : le RIR doit être… »), sous les champs. Le retour Android
  ferme d'abord la correction ; ouvrir une autre séance repart de la lecture
  seule (un brouillon ne peut pas s'appliquer à la mauvaise séance).
  Après l'enregistrement, App.js relit les séances (`rechargerSeances`, nouveau
  prop) pour que le compteur du Profil suive.
- La conversion séance ↔ brouillon (`src/logic/correctionSeance.js`) est testée
  par `test_correction_seance.py` + `harnais/harnais_correction_seance.mjs`
  (22 cas : aller-retour sans perte, virgule, numéros recalculés, chaque saisie
  invalide refusée, données abîmées).
- Tests serveur : `test_api_corriger_seance.py` (10 cas). **5 mutations vues
  échouer** (pas de renumérotation, séance du jour qui ne suit pas la
  correction, ni la suppression, propriété non vérifiée, séance du jour jamais
  effacée).

### 3. Renommer un programme COMPLET

Il fallait le supprimer et le recréer. `PUT /cycles/{id}/nom` (même modèle
`NomProgramme` que pour une séance ; espaces autour retirés, nom vide → 422,
propriétaire uniquement) — `db.renommer_cycle`. Les SÉANCES gardent leur nom
(« Push » reste « Push ») : c'est le nom du programme qui les groupe qui change.
- Écran : bouton « Renommer » (crayon) sur la carte du programme dans « Mes
  programmes » ; le champ prend la place du nom, pré-rempli, avec Enregistrer /
  Annuler. Un nom vide est refusé SOUS le champ (le message général de l'écran
  est tout en bas, hors de vue — trouvé en vérifiant). Mise à jour à l'écran
  tout de suite ; un échec d'envoi est dit et l'écran se resynchronise.
- Tests : `test_api_renommer_cycle.py` (5 cas). Vu échouer sans la vérification
  de propriété.

### Vérifié

Suite complète : **435 tests, tous OK.**
Navigateur (390 px, serveur LOCAL, `SondeTest`) : « Test repos » renommé en
« PPL Hiver 2026 » (espaces retirés en base, séance « Jambes » intacte), nom vide
refusé sous le champ ; séance du 11/11 corrigée (102,5 kg × 6, RIR 0, durée
45 min — RIR 12 refusé avec « Squat — série 2 » juste sous les champs), la séance
du jour passe de 2 à 45 min ; une série retirée sur la séance du 10/11 →
numéros recalculés ; séance supprimée → disparue, le 10/11 passe de 72 à 52 min,
retour à l'historique ; perf 1450 kg au développé couché → « VALEUR TROP HAUTE /
435 kg au maximum » pendant la frappe, refusée, saisie gardée, ancienne perf
intacte. Aucun débordement, cibles ≥ 40 px, zéro erreur console.
⚠️ Demande un NOUVEL APK (et le serveur déployé avant : nouvelles routes).

## Réduire la séance, son journal pendant l'effort, et le retour sur la bonne page — 15/11/2026

Trois demandes de Hafiz : « avoir accès au log d'entraînement pendant la séance afin de
pouvoir ajuster le poids — du coup pouvoir réduire l'écran d'entraînement, sortir sans que ça
n'annule l'entraînement », et « quand on relance l'app ou le site, on revient sur le Profil
alors qu'en bas l'onglet est sur Entraînement ».

### 1. Une séance EN COURS n'est plus la même chose que l'ÉCRAN de séance

- Nouvel état `seanceEnCours` (EntrainementScreen) : il dit que la séance EXISTE ; `vue` dit
  seulement si on la regarde. Seuls « Terminer » et « Quitter sans enregistrer » la ferment.
  La mémoire du téléphone (`ecrireSeanceEnCours`) suit `seanceEnCours`, plus `vue === 'seance'`
  — une séance réduite reste donc protégée d'une fermeture brutale.
- Bouton **« Réduire »** en haut de l'écran de séance (et le RETOUR ANDROID fait la même chose
  dans la séance — il n'annule jamais). On revient à l'accueil de l'onglet, la séance continue :
  chrono, séries, repos.
- **Le bandeau « SÉANCE EN COURS »** (`BandeauSeanceEnCours`, composantsSeance.js) coiffe CHAQUE
  écran de l'onglet tant que la séance est réduite (accueil, programmes, progrès, nutrition,
  tableau…) : nom, chrono, nombre de séries, « REPRENDRE ». Il est FIXÉ en haut (la page défile
  dessous) et a sa propre horloge, comme `ChronoSeance`. Posé par `avecBandeau(ecran)`, qui
  enveloppe tous les `return` de vue de l'écran SAUF la séance elle-même.
- **Le minuteur de repos suit** : on réduit souvent ENTRE deux séries pour regarder son journal,
  la fin du repos ne doit pas passer inaperçue — `MinuteurRepos` est aussi posé dans
  `avecBandeau`.
- **Démarrer une autre séance pendant qu'une est réduite ne l'écrase plus** : `demarrerSeance`
  pose la question sous le bandeau (« Reprendre » / « Abandonner « X » (N séries perdues) et
  démarrer « Y » » / « Annuler »). Le vrai démarrage vit dans `lancerSeance`.
- **« Quitter sans enregistrer » se confirme** dès que des séries sont notées (c'était UN seul
  geste qui effaçait tout) ; la question renvoie vers « Réduire ». Sans série : immédiat.
- `abandonnerSeance` et `terminerSeance` passent `seanceEnCours` à faux AVANT d'effacer la
  mémoire, sinon elle pourrait être réécrite pendant l'effacement.

### 2. Le journal d'un exercice, pendant la séance

Sous « Dernière fois », un lien « Voir mes dernières séances » déplie les 5 dernières séances
de CET exercice, série par série (`dernieresSeancesExercice`, `src/logic/progres.js` : même
identité d'exercice que « Dernière fois » — le nom exact —, plus récent d'abord, une séance
tout juste terminée (id `local-…`) passe devant, données abîmées ignorées). Un seul journal
ouvert à la fois (`journalExoOuvert`). « Dernière fois » affiche aussi sa date en format court
(« 09/11/26 ») au lieu du format machine.
Tests : 9 cas dans `harnais_progres.mjs`. **2 mutations vues échouer** (ordre inversé, filtre
par exercice retiré).

### 3. BUG — le Profil affiché, la barre sur Entraînement

Au démarrage, App.js choisit l'onglet Entraînement s'il trouve une séance en cours… PENDANT que
l'écran de chargement est encore affiché : les pages n'existent pas, le glissement vers la
bonne page tombe dans le vide (`pagerRef` nul), et elles apparaissent ensuite sur la PREMIÈRE
(le Profil). La barre, elle, disait vrai. Même risque à chaque fois que les pages sont
recréées (reconnexion).
- `recalerPager()` (App.js) : dès que le défilement des pages apparaît (`onLayout`) ou change
  de taille (`onContentSizeChange`), il est recalé SANS animation sur l'onglet actif.
- ⚠️ ON VÉRIFIE, ON NE SUPPOSE PAS : un premier jet notait la page « atteinte » sans le
  vérifier — un saut demandé avant que les pages aient leur largeur retombe à 0 en silence, et
  l'app ne réessayait plus. `positionPager` n'est mis à jour QUE par les vrais évènements de
  défilement, et le recalage réessaie 8 fois (toutes les 250 ms) tant que la page n'est pas
  atteinte, sauf si le doigt a pris la main.
- La reprise d'une séance au démarrage SAUTE sur la page (`sautDirect`) au lieu de glisser :
  personne n'a touché la barre, et un glissement animé lancé pendant que les pages
  s'installent peut se perdre. Le drapeau n'est levé que si l'onglet change vraiment.
- Vérifié en REPRODUISANT : séance en cours + rechargement → page 1560 px (Entraînement),
  quatre rechargements de suite ; en retirant le recalage, on retrouve exactement le bug
  (page 0 = Profil, barre sur Entraînement).

### Au passage

`ProfilScreen` : un titre gagné plusieurs fois (« Guerrier de la semaine », chaque semaine)
s'affichait en double avec la même clé React (erreur en console à chaque rendu). Il s'affiche
maintenant une fois, « Guerrier de la semaine ×2 ».

### Vérifié

Suite complète : **435 tests, tous OK** (le journal est dans le harnais Progrès).
Navigateur (390 px, serveur LOCAL, `SondeTest`) : séance libre « developpe couche » → journal
déplié (09/11, 06/10, 15/09, 07/09 avec leurs séries) ; série + « Réduire » en plein repos →
accueil avec le bandeau « Séance libre · 4:32 · 2 séries notées » ET le minuteur de repos ;
« Séance libre » touchée → la question « déjà en cours » (cibles 40 à 58 px) ; Progrès ouvert
avec le bandeau ; « REPRENDRE » → la séance intacte ; « Quitter sans enregistrer » → question,
annulée ; « Terminer » → séance enregistrée au serveur (107,5 × 8 et × 7), bandeau parti,
mémoire effacée ; « Abandonner … et démarrer » → nouvelle séance ; quitter une séance VIDE →
immédiat. Aucun débordement.
⚠️ NON VÉRIFIÉ : le retour Android (pas de geste retour dans le navigateur) et le
comportement exact du glissement sur téléphone — à confirmer sur l'APK.

## « Ma perf disparaît avant que je choisisse vidéo ou code » — 15/11/2026

Retour de Hafiz : une perf tout juste enregistrée apparaissait dans « Enregistrées », puis
« disparaissait » quand il repliait et rouvrait la liste. RIEN N'ÉTAIT PERDU : le serveur en
ligne avait bien la perf (vérifié sur `/joueurs` : Développé couché 100 kg, déclarée).

### Deux causes cumulées

1. **L'ORDRE DU SERVEUR.** `lire_joueur` et `lire_tous_les_joueurs` lisaient les perfs SANS
   `ORDER BY`. Sur Postgres, une mise à jour crée une nouvelle version de la ligne : la perf
   MODIFIÉE revenait EN DERNIER, et glissait tout en bas d'une liste de 15. Invisible en local :
   SQLite renvoie dans l'ordre des lignes, la liste ne bougeait pas — d'où un premier essai de
   reproduction qui n'a rien montré.
2. **UN RAFRAÎCHISSEMENT PÉRIMÉ.** Le rafraîchissement automatique (10 s, App.js) parti JUSTE
   AVANT l'enregistrement revenait avec l'ancienne version des perfs et l'affichait par-dessus
   (une perf « vérifiée salle » sans ses boutons Vidéo/Code) jusqu'au tick suivant.

### Les correctifs

- Serveur : `ORDER BY id` sur les deux lectures de perfs (ordre déterministe).
- App : l'écran ne dépend plus de l'ordre reçu — `ordrePerfs(perfs, ordreBareme, derniere)`
  (`src/logic/classement.js`) : la perf qu'on VIENT d'enregistrer en tête (marquée « TA
  DERNIÈRE PERF », fond or voilé), puis l'ordre du barème, puis un exercice hors barème par
  ordre alphabétique. Testé : `test_ordre_perfs.py` + `harnais/harnais_ordre_perfs.mjs`
  (7 cas) ; **2 mutations vues échouer** (épinglage retiré, tri retiré).
- App : `generationPerfs` (App.js) — chaque enregistrement de perf fait avancer un compteur
  (avant ET après l'envoi) ; un rafraîchissement qui le trouve changé à son retour ne touche
  pas aux perfs.
- Après un enregistrement en « Déclaré », la liste « Enregistrées » s'ouvre toute seule, avec
  le message « Tu peux la faire vérifier juste en dessous (vidéo ou code) ».

### Vérifié

Suite complète : **436 tests, tous OK.** Navigateur (390 px, serveur LOCAL, `SondeTest`) :
Squat 125 kg enregistré → liste ouverte, « TA DERNIÈRE PERF · Squat » en tête puis
Développé couché, Curl barre, Dips (ordre du barème), identique après un rafraîchissement
automatique de 10 s ; « Code » sur la perf épinglée → code affiché. Aucun débordement.
⚠️ L'ordre Postgres lui-même ne se reproduit pas en local (SQLite) : c'est l'écran qui ne
dépend plus de lui, et c'est ce qui est testé.

## L'onglet Entraînement s'affiche sans attendre le réseau — 15/11/2026

Retour de Hafiz après le lot du 13/11 : « l'écran Entraînement prend toujours du temps pour se
charger ». Mesuré le jour même, serveur éveillé : chaque demande met 1,5 à 2,5 s — et même
`/sante`, qui ne touche pas la base, en met 1,6. C'est le TRAJET RÉSEAU jusqu'au serveur, pas
un calcul qu'on pourrait accélérer. Deux défauts côté app rendaient cette attente visible.

### 1. La roue plein écran à CHAQUE retour sur l'onglet

`if (chargement) return <ActivityIndicator/>` remplaçait l'écran ENTIER à chaque chargement —
donc à chaque retour sur l'onglet (le « rechargement discret » du 13/11 ne cachait que le
BANDEAU, pas cette roue), et même en pleine séance. Elle ne s'affiche plus qu'au tout premier
chargement, quand il n'y a vraiment rien à montrer (`!dejaCharge.current`), et jamais sur la
séance.

### 2. La mémoire de la dernière visite (`src/cacheEntrainement.js`)

- La dernière réponse de `GET /donnees-entrainement` est gardée dans AsyncStorage, PAR JOUEUR
  (`fitnessRoyale.cacheEntrainement.<id>`). À l'ouverture de l'onglet, `chargerTout` l'affiche
  TOUT DE SUITE (`appliquerDonnees`, extraite pour servir aux deux sources), puis la vraie
  réponse la remplace.
- ⚠️ CE N'EST PAS LE RETOUR DU MODE HORS-LIGNE (26/09/2026) : celui-ci montrait un profil de
  DÉMONSTRATION. Ici ce sont les données du joueur, renvoyées par le serveur à sa dernière
  visite — et l'écran le DIT : état `fraicheur` ('fraiche' / 'cache' / 'cache_echec'),
  « Mise à jour… » discret pendant l'attente, et « Affiché : tes données de ta dernière
  visite… l'app réessaie toute seule » si la mise à jour échoue.
- Le « réessaie toute seule » est VRAI : une mise à jour ratée pendant l'affichage de la
  mémoire relance l'essai automatique (5 s, 15 s, 30 s), via `echecsMiseAJour`. Le premier jet
  ne le faisait pas — l'essai automatique ne partait qu'après un PREMIER chargement raté.
- Une mémoire illisible, à moitié abîmée (une liste qui n'en est pas une) ou rangée sous un
  autre compte n'est jamais affichée : on attend le serveur, comme avant.
- Les séances terminées pas encore envoyées (la file) restent fusionnées, comme pour une
  réponse du serveur.
- Valeur interne 'fraiche' et non 'serveur' : le garde-fou « jamais le mot serveur à
  l'écran » lit toutes les chaînes de l'app.

### Vérifié

`test_cache_entrainement.py` + `harnais/harnais_cache_entrainement.mjs` (8 cas) ;
**2 mutations vues échouer** (propriétaire non vérifié, validation des listes retirée).
Suite complète : **437 tests, tous OK.**
Navigateur (390 px, serveur LOCAL, `SondeTest`, réponse RETARDÉE de 4 s exprès) : sans mémoire,
l'onglet attend ~4,5 s ; avec la mémoire, il est rempli en moins d'une seconde avec
« Mise à jour… » jusqu'à la réponse ; revenir sur l'onglet n'affiche plus de roue ; réponse en
échec → bandeau « tes données de ta dernière visite », puis nouvel essai automatique qui
réussit et efface le bandeau. Zéro erreur console.
⚠️ Sur le téléphone, il faut un NOUVEL APK : l'APK du 06/10 a encore la roue, les 7 demandes
et pas de mémoire. Le site web en profite dès le déploiement.

## Un exercice compté dans plusieurs groupes musculaires — 15/11/2026

Demande de Hafiz : « ajoute la possibilité qu'un exercice puisse être compté dans plus d'un
groupe musculaire » (un développé couché travaille pectoraux ET triceps).

### La règle

- Le GROUPE PRINCIPAL ne change pas : correction manuelle > fiche de la bibliothèque >
  mots-clés (`groupeDeLExercice`). On lui AJOUTE des groupes choisis à la main
  (`groupesDeLExercice(nom, corrections, enPlus)` : principal d'abord, puis les groupes en
  plus, sans doublon, groupes inconnus ignorés).
- **Chaque série compte UNE FOIS ENTIÈRE dans chacun de ses groupes** (1 série de développé
  couché = 1 série de pectoraux + 1 série de triceps). Choix simple et lisible ; l'autre
  convention courante (la moitié dans les groupes secondaires) n'a PAS été retenue — à revoir
  si Hafiz la préfère.
- RIEN N'EST AJOUTÉ AUTOMATIQUEMENT : sans groupe en plus, le comptage ne change pas d'un
  chiffre (cas verrouillé par le harnais).
- ⚠️ LE TOTAL DE LA SEMAINE (« N séries cette semaine ») additionnait les compteurs des
  groupes : il aurait compté deux fois une série rangée dans deux groupes. Il compte désormais
  les séries RÉELLEMENT faites (`totalSeriesFaites`). Effet de bord voulu : une série d'un
  exercice « compté nulle part » entre maintenant dans ce total (elle était faite).
- `compterSeriesParGroupe`, `exercicesDeLaPeriode` (nouveau champ `groupesEnPlus`) et
  `dernieresSeriesDuGroupe` prennent un dernier paramètre `enPlus` (défaut `{}`).

### Côté serveur

- Colonne `groupes_en_plus` (JSON, NULL = aucun) sur `groupes_exercices`, migration additive.
  Le principal reste dans `groupe` : un ANCIEN APK, qui ne lit que lui, fonctionne comme avant.
- `PUT /joueurs/{id}/groupes-exercices/{exercice}` accepte `groupes_en_plus` (facultatif,
  chaque groupe validé — 400 sinon). ABSENT = on garde ceux déjà posés : un ancien APK qui
  reclasse le principal ne les efface pas. Le principal est toujours retiré de la liste (il
  compte déjà). La liste revient dans `GET /groupes-exercices` et `/donnees-entrainement`.
- Renommer un exercice emporte ses groupes en plus (la colonne vit sur la même ligne).

### À l'écran (Entraînement → Suivi)

Toucher un exercice ouvre DEUX rangées : « COMPTÉ DANS (GROUPE PRINCIPAL) » (un seul, comme
avant) et « AUSSI COMPTÉ DANS (FACULTATIF) » (plusieurs, puces cochées en or avec « + »). Le
panneau reste ouvert après le choix du principal (il se fermait), avec un lien « Fermer ».
La ligne de l'exercice affiche « Pectoraux + Triceps ». Les groupes en plus ne se proposent
qu'une fois un principal choisi.

### Vérifié

`test_groupes_multiples.py` + `harnais/harnais_groupes_multiples.mjs` (16 cas) et
`test_api_groupes_multiples.py` (8 cas : relu + dans le lot, ancien APK qui n'efface pas,
principal retiré, liste vide, groupe inconnu 400, propriétaire 403, renommage). **4 mutations
vues échouer.** Suite complète : **446 tests, tous OK.**
Navigateur (390 px, serveur LOCAL, `SondeTest`) : « developpe couche » → « + Triceps » coché →
ligne « Pectoraux + Triceps », Triceps passe à 4 séries, le total reste « 8 séries cette
semaine », et le serveur a `groupes_en_plus: ["Triceps"]`.
⚠️ Demande un NOUVEL APK (et le serveur déployé avant, pour la colonne).

## Site web de coaching personnalisé (`site/`) — 15/11/2026

Demande de Hafiz : « je veux qu'on travaille également sur un site web fitness
royale qui va proposer du coaching personnalisé ».

Axe ENTIÈREMENT NEUF : vérifié avant d'écrire quoi que ce soit, le mot
« coach » n'apparaissait nulle part dans le dépôt — ni code, ni
`docs/CONTEXTE.md`, ni `docs/VISION_ARENA_PASS.md`. Le mode d'emploi du site
(lancer en local, changer les tarifs, déployer) vit dans
`docs/SITE_COACHING.md` ; ici, les décisions et les pièges.

### Les quatre décisions, prises SANS Hafiz

Un panneau de questions lui a été proposé, il l'a fermé. Les choix sont donc
les miens, annoncés en clair et validés après coup (« Oui, continue ») :

1. **Le coach, c'est Hafiz.** Le site vend SON travail ; la personne remplit
   un questionnaire, il écrit le programme. PAS d'IA qui génère le programme :
   ça coûterait à chaque appel (comme la nutrition) et « personnalisé par un
   coach » cesserait d'être vrai, or c'est tout l'argument.
2. **Vitrine + demande, rien de plus.** Pas de compte client web, pas d'espace
   coach, pas de messagerie — c'est plusieurs semaines avant le premier
   client. Le suivi se fait dans l'app, qui sait déjà tout faire.
3. **Un dossier `site/` dans CE dépôt**, en HTML/CSS/JS simple, zéro
   dépendance, zéro étape de construction. PAS dans l'app Expo : son bundle
   fait 1,1 Mo et est quasi invisible pour Google, rédhibitoire pour une page
   censée attirer des clients. PAS un dépôt séparé : deux dépôts à tenir et la
   DA à recopier.
4. **Aucun paiement en ligne.** Stripe demanderait un compte, des CGV et une
   gestion des remboursements avant d'avoir le moindre client.

### ⚠️ LA SEULE ROUTE DE TOUTE L'API OUVERTE SANS CONNEXION

`POST /coaching/demandes` n'exige aucun jeton, et c'est voulu : la personne
qui demande un coaching n'a pas de compte — c'est précisément pour ça qu'elle
écrit. **En revanche la LECTURE est réservée à l'admin**
(`GET /admin/coaching/demandes`, `PUT /admin/coaching/demandes/{id}/statut`) :
une demande porte le contact, l'âge et le poids de quelqu'un de réel. C'est
exactement l'asymétrie trouvée par l'audit du 06/09/2026 (« l'écriture
verrouillée partout, la lecture nulle part »), prise dans le bon sens cette
fois.

### Ce qui protège la route publique

- **Un champ PIÈGE** (`piege`), caché en CSS hors de l'écran et hors du
  parcours clavier : toujours vide chez un humain, rempli par un robot qui
  remplit tout. Refus en 400. C'est le garde-fou le plus simple qui marche
  sans rien demander au visiteur, contrairement à un CAPTCHA.
- **Une demande par contact et par 24 h** (409). ⚠️ La comparaison est
  NORMALISÉE — `LOWER(TRIM(contact))`, identique sur SQLite et Postgres —
  sinon une majuscule suffirait à contourner le garde-fou. C'est la CINQUIÈME
  fois que ce projet rencontre « une saisie libre sert d'identifiant » (nom
  d'exercice et salle le 04/09, pseudo le 06/09, poids de corps le 13/11) :
  cette fois la fonction de comparaison a été écrite AVANT la première ligne
  qui l'utilise, comme la leçon le demandait.
- **Trois listes fermées** validées côté serveur (objectif, niveau, matériel,
  plus la formule facultative), et des bornes sur l'âge, le poids, la taille
  et les jours par semaine.

### ⚠️ LES LISTES SONT RECOPIÉES ENTRE LE SITE ET LE SERVEUR

Les `<option>` de `site/index.html` doublent `OBJECTIFS_COACHING`,
`NIVEAUX_COACHING`, `MATERIELS_COACHING` et `FORMULES_COACHING` de `main.py`.
Une divergence donnerait au visiteur un refus incompréhensible sur un choix
que le site lui a lui-même proposé — le risque documenté le 03/09/2026.
`backend/tests/test_listes_site_coaching.py` compare les deux (et vérifie en
plus que le champ piège existe ET reste hors de l'écran : devenu visible, de
vraies personnes le rempliraient et seraient refusées sans comprendre).

### Le site

- **La DA vient de `src/designSystem.js`**, valeur par valeur, recopiée en
  variables CSS : même fond `#0c0b0f`, même or `#e8b23a`, même losange de
  marque, même slogan. Une page web assume une colonne plus large que l'app
  (760 px contre 560) : on lit sur un écran, pas sur un téléphone tenu à bout
  de bras.
- `script.js` vise `localhost:8000` quand la page est servie depuis
  `localhost`, l'adresse en ligne partout ailleurs — rien à changer entre le
  développement et la production.
- ⚠️ **LE DÉLAI D'ENVOI EST DE 70 SECONDES, ET C'EST VOULU.** L'hébergement
  gratuit met la machine en veille ; la première demande de la journée peut
  mettre près d'une minute. Couper au bout de quelques secondes perdrait la
  demande d'une vraie personne. Au bout de 4 s, la page EXPLIQUE l'attente
  (« la première demande de la journée peut prendre jusqu'à une minute, c'est
  normal ») au lieu de laisser tourner en silence — même raisonnement que
  l'écran de réveil de l'app, pour un visiteur bien moins patient.
- Un envoi réussi RETIRE le formulaire : le renvoyer serait refusé (une
  demande par 24 h) et on ne laisse pas un bouton qui ne marche plus.
- ⚠️ **AUCUN TÉMOIGNAGE, AUCUN AVIS CLIENT.** Je n'en invente pas. À ajouter
  quand de vrais clients en auront écrit. **LES TARIFS sont posés depuis le
  16/11/2026**, donnés par Hafiz : programme personnalisé **15 000 FCFA en
  paiement unique**, programme + coaching **25 000 FCFA/mois**, programme +
  coaching + nutrition **45 000 FCFA/mois**.

### Lire les demandes : D'ABORD dans l'app, puis sur le site (16/11/2026)

La première version mettait la lecture dans l'APPLICATION
(`src/components/DemandesCoaching.js`, carte repliable en bas du Profil,
visible seulement sur un compte admin). Raison du choix : l'app sait déjà qui
est connecté et gère déjà le compte administrateur, alors qu'une page de
lecture sur le site demandait d'y poser un formulaire de connexion.

HAFIZ A TRANCHÉ AUTREMENT : « on parle d'un site web donc je ne comprends pas
l'apk », puis « oui mets la lecture des demandes sur le site ». Et il avait
raison sur le fond : la lecture dans l'app obligeait à un NOUVEL APK à chaque
retouche de cet écran, pour une fonctionnalité qui n'a rien à voir avec
l'entraînement. La carte de l'app a donc été SUPPRIMÉE — pas doublée : deux
écrans pour la même chose finissent toujours par diverger. Les deux fonctions
de `src/api.js` sont parties avec elle, et
`backend/tests/test_site_admin.py` verrouille cette absence.

### ⚠️ UN PIÈGE DE VÉRIFICATION CONTOURNÉ : `app.config.js` lit `API_URL` D'ABORD

Pour vérifier l'écran admin contre le backend LOCAL, la méthode documentée
est de mettre `expo.extra.apiUrl` à `null` dans app.json — ce qui a déjà
provoqué deux incidents (24/09 et 07/11 : le fichier commité dans cet état
aurait fait appeler `localhost` à tout le monde).
Or `app.config.js` fait `process.env.API_URL || config.extra?.apiUrl` : un
simple fichier `.env` contenant `API_URL=http://127.0.0.1:8000` prend donc le
dessus **sans toucher à app.json**. Vérifié avec `npx expo config --type
public` avant de lancer, et `git diff app.json` vide après. C'est désormais la
façon de faire : `.env` temporaire, supprimé après la vérification.
À NOTER AUSSI : un touchable qui porte `accessibilityRole="button"` rend bien
un `<button role="button">` sur react-native-web — `closest('[role="button"]')`
fonctionne, contrairement à ce que dit la note du 06/10/2026 (qui parlait de
touchables SANS ce rôle).

### Vérifié

Tests : `backend/tests/test_api_coaching.py` (17 cas) et
`test_listes_site_coaching.py` (6 cas). **Sept mutations vues échouer**,
chacune sur son cas : comparaison du contact non normalisée, piège désarmé,
listes fermées non vérifiées, lecture ouverte à un compte ordinaire, une
connexion par demande (le motif N+1), une liste du site désaccordée du
serveur, et — contre-épreuve — exiger une connexion pour déposer une demande,
qui casse tout, comme attendu. Suite complète : **469 tests, tous OK.**

DANS LE NAVIGATEUR (site servi en local, backend local) : demande complète
envoyée → enregistrée avec tous ses champs, accents intacts et horodatage à
la milliseconde ; le même contact renvoyé en « ` hafiz.test@exemple.fr `»
(casse et espaces changés) est reconnu comme la même personne et reçoit le
message amical, pas une erreur ; un champ obligatoire vide dit lequel et
rougit le champ ; une coupure réseau simulée affiche « pas de connexion
internet », rend le bouton et GARDE la saisie. En 390 px : aucun débordement,
toutes les cibles à 44 px ou plus. En 1024 px : colonne de 720 px centrée,
grilles à trois colonnes, zéro erreur console applicative.
DANS L'APP (420 px, compte admin réel) : la carte affiche « 1 demande reçue ·
1 à traiter », la demande se déplie sur tous ses champs en français
(« Prise de masse · Intermédiaire · 4 j/sem », « Salle complète », « 29 ans ·
78.5 kg · 181 cm »), et « En cours » change l'état en base et met le résumé à
jour. Zéro erreur console.

DEUX DÉFAUTS TROUVÉS À L'ÉCRAN, pas dans le code : l'en-tête collant occupait
**169 px** sur un téléphone de 390 px — un cinquième de la hauteur, en
permanence — à cause de ses quatre liens qui passaient à la ligne (réduit à
64 px en ne gardant que la marque et l'action) ; et l'étiquette « LE PLUS
COMPLET » de la formule vedette passait à la ligne, décalant son titre par
rapport aux deux cartes voisines.

### Ce qui reste à faire par Hafiz

- (Les tarifs sont posés depuis le 16/11/2026.)
- **Créer le Static Site sur Render** (Publish Directory `site`, Build Command
  vide) — procédure dans `docs/SITE_COACHING.md`.
- ⚠️ **Déployer le backend AVANT d'annoncer le site** : le formulaire appelle
  une route qui n'existe que depuis ce lot.

## Le coach de progression : RIR, décharge, bilan de bloc — 16/11/2026

Demande de Hafiz : « le 3 » de la liste des grands chantiers — utiliser le RIR qu'il note, proposer
une décharge quand il cale, et un bilan de fin de bloc (ce qui a progressé, ce qui a calé, le bloc
suivant proposé). Tout est CÔTÉ APP, dans la règle existante : aucune seconde définition.

### 1. Le RIR noté pilote la charge (`suggererProchaineSerie`, surchargeProgressive.js)

- LA RÉSERVE de la dernière séance = le PLUS PETIT RIR noté sur les séries faites à la charge la
  plus lourde (`reserveDerniereSeance`) — la série la plus dure dit la vérité. Un RIR noté
  seulement à l'échauffement ne compte pas ; aucun RIR noté = comportement d'avant, à l'identique.
- LE SEUIL = le RIR VISÉ du programme (`rir_cible`), sinon `RIR_VISE_PAR_DEFAUT = 1` : une série à
  l'échec (RIR 0) ne prouve pas qu'on est prêt à charger.
- Objectifs tenus mais réserve SOUS le seuil → on REFAIT la charge (« tu étais à RIR 0 (visé : 1)
  — refais 105 kg avant de charger »). Un programme à RIR visé 0 charge normalement.
- Grande réserve (≥ seuil + `RESERVE_LARGE` = 3) → DEUX crans d'un coup (+5 kg au lieu de 2,5).
- Objectif de reps pas tenu → toujours une rep de plus, quel que soit le RIR.

### 2. La décharge quand on cale

- BLOQUÉ = les 3 dernières séances à EXACTEMENT la même charge, sans une rep gagnée sur la plus
  ancienne, ET la règle ne chargerait pas (objectifs pas tenus, ou réserve trop basse). Objectifs
  tenus sans RIR noté = « pas encore chargé », pas un blocage.
- Alors : −10 % (`ALLEGEMENT_DECHARGE`), arrondi au cran de charge, toujours strictement plus
  léger, à l'objectif de reps ; `decharge: true` ; « bloqué à 150 kg depuis 3 séances : allège à
  135 kg pour repartir ». Jamais au poids du corps.
- ⚠️ « EXACTEMENT la même charge », pas « pas plus lourde » : sinon, revenu à 100 kg après une
  décharge, deux séances difficiles suffiraient à en reproposer une (la décharge plus légère
  comptant comme la 3e). Il faut 3 NOUVELLES séances. Le tableau, qui rejoue cette règle, en
  dépend : un exercice bloqué y donne 90 → 92,5 → 95 → 97,5, jamais une spirale.
- `detecterStagnation` (l'ancienne alerte retirée le 08/11/2026) reste inutilisée.

### 3. ⚠️ UNE INCOHÉRENCE CORRIGÉE EN CHEMIN : la fourchette de reps

La séance (« Aujourd'hui ») et les « Attendu » passaient `reps_cibles` — le BAS d'une fourchette
« 8 - 12 » — pendant que le tableau visait le HAUT (`cibleDeReps`). Deux réponses pour un même
exercice dès qu'il avait une fourchette ; la promesse « semaine 1 du tableau = Attendu » n'avait
été vérifiée que sans fourchette. `suggestionPourExercice(entrainements, exo)` est désormais la
SEULE façon de lire les objectifs d'un exercice de programme (fourchette + séries + RIR visé),
utilisée par `LigneExercicePrevu`, la séance et le bilan ; le tableau passe les mêmes options.
`cibleDeReps` a déménagé dans surchargeProgressive.js (projectionProgramme.js la réexporte).
Un exercice ajouté à la volée en séance garde la suggestion sans objectif.

### 4. Le bilan d'un bloc (`bilanDuBloc`, `etatDuBloc` — src/logic/bloc.js)

- Par exercice du programme (une fois chacun, même présent dans plusieurs séances) : la meilleure
  série de la PREMIÈRE et de la DERNIÈRE séance du bloc, comparées au 1RM estimé (`e1rm`, la
  formule de l'écran Progrès) — « 100 × 8 → 102,5 × 5 » est un RECUL. Poids du corps : aux reps.
  Verdicts : progrès / stable (±1 %, `TOLERANCE_STABLE`) / recul / une seule séance / pas fait.
  LA SEMAINE DE DÉCHARGE N'EST PAS COMPARÉE (volontairement plus légère). Seules les séances
  rattachées au programme comptent (pas les séances libres).
- `suivant` = le départ du bloc suivant = `suggestionPourExercice` sur l'historique réel — donc
  déjà allégé pour un exercice bloqué, et la raison s'affiche (la même phrase que la séance).
- ÉCRAN (TableauProgression, `BilanBloc`) : bloc TERMINÉ → « BILAN DU BLOC », puis
  « ENCHAÎNER LE BLOC SUIVANT » (Aujourd'hui / Lundi prochain → « Démarrer le bloc suivant ») et
  « Clore ce bloc sans en démarrer un autre ». Dernière semaine ou décharge → « BILAN PROVISOIRE »
  sous le panneau. Rien n'est lancé tout seul.
- BUG CORRIGÉ AU PASSAGE : `semaineDuBloc` répond null AVANT comme APRÈS le bloc, et le panneau
  affichait « BLOC TERMINÉ » pour un bloc posé au lundi prochain. `etatDuBloc` distingue
  'a_venir' / 'en_cours' / 'termine' ; un bloc à venir affiche « BLOC PROGRAMMÉ » et
  « Annuler ce bloc ».

### 5. Enchaîner un bloc : l'ancien plan est remplacé EN ENTIER (serveur)

`PUT /joueurs/{id}/cibles-semaine/lot` accepte `nouveau_bloc_de: [ids]` : les cases de ces
programmes sont EFFACÉES (corrections manuelles comprises — elles portaient sur les semaines de
l'ancien bloc) avant d'écrire le nouveau plan, dans la même transaction, une requête de plus.
Programmes vérifiés à soi (403 sinon). Sans ce champ, rien ne change : démarrer ou recalculer la
suite préserve toujours les corrections. Côté app : `enchainerBloc` (EntrainementScreen) envoie
les ids de toutes les séances du programme, puis la nouvelle date ; le plan vient de la
projection avec `cibles: {}` (l'historique réel, comme un recalcul).

### Vérifié

`test_coach.py` + `harnais/harnais_coach.mjs` (39 cas : RIR, décharge, lecture unique des
objectifs, la promesse tableau = Attendu avec fourchette + RIR, état et bilan, données abîmées) et
4 tests de plus dans `test_api_bloc.py` (nouveau bloc qui efface tout, contre-épreuve sans le
champ, autres programmes intacts, 403 sur le plan d'un autre). **11 mutations vues échouer**
(9 côté app, 2 côté serveur) — dont une ratée au premier passage (« pas plus lourde » au lieu de
« même charge »), qui a demandé un cas de plus. Suite complète : **474 tests, tous OK.**
Navigateur (390 px, serveur LOCAL via un `.env` temporaire, `SondeTest`) : programme « Coach
test » au bloc terminé → « 3 semaines entraînées sur 3 · 3 séances · 2 en progrès · 1 stable »,
squat « 105 kg × 8 · tu étais à RIR 0 (visé : 1) — refais 105 kg », presse « 135 kg × 10 ·
bloqué à 150 kg depuis 3 séances », dips « 13 reps », curl « Pas fait » ; « Démarrer le bloc
suivant » → plan neuf en base (105 / 135 / 13 reps en semaine 1, qui remonte ensuite), la vieille
correction manuelle à 160 kg effacée, bloc daté d'aujourd'hui, « SEMAINE 1 SUR 3 ». Zéro erreur
console. ⚠️ `.env` n'est PAS ignoré par Git : le supprimer après chaque vérification locale.
⚠️ Demande un NOUVEL APK (et le serveur déployé avant, pour `nouveau_bloc_de`).

## Les tarifs du coaching, et un bug de CSS qu'ils ont révélé — 16/11/2026

Hafiz a fixé ses prix, en deux temps (sa première version ne chiffrait que
deux formules, la seconde les trois) : **programme personnalisé 15 000
FCFA/mois**, **programme + coaching 25 000**, **programme + coaching +
nutrition 45 000**. Ils sont écrits en clair dans `site/index.html`
(`<p class="prix">`).
Les CARTES ont pris ses mots (« Programme + coaching » au lieu de « Suivi
mensuel »), et les `<option>` du formulaire avec elles — mais **jamais leurs
`value`** (`programme`, `suivi`, `suivi_nutrition`), qui sont les clés
connues du serveur et vérifiées par `test_listes_site_coaching.py`.
⚠️ **LE PROGRAMME SEUL N'EST PAS MENSUEL.** « / mois » avait d'abord été
écrit sur les trois (il ne l'avait pas précisé, et les trois formules
ressemblaient à une échelle de services mensuels) ; l'assomption a été
SIGNALÉE plutôt que déduite en silence, et Hafiz a répondu « oui, mensuel —
sauf celui du programme ». Sa carte porte donc « paiement unique », les deux
autres « / mois ». C'est le `<span class="prix-periode">` qui le dit, jamais
le nombre : en changeant un tarif, c'est lui qu'il faut relire.
L'étiquette « LE PLUS COMPLET » a DÉMÉNAGÉ sur la troisième carte : elle
était sur celle du milieu, alors que la dernière contient les deux autres —
la page se contredisait.
Les nombres portent une espace INSÉCABLE (`15 000`) et le suffixe est en
`nowrap` : sur trois colonnes, la carte est étroite et la barre de « / mois »
se retrouvait séparée de son mot en fin de ligne.

### ⚠️ `.carte p` ÉCRASAIT TROIS RÈGLES DEPUIS LE DÉBUT

En mesurant le style vraiment appliqué (et pas en regardant l'image), le tarif
s'affichait **en gris à 16 px**, alors que `.prix` demande de l'or à 22 px.
Cause : une formule est un `<article class="carte formule">`, et `.carte p`
(une classe + un élément) l'emporte sur `.prix` (une classe seule). Deux
autres règles tombaient dans le même piège sans que ça saute aux yeux :
- `.pour` (la phrase « Pour qui… ») perdait sa couleur et sa taille ;
- `.etiquette` (« LE PLUS COMPLET ») s'affichait en **gris pâle à 16 px sur
  son fond doré** au lieu du noir à 11 px — presque illisible — et, comme
  `.formule` est une colonne flex, elle était ÉTIRÉE sur toute la largeur de
  la carte au lieu de tenir à son texte (`align-self: flex-start`).

Les trois sont maintenant portées par `.carte` (`.carte .prix`, `.carte .pour`,
`.carte .etiquette`), ce qui les fait gagner. Ces défauts existaient AVANT ce
lot : ils étaient invisibles tant que la ligne de prix ne disait qu'une phrase
grise de remplacement. LEÇON, la même que le 01/10/2026 : on juge l'esthétique
à l'image, jamais la géométrie ni le style appliqué — ceux-là se MESURENT
(`getComputedStyle`).

Vérifié en 390 px et en 1024 px : tarif en or 22 px, étiquette noire sur or
large de 141 px, aucun débordement, et le reste de la page inchangé.

## La lecture des demandes passe sur le site (`site/admin.html`) — 16/11/2026

Demande de Hafiz, le lendemain du site : « oui mets la lecture des demandes
sur le site ». Jusque-là elles se lisaient dans l'app (voir la section
précédente), ce qui mêlait deux choses sans rapport et demandait un APK pour
corriger un écran d'administration.

### Ce qui protège une page de connexion posée sur un site public

- **LA PAGE N'A AUCUN POUVOIR PROPRE.** C'est le serveur qui refuse : 401 sans
  jeton, 403 pour un compte ordinaire. Copiée telle quelle ailleurs, elle ne
  montrerait rien à personne. Aucun endpoint n'a été ouvert ni assoupli pour
  elle : elle appelle `/auth/connexion` et les deux routes `/admin/coaching/*`
  qui existaient déjà.
- **`noindex` + aucun lien depuis la page publique.** Un formulaire de
  connexion référencé par Google attire les robots qui essaient des mots de
  passe. Ce n'est PAS ce qui protège les demandes — c'est une porte qu'on ne
  montre pas, rien de plus, et c'est écrit tel quel dans le code pour que
  personne ne s'y fie.
- **Un compte non administrateur est refusé à la connexion**, et le jeton
  qu'on vient d'obtenir pour lui est RENDU tout de suite
  (`POST /auth/deconnexion`) : on ne garde pas un jeton qui ne sert à rien.
- **« Se déconnecter » détruit la session côté serveur**, il ne se contente
  pas d'oublier le jeton ici. Vérifié : le même jeton répond 401 juste après.

### ⚠️ LE VRAI DANGER ÉTAIT L'INVERSE DE CELUI QU'ON CROIT

Le risque n'est pas qu'un inconnu lise les demandes (le serveur l'en empêche) :
c'est qu'une DEMANDE lise la page. N'importe qui peut écrire ce qu'il veut dans
le formulaire public ; si ce texte était posé dans la page d'administration
avec `innerHTML`, il suffirait d'envoyer une demande contenant une balise de
script pour qu'elle s'exécute DANS la page où vit le jeton — et le voler.

Tout passe donc par `createElement` + `textContent`, et
`test_site_admin.py` interdit `innerHTML`, `outerHTML`, `insertAdjacentHTML`
et `document.write` dans les trois fichiers JS du site.
VÉRIFIÉ POUR DE VRAI, pas seulement par un test de texte : une demande
contenant `<script>window.PIEGE=1</script>` dans le prénom, une balise `img`
à `onerror` dans le contact et un script dans le message a été déposée, puis
dépliée dans la page → `window.PIEGE` reste `undefined`, zéro balise créée,
tout s'affiche en toutes lettres.

**UN TROU LATENT TROUVÉ AU PASSAGE, dans la page PUBLIQUE** : `script.js`
affichait ses messages avec `innerHTML`, et un de ceux-là RECOPIE la valeur
envoyée (« Objectif inconnu : … »). Un visiteur pouvait donc se faire renvoyer
une balise — contre lui-même seulement, mais c'était une vraie brèche. Les
messages passent maintenant par `textContent` (le gras du message de réussite
est construit en DOM). Vérifié en forçant un objectif piégé : le texte
s'affiche littéralement, rien ne s'exécute.

### `site/commun.js` : l'adresse de l'API n'est écrite qu'une fois

La page de lecture avait besoin des mêmes choses que le formulaire (adresse,
délai de 70 s, lecture des erreurs). Les recopier aurait créé une SECONDE
définition de l'adresse — exactement ce qui a fait appeler `localhost` à tout
le monde le 21/09/2026. Elles vivent donc dans un fichier partagé, et un test
vérifie qu'un seul fichier du site porte l'adresse en ligne.

### La page

Deux vues dans un seul fichier (connexion / liste), basculées par `hidden`.
La liste donne un résumé chiffré, des filtres par état avec leurs effectifs,
et une carte dépliable par demande : tous ses champs en français, la date, et
quatre boutons d'état. Le contact devient un lien `mailto:` ou `tel:` quand on
le reconnaît sans ambiguïté — **le schéma vient de nous, jamais de la saisie**,
sinon un contact pourrait porter un `javascript:`. Le changement d'état est
optimiste et RECHARGE la vérité en cas d'échec (règle du 04/09/2026). La DA
est celle du site, donc celle de l'app.

### Vérifié

Tests : `backend/tests/test_site_admin.py` (7 cas). Suite complète :
**481 tests, tous OK.** **Cinq mutations vues échouer**, chacune sur son cas : `noindex` retiré, `innerHTML` réintroduit,
lien vers la page admin posé sur la page publique, appel réintroduit dans
l'app, adresse de l'API recopiée dans `admin.js`.

DANS LE NAVIGATEUR (site + backend LOCAUX, 390 px puis 1024 px, quatre
demandes dont une piégée) : un compte ordinaire est refusé et son jeton rendu
(`POST /auth/deconnexion` vu dans le panneau réseau) ; le compte admin ouvre
la liste (« 4 demandes reçues · 3 à traiter »), les filtres comptent juste,
une demande se déplie sur tous ses champs en français avec son contact en
`mailto:` et un autre en `tel:+33612345678` ; passer Léa à « Acceptée » est
bien enregistré en base et les compteurs suivent ; un jeton inventé est oublié
avec « Ta session a expiré » ; « Se déconnecter » rend le jeton inutilisable
(401) ; la session survit à un rechargement. Aucun débordement, toutes les
cibles à 44 px (le bouton « Se déconnecter », mesuré à 39, a été corrigé), et
sur grand écran la colonne fait 680 px centrés. Le formulaire PUBLIC a été
rejoué après le partage de `commun.js` : demande envoyée, enregistrée, message
de réussite complet.

## Les progrès rangés par exercice — 19/11/2026

Demande de Hafiz : « ajoute un rangement des progrès par exercice : on clique sur un exercice en
particulier et on voit les perfs qu'on a déjà faites ».

- **Progrès → « MES EXERCICES (N) »**, juste après l'activité : tous les exercices déjà faits,
  RANGÉS PAR GROUPE MUSCULAIRE (Pectoraux, Dos…, puis « Autres »), chacun avec « N séances ·
  record 120 kg × 8 » et un chevron. `rangerExercicesParGroupe(entrainements, groupeDe, ordre)`
  (`src/logic/progres.js`) — le groupe vient de `groupeDeLExercice` avec les corrections du
  joueur, la MÊME règle que le volume par groupe : un exercice n'est jamais rangé ici ailleurs
  que là. La règle est reçue en paramètre (pas importée) pour que progres.js reste sans
  dépendance et testable ; si elle plante, l'exercice tombe dans « Autres ».
- **Toucher un exercice ouvre SA PAGE** (`vue === 'progresExercice'`,
  `src/screens/entrainement/vueProgresExercice.js`, état `exerciceProgres`) : tuiles RECORD,
  1RM ESTIMÉ (pas au poids du corps), SÉANCES, DERNIÈRE FOIS ; la courbe (mêmes mesures que
  Progrès) ; puis **TOUTES les séances** de l'exercice, la plus récente d'abord, avec le type de
  séance, la meilleure série et chaque série (RIR compris). La séance où le record est NÉ porte
  un badge « RECORD » (à égalité, la plus ancienne). Calcul : `resumeExercice` (progres.js).
- Toucher une séance ouvre son DÉTAIL, et le retour (lien comme retour Android) ramène sur la
  page de l'exercice, pas sur Progrès : `vueRetourDetail` = `'progresExercice'` tant qu'un
  exercice est ouvert. Idem après suppression d'une séance depuis le détail.
- **Un record de « Mes records » ouvre aussi la page de son exercice** (il ne faisait que
  changer la courbe). La section « Courbe par exercice » de Progrès est inchangée.
- `dernieresSeancesExercice` renvoie aussi `programme_id` (pour nommer la séance).
- Tests : 14 cas de plus dans `harnais_progres.mjs` (rangement, « Autres » à la fin, règle qui
  plante, record à sa première date, meilleure série par séance, 1RM qui ne vient pas forcément
  de la série la plus lourde, poids du corps, données abîmées). **4 mutations vues échouer.**
  Suite complète : **481 tests, tous OK.**
- Navigateur (390 px, serveur LOCAL via `.env` temporaire, `SondeTest`) : 14 exercices rangés
  par groupe ; « developpe couche » → record 120 kg × 8 du 6 octobre, 1RM 152 kg, 5 séances
  listées série par série (virgule décimale), badge RECORD sur le 6 octobre ; séance touchée →
  détail → « ← Retour à « developpe couche » » ramène sur la page ; un record de « Mes records »
  ouvre la page de « presse coach ». Aucun débordement, zéro erreur console.
  ⚠️ Demande un NOUVEL APK (côté app seulement, rien à déployer sur le serveur).

## Trois nouveautés : log, notes, titres sans vérification — 03/12/2026

Demande de Hafiz, en trois lignes : « si on clique directement sur un exercice pendant la
séance, on peut accéder à son log », « pour les titres on n'aura plus à vérifier les perfs, la
perf est validée de base mais sa vérification va donner droit à un badge de vérification »,
et « l'ajout de notes sur l'exercice pendant la séance ».

### 1. Le journal d'un exercice depuis la séance

- Le NOM de l'exercice, dans l'écran de séance, est devenu touchable (« › » à côté) : il ouvre
  la PAGE DE L'EXERCICE de Progrès (record, 1RM, courbe, toutes ses séances — 19/11/2026).
- La séance CONTINUE, réduite : le bandeau « SÉANCE EN COURS » coiffe la page, et le retour
  (« ← Retour à la séance », comme le retour Android) ramène DANS la séance, pas dans Progrès.
  `ouvrirPageExercice(nom, depuis)` / `fermerPageExercice()` (EntrainementScreen) retiennent
  d'où l'on vient (`retourPageExercice` = 'seance' ou 'historique') ; si la séance a été
  terminée entre-temps, le retour retombe sur Progrès.

### 2. Titres et classement par exercice : toutes les perfs comptent

PÉRIMÈTRE TRANCHÉ PAR HAFIZ (question posée deux fois) : « Titres + classement par exercice ».
- `classerParExercice` (classement.js) et `classer_par_exercice` (logique.py) classent TOUTE
  perf ayant une valeur, déclarée comprise, et portent `verifieExo` / `verifie_exo`. Les titres
  (titres.js) en découlent et portent `verifie`.
- Un badge VERT « VÉRIFIÉ » (`src/components/BadgeVerifie.js`) marque une perf vérifiée sur la
  ligne du classement « Par exercice » et sur le titre au Profil. Les textes d'explication
  (Compétition, Profil, statuts des Perfs, Paliers) disent la nouvelle règle.
- ⚠️ CE QUI NE CHANGE PAS : l'ARÈNE, la LIGUE, le classement GLOBAL, PAR POIDS et SALLES restent
  sur les perfs VÉRIFIÉES uniquement (`perfsVerifiees` / `scoreSP` inchangés). Deux tests le
  verrouillent : `test_une_perf_declaree_ne_compte_toujours_pas_pour_la_ligue` et le cas de
  parité `par_exercice_les_declarees_comptent` (cas_classement.json).
- ⚠️ CONSÉQUENCE À CONNAÎTRE : une perf DÉCLARÉE peut prendre la tête d'un exercice devant des
  perfs vérifiées (vu en local : un « Hafiz » à 180 kg déclarés passe 1er du développé couché,
  sans badge). C'est la règle demandée ; le badge est ce qui fait la différence.

### 3. Les notes d'un exercice pendant la séance

- Serveur : table `notes_seance` (entrainement, exercice, note ; UNIQUE par exercice et par
  séance, `ON DELETE CASCADE`), champ facultatif `notes: {exercice: texte}` sur
  `POST /joueurs/{id}/entrainements` ET `PUT /entrainements/{id}`. `nettoyer_notes` (main.py) :
  espaces retirés, notes vides jetées, 500 caractères max par note (`LONGUEUR_MAX_NOTE`),
  50 notes max — 400 au-delà. Relues dans chaque séance (`notes`), en UNE requête de plus pour
  toute la liste (coût fixe). Une CORRECTION sans le champ `notes` les garde (un ancien APK qui
  corrige une séance ne les efface pas). Renommer un exercice emporte ses notes (`RENOMMAGE_VIDE`
  a une clé `notes`). La suppression d'une séance les efface aussi explicitement.
- App : sous le nom de l'exercice, « Ajouter une note » ouvre un champ (500 caractères) ; une
  note écrite reste affichée. La DERNIÈRE note prise sur cet exercice se relit au-dessus
  (« Note du 03/12/26 : « Banc cran 3… » », `derniereNoteExercice`, progres.js). Les notes sont
  gardées avec la séance en cours (mémoire du téléphone), partent avec elle
  (`notesPourEnvoi`, seanceLibre.js : seulement les exercices encore dans la séance, nettoyées,
  tronquées) — y compris par la file d'attente. Elles s'affichent dans le journal déplié, dans
  le détail d'une séance passée et sur la page de l'exercice. Retirer un exercice retire sa note.

### Vérifié

Tests : `test_api_notes_seance.py` (8 cas), +2 dans `test_logique.py`, +1 cas de parité, +4
dans `harnais_progres.mjs`, +3 dans `harnais_seance_libre.mjs`. **10 mutations sur 11 vues
échouer** ; la 11e (« la suppression d'une séance garde ses notes ») ne peut PAS échouer : la
cascade de la clé étrangère (activée sur SQLite comme sur Postgres) efface déjà les notes,
l'effacement explicite n'est qu'une ceinture de plus. Suite complète : **490 tests, tous OK.**
Navigateur (390 px, serveur LOCAL, `SondeTest` dont toutes les perfs sont déclarées) : arène
toujours « DÉBUT » (0 perf vérifiée) ; titre « N°3 · Curl barre » gagné avec une perf déclarée,
sans badge ; Compétition → Exercice → Développé couché : SondeTest 7e sans badge, les perfs
vérifiées avec « VÉRIFIÉ » ; en séance libre, toucher « developpe couche › » ouvre sa page avec
le bandeau de séance, « ← Retour à la séance » y ramène (chrono intact) ; note saisie, gardée en
mémoire, envoyée avec la séance et relue en base ; la séance suivante affiche « Note du
03/12/26 » ; le détail de la séance montre la note. Zéro erreur console.
⚠️ Demande un NOUVEL APK, et le serveur déployé AVANT (table et champ `notes`, nouvelle règle
du classement par exercice côté API).

## Progrès : « Mes exercices » se replie — 04/12/2026

Demande de Hafiz : « on doit pouvoir réduire le log des exercices dans progrès et le dérouler
si on veut ». La liste « MES EXERCICES (N) » (19/11/2026) devient un en-tête touchable (44 px,
« Réduire » / « Dérouler » + chevron) ; repliée, elle garde un résumé (« 5 groupes
musculaires · touche pour dérouler ») et la courbe remonte juste dessous.
- DÉROULÉE PAR DÉFAUT : c'est la porte d'entrée vers le journal de chaque exercice. L'état
  (`exercicesProgresOuverts`) vit dans EntrainementScreen — jamais de hook dans une vue — donc
  le choix tient tant que l'app est ouverte.
- Vérifié (390 px, serveur LOCAL, `SondeTest`) : repliée → résumé seul ; dépliée → les
  14 exercices rangés par groupe ; aucun débordement, zéro erreur console. Côté app seulement :
  demande un nouvel APK, rien à déployer sur le serveur.

## Backend (backend/) — Python + FastAPI + SQLite

- `logique.py` = portage exact de classement.js (tests dans test_logique.py). `duels.py` et
  `defis.py` = portages de la logique équivalente côté front (voir sections ci-dessus).
- Au démarrage (`@app.on_event("startup")`), si la table `joueurs` est VIDE, `main.py` insère
  automatiquement les 5 joueurs de démo de mockData.js (IronMax, SarahFit, KenzoLift, NoraRun,
  Djibril93) avec leurs perfs et points, pour que les classements ne soient jamais vides.
- Lancer : `cd backend && pip install -r requirements.txt && uvicorn app.main:app --reload --host 0.0.0.0`
  (`--host 0.0.0.0` nécessaire pour que le téléphone puisse joindre le serveur en mode LAN).
  Note : en dev, `--reload` a semblé se bloquer après plusieurs modifications de fichiers d'affilée
  (le process ne redémarrait plus) — si `/docs` ne reflète pas tes derniers changements, redémarre
  le serveur manuellement (Ctrl+C puis relance) plutôt que de compter sur le rechargement auto.
- Tests : `cd backend && python -m unittest discover tests` (490 tests, tous OK).
- Défis et séances SONT branchés au front depuis le 24/09/2026 (voir « Lot du 24/09/2026 »).

## À faire (voir roadmap dans docs/CONTEXTE.md)

- Variantes « reps avec lest » des tractions/dips
- Vrai quorum de votes pour les vidéos (actuellement : le premier vote décide, pas de quorum —
  voir "Upload vidéo + validation communauté")
- Historique des DÉCISIONS de vote (qui a validé/refusé, quand) affiché quelque part dans
  l'app — la trace existe déjà en base (`preuves_video`), juste pas montrée. ATTENTION : ceci
  ne pourra JAMAIS inclure le contenu vidéo lui-même, qui est supprimé du disque dès la
  résolution du vote (voir "Aucun stockage permanent des vidéos", 20/08/2026) — seul un
  historique de STATUTS est possible, pas un historique de VIDÉOS.
- Mode Royale (multijoueur, un seul en tête)
- Vrai temps réel pour les duels ET le chat de clan (push serveur / WebSocket) — actuellement polling
  toutes les 3 secondes, ça marche mais c'est moins réactif qu'un vrai push
- Suivre `serieJours` côté serveur (non affiché depuis le retrait du badge, 10/11/2026). Les
  victoires/défaites sont comptées depuis le 13/11/2026 (voir « Bilan des duels réel »)
- Vrai système de "salle partenaire" CERTIFIÉE pour la vérification "salle" — depuis le
  09/08/2026, n'IMPORTE QUEL autre joueur peut valider via le code partenaire (voir "Validation
  sans vidéo"), ce n'est pas encore un vrai compte "salle" affilié/vérifié par le Club SP. Reste
  aussi l'auto-application pour le joueur `affilieSalle` lui-même (voir "Comptes sécurisés")
- ⚠️ `duels_du_joueur` (`basededonnees.py`, route `GET /joueurs/{id}/duels`) emprunte encore UNE
  CONNEXION PAR DUEL. L'app ne l'appelle pas : l'historique affiché passe par
  `historique_duels` (13/11/2026), à coût fixe. À regrouper si un jour quelqu'un l'appelle.
- Vraies illustrations d'avatar (physique/équipement qui évolue) — actuellement juste
  couleur/anneau/emblème, voir "Avatar évolutif"
- Reprendre une séance interrompue SANS serveur : impossible depuis le 26/09/2026 (on reste à
  l'écran « Serveur injoignable »). La séance n'est pas perdue — elle attend dans la mémoire
  locale — mais on ne peut pas continuer à s'entraîner tant que le serveur ne répond pas. À
  traiter par un chemin explicite si le besoin se présente, jamais par le retour d'un mode
  hors-ligne complet (voir « Le mode hors-ligne est supprimé »)
- Changer la DATE ou le PROGRAMME d'une séance déjà enregistrée (ses séries et sa durée se
  corrigent depuis le 14/11/2026, voir « Plafond des perfs, séance enregistrée corrigeable »)
- Un programme « vidé » d'un jour (🗑 dans la semaine type) reste dans « Mes programmes » sans
  aucun jour — à supprimer à la main avec ✕ s'il n'est plus voulu (pas de ménage automatique)
- Volume par groupe musculaire : seule la SEMAINE EN COURS est affichée (pas d'historique des
  semaines passées, pas de graphique d'évolution) — voir "Entraînement v2"
- Écran de progression PAR EXERCICE (toutes les séances d'un mouvement + courbe) — proposé à
  Hafiz le 12/08/2026, non retenu pour l'instant (il a choisi suggestion + records + stagnation)
- Renommer un CYCLE : fait le 14/11/2026 (« Renommer » dans « Mes programmes »).
  AJOUTER une séance à un cycle se fait depuis le 24/09/2026 (« ➕ Ajouter une séance »).
  Ajouter/retirer un JOUR se fait depuis le 07/09/2026 avec les puces de « Mes programmes »
  (voir « Entraînement v5 »), et ses séances restent éditables une par une
- IDÉE DE HAFIZ (12/08/2026) : transformer la SEMAINE TYPE en un programme à part entière
  (un objet « ma semaine » sauvegardable/partageable, plutôt qu'un simple assemblage de
  programmes par jour) — à creuser quand le reste sera stabilisé
- Vérifier le rappel d'entraînement (notifications locales) sur un vrai téléphone via l'APK —
  voir "Entraînement v2" (non testé en réel, caché sur web)
- Générer un code de secours pour les comptes créés avant le 12/08/2026 (aucun code tant que le
  joueur n'en génère pas un dans « Sécurité du compte »)

## Conventions

- Code et commentaires en français ; peu de dépendances
