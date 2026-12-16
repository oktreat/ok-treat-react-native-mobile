import { copy, useCopyUpdates } from '../../i18n/copy';
import { View, Text, StyleSheet, ScrollView, TouchableOpacity, Image } from 'react-native';
import { useState, useCallback } from 'react';
import { useFocusEffect } from '@react-navigation/native';
import ScreenWrapper from '../../components/ScreenWrapper';
import { BackArrowIcon } from '../../assets';
import { Button } from '../../components';
import api from '../../config/api';
import { TREATCOINS_BARTER_COPY } from '../../utils/treatCoinsCopy';
import BarterPackageCard from '../../components/BarterPackageCard';

// Earn TreatCoins — true-barter model. This screen used to sell coin
// packages via Stripe; TreatCoins are now earned by sitting and spent on
// sitting only. The route name stays "ShopCoins" so existing navigation
// calls and notification deep links keep landing here safely.
export default function ShopCoinsScreen({ navigation }) {
  useCopyUpdates();
  const [balance, setBalance] = useState(0);
  const [balanceLoading, setBalanceLoading] = useState(true);

  const fetchBalance = useCallback(async () => {
    try {
      const response = await api.get('/coins/balance');
      const data = response.data?.data || response.data || {};
      setBalance(Number(data.coinBalance || 0));
    } catch (err) {
      console.warn('Error fetching TreatCoin balance:', err?.message);
    } finally {
      setBalanceLoading(false);
    }
  }, []);

  useFocusEffect(useCallback(() => { fetchBalance(); }, [fetchBalance]));

  const steps = [
    [copy('Sit for a member’s pet'), copy('Complete a booking as a sitter and the TreatCoins for that booking move to your balance.')],
    [copy('Spend them on your own pet'), copy('When a member sits for your pet, you spend TreatCoins from your balance on that booking.')],
    [copy('Invite Friends'), copy('Referral TreatCoins still land in your balance and are spent on sitting, like every other TreatCoin.')],
  ];

  return (
    <ScreenWrapper noBottomTabs>
      <View style={styles.container}>
        <View style={styles.header}>
          <TouchableOpacity onPress={() => navigation.goBack()} style={styles.backButton} accessibilityLabel="Go back">
            <BackArrowIcon width={20} height={20} />
          </TouchableOpacity>
          <Text style={styles.headerTitle}>{copy('Earn TreatCoins')}</Text>
          <View style={styles.placeholder} />
        </View>
        <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={styles.scrollContent}>
          <View style={styles.totalCoinsSection}>
            <Image
              source={require('../../assets/images/treatcoins-logo.png')}
              style={styles.treatCoinsLogo}
              resizeMode="contain"
              accessibilityLabel="TreatCoins"
            />
            <Text style={styles.totalCoinsAmount}>{balanceLoading ? '...' : balance.toLocaleString()}</Text>
            <Text style={styles.totalCoinsLabel}>{copy('Your TreatCoin balance')}</Text>
          </View>
          <Text style={styles.barterCopy}>{copy(TREATCOINS_BARTER_COPY)}</Text>
          <BarterPackageCard />
          <Text style={styles.sectionTitle}>{copy('How barter works')}</Text>
          {steps.map(([title, body]) => (
            <View key={title} style={styles.stepCard}>
              <Text style={styles.stepTitle}>{title}</Text>
              <Text style={styles.stepBody}>{body}</Text>
            </View>
          ))}
          <Button title={copy('Invite Friends')} onPress={() => navigation.navigate('InviteFriends')} fullWidth size="medium" />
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
  totalCoinsSection: { alignItems: 'center', marginBottom: 8 },
  treatCoinsLogo: { width: 180, height: 164, marginBottom: 8 },
  totalCoinsAmount: { color: 'black', fontSize: 24, fontFamily: 'Poppins', fontWeight: '500', lineHeight: 32, textAlign: 'center' },
  totalCoinsLabel: { color: '#818898', fontSize: 12, fontFamily: 'Avenir LT Std', lineHeight: 18.6, textAlign: 'center' },
  barterCopy: { color: '#173342', fontSize: 14, fontFamily: 'Avenir LT Std', lineHeight: 21 },
  sectionTitle: { color: '#090E12', fontSize: 16, fontFamily: 'Poppins', fontWeight: '600', marginTop: 8 },
  stepCard: { padding: 16, borderRadius: 16, borderWidth: 1, borderColor: '#EBEBEB', gap: 4 },
  stepTitle: { color: '#090E12', fontSize: 14, fontFamily: 'Avenir LT Std', fontWeight: '600' },
  stepBody: { color: '#526571', fontSize: 13, fontFamily: 'Avenir LT Std', lineHeight: 19 },
});
