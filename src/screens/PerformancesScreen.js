// Écran Performances : ajouter ses perfs et suivre leur vérification.
// 3 statuts : 📝 Déclaré → 👥 Vérifié communauté (vidéo) → 🏋️ Vérifié salle.
// Si l'utilisateur est affilié à une salle partenaire, ses perfs sont
// validées automatiquement dès l'ajout.
//
// VALIDATION COMMUNAUTÉ (compte connecté) : on joint une VRAIE vidéo (choisie
// dans la pellicule du téléphone) à une perf non vérifiée. Elle attend alors
// qu'un AUTRE joueur la valide ou la refuse (voir plus bas "Vidéos à
// valider") — le premier vote décide, voir CLAUDE.md pour la règle exacte.
//
// DEUX AUTRES FAÇONS DE VALIDER SANS VIDÉO (voir "Validation sans vidéo"
// dans CLAUDE.md) : un CODE partagé avec un partenaire de salle présent
// (comme les duels en ligne — il le saisit sur son téléphone pour confirmer
// en direct, statut "salle"), ou un VOTE DE CONFIANCE de n'importe quel
// autre joueur, sans preuve jointe (statut "communauté").
import React, { useEffect, useState } from 'react';
import {
  View, Text, ScrollView, TextInput, TouchableOpacity, StyleSheet, ActivityIndicator,
} from 'react-native';
import * as ImagePicker from 'expo-image-picker';
import { Video } from 'expo-av';
import { colors, espacement } from '../theme';
import { da, monospace } from '../designSystem';
import { baremes, nomsLigues, couleursLigues } from '../data/clubSP';
import { STATUTS, estVerifiee } from '../data/statuts';
import { ordrePerfs, palierExercice, valeurMaxExercice } from '../logic/classement';
import { Icone, TexteIcone, LibelleIcone } from '../components/Icones';
import * as api from '../api';

const DELAI_RAFRAICHISSEMENT_MS = 10000;

// LES TROIS STATUTS DU FORMULAIRE (maquette « NOUVELLE PERF », 09/09/2026).
// Les libellés et les couleurs viennent de la maquette ; les explications, du
// fonctionnement RÉEL de l'app (chez le designer, on choisissait son statut
// à la saisie — impossible ici, voir le commentaire dans le rendu).
const STATUTS_SAISIE = [
  {
    cle: 'non_verifie',
    libelle: 'DÉCLARÉ',
    couleur: '#8a8792',
    explication: 'Auto-reporté : compte pour les titres et le classement par exercice, '
      + 'sans badge. Ne fait pas monter d\'arène.',
  },
  {
    cle: 'communaute',
    libelle: 'VÉRIFIÉ COMMUNAUTÉ',
    couleur: colors.accent,
    explication:
      'Juste après l\'enregistrement, tu choisis ta vidéo. Un AUTRE joueur la '
      + 'valide — tu ne peux pas valider ta propre perf. Une fois validée : badge VÉRIFIÉ, '
      + 'et elle fait monter d\'arène.',
  },
  {
    cle: 'salle',
    libelle: 'VÉRIFIÉ SALLE',
    couleur: da.or,
    explication:
      'Juste après l\'enregistrement, un code s\'affiche : ton partenaire présent le '
      + 'saisit sur SON téléphone — tu ne peux pas valider ta propre perf. Une fois saisi : '
      + 'badge VÉRIFIÉ, et elle fait monter d\'arène.',
  },
];

// Le libellé du champ PORTE l'unité du barème — « CHARGE (KG) POUR 10 REPS »
// dit tout, là où l'écran affichait avant un libellé vague et une phrase
// d'explication séparée juste au-dessus.
function libelleValeur(bareme) {
  if (!bareme) return 'VALEUR';
  if (bareme.unite === 'kg') return `CHARGE (KG) POUR ${bareme.reps} REPS`;
  return 'NOMBRE DE RÉPÉTITIONS';
}

// L'exemple proposé est le 2e palier du barème (comme dans la maquette) :
// un ordre de grandeur atteignable, pas un chiffre en l'air.
function placeholderValeur(bareme) {
  if (!bareme) return 'Choisis un exercice';
  return `ex. ${bareme.paliers[1]}`;
}

// Évite les « Encore 2.5000000000000004 kg » des flottants.
function arrondi(nombre) {
  return Math.round(nombre * 100) / 100;
}

// « 10 × 100 kg » ou « 15 reps » — sert au message de confirmation.
function uniteLisible(bareme, valeur) {
  if (!bareme) return String(valeur);
  return bareme.unite === 'kg' ? `${bareme.reps} × ${valeur} kg` : `${valeur} reps`;
}

// `actif` : vrai quand cet onglet est celui qu'on regarde (voir App.js).
export default function PerformancesScreen({
  moi, mesPerfs, ajouterPerf, actif = true,
}) {
  const [exerciceChoisi, setExerciceChoisi] = useState(null);
  const [valeur, setValeur] = useState('');
  const [listeOuverte, setListeOuverte] = useState(false);

  // Upload vidéo.
  const [videosEnvoyees, setVideosEnvoyees] = useState({}); // { exercice: true } — envoyées cette session
  const [envoiEnCours, setEnvoiEnCours] = useState(null); // nom de l'exercice en cours d'envoi
  const [erreurVideo, setErreurVideo] = useState(null);

  // Vidéos des AUTRES joueurs en attente d'un vote.
  const [videosAValider, setVideosAValider] = useState([]);
  const [chargementVideos, setChargementVideos] = useState(false);

  // Validation par CODE partenaire (sans vidéo).
  const [codeGenere, setCodeGenere] = useState(null); // { exercice, code } | null
  const [genererCodeEnCours, setGenererCodeEnCours] = useState(null); // exercice en cours
  // MODE TEST (admin) : exercice en cours d'auto-validation.
  const [validationAdminEnCours, setValidationAdminEnCours] = useState(null);
  const [codeSaisi, setCodeSaisi] = useState('');
  const [validationEnCours, setValidationEnCours] = useState(false);
  const [messageValidation, setMessageValidation] = useState(null);

  const [enregistreesOuvertes, setEnregistreesOuvertes] = useState(false);
  // Le message sous le bouton d'enregistrement (maquette « NOUVELLE PERF »,
  // 09/09/2026). Avant, une saisie invalide ne faisait RIEN du tout : le
  // bouton semblait mort sans qu'on sache pourquoi.
  const [messageSaisie, setMessageSaisie] = useState(null);
  // LE PARCOURS DE VÉRIFICATION CHOISI à la saisie (14/09/2026, Hafiz : « on
  // doit pouvoir choisir, mais bien sûr on ne peut pas valider sa propre
  // perf »). Ce n'est PAS le statut enregistré : la perf part toujours en
  // « déclaré », et le choix DÉCLENCHE la suite — l'envoi de la vidéo ou la
  // génération du code partenaire. C'est quelqu'un d'autre qui valide.
  const [parcoursChoisi, setParcoursChoisi] = useState('non_verifie');
  // La perf qu'on vient d'enregistrer : le retour du formulaire (code,
  // envoi de vidéo, erreur) ne concerne qu'elle.
  const [derniereSaisie, setDerniereSaisie] = useState(null);

  const listeExercices = Object.keys(baremes[moi.sexe]);
  // Résumé affiché sans déplier : « 4 vérifiées sur 11 saisies ».
  const nbPerfs = Object.keys(mesPerfs).length;
  const nbVerifiees = Object.values(mesPerfs).filter(estVerifiee).length;
  const bareme = exerciceChoisi ? baremes[moi.sexe][exerciceChoisi] : null;

  // LE STATUT QUI S'APPLIQUERA VRAIMENT à l'enregistrement. C'est la même
  // règle que `soumettrePerf` — une seule source, pour que la puce allumée ne
  // puisse pas mentir sur ce qui va être enregistré.
  const statutALEnregistrement = moi.affilieSalle ? 'salle' : 'non_verifie';
  // Un affilié à une salle partenaire est validé d'office : son choix ne peut
  // être que « salle ». Pour tous les autres, c'est la puce touchée.
  const parcoursEffectif = moi.affilieSalle ? 'salle' : parcoursChoisi;

  // APERÇU DU PALIER pendant la frappe (maquette « NOUVELLE PERF ») : ce que
  // vaut la valeur saisie, et ce qu'il manque pour la marche suivante.
  // Calculé depuis le barème déjà utilisé partout, donc jamais en désaccord
  // avec ce qu'affichera la liste une fois la perf enregistrée.
  const apercu = (() => {
    if (!bareme) return null;
    const nombre = parseFloat(String(valeur).replace(',', '.'));
    if (isNaN(nombre) || nombre <= 0) return null;
    // Plafond (14/11/2026) : on prévient PENDANT la frappe, avant d'appuyer.
    const plafond = valeurMaxExercice(moi.sexe, exerciceChoisi);
    if (plafond !== null && nombre > plafond) {
      return {
        nom: 'VALEUR TROP HAUTE',
        couleur: colors.rouge,
        indice: `${arrondi(plafond)} ${bareme.unite === 'kg' ? 'kg' : 'reps'} au maximum — un zéro de trop ?`,
      };
    }
    const palier = palierExercice(moi.sexe, exerciceChoisi, nombre);
    const seuils = bareme.paliers;
    if (palier === 0) {
      const manque = seuils[0] - nombre;
      return {
        nom: 'SOUS BRONZE',
        couleur: colors.texteGris,
        indice: `Encore ${arrondi(manque)} ${bareme.unite === 'kg' ? 'kg' : 'reps'} pour Bronze`,
      };
    }
    const nom = nomsLigues[palier - 1];
    const auSommet = palier >= seuils.length;
    return {
      nom: `PALIER ${nom.toUpperCase()}`,
      couleur: couleursLigues[nom],
      indice: auSommet
        ? 'Palier maximum atteint sur cet exercice.'
        : `Prochain palier ${nomsLigues[palier]} : ${uniteLisible(bareme, seuils[palier])}`,
    };
  })();

  useEffect(() => {
    // En pause hors écran (voir App.js) ; on recharge en revenant sur l'onglet.
    if (!actif) return undefined;
    chargerVideosAValider();
    // Pas de WebSocket (voir CLAUDE.md) : on re-consulte le serveur
    // régulièrement pour voir apparaître les nouvelles vidéos/perfs des autres
    // (silencieux = pas de spinner, pour ne pas faire clignoter la liste).
    const id = setInterval(() => chargerVideosAValider(true), DELAI_RAFRAICHISSEMENT_MS);
    return () => clearInterval(id);
  }, [actif]);

  async function chargerVideosAValider(silencieux) {
    if (!silencieux) setChargementVideos(true);
    try {
      const liste = await api.videosEnAttente();
      setVideosAValider(liste);
    } catch {
      // Pas grave : la liste reste vide, on pourra réessayer plus tard.
    } finally {
      setChargementVideos(false);
    }
  }

  async function soumettrePerf() {
    const nombre = parseFloat(valeur.replace(',', '.'));
    // ON DIT POURQUOI ÇA NE PART PAS (maquette du 09/09/2026) : cette fonction
    // se contentait d'un `return` muet, donc appuyer sur le bouton sans avoir
    // choisi d'exercice ne produisait rien — ni perf, ni explication.
    if (!exerciceChoisi) {
      setMessageSaisie('Choisis d\'abord un exercice.');
      return;
    }
    if (isNaN(nombre) || nombre <= 0) {
      setMessageSaisie('Entre une valeur valide d\'abord.');
      return;
    }
    // Même plafond que le serveur (`valeur_max_exercice`) : on refuse ici pour
    // garder la saisie à l'écran au lieu de l'effacer puis d'afficher un refus.
    const plafond = valeurMaxExercice(moi.sexe, exerciceChoisi);
    if (plafond !== null && nombre > plafond) {
      setMessageSaisie(`Valeur trop haute : ${arrondi(plafond)} ${bareme.unite === 'kg' ? 'kg' : 'reps'} au maximum sur cet exercice.`);
      return;
    }
    const exo = exerciceChoisi;
    const resume = `${exo} · ${uniteLisible(bareme, nombre)}`;
    const parcours = parcoursEffectif;
    setExerciceChoisi(null);
    setValeur('');
    setListeOuverte(false);
    setParcoursChoisi('non_verifie');
    setDerniereSaisie(exo);
    setCodeGenere(null);
    setErreurVideo(null);

    // La perf part TOUJOURS en « déclaré » (ou « salle » pour un affilié, règle
    // inchangée) : le parcours choisi ne s'enregistre pas, il déclenche la
    // suite. On ATTEND le serveur avant d'aller plus loin — générer un code ou
    // joindre une vidéo à une perf qu'il ne connaît pas encore échouerait.
    // SI LE SERVEUR REFUSE, ON LE DIT (26/09/2026, avec la suppression du mode
    // hors-ligne) : avant, l'échec faisait basculer l'app en hors-ligne et la
    // perf restait affichée comme si elle était enregistrée. Inutile d'aller
    // plus loin (vidéo, code partenaire) : ils portent sur une perf que le
    // serveur ne connaît pas.
    const echec = await ajouterPerf(exo, nombre, statutALEnregistrement);
    if (echec) {
      setMessageSaisie(`Perf NON enregistrée (${resume}) : ${echec}`);
      return;
    }

    if (moi.affilieSalle || parcours === 'non_verifie') {
      // La liste s'ouvre, la perf en tête (15/11/2026) : c'est là qu'on choisit
      // ensuite sa preuve (vidéo ou code).
      setEnregistreesOuvertes(true);
      setMessageSaisie(`Perf enregistrée : ${resume}. Tu peux la faire vérifier juste en dessous (vidéo ou code).`);
      return;
    }

    if (parcours === 'communaute') {
      setMessageSaisie(`Perf enregistrée : ${resume}. Choisis ta vidéo…`);
      const envoyee = await choisirEtEnvoyerVideo(exo);
      setMessageSaisie(
        envoyee
          ? `Vidéo envoyée pour ${resume}. Elle attend le vote d'un autre joueur.`
          : `Perf enregistrée : ${resume}. Vidéo non envoyée — tu peux la joindre depuis « Enregistrées ».`
      );
      return;
    }

    setMessageSaisie(`Perf enregistrée : ${resume}. Donne ce code à ton partenaire :`);
    await genererCode(exo);
  }

  // Choisit une vidéo dans la pellicule et l'envoie au serveur pour cette perf.
  async function choisirEtEnvoyerVideo(exercice) {
    setErreurVideo(null);
    const permission = await ImagePicker.requestMediaLibraryPermissionsAsync();
    if (!permission.granted) {
      setErreurVideo("Autorise l'accès à tes vidéos pour pouvoir en envoyer une.");
      return;
    }
    const resultat = await ImagePicker.launchImageLibraryAsync({
      mediaTypes: ImagePicker.MediaTypeOptions.Videos,
      quality: 0.7,
    });
    if (resultat.canceled || !resultat.assets?.[0]) return false;
    setEnvoiEnCours(exercice);
    try {
      await api.joindreVideo(moi.id, exercice, resultat.assets[0].uri);
      setVideosEnvoyees((v) => ({ ...v, [exercice]: true }));
      return true;
    } catch (e) {
      setErreurVideo(e.message || "Impossible d'envoyer la vidéo.");
      return false;
    } finally {
      setEnvoiEnCours(null);
    }
  }

  async function voter(videoId, valide) {
    try {
      await api.voterVideo(videoId, valide);
      setVideosAValider((liste) => liste.filter((v) => v.id !== videoId));
    } catch (e) {
      setErreurVideo(e.message || 'Vote impossible.');
    }
  }

  // MODE TEST : l'admin valide sa propre perf sans passer par un autre joueur.
  // Le serveur refuse (403) si le compte n'est pas administrateur.
  async function validerAdmin(exercice) {
    setErreurVideo(null);
    setValidationAdminEnCours(exercice);
    try {
      await api.verifierPerformance(moi.id, exercice, 'communaute');
      validerPerf(exercice); // met à jour l'affichage tout de suite
    } catch (e) {
      setErreurVideo(e.message || 'Validation impossible.');
    } finally {
      setValidationAdminEnCours(null);
    }
  }

  // Génère un code à partager avec un partenaire PRÉSENT (voir CLAUDE.md).
  async function genererCode(exercice) {
    setErreurVideo(null);
    setGenererCodeEnCours(exercice);
    try {
      const resultat = await api.creerCodeValidation(moi.id, exercice);
      setCodeGenere(resultat);
    } catch (e) {
      setErreurVideo(e.message || 'Impossible de générer un code.');
    } finally {
      setGenererCodeEnCours(null);
    }
  }

  // Saisie du code reçu d'un partenaire (valide SA perf, pas la mienne).
  async function validerAvecCode() {
    if (!codeSaisi.trim()) return;
    setValidationEnCours(true);
    setMessageValidation(null);
    setErreurVideo(null);
    try {
      const resultat = await api.rejoindreValidation(codeSaisi.trim());
      setMessageValidation(`Perf de ${resultat.pseudo} (${resultat.exercice}) validée !`);
      setCodeSaisi('');
    } catch (e) {
      setErreurVideo(e.message || 'Code invalide.');
    } finally {
      setValidationEnCours(false);
    }
  }

  return (
    <ScrollView style={styles.conteneur} contentContainerStyle={{ padding: espacement.m }}>
      {/* L'EN-TÊTE PASSE À LA DA (08/11/2026, demande de Hafiz : « l'icône de
          mes performances doit être changée et correspondre à la nouvelle
          DA »). Le badge peint du 26/08/2026 (assets/icones/perfs.png, une
          image en couleurs avec couronne et étoiles) détonnait à côté des
          icônes DESSINÉES au trait or des autres écrans. C'est maintenant la
          même icône que l'onglet Perfs, dans la même pastille que le rouage du
          Profil, et un titre avec un mot en or. */}
      <View style={styles.ligneTitre}>
        <View style={styles.pastilleTitre}>
          <Icone nom="perfs" taille={20} couleur={colors.or} />
        </View>
        <Text style={styles.titre}>MES <Text style={{ color: colors.or }}>PERFORMANCES</Text></Text>
      </View>
      {/* ---- « NOUVELLE PERF » : la maquette du 09/09/2026 ----
           Elle remplace le formulaire d'origine ET la carte « les 3 paliers »
           qui le suivait : cette carte listait déjà les trois statuts, en
           moins lisible et sans dire comment les obtenir. Le bloc « STATUT DE
           LA PERF » ci-dessous porte la même information, mieux. */}
      <View style={styles.formulaire}>
        <Text style={styles.titreFormulaire}>
          NOUVELLE <Text style={{ color: da.or }}>PERF</Text>
        </Text>

        <Text style={styles.libelleMaquette}>EXERCICE</Text>
        <TouchableOpacity style={styles.selecteurExo} onPress={() => setListeOuverte(!listeOuverte)}>
          <Text style={[styles.texteSelecteur, !exerciceChoisi && { color: colors.texteGris }]}>
            {exerciceChoisi || 'Choisir un exercice…'}
          </Text>
          <Text style={{ color: colors.texteGris }}>{listeOuverte ? '▲' : '▼'}</Text>
        </TouchableOpacity>

        {listeOuverte &&
          listeExercices.map((exo) => (
            <TouchableOpacity
              key={exo}
              style={styles.choixExo}
              onPress={() => {
                setExerciceChoisi(exo);
                setListeOuverte(false);
                setValeur('');
                setMessageSaisie(null);
              }}
            >
              <Text style={{ color: colors.texte }}>{exo}</Text>
            </TouchableOpacity>
          ))}

        {/* Le libellé PORTE l'unité et le nombre de reps du barème : plus besoin
            d'une ligne d'explication séparée sous le sélecteur. */}
        <Text style={styles.libelleMaquette}>{libelleValeur(bareme)}</Text>
        <TextInput
          style={styles.champValeur}
          value={valeur}
          onChangeText={(v) => { setValeur(v); setMessageSaisie(null); }}
          keyboardType="numeric"
          placeholder={placeholderValeur(bareme)}
          placeholderTextColor={colors.texteGris}
        />

        {/* APERÇU DU PALIER, en direct pendant la frappe. On voit ce que vaut
            la valeur saisie AVANT d'enregistrer, et ce qu'il manque pour la
            marche suivante. Rien n'est inventé : c'est le barème
            (`palierExercice`) déjà utilisé partout ailleurs. */}
        {apercu && (
          <View style={[styles.carteApercu, { borderColor: apercu.couleur }]}>
            <View style={[styles.losangeApercu, { backgroundColor: apercu.couleur }]} />
            <View style={{ flex: 1 }}>
              <Text style={[styles.nomApercu, { color: apercu.couleur }]}>{apercu.nom}</Text>
              {!!apercu.indice && <Text style={styles.indiceApercu}>{apercu.indice}</Text>}
            </View>
          </View>
        )}

        {/* ---- STATUT DE LA PERF : un VRAI choix (14/09/2026) ----
            Comme dans la maquette, la puce touchée est la puce choisie. Mais
            choisir « vérifié » ne VALIDE rien : on ne valide pas sa propre perf
            (le serveur répond 403, voir « Comptes sécurisés »). Le choix
            déclenche le chemin de preuve correspondant, juste après
            l'enregistrement :
              - COMMUNAUTÉ → le sélecteur de vidéo s'ouvre, un autre joueur vote ;
              - SALLE      → un code s'affiche, le partenaire le saisit chez lui.
            Une première version (09/09) rendait ces puces purement
            informatives ; refusée par Hafiz : « on doit pouvoir choisir ». */}
        <Text style={styles.libelleMaquette}>STATUT DE LA PERF</Text>
        <View style={styles.lignePuces}>
          {STATUTS_SAISIE.map((s) => {
            const applique = s.cle === parcoursEffectif;
            return (
              <TouchableOpacity
                key={s.cle}
                style={[
                  styles.puceStatut,
                  applique
                    ? { backgroundColor: s.couleur, borderColor: s.couleur }
                    : { borderColor: da.bordureFine },
                ]}
                // Un affilié est validé d'office en « salle » : rien à choisir.
                disabled={moi.affilieSalle}
                onPress={() => setParcoursChoisi(s.cle)}
              >
                <Text
                  style={[
                    styles.puceStatutTexte,
                    { color: applique ? da.orSombre : s.couleur },
                  ]}
                >
                  {s.libelle}
                </Text>
              </TouchableOpacity>
            );
          })}
        </View>
        <Text style={styles.indiceStatut}>
          {moi.affilieSalle
            ? 'Affilié à une salle partenaire : tes perfs sont validées automatiquement.'
            : (STATUTS_SAISIE.find((s) => s.cle === parcoursEffectif) || {}).explication}
        </Text>

        <TouchableOpacity style={styles.boutonEnregistrer} onPress={soumettrePerf}>
          <Text style={styles.boutonEnregistrerTexte}>ENREGISTRER LA PERF</Text>
        </TouchableOpacity>
        {!!messageSaisie && <Text style={styles.messageSaisie}>{messageSaisie}</Text>}
        {/* La suite du parcours choisi s'affiche ICI, sous le bouton qui l'a
            déclenchée — et non dans « Enregistrées », qui est replié par défaut
            et où le code serait resté invisible. */}
        {!!derniereSaisie && (envoiEnCours === derniereSaisie || genererCodeEnCours === derniereSaisie) && (
          <ActivityIndicator color={da.or} style={{ marginTop: espacement.s }} />
        )}
        {!!derniereSaisie && codeGenere?.exercice === derniereSaisie && (
          <View style={styles.codeFormulaire}>
            <Text style={styles.codeTexte}>{codeGenere.code}</Text>
            <Text style={styles.indiceStatut}>
              Ton partenaire le saisit dans « Valider la perf d'un partenaire », sur son téléphone.
            </Text>
          </View>
        )}
        {!!derniereSaisie && !!erreurVideo && (
          <TexteIcone nom="alerte" taille={14} hautAligne style={styles.messageErreur}>{erreurVideo}</TexteIcone>
        )}
      </View>

      {/* ---- Liste des performances ---- */}
      {/* REPLIÉE PAR DÉFAUT (01/09/2026, « réduis l'onglet enregistrées ») :
          la liste fait jusqu'à 15 lignes, chacune avec ses boutons de
          validation — elle repoussait tout le reste de l'écran très bas.
          Même en-tête cliquable que « Mes performances » au Profil, avec un
          résumé chiffré visible sans déplier. */}
      <TouchableOpacity
        style={styles.enteteRepliable}
        onPress={() => setEnregistreesOuvertes(!enregistreesOuvertes)}
        activeOpacity={0.7}
      >
        <View style={{ flex: 1 }}>
          <TexteIcone nom="perfs" taille={16} couleur={colors.or} style={styles.sectionTitreRepliable}>
            Enregistrées
          </TexteIcone>
          <Text style={styles.resumeRepliable}>
            {nbVerifiees} vérifiée{nbVerifiees > 1 ? 's' : ''} sur {nbPerfs} saisie
            {nbPerfs > 1 ? 's' : ''}
          </Text>
        </View>
        <Icone nom={enregistreesOuvertes ? 'chevron-haut' : 'chevron-bas'} taille={18} couleur={colors.texteGris} />
      </TouchableOpacity>
      {/* ORDRE FIXE (15/11/2026) : la perf qu'on vient d'enregistrer en tête,
          puis l'ordre du barème — jamais l'ordre reçu du serveur, qui
          renvoyait la perf modifiée tout en bas (elle semblait disparaître). */}
      {enregistreesOuvertes && ordrePerfs(mesPerfs, Object.keys(baremes[moi.sexe] || {}), derniereSaisie)
        .filter((exo) => baremes[moi.sexe] && baremes[moi.sexe][exo])
        .map((exo) => {
        const perf = mesPerfs[exo];
        const st = STATUTS[perf.statut];
        const b = baremes[moi.sexe][exo];
        const palier = palierExercice(moi.sexe, exo, perf.valeur);
        const nomPalier = palier === 0 ? 'Aucune' : nomsLigues[palier - 1];
        return (
          <View key={exo} style={[styles.lignePerf, exo === derniereSaisie && styles.lignePerfRecente]}>
            <View style={{ flex: 1 }}>
              {exo === derniereSaisie ? (
                <Text style={styles.etiquetteRecente}>TA DERNIÈRE PERF</Text>
              ) : null}
              <Text style={styles.perfNom}>{exo}</Text>
              <Text style={styles.perfValeur}>
                {b.unite === 'kg' ? `${b.reps} x ${perf.valeur} kg` : `${perf.valeur} reps`}
                {'  •  '}
                <Text style={{ color: couleursLigues[nomPalier] }}>{nomPalier}</Text>
              </Text>
              <TexteIcone nom={st.icone} taille={13} ecart={5} style={[styles.perfStatut, { color: st.couleur }]}>
                {st.libelle}
              </TexteIcone>
            </View>
            {/* Le bouton « 📹 Envoyer une vidéo » qui validait la perf sur
                place a disparu avec le mode hors-ligne (26/09/2026) : c'était
                une simulation, personne ne validait rien. Restent les deux
                vrais chemins, ci-dessous. */}
            {perf.statut === 'non_verifie' && codeGenere?.exercice === exo && (
              <View style={styles.blocCode}>
                <Text style={styles.codeTexte}>{codeGenere.code}</Text>
                <TouchableOpacity onPress={() => setCodeGenere(null)}>
                  <Text style={styles.fermerCode}>Fermer</Text>
                </TouchableOpacity>
              </View>
            )}
            {perf.statut === 'non_verifie' && codeGenere?.exercice !== exo && (
              <View style={{ gap: 6 }}>
                {videosEnvoyees[exo] ? (
                  <View style={styles.blocEnAttente}>
                    <Icone nom="horloge" taille={15} couleur={colors.texteGris} />
                    <Text style={styles.perfEnAttente}>Vidéo{'\n'}envoyée</Text>
                  </View>
                ) : (
                  <TouchableOpacity
                    style={styles.boutonValider}
                    onPress={() => choisirEtEnvoyerVideo(exo)}
                    disabled={envoiEnCours === exo}
                  >
                    {envoiEnCours === exo ? (
                      <ActivityIndicator color={colors.or} size="small" />
                    ) : (
                      <LibelleIcone nom="video" taille={14} ecart={5} style={styles.boutonValiderTexte}>Vidéo</LibelleIcone>
                    )}
                  </TouchableOpacity>
                )}
                <TouchableOpacity
                  style={styles.boutonValider}
                  onPress={() => genererCode(exo)}
                  disabled={genererCodeEnCours === exo}
                >
                  {genererCodeEnCours === exo ? (
                    <ActivityIndicator color={colors.or} size="small" />
                  ) : (
                    <LibelleIcone nom="cle" taille={14} ecart={5} style={styles.boutonValiderTexte}>Code</LibelleIcone>
                  )}
                </TouchableOpacity>

                {/* MODE TEST : un compte administrateur valide sa perf tout
                    seul. Sans ça, tester le classement obligerait à jongler
                    entre deux comptes pour chaque perf saisie. Le serveur
                    n'accepte cet auto-vote QUE pour un admin (403 sinon). */}
                {moi.admin ? (
                  <TouchableOpacity
                    style={styles.boutonAdmin}
                    onPress={() => validerAdmin(exo)}
                    disabled={validationAdminEnCours === exo}
                  >
                    {validationAdminEnCours === exo ? (
                      <ActivityIndicator color={colors.rouge} size="small" />
                    ) : (
                      <LibelleIcone nom="bouclier" taille={14} ecart={5} style={styles.boutonAdminTexte}>Admin</LibelleIcone>
                    )}
                  </TouchableOpacity>
                ) : null}
              </View>
            )}
          </View>
        );
      })}
      {erreurVideo ? (
        <TexteIcone nom="alerte" taille={14} hautAligne style={styles.messageErreur}>{erreurVideo}</TexteIcone>
      ) : null}

      {/* ---- Valider la perf d'un partenaire avec un code ---- */}
      <View style={styles.carteCode}>
        <TexteIcone nom="cle" taille={16} couleur={colors.or} style={styles.sectionTitre}>
          Valider la perf d'un partenaire
        </TexteIcone>
        <Text style={styles.indice}>
          Ton partenaire de salle t'a donné un code juste après sa perf ? Entre-le ici pour la confirmer.
        </Text>
        <TextInput
          style={styles.champ}
          value={codeSaisi}
          onChangeText={(t) => setCodeSaisi(t.toUpperCase())}
          placeholder="Ex. : K7XPQR"
          placeholderTextColor={colors.texteGris}
          autoCapitalize="characters"
        />
        <TouchableOpacity style={styles.boutonAjouter} onPress={validerAvecCode} disabled={validationEnCours}>
          {validationEnCours ? <ActivityIndicator color={da.orSombre} /> : (
            <Text style={styles.boutonAjouterTexte}>Valider avec ce code</Text>
          )}
        </TouchableOpacity>
        {messageValidation && <Text style={styles.messageSucces}>{messageValidation}</Text>}
      </View>

      {/* La section « 🤝 Perfs à valider (sans preuve) » a été RETIRÉE le
          01/09/2026 (demande de Hafiz). C'était le chemin de validation le plus
          facile à abuser — un vote de confiance sans aucune preuve. Restent les
          deux chemins qui en demandent une : la VIDÉO (ci-dessous) et le CODE
          PARTENAIRE (un joueur présent au moment de la perf).
          Le backend, lui, garde ses endpoints `/performances/a-valider-sans-video`
          et `/voter-sans-video` : rien ne les appelle plus, mais les retirer
          casserait `test_api_validation.py` sans rien gagner. */}

      {/* ---- Vidéos des autres joueurs à valider ---- */}
      <TexteIcone nom="video" taille={16} couleur={colors.or} style={styles.sectionTitre}>
        Vidéos à valider
      </TexteIcone>
      <Text style={styles.indice}>
        Le premier avis compte : valide si la perf te semble réelle, refuse sinon.
      </Text>
      {chargementVideos && <ActivityIndicator color={colors.or} style={{ marginTop: espacement.s }} />}
      {!chargementVideos && videosAValider.length === 0 && (
        <Text style={styles.indice}>Aucune vidéo en attente pour l'instant.</Text>
      )}
      {videosAValider.map((v) => (
        <View key={v.id} style={styles.carteVideo}>
          <Text style={styles.perfNom}>{v.pseudo} · {v.exercice}</Text>
          <Video
            source={{ uri: api.urlVideo(v.id) }}
            style={styles.lecteurVideo}
            useNativeControls
            resizeMode="contain"
          />
          <View style={styles.ligneVoteBoutons}>
            <TouchableOpacity style={styles.boutonRefuser} onPress={() => voter(v.id, false)}>
              <LibelleIcone nom="croix" taille={14} style={styles.boutonRefuserTexte}>Refuser</LibelleIcone>
            </TouchableOpacity>
            <TouchableOpacity style={styles.boutonValiderVideo} onPress={() => voter(v.id, true)}>
              <LibelleIcone nom="valide" taille={14} style={styles.boutonValiderVideoTexte}>Valider</LibelleIcone>
            </TouchableOpacity>
          </View>
        </View>
      ))}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  conteneur: { flex: 1, backgroundColor: colors.fond },
  titre: { color: colors.texte, fontSize: 22, fontWeight: '900', letterSpacing: 0.5, flexShrink: 1 },
  ligneTitre: { flexDirection: 'row', alignItems: 'center', gap: 10, marginBottom: espacement.s },
  pastilleTitre: {
    width: 42, height: 42, borderRadius: 21, alignItems: 'center', justifyContent: 'center',
    backgroundColor: da.carte, borderWidth: 1, borderColor: da.bordureOrDouce,
  },
  sousTitre: { color: colors.texteGris, fontSize: 13, marginTop: 4, marginBottom: espacement.m },
  formulaire: {
    backgroundColor: colors.carte,
    borderRadius: 16,
    padding: espacement.m,
    borderWidth: 1,
    borderColor: colors.bordure,
    marginBottom: espacement.m,
  },
  // ---- Maquette « NOUVELLE PERF » (09/09/2026) ----
  titreFormulaire: {
    color: colors.texte,
    fontSize: 22,
    fontWeight: '900',
    letterSpacing: 0.5,
    marginBottom: espacement.s,
  },
  // Les libellés de la maquette : petits, très gras, très espacés, en gris.
  libelleMaquette: {
    color: colors.texteGris,
    fontSize: 11,
    fontWeight: '800',
    letterSpacing: 1.5,
    marginTop: espacement.m,
    marginBottom: 6,
  },
  texteSelecteur: { color: colors.texte, fontSize: 14, fontWeight: '700' },
  // Le champ de valeur porte une bordure OR : c'est le seul endroit où l'on
  // tape, la maquette le désigne ainsi. Chiffres en chasse fixe.
  champValeur: {
    backgroundColor: colors.carte,
    borderWidth: 1,
    borderColor: da.bordureOrDouce,
    borderRadius: 12,
    padding: 14,
    color: colors.texte,
    fontFamily: monospace,
    fontSize: 20,
    fontWeight: '700',
  },
  carteApercu: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    backgroundColor: da.carteBasse,
    borderWidth: 1,
    borderRadius: 16,
    padding: 14,
    marginTop: espacement.m,
  },
  losangeApercu: { width: 14, height: 14, borderRadius: 3, transform: [{ rotate: '45deg' }] },
  nomApercu: { fontSize: 15, fontWeight: '900', letterSpacing: 1 },
  indiceApercu: { color: colors.texteGris, fontSize: 11.5, marginTop: 2 },
  lignePuces: { flexDirection: 'row', gap: 8 },
  puceStatut: {
    flex: 1,
    backgroundColor: colors.carte,
    borderWidth: 1,
    borderRadius: 10,
    paddingVertical: 10,
    paddingHorizontal: 6,
    alignItems: 'center',
    justifyContent: 'center',
  },
  puceStatutTexte: {
    fontWeight: '800',
    fontSize: 10.5,
    letterSpacing: 0.5,
    lineHeight: 14,
    textAlign: 'center',
  },
  indiceStatut: { color: da.texteMuet, fontSize: 10.5, lineHeight: 16, marginTop: 8 },
  // Le grand bouton or de la maquette. Elle le veut en dégradé
  // (#f2c95c → #e8b23a) ; on le pose en aplat pour ne pas ajouter
  // `expo-linear-gradient` à un projet qui tient à ses rares dépendances —
  // les deux ors sont voisins, l'ombre dorée porte l'essentiel de l'effet.
  boutonEnregistrer: {
    backgroundColor: da.or,
    borderRadius: 14,
    padding: 16,
    alignItems: 'center',
    marginTop: espacement.l,
    shadowColor: da.or,
    shadowOpacity: 0.25,
    shadowRadius: 20,
    shadowOffset: { width: 0, height: 6 },
    elevation: 4,
  },
  boutonEnregistrerTexte: {
    color: da.orSombre,
    fontWeight: '900',
    fontSize: 15,
    letterSpacing: 2,
  },
  codeFormulaire: {
    alignItems: 'center',
    backgroundColor: da.carteBasse,
    borderWidth: 1,
    borderColor: da.bordureOrDouce,
    borderRadius: 12,
    padding: espacement.m,
    marginTop: espacement.s,
    gap: 6,
  },
  messageSaisie: {
    color: da.texteMuet,
    fontSize: 11,
    textAlign: 'center',
    marginTop: espacement.s,
  },
  // ---- fin de la maquette ----
  selecteurExo: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    backgroundColor: colors.carte,
    borderWidth: 1,
    borderColor: da.bordureFine,
    borderRadius: 12,
    paddingVertical: 13,
    paddingHorizontal: 14,
  },
  choixExo: {
    padding: 12,
    borderBottomWidth: 1,
    borderBottomColor: colors.bordure,
    backgroundColor: colors.carteClaire,
  },
  indice: { color: colors.texteGris, fontSize: 12, marginTop: espacement.s },
  champ: {
    backgroundColor: colors.carteClaire,
    borderRadius: 10,
    padding: 12,
    color: colors.texte,
  },
  // ⚠️ L'OR, PLUS LE CYAN (08/11/2026). Le cyan (`colors.accent`) est aussi
  // la couleur du statut « vérifié communauté » : en faire la couleur d'un
  // bouton brouillait les deux sens. Les ACTIONS sont en or, comme dans
  // l'onglet Entraînement ; le cyan ne dit plus que « communauté ».
  boutonAjouter: {
    backgroundColor: colors.or,
    borderRadius: 12,
    padding: 14,
    minHeight: 48,
    justifyContent: 'center',
    alignItems: 'center',
    marginTop: espacement.m,
  },
  boutonAjouterTexte: { color: da.orSombre, fontWeight: '900', letterSpacing: 0.3 },
  sectionTitre: {
    color: colors.texte, fontSize: 16, fontWeight: '800',
    marginTop: espacement.m, marginBottom: espacement.s,
  },
  enteteRepliable: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: colors.carte,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: colors.bordure,
    paddingVertical: espacement.s,
    paddingHorizontal: espacement.m,
    marginBottom: espacement.s,
  },
  sectionTitreRepliable: { color: colors.texte, fontSize: 16, fontWeight: '700' },
  resumeRepliable: { color: colors.texteGris, fontSize: 12, marginTop: 2 },
  lignePerf: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: colors.carte,
    borderRadius: 12,
    padding: espacement.m,
    marginBottom: espacement.s,
    borderWidth: 1,
    borderColor: colors.bordure,
  },
  // La perf qu'on vient d'enregistrer, épinglée en tête (15/11/2026).
  lignePerfRecente: { borderColor: da.bordureOrDouce, backgroundColor: da.orVoile },
  etiquetteRecente: {
    color: colors.or, fontSize: 10, fontWeight: '900', letterSpacing: 1.5, marginBottom: 2,
  },
  perfNom: { color: colors.texte, fontWeight: '600' },
  perfValeur: { color: colors.texteGris, fontSize: 12, marginTop: 2 },
  perfStatut: { fontSize: 12, fontWeight: '700', marginTop: 4 },
  boutonValider: {
    backgroundColor: da.orVoile,
    borderRadius: 10,
    minHeight: 38,
    justifyContent: 'center',
    paddingHorizontal: 10,
    borderWidth: 1,
    borderColor: da.bordureOrDouce,
  },
  boutonValiderTexte: { color: colors.or, fontSize: 12, fontWeight: '800', textAlign: 'center' },
  // Bouton du MODE TEST : bordure rouge pour qu'on ne le confonde jamais avec
  // les vrais chemins de validation (vidéo, code partenaire).
  boutonAdmin: {
    borderRadius: 10, minHeight: 38, justifyContent: 'center', paddingHorizontal: 10,
    borderWidth: 1, borderColor: colors.rouge,
  },
  boutonAdminTexte: { color: colors.rouge, fontSize: 12, fontWeight: '800', textAlign: 'center' },
  blocEnAttente: { alignItems: 'center', gap: 2 },
  perfEnAttente: { color: colors.texteGris, fontSize: 10, textAlign: 'center', maxWidth: 90 },
  messageErreur: { color: colors.rouge, fontSize: 13, marginTop: espacement.s, marginBottom: espacement.s },
  messageSucces: { color: colors.vert, fontSize: 13, fontWeight: '700', marginTop: espacement.s },
  blocCode: {
    backgroundColor: colors.carteClaire,
    borderRadius: 10,
    paddingVertical: 8,
    paddingHorizontal: 10,
    alignItems: 'center',
  },
  codeTexte: { color: colors.or, fontWeight: '800', fontSize: 16, letterSpacing: 2 },
  fermerCode: { color: colors.texteGris, fontSize: 10, marginTop: 4 },
  carteCode: {
    backgroundColor: colors.carte,
    borderRadius: 16,
    padding: espacement.m,
    borderWidth: 1,
    borderColor: colors.bordure,
    marginBottom: espacement.m,
  },
  carteVideo: {
    backgroundColor: colors.carte,
    borderRadius: 16,
    padding: espacement.m,
    marginBottom: espacement.s,
    borderWidth: 1,
    borderColor: colors.bordure,
  },
  lecteurVideo: {
    width: '100%',
    height: 200,
    borderRadius: 10,
    backgroundColor: '#000',
    marginTop: espacement.s,
  },
  ligneVoteBoutons: { flexDirection: 'row', gap: 10, marginTop: espacement.s },
  boutonRefuser: {
    flex: 1,
    backgroundColor: colors.carteClaire,
    borderRadius: 10,
    minHeight: 44,
    justifyContent: 'center',
    alignItems: 'center',
    borderWidth: 1,
    borderColor: colors.rouge,
  },
  boutonRefuserTexte: { color: colors.rouge, fontWeight: '700' },
  boutonValiderVideo: {
    flex: 1,
    backgroundColor: colors.vert,
    borderRadius: 10,
    minHeight: 44,
    justifyContent: 'center',
    alignItems: 'center',
  },
  boutonValiderVideoTexte: { color: colors.fond, fontWeight: '800' },
});
