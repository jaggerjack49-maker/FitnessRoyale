// Écran Entraînement : programmes créés par l'utilisateur + journal de séance
// (workout log) + surcharge progressive.
//
// IMPORTANT : cette section est INDÉPENDANTE du système de paliers Fitness Royale.
// Rien ici ne touche aux perfs officielles (onglet Perfs) — c'est un outil de
// suivi perso pur. Les exercices sont en texte libre, pas besoin de coller
// au barème.
//
// Mode hors-ligne : programmes et séances vivent d'abord en état local
// (fonctionne sans serveur) ; si connecté, chaque création est synchronisée
// au serveur en tâche de fond (comme le reste de l'app).
import { useCallback, useEffect, useRef, useState } from 'react';
import { View, Text, TouchableOpacity, ScrollView, ActivityIndicator } from 'react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { colors, espacement } from '../theme';

import * as api from '../api';
import { programmesStandards, joursSemaine } from '../data/programmesStandards';
import {
  groupesMusculaires, lundiDeLaSemaine, compterSeriesParGroupe,
  exercicesDeLaPeriode, totalSeriesFaites, basculerGroupeEnPlus, groupeDeLExercice,
} from '../data/groupesMusculaires';
import { tousLesRecords } from '../logic/surchargeProgressive';
import { jourDeLaSeance, seriesSansJour } from '../logic/dateSeance';
import * as reglages from '../reglages';
import { PREFERENCES_DEFAUT } from '../logic/reglages';
import * as stockageSeance from '../stockageSeance';
import usePlaceDefilement from '../usePlaceDefilement';
import useRetour from '../useRetour';
import CarteNutrition from '../components/CarteNutrition';
import { TexteIcone, LibelleIcone } from '../components/Icones';
import TableauProgression from '../components/TableauProgression';



import { semaineDuBloc, ecartsDuBlocComplet, semainesARecalculer } from '../logic/bloc';
import {
  enISO, programmesPrevusLe, seancesARattraper, cleRattrapage,
  rattrapagesVisibles, masquesAGarder,
} from '../logic/rattrapage';
import {
  objectifDepuisSeries, dureeReelleMinutes, lireRirSaisi, notesPourEnvoi,
} from '../logic/seanceLibre';
import { brouillonDepuisSeance, correctionDepuisBrouillon } from '../logic/correctionSeance';
import { reposDe, libelleEtape, prochaineEtape } from '../logic/repos';
import MinuteurRepos from '../components/MinuteurRepos';
import { ligneVide, exercicesDepuisLignes, deplacerLigne, detecterRenommages } from '../logic/lignesProgramme';
import { aujourdhui } from './entrainement/outils';
import { styles } from './entrainement/styles';
import { vueDetailSeance } from './entrainement/vueDetailSeance';
import { vueNouveauProgramme } from './entrainement/vueNouveauProgramme';
import { vueSeance } from './entrainement/vueSeance';
import { BandeauSeanceEnCours, ConfirmationSuppression } from './entrainement/composantsSeance';
import { lireCacheEntrainement, ecrireCacheEntrainement } from '../cacheEntrainement';
import { vueProgrammes } from './entrainement/vueProgrammes';
import { vueBibliotheque } from './entrainement/vueBibliotheque';
import { vueSuivi } from './entrainement/vueSuivi';
import { vueProgres } from './entrainement/vueProgres';
import { vueProgresExercice } from './entrainement/vueProgresExercice';
import { EnteteSousEcran } from './entrainement/sousEcran';
import { vueAccueil } from './entrainement/vueAccueil';





















































// `idLocal` : sous quel compte ranger la séance en cours et la file d'attente
// sur CE téléphone (voir src/stockageSeance.js). C'est simplement `moi.id`
// depuis le 26/09/2026 : il n'existe plus d'identité de démonstration sous
// laquelle une séance pourrait se ranger par erreur. L'app passait auparavant
// par un paramètre `idStockage` pour couvrir ce cas ; il a disparu avec le
// mode hors-ligne.
export default function EntrainementScreen({
  moi, ajouterSeanceLocale, rechargerSeances, actif = true,
}) {
  const idLocal = moi.id;
  // Les vues de cet onglet. Depuis la refonte du 26/10/2026, l'accueil n'est
  // plus qu'un HUB : les sections lourdes vivent dans leur propre sous-écran.
  // 'accueil' | 'programmes' | 'suivi' | 'historique' | 'nutrition'
  // | 'nouveauProgramme' | 'seance' | 'historiqueDetail' | 'tableau'
  // | 'progresExercice' (la page d'un exercice, 19/11/2026)
  const [vue, setVue] = useState('accueil');

  // ---- Garder sa place dans l'accueil (14/09/2026, demande de Hafiz) ----
  // Chaque vue (détail d'une séance passée, nouveau programme, séance) est un
  // écran À PART : y aller DÉTRUIT la page d'accueil, et revenir en recrée une
  // neuve… qui repartait tout en haut. Ouvrir une séance de l'historique, tout
  // en bas, obligeait à tout redescendre en sortant. Voir usePlaceDefilement.
  const placeAccueil = usePlaceDefilement('accueil');
  // Chaque sous-écran garde SA propre place : revenir sur « Mes programmes »
  // après avoir ouvert un tableau ne doit pas tout remonter en haut.
  const placeProgrammes = usePlaceDefilement('programmes');
  const placeSuivi = usePlaceDefilement('suivi');
  const placeHistorique = usePlaceDefilement('historique');
  const placeNutrition = usePlaceDefilement('nutrition');
  // Le journal nutrition (en bas) remonte l'écran quand on touche un jour,
  // pour voir ce jour dans la carte du haut (12/11/2026). La ref du hook est
  // stable, donc cette combinaison l'est aussi.
  const defilementNutrition = useRef(null);
  const refNutrition = useCallback((noeud) => {
    defilementNutrition.current = noeud;
    placeNutrition.ref(noeud);
  }, []);
  const placeBiblio = usePlaceDefilement('bibliotheque');
  const [programmes, setProgrammes] = useState([]);
  const [entrainements, setEntrainements] = useState([]);
  const [chargement, setChargement] = useState(false);
  const [erreur, setErreur] = useState(null);
  // Où en est le chargement des données du serveur (16/09/2026) :
  // 'jamais' | 'en_cours' | 'ok' | 'echec'. Séparé de `erreur`, qui sert aussi
  // aux messages des autres actions (enregistrer, supprimer…).
  const [etatChargement, setEtatChargement] = useState('jamais');
  // D'OÙ VIENNENT LES DONNÉES AFFICHÉES (15/11/2026, voir src/cacheEntrainement.js) :
  // 'fraiche' = la réponse du serveur de CETTE visite ; 'cache' = celle de la
  // visite précédente, gardée sur le téléphone, en attendant la mise à jour ;
  // 'cache_echec' = la mise à jour n'a pas pu arriver. L'écran le DIT.
  const [fraicheur, setFraicheur] = useState('fraiche');
  // Chaque mise à jour ratée PENDANT qu'on affiche la mémoire relance un essai
  // (le bandeau promet « l'app réessaie toute seule », il faut que ce soit vrai).
  const [echecsMiseAJour, setEchecsMiseAJour] = useState(0);
  const tentativesChargement = useRef(0);
  const chargementEnCours = useRef(false);

  // ---- Formulaire NOUVEAU PROGRAMME (= un CYCLE complet sur la semaine) ----
  // On choisit obligatoirement les JOURS travaillés, puis pour CHAQUE jour sa
  // séance (nom + exercices). Poser ce programme dans le calendrier remplit
  // ensuite tous ces jours automatiquement.
  const [nomProgramme, setNomProgramme] = useState('');
  const [joursChoisis, setJoursChoisis] = useState([]); // ['lundi', ...]
  // { lundi: { nom: 'Push', lignes: [ligneVide(), …] }, ... } — les lignes ont
  // la forme de src/logic/lignesProgramme.js, comme dans l'éditeur de séance.
  const [seancesParJour, setSeancesParJour] = useState({});
  const [jourEnEdition, setJourEnEdition] = useState(null); // jour déplié dans le formulaire
  // Le jour dont la bibliothèque d'exercices est ouverte (un seul à la fois).
  const [biblioJour, setBiblioJour] = useState(null);
  const [cycles, setCycles] = useState([]);

  // Quelle séance est DÉROULÉE dans « Mes programmes » (on voit ses exercices
  // sans ouvrir l'éditeur).
  const [seanceDeroulee, setSeanceDeroulee] = useState(null);
  // Les programmes complets dont on affiche le détail en entier (28/08/2026,
  // demande de Hafiz : « une option pour afficher le détail du programme ou
  // non »). Dérouler séance par séance restait possible, mais il fallait le
  // faire une par une pour voir sa semaine.
  const [cyclesDeroules, setCyclesDeroules] = useState([]);
  // AJOUTER UNE SÉANCE À UN PROGRAMME EXISTANT (24/09/2026, demande de Hafiz).
  // Un cycle était figé à sa création : ajouter un jour obligeait à tout
  // supprimer et tout refaire. `cycleQuiRecoit` = l'id du cycle dont le
  // formulaire est ouvert (null = aucun).
  const [cycleQuiRecoit, setCycleQuiRecoit] = useState(null);
  const [joursNouvelleSeance, setJoursNouvelleSeance] = useState([]);
  // Le message de ce formulaire s'affiche DANS le formulaire : `erreur`
  // vit en bas de page, donc hors de vue au moment où on ajoute la séance.
  const [messageAjoutSeance, setMessageAjoutSeance] = useState(null);

  function basculerDetailCycle(id) {
    setCyclesDeroules((liste) =>
      liste.includes(id) ? liste.filter((x) => x !== id) : [...liste, id]);
  }

  // Suppression en DEUX temps : la croix arme la question, un second geste
  // confirme. Contient la clé de l'élément visé ('cycle-3', 'prog-7'…).
  const [suppressionAConfirmer, setSuppressionAConfirmer] = useState(null);
  // Renommer un programme COMPLET (14/11/2026) : { id, nom } du programme dont
  // le champ de nom est ouvert dans « Mes programmes », sinon null.
  const [cycleEnRenommage, setCycleEnRenommage] = useState(null);

  // ---- Volume : objectif de séries par groupe musculaire (« body part ») ----
  // objectifs = { Pectoraux: 12, ... } ; correctionsGroupes = { 'Mon exo': 'Dos' }
  const [objectifsSeries, setObjectifsSeries] = useState({});
  const [correctionsGroupes, setCorrectionsGroupes] = useState({});
  // Les groupes AJOUTÉS au principal (15/11/2026) : { 'Développé couché': ['Triceps'] }.
  const [groupesEnPlus, setGroupesEnPlus] = useState({});
  const [volumeOuvert, setVolumeOuvert] = useState(false);
  // Quel groupe musculaire montre ses dernières séries (null = aucun).
  const [groupeDeploye, setGroupeDeploye] = useState(null);
  const [editionObjectifs, setEditionObjectifs] = useState(false);
  const [brouillonObjectifs, setBrouillonObjectifs] = useState({}); // saisie en cours (texte)
  const [exerciceAClasser, setExerciceAClasser] = useState(null);
  const [recordsOuverts, setRecordsOuverts] = useState(false);
  // « Mes exercices » de Progrès se replie et se déroule (04/12/2026, demande de
  // Hafiz) — déroulée par défaut : c'est la porte d'entrée vers le journal.
  const [exercicesProgresOuverts, setExercicesProgresOuverts] = useState(true);
  // L'écran « Progrès » (08/11/2026) : l'exercice dont on regarde la courbe
  // (null = le plus pratiqué), la mesure tracée, et la liste complète des
  // exercices dépliée ou non.
  const [exerciceCourbe, setExerciceCourbe] = useState(null);
  const [mesureCourbe, setMesureCourbe] = useState('charge');
  const [tousExercicesCourbe, setTousExercicesCourbe] = useState(false);
  // LA PAGE D'UN EXERCICE (19/11/2026) : son nom, ou null. Tant qu'elle est
  // ouverte, le détail d'une séance passée REVIENT sur elle (pas à Progrès).
  const [exerciceProgres, setExerciceProgres] = useState(null);
  const vueRetourDetail = exerciceProgres ? 'progresExercice' : 'historique';
  // D'OÙ la page d'un exercice a été ouverte (03/12/2026) : depuis Progrès,
  // ou en touchant le nom d'un exercice PENDANT la séance (demande de Hafiz :
  // « si on clique directement sur un exercice pendant la séance, on peut
  // accéder à son log »). Le retour ramène d'où l'on vient.
  const [retourPageExercice, setRetourPageExercice] = useState('historique');

  function ouvrirPageExercice(nom, depuis = 'historique') {
    setExerciceProgres(nom);
    setRetourPageExercice(depuis);
    setVue('progresExercice');
  }

  function fermerPageExercice() {
    setExerciceProgres(null);
    // Revenir sur la séance seulement si elle existe encore (elle a pu être
    // terminée ou quittée entre-temps, depuis le bandeau).
    setVue(retourPageExercice === 'seance' && seanceEnCours ? 'seance' : 'historique');
    setRetourPageExercice('historique');
  }

  // LES NOTES DE LA SÉANCE EN COURS (03/12/2026, demande de Hafiz : « l'ajout
  // de notes sur l'exercice pendant la séance ») : { exercice: texte }, et
  // l'exercice dont le champ de note est ouvert.
  const [notesSeance, setNotesSeance] = useState({});
  const [noteOuverte, setNoteOuverte] = useState(null);

  // ---- Les séances à rattraper que l'utilisateur a MASQUÉES (08/11/2026) ----
  // Une préférence d'AFFICHAGE, propre à ce téléphone : elle vit dans
  // AsyncStorage, rangée par joueur, et jamais sur le serveur (rien à
  // partager, rien à garantir — au pire, la section réapparaît). Les règles
  // (quoi montrer, quoi garder en mémoire) vivent dans src/logic/rattrapage.js.
  const cleMasques = `fitnessRoyale.rattrapagesMasques.${moi.id}`;
  const [rattrapagesMasques, setRattrapagesMasques] = useState([]);
  useEffect(() => {
    let annule = false;
    AsyncStorage.getItem(cleMasques)
      .then((brut) => {
        if (annule || !brut) return;
        try {
          const liste = JSON.parse(brut);
          setRattrapagesMasques(Array.isArray(liste) ? liste : []);
        } catch {
          // Mémoire illisible : on affiche tout, comme avant.
        }
      })
      .catch(() => {});
    return () => { annule = true; };
  }, [cleMasques]);

  // ---- Les rappels (d'entraînement, point hebdo) ont DÉMÉNAGÉ le 08/11/2026
  // dans Profil → Paramètres → Notifications (src/components/Parametres.js et
  // src/reglages.js). Cet écran ne fait plus que tenir à jour le MESSAGE du
  // point hebdo (voir `resumeSuivi` plus bas), lui seul connaissant le volume.

  // ---- Les PRÉFÉRENCES (repos par défaut, vibration, notification de fin de
  // repos), réglées dans les Paramètres : on s'y abonne pour qu'un changement
  // s'applique tout de suite au minuteur.
  const [preferences, setPreferences] = useState(PREFERENCES_DEFAUT);
  useEffect(() => reglages.ecouterPreferences(setPreferences), []);

  // ---- Modèles standards (dépliés/repliés) ----
  const [modelesOuverts, setModelesOuverts] = useState(false);
  const [modeleEnCours, setModeleEnCours] = useState(null); // id du modèle en création

  // ---- Semaine type : jour de la semaine déplié ('lundi'…) pour choisir
  // le(s) programme(s) qui s'y répètent chaque semaine — null = replié.
  const [jourSemaineOuvert, setJourSemaineOuvert] = useState(null);

  // ---- Calendrier mensuel interactif ----
  // planning = les programmes posés sur des DATES PRÉCISES (table planning du
  // serveur) ; jourOuvert = la date sélectionnée dans la grille (détail affiché
  // sous le calendrier) ; moisAffiche = le mois montré (navigable ◀ ▶).
  const [planning, setPlanning] = useState([]);
  const [jourOuvert, setJourOuvert] = useState(null);
  const maintenant = new Date();
  const [moisAffiche, setMoisAffiche] = useState({
    annee: maintenant.getFullYear(), mois: maintenant.getMonth(),
  });
  const [choixProgrammeOuvert, setChoixProgrammeOuvert] = useState(false);
  // Le choix d'une séance à FAIRE ce jour-là (à ne pas confondre avec le
  // choix ci-dessus, qui PLANIFIE une séance pour plus tard).
  const [choixSeanceAFaire, setChoixSeanceAFaire] = useState(false);
  // Date (ISO) dont on a demandé à revoir le PRÉVU alors qu'elle est déjà
  // bouclée — pour une 2e séance le même jour.
  const [prevuAfficheLe, setPrevuAfficheLe] = useState(null);
  // Changer de jour referme ce « prévu » : revenir plus tard sur le jour
  // bouclé doit remontrer le réalisé, pas l'attendu. (Ranger la date ne
  // suffisait pas : aller sur un autre jour puis revenir le rouvrait.)
  // ⚠️ On garde la date SI c'est celle qu'on vient d'ouvrir : le lien « Faire
  // une autre séance » de l'accueil (26/10/2026) pose les deux états d'un
  // coup, et un reset aveugle effacerait sa demande au rendu suivant.
  // Changer vraiment de jour continue, lui, de refermer le prévu.
  useEffect(() => {
    setPrevuAfficheLe((actuel) => (actuel === jourOuvert ? actuel : null));
  }, [jourOuvert]);
  // Séance en cours de retouche DANS le calendrier (id du programme) — permet
  // de corriger exercices/séries/reps sans repasser par la semaine type.
  const [programmeEnEdition, setProgrammeEnEdition] = useState(null);
  // Modèle (cycle complet) en cours de placement depuis le calendrier + durée choisie.
  const [modeleAPlacer, setModeleAPlacer] = useState(null);
  const [semainesModele, setSemainesModele] = useState('4');

  // ---- Séance en cours de log ----
  const [programmeActif, setProgrammeActif] = useState(null); // null = séance libre
  const [exercicesSession, setExercicesSession] = useState([]); // [nomExercice, ...]
  const [nouvelExerciceLibre, setNouvelExerciceLibre] = useState('');
  // La bibliothèque d'exercices ouverte PENDANT une séance (07/11/2026).
  const [biblioSeance, setBiblioSeance] = useState(false);
  // L'exercice dont on regarde la fiche dans le sous-écran « Bibliothèque ».
  const [exoConsulte, setExoConsulte] = useState(null);
  const [seriesLoggees, setSeriesLoggees] = useState({}); // { exercice: [{numero_serie, reps, poids}] }
  const [champsSaisie, setChampsSaisie] = useState({}); // { exercice: { reps, poids } }
  const [enregistrementEnCours, setEnregistrementEnCours] = useState(false);
  // Quelle série est ouverte en modification : `${exercice}#${index}` ou null.
  const [serieEnEdition, setSerieEnEdition] = useState(null);
  // L'exercice dont on demande le retrait de la séance (11/11/2026) : la
  // question n'est posée que s'il a déjà des séries notées.
  const [exerciceARetirer, setExerciceARetirer] = useState(null);
  // Une saisie de série refusée (11/11/2026) : { exercice, message }. Le
  // message s'affiche DANS la carte de l'exercice, sous ses champs — affiché
  // en bas de l'écran, il finissait caché sous le minuteur de repos.
  const [erreurSaisie, setErreurSaisie] = useState(null);

  // Renommages d'exercices détectés au dernier enregistrement d'une séance,
  // en attente de la réponse « partout ou seulement ici ? ».
  const [renommages, setRenommages] = useState([]);
  const [renommageEnCours, setRenommageEnCours] = useState(false);
  // Renommage lancé depuis la liste des records (exercice + saisie en cours).

  // ---- Programmes OFFICIELS (publiés par l'admin, voir CLAUDE.md) ----
  // Un joueur ordinaire ne fait que les LIRE et les copier ; l'admin peut en
  // plus publier un de ses propres programmes et le retirer du catalogue.
  const [programmesOfficiels, setProgrammesOfficiels] = useState([]); // ADMIN : ce que j'ai partagé
  const [publicationEnCours, setPublicationEnCours] = useState(null);
  const [messageOfficiel, setMessageOfficiel] = useState(null);
  // Récupérer un programme AVEC UN CODE (tout le monde).
  const [codeSaisi, setCodeSaisi] = useState('');
  const [rechercheCode, setRechercheCode] = useState(false);
  const [programmeTrouve, setProgrammeTrouve] = useState(null);
  const [erreurCode, setErreurCode] = useState(null);

  // LE TABLEAU DE PROGRESSION (04/10/2026, demande de Hafiz avec image) :
  // `tableauDe` = { nom, seances } du programme affiché en grille, null sinon.
  // Les réglages du bloc (durée, décharge) vivent ICI pour l'instant : ils ne
  // sont pas encore enregistrés côté serveur — voir CLAUDE.md.
  const [tableauDe, setTableauDe] = useState(null);
  const [semainesTableau, setSemainesTableau] = useState(4);
  const [dechargeTableau, setDechargeTableau] = useState(false);
  // Les cases ENREGISTRÉES : { "7|squat|2": { series, reps, poids, origine } }.
  // ⚠️ Depuis le 05/10/2026 elles ne sont plus seulement des corrections :
  // démarrer un bloc FIGE tout le plan dedans, avec `origine: 'plan'`.
  const [ciblesSemaine, setCiblesSemaine] = useState({});
  // Vrai pendant qu'on écrit un plan (figer, recalculer) : le bouton le dit,
  // au lieu de rester muet pendant l'aller-retour serveur.
  const [blocOccupe, setBlocOccupe] = useState(false);

  // Ouvrir le tableau d'un programme : on repart de SES réglages de bloc
  // enregistrés (et non du dernier programme consulté).
  function ouvrirTableau(nom, seances, cible) {
    setTableauDe({ nom, seances, cible });
    // Le tableau affiche désormais `erreur` (10/11/2026) : on n'y apporte pas
    // le message d'un autre écran.
    setErreur('');
    setSemainesTableau(cible?.duree_semaines || 4);
    setDechargeTableau(!!cible?.avec_deload);
    setVue('tableau');
  }

  // Les réglages du bloc sont enregistrés tout de suite : sans ça, le tableau
  // repartait à 4 semaines sans décharge à chaque ouverture.
  async function enregistrerBloc(semaines, decharge) {
    const cible = tableauDe?.cible;
    if (!cible) return;
    try {
      if (cible.type === 'cycle') {
        await api.definirBlocCycle(cible.id, semaines, decharge);
        setCycles((liste) => liste.map((c) => (c.id === cible.id
          ? { ...c, duree_semaines: semaines, avec_deload: decharge ? 1 : 0 } : c)));
      } else {
        await api.definirBlocProgramme(cible.id, semaines, decharge);
        setProgrammes((liste) => liste.map((p) => (p.id === cible.id
          ? { ...p, duree_semaines: semaines, avec_deload: decharge ? 1 : 0 } : p)));
      }
    } catch (err) {
      setErreur(
        'Réglage NON enregistré '
        + `(${err.message || 'aucune réponse'}) — il vaut pour cet affichage seulement.`
      );
    }
  }

  // UNE CASE CORRIGÉE À LA MAIN (« l'app propose, je corrige »). Trois champs
  // vides = on rend la case au calcul, on ne la met pas à zéro.
  async function corrigerCase(programmeId, exercice, semaine, valeurs) {
    const cle = `${programmeId}|${exercice}|${semaine}`;
    const vide = valeurs === null
      || (!valeurs.series && !valeurs.reps && valeurs.poids === null);
    setCiblesSemaine((actuelles) => {
      const suivantes = { ...actuelles };
      if (vide) delete suivantes[cle];
      else suivantes[cle] = { programme_id: programmeId, exercice, semaine, ...valeurs };
      return suivantes;
    });
    try {
      if (vide) {
        await api.effacerCibleSemaine(moi.id, programmeId, exercice, semaine);
      } else {
        await api.definirCibleSemaine(moi.id, {
          programme_id: programmeId, exercice, semaine: String(semaine), ...valeurs,
        });
      }
    } catch (err) {
      setErreur(
        'Case NON enregistrée '
        + `(${err.message || 'aucune réponse'}) — l'écran se remet à jour.`
      );
      await chargerTout();
    }
  }

  // À QUEL BLOC APPARTIENT CETTE SÉANCE ?
  //
  // Une séance peut être démarrée comme bloc à elle seule, ou appartenir à un
  // programme complet (un « cycle ») qui porte la date pour toutes ses
  // séances. On regarde donc le cycle D'ABORD : c'est lui qui commande quand
  // les deux existent, sinon un « Push » gardant une vieille date de son
  // temps de séance isolée contredirait le bloc en cours.
  function blocDeLaSeance(programmeId) {
    if (!programmeId) return null;
    const cycle = (cycles || []).find((c) => (c.seances || [])
      .some((seance) => seance.id === programmeId));
    if (cycle && cycle.date_debut && cycle.duree_semaines) {
      return { date_debut: cycle.date_debut, duree_semaines: cycle.duree_semaines,
        avec_deload: !!cycle.avec_deload };
    }
    const programme = (programmes || []).find((p) => p.id === programmeId);
    if (programme && programme.date_debut && programme.duree_semaines) {
      return { date_debut: programme.date_debut, duree_semaines: programme.duree_semaines,
        avec_deload: !!programme.avec_deload };
    }
    return null;
  }

  // LE BLOC actuellement affiché dans le tableau, sous la forme attendue par
  // les règles : la DATE et la DURÉE viennent du bloc, les NUMÉROS viennent
  // de ses séances (voir `ecartsDuBlocComplet`).
  function blocDuTableau() {
    const cible = tableauDe?.cible;
    if (!cible) return null;
    return {
      id: cible.id,
      date_debut: cible.date_debut || null,
      duree_semaines: semainesTableau,
      avec_deload: dechargeTableau,
    };
  }

  // Ce qui s'est VRAIMENT passé par rapport au plan figé.
  function ecartsDuTableau() {
    const bloc = blocDuTableau();
    if (!bloc || !bloc.date_debut) return { semainesSautees: [], chargesDifferentes: [] };
    return ecartsDuBlocComplet(
      bloc,
      (tableauDe.seances || []).map((seance) => seance.id),
      entrainements, ciblesSemaine, aujourdhui(),
    );
  }

  // DÉMARRER LE BLOC = FIGER LE PLAN.
  //
  // Jusqu'ici le tableau était une projection, recalculée à chaque ouverture.
  // On écrit maintenant toutes ses cases en base : elles DEVIENNENT le plan,
  // et la séance peut enfin annoncer « semaine 2 sur 4 ». Les cases viennent
  // du COMPOSANT (ce que Hafiz a sous les yeux), jamais d'un second calcul.
  async function demarrerBloc(dateISO, cases) {
    const cible = tableauDe?.cible;
    if (!cible) return;
    if (!cases || cases.length === 0) {
      setErreur(
        'Rien à figer : aucun exercice de ce programme n\'a encore été fait, '
        + "donc l'app n'a aucune charge de départ à proposer."
      );
      return;
    }
    setErreur('');
    setBlocOccupe(true);
    try {
      await api.definirCiblesLot(moi.id, cases);
      if (cible.type === 'cycle') {
        await api.definirBlocCycle(cible.id, semainesTableau, dechargeTableau, dateISO);
      } else {
        await api.definirBlocProgramme(cible.id, semainesTableau, dechargeTableau, dateISO);
      }
      await chargerTout();
      // Le tableau reste ouvert : on garde sa cible à jour pour que le
      // panneau passe tout de suite à « semaine 1 sur 4 ».
      setTableauDe((t) => (t ? { ...t, cible: { ...t.cible, date_debut: dateISO } } : t));
    } catch (err) {
      setErreur(
        `Le bloc n'a pas démarré : ${err.message || 'la connexion a échoué'}. `
        + 'Rien n\'a été changé, tu peux réessayer.'
      );
      await chargerTout();
    } finally {
      setBlocOccupe(false);
    }
  }

  // ENCHAÎNER LE BLOC SUIVANT (16/11/2026), depuis le bilan d'un bloc terminé.
  // Même programme, même durée ; le plan repart de l'historique RÉEL et
  // REMPLACE l'ancien en entier (corrections manuelles comprises : elles
  // portaient sur les semaines de l'ancien bloc). Le serveur efface et écrit
  // dans la même transaction (`nouveau_bloc_de`).
  async function enchainerBloc(dateISO, cases) {
    const cible = tableauDe?.cible;
    if (!cible) return;
    if (!cases || cases.length === 0) {
      setErreur("Rien à enchaîner : aucun exercice de ce programme n'a été fait.");
      return;
    }
    const ids = (tableauDe.seances || []).map((s) => s.id).filter((id) => Number.isInteger(id));
    setErreur('');
    setBlocOccupe(true);
    try {
      await api.definirCiblesLot(moi.id, cases, ids);
      if (cible.type === 'cycle') {
        await api.definirBlocCycle(cible.id, semainesTableau, dechargeTableau, dateISO);
      } else {
        await api.definirBlocProgramme(cible.id, semainesTableau, dechargeTableau, dateISO);
      }
      await chargerTout();
      setTableauDe((t) => (t ? { ...t, cible: { ...t.cible, date_debut: dateISO } } : t));
    } catch (err) {
      setErreur(
        `Le bloc suivant n'a pas démarré : ${err.message || 'la connexion a échoué'}. `
        + 'Tu peux réessayer.'
      );
      await chargerTout();
    } finally {
      setBlocOccupe(false);
    }
  }

  // ARRÊTER le bloc : on efface sa date de début, SANS toucher aux cases.
  // Le plan reste donc écrit — on peut le relire, et le redémarrer plus tard.
  async function arreterBloc() {
    const cible = tableauDe?.cible;
    if (!cible) return;
    setBlocOccupe(true);
    try {
      await api.arreterBloc(cible.type, cible.id, semainesTableau, dechargeTableau);
      await chargerTout();
      setTableauDe((t) => (t ? { ...t, cible: { ...t.cible, date_debut: null } } : t));
    } catch (err) {
      setErreur(`Bloc NON arrêté (${err.message || 'aucune réponse'}).`);
      await chargerTout();
    } finally {
      setBlocOccupe(false);
    }
  }

  // RECALCULER LA SUITE (choix de Hafiz : « le plan, mais qui se rattrape »).
  //
  // ⚠️ ON NE RÉÉCRIT JAMAIS LE PASSÉ : seules la semaine EN COURS et les
  // suivantes sont remplacées. Les semaines déjà faites restent telles
  // qu'elles étaient prévues — c'est la trace de l'écart qu'on vient de
  // signaler, l'effacer reviendrait à prétendre que tout s'est passé comme
  // prévu. Les cases corrigées à la main sont préservées par le SERVEUR.
  async function recalculerLaSuite(cases) {
    const cible = tableauDe?.cible;
    if (!cible || !cible.date_debut) return;
    // Les semaines déjà entraînées sont ÉPARGNÉES : c'est pour ça que la règle
    // a besoin des séances et des numéros de séance du bloc.
    const aGarder = new Set(semainesARecalculer(
      blocDuTableau(),
      (tableauDe.seances || []).map((seance) => seance.id),
      entrainements, aujourdhui(),
    ).map(String));
    const suite = (cases || []).filter((c) => aGarder.has(String(c.semaine)));
    if (suite.length === 0) {
      setErreur('Rien à recalculer : il ne reste aucune semaine dans ce bloc.');
      return;
    }
    setErreur('');
    setBlocOccupe(true);
    try {
      await api.definirCiblesLot(moi.id, suite);
      await chargerTout();
    } catch (err) {
      setErreur(
        `La suite du bloc n'a pas été recalculée : ${err.message || 'la connexion a échoué'}. `
        + "Le plan n'a pas changé, tu peux réessayer."
      );
      await chargerTout();
    } finally {
      setBlocOccupe(false);
    }
  }

  // ---- Détail d'une séance passée (historique) ----
  const [entrainementSelectionne, setEntrainementSelectionne] = useState(null);
  // CORRIGER UNE SÉANCE DÉJÀ ENREGISTRÉE (14/11/2026) : le brouillon édité dans
  // le détail d'une séance passée (null = lecture seule), l'envoi en cours, le
  // message d'erreur, et la question « supprimer cette séance ? ».
  const [correctionSeance, setCorrectionSeance] = useState(null);
  const [correctionEnCours, setCorrectionEnCours] = useState(false);
  const [erreurCorrection, setErreurCorrection] = useState(null);
  const [suppressionSeance, setSuppressionSeance] = useState(false);
  // Ouvrir une AUTRE séance de l'historique repart de sa lecture seule : un
  // brouillon laissé ouvert ne doit jamais s'appliquer à la mauvaise séance.
  useEffect(() => {
    setCorrectionSeance(null);
    setErreurCorrection(null);
    setSuppressionSeance(false);
  }, [entrainementSelectionne?.id]);

  // ---- La séance survit à tout (07/09/2026) ----
  // `seanceRestauree` : a-t-on FINI de relire la séance interrompue ?
  // Ce drapeau existe pour ne pas écraser la mémoire avec un état vide
  // pendant le tout premier rendu, avant que la lecture soit revenue.
  const [seanceRestauree, setSeanceRestauree] = useState(false);
  // La date de la séance qu'on est en train de RATTRAPER (null sinon) —
  // purement informatif : la séance reste enregistrée au jour où on la fait.
  const [rattrapageDe, setRattrapageDe] = useState(null);
  // LE JOUR AUQUEL LA SÉANCE SERA ENREGISTRÉE (21/09/2026, voir
  // src/logic/dateSeance.js). `dateDebutSeance` = le jour où on l'a lancée
  // (repli quand aucune série n'est estampillée) ; `daterAujourdhui` = on a
  // demandé explicitement à la dater d'aujourd'hui.
  const [dateDebutSeance, setDateDebutSeance] = useState(null);
  const [daterAujourdhui, setDaterAujourdhui] = useState(false);
  // L'INSTANT où la séance a commencé (ms) — c'est lui que lit le chrono
  // (08/11/2026). Mémorisé avec la séance : le chrono survit à une relance.
  const [debutChrono, setDebutChrono] = useState(null);
  // LE REPOS EN COURS (08/11/2026) : { fin (ms), duree (s), exercice } ou
  // null. Lancé par « + Série », mémorisé avec la séance.
  const [repos, setRepos] = useState(null);
  // LA SÉANCE PEUT ÊTRE RÉDUITE (15/11/2026, demande de Hafiz : « pouvoir
  // sortir sans que ça n'annule l'entraînement », pour aller voir son journal
  // et ajuster la charge). Une séance EN COURS n'est donc plus la même chose
  // que la VUE de séance : `seanceEnCours` dit qu'elle existe, `vue` dit si on
  // la regarde. Seuls « Terminer » et « Quitter sans enregistrer » la ferment.
  const [seanceEnCours, setSeanceEnCours] = useState(false);
  // « Quitter sans enregistrer » se confirme quand des séries sont notées :
  // c'était un seul geste qui effaçait tout.
  const [confirmerAbandon, setConfirmerAbandon] = useState(false);
  // Démarrer une séance alors qu'une autre est en cours (réduite) : on ne
  // l'écrase pas en silence, on demande. { programme, dateRattrapee } ou null.
  const [conflitDemarrage, setConflitDemarrage] = useState(null);
  // Le journal d'UN exercice déplié pendant la séance (son nom, ou null).
  const [journalExoOuvert, setJournalExoOuvert] = useState(null);
  // Le programme NÉ de la séance libre en cours (« Créer un programme avec ces
  // exercices ») : la séance lui est rattachée, mais on garde la carte de
  // confirmation à l'écran au lieu de la faire disparaître.
  const [programmeNeDeLaSeance, setProgrammeNeDeLaSeance] = useState(null);
  // Combien de séances terminées attendent encore d'être envoyées au serveur.
  const [nbEnAttente, setNbEnAttente] = useState(0);
  // La file d'attente des séances terminées (08/11/2026) : est-elle en train
  // de partir, et le serveur en a-t-il REFUSÉ certaines (id -> raison) ?
  const [envoiFileEnCours, setEnvoiFileEnCours] = useState(false);
  const [refusFile, setRefusFile] = useState({});
  const [confirmerOubliFile, setConfirmerOubliFile] = useState(false);
  const verrouFile = useRef(false);

  // RETOUR ANDROID (16/09/2026) : ferme le détail d'une séance passée ou le
  // formulaire de nouveau programme (sa saisie est gardée, contrairement à
  // « Annuler »). JAMAIS la séance en cours : le retour passe alors à App.js,
  // qui ramène au Profil — la séance reste intacte dans cet onglet.
  // Depuis la refonte du 26/10/2026, les SOUS-ÉCRANS (programmes, suivi,
  // historique, nutrition) se ferment de la même façon : le retour ramène à
  // l'accueil de l'onglet avant de sortir de l'onglet.
  // ⚠️ Toujours JAMAIS la séance en cours ni l'accueil lui-même : le retour
  // passe alors à App.js, qui ramène au Profil.
  useRetour(actif && (vue === 'seance' || vue === 'historiqueDetail' || vue === 'nouveauProgramme'
    || vue === 'tableau' || vue === 'programmes' || vue === 'suivi'
    || vue === 'historique' || vue === 'nutrition' || vue === 'bibliotheque'
    || vue === 'progresExercice'), () => {
    // Pendant la séance, le retour la RÉDUIT (15/11/2026) — il ne l'annule
    // jamais : elle reste en cours, un bandeau permet de la reprendre.
    if (vue === 'seance') { reduireSeance(); return true; }
    if (vue === 'bibliotheque') {
      // La fiche d'un exercice se ferme d'abord, la bibliothèque ensuite :
      // un seul geste ne doit pas sauter deux niveaux.
      if (exoConsulte) { setExoConsulte(null); return true; }
      setVue('programmes');
      return true;
    }
    if (vue === 'historiqueDetail') {
      // Une correction ouverte se ferme d'abord (sans rien enregistrer).
      if (correctionSeance) { fermerCorrection(); return true; }
      // Le détail d'une séance s'ouvre DEPUIS l'historique : on y revient,
      // pas à l'accueil.
      setEntrainementSelectionne(null);
      setVue(vueRetourDetail);
      return true;
    }
    // La page d'un exercice s'ouvre depuis « Progrès » : on y revient.
    if (vue === 'progresExercice') {
      fermerPageExercice();
      return true;
    }
    if (vue === 'tableau') {
      // Le tableau s'ouvre depuis « Mes programmes ».
      setTableauDe(null);
      setVue('programmes');
      return true;
    }
    if (vue === 'nouveauProgramme') { setVue('programmes'); return true; }
    setVue('accueil');
    return true;
  });

  // CHARGEMENT DES DONNÉES DU SERVEUR — BUG DU 16/09/2026.
  // Hafiz, après la mise à jour : « toutes les séances que j'avais faites ont
  // disparu ainsi que le programme ». Rien n'avait disparu du serveur : c'est
  // l'ÉCRAN qui n'avait pas réussi à les charger, et il le cachait.
  // - Le chargement ne se faisait qu'UNE FOIS, à la connexion. Depuis le
  //   glissement entre onglets (14/09), les écrans restent en place : un
  //   premier chargement raté (serveur ou base qui se réveillent, délai
  //   dépassé) n'était donc plus JAMAIS retenté avant de relancer l'app.
  //   Avant, l'écran était recréé à chaque visite et réessayait tout seul.
  // - L'échec s'affichait tout en bas de la page, et l'écran annonçait
  //   « Aucune séance loggée » et « Aucun programme » : exactement ce qu'on
  //   verrait si tout avait été effacé.
  // Désormais : on recharge à CHAQUE retour sur l'onglet (comme avant le 14/09),
  // on réessaie tout seul après un échec, et l'état est dit EN HAUT de l'écran.
  const idCharge = useRef(null);
  useEffect(() => {
    if (!actif) return;
    // Un AUTRE compte : ses données n'ont jamais été chargées, le rechargement
    // ne peut pas être discret (on afficherait celles du compte précédent).
    if (idCharge.current !== moi.id) {
      dejaCharge.current = false;
      idCharge.current = moi.id;
    }
    tentativesChargement.current = 0;
    chargerTout();
  }, [actif, moi.id]);

  // Après un échec : nouvel essai dans 5 s, puis 15 s, puis toutes les 30 s,
  // tant que l'onglet est à l'écran. Chaque échec relance cet effet (l'état
  // passe par 'en_cours' puis revient à 'echec').
  useEffect(() => {
    const miseAJourRatee = fraicheur === 'cache_echec' && echecsMiseAJour > 0;
    if ((etatChargement !== 'echec' && !miseAJourRatee) || !actif) return undefined;
    const delais = [5000, 15000, 30000];
    const n = tentativesChargement.current;
    const minuterie = setTimeout(async () => {
      tentativesChargement.current = n + 1;
      // ON RÉVEILLE LA BASE AVANT DE RÉESSAYER (23/09/2026). Sur l'offre
      // gratuite, la base Neon se met en veille et met plusieurs secondes à
      // repartir : réessayer tout de suite, c'est enchaîner des appels qui
      // expirent au bout de 12 s. Un seul appel patient suffit à la réveiller,
      // et le rechargement qui suit passe du premier coup.
      await api.reveillerServeur();
      chargerTout();
    }, delais[Math.min(n, delais.length - 1)]);
    return () => clearTimeout(minuterie);
  }, [etatChargement, actif, echecsMiseAJour, fraicheur]);

  // Tant que le chargement n'a pas RÉUSSI, un écran vide ne prouve rien :
  // on ne dit pas « aucune séance » (voir le bug du 16/09 ci-dessus).
  const donneesIncertaines = etatChargement !== 'ok';

  // AU DÉMARRAGE : REPRENDRE LA SÉANCE INTERROMPUE (demande de Hafiz du
  // 07/09/2026 : « on doit pouvoir rattraper une séance en cours même si on
  // est déconnecté du serveur, et si on se reconnecte on est lancé
  // directement sur la séance »).
  // Ça ne concerne pas que la reconnexion : App.js DÉMONTE cet écran dès
  // qu'on change d'onglet, donc jusqu'ici toucher « Profil » au milieu
  // d'une séance suffisait à perdre toutes les séries saisies.
  useEffect(() => {
    let annule = false;
    (async () => {
      // Les séances terminées que le serveur n'a pas encore reçues doivent
      // apparaître dans l'historique DÈS LE DÉPART, même hors-ligne : sans ça
      // une séance faite sans réseau semblait ne jamais avoir existé au
      // relancement de l'app (records, suggestions et volume de la semaine
      // l'ignoraient tous).
      const enAttente = await stockageSeance.lireSeancesEnAttente(idLocal);
      if (annule) return;
      setNbEnAttente(enAttente.length);
      if (enAttente.length > 0) {
        setEntrainements((liste) => {
          const connus = new Set(liste.map((e) => e.id));
          return [...enAttente.filter((s) => !connus.has(s.id)), ...liste];
        });
      }

      const seance = await stockageSeance.lireSeanceEnCours(idLocal);
      if (annule) return;
      if (seance) {
        setProgrammeActif(seance.programmeActif || null);
        setExercicesSession(seance.exercicesSession || []);
        setSeriesLoggees(seance.seriesLoggees || {});
        setChampsSaisie(seance.champsSaisie || {});
        setRattrapageDe(seance.rattrapageDe || null);
        setDateDebutSeance(seance.dateDebut || null);
        // Une séance commencée AVANT le chrono n'a pas d'instant de départ :
        // on n'en invente pas un, le chrono reste simplement caché.
        setDebutChrono(seance.debutChrono || null);
        // Un repos déjà fini pendant que l'app était fermée ne revient pas.
        setRepos(seance.repos && seance.repos.fin > Date.now() ? seance.repos : null);
        setDaterAujourdhui(!!seance.daterAujourdhui);
        setNotesSeance(seance.notes && typeof seance.notes === 'object' ? seance.notes : {});
        setSeanceEnCours(true);
        setVue('seance');
      }
      setSeanceRestauree(true);
    })();
    return () => { annule = true; };
  }, [idLocal]);

  // On réécrit la séance à CHAQUE changement. L'écriture est locale et
  // minuscule ; c'est le seul moyen qu'elle survive à une fermeture
  // brutale de l'app (batterie vide, Android qui récupère la mémoire).
  useEffect(() => {
    if (!seanceRestauree || !seanceEnCours) return;
    stockageSeance.ecrireSeanceEnCours(idLocal, {
      programmeActif, exercicesSession, seriesLoggees, champsSaisie, rattrapageDe,
      dateDebut: dateDebutSeance, daterAujourdhui, debutChrono, repos,
      notes: notesSeance,
    });
  }, [seanceRestauree, seanceEnCours, programmeActif, exercicesSession, seriesLoggees,
      champsSaisie, rattrapageDe, dateDebutSeance, daterAujourdhui, debutChrono, repos,
      notesSeance, idLocal]);

  // RECHARGEMENT DISCRET (13/11/2026, « l'écran Entraînement prend du temps
  // à se charger ») : une fois les données reçues UNE fois, revenir sur
  // l'onglet ne remet plus l'écran en « Chargement… » — on garde ce qui est
  // affiché et on le met à jour en arrière-plan. Le bandeau ne sert qu'au
  // tout premier chargement, ou s'il a échoué (le bug du 16/09 reste couvert).
  const dejaCharge = useRef(false);

  // Range une réponse du serveur (ou celle gardée en mémoire) dans l'écran.
  async function appliquerDonnees(d) {
    const p = d.programmes;
    const e = d.entrainements;
    const pl = d.planning;
    const c = d.cycles;
    const obj = d.objectifs_series;
    const grp = d.groupes_exercices;
    const cib = d.cibles_semaine;
    if (p) setProgrammes(p);
    if (e) {
      // ⚠️ LE SERVEUR N'A PAS TOUT : les séances terminées hors-ligne (ou
      // dont l'envoi a échoué) n'existent que sur ce téléphone. Écraser la
      // liste par celle du serveur les effaçait — au moment PRÉCIS où l'on
      // se reconnectait (correctif du 07/09/2026).
      const enAttente = await stockageSeance.lireSeancesEnAttente(idLocal);
      setNbEnAttente(enAttente.length);
      setEntrainements([...enAttente, ...e]);
    }
    if (pl) setPlanning(pl);
    if (c) setCycles(c);
    if (obj) setObjectifsSeries(Object.fromEntries(obj.map((o) => [o.groupe, o.series_cibles])));
    if (grp) {
      setCorrectionsGroupes(Object.fromEntries(grp.map((g) => [g.exercice, g.groupe])));
      setGroupesEnPlus(Object.fromEntries(grp
        .filter((g) => Array.isArray(g.groupes_en_plus) && g.groupes_en_plus.length > 0)
        .map((g) => [g.exercice, g.groupes_en_plus])));
    }
    // Les cases corrigées à la main, rangées par la clé que lit le tableau :
    // « programme | exercice | semaine ».
    if (cib) {
      setCiblesSemaine(Object.fromEntries(cib.map((c2) => [
        `${c2.programme_id}|${c2.exercice}|${c2.semaine}`, c2,
      ])));
    }
  }

  async function chargerTout() {
    if (chargementEnCours.current) return; // un chargement tourne déjà
    chargementEnCours.current = true;
    // L'ÉCRAN S'OUVRE SUR LA DERNIÈRE RÉPONSE GARDÉE (15/11/2026) : pas
    // d'attente du réseau à la première ouverture de l'onglet. La vraie
    // réponse la remplace quelques secondes plus tard.
    if (!dejaCharge.current) {
      const memoire = await lireCacheEntrainement(moi.id);
      if (memoire && !dejaCharge.current) {
        await appliquerDonnees(memoire.donnees);
        dejaCharge.current = true;
        setFraicheur('cache');
        setEtatChargement('ok');
      }
    }
    const discret = dejaCharge.current;
    setChargement(true);
    if (!discret) setEtatChargement('en_cours');
    let toutReussi = false;
    try {
      // UNE SEULE DEMANDE (13/11/2026) au lieu de 7 en parallèle : sur le
      // serveur gratuit (un dixième de processeur, 4 connexions à la base),
      // les 7 demandes faisaient la queue — chacune avec sa vérification de
      // session et son emprunt de connexion. Le serveur lit désormais tout
      // sur une seule connexion (`db.donnees_entrainement`).
      const d = await api.donneesEntrainement(moi.id);
      toutReussi = true;
      await appliquerDonnees(d);
      setFraicheur('fraiche');
      ecrireCacheEntrainement(moi.id, d);
      // Seul l'admin a une liste à voir : celle de SES propres partages, avec
      // leurs codes. Personne d'autre ne peut lister quoi que ce soit.
      if (moi.admin) {
        try {
          setProgrammesOfficiels(await api.mesProgrammesPartages());
        } catch {
          // Pas bloquant : le reste de l'écran fonctionne sans.
        }
      }
    } catch {
      toutReussi = false;
    } finally {
      chargementEnCours.current = false;
      setChargement(false);
    }
    if (toutReussi) dejaCharge.current = true;
    // Données de la visite précédente et mise à jour impossible : on le dit.
    if (!toutReussi) {
      setFraicheur((f) => (f === 'cache' ? 'cache_echec' : f));
      if (discret) setEchecsMiseAJour((n) => n + 1);
    } else {
      setEchecsMiseAJour(0);
    }
    // Un rechargement DISCRET qui échoue ne cache pas les données affichées :
    // elles restent justes, on réessaiera au prochain retour sur l'onglet.
    if (!(discret && !toutReussi)) setEtatChargement(toutReussi ? 'ok' : 'echec');
    // On remet au serveur les séances qu'il n'a jamais reçues (sans effet
    // s'il ne répond toujours pas : elles restent dans la file).
    viderLaFileDAttente();
  }

  // Renvoie au serveur les séances terminées restées sur le téléphone.
  // Une séance ne quitte la file QUE lorsque le serveur a confirmé l'avoir
  // enregistrée : en cas d'échec elle y reste et repartira au prochain
  // chargement. On préfère renvoyer une séance une fois de trop que la perdre.
  //
  // ⚠️ LE BUG DES « 14 SÉANCES GARDÉES SUR CE TÉLÉPHONE » (08/11/2026) : la
  // boucle s'arrêtait (`break`) à la PREMIÈRE erreur, quelle qu'elle soit. Or
  // une séance dont le programme avait été supprimé entre-temps était REFUSÉE
  // par le serveur, à chaque fois : elle bloquait toutes celles d'après, pour
  // toujours, sous un message qui parlait de « retour du réseau » alors que le
  // réseau allait très bien. Deux distinctions désormais :
  //   - le serveur n'a PAS RÉPONDU (pas de `status`) → inutile d'insister sur
  //     les suivantes, on s'arrête et on réessaiera ;
  //   - le serveur a répondu NON (`status`) → on note la raison, on garde la
  //     séance, et on PASSE À LA SUIVANTE.
  // (Le refus pour programme supprimé n'existe plus côté serveur, voir
  // `db.enregistrer_entrainement_complet` — mais un autre refus ne doit plus
  // jamais bloquer toute la file.)
  // Le verrou empêche deux envois simultanés de la même séance (le chargement
  // se relance à chaque retour sur l'onglet).
  async function viderLaFileDAttente() {
    if (verrouFile.current) return;
    const enAttente = await stockageSeance.lireSeancesEnAttente(idLocal);
    if (enAttente.length === 0) {
      setRefusFile({});
      return;
    }
    verrouFile.current = true;
    setEnvoiFileEnCours(true);
    const refus = {};
    try {
      for (const seance of enAttente) {
        try {
          // Un programme dont la création a échoué porte encore un id
          // « local-… » que le serveur ne connaît pas : la séance part alors
          // sans programme plutôt que d'être refusée. Les séries sont intactes.
          const programmeId = seance.programme_id
            && !String(seance.programme_id).startsWith('local-')
            ? seance.programme_id : null;
          const cree = await api.creerEntrainement(
            moi.id, programmeId, seance.date, seance.series, seance.id,
            seance.duree_minutes || null, seance.notes || null
          );
          await stockageSeance.retirerSeanceEnAttente(seance.id);
          setEntrainements((liste) =>
            liste.map((ent) => (ent.id === seance.id ? cree : ent))
          );
        } catch (err) {
          if (err && err.status) {
            // Un 422 = une donnée invalide dans la séance (ex. 0 rep) ; le
            // détail technique du serveur est en anglais, on le met entre
            // parenthèses derrière une phrase française.
            refus[seance.id] = err.status === 422
              ? `une série contient une valeur impossible (${err.message})`
              : (err.message || `erreur ${err.status}`);
            continue; // le serveur a répondu : on tente les suivantes
          }
          break; // pas de réponse du serveur : inutile d'insister
        }
      }
    } finally {
      verrouFile.current = false;
      setEnvoiFileEnCours(false);
    }
    setRefusFile(refus);
    setNbEnAttente((await stockageSeance.lireSeancesEnAttente(idLocal)).length);
  }

  // Effacer DU TÉLÉPHONE les séances que le serveur refuse — seulement sur
  // confirmation explicite, et seulement celles-là : une séance qui attend
  // juste le réseau n'est jamais proposée à l'effacement.
  async function oublierSeancesRefusees() {
    const ids = Object.keys(refusFile);
    for (const id of ids) {
      await stockageSeance.retirerSeanceEnAttente(id);
    }
    setEntrainements((liste) => liste.filter((e) => !ids.includes(String(e.id))));
    setRefusFile({});
    setConfirmerOubliFile(false);
    setNbEnAttente((await stockageSeance.lireSeancesEnAttente(idLocal)).length);
  }

  // Tout ce qui est prévu une date donnée : les programmes RÉCURRENTS (jours
  // de la semaine type) + ceux posés sur cette DATE PRÉCISE via le calendrier.
  // Le calcul vit dans `src/logic/rattrapage.js` — c'est le même que celui qui
  // sert à repérer les séances manquées, et deux copies finiraient par diverger.
  function programmesPlanifiesLe(dateISO) {
    return programmesPrevusLe(programmes, planning, dateISO);
  }

  // Semaine type : enregistre LA SÉANCE d'un jour (nom + exercices écrits sur
  // place). Crée un nouveau programme si le jour était vide, sinon met à jour
  // celui qui y est déjà attaché.
  async function sauvegarderSeanceJour(jour, programmeExistant, nom, exercices) {
    setErreur(null);
    // Chaque jour doit rester INDÉPENDANT : si la séance de ce jour est aussi
    // utilisée d'autres jours (ex. un ancien "Push" sur lundi ET jeudi),
    // éditer lundi ne doit pas modifier jeudi à son insu. On détache donc ce
    // jour de l'ancienne séance et on lui en crée une bien à lui.
    const partageeAvecDautresJours = programmeExistant && (programmeExistant.jours || []).length > 1;
    if (partageeAvecDautresJours) {
      const restants = programmeExistant.jours.filter((j) => j !== jour);
      setProgrammes((liste) =>
        liste.map((p) => (p.id === programmeExistant.id ? { ...p, jours: restants } : p))
      );
      if (!String(programmeExistant.id).startsWith('local-')) {
        try {
          await api.changerJoursProgramme(programmeExistant.id, restants);
        } catch (err) {
          setErreur(
            'Changement NON enregistré '
            + `(${err.message || 'aucune réponse'}) — l'écran se remet à jour.`
          );
          await chargerTout();
        }
      }
    } else if (programmeExistant) {
      setProgrammes((liste) =>
        liste.map((p) => (p.id === programmeExistant.id ? { ...p, nom, exercices } : p))
      );
      if (String(programmeExistant.id).startsWith('local-')) return; // création pas encore confirmée
      try {
        if (nom !== programmeExistant.nom) await api.renommerProgramme(programmeExistant.id, nom);
        await api.changerExercicesProgramme(programmeExistant.id, exercices);
      } catch (err) {
        setErreur(
          'Changement NON enregistré '
          + `(${err.message || 'aucune réponse'}) — l'écran se remet à jour.`
        );
        await chargerTout();
      }
      return;
    }
    const local = {
      id: `local-${Date.now()}`, nom, exercices, jours: [jour],
      duree_semaines: null, date_debut: null, cree_le: new Date().toISOString(),
    };
    setProgrammes((liste) => [local, ...liste]);
    try {
      const cree = await api.creerProgramme(moi.id, nom, exercices, [jour]);
      setProgrammes((liste) => liste.map((p) => (p.id === local.id ? cree : p)));
    } catch (err) {
      setErreur(
        'Changement NON enregistré '
        + `(${err.message || 'aucune réponse'}) — l'écran se remet à jour.`
      );
      await chargerTout();
    }
  }

  // ----- Volume : objectifs de séries par groupe musculaire -----

  function ouvrirEditionObjectifs() {
    // On part des objectifs actuels, en texte (champs de saisie).
    const brouillon = {};
    groupesMusculaires.forEach((g) => {
      brouillon[g] = objectifsSeries[g] ? String(objectifsSeries[g]) : '';
    });
    setBrouillonObjectifs(brouillon);
    setEditionObjectifs(true);
  }

  async function enregistrerObjectifs() {
    setErreur(null);
    // Un champ vide = pas d'objectif sur ce groupe (il disparaît du suivi).
    const objectifs = [];
    const nouveaux = {};
    for (const groupe of groupesMusculaires) {
      const saisie = (brouillonObjectifs[groupe] || '').trim();
      if (!saisie) continue;
      const nombre = parseInt(saisie, 10);
      if (isNaN(nombre) || nombre <= 0 || nombre > 100) {
        setErreur(`Objectif invalide pour ${groupe} (1 à 100 séries).`);
        return;
      }
      objectifs.push({ groupe, series_cibles: nombre });
      nouveaux[groupe] = nombre;
    }
    setObjectifsSeries(nouveaux);
    setEditionObjectifs(false);
    try {
      await api.definirObjectifsSeries(moi.id, objectifs);
    } catch (err) {
      setErreur(
        'Changement NON enregistré '
        + `(${err.message || 'aucune réponse'}) — l'écran se remet à jour.`
      );
      await chargerTout();
    }
  }

  // ----- Rappel de SUIVI hebdomadaire du volume -----

  // Le texte que portera la notification : l'état réel des objectifs.
  // Recalculé à chaque programmation pour que le message reste juste.
  function resumeVolume(seriesFaites, objectifs) {
    const lignes = groupesMusculaires
      .filter((g) => objectifs[g])
      .map((g) => `${g} ${seriesFaites[g] || 0}/${objectifs[g]}`);
    if (lignes.length === 0) return 'Fixe tes objectifs de séries pour suivre ton volume.';
    return lignes.slice(0, 4).join(' · ') + (lignes.length > 4 ? '…' : '');
  }

  // Classe manuellement un exercice que la détection automatique n'a pas su
  // rattacher à un groupe musculaire.
  // Le panneau reste OUVERT après le choix du principal (15/11/2026) : on peut
  // enchaîner sur les groupes en plus. Le nouveau principal sort des groupes
  // en plus (il compte déjà).
  async function classerExercice(exercice, groupe) {
    const enPlus = (groupesEnPlus[exercice] || []).filter((g) => g !== groupe);
    setCorrectionsGroupes((c) => ({ ...c, [exercice]: groupe }));
    setGroupesEnPlus((m) => ({ ...m, [exercice]: enPlus }));
    try {
      await api.definirGroupeExercice(moi.id, exercice, groupe, enPlus);
    } catch (err) {
      setErreur(
        'Changement NON enregistré '
        + `(${err.message || 'aucune réponse'}) — l'écran se remet à jour.`
      );
      await chargerTout();
    }
  }

  // Ajoute / retire un groupe EN PLUS (15/11/2026). Le principal actuel
  // (corrigé, ou deviné) est envoyé avec : le serveur range les deux ensemble.
  async function basculerGroupeEnPlusExo(exercice, groupe) {
    const principal = groupeDeLExercice(exercice, correctionsGroupes);
    if (!principal) return; // il faut d'abord un groupe principal
    const enPlus = basculerGroupeEnPlus(groupesEnPlus[exercice], groupe, principal);
    setGroupesEnPlus((m) => ({ ...m, [exercice]: enPlus }));
    try {
      await api.definirGroupeExercice(moi.id, exercice, principal, enPlus);
    } catch (err) {
      setErreur(
        'Changement NON enregistré '
        + `(${err.message || 'aucune réponse'}) — l'écran se remet à jour.`
      );
      await chargerTout();
    }
  }

  // Modifie une séance EXISTANTE (nom + exercices) — utilisé par le calendrier.
  // La séance est le même objet partout : la modifier mets à jour toutes les
  // dates et tous les jours où elle est prévue (l'éditeur prévient si c'est le cas).
  // « Un exercice a-t-il été RENOMMÉ ? » : la règle vit dans
  // src/logic/lignesProgramme.js (`detecterRenommages`), testée — depuis qu'on
  // peut RÉORDONNER les exercices (08/11/2026), la comparaison position par
  // position prenait un simple déplacement pour trois renommages.

  // Coche ou décoche UN jour pour une séance. La liste est remise dans
  // l'ordre de la semaine (lundi → dimanche) pour que l'affichage reste lisible
  // quel que soit l'ordre dans lequel on a touché les puces.
  async function basculerJourProgramme(programme, jour) {
    const actuels = programme.jours || [];
    const vises = actuels.includes(jour)
      ? actuels.filter((j) => j !== jour)
      : [...actuels, jour];
    const jours = joursSemaine.filter((j) => vises.includes(j));
    setProgrammes((liste) =>
      liste.map((p) => (p.id === programme.id ? { ...p, jours } : p))
    );
    setCycles((liste) => liste.map((c) => ({
      ...c,
      seances: c.seances.map((s) => (s.id === programme.id ? { ...s, jours } : s)),
    })));
    if (String(programme.id).startsWith('local-')) return; // création pas encore confirmée
    try {
      await api.changerJoursProgramme(programme.id, jours);
    } catch (err) {
      setErreur(
        'Changement NON enregistré '
        + `(${err.message || 'aucune réponse'}) — l'écran se remet à jour.`
      );
      await chargerTout();
    }
  }

  async function sauvegarderProgramme(programme, nom, exercices) {
    setErreur(null);
    // À PROPOSER, PAS À FAIRE TOUT SEUL : renommer réécrit l'historique, et
    // « remplacer un exercice par un autre » ressemble de l'extérieur à un
    // renommage. C'est à l'utilisateur de trancher (demande de Hafiz du
    // 04/09/2026 : le renommage doit se propager — mais lui seul sait s'il
    // s'agit du même mouvement sous un autre nom).
    const trouves = detecterRenommages(programme.exercices, exercices);
    if (trouves.length > 0) setRenommages(trouves);
    setProgrammes((liste) =>
      liste.map((p) => (p.id === programme.id ? { ...p, nom, exercices } : p))
    );
    setCycles((liste) =>
      liste.map((c) => ({
        ...c,
        seances: c.seances.map((s) => (s.id === programme.id ? { ...s, nom, exercices } : s)),
      }))
    );
    if (String(programme.id).startsWith('local-')) return; // création pas encore confirmée
    try {
      if (nom !== programme.nom) await api.renommerProgramme(programme.id, nom);
      await api.changerExercicesProgramme(programme.id, exercices);
    } catch (err) {
      setErreur(
        'Changement NON enregistré '
        + `(${err.message || 'aucune réponse'}) — l'écran se remet à jour.`
      );
      await chargerTout();
    }
  }

  // Semaine type : ce jour redevient un jour de repos. Le programme n'est PAS
  // supprimé (il peut servir ailleurs / rester dans "Mes programmes") — on lui
  // retire seulement ce jour.
  async function viderJourSemaine(jour, programme) {
    const restants = (programme.jours || []).filter((j) => j !== jour);
    setProgrammes((liste) => liste.map((p) => (p.id === programme.id ? { ...p, jours: restants } : p)));
    setJourSemaineOuvert(null);
    if (String(programme.id).startsWith('local-')) return; // création pas encore confirmée
    try {
      await api.changerJoursProgramme(programme.id, restants);
    } catch (err) {
      setErreur(
        'Changement NON enregistré '
        + `(${err.message || 'aucune réponse'}) — l'écran se remet à jour.`
      );
      await chargerTout();
    }
  }

  // Calendrier : pose un CYCLE COMPLET (modèle type PPL) à partir d'une date.
  // La date cliquée devient le « jour 1 » du cycle : toutes les séances du
  // modèle sont posées sur leurs jours respectifs, semaine après semaine.
  async function placerModeleAuPlanning(dateISO, modele, nbSemaines) {
    // 1. Chaque séance du modèle doit exister comme programme (réutilisée par
    //    NOM si déjà là, créée sinon — sans jours récurrents : la répétition
    //    vient ici des dates posées, pas de la semaine type).
    const programmesParNom = {};
    let listeProgrammes = [...programmes];
    for (const seance of modele.seances) {
      let prog = listeProgrammes.find((p) => p.nom === seance.nom);
      if (!prog) {
        prog = {
          id: `local-${Date.now()}-${seance.nom}`, nom: seance.nom,
          exercices: seance.exercices, jours: [], duree_semaines: null,
          date_debut: null, cree_le: new Date().toISOString(),
        };
        listeProgrammes = [prog, ...listeProgrammes];
        try {
          const cree = await api.creerProgramme(moi.id, seance.nom, seance.exercices, []);
          listeProgrammes = listeProgrammes.map((p) => (p.id === prog.id ? cree : p));
          prog = cree;
        } catch (err) {
          // La séance garde son id « local-… » : les dates qui la visent ne
          // partiront pas au serveur (elles sont filtrées plus bas), et le
          // message le dit. On ne resynchronise PAS ici : la boucle continue,
          // le rechargement se fait à la fin.
          setErreur(
            `« ${seance.nom} » n'a pas pu être créé `
            + `(${err.message || 'aucune réponse'}).`
          );
        }
      }
      programmesParNom[seance.nom] = prog;
    }
    setProgrammes(listeProgrammes);

    // 2. Générer toutes les dates : la date cliquée = « lundi » du cycle.
    //
    // BUG CORRIGÉ (28/08/2026) : si les séances n'ont PLUS de jours — l'état
    // exact d'un cycle dont on vient de « sortir », et celui des cycles créés
    // par cette fonction — la boucle ne tournait pas une seule fois : aucune
    // date n'était posée et rien ne le signalait. On répartit maintenant ces
    // séances sur des jours CONSÉCUTIFS à partir de la date choisie, dans
    // leur ordre : poser un programme fait toujours quelque chose.
    const sansJours = modele.seances.every((seance) => (seance.jours || []).length === 0);
    const debut = new Date(`${dateISO}T12:00:00`);
    const elements = [];
    for (let semaine = 0; semaine < nbSemaines; semaine++) {
      modele.seances.forEach((seance, rang) => {
        const decalages = sansJours
          ? [rang]
          : (seance.jours || []).map((jour) => joursSemaine.indexOf(jour));
        for (const decalage of decalages) {
          const dateJs = new Date(debut);
          dateJs.setDate(dateJs.getDate() + decalage + semaine * 7);
          elements.push({ date: enISO(dateJs), programme: programmesParNom[seance.nom] });
        }
      });
    }
    if (elements.length === 0) {
      setErreur("Ce programme n'a aucune séance à placer.");
      return;
    }

    // 3. Mise à jour locale immédiate (sans doublons), puis envoi GROUPÉ.
    const nouveaux = elements
      .filter((el) => !planning.some((pl) => pl.date === el.date && pl.programme_id === el.programme.id))
      .map((el, i) => ({ id: `local-${Date.now()}-${i}`, date: el.date, programme_id: el.programme.id }));
    setPlanning((l) => [...l, ...nouveaux]);
    setChoixProgrammeOuvert(false);
    setModeleAPlacer(null);
    setJourOuvert(dateISO);   // on reste sur le jour posé, pour voir le résultat

    const envoyables = nouveaux.filter((pl) => !String(pl.programme_id).startsWith('local-'));
    if (envoyables.length === 0) return;
    try {
      await api.planifierLot(moi.id, envoyables.map((pl) => ({ date: pl.date, programme_id: pl.programme_id })));
      // Recharge le planning du serveur : remplace les entrées locales par les vraies.
      setPlanning(await api.planningDuJoueur(moi.id));
    } catch (err) {
      setErreur(
        'Changement NON enregistré '
        + `(${err.message || 'aucune réponse'}) — l'écran se remet à jour.`
      );
      await chargerTout();
    }
  }

  // Calendrier : pose un programme sur une date précise.
  async function placerAuPlanning(dateISO, programme) {
    if (planning.some((pl) => pl.date === dateISO && pl.programme_id === programme.id)) {
      setChoixProgrammeOuvert(false);
      return; // déjà planifié ce jour-là
    }
    const local = { id: `local-${Date.now()}`, date: dateISO, programme_id: programme.id };
    setPlanning((l) => [...l, local]);
    setChoixProgrammeOuvert(false);
    if (String(programme.id).startsWith('local-')) return; // création pas encore confirmée
    try {
      const cree = await api.planifierJour(moi.id, dateISO, programme.id);
      setPlanning((l) => l.map((pl) => (pl.id === local.id ? cree : pl)));
    } catch (err) {
      setErreur(
        'Changement NON enregistré '
        + `(${err.message || 'aucune réponse'}) — l'écran se remet à jour.`
      );
      await chargerTout();
    }
  }

  // ⚠️ QUAND LE SERVEUR REFUSE UNE SUPPRESSION (correctif du 04/09/2026) :
  // ces trois fonctions retiraient l'élément à l'écran puis AVALAIENT l'erreur
  // réseau (« pas grave, supprimé localement »). L'élément revenait donc tout
  // seul au prochain chargement, sans la moindre explication — l'app et le
  // serveur divergeaient en silence.
  // On fait maintenant deux choses : on le DIT, et on RESYNCHRONISE tout de
  // suite (`chargerTout`) pour que l'écran remontre la vérité du serveur
  // immédiatement, plutôt qu'au prochain passage sur l'onglet.
  async function retirerDuPlanning(planif) {
    setPlanning((l) => l.filter((pl) => pl.id !== planif.id));
    if (String(planif.id).startsWith('local-')) return; // création pas encore confirmée
    try {
      await api.deplanifierJour(planif.id);
    } catch (err) {
      setErreur(
        err.message
        || "Cette date n'a pas pu être retirée — elle est toujours là."
      );
      await chargerTout();
    }
  }

  function changerMois(direction) {
    setJourOuvert(null);
    setChoixProgrammeOuvert(false);
    setChoixSeanceAFaire(false);
    setMoisAffiche(({ annee, mois }) => {
      const date = new Date(annee, mois + direction, 1);
      return { annee: date.getFullYear(), mois: date.getMonth() };
    });
  }

  // ----- Créer un PROGRAMME COMPLET (cycle sur la semaine) -----
  // Jours OBLIGATOIRES : chaque jour coché reçoit sa propre séance (nom +
  // exercices). Poser ce programme dans le calendrier remplira ensuite tous
  // ces jours automatiquement.
  function basculerJour(jour) {
    setJoursChoisis((l) => {
      if (l.includes(jour)) {
        setJourEnEdition((actuel) => (actuel === jour ? null : actuel));
        return l.filter((j) => j !== jour);
      }
      // Premier clic sur un jour : on prépare sa séance et on l'ouvre.
      setSeancesParJour((s) =>
        s[jour] ? s : { ...s, [jour]: { nom: '', lignes: [ligneVide()] } }
      );
      setJourEnEdition(jour);
      return [...l, jour];
    });
  }

  function majSeanceJour(jour, modif) {
    setSeancesParJour((s) => ({ ...s, [jour]: { ...s[jour], ...modif } }));
  }

  function modifierLigneJour(jour, index, champ, valeur) {
    setSeancesParJour((s) => ({
      ...s,
      [jour]: {
        ...s[jour],
        lignes: s[jour].lignes.map((ligne, i) => (i === index ? { ...ligne, [champ]: valeur } : ligne)),
      },
    }));
  }

  function ajouterLigneJour(jour) {
    setSeancesParJour((s) => ({
      ...s,
      [jour]: { ...s[jour], lignes: [...s[jour].lignes, ligneVide()] },
    }));
  }

  function deplacerLigneJour(jour, index, sens) {
    setSeancesParJour((s) => ({
      ...s,
      [jour]: { ...s[jour], lignes: deplacerLigne(s[jour].lignes, index, sens) },
    }));
  }

  function retirerLigneJour(jour, index) {
    setSeancesParJour((s) => ({
      ...s,
      [jour]: { ...s[jour], lignes: s[jour].lignes.filter((_, i) => i !== index) },
    }));
  }

  function reinitialiserFormulaireProgramme() {
    setNomProgramme('');
    setJoursChoisis([]);
    setSeancesParJour({});
    setJourEnEdition(null);
  }

  async function enregistrerProgramme() {
    setErreur(null);
    const nom = nomProgramme.trim();
    if (!nom) { setErreur('Donne un nom à ton programme.'); return; }
    if (joursChoisis.length === 0) {
      setErreur('Choisis au moins un jour de la semaine pour ce programme.');
      return;
    }
    // Les jours sont remis dans l'ordre de la semaine (peu importe l'ordre des clics).
    const joursOrdonnes = joursSemaine.filter((j) => joursChoisis.includes(j));
    const seances = [];
    for (const jour of joursOrdonnes) {
      const brouillon = seancesParJour[jour] || { nom: '', lignes: [] };
      const exercices = exercicesDepuisLignes(brouillon.lignes);
      if (exercices.length === 0) {
        setErreur(`Ajoute au moins un exercice pour le ${jour}.`);
        setJourEnEdition(jour);
        return;
      }
      seances.push({ jours: [jour], nom: brouillon.nom.trim() || `${nom} — ${jour}`, exercices });
    }

    // Affichage immédiat (marche hors-ligne), puis envoi au serveur.
    const cycleLocal = {
      id: `local-${Date.now()}`, nom,
      seances: seances.map((s, i) => ({
        id: `local-${Date.now()}-${i}`, nom: s.nom, jours: s.jours,
        exercices: s.exercices, duree_semaines: null, date_debut: null,
      })),
    };
    setCycles((c) => [cycleLocal, ...c]);
    setProgrammes((p) => [...cycleLocal.seances, ...p]);
    reinitialiserFormulaireProgramme();
    // On revient à « Mes programmes » (et non à l'accueil) : c'est là que le
    // programme qu'on vient de créer apparaît.
    setVue('programmes');

    try {
      const cree = await api.creerCycle(moi.id, nom, seances);
      setCycles((c) => c.map((cy) => (cy.id === cycleLocal.id ? cree : cy)));
      setProgrammes(await api.programmesDuJoueur(moi.id));
    } catch (err) {
      setErreur(
        'Changement NON enregistré '
        + `(${err.message || 'aucune réponse'}) — l'écran se remet à jour.`
      );
      await chargerTout();
    }
  }

  // SORTIR D'UN PROGRAMME (27/08/2026, demande de Hafiz) — sans le supprimer.
  // On lui retire ses jours récurrents ET ses dates posées au calendrier : il
  // ne pilote plus la semaine, donc `programmeEnService` retombe à faux et la
  // semaine type réapparaît. Le programme reste dans « Mes programmes »,
  // prêt à être reposé au calendrier plus tard.
  async function sortirDuProgramme(seances) {
    const ids = seances.map((s) => s.id);
    const datesARetirer = planning.filter((pl) => ids.includes(pl.programme_id));

    setProgrammes((liste) =>
      liste.map((p) => (ids.includes(p.id) ? { ...p, jours: [] } : p)));
    setCycles((liste) => liste.map((c) => ({
      ...c,
      seances: c.seances.map((s) => (ids.includes(s.id) ? { ...s, jours: [] } : s)),
    })));
    setPlanning((liste) => liste.filter((pl) => !ids.includes(pl.programme_id)));
    setSeanceDeroulee(null);
    setProgrammeEnEdition(null);

    try {
      for (const seance of seances) {
        if (!String(seance.id).startsWith('local-')) {
          await api.changerJoursProgramme(seance.id, []);
        }
      }
      for (const planif of datesARetirer) {
        if (!String(planif.id).startsWith('local-')) {
          await api.deplanifierJour(planif.id);
        }
      }
    } catch (err) {
      setErreur(
        'Changement NON enregistré '
        + `(${err.message || 'aucune réponse'}) — l'écran se remet à jour.`
      );
      await chargerTout();
    }
  }

  // La croix n'efface plus rien toute seule : elle pose la question.
  function demanderSuppression(cle) {
    setProgrammeEnEdition(null);   // pas de question posée sous un éditeur ouvert
    setSuppressionAConfirmer((actuelle) => (actuelle === cle ? null : cle));
  }

  // Avertissement affiché dans l'éditeur : une séance est le MÊME objet partout
  // où elle est prévue, donc la retoucher change tous ses jours et toutes ses
  // dates posées.
  // La séance ajoutée est un `programme` ordinaire portant ses jours, comme
  // toutes les autres : elle est donc éditable, plaçable au calendrier et
  // démarrable, sans rien de particulier à prévoir ailleurs.
  async function ajouterSeanceAuCycle(cycleId, nom, exercices) {
    // Une séance de programme se fait UN JOUR donné : sans jour, elle
    // n'apparaîtrait ni dans la semaine, ni au calendrier. Le serveur le
    // refuse déjà — autant le dire ici, avant de partir pour rien.
    if (joursNouvelleSeance.length === 0) {
      setMessageAjoutSeance('Choisis au moins un jour pour cette séance.');
      return;
    }
    setMessageAjoutSeance(null);
    try {
      await api.ajouterSeanceAuCycle(cycleId, {
        nom, jours: joursNouvelleSeance, exercices,
      });
      setCycleQuiRecoit(null);
      setJoursNouvelleSeance([]);
      await chargerTout();
    } catch (err) {
      setMessageAjoutSeance(err.message || "La séance n'a pas pu être ajoutée.");
    }
  }

  function noteReutilisation(programme) {
    const dates = planning.filter((pl) => pl.programme_id === programme.id).length;
    const jours = (programme.jours || []).length;
    if (dates === 0 && jours <= 1) return null;
    const morceaux = [];
    if (jours > 1) morceaux.push(`${jours} jours de la semaine`);
    if (dates > 0) morceaux.push(`${dates} date${dates > 1 ? 's' : ''} du calendrier`);
    return `Cette séance est utilisée sur ${morceaux.join(' et ')} : tes modifications s'y appliqueront partout.`;
  }

  // Renomme un programme COMPLET (14/11/2026). Mise à jour à l'écran tout de
  // suite ; si l'envoi échoue, on le dit et on resynchronise (comme supprimer).
  // ----- Corriger / supprimer une séance DÉJÀ ENREGISTRÉE (14/11/2026) -----
  function ouvrirCorrection() {
    setCorrectionSeance(brouillonDepuisSeance(entrainementSelectionne));
    setErreurCorrection(null);
    setSuppressionSeance(false);
  }

  function fermerCorrection() {
    setCorrectionSeance(null);
    setErreurCorrection(null);
  }

  // index -1 = la durée (un seul champ, hors des séries).
  function majLigneCorrection(index, champ, texte) {
    setCorrectionSeance((b) => (index < 0 ? { ...b, [champ]: texte } : {
      ...b, series: b.series.map((l, i) => (i === index ? { ...l, [champ]: texte } : l)),
    }));
  }

  function retirerLigneCorrection(index) {
    setCorrectionSeance((b) => ({ ...b, series: b.series.filter((_, i) => i !== index) }));
  }

  async function enregistrerCorrection() {
    const correction = correctionDepuisBrouillon(correctionSeance);
    if (correction.erreur) { setErreurCorrection(correction.erreur); return; }
    setCorrectionEnCours(true);
    setErreurCorrection(null);
    try {
      const corrigee = await api.corrigerEntrainement(
        entrainementSelectionne.id, correction.series, correction.duree_minutes,
      );
      setEntrainements((liste) => liste.map((e) => (e.id === corrigee.id ? corrigee : e)));
      setEntrainementSelectionne(corrigee);
      setCorrectionSeance(null);
      await rechargerSeances?.();
    } catch (err) {
      setErreurCorrection(`Correction NON enregistrée (${err.message}). Rien n'a changé, tu peux réessayer.`);
    } finally {
      setCorrectionEnCours(false);
    }
  }

  async function supprimerSeanceEnregistree() {
    const seance = entrainementSelectionne;
    setCorrectionEnCours(true);
    setErreurCorrection(null);
    try {
      await api.supprimerEntrainement(seance.id);
      setEntrainements((liste) => liste.filter((e) => e.id !== seance.id));
      setSuppressionSeance(false);
      setCorrectionSeance(null);
      setEntrainementSelectionne(null);
      setVue(vueRetourDetail);
      await rechargerSeances?.();
    } catch (err) {
      setSuppressionSeance(false);
      setErreurCorrection(`La séance n'a pas pu être supprimée (${err.message}). Elle est toujours là.`);
    } finally {
      setCorrectionEnCours(false);
    }
  }

  async function renommerCycleProgramme(cycle, nom) {
    const propre = String(nom || '').trim();
    if (!propre) {
      // Le message s'affiche SOUS le champ (le message général de l'écran est
      // tout en bas de « Mes programmes », hors de vue) ; le champ reste ouvert.
      setCycleEnRenommage((c) => ({ ...c, erreur: 'Le nom du programme ne peut pas être vide.' }));
      return;
    }
    setCycleEnRenommage(null);
    if (propre === cycle.nom) return;
    setErreur(null);
    setCycles((c) => c.map((cy) => (cy.id === cycle.id ? { ...cy, nom: propre } : cy)));
    try {
      await api.renommerCycle(cycle.id, propre);
    } catch (err) {
      setErreur(`« ${cycle.nom} » n'a pas pu être renommé (${err.message}).`);
      await chargerTout();
    }
  }

  async function supprimerCycle(cycle) {
    const idsSeances = cycle.seances.map((s) => s.id);
    setCycles((c) => c.filter((cy) => cy.id !== cycle.id));
    setProgrammes((p) => p.filter((prog) => !idsSeances.includes(prog.id)));
    if (String(cycle.id).startsWith('local-')) return; // création pas encore confirmée
    try {
      await api.supprimerCycle(cycle.id);
    } catch (err) {
      setErreur(
        err.message
        || `« ${cycle.nom} » n'a pas pu être supprimé — le programme est toujours là.`
      );
      await chargerTout();
    }
  }

  // Applique un MODÈLE STANDARD : l'ajoute comme un PROGRAMME COMPLET à moi
  // (même chose qu'un programme créé à la main, mais pré-rempli) — ensuite
  // modifiable jour par jour dans la semaine type, et posable au calendrier.
  async function appliquerModele(modele) {
    setErreur(null);
    setModeleEnCours(modele.id);
    const cycleLocal = {
      id: `local-${Date.now()}`, nom: modele.nom,
      seances: modele.seances.map((s, i) => ({
        id: `local-${Date.now()}-${i}`, nom: s.nom, jours: s.jours,
        exercices: s.exercices, duree_semaines: null, date_debut: null,
      })),
    };
    setCycles((c) => [cycleLocal, ...c]);
    setProgrammes((p) => [...cycleLocal.seances, ...p]);
    try {
      const cree = await api.creerCycle(moi.id, modele.nom, modele.seances);
      setCycles((c) => c.map((cy) => (cy.id === cycleLocal.id ? cree : cy)));
      setProgrammes(await api.programmesDuJoueur(moi.id));
    } catch (err) {
      setErreur(
        'Programme NON enregistré '
        + `(${err.message || 'aucune réponse'}) — l'écran se remet à jour.`
      );
      await chargerTout();
    }
    setModeleEnCours(null);
    setModelesOuverts(false);
  }

  async function supprimerProgramme(programme) {
    setProgrammes((p) => p.filter((prog) => prog.id !== programme.id));
    if (String(programme.id).startsWith('local-')) return; // création pas encore confirmée
    try {
      await api.supprimerProgramme(programme.id);
    } catch (err) {
      setErreur(
        err.message
        || `« ${programme.nom} » n'a pas pu être supprimée — la séance est toujours là.`
      );
      await chargerTout();
    }
  }

  // ----- Programmes officiels -----

  // L'admin publie UN DE SES PROPRES CYCLES pour tous les joueurs.
  // DÉCISION : pas de formulaire séparé pour ça. L'admin construit un
  // programme normalement (il connaît déjà cet écran), puis le publie d'un
  // bouton — c'est un programme ordinaire jusqu'à ce qu'il soit publié.
  async function publierCycle(cycle) {
    setMessageOfficiel(null);
    setPublicationEnCours(cycle.id);
    try {
      const seances = cycle.seances.map((s) => ({
        nom: s.nom,
        jours: s.jours || [],
        exercices: s.exercices.map((e) => ({
          exercice: e.exercice,
          series_cibles: e.series_cibles,
          reps_cibles: e.reps_cibles,
        })),
      }));
      const cree = await api.publierProgrammeOfficiel(
        cycle.nom, `Programme partagé — ${cycle.nom}`, seances
      );
      setProgrammesOfficiels(await api.mesProgrammesPartages());
      setMessageOfficiel({
        texte: `« ${cycle.nom} » est partagé. Code à donner : ${cree.code}`,
        erreur: false,
      });
    } catch (err) {
      setMessageOfficiel({ texte: err.message || 'Publication impossible.', erreur: true });
    } finally {
      setPublicationEnCours(null);
    }
  }

  async function retirerOfficiel(officiel) {
    setMessageOfficiel(null);
    try {
      await api.retirerProgrammeOfficiel(officiel.id);
      setProgrammesOfficiels((liste) => liste.filter((o) => o.id !== officiel.id));
    } catch (err) {
      setMessageOfficiel({ texte: err.message || 'Retrait impossible.', erreur: true });
    }
  }

  // Récupérer un programme à partir d'un code reçu. On l'AFFICHE d'abord :
  // on ne copie rien tant que la personne n'a pas vu ce qu'elle récupère.
  async function chercherParCode() {
    const code = codeSaisi.trim();
    if (!code) return;
    setErreurCode(null);
    setProgrammeTrouve(null);
    setRechercheCode(true);
    try {
      const trouve = await api.programmeParCode(code);
      setProgrammeTrouve(trouve);
    } catch (err) {
      setErreurCode(err.message || "Aucun programme ne correspond à ce code.");
    } finally {
      setRechercheCode(false);
    }
  }

  // ⚠️ IL N'Y A PLUS DE RENOMMAGE DEPUIS « MES RECORDS » (retiré le
  // 09/09/2026 à la demande de Hafiz). Il y avait été ajouté le 04/09
  // (point 5 de l'audit) pour rattraper un exercice qui ne vit plus que dans
  // l'historique. Le renommage reste possible depuis l'éditeur d'un programme
  // (`appliquerRenommages`) — c'est le seul chemin désormais.
  // CONSÉQUENCE À CONNAÎTRE : un exercice retiré de tous les programmes, ou
  // mal tapé une seule fois, n'est plus corrigeable depuis l'app. Il reste
  // dans les records et dans le comptage de séries sous son nom fautif.

  // Applique les renommages en attente PARTOUT, puis recharge tout : les
  // records, la suggestion de charge et le comptage de séries se calculent
  // depuis l'historique, ils doivent repartir des nouveaux noms.
  async function appliquerRenommages() {
    setRenommageEnCours(true);
    try {
      for (const { ancien, nouveau } of renommages) {
        await api.renommerExercicePartout(moi.id, ancien, nouveau);
      }
      setRenommages([]);
      await chargerTout();
    } catch (err) {
      setErreur(err.message || 'Renommage impossible.');
    } finally {
      setRenommageEnCours(false);
    }
  }

  // ----- Logger une séance -----
  // `dateRattrapee` = la date du jour manqué qu'on rattrape (voir la
  // section « séances à rattraper »). Purement informatif : la séance est
  // enregistrée au jour où on la FAIT, on ne réécrit jamais le calendrier.
  function demarrerSeance(programme, dateRattrapee = null) {
    // Une séance est déjà en cours (réduite) : on ne l'écrase pas, on demande
    // (le bandeau du haut pose la question).
    if (seanceEnCours) {
      setConflitDemarrage({ programme, dateRattrapee });
      return;
    }
    lancerSeance(programme, dateRattrapee);
  }

  function lancerSeance(programme, dateRattrapee = null) {
    setConflitDemarrage(null);
    setConfirmerAbandon(false);
    setJournalExoOuvert(null);
    setSeanceEnCours(true);
    setProgrammeActif(programme);
    setExercicesSession(programme ? programme.exercices.map((e) => e.exercice) : []);
    setSeriesLoggees({});
    setChampsSaisie({});
    setNotesSeance({});
    setNoteOuverte(null);
    setNouvelExerciceLibre('');
    setRattrapageDe(dateRattrapee);
    // Le jour où la séance commence : il sert de repli si elle est
    // enregistrée sans qu'aucune série ne porte de jour.
    setDateDebutSeance(aujourdhui());
    setDaterAujourdhui(false);
    // LE CHRONO DÉMARRE TOUT SEUL, au moment où la séance s'ouvre : aucun
    // bouton à penser à toucher (demande de Hafiz du 08/11/2026).
    setDebutChrono(Date.now());
    setRepos(null);
    setProgrammeNeDeLaSeance(null);
    setErreur(null);
    setVue('seance');
  }

  // Quitter la séance SANS l'enregistrer. Maintenant que la séance survit à
  // la fermeture de l'app, l'abandon doit effacer explicitement la mémoire —
  // sinon on serait renvoyé sur cette séance au prochain lancement.
  async function abandonnerSeance() {
    // D'abord dire qu'elle n'existe plus : sinon la mémoire pourrait être
    // réécrite pendant qu'on l'efface.
    setSeanceEnCours(false);
    setConfirmerAbandon(false);
    setJournalExoOuvert(null);
    await stockageSeance.effacerSeanceEnCours();
    setRattrapageDe(null);
    setDateDebutSeance(null);
    setDaterAujourdhui(false);
    setDebutChrono(null);
    setRepos(null);
    setSeriesLoggees({});
    setChampsSaisie({});
    setNotesSeance({});
    setNoteOuverte(null);
    setVue('accueil');
  }

  // « Quitter sans enregistrer » : immédiat s'il n'y a rien à perdre, sinon
  // une question d'abord (les séries notées seraient effacées).
  function demanderAbandon() {
    if (Object.values(seriesLoggees).some((l) => l && l.length > 0)) {
      setConfirmerAbandon(true);
    } else {
      abandonnerSeance();
    }
  }

  // RÉDUIRE la séance (15/11/2026) : on revient à l'accueil de l'onglet, la
  // séance continue (chrono, séries, repos, mémoire du téléphone).
  function reduireSeance() {
    setConfirmerAbandon(false);
    setSerieEnEdition(null);
    setVue('accueil');
  }

  function reprendreSeance() {
    setConflitDemarrage(null);
    // Reprendre depuis la page d'un exercice (03/12/2026) la referme : sinon
    // le détail d'une séance passée ramènerait plus tard sur cette page.
    setExerciceProgres(null);
    setRetourPageExercice('historique');
    setVue('seance');
  }

  // Le conflit « une séance est déjà en cours » : abandonner l'ancienne et
  // démarrer la nouvelle.
  async function remplacerSeanceEnCours() {
    const demande = conflitDemarrage;
    await abandonnerSeance();
    if (demande) lancerSeance(demande.programme, demande.dateRattrapee);
  }

  function ajouterExerciceLibre() {
    const nom = nouvelExerciceLibre.trim();
    if (!nom || exercicesSession.includes(nom)) return;
    setExercicesSession((l) => [...l, nom]);
    setNouvelExerciceLibre('');
  }

  // MODIFIER UN PROGRAMME EN COURS D'UTILISATION (demande de Hafiz du
  // 07/09/2026 : « on doit pouvoir modifier un programme en cours en y
  // ajoutant des exercices »). Jusqu'ici il fallait sortir de la séance,
  // aller dans « Mes programmes », ouvrir l'éditeur — donc en pratique on ne
  // le faisait pas, et l'exercice ajouté à la volée restait absent du
  // programme la fois suivante.
  //
  // L'OBJECTIF DE DÉPART EST DÉDUIT DE CE QU'ON VIENT DE FAIRE (nombre de
  // séries réellement loggées, reps de la dernière) plutôt qu'inventé : c'est
  // la seule information honnête dont on dispose à cet instant.
  async function ajouterExerciceAuProgramme(exercice) {
    const programme = programmeActif;
    if (!programme) return;
    const deja = (programme.exercices || []).some((e) => e.exercice === exercice);
    if (deja) return;
    // La règle de l'objectif déduit vit dans src/logic/seanceLibre.js : c'est
    // la MÊME que pour « Créer un programme avec ces exercices ».
    const exercices = [
      ...(programme.exercices || []),
      { exercice, ...objectifDepuisSeries(seriesLoggees[exercice]) },
    ];
    // L'écran de séance lit `programmeActif.exercices` (cible de reps de la
    // suggestion de charge) : il faut donc le mettre à jour lui aussi, pas
    // seulement la liste des programmes.
    setProgrammeActif({ ...programme, exercices });
    setProgrammes((liste) =>
      liste.map((p) => (p.id === programme.id ? { ...p, exercices } : p))
    );
    setCycles((liste) => liste.map((c) => ({
      ...c,
      seances: c.seances.map((s) => (s.id === programme.id ? { ...s, exercices } : s)),
    })));
    if (String(programme.id).startsWith('local-')) return; // création pas encore confirmée
    try {
      await api.changerExercicesProgramme(programme.id, exercices);
    } catch (err) {
      setErreur(
        'Changement NON enregistré '
        + `(${err.message || 'aucune réponse'}) — l'écran se remet à jour.`
      );
      await chargerTout();
    }
  }

  // UNE SÉANCE DEVIENT UN PROGRAMME (08/11/2026). Crée une séance isolée (sans
  // jour : on les choisit ensuite dans « Mes programmes », avec les puces
  // habituelles). `rattacher` = pendant la séance en cours, qui devient alors
  // une séance de ce programme — elle sera enregistrée sous son nom, et
  // l'« Attendu » de la prochaine fois en découlera.
  async function creerProgrammeDepuisSeance(nom, exercices, rattacher) {
    if (!exercices.length) {
      return { ok: false, message: 'Ajoute au moins un exercice pour en faire un programme.' };
    }
    try {
      const cree = await api.creerProgramme(moi.id, nom, exercices, []);
      setProgrammes((liste) => [cree, ...liste]);
      if (rattacher) {
        setProgrammeActif(cree);
        setProgrammeNeDeLaSeance(cree.id);
      }
      return {
        ok: true,
        message: `Programme « ${cree.nom} » créé avec ${exercices.length} exercice`
          + `${exercices.length > 1 ? 's' : ''}.`
          + (rattacher ? ' Cette séance lui est maintenant rattachée.' : '')
          + ' Choisis ses jours dans « Mes programmes ».',
      };
    } catch (err) {
      return {
        ok: false,
        message: `Programme NON créé (${err.message || 'la connexion a échoué'}). Réessaie.`,
      };
    }
  }

  function majChampSaisie(exercice, champ, valeur) {
    setChampsSaisie((c) => ({ ...c, [exercice]: { ...c[exercice], [champ]: valeur } }));
  }

  function ajouterSerie(exercice) {
    const saisie = champsSaisie[exercice] || {};
    const reps = parseInt(saisie.reps, 10);
    const poids = parseFloat((saisie.poids || '').replace(',', '.'));
    if (isNaN(reps) || reps <= 0 || isNaN(poids) || poids < 0) {
      setErreurSaisie({ exercice, message: 'Entre des reps et un poids valides.' });
      return;
    }
    // Le RIR ressenti (11/11/2026) : facultatif, mais s'il est tapé il doit
    // être un entier de 0 à 10.
    const rir = lireRirSaisi(saisie.rir);
    if (rir === undefined) {
      setErreurSaisie({ exercice, message: 'Le RIR est un nombre de 0 à 10 (les reps que tu avais encore en réserve).' });
      return;
    }
    setErreurSaisie(null);
    setSeriesLoggees((s) => {
      const existantes = s[exercice] || [];
      return {
        ...s,
        // `jour` : le jour où CETTE série a été faite (21/09/2026). Il ne
        // part jamais au serveur (`seriesSansJour`) — il sert uniquement à
        // dater la séance au bon jour si on l'enregistre plus tard.
        [exercice]: [
          ...existantes,
          // `instant` (10/11/2026) : QUAND cette série a été notée. Il sert à
          // mesurer la durée réelle de la séance (dureeReelleMinutes) et, comme
          // `jour`, il ne part jamais tel quel au serveur.
          { numero_serie: existantes.length + 1, reps, poids, rir, jour: aujourdhui(), instant: Date.now() },
        ],
      };
    });
    // ON GARDE LA SAISIE au lieu de vider les champs (demande de Hafiz du
    // 02/09/2026) : les séries d'un même exercice se font presque toujours à
    // la même charge et au même nombre de reps. Il n'y a donc plus qu'à
    // toucher « + Série », et à corriger un champ seulement quand ça change.
    // Le RIR, lui, est VIDÉ : l'effort change d'une série à l'autre (on
    // finit souvent plus près de l'échec), le garder ferait noter une valeur
    // qu'on n'a pas vraiment ressentie.
    setChampsSaisie((c) => ({
      ...c, [exercice]: { reps: String(reps), poids: String(poids), rir: '' },
    }));
    // LE REPOS SE LANCE TOUT SEUL (08/11/2026, demande de Hafiz) : la durée
    // fixée dans le programme pour CET exercice, sinon 1 min 30. Un repos à 0
    // (« enchaîner ») ne lance rien.
    const cible = programmeActif?.exercices?.find((e) => e.exercice === exercice);
    const duree = reposDe(cible, preferences.reposDefaut);
    setRepos(duree > 0 ? { fin: Date.now() + duree * 1000, duree, exercice } : null);
  }

  // −15 s / +15 s sur le repos en cours.
  function ajusterRepos(delta) {
    setRepos((r) => (r ? {
      ...r,
      fin: Math.max(Date.now(), r.fin + delta * 1000),
      duree: Math.max(1, r.duree + delta),
    } : r));
  }

  // MODIFIER / SUPPRIMER UNE SÉRIE DÉJÀ SAISIE pendant la séance (demande de
  // Hafiz du 04/09/2026). Jusqu'ici on ne pouvait qu'AJOUTER : une faute de
  // frappe obligeait à sortir de la séance en perdant tout.
  // Ces séries vivent dans `seriesLoggees` (état local) jusqu'à « Terminer »,
  // donc rien à envoyer au serveur ici — la séance part d'un bloc à la fin.
  function modifierSerie(exercice, index, champ, valeur) {
    setSeriesLoggees((tout) => {
      const series = [...(tout[exercice] || [])];
      if (!series[index]) return tout;
      series[index] = { ...series[index], [champ]: valeur };
      return { ...tout, [exercice]: series };
    });
  }

  // On renumérote après coup : sans ça, supprimer la série 2 laisserait
  // « Série 1, Série 3 » à l'écran ET dans ce qui part au serveur.
  // RETIRER UN EXERCICE DE LA SÉANCE (11/11/2026, demande de Hafiz : « on
  // doit pouvoir supprimer un exercice pendant la séance libre »). Il ne
  // touche QUE la séance en cours : un programme suivi n'est pas modifié.
  // Ses séries notées partent avec lui — d'où la question posée avant, dès
  // qu'il en a (`exerciceARetirer`).
  function retirerExerciceDeSeance(exercice) {
    setExerciceARetirer(null);
    setSerieEnEdition(null);
    setExercicesSession((l) => l.filter((e) => e !== exercice));
    setSeriesLoggees((tout) => {
      const copie = { ...tout };
      delete copie[exercice];
      return copie;
    });
    setChampsSaisie((c) => {
      const copie = { ...c };
      delete copie[exercice];
      return copie;
    });
    // Sa note part avec lui.
    setNotesSeance((n) => {
      const copie = { ...n };
      delete copie[exercice];
      return copie;
    });
  }

  function demanderRetraitExercice(exercice) {
    if ((seriesLoggees[exercice] || []).length === 0) {
      retirerExerciceDeSeance(exercice);
    } else {
      setExerciceARetirer(exercice);
    }
  }

  function supprimerSerie(exercice, index) {
    setSerieEnEdition(null);
    setSeriesLoggees((tout) => {
      const restantes = (tout[exercice] || [])
        .filter((_, i) => i !== index)
        .map((serie, i) => ({ ...serie, numero_serie: i + 1 }));
      const copie = { ...tout };
      if (restantes.length === 0) delete copie[exercice];
      else copie[exercice] = restantes;
      return copie;
    });
  }

  // À la fermeture de l'édition, on remet des NOMBRES valides : les champs de
  // saisie manipulent du texte, et un champ vidé donnerait NaN au serveur.
  function fermerEditionSerie(exercice, index) {
    setSeriesLoggees((tout) => {
      const series = [...(tout[exercice] || [])];
      const serie = series[index];
      if (!serie) return tout;
      const reps = Math.max(1, parseInt(serie.reps, 10) || 1);
      const poids = Math.max(0, parseFloat(String(serie.poids).replace(',', '.')) || 0);
      // Un RIR illisible n'est pas gardé : mieux vaut « pas noté » qu'un faux.
      const rirLu = lireRirSaisi(serie.rir);
      const rir = rirLu === undefined ? null : rirLu;
      series[index] = { ...serie, reps, poids, rir };
      return { ...tout, [exercice]: series };
    });
    setSerieEnEdition(null);
  }

  // Les séries de la séance en cours, à plat. UNE SEULE DÉFINITION, utilisée
  // par l'affichage ET par l'enregistrement : c'est ce qui garantit que
  // l'écran ne peut pas annoncer un jour différent de celui qui sera
  // vraiment enregistré (le projet a déjà payé une seconde définition
  // divergente, voir `cycleEnService`, bug du 28/08/2026).
  const seriesDeLaSeance = Object.entries(seriesLoggees).flatMap(([exercice, series]) =>
    series.map((s) => ({ exercice, ...s }))
  );
  // Le jour auquel la séance sera enregistrée : celui où le travail a
  // vraiment été fait (voir src/logic/dateSeance.js), sauf si on a demandé
  // explicitement à la dater d'aujourd'hui.
  const jourEnregistrement = daterAujourdhui
    ? aujourdhui()
    : (jourDeLaSeance(seriesDeLaSeance, {
        dateDebut: dateDebutSeance, jourJ: aujourdhui(),
      }) || aujourdhui());
  // LE BLOC de la séance en cours, s'il y en a un — UNE SEULE définition,
  // partagée par le bandeau d'en-tête et la cible de chaque exercice. Les
  // deux ne peuvent donc pas annoncer deux semaines différentes.
  const blocSeance = blocDeLaSeance(programmeActif?.id);
  const semaineSeance = blocSeance
    ? semaineDuBloc(blocSeance, jourEnregistrement) : null;

  async function terminerSeance() {
    // On retire le `jour` de chaque série : il est propre à l'app (il a
    // servi à choisir la date ci-dessus), le serveur reçoit exactement les
    // mêmes champs qu'avant.
    // Le RIR est remis au propre ici (11/11/2026) : une série encore OUVERTE
    // en modification au moment de « Terminer » peut porter un RIR tapé de
    // travers — envoyé tel quel, le serveur refuserait TOUTE la séance (422).
    // Illisible = « pas noté », jamais un refus.
    const toutesLesSeries = seriesSansJour(seriesDeLaSeance).map((s) => {
      if (!s || typeof s !== 'object') return s;
      const rir = lireRirSaisi(s.rir);
      return { ...s, rir: rir === undefined ? null : rir };
    });
    if (toutesLesSeries.length === 0) {
      setErreur('Ajoute au moins une série avant de terminer.');
      return;
    }
    setEnregistrementEnCours(true);
    const jour = jourEnregistrement;
    // LA DURÉE RÉELLE (10/11/2026) : du début du chrono à la dernière série
    // notée (+ une marge), jamais jusqu'au toucher de « Terminer » — une
    // séance oubliée ouverte la nuit ne compte pas 10 h. null si elle ne peut
    // pas être mesurée honnêtement : le serveur garde alors son estimation.
    const dureeMinutes = dureeReelleMinutes(debutChrono, seriesDeLaSeance, Date.now());
    const local = {
      id: `local-${Date.now()}`,
      programme_id: programmeActif?.id ?? null,
      date: jour,
      series: toutesLesSeries,
      duree_minutes: dureeMinutes,
      // Les notes prises pendant la séance (03/12/2026), nettoyées.
      notes: notesPourEnvoi(notesSeance, exercicesSession),
    };
    setEntrainements((e) => [local, ...e]);

    // ON MET LA SÉANCE À L'ABRI AVANT DE TENTER QUOI QUE CE SOIT (07/09/2026).
    // L'ordre compte : si l'envoi échoue, si le réseau tombe pendant l'envoi,
    // ou si l'app est fermée en plein milieu, elle est DÉJÀ dans la file
    // d'attente locale. Elle repartira toute seule à la prochaine connexion.
    await stockageSeance.ajouterSeanceEnAttente(idLocal, local);
    // La séance est finie : la mémoire « séance en cours » n'a plus lieu d'être
    // (sinon on serait renvoyé dessus au prochain lancement de l'app).
    setSeanceEnCours(false);
    setJournalExoOuvert(null);
    await stockageSeance.effacerSeanceEnCours();
    setNbEnAttente((n) => n + 1);

    try {
      const programmeId = programmeActif && !String(programmeActif.id).startsWith('local-')
        ? programmeActif.id : null;
      const cree = await api.creerEntrainement(
        moi.id, programmeId, jour, toutesLesSeries, local.id, dureeMinutes, local.notes
      );
      // Confirmée par le serveur : elle peut enfin sortir de la file.
      await stockageSeance.retirerSeanceEnAttente(local.id);
      setNbEnAttente((n) => Math.max(0, n - 1));
      setEntrainements((e) => e.map((ent) => (ent.id === local.id ? cree : ent)));
    } catch (err) {
      // LA SEULE MÉMOIRE LOCALE QUI RESTE, ET ELLE N'EST PAS UN « MODE » :
      // la séance est déjà dans la file d'attente (voir plus haut), elle
      // repartira toute seule au prochain chargement réussi.
      setErreur(
        err.message
        || "Séance gardée sur le téléphone : elle repartira toute seule au retour du réseau."
      );
    }
    // LE COMPTEUR DE SÉANCES DU PROFIL — APRÈS L'ENVOI, PAS AVANT (24/09/2026).
    // C'est le SERVEUR qui enregistre la séance du jour en recevant
    // l'entraînement (voir backend/app/main.py) ; cet appel affiche la durée
    // tout de suite, puis relit la vérité du serveur et regarde les défis.
    // Appelé AVANT l'envoi, il relisait des séances que le serveur ne
    // connaissait pas encore : le compteur restait figé sur la valeur d'avant.
    // ⚠️ LE JOUR COMPTE : une séance faite hier et enregistrée aujourd'hui
    // alimente le compteur d'HIER (même règle que src/logic/dateSeance.js).
    const dureeEstimee = Math.max(20, toutesLesSeries.length * 3);
    await ajouterSeanceLocale?.(dureeMinutes || dureeEstimee, jour);

    // Le volume de la semaine vient de changer : on remet à jour le message du
    // rappel de suivi (sinon il annoncerait des chiffres périmés).
    setEnregistrementEnCours(false);
    setRattrapageDe(null);
    setDateDebutSeance(null);
    setDaterAujourdhui(false);
    setDebutChrono(null);
    setRepos(null);
    setNotesSeance({});
    setNoteOuverte(null);
    setVue('accueil');
  }

  // ---- Volume de la SEMAINE EN COURS (lundi → dimanche) ----
  // Calculé AVANT les vues : le rappel de suivi en a besoin même quand on est
  // dans l'écran de séance (il se reprogramme après chaque enregistrement).
  const lundi = lundiDeLaSemaine();
  const dimanche = new Date(lundi);
  dimanche.setDate(dimanche.getDate() + 6);
  const debutSemaineISO = enISO(lundi);
  const finSemaineISO = enISO(dimanche);
  const seriesFaites = compterSeriesParGroupe(
    entrainements, correctionsGroupes, debutSemaineISO, finSemaineISO, groupesEnPlus
  );
  // Le MESSAGE du point hebdo porte les vrais chiffres de la semaine. Il est
  // reprogrammé dès que ce résumé CHANGE (chargement, séance enregistrée,
  // objectif modifié) — le contenu d'une notification locale est figé au
  // moment où on la programme. Ne fait rien si le point hebdo est coupé.
  const resumeSuivi = resumeVolume(seriesFaites, objectifsSeries);
  useEffect(() => {
    if (etatChargement !== 'ok') return;
    reglages.reprogrammerRappelSuivi(resumeSuivi).catch(() => {});
  }, [resumeSuivi, etatChargement]);

  // ----- Rendu -----

  // LE BANDEAU « SÉANCE EN COURS » (15/11/2026) : tant qu'une séance réduite
  // existe, il coiffe chaque écran de l'onglet (sauf la séance elle-même),
  // FIXÉ en haut — la page défile dessous. Il porte aussi la question quand on
  // veut en démarrer une autre.
  const nbSeriesSeance = Object.values(seriesLoggees)
    .reduce((n, l) => n + (Array.isArray(l) ? l.length : 0), 0);
  function avecBandeau(ecran) {
    if (!seanceEnCours || vue === 'seance') return ecran;
    const nomSeance = programmeActif ? programmeActif.nom : 'Séance libre';
    return (
      <View style={{ flex: 1 }}>
        <BandeauSeanceEnCours
          nom={nomSeance}
          debut={debutChrono}
          nbSeries={nbSeriesSeance}
          actif={actif}
          onReprendre={reprendreSeance}
        />
        {conflitDemarrage ? (
          <View style={styles.carteConflitSeance}>
            <Text style={styles.texteConflitSeance}>
              « {nomSeance} » est déjà en cours. Termine-la ou reprends-la avant
              d'en démarrer une autre.
            </Text>
            <TouchableOpacity style={styles.boutonModifier} onPress={reprendreSeance}>
              <LibelleIcone nom="lecture" taille={13} ecart={5} style={styles.boutonModifierTexte}>
                Reprendre « {nomSeance} »
              </LibelleIcone>
            </TouchableOpacity>
            <TouchableOpacity style={styles.boutonRemplacerSeance} onPress={remplacerSeanceEnCours}>
              <Text style={styles.boutonRemplacerSeanceTexte}>
                Abandonner « {nomSeance} »{nbSeriesSeance > 0
                  ? ` (${nbSeriesSeance} série${nbSeriesSeance > 1 ? 's' : ''} perdue${nbSeriesSeance > 1 ? 's' : ''})`
                  : ''} et démarrer « {conflitDemarrage.programme ? conflitDemarrage.programme.nom : 'Séance libre'} »
              </Text>
            </TouchableOpacity>
            <TouchableOpacity onPress={() => setConflitDemarrage(null)} style={{ minHeight: 40, justifyContent: 'center' }}>
              <Text style={styles.lienAnnuler}>Annuler</Text>
            </TouchableOpacity>
          </View>
        ) : null}
        <View style={{ flex: 1 }}>{ecran}</View>
        {/* Le REPOS continue quand la séance est réduite : on réduit souvent
            ENTRE deux séries, pour regarder son journal — la fin du repos ne
            doit pas passer inaperçue. Même minuteur que dans la séance. */}
        <MinuteurRepos
          repos={repos}
          actif={actif}
          etape={repos ? libelleEtape(prochaineEtape(
            exercicesSession, seriesLoggees,
            Object.fromEntries((programmeActif?.exercices || [])
              .map((e) => [e.exercice, e.series_cibles])),
            repos.exercice,
          )) : null}
          onAjuster={ajusterRepos}
          onPasser={() => setRepos(null)}
          vibrer={preferences.vibrationRepos}
          notifier={preferences.notificationRepos}
        />
      </View>
    );
  }

  // LA ROUE PLEIN ÉCRAN — SEULEMENT AU TOUT PREMIER CHARGEMENT (15/11/2026).
  // Avant, elle remplaçait l'écran ENTIER à chaque retour sur l'onglet, le
  // temps que le serveur réponde (2-3 s, plus avec l'ancien APK) — même en
  // pleine séance. C'était l'essentiel de « l'écran prend du temps à se
  // charger ». Une fois des données affichées (du serveur ou de la mémoire du
  // téléphone), la mise à jour se fait en arrière-plan, sans rien cacher.
  if (chargement && !dejaCharge.current && vue !== 'seance') {
    return (
      <View style={[styles.conteneur, styles.centre]}>
        <ActivityIndicator color={colors.or} />
      </View>
    );
  }

  // ---- Vue : détail d'une séance passée ----
  // LE TABLEAU DE PROGRESSION — une vue à part entière : la grille a besoin
  // de toute la largeur, elle ne tiendrait pas dans une carte de programme.
  if (vue === 'tableau' && tableauDe) {
    return avecBandeau(
      <TableauProgression
        nom={tableauDe.nom}
        seances={tableauDe.seances}
        entrainements={entrainements}
        cibles={ciblesSemaine}
        nbSemaines={semainesTableau}
        avecDeload={dechargeTableau}
        onChangerSemaines={(n) => { setSemainesTableau(n); enregistrerBloc(n, dechargeTableau); }}
        onBasculerDecharge={() => {
          const suivant = !dechargeTableau;
          setDechargeTableau(suivant);
          enregistrerBloc(semainesTableau, suivant);
        }}
        onCorriger={corrigerCase}
        onFermer={() => { setTableauDe(null); setVue('programmes'); }}
        // ---- LE BLOC (05/10/2026) ----
        dateDebut={tableauDe.cible?.date_debut || null}
        aujourdhui={aujourdhui()}
        // Les écarts ne se calculent QUE sur le programme complet affiché :
        // une séance isolée du tableau porte son propre numéro de programme,
        // et `ecartsDuBloc` compare séance par séance.
        ecarts={ecartsDuTableau()}
        onDemarrer={demarrerBloc}
        onArreter={arreterBloc}
        onRecalculer={recalculerLaSuite}
        onEnchainer={enchainerBloc}
        occupe={blocOccupe}
        erreur={erreur}
      />
    );
  }

  // TOUT CE QUE LISENT LES VUES (découpage du 13/11/2026) : chaque vue vit
  // dans son propre fichier (src/screens/entrainement/) et reçoit ce paquet.
  // Les noms sont calculés automatiquement à partir de ce que chaque vue lit.
  const ctx = {
    abandonnerSeance, actif, ajouterExerciceAuProgramme,
    ajouterExerciceLibre, ajouterLigneJour, ajouterSerie, ajusterRepos,
    basculerJour, biblioJour, biblioSeance, blocSeance, champsSaisie,
    ciblesSemaine, creerProgrammeDepuisSeance, daterAujourdhui,
    debutChrono, demanderRetraitExercice, deplacerLigneJour,
    enregistrementEnCours, enregistrerProgramme, entrainementSelectionne,
    entrainements, erreur, erreurSaisie, exerciceARetirer,
    exercicesSession, fermerEditionSerie, jourEnEdition,
    jourEnregistrement, joursChoisis, majChampSaisie, majSeanceJour,
    modifierLigneJour, modifierSerie, nomProgramme, nouvelExerciceLibre,
    preferences, programmeActif, programmeNeDeLaSeance, programmes,
    rattrapageDe, reinitialiserFormulaireProgramme, repos,
    retirerExerciceDeSeance, retirerLigneJour, seancesParJour,
    semaineSeance, serieEnEdition, seriesDeLaSeance, seriesLoggees,
    setBiblioJour, setBiblioSeance, setDaterAujourdhui,
    setEntrainementSelectionne, setExerciceARetirer, setExercicesSession,
    setJourEnEdition, setNomProgramme, setNouvelExerciceLibre, setRepos,
    setSerieEnEdition, setVue, supprimerSerie, terminerSeance,
    reduireSeance, demanderAbandon, confirmerAbandon, setConfirmerAbandon,
    journalExoOuvert, setJournalExoOuvert,
    correctionSeance, correctionEnCours, erreurCorrection, suppressionSeance,
    setSuppressionSeance, ouvrirCorrection, fermerCorrection, majLigneCorrection,
    retirerLigneCorrection, enregistrerCorrection, supprimerSeanceEnregistree,
    setCorrectionSeance,
    exerciceProgres, setExerciceProgres, vueRetourDetail,
    ouvrirPageExercice, fermerPageExercice, retourPageExercice,
    notesSeance, setNotesSeance, noteOuverte, setNoteOuverte,
  };

  if (vue === 'historiqueDetail' && entrainementSelectionne) return avecBandeau(vueDetailSeance(ctx));

  if (vue === 'nouveauProgramme') return avecBandeau(vueNouveauProgramme(ctx));

  if (vue === 'seance') return vueSeance(ctx);

  // ---- Vue : accueil ----
  // Les séances appartenant à un cycle sont affichées DANS leur cycle ;
  // ici on ne liste que les séances isolées (créées depuis la semaine type).
  const idsSeancesDeCycles = cycles.flatMap((c) => c.seances.map((s) => s.id));
  const programmesSeuls = programmes.filter((p) => !idsSeancesDeCycles.includes(p.id));
  const exercicesSemaine = exercicesDeLaPeriode(
    entrainements, correctionsGroupes, debutSemaineISO, finSemaineISO, groupesEnPlus
  );
  // Les groupes à afficher : ceux avec un objectif + ceux déjà travaillés.
  const nbNonClasses = exercicesSemaine.filter((e) => !e.groupe).length;
  const groupesSuivis = groupesMusculaires.filter(
    (g) => objectifsSeries[g] || seriesFaites[g]
  );
  // Le compteur de la semaine (28/08/2026, demande de Hafiz) : combien de
  // séries au total, sur combien de séances, comptées depuis les séances
  // RÉELLEMENT faites. Affiché sans rien déplier — c'est le chiffre qu'on
  // vient chercher en premier.
  // Les séries RÉELLEMENT faites (15/11/2026) : additionner les groupes
  // compterait deux fois une série rangée dans plusieurs groupes.
  const totalSeriesSemaine = totalSeriesFaites(entrainements, debutSemaineISO, finSemaineISO);
  const seancesDeLaSemaine = entrainements.filter(
    (e) => e.date >= debutSemaineISO && e.date <= finSemaineISO
  ).length;

  // Records personnels, tous exercices confondus (section « 🏆 Mes records »).
  const mesRecords = tousLesRecords(entrainements);

  // ---- LES SÉANCES MANQUÉES DE LA SEMAINE (07/09/2026) ----
  // Demande de Hafiz : « si en cours de semaine on rate un jour, il peut être
  // rattrapé ». Le calcul lui-même vit dans `src/logic/rattrapage.js` : il ne
  // se voit à l'écran que les jours où l'on a vraiment raté quelque chose,
  // donc il doit pouvoir se tester sur des dates choisies.
  const jourJ = aujourdhui();
  const manquees = seancesARattraper({
    programmes, planning, entrainements, lundiISO: debutSemaineISO, jourJ,
  });
  // ⚠️ Le CALENDRIER garde TOUTES les séances manquées (son « ! » rouge) ;
  // seule la section « À rattraper » de l'accueil tient compte du masquage.
  // C'est ce qui fait que masquer ne perd aucune information.
  const datesManquees = new Set(manquees.map((m) => m.date));
  const manqueesVisibles = rattrapagesVisibles(manquees, rattrapagesMasques);

  // Masque les séances affichées À CET INSTANT. Une séance manquée plus tard
  // fera revenir la section, avec elle seule (voir src/logic/rattrapage.js).
  function masquerRattrapages() {
    const nouvelle = masquesAGarder(
      [...rattrapagesMasques, ...manqueesVisibles.map(cleRattrapage)],
      debutSemaineISO,
    );
    setRattrapagesMasques(nouvelle);
    AsyncStorage.setItem(cleMasques, JSON.stringify(nouvelle)).catch(() => {
      // Pas grave : la section est masquée pour cette ouverture de l'app, elle
      // reviendra simplement au prochain lancement.
    });
  }

  // UN PROGRAMME EST-IL EN SERVICE ? (27/08/2026, demande de Hafiz : « si un
  // programme est enregistré et utilisé, la semaine type disparaît »)
  // « Enregistré ET utilisé » = il occupe vraiment des jours — soit un cycle
  // complet, soit une séance qui se répète chaque semaine, soit des dates
  // posées au calendrier. Tant que rien de tout ça n'existe, la semaine type
  // reste le moyen le plus simple d'écrire sa semaine ; dès qu'un programme
  // prend le relais, elle ferait doublon (et deux éditeurs de la même séance
  // qui se marchent dessus).
  // BUG CORRIGE (28/08/2026) : on testait `cycles.length > 0`, or « Sortir du
  // programme » ne SUPPRIME pas le cycle -- il lui retire seulement ses jours
  // et ses dates. La condition restait donc vraie pour toujours et la semaine
  // type ne revenait jamais. On demande maintenant qu'un cycle occupe
  // reellement la semaine (`cycleEnService`).
  const programmeEnService =
    cycles.some(cycleEnService)
    || planning.length > 0
    || programmes.some((p) => (p.jours || []).length > 0);

  // Ce programme occupe-t-il vraiment la semaine ? (sinon « Sortir » n'a rien
  // à libérer, on ne montre pas le bouton)
  function cycleEnService(cycle) {
    return cycle.seances.some(
      (seance) => (seance.jours || []).length > 0
        || planning.some((pl) => pl.programme_id === seance.id)
    );
  }

  // Un programme PARTAGÉ, ramené à la forme d'un modèle standard : c'est
  // exactement la même structure, donc il s'affiche et se copie avec le même
  // code, sans conversion (`appliquerModele`).
  function enModele(o) {
    return {
      id: `partage-${o.id}`,
      officielId: o.id,
      nom: o.nom,
      icone: 'etoile',
      description: o.description || 'Programme partagé.',
      seances: o.seances || [],
    };
  }

  // Ce qu'on peut poser dans le calendrier comme CYCLE : mes programmes
  // complets + les modèles standards, ramenés à la même forme.
  const cyclesPlacables = [
    ...cycles.map((c) => ({
      id: `mien-${c.id}`, nom: c.nom, icone: 'programme',
      seances: c.seances.map((s) => ({
        nom: s.nom, jours: s.jours || [], exercices: s.exercices,
      })),
    })),
    ...programmesStandards,
  ];

  // ------------------------------------------------------------------
  // REFONTE DU 26/10/2026 : l'accueil n'empile plus tout.
  // Les sous-écrans ci-dessous contiennent EXACTEMENT les sections qui
  // vivaient avant dans la page d'accueil — rien n'a été retiré, ni aucune
  // règle de calcul touchée : seul l'endroit où on les trouve a changé.
  // ------------------------------------------------------------------

  // L'état du chargement, dit EN HAUT (bug du 16/09/2026) : un écran vide
  // sans explication faisait croire que tout avait été effacé. Il est repris
  // dans les sous-écrans qui montrent des listes, pour la même raison.
  const bandeauEtat = (
    <>
      {/* LA BANNIÈRE « 📡 Hors-ligne… » A DISPARU LE 26/09/2026 : l'app
          n'entre plus sans serveur, donc cet écran ne montre plus jamais un
          profil de démonstration. Si le serveur ne répond pas, c'est dit
          AVANT d'entrer (voir App.js et EcranChargement). */}
      {/* L'état du chargement, dit EN HAUT (bug du 16/09/2026) : un écran vide
          sans explication faisait croire que tout avait été effacé. */}
      {/* Données de la visite précédente (15/11/2026) : discret pendant la
          mise à jour, explicite si elle n'a pas pu arriver. */}
      {fraicheur === 'cache' && chargement ? (
        <TexteIcone nom="recharger" taille={12} ecart={5} style={styles.miseAJourDiscrete}>
          Mise à jour…
        </TexteIcone>
      ) : null}
      {fraicheur === 'cache_echec' ? (
        <View style={styles.bandeauChargement}>
          <TexteIcone nom="horloge" taille={14} hautAligne style={styles.texteBandeau}>
            Affiché : tes données de ta dernière visite. La mise à jour n'a pas
            pu se faire pour l'instant — l'app réessaie toute seule.
          </TexteIcone>
        </View>
      ) : null}
      {donneesIncertaines && (
        <View style={[styles.bandeauChargement, etatChargement === 'echec' && styles.bandeauEchec]}>
          <TexteIcone nom={etatChargement === 'echec' ? 'alerte' : 'horloge'}
            taille={14} hautAligne style={styles.texteBandeau}>
            {etatChargement === 'echec'
              ? "Tes séances et programmes n'ont pas pu être chargés — la première connexion de la journée peut être lente. Ils ne sont PAS perdus : l'app réessaie toute seule."
              : 'Chargement de tes séances et programmes…'}
          </TexteIcone>
          {etatChargement === 'echec' && erreur ? (
            <Text style={styles.detailBandeau}>Détail : {erreur}</Text>
          ) : null}
          {etatChargement === 'echec' && (
            <TouchableOpacity onPress={() => { tentativesChargement.current = 0; chargerTout(); }}>
              <LibelleIcone nom="recharger" taille={13} ecart={5} style={styles.lienReessayer}>Réessayer maintenant</LibelleIcone>
            </TouchableOpacity>
          )}
        </View>
      )}

      {/* LES SÉANCES QUI N'ONT PAS ENCORE ATTEINT LE SERVEUR (08/11/2026).
          L'ancien message (« 14 séances gardées sur ce téléphone — elles
          partiront au retour du réseau ») n'était pas compris, et il mentait :
          le réseau allait bien, c'est le serveur qui refusait une séance. Il
          dit maintenant ce qui se passe vraiment, et propose d'agir. */}
      {nbEnAttente > 0 && (
        <View style={[styles.bandeauChargement,
          Object.keys(refusFile).length > 0 && styles.bandeauEchec]}>
          <TexteIcone nom={Object.keys(refusFile).length > 0 ? 'alerte' : 'horloge'}
            taille={14} hautAligne style={styles.texteBandeau}>
            {envoiFileEnCours
              ? `Enregistrement de ${nbEnAttente} séance${nbEnAttente > 1 ? 's' : ''} terminée${nbEnAttente > 1 ? 's' : ''}…`
              : Object.keys(refusFile).length > 0
                ? `L'app n'a pas pu enregistrer ${Object.keys(refusFile).length} séance${Object.keys(refusFile).length > 1 ? 's' : ''} terminée${Object.keys(refusFile).length > 1 ? 's' : ''}. ${Object.keys(refusFile).length > 1 ? 'Elles restent' : 'Elle reste'} sur ce téléphone, rien n'est perdu.`
                : `${nbEnAttente} séance${nbEnAttente > 1 ? 's' : ''} terminée${nbEnAttente > 1 ? 's' : ''} ${nbEnAttente > 1 ? "n'ont" : "n'a"} pas encore été enregistrée${nbEnAttente > 1 ? 's' : ''} (la connexion était trop lente). ${nbEnAttente > 1 ? 'Elles sont' : 'Elle est'} en sécurité sur ce téléphone et ${nbEnAttente > 1 ? 'partiront' : 'partira'} toute${nbEnAttente > 1 ? 's' : ''} seule${nbEnAttente > 1 ? 's' : ''}.`}
          </TexteIcone>
          {!envoiFileEnCours && Object.keys(refusFile).length > 0 ? (
            <Text style={styles.detailBandeau}>
              Raison : {[...new Set(Object.values(refusFile))].join(' · ')}
            </Text>
          ) : null}
          {!envoiFileEnCours && (
            <View style={styles.ligneBoutonsFile}>
              <TouchableOpacity style={styles.boutonFile} onPress={() => viderLaFileDAttente()}>
                <LibelleIcone nom="recharger" taille={13} ecart={5} style={styles.texteBoutonFile}>
                  {Object.keys(refusFile).length > 0 ? 'Réessayer' : 'Envoyer maintenant'}
                </LibelleIcone>
              </TouchableOpacity>
              {Object.keys(refusFile).length > 0 && !confirmerOubliFile && (
                <TouchableOpacity style={styles.boutonFile} onPress={() => setConfirmerOubliFile(true)}>
                  <Text style={styles.texteBoutonFileDiscret}>Les effacer du téléphone</Text>
                </TouchableOpacity>
              )}
            </View>
          )}
          <ConfirmationSuppression
            actif={confirmerOubliFile && Object.keys(refusFile).length > 0}
            question={`Effacer ${Object.keys(refusFile).length > 1 ? `ces ${Object.keys(refusFile).length} séances` : 'cette séance'} de ce téléphone ? Elles n'ont jamais été enregistrées : elles seront perdues pour de bon.`}
            libelleConfirmer="Oui, effacer"
            onConfirmer={oublierSeancesRefusees}
            onAnnuler={() => setConfirmerOubliFile(false)}
          />
        </View>
      )}

      {/* ⚠️ DE QUEL COMPTE PARLE CET ÉCRAN ? (23/09/2026)
          Troisième fois que « mes séances ont disparu » revient sans qu'on
          puisse trancher entre trois causes très différentes : un chargement
          raté, un autre compte, ou un serveur réellement vide. L'écran affiche
          donc le fait brut dès qu'il n'a rien à montrer — le seul cas où la
          question se pose. Un écran vide ne prouve rien, mais celui-ci dit
          enfin POURQUOI il est vide. */}
      {!donneesIncertaines
        && programmes.length === 0 && cycles.length === 0 && entrainements.length === 0 && (
        <View style={styles.bandeauCompte}>
          <TexteIcone nom="valide" taille={14} hautAligne couleur={colors.vert}
            style={styles.texteBandeau}>
            Aucune séance ni programme enregistré pour l'instant sur le compte
            « {moi.pseudo} » (n°{moi.id}).
          </TexteIcone>
          <Text style={styles.detailBandeau}>
            Si ce n'est pas ton compte habituel, déconnecte-toi depuis le Profil
            et reconnecte-toi avec le bon pseudo.
          </Text>
        </View>
      )}
    </>
  );

  // La séance du jour, au centre de l'accueil : c'est la question qu'on se
  // pose en ouvrant l'onglet. Aucun calcul nouveau — `programmesPlanifiesLe`
  // est celui du calendrier, et « fait » reste « une séance enregistrée à
  // cette date » (la règle du ✅ et du rattrapage).
  const dateDuJour = aujourdhui();
  const planDuJour = programmesPlanifiesLe(dateDuJour);
  const seancesDuJour = [];
  [...planDuJour.recurrents, ...planDuJour.precis].forEach(({ programme }) => {
    if (programme && !seancesDuJour.some((p) => p.id === programme.id)) {
      seancesDuJour.push(programme);
    }
  });
  const seancesFaitesAujourdhui = entrainements.filter((e) => e && e.date === dateDuJour);

  // Le paquet des vues suivantes : le précédent + ce qui vient d'être calculé.
  const ctxAccueil = {
    ...ctx,
    ajouterSeanceAuCycle, appliquerModele, appliquerRenommages,
    bandeauEtat, basculerDetailCycle, basculerJourProgramme,
    brouillonObjectifs, changerMois, chercherParCode, choixProgrammeOuvert,
    choixSeanceAFaire, classerExercice, codeSaisi, correctionsGroupes,
    groupesEnPlus, basculerGroupeEnPlusExo,
    cycleEnService, cycleQuiRecoit, cycles, cyclesDeroules,
    cyclesPlacables, dateDuJour, datesManquees, debutSemaineISO,
    demanderSuppression, demarrerSeance, donneesIncertaines,
    editionObjectifs, enModele, enregistrerObjectifs, erreurCode,
    exerciceAClasser, exerciceCourbe, exercicesSemaine, exoConsulte,
    finSemaineISO, groupeDeploye, groupesSuivis, jourOuvert,
    jourSemaineOuvert, joursNouvelleSeance, manqueesVisibles,
    masquerRattrapages, mesRecords, messageAjoutSeance, messageOfficiel,
    mesureCourbe, modeleAPlacer, modeleEnCours, modelesOuverts, moi,
    moisAffiche, nbNonClasses, noteReutilisation, objectifsSeries,
    ouvrirEditionObjectifs, ouvrirTableau, placeAccueil, placeBiblio,
    placeHistorique, placeProgrammes, placeSuivi, placerAuPlanning,
    placerModeleAuPlanning, prevuAfficheLe, programmeEnEdition,
    programmeEnService, programmeTrouve, programmesOfficiels,
    programmesPlanifiesLe, programmesSeuls, publicationEnCours,
    publierCycle, rechercheCode, recordsOuverts, renommageEnCours,
    exercicesProgresOuverts, setExercicesProgresOuverts,
    renommages, retirerDuPlanning, retirerOfficiel, sauvegarderProgramme,
    sauvegarderSeanceJour, seanceDeroulee, seancesDeLaSemaine,
    seancesDuJour, seancesFaitesAujourdhui, semainesModele, seriesFaites,
    setBrouillonObjectifs, setChoixProgrammeOuvert, setChoixSeanceAFaire,
    setCodeSaisi, setCycleQuiRecoit, setEditionObjectifs,
    setExerciceAClasser, setExerciceCourbe, setExoConsulte,
    setGroupeDeploye, setJourOuvert, setJourSemaineOuvert,
    setJoursNouvelleSeance, setMessageAjoutSeance, setMesureCourbe,
    setModeleAPlacer, setModelesOuverts, setPrevuAfficheLe,
    setProgrammeEnEdition, setProgrammeTrouve, setRecordsOuverts,
    setRenommages, setSeanceDeroulee, setSemainesModele,
    setSuppressionAConfirmer, setTousExercicesCourbe, setVolumeOuvert,
    sortirDuProgramme, suppressionAConfirmer, supprimerCycle,
    cycleEnRenommage, setCycleEnRenommage, renommerCycleProgramme,
    supprimerProgramme, totalSeriesSemaine, tousExercicesCourbe,
    viderJourSemaine, volumeOuvert,
  };

  if (vue === 'programmes') return avecBandeau(vueProgrammes(ctxAccueil));

  if (vue === 'bibliotheque') return avecBandeau(vueBibliotheque(ctxAccueil));

  if (vue === 'suivi') return avecBandeau(vueSuivi(ctxAccueil));

  if (vue === 'historique') return avecBandeau(vueProgres(ctxAccueil));

  if (vue === 'progresExercice' && exerciceProgres) {
    return avecBandeau(vueProgresExercice(ctxAccueil));
  }

  // ================= SOUS-ÉCRAN : NUTRITION =================
  if (vue === 'nutrition') {
    return avecBandeau(
      <ScrollView
        key="nutrition"
        {...placeNutrition}
        ref={refNutrition}
        style={styles.conteneur}
        contentContainerStyle={{ padding: espacement.m }}
      >
        <EnteteSousEcran
          titre="Nutrition"
          sousTitre="Ce que tu manges, jour par jour."
          onRetour={() => setVue('accueil')}
        />
        {/* ---- Nutrition : journal alimentaire + analyse des repas en photo
            (18/09/2026, voir src/components/CarteNutrition.js). ---- */}
        <CarteNutrition moi={moi} actif={actif}
          onRemonter={() => defilementNutrition.current?.scrollTo({ y: 0, animated: true })} />
      </ScrollView>
    );
  }

  // ================= ACCUEIL (voir entrainement/vueAccueil.js) =================
  return avecBandeau(vueAccueil(ctxAccueil));
}


