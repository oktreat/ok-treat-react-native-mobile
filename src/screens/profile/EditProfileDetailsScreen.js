import { copy, useCopyUpdates } from '../../i18n/copy';
import { View, Text, StyleSheet, TouchableOpacity, Dimensions, ActivityIndicator, Image, TextInput } from 'react-native';
import { KeyboardAwareScrollView, KeyboardStickyView } from 'react-native-keyboard-controller';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useAppAlert } from '../../context/AlertContext';
import React, { useState } from 'react';
import { useSelector, useDispatch } from 'react-redux';
import AsyncStorage from '@react-native-async-storage/async-storage';
import Icon from '@expo/vector-icons/Ionicons';
import ScreenWrapper from '../../components/ScreenWrapper';
import { BackArrowIcon, ProfileImagePersonIcon, EditIcon, MyProfileIcon, EnvelopeIcon, } from '../../assets';
import { Button, Input } from '../../components';
import Dropdown from '../../components/Dropdown';
import ImagePickerButton from '../../components/ImagePickerButton';
import { uploadToCloudinary } from '../../services/cloudinaryService';
import { CLOUDINARY_FOLDERS } from '../../config/cloudinary';
import { API_ENDPOINTS } from '../../config/api';
import { setCredentials } from '../../store/slices/authSlice';
import { iosKeyboardDismissMode } from '../../utils/keyboard';
import PhoneInput from '../../components/PhoneInput';
import { parsePhone, toE164, isValidPhone, formatPhoneDisplay } from '../../utils/phone';

const { width } = Dimensions.get('window');

export default function EditProfileDetailsScreen({ navigation }) {
  useCopyUpdates();
  const alert = useAppAlert();
  const insets = useSafeAreaInsets();
  const { user, token } = useSelector(state => state.auth);
  const dispatch = useDispatch();
  
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  // Phone change: current stored E.164 + editable dial/national split.
  // The new number only replaces the old one after an SMS OTP sent to
  // the NEW number is verified (PHONE_CHANGE_REQUEST/VERIFY).
  const [currentPhone, setCurrentPhone] = useState('');
  const [currentPhoneDisplay, setCurrentPhoneDisplay] = useState('');
  const [phoneEditing, setPhoneEditing] = useState(false);
  const [phoneDial, setPhoneDial] = useState(() => parsePhone(user?.phone || '').dialCode);
  const [phoneNational, setPhoneNational] = useState(() => parsePhone(user?.phone || '').national);
  const [phoneOtpSentTo, setPhoneOtpSentTo] = useState('');
  const [phoneOtpCode, setPhoneOtpCode] = useState('');
  const [phoneBusy, setPhoneBusy] = useState(false);
  const [gender, setGender] = useState('Male');
  const [address, setAddress] = useState('');
  const [profilePhoto, setProfilePhoto] = useState(null);
  const [uploading, setUploading] = useState(false);
  const [saving, setSaving] = useState(false);
  const [loading, setLoading] = useState(true);

  // Fetch latest profile data on mount
  React.useEffect(() => {
    fetchProfile();
  }, []);

  const fetchProfile = async () => {
    try {
      setLoading(true);
      
      console.log('🔍 Fetching profile from:', API_ENDPOINTS.GET_PROFILE);
      
      const response = await fetch(API_ENDPOINTS.GET_PROFILE, {
        method: 'GET',
        headers: {
          'Authorization': `Bearer ${token}`,
        },
      });

      const data = await response.json();
      
      console.log('📊 Profile response:', JSON.stringify(data, null, 2));

      if (response.ok) {
        const userData = data.data.user;
        
        console.log('👤 User data:', {
          fullName: userData.fullName,
          email: userData.email,
          gender: userData.gender,
          address: userData.address,
          avatarUrl: userData.avatarUrl,
          phone: userData.phone,
        });
        
        // Update local state with fresh data
        setName(userData.fullName || '');
        setEmail(userData.email || '');
        setGender(userData.gender || 'Male');
        setAddress(userData.address || '');
        setProfilePhoto(userData.avatarUrl || null);
        
        console.log('✅ State updated - Address:', userData.address);
        
        // Split stored E.164 into country code + national for the
        // picker (e.g. +447418343382 -> +44 / 7418343382).
        if (userData.phone) {
          const parsed = parsePhone(userData.phone);
          setCurrentPhone(userData.phone);
          // Server phoneDisplay is the display source of truth
          // (never slice phone); local format is only a fallback
          // for older backends that do not send phoneDisplay.
          setCurrentPhoneDisplay(userData.phoneDisplay || formatPhoneDisplay(userData.phone));
          setPhoneDial(parsed.dialCode);
          setPhoneNational(parsed.national);
        } else {
          setPhoneEditing(true);
        }
        
        // Update Redux state with fresh data
        dispatch(setCredentials({
          user: userData,
          token,
        }));
        
        // Update AsyncStorage
        await AsyncStorage.setItem('user', JSON.stringify(userData));
      } else {
        console.error('❌ Failed to fetch profile:', data.message);
      }
    } catch (error) {
      console.error('❌ Fetch profile error:', error);
    } finally {
      setLoading(false);
    }
  };

  const handleImageSelected = async (imageUri) => {
    try {
      setUploading(true);

      // Upload to Cloudinary
      const result = await uploadToCloudinary(imageUri, CLOUDINARY_FOLDERS.USERS);

      // Update avatar on backend
      const response = await fetch(API_ENDPOINTS.UPDATE_AVATAR, {
        method: 'PATCH',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${token}`,
        },
        body: JSON.stringify({
          avatarUrl: result.url,
        }),
      });

      const data = await response.json();

      if (!response.ok) {
        throw new Error(data.message || 'Failed to update avatar');
      }

      setProfilePhoto(result.url);

      // Refetch the canonical user from /auth/profile so redux has every field
      // up-to-date (instead of spreading a potentially-stale closure-captured
      // `user`). This is what ProfileScreen displays on the front page.
      try {
        const fresh = await fetch(API_ENDPOINTS.GET_PROFILE, {
          method: 'GET',
          headers: { 'Authorization': `Bearer ${token}` },
        });
        const freshData = await fresh.json();
        const updatedUser = freshData?.data?.user;
        if (updatedUser) {
          dispatch(setCredentials({ user: updatedUser, token }));
          await AsyncStorage.setItem('user', JSON.stringify(updatedUser));
        } else {
          // Fall back to local merge if the refetch shape was unexpected
          dispatch(setCredentials({ user: { ...user, avatarUrl: result.url }, token }));
        }
      } catch (refetchErr) {
        // Refetch failed — at least update redux with the new avatar so the UI
        // still reflects the upload.
        dispatch(setCredentials({ user: { ...user, avatarUrl: result.url }, token }));
      }

      alert(copy("Success"), copy("Profile photo updated successfully!"), 'success');
    } catch (error) {
      console.error('Upload failed:', error);
      alert(copy("Upload Failed"), error.message || copy("Failed to upload image. Please try again."), 'error');
    } finally {
      setUploading(false);
    }
  };

  const newPhoneE164 = toE164(phoneDial, phoneNational);
  const currentE164 = currentPhone ? toE164(parsePhone(currentPhone).dialCode, parsePhone(currentPhone).national) : '';
  const phoneChanged = !!newPhoneE164 && newPhoneE164 !== currentE164;

  const phoneChangeError = (status, data, fallback) => {
    if (status === 404) return copy('Phone change is not available yet. Please try again later.');
    switch (data?.code) {
      case 'INVALID_PHONE': return copy('Please enter a valid phone number');
      case 'PHONE_UNCHANGED': return copy('That is already your current phone number');
      case 'PHONE_IN_USE': return copy('That phone number is already in use by another account');
      case 'OTP_RATE_LIMITED': return copy('Too many code requests. Please wait and try again.');
      case 'OTP_INVALID':
      case 'OTP_EXPIRED_OR_INVALID': return copy('Invalid or expired code. Please try again.');
      case 'OTP_ATTEMPTS_EXCEEDED': return copy('Too many attempts. Please request a new code.');
      case 'OTP_SEND_FAILED': return copy('Could not send the verification code. Please try again.');
      default: return data?.message || fallback;
    }
  };

  const handleSendPhoneOtp = async () => {
    if (!isValidPhone(phoneDial, phoneNational)) {
      alert(copy('Error'), copy('Please enter a valid phone number'), 'error');
      return;
    }
    if (!phoneChanged) {
      alert(copy('Error'), copy('That is already your current phone number'), 'error');
      return;
    }
    try {
      setPhoneBusy(true);
      const response = await fetch(API_ENDPOINTS.PHONE_CHANGE_REQUEST, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', 'Authorization': `Bearer ${token}` },
        body: JSON.stringify({ countryCode: phoneDial, nationalNumber: phoneNational }),
      });
      const data = await response.json().catch(() => ({}));
      if (!response.ok) throw new Error(phoneChangeError(response.status, data, 'Could not send the verification code. Please try again.'));
      // Keep data.phone verbatim for verify; display phoneDisplay.
      setPhoneOtpSentTo(data?.data?.phone || newPhoneE164);
      setPhoneOtpCode('');
      alert(copy('Code sent'), `${copy('We sent a verification code by SMS to')} ${data?.data?.phoneDisplay || formatPhoneDisplay(newPhoneE164)}`, 'success');
    } catch (error) {
      alert(copy('Error'), error.message || copy('Could not send the verification code. Please try again.'), 'error');
    } finally {
      setPhoneBusy(false);
    }
  };

  const handleVerifyPhoneOtp = async () => {
    const code = phoneOtpCode.replace(/[^0-9]/g, '');
    if (!phoneOtpSentTo || code.length !== 6) {
      alert(copy('Error'), copy('Please enter the verification code'), 'error');
      return;
    }
    try {
      setPhoneBusy(true);
      const response = await fetch(API_ENDPOINTS.PHONE_CHANGE_VERIFY, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', 'Authorization': `Bearer ${token}` },
        body: JSON.stringify({ phone: phoneOtpSentTo, code }),
      });
      const data = await response.json().catch(() => ({}));
      if (!response.ok) throw new Error(phoneChangeError(response.status, data, 'Invalid code. Please try again.'));
      const updatedUser = data?.data?.user;
      if (updatedUser) {
        dispatch(setCredentials({ user: updatedUser, token }));
        await AsyncStorage.setItem('user', JSON.stringify(updatedUser));
      }
      const parsed = parsePhone(updatedUser?.phone || phoneOtpSentTo);
      setCurrentPhone(updatedUser?.phone || phoneOtpSentTo);
      setCurrentPhoneDisplay(updatedUser?.phoneDisplay || formatPhoneDisplay(updatedUser?.phone || phoneOtpSentTo));
      setPhoneEditing(false);
      setPhoneDial(parsed.dialCode);
      setPhoneNational(parsed.national);
      setPhoneOtpSentTo('');
      setPhoneOtpCode('');
      alert(copy('Success'), copy('Phone number updated successfully!'), 'success');
    } catch (error) {
      alert(copy('Error'), error.message || copy('Invalid code. Please try again.'), 'error');
    } finally {
      setPhoneBusy(false);
    }
  };

  const handleBack = () => {
    navigation.goBack();
  };

  // Show loading state while fetching profile
  if (loading) {
    return (
      <ScreenWrapper noBottomTabs>
        <View style={[styles.container, styles.loadingContainer]}>
          <ActivityIndicator size="large" color="#32A6D8" />
          <Text style={styles.loadingText}>{copy("Loading profile...")}</Text>
        </View>
      </ScreenWrapper>
    );
  }

  const handleSave = async () => {
    if (!name.trim()) {
      alert(copy("Error"), copy("Name is required"), 'error');
      return;
    }

    try {
      setSaving(true);

      const response = await fetch(API_ENDPOINTS.UPDATE_PROFILE, {
        method: 'PUT',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${token}`,
        },
        body: JSON.stringify({
          fullName: name.trim(),
          gender,
          address: address.trim(),
        }),
      });

      const data = await response.json();

      if (!response.ok) {
        throw new Error(data.message || 'Failed to update profile');
      }

      // Update Redux state with new user data
      dispatch(setCredentials({
        user: data.data.user,
        token,
      }));

      // Update AsyncStorage
      await AsyncStorage.setItem('user', JSON.stringify(data.data.user));

      alert(copy("Success"), copy("Profile updated successfully!"), 'success', copy('OK'), () => navigation.goBack());
    } catch (error) {
      console.error('Save profile error:', error);
      alert(copy("Error"), error.message || copy("Failed to update profile. Please try again."), 'error');
    } finally {
      setSaving(false);
    }
  };

  return (
    <ScreenWrapper noBottomTabs>
      <View style={styles.container}>
        {/* Header */}
        <View style={styles.header}>
          <TouchableOpacity onPress={handleBack} style={styles.backButton}>
            <BackArrowIcon width={20} height={20} />
          </TouchableOpacity>
          <Text style={styles.headerTitle}>{copy("Edit Details")}</Text>
          <View style={styles.placeholder} />
        </View>

        <KeyboardAwareScrollView showsVerticalScrollIndicator={false} contentContainerStyle={styles.scrollContent} keyboardShouldPersistTaps="handled" keyboardDismissMode={iosKeyboardDismissMode} bottomOffset={24}>
          {/* Profile Section */}
          <ImagePickerButton onImageSelected={handleImageSelected}>
            <View style={styles.profileSection}>
              <View style={styles.profileImageSmall}>
                {uploading ? (
                  <View style={styles.uploadingContainer}>
                    <ActivityIndicator size="small" color="#32A6D8" />
                  </View>
                ) : profilePhoto ? (
                  <Image
                    key={profilePhoto}
                    source={{ uri: profilePhoto }}
                    style={styles.profileImageActual}
                  />
                ) : (
                  <Image source={ProfileImagePersonIcon} style={{ width: 60, height: 60, borderRadius: 30 }} resizeMode="cover" />
                )}
                <View style={styles.editBadge}>
                  <Icon name="camera" size={12} color="#FFF" />
                </View>
              </View>
              <View style={styles.profileInfo}>
                <Text style={styles.profileName}>{name}</Text>
                <Text style={styles.profileEmail}>{email}</Text>
              </View>
            </View>
          </ImagePickerButton>

          {/* Dotted Divider */}
          <View style={styles.dottedDivider}>
            {Array.from({ length: Math.floor((width - 30) / 8) }).map((_, i) => (
              <View key={i} style={styles.dot} />
            ))}
          </View>

          {/* Form Fields */}
          <View style={styles.formContainer}>
            {/* Name Field */}
            <View style={styles.fieldContainer}>
              <Text style={styles.fieldLabel}>{copy("Name")}<Text style={{ color: '#FF3B30' }}> *</Text></Text>
              <Input
                type="text"
                placeholder={copy("Enter your name")}
                value={name}
                onChangeText={setName}
                leftIcon={<MyProfileIcon width={20} height={20} />}
                rightIcon={<EditIcon width={16} height={16} fill="#D4D4D4" />}
                containerStyle={styles.inputField}
              />
            </View>

            {/* Email Field - Read Only */}
            <View style={styles.fieldContainer}>
              <Text style={styles.fieldLabel}>{copy("Email")}</Text>
              <Input
                type="email"
                placeholder={copy("Enter your email")}
                value={email}
                leftIcon={<EnvelopeIcon width={20} height={20} />}
                containerStyle={[styles.inputField, styles.disabledInput]}
                editable={false}
              />
              <Text style={styles.helperText}>{copy("Email cannot be changed")}</Text>
            </View>

            {/* Phone Number Field - changeable with SMS OTP to the new number */}
            <View style={styles.fieldContainer}>
              <Text style={styles.fieldLabel}>{copy("Phone Number")}</Text>
              {!phoneEditing && !!currentPhone ? (
                <View style={styles.phoneCurrentRow}>
                  <Text style={styles.phoneCurrentText}>{currentPhoneDisplay}</Text>
                  <TouchableOpacity style={styles.phoneAction} onPress={() => setPhoneEditing(true)}>
                    <Text style={styles.phoneActionText}>{copy("Change")}</Text>
                  </TouchableOpacity>
                </View>
              ) : (
              <>
              <PhoneInput
                value={phoneNational}
                onChangePhone={(text) => { setPhoneNational(text); setPhoneOtpSentTo(''); setPhoneOtpCode(''); }}
                countryCode={phoneDial}
                onChangeCountryCode={(dial) => { setPhoneDial(dial); setPhoneOtpSentTo(''); setPhoneOtpCode(''); }}
                placeholder={copy("Phone number")}
                containerStyle={styles.phoneInput}
                editable={!phoneBusy}
              />
              {!!currentPhone && (
                <Text style={styles.helperText}>{copy("Current")}: {currentPhoneDisplay}</Text>
              )}
              {phoneChanged && !phoneOtpSentTo && (
                <TouchableOpacity style={styles.phoneAction} onPress={handleSendPhoneOtp} disabled={phoneBusy}>
                  <Text style={styles.phoneActionText}>{phoneBusy ? copy("Sending...") : copy("Send verification code")}</Text>
                </TouchableOpacity>
              )}
              {!!phoneOtpSentTo && (
                <View style={styles.otpRow}>
                  <TextInput
                    style={styles.otpInput}
                    placeholder={copy("Verification code")}
                    placeholderTextColor="#B0B0B0"
                    value={phoneOtpCode}
                    onChangeText={(text) => setPhoneOtpCode(text.replace(/[^0-9]/g, '').slice(0, 6))}
                    keyboardType="number-pad"
                    maxLength={6}
                    editable={!phoneBusy}
                  />
                  <TouchableOpacity style={styles.phoneAction} onPress={handleVerifyPhoneOtp} disabled={phoneBusy}>
                    <Text style={styles.phoneActionText}>{phoneBusy ? copy("Verifying...") : copy("Verify & save phone")}</Text>
                  </TouchableOpacity>
                  <TouchableOpacity onPress={handleSendPhoneOtp} disabled={phoneBusy}>
                    <Text style={styles.resendText}>{copy("Resend code")}</Text>
                  </TouchableOpacity>
                </View>
              )}
              <Text style={styles.helperText}>{copy("Changing your phone needs a code sent by SMS to the new number.")}</Text>
              </>
              )}
            </View>

            {/* Gender Field */}
            <View style={styles.fieldContainer}>
              <Text style={styles.fieldLabel}>{copy("Gender")}</Text>
              <Dropdown
                placeholder={copy("Select gender")}
                value={gender}
                formatLabel={copy}
                onSelect={setGender}
                options={['Male', 'Female', 'Other']}
                rightIcon={<Icon name="chevron-down" size={20} color="#8D8E90" />}
                containerStyle={styles.dropdownContainer}
                textStyle={styles.dropdownText}
              />
            </View>

            {/* Address Field */}
            <View style={styles.fieldContainer}>
              <Text style={styles.fieldLabel}>{copy("Address")}</Text>
              <Input
                type="text"
                placeholder={copy("Enter your address")}
                value={address}
                onChangeText={setAddress}
                rightIcon={<EditIcon width={16} height={16} fill="#D4D4D4" />}
                containerStyle={styles.inputField}
              />
            </View>
          </View>
        </KeyboardAwareScrollView>

        {/* Save Button */}
        <KeyboardStickyView offset={{ closed: 0, opened: insets.bottom }}>
          <View style={styles.buttonContainer}>
            <Button
              title={saving ? copy("Saving...") : copy("Save")}
              onPress={handleSave}
              fullWidth
              size="medium"
              disabled={saving || uploading || !name.trim()}
            />
          </View>
        </KeyboardStickyView>
      </View>
    </ScreenWrapper>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#FFFFFF',
    borderRadius: 40,
    overflow: 'hidden',
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 24,
    paddingTop: 0,
    paddingBottom: 2,
  },
  backButton: {
    width: 40,
    height: 40,
    borderRadius: 999,
    justifyContent: 'center',
    alignItems: 'center',
  },
  headerTitle: {
    color: 'black',
    fontSize: 16,
    fontFamily: 'Poppins',
    fontWeight: '500',
    lineHeight: 24.8,
  },
  placeholder: {
    width: 40,
  },
  scrollContent: {
    paddingHorizontal: 15,
    paddingTop: 10,
    paddingBottom: 24,
  },
  profileSection: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 15,
    marginBottom: 10,
  },
  profileImageSmall: {
    width: 60,
    height: 60,
    borderRadius: 9999,
    position: 'relative',
  },
  profileImageActual: {
    width: '100%',
    height: '100%',
    resizeMode: 'cover',
    borderRadius: 9999,
  },
  uploadingContainer: {
    width: '100%',
    height: '100%',
    justifyContent: 'center',
    alignItems: 'center',
    backgroundColor: '#F5F5F5',
    borderRadius: 9999,
  },
  editBadge: {
    position: 'absolute',
    bottom: -2,
    right: -2,
    width: 20,
    height: 20,
    borderRadius: 10,
    backgroundColor: '#32A6D8',
    justifyContent: 'center',
    alignItems: 'center',
    borderWidth: 2,
    borderColor: '#FFF',
  },
  profileInfo: {
    flex: 1,
    gap: 4,
  },
  profileName: {
    color: '#040404',
    fontSize: 14,
    fontFamily: 'Poppins',
    fontWeight: '500',
    lineHeight: 19.6,
  },
  profileEmail: {
    color: '#8D8E90',
    fontSize: 12,
    fontFamily: 'Poppins',
    fontWeight: '400',
    lineHeight: 16.8,
  },
  dottedDivider: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 10,
    height: 1,
  },
  dot: {
    width: 4,
    height: 1,
    backgroundColor: '#EBEBEB',
    marginRight: 4,
  },
  formContainer: {
    gap: 20,
  },
  fieldContainer: {
    gap: 10,
  },
  fieldLabel: {
    color: '#040404',
    fontSize: 14,
    fontFamily: 'Poppins',
    fontWeight: '500',
    lineHeight: 19.6,
  },
  inputField: {
    height: 56,
    borderRadius: 16,
    borderWidth: 1,
    borderColor: '#EBEBEB',
    backgroundColor: '#FFFFFF',
    marginBottom: 0,
  },
  disabledInput: {
    opacity: 0.6,
    backgroundColor: '#F5F5F5',
  },
  phoneCurrentRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    height: 56,
    borderRadius: 16,
    borderWidth: 1,
    borderColor: '#EBEBEB',
    backgroundColor: '#FFFFFF',
    paddingHorizontal: 16,
  },
  phoneCurrentText: {
    color: '#040404',
    fontSize: 14,
    fontFamily: 'Poppins',
  },
  phoneInput: {
    height: 56,
    borderRadius: 16,
    borderWidth: 1,
    borderColor: '#EBEBEB',
    backgroundColor: '#FFFFFF',
    marginBottom: 0,
  },
  phoneAction: {
    alignSelf: 'flex-start',
    backgroundColor: '#32A6D8',
    borderRadius: 12,
    paddingHorizontal: 16,
    paddingVertical: 10,
  },
  phoneActionText: {
    color: '#FFFFFF',
    fontSize: 13,
    fontFamily: 'Poppins',
    fontWeight: '600',
  },
  otpRow: {
    gap: 10,
  },
  otpInput: {
    height: 52,
    borderRadius: 16,
    borderWidth: 1,
    borderColor: '#EBEBEB',
    backgroundColor: '#FFFFFF',
    paddingHorizontal: 16,
    fontSize: 16,
    letterSpacing: 4,
    color: '#040404',
  },
  resendText: {
    color: '#32A6D8',
    fontSize: 13,
    fontFamily: 'Poppins',
    fontWeight: '600',
  },
  helperText: {
    fontSize: 11,
    color: '#999',
    fontFamily: 'Avenir LT Std',
    marginTop: -5,
  },
  dropdownContainer: {
    height: 56,
    paddingHorizontal: 20,
    paddingVertical: 16,
    borderRadius: 16,
    borderWidth: 1,
    borderColor: '#EBEBEB',
    backgroundColor: '#FFFFFF',
    marginBottom: 0,
  },
  dropdownText: {
    color: '#8D8E90',
    fontSize: 12,
    fontFamily: 'Poppins',
    fontWeight: '400',
    lineHeight: 18,
  },
  buttonContainer: {
    paddingHorizontal: 24,
    paddingVertical: 16,
    backgroundColor: 'white',
  },
  loadingContainer: {
    justifyContent: 'center',
    alignItems: 'center',
  },
  loadingText: {
    marginTop: 12,
    fontSize: 14,
    color: '#666',
    fontFamily: 'Avenir LT Std',
  },
});

