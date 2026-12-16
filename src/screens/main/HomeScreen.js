import { copy, useCopyUpdates } from '../../i18n/copy';
import { useEffect, useState, useCallback } from 'react';
import { View, Text, StyleSheet, TouchableOpacity, Image, ScrollView, Linking, useWindowDimensions } from 'react-native';
import { useDispatch, useSelector } from 'react-redux';
import { useFocusEffect } from '@react-navigation/native';
import { useTranslation } from 'react-i18next';
import { fetchSitters } from '../../store/slices/sitterSlice';
import ScreenWrapper from '../../components/ScreenWrapper';
import AIMatchingBadge from '../../components/AIMatchingBadge';
import ProfileVerifiedModal from '../../components/ProfileVerifiedModal';
import Icon from '@expo/vector-icons/Ionicons';
import { SplashIcon } from '../../assets';
import { getSitterStatus, markSitterApprovalSeen } from '../../services/sitterService';
import ReferralPromptModal from '../../components/ReferralPromptModal';
import { getReferralPromptStatus } from '../../services/referralService';
import { useWallet } from '../../context/WalletContext';
import api from '../../config/api';
import SitterModeSwitch from '../../components/SitterModeSwitch';
import TreatCoinMark from '../../components/TreatCoinMark';
import FloatingActionBubble from '../../components/FloatingActionBubble';
import { useAppearance } from '../../context/AppearanceContext';
import { COINS_PER_HOUR, COINS_PER_BOARDING_DAY } from '../../utils/barterPackage';

// Show the referral prompt at most once per app session.
let referralPromptCheckedThisSession = false;



export default function HomeScreen({ navigation }) {
  useCopyUpdates();
  const { width: viewportWidth } = useWindowDimensions();
  const primaryBubbleSize = Math.min(144, (viewportWidth - 72) / 2);
  const shortcutBubbleSize = Math.min(104, (viewportWidth - 48 - 20) / 3);
  const dispatch = useDispatch();
  const { t } = useTranslation();
  const { dark } = useAppearance();
  const { user } = useSelector(state => state.auth);

  const [checkingStatus, setCheckingStatus] = useState(false);
  const [isApprovedSitter, setIsApprovedSitter] = useState(false);
  const [showApprovedModal, setShowApprovedModal] = useState(false);
  const [showRejectedModal, setShowRejectedModal] = useState(false);
  const [showPendingModal, setShowPendingModal] = useState(false);
  const [rejectionReason, setRejectionReason] = useState('');
  const [unreadCount, setUnreadCount] = useState(0);
  const [showReferralPrompt, setShowReferralPrompt] = useState(false);
  const wallet = useWallet();

  useEffect(() => {
    dispatch(fetchSitters());
  }, [dispatch]);

  // "Were you invited?" prompt — check once per session for eligible users.
  useEffect(() => {
    if (referralPromptCheckedThisSession) return;
    referralPromptCheckedThisSession = true;
    getReferralPromptStatus()
      .then((show) => { if (show) setShowReferralPrompt(true); })
      .catch(() => {});
  }, []);

  useFocusEffect(
    useCallback(() => {
      const checkSitter = async () => {
        try {
          const response = await getSitterStatus();
          if (response.data?.hasSitterProfile && response.data.sitter?.approvalStatus === 'APPROVED') {
            setIsApprovedSitter(true);
          } else {
            setIsApprovedSitter(false);
          }
        } catch {
          setIsApprovedSitter(false);
        }
      };
      const fetchUnread = async () => {
        try {
          const res = await api.get('/notifications/unread-count');
          setUnreadCount(res.data?.data?.unreadCount || 0);
        } catch {
          // Network blip — leave the badge as-is
        }
      };
      checkSitter();
      fetchUnread();
      wallet.refresh();
    }, [])
  );

  const handleBecomeASitter = async () => {
    try {
      setCheckingStatus(true);

      // Always check sitter status from API first
      const response = await getSitterStatus();

      if (response.data && response.data.hasSitterProfile) {
        const { sitter } = response.data;

        if (sitter.approvalStatus === 'APPROVED') {
          const alreadySeen = sitter.approvalSeen;
          if (alreadySeen) {
            navigation.navigate('SitterTabs');
          } else {
            setShowApprovedModal(true);
          }
        } else if (sitter.approvalStatus === 'REJECTED') {
          setRejectionReason(sitter.rejectionReason || 'Your application was rejected. Please contact support for more details.');
          setShowRejectedModal(true);
        } else if (sitter.approvalStatus === 'PENDING') {
          setShowPendingModal(true);
        }
      } else {
        // No sitter profile yet — always start at the intro, which re-checks
        // identity verification (mode-aware) and forwards to ProfileSetup only
        // if the user is verified in the CURRENT Identity mode. Relying on a
        // cached stripeVerified flag here would wrongly skip verification after
        // the admin flips test↔live.
        navigation.navigate('BecomeASitterIntro');
      }
    } catch (error) {
      console.error('Failed to check sitter status:', error);

      if (error.response?.status === 401 || error.response?.data?.message === 'Token expired') {
        return;
      }

      // Fallback: let the intro screen decide (it re-checks verification).
      navigation.navigate('BecomeASitterIntro');
    } finally {
      setCheckingStatus(false);
    }
  };

  const handleApprovedModalNext = async () => {
    setShowApprovedModal(false);
    await markSitterApprovalSeen();
    navigation.navigate('SitterTabs');
  };

  const handleRejectedModalNext = () => {
    setShowRejectedModal(false);
    navigation.navigate('ProfileSetup');
  };

  const handlePendingModalNext = () => {
    setShowPendingModal(false);
  };

  const shortcuts = [
    { title: t('home.addPet'), detail: t('home.petDetail'), icon: 'paw-outline', bg: '#EAF5FC', color: '#1D739F', press: () => navigation.navigate('AddPet') },
    { title: t('home.scanQr'), detail: t('home.qrDetail'), icon: 'scan-outline', bg: '#EAF5FC', color: '#087EA4', press: () => navigation.navigate('PetQRScan', { fromScreen: 'Home' }) },
    { title: t('home.bookings'), detail: t('home.bookingDetail'), icon: 'calendar-outline', bg: '#EAF5FC', color: '#087EA4', press: () => navigation.navigate('Bookings') },
    { title: t('home.chat'), detail: t('home.chatDetail'), icon: 'chatbubbles-outline', bg: '#EAF5FC', color: '#087EA4', press: () => navigation.navigate('ChatList') },
    { title: 'Pals', detail: 'Meet locals. Make friends.', icon: 'people-outline', bg: '#DDF4FA', color: '#087EA4', press: () => navigation.navigate('Bonding') },
    { title: t('home.tags'), detail: t('home.tagDetail'), icon: 'pricetag-outline', bg: '#EAF5FC', color: '#087EA4', press: () => openSmartTags() },
  ];
  const openSmartTags = () => Linking.openURL('https://www.amazon.com/stores/OKTreat/page/39C7FC72-20EB-4F6A-AE27-53D4958D9361').catch(() => {});

  return (
    <ScreenWrapper>
      <View style={[styles.container, dark && { backgroundColor: '#111016' }]}>
        {/* Header */}
        <View style={styles.header}>
          <TouchableOpacity accessibilityRole="button" accessibilityLabel="Your profile" onPress={() => navigation.navigate('ProfileView')} style={[styles.avatarContainer, dark && { backgroundColor: '#231E29' }]}>
            {user?.avatarUrl ? (
              // key={url} forces remount when the avatar changes — RN <Image>
              // caches by URI and would otherwise keep showing the old photo.
              <Image
                key={user.avatarUrl}
                source={{ uri: user.avatarUrl }}
                style={styles.avatarImage}
              />
            ) : (
              <Image source={SplashIcon} style={{ width: 30, height: 30 }} resizeMode="contain" />
            )}
          </TouchableOpacity>
          <View style={styles.headerTextContainer}>
            <Text style={[styles.welcomeText, dark && { color: '#ADA7B4' }]} numberOfLines={1}>{t('home.welcome')}</Text>
            <Text style={[styles.emailText, dark && { color: '#F8F6FB' }]} numberOfLines={1} ellipsizeMode="tail">
              {(user?.fullName || user?.name || 'Friend').split(' ')[0]}
            </Text>
          </View>
          {/* Notification bell — top-right header button. Standard
              pattern testers expect for accessing alerts/notifications. */}
          <TouchableOpacity
            style={styles.bellButton}
            onPress={() => navigation.navigate('Notifications')}
            hitSlop={{ top: 10, bottom: 10, left: 10, right: 10 }}
          >
            <Icon name="notifications-outline" size={26} color={dark ? '#9275F5' : '#32A6D8'} />
            {unreadCount > 0 && (
              <View style={styles.bellBadge}>
                <Text style={styles.bellBadgeText}>
                  {unreadCount > 9 ? '9+' : unreadCount}
                </Text>
              </View>
            )}
          </TouchableOpacity>
        </View>

        <ScrollView contentContainerStyle={styles.homeContent} showsVerticalScrollIndicator={false}>
          <SitterModeSwitch sitterMode={false} onChange={handleBecomeASitter} disabled={checkingStatus} />
          <TouchableOpacity accessibilityRole="button" accessibilityLabel="Open TreatCoins wallet" style={[styles.balance, dark && { backgroundColor: '#342D1E' }, { marginBottom: 18, alignSelf: 'flex-start' }]} onPress={() => navigation.navigate('PaymentMethods')}>
            <TreatCoinMark /><Text style={styles.balanceText}>{wallet.loading ? '…' : wallet.error ? '—' : Number(wallet.coinBalance).toLocaleString()} TreatCoins</Text>
          </TouchableOpacity>
          <View style={styles.barterCard}>
            <View style={styles.barterTitleRow}><Text style={[styles.barterTitle, dark && { color: '#F3F7FB' }]}>{t('home.barter')}</Text><TreatCoinMark size={24} /></View>
            <TouchableOpacity accessibilityRole="button" accessibilityLabel="How the barter package works" onPress={() => navigation.navigate('ShopCoins')} style={{ marginBottom: 12 }}>
              <Text style={{ color: dark ? '#B2AAB9' : '#526571', fontSize: 13, lineHeight: 19 }}>
                {copy(`Earn ${COINS_PER_HOUR} TreatCoins per hour you sit, ${COINS_PER_BOARDING_DAY.toLocaleString()} per boarding day. Spend them when a member sits for your pet. First completed booking: no service fee.`)}
              </Text>
            </TouchableOpacity>
            <View pointerEvents="none" style={styles.matchingBadge}>
              <AIMatchingBadge size={64} />
            </View>
            <View style={styles.careActions}>
              <FloatingActionBubble
                accessibilityLabel={`${t('home.findCare')}, ${copy('AI-assisted matching')}`}
                style={[styles.primaryBubble, dark && { backgroundColor: '#1C1921', borderColor: '#403846' }, { width: primaryBubbleSize, height: primaryBubbleSize }]}
                delay={0}
                onPress={() => navigation.navigate('MainTabs', { screen: 'Services' })}
              >
                <Icon name="search-outline" size={29} color={dark ? '#9275F5' : '#087EA4'} />
                <Text style={[styles.primaryBubbleTitle, dark && { color: '#F3F7FB' }]}>{t('home.findCare')}</Text>
                <Text style={[styles.primaryBubbleDetail, dark && { color: '#B2AAB9' }]}>{copy('AI-assisted matching')}</Text>
              </FloatingActionBubble>
              <FloatingActionBubble
                accessibilityLabel={`${t('home.offerCare')}, ${copy('Earn TreatCoins')}`}
                style={[styles.primaryBubble, dark && { backgroundColor: '#201B25', borderColor: '#47404D' }, { width: primaryBubbleSize, height: primaryBubbleSize }]}
                delay={420}
                disabled={checkingStatus}
                onPress={handleBecomeASitter}
              >
                <Icon name="heart-outline" size={29} color={dark ? '#9275F5' : '#087EA4'} />
                <Text style={[styles.primaryBubbleTitle, dark && { color: '#F3F7FB' }]}>{checkingStatus ? t('home.checking') : t('home.offerCare')}</Text>
                <Text style={[styles.primaryBubbleDetail, dark && { color: '#B2AAB9' }]}>{copy('Earn TreatCoins')}</Text>
              </FloatingActionBubble>
            </View>
          </View>
          <View style={styles.shortcutGrid}>
            {shortcuts.map((item, index) => (
              <FloatingActionBubble
                key={copy(item.title)}
                accessibilityLabel={`${copy(item.title)}. ${copy(item.detail)}`}
                style={[styles.shortcutBubble, dark && { backgroundColor: '#1C1921', borderColor: '#423A47' }, { width: shortcutBubbleSize, height: shortcutBubbleSize, backgroundColor: dark ? '#1C1921' : item.bg }]}
                delay={index * 180}
                onPress={item.press}
              >
                <Icon name={item.icon} size={24} color={dark ? '#9275F5' : item.color} />
                <Text style={[styles.shortcutTitle, dark && { color: '#F3F7FB' }]} numberOfLines={2}>{copy(item.title)}</Text>
                <Text style={[styles.shortcutDetail, dark && { color: '#B2AAB9' }]} numberOfLines={2}>{copy(item.detail)}</Text>
              </FloatingActionBubble>
            ))}
          </View>

        </ScrollView>

        {/* Approved Modal */}
        <ProfileVerifiedModal
          visible={showApprovedModal}
          onNext={handleApprovedModalNext}
          title="Application Approved!"
          description="Congratulations! Your sitter application has been approved. You can now start accepting bookings!"
          buttonText="Go to Dashboard"
          iconType="success"
        />

        {/* Rejected Modal */}
        <ProfileVerifiedModal
          visible={showRejectedModal}
          onNext={handleRejectedModalNext}
          title="Application Rejected"
          description={rejectionReason}
          buttonText="Update Profile"
          iconType="error"
        />

        {/* Pending Modal */}
        <ProfileVerifiedModal
          visible={showPendingModal}
          onNext={handlePendingModalNext}
          title="Application Pending"
          description="Your sitter application is currently under review. We'll notify you once it's been processed."
          buttonText="OK"
          iconType="pending"
        />

        <ReferralPromptModal
          visible={showReferralPrompt}
          onClose={() => setShowReferralPrompt(false)}
          onRedeemed={() => { wallet?.refresh?.(); }}
        />
      </View>
    </ScreenWrapper>
  );
}

const styles = StyleSheet.create({
  homeContent: { paddingHorizontal: 24, paddingBottom: 24 },
  barterCard: { marginBottom: 20 },
  matchingBadge: { position: 'absolute', left: '73%', top: -46, transform: [{ translateX: -32 }] },
  barterTitleRow: { flexDirection: 'row', alignItems: 'center', gap: 8, flexWrap: 'wrap', marginBottom: 12 },
  barterTitle: { fontSize: 22, fontWeight: '700', color: '#132F39' },
  balance: { flexDirection: 'row', gap: 6, alignItems: 'center', backgroundColor: '#FFF7DC', borderRadius: 22, padding: 10, minHeight: 44 },
  balanceText: { color: '#624A10', fontSize: 14, fontWeight: '700' },
  careActions: { flexDirection: 'row', justifyContent: 'center', alignItems: 'center', gap: 14, marginBottom: 20 },
  primaryBubble: { borderRadius: 999, borderWidth: 1, borderColor: '#BBDCE9', backgroundColor: '#EAF7FC', padding: 10, justifyContent: 'center', alignItems: 'center', gap: 4, shadowColor: '#1B647A', shadowOffset: { width: 0, height: 4 }, shadowOpacity: 0.10, shadowRadius: 9, elevation: 3 },
  primaryBubbleTitle: { fontSize: 14, color: '#173342', fontWeight: '700', textAlign: 'center' },
  primaryBubbleDetail: { fontSize: 9, color: '#486371', textAlign: 'center' },
  aiLine: { flexDirection: 'row', alignItems: 'center', gap: 6, paddingTop: 10, minHeight: 40 }, aiText: { fontSize: 12, color: '#285D6D', fontWeight: '600' },
  shortcutsTitle: { color: '#172E38', fontSize: 16, fontWeight: '700', marginBottom: 12 },
  shortcutGrid: { flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'space-between', rowGap: 14 },
  shortcutBubble: { borderRadius: 999, borderWidth: 1, borderColor: '#D4E7F0', paddingHorizontal: 5, paddingVertical: 8, justifyContent: 'center', alignItems: 'center', shadowColor: '#1B647A', shadowOffset: { width: 0, height: 3 }, shadowOpacity: 0.08, shadowRadius: 7, elevation: 2 },
  shortcutTitle: { fontSize: 11, fontWeight: '700', color: '#172E38', textAlign: 'center', marginTop: 3 },
  shortcutDetail: { fontSize: 8, color: '#3D5661', marginTop: 2, lineHeight: 10, textAlign: 'center' },
  smartTags: { flexDirection: 'row', alignItems: 'center', gap: 14, marginTop: 12, backgroundColor: '#EEF2FB', borderRadius: 18, padding: 18, minHeight: 80 },
  container: {
    flex: 1,
    backgroundColor: '#FFFFFF',
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 24,
    paddingTop: 20,
    paddingBottom: 14,
    gap: 10,
  },
  avatarContainer: {
    width: 45,
    height: 45,
    borderRadius: 37.5,
    backgroundColor: '#E2F3FB',
    justifyContent: 'center',
    alignItems: 'center',
    overflow: 'hidden',
  },
  avatarImage: {
    width: 45,
    height: 45,
    borderRadius: 37.5,
  },
  avatarPlaceholder: {
    width: 30,
    height: 30,
    borderRadius: 15,
    backgroundColor: '#087EA4',
  },
  headerTextContainer: {
    flex: 1,
    gap: 2,
  },
  bellButton: {
    width: 44,
    height: 44,
    borderRadius: 22,
    backgroundColor: '#F0F9FF',
    justifyContent: 'center',
    alignItems: 'center',
    position: 'relative',
  },
  bellBadge: {
    position: 'absolute',
    top: 4,
    right: 4,
    minWidth: 18,
    height: 18,
    borderRadius: 9,
    backgroundColor: '#D93025',
    paddingHorizontal: 4,
    justifyContent: 'center',
    alignItems: 'center',
    borderWidth: 2,
    borderColor: '#FFFFFF',
  },
  bellBadgeText: {
    color: '#FFFFFF',
    fontSize: 10,
    fontFamily: 'Poppins',
    fontWeight: '700',
    lineHeight: 12,
  },
  welcomeText: {
    color: '#344D58',
    fontSize: 14,
    fontFamily: 'Poppins',
    fontWeight: '500',
    lineHeight: 24.8,
  },
  emailText: {
    color: '#142D38',
    fontSize: 24,
    fontFamily: 'Avenir LT Std',
    fontWeight: '600',
    lineHeight: 32,
    letterSpacing: 0.65,
  },
  exploreHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 24,
    marginTop: 15,
    gap: 3.64,
  },
  exploreText: {
    color: 'rgba(0, 0, 0, 0.90)',
    fontSize: 12.72,
    fontFamily: 'Poppins',
    fontWeight: '500',
  },
  gridContainer: {
    paddingHorizontal: 24,
    marginTop: 20,
  },
  row: {
    flexDirection: 'row',
    gap: 12,
    marginBottom: 12,
  },
  actionCard: {
    flex: 1,
    height: 116,
    padding: 12,
    backgroundColor: '#FFFFFF',
    borderRadius: 12,
    borderWidth: 1,
    borderColor: '#F4F4F4',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 8 },
    shadowOpacity: 0.1,
    shadowRadius: 20,
    elevation: 1,
  },
  halfCard: {
    flex: 0,
    width: '48%',
  },
  cardContent: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    gap: 10,
  },
  iconWrapper: {
    padding: 9,
    borderRadius: 72,
    justifyContent: 'center',
    alignItems: 'center',
  },
  actionLabel: {
    color: '#0D0D12',
    fontSize: 12,
    fontFamily: 'Poppins',
    fontWeight: '500',
    lineHeight: 18.6,
    textAlign: 'center',
  },
});


