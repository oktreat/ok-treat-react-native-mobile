import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  FlatList,
  Image,
  KeyboardAvoidingView,
  Modal,
  Platform,
  SafeAreaView,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from 'react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';
import Icon from '@expo/vector-icons/Ionicons';
import * as ImagePicker from 'expo-image-picker';
import { useDispatch, useSelector } from 'react-redux';
import { fetchPets } from '../../store/slices/petSlice';
import { useAppearance } from '../../context/AppearanceContext';
import ScreenWrapper from '../../components/ScreenWrapper';

const STORAGE_KEY = 'oktreat.community.preview.v1';
const SAMPLE_POSTS = [
  {
    id: 'sample-walk',
    author: 'Community example',
    identity: 'Milo 🐶',
    body: 'Milo found his new favourite walking trail today. Where do you and your pet love to go?',
    createdAt: 'Example post',
    likes: 8,
    comments: [{ id: 'sample-comment-1', author: 'Community example', body: 'That looks like a lovely day!' }],
    liked: false,
    sample: true,
  },
  {
    id: 'sample-nap',
    author: 'Community example',
    identity: 'A pet parent',
    body: 'A quiet afternoon, a warm blanket, and one very content cat. 🐾',
    createdAt: 'Example post',
    likes: 5,
    comments: [],
    liked: false,
    sample: true,
  },
];

const petLabel = pet => pet?.name || pet?.petName || pet?.pet?.name || 'My pet';
const petPhoto = pet => pet?.image || pet?.photo || pet?.photoUrl || pet?.imageUrl || pet?.profilePhoto || null;

function Avatar({ uri, label, size = 44, pet = false, dark = false }) {
  return (
    <View style={[styles.avatar, { width: size, height: size, borderRadius: size / 2 }, pet ? styles.petAvatar : null, dark && styles.avatarDark]}>
      {uri ? <Image source={{ uri }} style={{ width: size, height: size, borderRadius: size / 2 }} /> : <Text style={[styles.avatarText, { fontSize: Math.max(15, size * 0.38) }]}>{pet ? '🐾' : (label || 'O').trim().slice(0, 1).toUpperCase()}</Text>}
    </View>
  );
}

export default function CommunityFeedScreen({ navigation }) {
  const dispatch = useDispatch();
  const { dark } = useAppearance();
  const user = useSelector(state => state.auth.user);
  const pets = useSelector(state => state.pets?.pets || []);
  const [posts, setPosts] = useState(SAMPLE_POSTS);
  const [ready, setReady] = useState(false);
  const [composerOpen, setComposerOpen] = useState(false);
  const [commentPost, setCommentPost] = useState(null);
  const [draft, setDraft] = useState('');
  const [commentDraft, setCommentDraft] = useState('');
  const [selectedPetId, setSelectedPetId] = useState('');
  const [photo, setPhoto] = useState(null);
  const [saving, setSaving] = useState(false);
  const [filter, setFilter] = useState('All posts');

  useEffect(() => {
    dispatch(fetchPets());
    AsyncStorage.getItem(STORAGE_KEY)
      .then(value => {
        if (value) {
          const saved = JSON.parse(value);
          if (Array.isArray(saved)) setPosts([...saved, ...SAMPLE_POSTS]);
        }
      })
      .catch(() => {})
      .finally(() => setReady(true));
  }, [dispatch]);

  const personName = user?.fullName || user?.name || 'You';
  const selectedPet = useMemo(() => pets.find(pet => pet.id === selectedPetId) || null, [pets, selectedPetId]);
  const activeAuthor = selectedPet ? petLabel(selectedPet) : personName;
  const activeAvatar = selectedPet ? petPhoto(selectedPet) : user?.avatarUrl;

  const persist = useCallback(next => {
    setPosts(next);
    AsyncStorage.setItem(STORAGE_KEY, JSON.stringify(next.filter(post => !post.sample).slice(0, 30))).catch(() => {});
  }, []);

  const choosePhoto = async () => {
    const result = await ImagePicker.launchImageLibraryAsync({ mediaTypes: ['images'], quality: 0.72, allowsEditing: false });
    if (!result.canceled && result.assets?.[0]?.uri) setPhoto(result.assets[0].uri);
  };

  const publish = async () => {
    const body = draft.trim();
    if (!body && !photo) return;
    setSaving(true);
    const post = {
      id: `local-${Date.now()}`,
      author: personName,
      avatar: user?.avatarUrl || null,
      identity: selectedPet ? `${petLabel(selectedPet)}’s profile` : 'Personal profile',
      pet: selectedPet ? petLabel(selectedPet) : null,
      petAvatar: selectedPet ? petPhoto(selectedPet) : null,
      body,
      photo,
      createdAt: 'Just now',
      likes: 0,
      comments: [],
      liked: false,
      sample: false,
    };
    const next = [post, ...posts];
    persist(next);
    setDraft('');
    setPhoto(null);
    setSelectedPetId('');
    setComposerOpen(false);
    setSaving(false);
  };

  const toggleLike = postId => persist(posts.map(post => post.id === postId ? { ...post, liked: !post.liked, likes: Math.max(0, post.likes + (post.liked ? -1 : 1)) } : post));

  const addComment = () => {
    const body = commentDraft.trim();
    if (!body || !commentPost) return;
    persist(posts.map(post => post.id === commentPost.id ? { ...post, comments: [...post.comments, { id: `local-${Date.now()}`, author: personName, body }] } : post));
    setCommentDraft('');
    setCommentPost(current => current ? { ...current, comments: [...current.comments, { id: `local-${Date.now()}`, author: personName, body }] } : current);
  };

  const renderPost = ({ item }) => {
    const label = item.pet || item.identity || item.author;
    const avatar = item.pet ? item.petAvatar : item.avatar;
    return (
      <View style={[styles.postCard, dark && styles.cardDark]}>
        <View style={styles.postHeader}>
          <Avatar uri={avatar} label={label} pet={!!item.pet} dark={dark} />
          <View style={styles.postHeading}>
            <Text style={[styles.authorName, dark && styles.textLight]}>{label}</Text>
            <Text style={[styles.postMeta, dark && styles.mutedDark]}>{item.sample ? 'Sample post · TestFlight preview' : `Posted by ${item.author} · ${item.createdAt}`}</Text>
          </View>
          <TouchableOpacity accessibilityRole="button" accessibilityLabel="Post options" onPress={() => item.sample ? Alert.alert('Example post', 'This is sample content for the TestFlight preview.') : Alert.alert('Your post', 'This preview keeps posts on this device. You can remove this post from the preview.', [{ text: 'Cancel', style: 'cancel' }, { text: 'Delete post', style: 'destructive', onPress: () => persist(posts.filter(post => post.id !== item.id)) }])} style={styles.moreButton}>
            <Icon name="ellipsis-horizontal" size={21} color={dark ? '#D9D3DE' : '#687582'} />
          </TouchableOpacity>
        </View>
        {!!item.body && <Text style={[styles.postBody, dark && styles.textLight]}>{item.body}</Text>}
        {item.photo ? <Image source={{ uri: item.photo }} resizeMode="cover" style={styles.postPhoto} /> : item.sample ? <View style={[styles.samplePhoto, dark && styles.samplePhotoDark]}><Text style={styles.samplePaw}>🐾</Text><Text style={[styles.sampleCaption, dark && styles.mutedDark]}>A moment from the OkTreat community</Text></View> : null}
        <View style={styles.statsRow}>
          <Text style={[styles.statsText, dark && styles.mutedDark]}>{item.likes} {item.likes === 1 ? 'like' : 'likes'}</Text>
          <TouchableOpacity onPress={() => setCommentPost(item)}><Text style={[styles.statsText, dark && styles.mutedDark]}>{item.comments.length} {item.comments.length === 1 ? 'comment' : 'comments'}</Text></TouchableOpacity>
        </View>
        <View style={[styles.actionsRow, dark && styles.actionsDark]}>
          <TouchableOpacity accessibilityRole="button" accessibilityLabel={item.liked ? 'Unlike post' : 'Like post'} onPress={() => toggleLike(item.id)} style={styles.actionButton}>
            <Icon name={item.liked ? 'heart' : 'heart-outline'} size={20} color={item.liked ? '#E45C85' : (dark ? '#D9D3DE' : '#52616D')} />
            <Text style={[styles.actionText, item.liked && styles.likedText, dark && styles.textLight]}>Like</Text>
          </TouchableOpacity>
          <TouchableOpacity accessibilityRole="button" onPress={() => setCommentPost(item)} style={styles.actionButton}>
            <Icon name="chatbubble-outline" size={19} color={dark ? '#D9D3DE' : '#52616D'} />
            <Text style={[styles.actionText, dark && styles.textLight]}>Comment</Text>
          </TouchableOpacity>
        </View>
      </View>
    );
  };

  return (
    <ScreenWrapper>
      <SafeAreaView style={[styles.screen, dark && styles.screenDark]}>
        <View style={[styles.header, dark && styles.headerDark]}>
          <TouchableOpacity accessibilityRole="button" accessibilityLabel="Go back" onPress={() => navigation.goBack()} style={styles.backButton}><Icon name="chevron-back" size={28} color={dark ? '#F8F6FB' : '#16212A'} /></TouchableOpacity>
          <View style={{ flex: 1 }}><Text style={[styles.title, dark && styles.textLight]}>Community</Text><Text style={[styles.subtitle, dark && styles.mutedDark]}>Pets and their people, together</Text></View>
          <TouchableOpacity accessibilityRole="button" accessibilityLabel="Open PALS" onPress={() => navigation.navigate('Bonding')} style={styles.palsButton}><Icon name="people-outline" size={20} color="#087EA4" /><Text style={styles.palsButtonText}>PALS</Text></TouchableOpacity>
        </View>
        <View style={[styles.previewNotice, dark && styles.previewNoticeDark]}><Icon name="information-circle-outline" size={17} color={dark ? '#B9D6E2' : '#356172'} /><Text style={[styles.previewNoticeText, dark && styles.mutedDark]}>TestFlight preview: posts and reactions are saved on this device.</Text></View>
        <View style={[styles.filterRow, dark && styles.filterRowDark]}>
          {['All posts', 'My posts'].map(value => <TouchableOpacity key={value} onPress={() => setFilter(value)} style={[styles.filterPill, filter === value && styles.filterPillActive, dark && filter !== value && styles.filterPillDark]}><Text style={[styles.filterText, filter === value && styles.filterTextActive, dark && filter !== value && styles.mutedDark]}>{value}</Text></TouchableOpacity>)}
        </View>
        <TouchableOpacity accessibilityRole="button" onPress={() => setComposerOpen(true)} style={[styles.composer, dark && styles.cardDark]}>
          <Avatar uri={user?.avatarUrl} label={personName} size={42} dark={dark} />
          <Text style={[styles.composerPrompt, dark && styles.mutedDark]}>Share a moment as you or your pet…</Text>
          <Icon name="add-circle" size={25} color="#32A6D8" />
        </TouchableOpacity>
        {!ready ? <ActivityIndicator style={{ marginTop: 24 }} color="#32A6D8" /> : (
          <FlatList
            data={posts.filter(post => filter === 'All posts' || (!post.sample && post.author === personName))}
            keyExtractor={item => item.id}
            renderItem={renderPost}
            contentContainerStyle={styles.feedContent}
            showsVerticalScrollIndicator={false}
            initialNumToRender={3}
            maxToRenderPerBatch={3}
            windowSize={5}
            removeClippedSubviews={Platform.OS === 'android'}
            ListEmptyComponent={<Text style={[styles.emptyText, dark && styles.mutedDark]}>Your posts will appear here.</Text>}
          />
        )}

        <Modal visible={composerOpen} animationType="slide" onRequestClose={() => setComposerOpen(false)}>
          <KeyboardAvoidingView style={[styles.modalScreen, dark && styles.screenDark]} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
            <View style={[styles.modalHeader, dark && styles.headerDark]}>
              <TouchableOpacity onPress={() => setComposerOpen(false)}><Text style={[styles.cancelText, dark && styles.mutedDark]}>Cancel</Text></TouchableOpacity>
              <Text style={[styles.modalTitle, dark && styles.textLight]}>New post</Text>
              <TouchableOpacity onPress={publish} disabled={saving || (!draft.trim() && !photo)} style={[styles.shareButton, (saving || (!draft.trim() && !photo)) && styles.shareDisabled]}><Text style={styles.shareText}>{saving ? 'Saving…' : 'Share'}</Text></TouchableOpacity>
            </View>
            <ScrollView contentContainerStyle={styles.modalContent} keyboardShouldPersistTaps="handled">
              <Text style={[styles.sectionLabel, dark && styles.mutedDark]}>Post as</Text>
              <View style={styles.identityChoices}>
                <TouchableOpacity onPress={() => setSelectedPetId('')} style={[styles.identityChoice, !selectedPetId && styles.identityChoiceActive, dark && styles.cardDark]}><Avatar uri={user?.avatarUrl} label={personName} size={36} dark={dark} /><Text numberOfLines={1} style={[styles.identityName, dark && styles.textLight]}>{personName} <Text style={[styles.identityHint, dark && styles.mutedDark]}>(me)</Text></Text>{!selectedPetId && <Icon name="checkmark-circle" size={19} color="#128258" />}</TouchableOpacity>
                {pets.slice(0, 5).map(pet => <TouchableOpacity key={pet.id} onPress={() => setSelectedPetId(pet.id)} style={[styles.identityChoice, selectedPetId === pet.id && styles.identityChoiceActive, dark && styles.cardDark]}><Avatar uri={petPhoto(pet)} label={petLabel(pet)} size={36} pet dark={dark} /><Text numberOfLines={1} style={[styles.identityName, dark && styles.textLight]}>{petLabel(pet)}</Text>{selectedPetId === pet.id && <Icon name="checkmark-circle" size={19} color="#128258" />}</TouchableOpacity>)}
              </View>
              {pets.length === 0 && <TouchableOpacity onPress={() => { setComposerOpen(false); navigation.navigate('Pets'); }}><Text style={styles.addPetLink}>Add a pet profile</Text></TouchableOpacity>}
              <TextInput value={draft} onChangeText={setDraft} placeholder={selectedPet ? `What is ${petLabel(selectedPet)} up to?` : 'What’s happening?'} placeholderTextColor={dark ? '#8B8492' : '#88939B'} multiline maxLength={500} style={[styles.postInput, dark && styles.inputDark]} textAlignVertical="top" />
              {photo && <View style={styles.photoPreviewWrap}><Image source={{ uri: photo }} style={styles.photoPreview} /><TouchableOpacity accessibilityLabel="Remove photo" onPress={() => setPhoto(null)} style={styles.removePhoto}><Icon name="close-circle" size={27} color="#FFFFFF" /></TouchableOpacity></View>}
              <TouchableOpacity onPress={choosePhoto} style={[styles.photoButton, dark && styles.actionsDark]}><Icon name="image-outline" size={21} color="#21814F" /><Text style={[styles.photoButtonText, dark && styles.textLight]}>Add a photo</Text></TouchableOpacity>
              <Text style={[styles.limitText, dark && styles.mutedDark]}>{draft.length}/500</Text>
            </ScrollView>
          </KeyboardAvoidingView>
        </Modal>

        <Modal visible={!!commentPost} animationType="slide" transparent onRequestClose={() => setCommentPost(null)}>
          <KeyboardAvoidingView style={styles.commentBackdrop} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
            <View style={[styles.commentSheet, dark && styles.cardDark]}>
              <View style={styles.commentSheetHeader}><Text style={[styles.modalTitle, dark && styles.textLight]}>Comments</Text><TouchableOpacity onPress={() => setCommentPost(null)}><Icon name="close" size={25} color={dark ? '#EEE8F2' : '#273742'} /></TouchableOpacity></View>
              <ScrollView style={styles.commentList} keyboardShouldPersistTaps="handled">
                {commentPost?.comments?.length ? commentPost.comments.map(comment => <View key={comment.id} style={styles.commentRow}><Text style={[styles.commentAuthor, dark && styles.textLight]}>{comment.author}</Text><Text style={[styles.commentBody, dark && styles.mutedDark]}>{comment.body}</Text></View>) : <Text style={[styles.emptyText, dark && styles.mutedDark]}>No comments yet. Start the conversation.</Text>}
              </ScrollView>
              <View style={styles.commentComposer}><TextInput value={commentDraft} onChangeText={setCommentDraft} placeholder="Write a comment…" placeholderTextColor={dark ? '#8B8492' : '#88939B'} style={[styles.commentInput, dark && styles.inputDark]} maxLength={300} /><TouchableOpacity accessibilityRole="button" accessibilityLabel="Send comment" onPress={addComment} disabled={!commentDraft.trim()} style={[styles.sendComment, !commentDraft.trim() && styles.shareDisabled]}><Icon name="arrow-up" size={20} color="#FFFFFF" /></TouchableOpacity></View>
            </View>
          </KeyboardAvoidingView>
        </Modal>
      </SafeAreaView>
    </ScreenWrapper>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: '#F6F8FA' }, screenDark: { backgroundColor: '#111016' },
  header: { flexDirection: 'row', alignItems: 'center', paddingHorizontal: 18, paddingTop: 9, paddingBottom: 14, gap: 10, backgroundColor: '#FFFFFF' }, headerDark: { backgroundColor: '#19161D' },
  backButton: { width: 34, height: 40, alignItems: 'center', justifyContent: 'center' }, title: { fontSize: 22, fontWeight: '800', color: '#182733' }, subtitle: { fontSize: 12, color: '#6F7E88', marginTop: 2 },
  palsButton: { flexDirection: 'row', alignItems: 'center', gap: 4, backgroundColor: '#E8F6FB', paddingHorizontal: 11, paddingVertical: 8, borderRadius: 18 }, palsButtonText: { color: '#087EA4', fontWeight: '800', fontSize: 12 },
  previewNotice: { flexDirection: 'row', alignItems: 'center', gap: 6, marginHorizontal: 15, marginTop: 12, marginBottom: 9, padding: 9, borderRadius: 10, backgroundColor: '#EAF4F7' }, previewNoticeDark: { backgroundColor: '#202B30' }, previewNoticeText: { flex: 1, fontSize: 11, lineHeight: 15, color: '#45616D' },
  filterRow: { flexDirection: 'row', gap: 8, paddingHorizontal: 16, paddingTop: 4, paddingBottom: 9 }, filterRowDark: { backgroundColor: '#111016' }, filterPill: { borderRadius: 16, paddingVertical: 7, paddingHorizontal: 13, backgroundColor: '#E8EDF0' }, filterPillActive: { backgroundColor: '#DDF2F9' }, filterPillDark: { backgroundColor: '#29242E' }, filterText: { color: '#4D5A64', fontSize: 12, fontWeight: '700' }, filterTextActive: { color: '#087EA4' },
  composer: { flexDirection: 'row', alignItems: 'center', gap: 11, marginHorizontal: 14, marginBottom: 10, padding: 12, borderRadius: 14, backgroundColor: '#FFFFFF', elevation: 1 }, composerPrompt: { flex: 1, color: '#6E7A83', fontSize: 14 },
  feedContent: { paddingHorizontal: 12, paddingBottom: 28, gap: 11 }, postCard: { borderRadius: 15, backgroundColor: '#FFFFFF', padding: 14, elevation: 1 }, cardDark: { backgroundColor: '#19161D' }, postHeader: { flexDirection: 'row', alignItems: 'center', gap: 10 }, avatar: { alignItems: 'center', justifyContent: 'center', backgroundColor: '#D9EFF6', overflow: 'hidden' }, avatarDark: { backgroundColor: '#2C2633' }, petAvatar: { backgroundColor: '#FCE9F1' }, avatarText: { color: '#187699', fontWeight: '800' }, postHeading: { flex: 1 }, authorName: { color: '#1D2C36', fontSize: 14, fontWeight: '800' }, postMeta: { color: '#7B8992', fontSize: 10, marginTop: 3 }, moreButton: { padding: 6 }, postBody: { color: '#24343F', fontSize: 14, lineHeight: 21, marginTop: 12 }, postPhoto: { width: '100%', height: 220, borderRadius: 12, marginTop: 11, backgroundColor: '#E8EEF1' }, samplePhoto: { width: '100%', height: 160, marginTop: 11, borderRadius: 12, backgroundColor: '#EAF5F8', alignItems: 'center', justifyContent: 'center', gap: 7 }, samplePhotoDark: { backgroundColor: '#202B30' }, samplePaw: { fontSize: 42 }, sampleCaption: { color: '#78909A', fontSize: 11 }, statsRow: { flexDirection: 'row', justifyContent: 'space-between', paddingVertical: 10 }, statsText: { color: '#77858E', fontSize: 11 }, actionsRow: { flexDirection: 'row', borderTopWidth: StyleSheet.hairlineWidth, borderColor: '#DCE2E6', paddingTop: 8 }, actionsDark: { borderColor: '#39323E' }, actionButton: { flex: 1, minHeight: 36, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 7 }, actionText: { color: '#52616D', fontSize: 12, fontWeight: '700' }, likedText: { color: '#E45C85' },
  textLight: { color: '#F5F2F8' }, mutedDark: { color: '#B5AEBB' }, emptyText: { textAlign: 'center', color: '#788791', padding: 20, fontSize: 13 },
  modalScreen: { flex: 1, backgroundColor: '#FFFFFF' }, modalHeader: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: 18, paddingTop: 14, paddingBottom: 14, borderBottomWidth: StyleSheet.hairlineWidth, borderColor: '#DDE3E7' }, cancelText: { color: '#687780', fontSize: 14 }, modalTitle: { color: '#1D2C36', fontSize: 17, fontWeight: '800' }, shareButton: { backgroundColor: '#32A6D8', borderRadius: 18, paddingHorizontal: 16, paddingVertical: 8 }, shareDisabled: { opacity: 0.45 }, shareText: { color: '#FFFFFF', fontSize: 13, fontWeight: '800' }, modalContent: { padding: 18, gap: 13, paddingBottom: 35 }, sectionLabel: { fontSize: 12, color: '#70808A', fontWeight: '700' }, identityChoices: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 }, identityChoice: { maxWidth: '100%', minHeight: 48, flexDirection: 'row', alignItems: 'center', gap: 8, padding: 6, paddingRight: 10, borderRadius: 24, borderWidth: 1, borderColor: '#E0E6E9', backgroundColor: '#FFFFFF' }, identityChoiceActive: { borderColor: '#54B5DA', backgroundColor: '#F0FAFD' }, identityName: { maxWidth: 170, color: '#263640', fontSize: 12, fontWeight: '700' }, identityHint: { color: '#7B8992', fontWeight: '400' }, addPetLink: { color: '#087EA4', fontWeight: '700', fontSize: 13 }, postInput: { minHeight: 150, padding: 12, borderWidth: 1, borderColor: '#DDE4E8', borderRadius: 13, fontSize: 16, color: '#1F303A' }, inputDark: { backgroundColor: '#201B25', color: '#F8F6FB', borderColor: '#39323E' }, photoButton: { flexDirection: 'row', alignItems: 'center', gap: 8, padding: 13, borderWidth: 1, borderColor: '#DFE6E9', borderRadius: 12 }, photoButtonText: { color: '#33454F', fontWeight: '700', fontSize: 13 }, limitText: { textAlign: 'right', color: '#87939B', fontSize: 11 }, photoPreviewWrap: { position: 'relative' }, photoPreview: { width: '100%', height: 210, borderRadius: 12, backgroundColor: '#E8EEF1' }, removePhoto: { position: 'absolute', top: 8, right: 8 },
  commentBackdrop: { flex: 1, justifyContent: 'flex-end', backgroundColor: 'rgba(0,0,0,0.32)' }, commentSheet: { height: '72%', backgroundColor: '#FFFFFF', borderTopLeftRadius: 22, borderTopRightRadius: 22, paddingHorizontal: 17, paddingTop: 18, paddingBottom: Platform.OS === 'ios' ? 18 : 12 }, commentSheetHeader: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', paddingBottom: 14, borderBottomWidth: StyleSheet.hairlineWidth, borderColor: '#DDE3E7' }, commentList: { flex: 1, paddingVertical: 10 }, commentRow: { paddingVertical: 9 }, commentAuthor: { color: '#24343F', fontSize: 12, fontWeight: '800', marginBottom: 3 }, commentBody: { color: '#586873', fontSize: 13, lineHeight: 18 }, commentComposer: { flexDirection: 'row', alignItems: 'center', gap: 9, borderTopWidth: StyleSheet.hairlineWidth, borderColor: '#DDE3E7', paddingTop: 10 }, commentInput: { flex: 1, minHeight: 42, paddingHorizontal: 13, borderWidth: 1, borderColor: '#DDE4E8', borderRadius: 21, fontSize: 13, color: '#1F303A' }, sendComment: { width: 38, height: 38, borderRadius: 19, alignItems: 'center', justifyContent: 'center', backgroundColor: '#32A6D8' },
});
