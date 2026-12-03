// Logique de classement basée sur les barèmes Fitness Royale.
// IMPORTANT : seules les performances VÉRIFIÉES (communauté ou salle)
// comptent pour le score, la ligue et le classement.
import { baremes, nomsLigues } from '../data/clubSP';
import { estVerifiee } from '../data/statuts';

// Palier atteint sur UN exercice : 0 = aucun, 1 = Bronze, 2 = Silver, etc.
export function palierExercice(sexe, exercice, valeur) {
  const bareme = baremes[sexe][exercice];
  if (!bareme) return 0;
  let palier = 0;
  bareme.paliers.forEach((seuil, i) => {
    if (valeur >= seuil) palier = i + 1;
  });
  return palier;
}

// PLAFOND D'UNE PERF (14/11/2026) : au-delà de 3 fois le palier le plus haut
// du barème, la valeur est refusée (le serveur refuse aussi, avec la MÊME règle :
// `valeur_max_exercice` dans backend/app/logique.py, comparée par
// test_parite_front_back.py). Renvoie null pour un exercice inconnu.
export const FACTEUR_PLAFOND = 3;

export function valeurMaxExercice(sexe, exercice) {
  const bareme = (baremes[sexe] || {})[exercice];
  if (!bareme) return null;
  return bareme.paliers[bareme.paliers.length - 1] * FACTEUR_PLAFOND;
}

// Performances vérifiées uniquement, sous forme de liste [exercice, perf].
function perfsVerifiees(joueur) {
  // `|| {}` : un joueur SANS champ `performances` faisait planter tout l'écran
  // (« Cannot convert undefined or null to object »), trouvé par l'audit du
  // 06/09/2026. Cette fonction est au pied de TOUT — ligue, arène, classement,
  // titres — donc une seule donnée incomplète noircissait l'app entière via
  // l'Error Boundary. Un joueur sans perfs vaut désormais « aucune perf ».
  return Object.entries(joueur?.performances || {}).filter(([, perf]) => estVerifiee(perf));
}

// Score SP global = somme des paliers atteints (perfs vérifiées uniquement).
export function scoreSP(joueur) {
  return perfsVerifiees(joueur).reduce(
    (total, [exercice, perf]) => total + palierExercice(joueur.sexe, exercice, perf.valeur),
    0
  );
}

// Palier MOYEN (2 décimales) = le vrai score de classement.
// IMPORTANT : la moyenne se calcule sur TOUS les exercices du barème, PAS
// seulement ceux que le joueur a vérifiés — un exercice sans perf vérifiée
// compte pour 0. Ça récompense naturellement la POLYVALENCE : à niveau égal,
// celui qui a des perfs vérifiées sur plus d'exercices a une moyenne (et donc
// un rang) plus haute que celui qui excelle sur un seul exercice.
// Ex. : Gold (3) UNIQUEMENT au développé couché, sur 15 exercices → 3/15 = 0.2.
export function moyennePaliers(joueur) {
  const nbExercices = Object.keys(baremes[joueur.sexe] || {}).length;
  if (nbExercices === 0) return 0;
  return Math.round((scoreSP(joueur) / nbExercices) * 100) / 100;
}

// Ligue du joueur = palier moyen (arrondi) sur ses perfs vérifiées.
export function ligueJoueur(joueur) {
  const moyenne = moyennePaliers(joueur);
  if (moyenne === 0) return 'Aucune';
  const index = Math.round(moyenne);
  if (index === 0) return 'Aucune';
  return nomsLigues[Math.min(index, nomsLigues.length) - 1];
}

// Score RELATIF = force rapportée au poids du corps (perfs vérifiées, en kg).
export function scoreRelatif(joueur) {
  let total = 0;
  perfsVerifiees(joueur).forEach(([exercice, perf]) => {
    const bareme = baremes[joueur.sexe][exercice];
    if (bareme && bareme.unite === 'kg') {
      total += perf.valeur / joueur.poids;
    }
  });
  return Math.round(total * 100) / 100;
}

// Liste des joueurs triée + enrichie. mode : 'global' ou 'relatif'.
export function classer(joueurs, mode) {
  const enrichis = joueurs.map((j) => ({
    ...j,
    moyenne: moyennePaliers(j),
    scoreRelatif: scoreRelatif(j),
    ligue: ligueJoueur(j),
  }));
  // Classement par palier moyen. Égalité → départage aux POINTS de compétition
  // (duels + défis) : les perfs restent reines, les points récompensent l'activité.
  enrichis.sort(
    (a, b) => b.moyenne - a.moyenne || (b.points || 0) - (a.points || 0)
  );
  return enrichis;
}

// ----- Catégories de poids (classement relatif) -----
// Du PLUS LOURD au plus léger (demande de Hafiz du 01/09/2026) : les
// catégories lourdes ouvrent le classement, comme en sport de force.
export const ordreCategories = ['+90 kg', '-90 kg', '-80 kg', '-70 kg', '-60 kg'];

// La LIMITE EST INCLUSE, comme en compétition (13/11/2026, demande de
// Hafiz) : « -80 kg » veut dire « jusqu'à 80 kg inclus ». Avant, 80,0 kg
// exactement tombait en « -90 kg ». Portage identique : categorie_poids()
// dans backend/app/logique.py (parité vérifiée par test_parite_front_back.py).
export function categoriePoids(poids) {
  if (poids <= 60) return '-60 kg';
  if (poids <= 70) return '-70 kg';
  if (poids <= 80) return '-80 kg';
  if (poids <= 90) return '-90 kg';
  return '+90 kg';
}

// Lit un poids de corps TAPÉ à la main (Paramètres, 13/11/2026). Accepte la
// virgule française (« 78,5 »), arrondit au dixième comme le serveur, et
// renvoie null pour tout ce qui n'est pas un poids plausible. Mêmes bornes que
// le serveur (strictement entre 30 et 300 kg) : l'écran refuse AVANT d'envoyer,
// avec un message clair, au lieu d'attendre un refus du serveur.
export function lirePoidsSaisi(texte) {
  if (typeof texte !== 'string' && typeof texte !== 'number') return null;
  const propre = String(texte).trim().replace(',', '.');
  if (!/^\d+(\.\d+)?$/.test(propre)) return null;
  const poids = Math.round(Number(propre) * 10) / 10;
  return poids > 30 && poids < 300 ? poids : null;
}

// Regroupe les joueurs par catégorie de poids, chacune classée par palier moyen.
// Renvoie une liste [{ categorie, joueurs: [...] }] dans l'ordre des catégories.
export function classerParCategories(joueurs) {
  const classes = classer(joueurs, 'global'); // déjà triés par palier moyen
  return ordreCategories
    .map((categorie) => ({
      categorie,
      joueurs: classes.filter((j) => categoriePoids(j.poids) === categorie),
    }))
    .filter((groupe) => groupe.joueurs.length > 0);
}

// ----- La salle : un nom saisi à la main, donc à comparer avec précaution ---

// La forme COMPARABLE d'un nom de salle : espaces normalisés, minuscules.
//
// POURQUOI (correctif du 04/09/2026) : la salle sert d'IDENTIFIANT de clan —
// elle regroupe le classement par salle et donne accès au chat. Comparée telle
// quelle, « Iron Temple », « iron temple » et « Iron Temple » (espace final)
// étaient TROIS clans distincts : deux membres de la même salle ne se voyaient
// jamais, ni au classement ni dans le chat.
// On ne touche PAS aux accents, volontairement : ils distinguent des noms
// réellement différents bien plus souvent qu'ils ne créent de doublons.
// Portage identique de `cle_salle()` dans backend/app/logique.py.
export function cleSalle(salle) {
  return String(salle || '').split(/\s+/).filter(Boolean).join(' ').toLowerCase();
}

// L'orthographe GARDÉE POUR L'AFFICHAGE : espaces normalisés, casse laissée
// telle que l'utilisateur l'a écrite.
export function nomSalleAffiche(salle) {
  return String(salle || '').split(/\s+/).filter(Boolean).join(' ');
}

// ----- Classement par salle (clans) -----
// Chaque salle est notée au palier moyen de ses membres.
// Égalité → départage au total de points de compétition de la salle.
export function classerSalles(joueurs) {
  // On REGROUPE sur la clé normalisée mais on AFFICHE l'orthographe du premier
  // membre rencontré — sinon le classement montrerait « iron temple ».
  const parSalle = {};
  const nomsAffiches = {};
  joueurs.forEach((j) => {
    const cle = cleSalle(j.salle);
    if (!cle) return;
    if (!parSalle[cle]) {
      parSalle[cle] = [];
      nomsAffiches[cle] = nomSalleAffiche(j.salle);
    }
    parSalle[cle].push(j);
  });
  const salles = Object.entries(parSalle).map(([cle, membres]) => {
    const salle = nomsAffiches[cle];
    const somme = membres.reduce((total, m) => total + moyennePaliers(m), 0);
    return {
      salle,
      nbMembres: membres.length,
      moyenne: Math.round((somme / membres.length) * 100) / 100,
      points: membres.reduce((total, m) => total + (m.points || 0), 0),
    };
  });
  salles.sort((a, b) => b.moyenne - a.moyenne || b.points - a.points);
  return salles;
}

// ----- Classement par exercice -----
// La liste des exercices est la même pour les deux sexes (mêmes noms, seuils
// différents) — on prend la liste "homme" comme référence.
export const listeExercicesClassement = Object.keys(baremes.homme);

// Pour UN exercice donné : classe les joueurs ayant une perf sur cet
// exercice, par PALIER atteint (comparable entre sexes, comme partout
// ailleurs dans l'app) — départage aux points, JAMAIS à la valeur brute :
// comparer des kg entre hommes et femmes serait injuste (échelles de
// barème différentes), le palier normalise déjà ça.
//
// ⚠️ TOUTES LES PERFS COMPTENT ICI, DÉCLARÉES COMPRISES (03/12/2026, demande
// de Hafiz : « pour les titres on n'aura plus à vérifier les perfs, la perf
// est validée de base, sa vérification donne droit à un badge »). C'est la
// SEULE exception à « seul le vérifié compte » : l'arène, la ligue et le
// classement global restent sur les perfs vérifiées (`scoreSP` plus haut).
// `verifieExo` porte le badge. Les titres se lisent dans ce classement : ils
// suivent donc la même règle, sans seconde définition.
export function classerParExercice(joueurs, exercice) {
  // `j?.performances?.[...]` : un joueur sans champ `performances` faisait
  // planter ce classement — et avec lui TOUS les titres, qui en découlent
  // (audit du 06/09/2026).
  return (joueurs || [])
    .filter((j) => {
      const perf = j?.performances?.[exercice];
      return perf && Number.isFinite(Number(perf.valeur));
    })
    .map((j) => ({
      ...j,
      palierExo: palierExercice(j.sexe, exercice, j.performances[exercice].valeur),
      valeurExo: j.performances[exercice].valeur,
      verifieExo: estVerifiee(j.performances[exercice]),
    }))
    .sort((a, b) => b.palierExo - a.palierExo || (b.points || 0) - (a.points || 0));
}

// L'ORDRE DE LA LISTE « ENREGISTRÉES » (15/11/2026). Retour de Hafiz : « quand
// j'enregistre une perf, elle disparaît avant que je puisse choisir vidéo ou
// code ». Elle ne disparaissait pas : le serveur en ligne renvoyait la perf
// MODIFIÉE en dernier, et elle glissait tout en bas d'une liste de 15. L'écran
// ne dépend donc plus de l'ordre reçu :
// - la perf qu'on VIENT d'enregistrer en tête (c'est d'elle qu'on veut
//   choisir la preuve) ;
// - puis l'ordre du BARÈME, le même que partout ailleurs dans l'app ;
// - enfin un exercice inconnu du barème (ancien nom…), par ordre alphabétique.
export function ordrePerfs(perfs, ordreBareme, derniere = null) {
  const noms = Object.keys(perfs && typeof perfs === 'object' ? perfs : {});
  const bareme = Array.isArray(ordreBareme) ? ordreBareme : [];
  const rang = (nom) => {
    const i = bareme.indexOf(nom);
    return i === -1 ? bareme.length : i;
  };
  const tries = [...noms].sort((a, b) => (rang(a) - rang(b)) || a.localeCompare(b));
  if (derniere && tries.includes(derniere)) {
    return [derniere, ...tries.filter((n) => n !== derniere)];
  }
  return tries;
}
