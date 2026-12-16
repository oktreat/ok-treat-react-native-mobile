import { copy, useCopyUpdates } from '../../i18n/copy';
import { View, Text, StyleSheet, ScrollView, TouchableOpacity, Switch, Image, Linking, Alert } from 'react-native';
import { useState, useCallback } from 'react';
import { useSelector } from 'react-redux';
import { useFocusEffect } from '@react-navigation/native';
import ScreenWrapper from '../../components/ScreenWrapper';
import ProfileVerifiedModal from '../../components/ProfileVerifiedModal';
import api from '../../config/api';
import { markSitterApprovalSeen } from '../../services/sitterService';
import { useRemoteConfig } from '../../hooks/useRemoteConfig';
import { useRevenueFlags } from '../../hooks/useRevenueFlags';
import {
  UserCircleIcon,
  PawIcon,
  ScannerIcon,
  CreditCardIcon,
  SettingsIcon,
  StoreIcon,
  HeadphonesIcon,
  OrderApproveIcon,
} from '../../assets';

export default function MoreScreen({ navigation }) {
  useCopyUpdates();
  const { user } = useSelector(state => state.auth);
  // Admin-editable remote config (store links, Amazon "buy more tags" URL).
  const { amazonTagsUrl } = useRemoteConfig();
  const { plusMembership } = useRevenueFlags();
  const [isSitterMode, setIsSitterMode] = useState(false);
  const [sitterStatus, setSitterStatus] = useState(null);
  const [hasSitterProfile, setHasSitterProfile] = useState(false);
  const [approvalSeen, setApprovalSeen] = useState(false);
  const [showApprovedModal, setShowApprovedModal] = useState(false);
  const [showPendingModal, setShowPendingModal] = useState(false);
  const [showRejectedModal, setShowRejectedModal] = useState(false);
  const [rejectionReason, setRejectionReason] = useState('');

  // Check sitter status on every screen focus
  useFocusEffect(
    useCallback(() => {
      setIsSitterMode(false); // This screen belongs to owner navigation.
      const checkSitterStatus = async () => {
        try {
          const response = await api.get('/sitter/status');
          if (response.data?.success) {
            // Backend wraps as { success, data: { sitter, hasSitterProfile } } —
            // fall back to a flat shape just in case the wrapper changes.
            const payload = response.data?.data || response.data || {};
            const { sitter, hasSitterProfile: hasProfile } = payload;
            setHasSitterProfile(hasProfile);
            setSitterStatus(sitter?.approvalStatus || null);
            setApprovalSeen(!!sitter?.approvalSeen);
            // Only keep sitter mode on if approved and was previously on
            if (!sitter || sitter.approvalStatus !== 'APPROVED') {
              setIsSitterMode(false);
            }
          }
        } catch (e) {
          // Not a sitter yet
          setHasSitterProfile(false);
          setSitterStatus(null);
          setIsSitterMode(false);
        }
      };
      checkSitterStatus();
    }, [])
  );

  const handleSitterModeToggle = async (value) => {
    if (value) {
      if (sitterStatus === 'APPROVED') {
        if (approvalSeen) {
          setIsSitterMode(true);
          navigation.navigate('SitterTabs');
        } else {
          setShowApprovedModal(true);
        }
      } else if (sitterStatus === 'PENDING') {
        setShowPendingModal(true);
      } else if (sitterStatus === 'REJECTED') {
        setRejectionReason('Your sitter application was not approved. Please contact support for details.');
        setShowRejectedModal(true);
      } else {
        // No sitter profile yet — always start at the intro, which re-checks
        // identity verification (mode-aware) and forwards to ProfileSetup only
        // if verified in the CURRENT Identity mode (don't trust a cached flag).
        navigation.navigate('BecomeASitterIntro');
      }
    } else {
      setIsSitterMode(false);
    }
  };

  const handleApprovedModalNext = async () => {
    setShowApprovedModal(false);
    await markSitterApprovalSeen();
    setApprovalSeen(true);
    setIsSitterMode(true);
    navigation.navigate('SitterTabs');
  };

  const handlePendingModalNext = () => {
    setShowPendingModal(false);
  };

  const handleRejectedModalNext = () => {
    setShowRejectedModal(false);
    navigation.navigate('ProfileSetup');
  };

  // "Buy More Tags" — opens the admin-configured Amazon URL. When the admin
  // hasn't set a URL yet (amazonTagsUrl is empty), the feature isn't live, so
  // we tell the user it's on the way instead of opening a dead link.
  const handleBuyTags = async () => {
    const url = (amazonTagsUrl || '').trim();
    if (!url) {
      Alert.alert(copy("Coming soon"), copy("Buying more tags in the app is under development. Check back soon!"));
      return;
    }
    try {
      const supported = await Linking.canOpenURL(url);
      if (supported) {
        await Linking.openURL(url);
      } else {
        Alert.alert(copy("Coming soon"), copy("Buying more tags in the app is under development. Check back soon!"));
      }
    } catch (e) {
      Alert.alert(copy("Coming soon"), copy("Buying more tags in the app is under development. Check back soon!"));
    }
  };

  const menuItems = [
    { 
      title: 'Profile', 
      screen: 'ProfileView',
      component: UserCircleIcon 
    },
    {
      title: 'Your Pet',
      screen: 'PetList',
      component: PawIcon
    },
    {
      title: 'Ask AiVet',
      screen: 'AiVet',
      component: PawIcon,
    },
    // Tester comment 5 (round 5): wanted My Bookings accessible from the
    // More tab in addition to the Home grid card. Grouped here with the
    // other "things I own/manage" rows.
    {
      title: 'My Bookings',
      screen: 'Bookings',
      component: OrderApproveIcon,
    },
    {
      title: 'My Requests',
      screen: 'OpenRequests',
      component: PawIcon
    },
    {
      title: 'Your Latest Scans',
      screen: 'Scans',
      component: ScannerIcon
    },
    {
      title: 'Buy More Tags',
      component: StoreIcon,
      onPress: handleBuyTags,
    },
    {
      title: 'Earn TreatCoins',
      screen: 'ShopCoins',
      component: CreditCardIcon
    },
    // Plus membership: hidden until the plusMembership flag is enabled.
    ...(plusMembership.enabled ? [{
      title: 'OkTreat Plus',
      screen: 'PlusMembership',
      component: CreditCardIcon
    }] : []),
    {
      title: 'Invite Friends',
      screen: 'InviteFriends',
      component: CreditCardIcon
    },
    { 
      title: 'Transaction History', 
      screen: 'TransactionHistory',
      component: CreditCardIcon 
    },
    {
      title: 'Settings',
      screen: 'Settings',
      component: SettingsIcon
    },
    {
      title: 'Notification Preferences',
      screen: 'NotificationPreferences',
      component: SettingsIcon
    },
    { 
      title: 'Wallet',
      screen: 'PaymentMethods',
      component: StoreIcon 
    },
    {
      title: 'Help & Support',
      screen: 'HelpSupport',
      component: HeadphonesIcon
    },
    // Dev-only diagnostic screens. The __DEV__ guard ensures these never
    // ship to production builds. The `isDev` flag drives a visible "DEV"
    // pill in the menu so testers don't mistake them for real features.
    ...(__DEV__ ? [
      {
        title: 'Test Cloudinary Upload',
        screen: 'CloudinaryTest',
        component: CreditCardIcon,
        isDev: true,
      },
      {
        title: 'Test Server Connection',
        screen: 'ConnectionTest',
        component: SettingsIcon,
        isDev: true,
      },
      {
        title: 'Test Network',
        screen: 'NetworkTest',
        component: SettingsIcon,
        isDev: true,
      },
    ] : []),
  ];

  const handleMenuPress = (screen) => {
    if (!screen) return;
    // PetList lives inside the Pets tab stack, not at the root. Calling
    // navigate('PetList') from the More tab stack doesn't resolve. Use
    // nested navigation to hop tabs first.
    if (screen === 'PetList') {
      navigation.navigate('MainTabs', { screen: 'Pets', params: { screen: 'PetList' } });
      return;
    }
    navigation.navigate(screen);
  };

  return (
    <ScreenWrapper>
      <ScrollView style={styles.container} showsVerticalScrollIndicator={false}>
        {/* Header Section */}
        <View style={styles.header}>
          <View style={styles.iconContainer}>
            {user?.avatarUrl ? (
              // key={url} forces remount when the avatar changes — RN <Image>
              // caches by URI and would otherwise keep showing the old photo.
              <Image
                key={user.avatarUrl}
                source={{ uri: user.avatarUrl }}
                style={styles.profileImage}
                resizeMode="cover"
              />
            ) : (
              <Image
                source={require('../../assets/images/Pet_default_image.png')}
                style={styles.profileImage}
                resizeMode="cover"
              />
            )}
          </View>
          <View style={styles.headerTextContainer}>
            <Text style={styles.headerTitle}>{copy("More")}</Text>
            <Text style={styles.headerSubtitle}>{copy("You can manage your preferences")}</Text>
          </View>
        </View>

        {/* Content Section */}
        <View style={styles.content}>
          {/* Sitter Mode Toggle */}
          <View style={styles.toggleRow}>
            <View style={styles.toggleLeft}>
              <Text style={styles.toggleLabel}>{copy("Sitter mode")}</Text>
              {sitterStatus === 'PENDING' && (
                <Text style={styles.toggleStatus}>{copy("Application pending review")}</Text>
              )}
              {sitterStatus === 'REJECTED' && (
                <Text style={[styles.toggleStatus, { color: '#FF3B30' }]}>{copy("Application not approved")}</Text>
              )}
              {!hasSitterProfile && !sitterStatus && (
                <Text style={styles.toggleStatus}>{copy("Become a sitter to earn")}</Text>
              )}
            </View>
            <Switch
              value={isSitterMode}
              onValueChange={handleSitterModeToggle}
              trackColor={{ false: '#E5E5E5', true: '#087EA4' }}
              thumbColor="#FFFFFF"
              ios_backgroundColor="#E5E5E5"
            />
          </View>

          {/* Menu Items */}
          <View style={styles.menuContainer}>
            {menuItems.map((item, index) => {
              const IconComponent = item.component;
              return (
                <TouchableOpacity
                  key={index}
                  style={styles.menuItem}
                  onPress={() => (item.onPress ? item.onPress() : handleMenuPress(item.screen))}
                  activeOpacity={0.7}
                >
                  <View style={styles.menuItemLeft}>
                    <View style={styles.menuIconContainer}>
                      <IconComponent width={24} height={24} fill="#32A6D8" />
                    </View>
                    <Text style={styles.menuTitle}>{copy(item.title)}</Text>
                    {item.isDev && (
                      <View style={styles.devPill}>
                        <Text style={styles.devPillText}>{copy("DEV")}</Text>
                      </View>
                    )}
                  </View>
                  {/* <Icon name="chevron-forward" size={24} color="#E2F3FB" /> */}
                </TouchableOpacity>
              );
            })}
          </View>
        </View>
      </ScrollView>

      {/* Approved Modal */}
      <ProfileVerifiedModal
        visible={showApprovedModal}
        onNext={handleApprovedModalNext}
        title={copy("Application Approved!")}
        description={copy("Congratulations! Your sitter application has been approved. You can now start accepting bookings!")}
        buttonText={copy("Go to Dashboard")}
        iconType="success"
      />

      {/* Rejected Modal */}
      <ProfileVerifiedModal
        visible={showRejectedModal}
        onNext={handleRejectedModalNext}
        title={copy("Application Rejected")}
        description={copy(rejectionReason)}
        buttonText={copy("Update Profile")}
        iconType="error"
      />

      {/* Pending Modal */}
      <ProfileVerifiedModal
        visible={showPendingModal}
        onNext={handlePendingModalNext}
        title={copy("Application Pending")}
        description={copy("Your sitter application is currently under review. We'll notify you once it's been processed.")}
        buttonText={copy("OK")}
        iconType="pending"
      />
    </ScreenWrapper>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#FFFFFF',
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    paddingHorizontal: 24,
    paddingTop: 10,
    paddingBottom: 5,
  },
  iconContainer: {
    width: 45,
    height: 45,
    backgroundColor: '#E2F3FB',
    borderRadius: 37.5,
    justifyContent: 'center',
    alignItems: 'center',
    overflow: 'hidden',
  },
  profileImage: {
    width: 45,
    height: 45,
    borderRadius: 37.5,
  },
  headerTextContainer: {
    flex: 1,
    gap: 2,
  },
  headerTitle: {
    color: '#087EA4',
    fontSize: 20,
    fontFamily: 'Poppins',
    fontWeight: '700',
    lineHeight: 28,
  },
  headerSubtitle: {
    color: '#5D6165',
    fontSize: 13,
    fontFamily: 'Avenir LT Std',
    fontWeight: '600',
    lineHeight: 22,
    letterSpacing: 0.65,
  },
  content: {
    paddingHorizontal: 24,
    paddingTop: 5,
    gap: 22,
  },
  toggleRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 0,
  },
  toggleLeft: {
    flex: 1,
    gap: 2,
  },
  toggleLabel: {
    color: 'rgba(0, 0, 0, 0.90)',
    fontSize: 14,
    fontFamily: 'Poppins',
    fontWeight: '500',
  },
  toggleStatus: {
    color: '#F59E0B',
    fontSize: 11,
    fontFamily: 'Avenir LT Std',
    fontWeight: '600',
  },
  menuContainer: {
    gap: 12,
  },
  menuItem: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    padding: 12,
    backgroundColor: '#FFFFFF',
    shadowColor: '#000000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.1,
    shadowRadius: 8,
    elevation: 1,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: '#F0F0F0',
  },
  menuItemLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  menuIconContainer: {
    width: 30,
    height: 30,
    justifyContent: 'center',
    alignItems: 'center',
  },
  menuTitle: {
    color: '#0D0D12',
    fontSize: 12,
    fontFamily: 'Poppins',
    fontWeight: '500',
    lineHeight: 18.6,
  },
  devPill: {
    backgroundColor: '#F59E0B',
    paddingHorizontal: 6,
    paddingVertical: 2,
    borderRadius: 4,
    marginLeft: 4,
  },
  devPillText: {
    color: '#FFFFFF',
    fontSize: 9,
    fontFamily: 'Poppins',
    fontWeight: '700',
    letterSpacing: 0.5,
  },
});

