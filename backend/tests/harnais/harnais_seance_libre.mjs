// Le chrono de séance et « une séance libre devient un programme »
// (08/11/2026) — exécute le VRAI code de l'app (src/logic/seanceLibre.js) et
// rend le résultat en JSON pour test_seance_libre.py.
import {
  secondesEcoulees, chronoLisible, objectifDepuisSeries, exercicesPourProgramme,
  dureeReelleMinutes, lireRirSaisi, libelleSerie, notesPourEnvoi, LONGUEUR_MAX_NOTE,
} from '../../../src/logic/seanceLibre.js';

const MIN = 60_000;
const T0 = 1_800_000_000_000; // un instant de départ quelconque
const serieA = (minutes) => ({ exercice: 'Squat', reps: 8, poids: 100, instant: T0 + minutes * MIN });

const s = (exercice, reps, poids = 50) => ({ exercice, reps, poids });

const cas = [
  // ---- Le chrono ----
  ['écoulé : 2 min 5 s', () => secondesEcoulees(1_000_000, 1_125_000), 125],
  ['écoulé : jamais négatif (horloge reculée)', () => secondesEcoulees(2_000_000, 1_000_000), 0],
  ['écoulé : début absent → 0', () => secondesEcoulees(null, 1_000_000), 0],
  ['écoulé : début illisible → 0', () => secondesEcoulees('abc', 1_000_000), 0],
  ['affichage : 0:00', () => chronoLisible(0), '0:00'],
  ['affichage : 4:07', () => chronoLisible(247), '4:07'],
  ['affichage : 59:59', () => chronoLisible(3599), '59:59'],
  ['affichage : passe aux heures', () => chronoLisible(3725), '1:02:05'],
  ['affichage : valeur abîmée → 0:00', () => chronoLisible(NaN), '0:00'],

  // ---- La durée réelle (10/11/2026) ----
  ["durée : terminée juste après la dernière série → jusqu'à Terminer",
    () => dureeReelleMinutes(T0, [serieA(5), serieA(40)], T0 + 43 * MIN), 43],
  ['durée : oubliée ouverte la nuit → dernière série + 10 min',
    () => dureeReelleMinutes(T0, [serieA(5), serieA(50)], T0 + 14 * 60 * MIN), 60],
  ['durée : séries dans le désordre → la plus tardive compte',
    () => dureeReelleMinutes(T0, [serieA(50), serieA(5), serieA(20)], T0 + 51 * MIN), 51],
  ['durée : reprise le lendemain (> 5 h) → pas de mesure',
    () => dureeReelleMinutes(T0, [serieA(5), serieA(20 * 60)], T0 + 20 * 60 * MIN), null],
  ["durée : séries sans instant (d'avant le chrono) → pas de mesure",
    () => dureeReelleMinutes(T0, [{ reps: 8, poids: 100 }], T0 + 40 * MIN), null],
  ["durée : pas d'instant de départ → pas de mesure",
    () => dureeReelleMinutes(null, [serieA(5)], T0 + 40 * MIN), null],
  ['durée : séance très courte → au moins 1 min',
    () => dureeReelleMinutes(T0, [serieA(0)], T0 + 10_000), 1],
  ['durée : instant antérieur au départ ignoré',
    () => dureeReelleMinutes(T0, [{ instant: T0 - 5 * MIN }, serieA(30)], T0 + 31 * MIN), 31],
  ['durée : données abîmées → pas de mesure, pas de plantage',
    () => dureeReelleMinutes(T0, [null, 'texte', { instant: 'abc' }], T0 + 10 * MIN), null],
  ['durée : pas une liste → pas de mesure',
    () => dureeReelleMinutes(T0, "n'importe quoi", T0 + 10 * MIN), null],

  // ---- Le RIR ressenti d'une série (11/11/2026) ----
  ["RIR : vide = pas noté", () => [lireRirSaisi(''), lireRirSaisi('  '), lireRirSaisi(null),
    lireRirSaisi(undefined)], [null, null, null, null]],
  ["RIR : 0 est une vraie valeur (l'échec)", () => lireRirSaisi('0'), 0],
  ["RIR : un nombre déjà numérique passe", () => lireRirSaisi(2), 2],
  ["RIR : 10 accepté, 11 refusé", () => [lireRirSaisi('10'), lireRirSaisi('11')], [10, undefined]],
  ["RIR : texte, négatif, décimal refusés", () => [lireRirSaisi('abc'), lireRirSaisi('-1'),
    lireRirSaisi('2.5'), lireRirSaisi('2,5')], [undefined, undefined, undefined, undefined]],
  ["RIR : espaces autour tolérés", () => lireRirSaisi(' 3 '), 3],
  ["libellé : sans RIR", () => libelleSerie({ poids: 100, reps: 8 }), '100 kg × 8 reps'],
  ["libellé : RIR null = pas affiché", () => libelleSerie({ poids: 100, reps: 8, rir: null }),
    '100 kg × 8 reps'],
  ["libellé : avec RIR", () => libelleSerie({ poids: 100, reps: 8, rir: 2 }), '100 kg × 8 reps · RIR 2'],
  ["libellé : RIR 0 affiché", () => libelleSerie({ poids: 60, reps: 12, rir: 0 }), '60 kg × 12 reps · RIR 0'],
  ["libellé : données abîmées", () => [libelleSerie(null), libelleSerie('texte')], ['', '']],

  // ---- L'objectif déduit ----
  ['objectif : séries faites + reps de la dernière',
    () => objectifDepuisSeries([s('Squat', 10), s('Squat', 8), s('Squat', 7)]),
    { series_cibles: 3, reps_cibles: 7 }],
  ['objectif : jamais fait → 3 × 10', () => objectifDepuisSeries([]), { series_cibles: 3, reps_cibles: 10 }],
  ['objectif : reps illisibles → 10', () => objectifDepuisSeries([s('Squat', '')]),
    { series_cibles: 1, reps_cibles: 10 }],
  ['objectif : pas une liste → 3 × 10', () => objectifDepuisSeries('n\'importe quoi'),
    { series_cibles: 3, reps_cibles: 10 }],

  // ---- Les exercices du programme ----
  ['programme : ordre de la séance, objectifs déduits',
    () => exercicesPourProgramme(['Tractions', 'Rowing'],
      [s('Rowing', 12), s('Tractions', 8), s('Tractions', 6), s('Rowing', 10)]),
    [{ exercice: 'Tractions', series_cibles: 2, reps_cibles: 6 },
      { exercice: 'Rowing', series_cibles: 2, reps_cibles: 10 }]],
  ['programme : exercice ajouté mais pas fait → gardé en 3 × 10',
    () => exercicesPourProgramme(['Dips'], []),
    [{ exercice: 'Dips', series_cibles: 3, reps_cibles: 10 }]],
  ['programme : sans liste de noms, ordre d\'apparition des séries',
    () => exercicesPourProgramme(null, [s('Curl', 12), s('Squat', 5)]).map((e) => e.exercice),
    ['Curl', 'Squat']],
  ['programme : même exercice écrit deux fois = une ligne',
    () => exercicesPourProgramme(['Squat', ' squat '], [s('Squat', 5), s('squat', 4)]),
    [{ exercice: 'Squat', series_cibles: 2, reps_cibles: 4 }]],
  ['programme : noms vides et séries nulles écartés',
    () => exercicesPourProgramme(['', '  ', 'Squat'], [null, { reps: 5 }, s('Squat', 5)]),
    [{ exercice: 'Squat', series_cibles: 1, reps_cibles: 5 }]],
  ['programme : rien du tout → liste vide', () => exercicesPourProgramme(undefined, undefined), []],

  // ---- Les notes à envoyer avec la séance (03/12/2026) ----
  ['notes : seulement les exercices encore dans la séance, sans les vides',
    () => notesPourEnvoi({ Squat: '  cran 4 ', Dips: '   ', Curl: 'retiré' }, ['Squat', 'Dips']),
    { Squat: 'cran 4' }],
  ['notes : coupée à la longueur acceptée',
    () => notesPourEnvoi({ Squat: 'x'.repeat(LONGUEUR_MAX_NOTE + 40) }, ['Squat']).Squat.length,
    LONGUEUR_MAX_NOTE],
  ['notes : données abîmées → objet vide, pas de plantage',
    () => [notesPourEnvoi(null, ['Squat']), notesPourEnvoi({ Squat: 5 }, ['Squat']),
      notesPourEnvoi({ Squat: 'a' }, 'pas une liste')],
    [{}, {}, {}]],
];

const resultats = cas.map(([nom, calcul, attendu]) => {
  try {
    return { nom, obtenu: calcul(), attendu };
  } catch (e) {
    return { nom, erreur: e.message, attendu };
  }
});

process.stdout.write(JSON.stringify(resultats));
