import { useCallback, useEffect, useState } from 'react';
import { ActivityIndicator, FlatList, KeyboardAvoidingView, Platform, StyleSheet, Text, TextInput, TouchableOpacity, View, Alert } from 'react-native';
import { useSelector } from 'react-redux';
import Icon from '@expo/vector-icons/Ionicons';
import { getPalsMessages, sendPalsMessage } from '../../services/palsActivityService';

export default function PalsChatScreen({ navigation, route }) {
  const { invitationId, displayName = 'PALS member' } = route.params || {};
  const { user } = useSelector((state) => state.auth);
  const [messages, setMessages] = useState([]);
  const [text, setText] = useState('');
  const [loading, setLoading] = useState(true);
  const [sending, setSending] = useState(false);
  const [error, setError] = useState('');

  const loadMessages = useCallback(async (initial = false) => {
    if (initial) setLoading(true);
    try {
      const result = await getPalsMessages(invitationId);
      setMessages(result.messages || []);
      setError('');
    } catch (e) {
      setError(e.response?.data?.message || 'PALS chat is unavailable.');
    } finally { setLoading(false); }
  }, [invitationId]);

  useEffect(() => {
    loadMessages(true);
    const timer = setInterval(() => loadMessages(false), 10000);
    return () => clearInterval(timer);
  }, [loadMessages]);

  const send = async () => {
    const content = text.trim();
    if (!content || sending) return;
    setSending(true);
    try {
      const result = await sendPalsMessage(invitationId, content);
      const message = result.message;
      setMessages((current) => message && !current.some((item) => item.id === message.id) ? [...current, message] : current);
      setText('');
    } catch (e) {
      Alert.alert('Message not sent', e.response?.data?.message || 'Please try again.');
    } finally { setSending(false); }
  };

  return (
    <KeyboardAvoidingView style={styles.screen} behavior={Platform.OS === 'ios' ? 'padding' : undefined} keyboardVerticalOffset={Platform.OS === 'ios' ? 8 : 0}>
      <View style={styles.header}>
        <TouchableOpacity onPress={() => navigation.goBack()} style={styles.back}><Icon name="chevron-back" size={23} color="#20252B" /></TouchableOpacity>
        <View style={{ flex: 1 }}><Text style={styles.title}>{displayName}</Text><Text style={styles.subtitle}>PALS activity chat · accepted members only</Text></View>
        <Icon name="shield-checkmark-outline" size={21} color="#279D79" />
      </View>
      {!!error && <TouchableOpacity onPress={() => loadMessages(true)} style={styles.error}><Text style={styles.errorText}>{error} · Tap to retry</Text></TouchableOpacity>}
      {loading ? <View style={styles.loading}><ActivityIndicator color="#32A6D8" /><Text style={styles.muted}>Loading messages…</Text></View> :
      <FlatList
        style={styles.list}
        contentContainerStyle={styles.messages}
        data={messages}
        keyExtractor={(item) => item.id}
        onRefresh={() => loadMessages(true)}
        refreshing={false}
        ListEmptyComponent={<View style={styles.empty}><Text style={styles.muted}>Say hello and coordinate your public meetup.</Text></View>}
        renderItem={({ item }) => {
          const mine = item.senderId === user?.id;
          return <View style={[styles.bubble, mine ? styles.mine : styles.theirs]}><Text style={[styles.messageText, mine && styles.mineText]}>{item.content}</Text><Text style={[styles.time, mine && styles.mineTime]}>{new Date(item.createdAt).toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' })}</Text></View>;
        }}
      />}
      <View style={styles.composer}>
        <TextInput value={text} onChangeText={setText} placeholder="Message…" placeholderTextColor="#99A3AB" style={styles.input} multiline maxLength={2000} />
        <TouchableOpacity onPress={send} disabled={!text.trim() || sending} style={[styles.send, (!text.trim() || sending) && styles.sendDisabled]}>
          {sending ? <ActivityIndicator size="small" color="#FFFFFF" /> : <Icon name="send" size={18} color="#FFFFFF" />}
        </TouchableOpacity>
      </View>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: '#F7FAFB' },
  header: { paddingTop: 48, paddingHorizontal: 16, paddingBottom: 13, backgroundColor: '#FFFFFF', flexDirection: 'row', alignItems: 'center', gap: 10, borderBottomWidth: 1, borderColor: '#E9EFF2' },
  back: { width: 38, height: 38, borderRadius: 19, backgroundColor: '#F2F7F9', alignItems: 'center', justifyContent: 'center' },
  title: { fontSize: 16, fontWeight: '700', color: '#20252B' },
  subtitle: { fontSize: 10, color: '#75808B', marginTop: 3 },
  list: { flex: 1 },
  messages: { paddingHorizontal: 15, paddingVertical: 18, flexGrow: 1, justifyContent: 'flex-end', gap: 9 },
  bubble: { maxWidth: '82%', paddingHorizontal: 13, paddingTop: 10, paddingBottom: 7, borderRadius: 16 },
  mine: { alignSelf: 'flex-end', backgroundColor: '#32A6D8', borderBottomRightRadius: 5 },
  theirs: { alignSelf: 'flex-start', backgroundColor: '#FFFFFF', borderWidth: 1, borderColor: '#E7EDF0', borderBottomLeftRadius: 5 },
  messageText: { color: '#20252B', fontSize: 14, lineHeight: 20 },
  mineText: { color: '#FFFFFF' },
  time: { alignSelf: 'flex-end', fontSize: 9, color: '#8D989F', marginTop: 4 },
  mineTime: { color: '#E7F7FD' },
  empty: { alignItems: 'center', padding: 25 },
  muted: { color: '#75808B', fontSize: 12, marginTop: 7 },
  loading: { flex: 1, justifyContent: 'center', alignItems: 'center' },
  composer: { flexDirection: 'row', alignItems: 'flex-end', gap: 9, paddingHorizontal: 13, paddingTop: 10, paddingBottom: Platform.OS === 'ios' ? 26 : 12, backgroundColor: '#FFFFFF', borderTopWidth: 1, borderColor: '#E9EFF2' },
  input: { flex: 1, minHeight: 42, maxHeight: 110, borderRadius: 20, backgroundColor: '#F3F7F9', paddingHorizontal: 15, paddingTop: 11, paddingBottom: 9, color: '#20252B', fontSize: 14 },
  send: { width: 42, height: 42, borderRadius: 21, backgroundColor: '#32A6D8', alignItems: 'center', justifyContent: 'center' },
  sendDisabled: { opacity: 0.45 },
  error: { backgroundColor: '#FFF0F0', padding: 10, alignItems: 'center' },
  errorText: { color: '#9B3E3E', fontSize: 12 },
});
