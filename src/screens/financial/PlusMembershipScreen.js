import { copy, useCopyUpdates } from '../../i18n/copy';
import { View, Text, StyleSheet, ScrollView, TouchableOpacity } from 'react-native';
import { useState, useCallback } from 'react';
import { useFocusEffect } from '@react-navigation/native';
import Icon from '@expo/vector-icons/Ionicons';
import ScreenWrapper from '../../components/ScreenWrapper';
import { BackArrowIcon } from '../../assets';
import { Button } from '../../components';
import api from '../../config/api';
import { useRevenueFlags } from '../../hooks/useRevenueFlags';
import { formatUsd } from '../../utils/revenueModel';

// OkTreat Plus membership — design/paywall behind the plusMembership
// remote-config flag (default OFF; the More-menu entry is hidden until
// then). Store products are NOT configured yet, so purchase/restore are
// disabled stubs: this screen must never fake a successful purchase.
// Entitlement, when the backend provides it, comes from GET
// /membership/me; until that endpoint exists the state is a clearly
// marked local stub ("not available yet"), never a granted entitlement.
// Plus buys platform features only — never TreatCoins, never sitting.
const BENEFITS = [
  'Priority matching',
  'Verified badge',
  'Unlimited bookings',
  'Holiday priority requests',
  'Booking service fee discount',
  'Member support',
];

export default function PlusMembershipScreen({ navigation }) {
  useCopyUpdates();
  const { plusMembership } = useRevenueFlags();
  const [selectedPlan, setSelectedPlan] = useState('yearly');
  // 'checking' | 'active' | 'none' | 'unavailable' (stub: no backend yet)
  const [entitlement, setEntitlement] = useState('unavailable');

  useFocusEffect(useCallback(() => {
    if (!plusMembership.enabled) { setEntitlement('unavailable'); return; }
    let cancelled = false;
    setEntitlement('checking');
    api.get('/membership/me')
      .then((res) => {
        if (cancelled) return;
        const data = res.data?.data || res.data || {};
        setEntitlement(data.plusActive || data.active ? 'active' : 'none');
      })
      .catch(() => { if (!cancelled) setEntitlement('unavailable'); });
    return () => { cancelled = true; };
  }, [plusMembership.enabled]));

  const plans = [
    { id: 'monthly', title: copy('Monthly'), price: `${formatUsd(plusMembership.monthlyUsd)} / ${copy('month')}` },
    { id: 'yearly', title: copy('Yearly'), price: `${formatUsd(plusMembership.yearlyUsd)} / ${copy('year')}` },
  ];

  return (
    <ScreenWrapper noBottomTabs>
      <View style={styles.container}>
        <View style={styles.header}>
          <TouchableOpacity onPress={() => navigation.goBack()} style={styles.backButton} accessibilityLabel="Go back">
            <BackArrowIcon width={20} height={20} />
          </TouchableOpacity>
          <Text style={styles.headerTitle}>{copy('OkTreat Plus')}</Text>
          <View style={styles.placeholder} />
        </View>
        <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={styles.scrollContent}>
          <Text style={styles.hero}>{copy('More care, same barter.')}</Text>
          <Text style={styles.sub}>
            {copy('Plus adds platform features for members. It never includes TreatCoins — TreatCoins are earned by sitting and spent on sitting only.')}
          </Text>

          {entitlement === 'active' && (
            <View style={styles.activeCard}>
              <Text style={styles.activeText}>{copy('Your Plus membership is active.')}</Text>
            </View>
          )}

          <View style={styles.benefits}>
            {BENEFITS.map((benefit) => (
              <View key={benefit} style={styles.benefitRow}>
                <Icon name="checkmark-circle" size={20} color="#3FA477" />
                <Text style={styles.benefitText}>{copy(benefit)}</Text>
              </View>
            ))}
          </View>

          <View style={styles.plans}>
            {plans.map((plan) => (
              <TouchableOpacity
                key={plan.id}
                style={[styles.planCard, selectedPlan === plan.id && styles.planSelected]}
                onPress={() => setSelectedPlan(plan.id)}
                accessibilityRole="radio"
                accessibilityState={{ selected: selectedPlan === plan.id }}
              >
                <Text style={styles.planTitle}>{plan.title}</Text>
                <Text style={styles.planPrice}>{plan.price}</Text>
              </TouchableOpacity>
            ))}
          </View>

          {/* IAP stub: App Store / Google Play products are not configured
              yet, so subscribing is disabled rather than simulated. */}
          <Button
            title={copy('Subscribe to Plus')}
            onPress={() => {}}
            fullWidth
            size="medium"
            disabled
          />
          <Button
            title={copy('Restore purchases')}
            onPress={() => {}}
            fullWidth
            size="medium"
            disabled
          />
          <Text style={styles.stubNote}>
            {entitlement === 'checking'
              ? copy('Checking your membership…')
              : copy('Plus subscriptions are not available yet. This preview shows the plans and benefits; no payment will be taken.')}
          </Text>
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
  scrollContent: { paddingHorizontal: 24, paddingBottom: 40, gap: 16 },
  hero: { color: '#0D0D12', fontSize: 24, fontFamily: 'Poppins', fontWeight: '600' },
  sub: { color: '#526571', fontSize: 14, fontFamily: 'Avenir LT Std', lineHeight: 20 },
  activeCard: { backgroundColor: '#DDF4EF', borderRadius: 16, padding: 16 },
  activeText: { color: '#278B48', fontSize: 14, fontFamily: 'Avenir LT Std', fontWeight: '700' },
  benefits: { gap: 10 },
  benefitRow: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  benefitText: { color: '#173342', fontSize: 14, fontFamily: 'Avenir LT Std' },
  plans: { flexDirection: 'row', gap: 12 },
  planCard: { flex: 1, padding: 16, borderRadius: 16, borderWidth: 1, borderColor: '#EBEBEB', gap: 4 },
  planSelected: { borderWidth: 2, borderColor: '#087EA4' },
  planTitle: { color: '#090E12', fontSize: 14, fontFamily: 'Avenir LT Std', fontWeight: '600' },
  planPrice: { color: '#32A6D8', fontSize: 16, fontFamily: 'Poppins', fontWeight: '600' },
  stubNote: { color: '#818898', fontSize: 12, fontFamily: 'Avenir LT Std', lineHeight: 18, textAlign: 'center' },
});
