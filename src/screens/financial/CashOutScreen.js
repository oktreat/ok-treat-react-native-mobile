import { copy, useCopyUpdates } from '../../i18n/copy';
import { View, Text, StyleSheet, ScrollView, TouchableOpacity } from 'react-native';
import { useCallback } from 'react';
import { useFocusEffect } from '@react-navigation/native';
import ScreenWrapper from '../../components/ScreenWrapper';
import { BackArrowIcon, CoinIcon } from '../../assets';
import { Button } from '../../components';
import { useWallet } from '../../context/WalletContext';
import { TREATCOINS_BARTER_COPY } from '../../utils/treatCoinsCopy';

// True-barter model: there is no cash-out. This screen used to withdraw
// earned TreatCoins to a bank account. The route name stays "CashOut" so
// any old deep link or notification lands on this explainer instead of a
// withdrawal flow. Balances are preserved and spent on sitting.
export default function CashOutScreen({ navigation }) {
  useCopyUpdates();
  const wallet = useWallet();
  useFocusEffect(useCallback(() => { wallet.refresh(); }, [])); // eslint-disable-line react-hooks/exhaustive-deps

  return (
    <ScreenWrapper noBottomTabs>
      <View style={styles.container}>
        <View style={styles.header}>
          <TouchableOpacity onPress={() => navigation.goBack()} style={styles.backButton} accessibilityLabel="Go back">
            <BackArrowIcon width={20} height={20} />
          </TouchableOpacity>
          <Text style={styles.headerTitle}>{copy('TreatCoins')}</Text>
          <View style={styles.placeholder} />
        </View>
        <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={styles.scrollContent}>
          <View style={styles.balanceCard}>
            <CoinIcon width={28} height={28} />
            <View>
              <Text style={styles.balanceLabel}>{copy('Your TreatCoin balance')}</Text>
              <Text style={styles.balanceAmount}>{wallet.coinBalance.toLocaleString()} TreatCoins</Text>
            </View>
          </View>
          <Text style={styles.barterCopy}>{copy(TREATCOINS_BARTER_COPY)}</Text>
          <Button title={copy('Earn TreatCoins')} onPress={() => navigation.navigate('ShopCoins')} fullWidth size="medium" />
          <Button title={copy('View wallet')} onPress={() => navigation.navigate('PaymentMethods')} fullWidth size="medium" />
        </ScrollView>
      </View>
    </ScreenWrapper>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#FFFFFF', borderRadius: 32, overflow: 'hidden' },
  header: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: 24, paddingTop: 16, paddingBottom: 12 },
  backButton: { width: 40, height: 40, borderRadius: 999, justifyContent: 'center', alignItems: 'center' },
  placeholder: { width: 40 },
  headerTitle: { color: 'black', fontSize: 16, fontFamily: 'Poppins', fontWeight: '500', lineHeight: 24.8 },
  scrollContent: { paddingHorizontal: 24, paddingBottom: 40, gap: 14 },
  balanceCard: { flexDirection: 'row', alignItems: 'center', gap: 14, backgroundColor: '#DDF4EF', borderRadius: 24, padding: 20 },
  balanceLabel: { color: '#818898', fontSize: 12, fontFamily: 'Avenir LT Std' },
  balanceAmount: { color: '#0D0D12', fontSize: 24, fontFamily: 'Poppins', fontWeight: '600' },
  barterCopy: { color: '#173342', fontSize: 14, fontFamily: 'Avenir LT Std', lineHeight: 21 },
});
