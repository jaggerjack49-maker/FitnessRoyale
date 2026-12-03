// LE BADGE « VÉRIFIÉ » (03/12/2026, demande de Hafiz : « pour les titres on
// n'aura plus à vérifier les perfs, la perf est validée de base, mais sa
// vérification va donner droit à un badge de vérification »).
//
// Une perf DÉCLARÉE compte désormais au classement par exercice et aux titres ;
// celle qui a été vérifiée (vidéo validée par un autre joueur, ou code
// partenaire) porte ce badge à côté. L'arène, la ligue et le classement global,
// eux, restent sur le vérifié seulement.
//
// Petit et discret : une pastille verte avec une coche. Le VERT est la couleur
// du statut « Vérifié salle » et du « fait » partout dans l'app — c'est une
// DONNÉE, pas une action (l'or reste réservé aux boutons).
import React from 'react';
import { View, Text, StyleSheet } from 'react-native';
import { colors } from '../theme';
import { Icone } from './Icones';

export default function BadgeVerifie({ compact = false }) {
  return (
    <View style={styles.badge} accessibilityLabel="Perf vérifiée">
      <Icone nom="valide" taille={11} couleur={colors.vert} />
      {compact ? null : <Text style={styles.texte}>VÉRIFIÉ</Text>}
    </View>
  );
}

const styles = StyleSheet.create({
  badge: {
    flexDirection: 'row', alignItems: 'center', gap: 3,
    borderWidth: 1, borderColor: colors.vert, borderRadius: 999,
    paddingHorizontal: 6, paddingVertical: 2, alignSelf: 'center',
  },
  texte: { color: colors.vert, fontSize: 9, fontWeight: '900', letterSpacing: 0.8 },
});
