import { View, Text, StyleSheet } from 'react-native';
import { copy } from '../i18n/copy';
import { BARTER_PACKAGE_LINES, COINS_PER_HOUR, COINS_PER_BOARDING_DAY } from '../utils/barterPackage';

// The barter "package" card: rates, starter/referral, and the booking
// fee in one place, so users see how TreatCoins work before booking.
export default function BarterPackageCard() {
  return (
    <View style={styles.card}>
      <Text style={styles.title}>{copy('How the barter package works')}</Text>
      <View style={styles.rateRow}>
        <View style={styles.rateBox}>
          <Text style={styles.rateAmount}>{COINS_PER_HOUR}</Text>
          <Text style={styles.rateLabel}>{copy('TreatCoins per hour')}</Text>
        </View>
        <View style={styles.rateBox}>
          <Text style={styles.rateAmount}>{COINS_PER_BOARDING_DAY.toLocaleString()}</Text>
          <Text style={styles.rateLabel}>{copy('TreatCoins per boarding day')}</Text>
        </View>
      </View>
      {BARTER_PACKAGE_LINES.map((line) => (
        <View key={line.title} style={styles.line}>
          <Text style={styles.lineTitle}>{copy(line.title)}</Text>
          <Text style={styles.lineBody}>{copy(line.body)}</Text>
        </View>
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  card: { padding: 16, borderRadius: 16, borderWidth: 1, borderColor: '#EBEBEB', backgroundColor: '#FFF8F0', gap: 10 },
  title: { color: '#090E12', fontSize: 16, fontFamily: 'Poppins', fontWeight: '600' },
  rateRow: { flexDirection: 'row', gap: 10 },
  rateBox: { flex: 1, alignItems: 'center', paddingVertical: 10, borderRadius: 12, backgroundColor: '#FFFFFF', borderWidth: 1, borderColor: '#F0E2CE' },
  rateAmount: { color: '#173342', fontSize: 22, fontFamily: 'Poppins', fontWeight: '700' },
  rateLabel: { color: '#526571', fontSize: 12, fontFamily: 'Avenir LT Std', textAlign: 'center' },
  line: { gap: 2 },
  lineTitle: { color: '#090E12', fontSize: 14, fontFamily: 'Avenir LT Std', fontWeight: '600' },
  lineBody: { color: '#526571', fontSize: 13, fontFamily: 'Avenir LT Std', lineHeight: 19 },
});
