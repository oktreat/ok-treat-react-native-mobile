import { useCallback, useEffect, useMemo, useState } from 'react';
import {
  ActivityIndicator, Alert, Modal, Platform, Pressable, RefreshControl,
  ScrollView, StyleSheet, Text, TextInput, TouchableOpacity, View
} from 'react-native';
import DateTimePicker from '@react-native-community/datetimepicker';
import MapView, { Circle, Marker } from 'react-native-maps';
import * as Location from 'expo-location';
import Icon from '@expo/vector-icons/Ionicons';
import {
  createPalsActivity, getPalsActivities, getPalsChatInvitation,
  getPalsMe, joinPalsActivity, respondPalsActivity
} from '../../services/palsActivityService';

const COLORS = { blue: '#32A6D8', pink: '#F38FB4', ink: '#20252B', muted: '#75808B', pale: '#F2FAFD', line: '#E6EDF1', green: '#279D79' };
const ACTIVITY_ICONS = { 'Dog walk': 'paw-outline', Coffee: 'cafe-outline', Meal: 'restaurant-outline', Sightseeing: 'camera-outline', 'Day trip': 'sunny-outline' };
const formatDay = (value) => new Date(value).toLocaleDateString(undefined, { weekday: 'short', month: 'short', day: 'numeric' });
const dateKey = (value) => {
  const d = new Date(value);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
};
const hash = (value) => Array.from(String(value || '')).reduce((n, char) => (n * 31 + char.charCodeAt(0)) >>> 0, 7);

export default function PalsActivitiesScreen({ navigation }) {
  const [me, setMe] = useState(null);
  const [activities, setActivities] = useState([]);
  const [hosted, setHosted] = useState([]);
  const [selectedTrip, setSelectedTrip] = useState(null);
  const [selectedActivity, setSelectedActivity] = useState(null);
  const [cityRegion, setCityRegion] = useState(null);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState('');
  const [createVisible, setCreateVisible] = useState(false);
  const [creating, setCreating] = useState(false);
  const [joiningId, setJoiningId] = useState(null);
  const [activityType, setActivityType] = useState('Coffee');
  const [activityDate, setActivityDate] = useState(new Date());
  const [meetingPlace, setMeetingPlace] = useState('');
  const [note, setNote] = useState('');
  const [datePickerVisible, setDatePickerVisible] = useState(false);

  const trips = useMemo(() => (me?.trips || []).filter((trip) => trip.active !== false), [me]);
  const visibleActivities = useMemo(() => {
    const chosen = selectedActivity ? activities.find((item) => item.id === selectedActivity.id) || selectedActivity : null;
    return activities.map((item) => ({ ...item, selected: item.id === chosen?.id }));
  }, [activities, selectedActivity]);

  const refresh = useCallback(async (isRefresh = false) => {
    if (isRefresh) setRefreshing(true); else setLoading(true);
    setError('');
    try {
      const profile = await getPalsMe();
      setMe(profile);
      const availableTrips = (profile.trips || []).filter((trip) => trip.active !== false);
      const activeTrip = availableTrips.find((trip) => trip.id === selectedTrip?.id) || availableTrips[0] || null;
      setSelectedTrip(activeTrip);
      if (!activeTrip) {
        setActivities([]);
        setHosted([]);
        return;
      }
      const result = await getPalsActivities(activeTrip.id);
      setActivities(result.activities || []);
      setHosted(result.hostedActivities || []);
    } catch (e) {
      setError(e.response?.data?.message || e.message || 'PALS activities could not be loaded.');
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, [selectedTrip?.id]);

  useEffect(() => { refresh(); }, [refresh]);

  useEffect(() => {
    let live = true;
    const destination = selectedTrip?.destination;
    if (!destination) { setCityRegion(null); return undefined; }
    Location.geocodeAsync(destination).then((matches) => {
      if (!live || !matches?.length) return;
      const { latitude, longitude } = matches[0];
      setCityRegion({ latitude, longitude, latitudeDelta: 0.12, longitudeDelta: 0.12 });
    }).catch(() => { if (live) setCityRegion(null); });
    return () => { live = false; };
  }, [selectedTrip?.destination]);

  useEffect(() => {
    if (!selectedTrip) return;
    const first = new Date(selectedTrip.startsOn);
    setActivityDate(first > new Date() ? first : new Date());
  }, [selectedTrip?.id]);

  const mapCoordinate = (item) => {
    if (!cityRegion) return null;
    const n = hash(item.id);
    const angle = (n % 360) * Math.PI / 180;
    const radius = 0.008 + ((n % 9) * 0.0015);
    return {
      latitude: cityRegion.latitude + Math.sin(angle) * radius,
      longitude: cityRegion.longitude + Math.cos(angle) * radius,
    };
  };

  const openCreate = () => {
    if (!me?.profile?.visible) {
      Alert.alert('Publish your PALS profile first', 'PALS activity posts require a published profile and a live identity check.');
      return;
    }
    if (!selectedTrip) {
      Alert.alert('Add a travel plan first', 'Create a PALS travel plan for this city before posting an activity.');
      return;
    }
    setActivityType(me.activities?.includes('Coffee') ? 'Coffee' : (me.activities?.[0] || 'Coffee'));
    setMeetingPlace('');
    setNote('');
    setCreateVisible(true);
  };

  const submitActivity = async () => {
    const place = meetingPlace.trim();
    if (place.length < 3) { Alert.alert('Add a public meeting place', 'Use a public venue such as a café, park entrance, or museum.'); return; }
    setCreating(true);
    try {
      await createPalsActivity({ tripId: selectedTrip.id, activity: activityType, activityDate: dateKey(activityDate), meetingPlace: place, note: note.trim() });
      setCreateVisible(false);
      await refresh(true);
      Alert.alert('Activity posted', 'Your activity is now on the city map.');
    } catch (e) {
      Alert.alert('Could not post activity', e.response?.data?.message || 'Please check your PALS profile, trip dates, and identity verification.');
    } finally { setCreating(false); }
  };

  const handleJoin = async (item) => {
    if (item.joinStatus === 'PENDING') return;
    if (!me?.profile?.visible) { Alert.alert('Publish your PALS profile first', 'You need a published PALS profile before joining.'); return; }
    setJoiningId(item.id);
    try {
      await joinPalsActivity(item.id);
      Alert.alert('Request sent', 'The activity host will review your request. Chat opens after they accept.');
      await refresh(true);
    } catch (e) {
      Alert.alert('Could not join', e.response?.data?.message || 'Add a matching travel plan for this city and date, then try again.');
    } finally { setJoiningId(null); }
  };

  const respond = async (activity, request, status) => {
    try {
      await respondPalsActivity(activity.id, request.id, status);
      await refresh(true);
      if (status === 'ACCEPTED') {
        const invitation = await getPalsChatInvitation(request.guestId, activity.activity, activity.destination);
        if (invitation) navigation.navigate('PalsChat', { invitationId: invitation.id, displayName: request.guest?.displayName || 'PALS member' });
      }
    } catch (e) { Alert.alert('Could not update request', e.response?.data?.message || 'Refresh and try again.'); }
  };

  const openChat = async (item) => {
    try {
      const invitation = await getPalsChatInvitation(item.host?.userId, item.activity, item.destination);
      if (!invitation) { Alert.alert('Chat is not open yet', 'Chat becomes available after the host accepts your join request.'); return; }
      navigation.navigate('PalsChat', { invitationId: invitation.id, displayName: item.host?.displayName || 'PALS member' });
    } catch (e) { Alert.alert('Chat unavailable', e.response?.data?.message || 'Please try again.'); }
  };

  const needsSetup = me && (!me.profile?.visible || !trips.length);
  const tripOptions = trips.map((trip) => (
    <TouchableOpacity key={trip.id} onPress={() => setSelectedTrip(trip)} style={[styles.tripChip, selectedTrip?.id === trip.id && styles.tripChipActive]}>
      <Text style={[styles.tripChipText, selectedTrip?.id === trip.id && styles.tripChipTextActive]}>{trip.destination}</Text>
      <Text style={[styles.tripDates, selectedTrip?.id === trip.id && styles.tripChipTextActive]}>{formatDay(trip.startsOn)} – {formatDay(trip.endsOn)}</Text>
    </TouchableOpacity>
  ));

  return (
    <View style={styles.screen}>
      <View style={styles.header}>
        <TouchableOpacity onPress={() => navigation.goBack()} style={styles.backButton} accessibilityLabel="Go back">
          <Icon name="chevron-back" size={23} color={COLORS.ink} />
        </TouchableOpacity>
        <View style={{ flex: 1 }}>
          <Text style={styles.title}>PALS activities</Text>
          <Text style={styles.subtitle}>Meet people and pets in your city</Text>
        </View>
        <TouchableOpacity onPress={openCreate} style={styles.createButton}>
          <Icon name="add" size={21} color="#FFFFFF" /><Text style={styles.createButtonText}>Create</Text>
        </TouchableOpacity>
      </View>

      {!!trips.length && <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.tripRow}>{tripOptions}</ScrollView>}

      {!!error && <TouchableOpacity onPress={() => refresh()} style={styles.errorBanner}><Icon name="alert-circle-outline" size={18} color="#A44444" /><Text style={styles.errorText}>{error}</Text></TouchableOpacity>}

      {loading ? <View style={styles.center}><ActivityIndicator color={COLORS.blue} size="large" /><Text style={styles.helper}>Loading PALS activities…</Text></View> :
      needsSetup ? (
        <View style={styles.setupCard}>
          <View style={styles.setupIcon}><Icon name="people-outline" color={COLORS.blue} size={32} /></View>
          <Text style={styles.setupTitle}>{!me?.profile?.visible ? 'Set up your PALS profile' : 'Add a PALS travel plan'}</Text>
          <Text style={styles.setupText}>{!me?.profile?.visible
            ? 'Publish your PALS profile and complete the live identity check to discover and post activities.'
            : 'Add a trip for the city and dates where you want to meet. Your exact live location is never shown.'}</Text>
          <Text style={styles.setupHint}>PALS stays inside OkTreat. Your map presence is approximate and city-level.</Text>
        </View>
      ) : (
        <ScrollView
          style={styles.content}
          refreshControl={<RefreshControl refreshing={refreshing} onRefresh={() => refresh(true)} tintColor={COLORS.blue} />}
          contentContainerStyle={styles.contentInner}
          showsVerticalScrollIndicator={false}
        >
          <View style={styles.privacyNotice}>
            <Icon name="shield-checkmark-outline" size={18} color={COLORS.green} />
            <Text style={styles.privacyText}>Pins are approximate within {selectedTrip?.destination}. Your live location is not shared.</Text>
          </View>

          <View style={styles.mapCard}>
            {cityRegion ? (
              <MapView style={styles.map} initialRegion={cityRegion} region={cityRegion} scrollEnabled={false} zoomEnabled={false} rotateEnabled={false} pitchEnabled={false}>
                <Circle center={cityRegion} radius={2500} strokeColor="#54AED533" fillColor="#54AED51A" />
                {visibleActivities.map((item) => {
                  const coordinate = mapCoordinate(item);
                  return coordinate ? <Marker key={item.id} coordinate={coordinate} onPress={() => setSelectedActivity(item)} tracksViewChanges={false}>
                    <View style={[styles.pin, item.selected && styles.pinSelected]}><Icon name={ACTIVITY_ICONS[item.activity] || 'calendar-outline'} size={16} color="#FFFFFF" /></View>
                  </Marker> : null;
                })}
              </MapView>
            ) : (
              <View style={[styles.map, styles.mapFallback]}>
                <Icon name="map-outline" size={35} color="#80BED8" />
                <Text style={styles.helper}>{activities.length ? 'Approximate city map is unavailable on this device.' : 'No activities posted for this trip yet.'}</Text>
              </View>
            )}
            <View style={styles.mapLabel}><Icon name="location-outline" size={15} color={COLORS.blue} /><Text style={styles.mapLabelText}>{selectedTrip?.destination} · City view</Text></View>
          </View>

          {!!hosted.flatMap((item) => item.requests || []).length && (
            <View style={styles.section}>
              <Text style={styles.sectionTitle}>Join requests for your activities</Text>
              {hosted.flatMap((item) => (item.requests || []).map((request) => ({ ...request, activityRecord: item }))).map((request) => (
                <View key={request.id} style={styles.requestCard}>
                  <View style={{ flex: 1 }}>
                    <Text style={styles.cardTitle}>{request.guest?.displayName || 'PALS member'} wants to join</Text>
                    <Text style={styles.cardMeta}>{request.activityRecord.activity} · {request.activityRecord.destination} · {formatDay(request.activityRecord.activityDate)}</Text>
                  </View>
                  <TouchableOpacity onPress={() => respond(request.activityRecord, request, 'DECLINED')} style={styles.declineButton}><Text style={styles.declineText}>Decline</Text></TouchableOpacity>
                  <TouchableOpacity onPress={() => respond(request.activityRecord, request, 'ACCEPTED')} style={styles.acceptButton}><Text style={styles.acceptText}>Accept</Text></TouchableOpacity>
                </View>
              ))}
            </View>
          )}

          <View style={styles.section}>
            <View style={styles.sectionHeading}><Text style={styles.sectionTitle}>Around {selectedTrip?.destination?.split(',')[0]}</Text><Text style={styles.count}>{activities.length}</Text></View>
            {!activities.length ? <View style={styles.emptyCard}><Icon name="sparkles-outline" size={27} color={COLORS.pink} /><Text style={styles.emptyTitle}>No activities yet</Text><Text style={styles.helper}>Create the first meetup for this city and trip.</Text></View> :
            activities.map((item) => (
              <TouchableOpacity key={item.id} activeOpacity={0.9} onPress={() => setSelectedActivity(item)} style={[styles.activityCard, item.selected && styles.activitySelected]}>
                <View style={styles.activityIcon}><Icon name={ACTIVITY_ICONS[item.activity] || 'calendar-outline'} size={21} color={COLORS.blue} /></View>
                <View style={{ flex: 1 }}>
                  <Text style={styles.cardTitle}>{item.activity}</Text>
                  <Text style={styles.cardMeta}>{formatDay(item.activityDate)} · {item.meetingPlace}</Text>
                  <Text style={styles.hostLine}>Hosted by {item.host?.displayName || 'PALS member'}{item.host?.identityVerified ? ' · Identity verified' : ''}</Text>
                  {!!item.note && <Text style={styles.note} numberOfLines={2}>{item.note}</Text>}
                  {item.joinStatus === 'ACCEPTED' ? (
                    <TouchableOpacity onPress={() => openChat(item)} style={styles.chatButton}><Icon name="chatbubble-ellipses-outline" size={16} color="#FFFFFF" /><Text style={styles.joinText}>Open chat</Text></TouchableOpacity>
                  ) : (
                    <TouchableOpacity onPress={() => handleJoin(item)} disabled={joiningId === item.id || item.joinStatus === 'PENDING'} style={[styles.joinButton, item.joinStatus === 'PENDING' && styles.pendingButton]}>
                      {joiningId === item.id ? <ActivityIndicator color="#FFFFFF" size="small" /> :
                        <Text style={styles.joinText}>{item.joinStatus === 'PENDING' ? 'Request sent' : 'Join activity'}</Text>}
                    </TouchableOpacity>
                  )}
                </View>
              </TouchableOpacity>
            ))}
          </View>
        </ScrollView>
      )}

      <Modal visible={createVisible} animationType="slide" presentationStyle="pageSheet" onRequestClose={() => setCreateVisible(false)}>
        <View style={styles.modalRoot}>
          <View style={styles.modalHeader}>
            <TouchableOpacity onPress={() => setCreateVisible(false)}><Text style={styles.cancelText}>Cancel</Text></TouchableOpacity>
            <Text style={styles.modalTitle}>Create an activity</Text>
            <TouchableOpacity onPress={submitActivity} disabled={creating}><Text style={[styles.saveText, creating && { opacity: 0.5 }]}>{creating ? 'Posting…' : 'Post'}</Text></TouchableOpacity>
          </View>
          <ScrollView contentContainerStyle={styles.form}>
            <Text style={styles.formLabel}>Your city</Text><View style={styles.cityField}><Icon name="location-outline" color={COLORS.blue} size={18} /><Text style={styles.cityText}>{selectedTrip?.destination}</Text></View>
            <Text style={styles.formLabel}>Activity</Text>
            <View style={styles.typeGrid}>{(me?.activities || Object.keys(ACTIVITY_ICONS)).map((type) => (
              <TouchableOpacity key={type} onPress={() => setActivityType(type)} style={[styles.typeOption, activityType === type && styles.typeOptionActive]}>
                <Icon name={ACTIVITY_ICONS[type] || 'calendar-outline'} size={17} color={activityType === type ? '#FFFFFF' : COLORS.blue} /><Text style={[styles.typeText, activityType === type && styles.typeTextActive]}>{type}</Text>
              </TouchableOpacity>
            ))}</View>
            <Text style={styles.formLabel}>Date</Text>
            <TouchableOpacity onPress={() => setDatePickerVisible(true)} style={styles.input}><Icon name="calendar-outline" color={COLORS.blue} size={18} /><Text style={styles.inputText}>{formatDay(activityDate)}</Text></TouchableOpacity>
            {datePickerVisible && <DateTimePicker value={activityDate} mode="date" minimumDate={new Date(selectedTrip?.startsOn || Date.now())} maximumDate={new Date(selectedTrip?.endsOn || Date.now())} onChange={(event, date) => { if (Platform.OS !== 'ios') setDatePickerVisible(false); if (date) setActivityDate(date); }} />}
            <Text style={styles.formLabel}>Public meeting place</Text>
            <TextInput value={meetingPlace} onChangeText={setMeetingPlace} placeholder="For example, Central Park main entrance" placeholderTextColor="#9AA4AC" style={styles.textInput} maxLength={100} />
            <Text style={styles.formHint}>Choose a public venue. Your home address and live location are never displayed.</Text>
            <Text style={styles.formLabel}>Note (optional)</Text>
            <TextInput value={note} onChangeText={setNote} placeholder="Share a little about the plan" placeholderTextColor="#9AA4AC" style={[styles.textInput, styles.noteInput]} multiline maxLength={300} />
          </ScrollView>
        </View>
      </Modal>
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: '#F8FBFC' },
  header: { flexDirection: 'row', alignItems: 'center', paddingTop: 48, paddingHorizontal: 18, paddingBottom: 14, backgroundColor: '#FFFFFF', gap: 10 },
  backButton: { width: 38, height: 38, borderRadius: 19, backgroundColor: '#F4F8FA', alignItems: 'center', justifyContent: 'center' },
  title: { fontSize: 20, fontWeight: '700', color: COLORS.ink },
  subtitle: { fontSize: 12, color: COLORS.muted, marginTop: 2 },
  createButton: { flexDirection: 'row', alignItems: 'center', gap: 3, backgroundColor: COLORS.blue, paddingHorizontal: 13, paddingVertical: 10, borderRadius: 20 },
  createButtonText: { color: '#FFFFFF', fontWeight: '700', fontSize: 13 },
  tripRow: { paddingHorizontal: 16, paddingVertical: 10, gap: 8, backgroundColor: '#FFFFFF' },
  tripChip: { paddingHorizontal: 13, paddingVertical: 8, borderRadius: 13, borderWidth: 1, borderColor: COLORS.line, minWidth: 130 },
  tripChipActive: { backgroundColor: COLORS.blue, borderColor: COLORS.blue },
  tripChipText: { color: COLORS.ink, fontSize: 12, fontWeight: '700' },
  tripChipTextActive: { color: '#FFFFFF' },
  tripDates: { color: COLORS.muted, fontSize: 10, marginTop: 3 },
  content: { flex: 1 },
  contentInner: { paddingBottom: 35 },
  center: { flex: 1, alignItems: 'center', justifyContent: 'center', gap: 12 },
  helper: { color: COLORS.muted, fontSize: 12, textAlign: 'center', lineHeight: 18 },
  errorBanner: { margin: 14, padding: 12, backgroundColor: '#FFF0F0', borderRadius: 12, flexDirection: 'row', gap: 8, alignItems: 'center' },
  errorText: { flex: 1, color: '#9B3E3E', fontSize: 12 },
  setupCard: { margin: 22, marginTop: 35, borderRadius: 20, padding: 23, alignItems: 'center', backgroundColor: '#FFFFFF', shadowColor: '#233848', shadowOpacity: 0.07, shadowRadius: 16, elevation: 2 },
  setupIcon: { width: 64, height: 64, borderRadius: 32, backgroundColor: COLORS.pale, alignItems: 'center', justifyContent: 'center', marginBottom: 15 },
  setupTitle: { fontSize: 18, fontWeight: '700', color: COLORS.ink, textAlign: 'center' },
  setupText: { fontSize: 13, color: COLORS.muted, textAlign: 'center', lineHeight: 20, marginTop: 9 },
  setupHint: { fontSize: 11, color: COLORS.green, textAlign: 'center', marginTop: 14 },
  privacyNotice: { marginHorizontal: 16, marginTop: 14, marginBottom: 10, padding: 10, borderRadius: 12, backgroundColor: '#EAF7F1', flexDirection: 'row', alignItems: 'center', gap: 8 },
  privacyText: { flex: 1, color: '#36715E', fontSize: 11, lineHeight: 16 },
  mapCard: { marginHorizontal: 16, height: 220, borderRadius: 18, overflow: 'hidden', backgroundColor: '#EAF3F7' },
  map: { width: '100%', height: '100%' },
  mapFallback: { alignItems: 'center', justifyContent: 'center', gap: 9, padding: 25 },
  mapLabel: { position: 'absolute', top: 12, left: 12, borderRadius: 16, backgroundColor: '#FFFFFF', paddingHorizontal: 10, paddingVertical: 7, flexDirection: 'row', alignItems: 'center', gap: 4 },
  mapLabelText: { color: COLORS.ink, fontWeight: '700', fontSize: 11 },
  pin: { width: 32, height: 32, borderRadius: 17, backgroundColor: COLORS.pink, borderColor: '#FFFFFF', borderWidth: 2, alignItems: 'center', justifyContent: 'center', elevation: 3 },
  pinSelected: { backgroundColor: COLORS.blue, transform: [{ scale: 1.15 }] },
  section: { marginTop: 20, paddingHorizontal: 16 },
  sectionHeading: { flexDirection: 'row', alignItems: 'center', gap: 9, marginBottom: 10 },
  sectionTitle: { flex: 1, color: COLORS.ink, fontWeight: '700', fontSize: 16 },
  count: { minWidth: 24, height: 24, borderRadius: 12, textAlign: 'center', overflow: 'hidden', paddingTop: 4, backgroundColor: '#E8F6FC', color: COLORS.blue, fontSize: 11, fontWeight: '700' },
  requestCard: { borderRadius: 14, borderWidth: 1, borderColor: COLORS.line, backgroundColor: '#FFFFFF', padding: 13, marginBottom: 9, flexDirection: 'row', alignItems: 'center', gap: 7 },
  cardTitle: { color: COLORS.ink, fontWeight: '700', fontSize: 14 },
  cardMeta: { color: COLORS.muted, fontSize: 11, lineHeight: 17, marginTop: 4 },
  acceptButton: { backgroundColor: COLORS.green, borderRadius: 10, paddingHorizontal: 10, paddingVertical: 8 },
  acceptText: { color: '#FFFFFF', fontWeight: '700', fontSize: 11 },
  declineButton: { borderRadius: 10, paddingHorizontal: 8, paddingVertical: 8 },
  declineText: { color: COLORS.muted, fontSize: 11, fontWeight: '600' },
  activityCard: { borderRadius: 16, padding: 14, backgroundColor: '#FFFFFF', borderColor: COLORS.line, borderWidth: 1, marginBottom: 10, flexDirection: 'row', gap: 11 },
  activitySelected: { borderColor: '#76C3E3', borderWidth: 1.5 },
  activityIcon: { height: 42, width: 42, borderRadius: 14, alignItems: 'center', justifyContent: 'center', backgroundColor: COLORS.pale },
  hostLine: { color: COLORS.muted, fontSize: 10, marginTop: 6 },
  note: { color: COLORS.ink, fontSize: 12, lineHeight: 17, marginTop: 8 },
  joinButton: { alignSelf: 'flex-start', minWidth: 104, alignItems: 'center', backgroundColor: COLORS.blue, borderRadius: 12, paddingHorizontal: 14, paddingVertical: 10, marginTop: 11 },
  pendingButton: { backgroundColor: '#A6B2BA' },
  chatButton: { alignSelf: 'flex-start', flexDirection: 'row', alignItems: 'center', gap: 6, backgroundColor: COLORS.green, borderRadius: 12, paddingHorizontal: 13, paddingVertical: 10, marginTop: 11 },
  joinText: { color: '#FFFFFF', fontSize: 12, fontWeight: '700' },
  emptyCard: { padding: 22, borderRadius: 16, alignItems: 'center', backgroundColor: '#FFFFFF', gap: 8 },
  emptyTitle: { fontWeight: '700', color: COLORS.ink, fontSize: 14 },
  modalRoot: { flex: 1, backgroundColor: '#FFFFFF' },
  modalHeader: { paddingTop: 20, paddingHorizontal: 18, paddingBottom: 15, borderBottomWidth: 1, borderColor: COLORS.line, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  modalTitle: { color: COLORS.ink, fontWeight: '700', fontSize: 16 },
  cancelText: { color: COLORS.muted, fontSize: 14 },
  saveText: { color: COLORS.blue, fontSize: 14, fontWeight: '700' },
  form: { padding: 20, paddingBottom: 45 },
  formLabel: { color: COLORS.ink, fontWeight: '700', fontSize: 13, marginTop: 17, marginBottom: 8 },
  cityField: { flexDirection: 'row', alignItems: 'center', gap: 8, backgroundColor: COLORS.pale, padding: 13, borderRadius: 12 },
  cityText: { color: COLORS.ink, fontWeight: '600', fontSize: 14 },
  typeGrid: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  typeOption: { borderWidth: 1, borderColor: COLORS.line, borderRadius: 18, paddingVertical: 9, paddingHorizontal: 12, flexDirection: 'row', alignItems: 'center', gap: 5 },
  typeOptionActive: { borderColor: COLORS.blue, backgroundColor: COLORS.blue },
  typeText: { color: COLORS.ink, fontSize: 11, fontWeight: '600' },
  typeTextActive: { color: '#FFFFFF' },
  input: { minHeight: 45, borderRadius: 12, padding: 12, borderWidth: 1, borderColor: COLORS.line, flexDirection: 'row', alignItems: 'center', gap: 9 },
  inputText: { color: COLORS.ink, fontSize: 13 },
  textInput: { minHeight: 45, borderRadius: 12, paddingHorizontal: 12, paddingVertical: 11, borderWidth: 1, borderColor: COLORS.line, color: COLORS.ink, fontSize: 13 },
  noteInput: { height: 90, textAlignVertical: 'top' },
  formHint: { color: COLORS.muted, fontSize: 11, lineHeight: 16, marginTop: 7 },
});
