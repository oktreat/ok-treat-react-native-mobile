import { View, Text, StyleSheet } from 'react-native';

// Barter / Paid lane label. Only rendered when the paid-sitter lane flag
// is on, so the current barter-only app is unchanged.
export default function BookingLaneBadge({ lane }) {
  const paid = lane === 'paid';
  return (
    <View style={[styles.badge, paid ? styles.paid : styles.barter]}>
      <Text style={[styles.text, paid ? styles.paidText : styles.barterText]}>
        {paid ? 'Paid sitter' : 'Barter'}
      </Text>
    </View>
  );
}

const styles = StyleSheet.create({
  badge: { alignSelf: 'flex-start', paddingHorizontal: 10, paddingVertical: 4, borderRadius: 999 },
  barter: { backgroundColor: '#DDF4EF' },
  paid: { backgroundColor: '#FEF5E7' },
  text: { fontSize: 11, fontFamily: 'Avenir LT Std', fontWeight: '700' },
  barterText: { color: '#278B48' },
  paidText: { color: '#8C5A0E' },
});
