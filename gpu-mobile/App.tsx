import { useEffect, useRef, useState } from 'react';
import { Alert, KeyboardAvoidingView, Linking, Modal, Platform, Pressable, ScrollView, Text, View } from 'react-native';
import { SafeAreaProvider, SafeAreaView } from 'react-native-safe-area-context';
import { StatusBar } from 'expo-status-bar';
import * as SecureStore from 'expo-secure-store';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { api, ApiError } from './src/api';
import type { Listing, Profile as ProfileData } from './src/types';
import { resetTokenFromLink } from './src/market.mjs';
import { Button, Card, colors, Notice, s, Spinner } from './src/ui';
import { Auth } from './src/screens/Auth';
import { Browse } from './src/screens/Browse';
import { Inventory } from './src/screens/Inventory';
import { ListingDetails } from './src/screens/ListingDetails';
import { Messages } from './src/screens/Messages';
import { Profile } from './src/screens/Profile';
export default function App() { return <SafeAreaProvider><Main /></SafeAreaProvider>; }
type Tab = 'Explore' | 'Saved' | 'Listings' | 'Messages' | 'Profile';
function Main() {
  const [booting, setBooting] = useState(true), [signedIn, setSignedIn] = useState(false), [tab, setTab] = useState<Tab>('Explore');
  const [profile, setProfile] = useState<ProfileData | null>(null), [profileLoading, setProfileLoading] = useState(false), [revision, setRevision] = useState(0);
  const [saved, setSaved] = useState<Listing[]>([]), [error, setError] = useState(''), [detailId, setDetailId] = useState<string | null>(null), [conversationId, setConversationId] = useState<string | null>(null), [resetToken, setResetToken] = useState('');
  const savedKey = useRef(''), saving = useRef(false), sessionEpoch = useRef(0);
  useEffect(() => {
    let active = true;
    void Promise.all([SecureStore.getItemAsync('gpu-token'), Linking.getInitialURL()]).then(async ([token, url]) => {
      const reset = url?.startsWith('gpuswipe://reset-password?') ? resetTokenFromLink(url) : '';
      if (!active) return;
      if (reset) { await SecureStore.deleteItemAsync('gpu-token'); if (active) setResetToken(reset); }
      else setSignedIn(!!token);
    }).catch(() => { if (active) setError('Could not restore the session. Sign in again.'); }).finally(() => { if (active) setBooting(false); });
    return () => { active = false; };
  }, []);
  async function signOut() {
    sessionEpoch.current++; setSignedIn(false); setProfile(null); setSaved([]); savedKey.current = ''; setDetailId(null); setConversationId(null); setTab('Explore');
    try { await SecureStore.deleteItemAsync('gpu-token'); } catch { setError('Could not clear the stored session. Try signing out again.'); }
  }
  function report(cause: unknown) {
    if (cause instanceof ApiError && cause.status === 401) void signOut().then(() => setError('Your session expired. Sign in again.'));
    else setError(cause instanceof Error ? cause.message : 'Something went wrong.');
  }
  useEffect(() => {
    let active = true;
    const receive = (url: string) => {
      if (!url.startsWith('gpuswipe://reset-password?')) return;
      const token = resetTokenFromLink(url);
      if (token) void signOut().then(() => { if (active) setResetToken(token); });
    };
    const subscription = Linking.addEventListener('url', event => receive(event.url));
    return () => { active = false; subscription.remove(); };
  }, []);
  useEffect(() => {
    if (!signedIn) return;
    let active = true; setProfileLoading(true); setError('');
    void api<ProfileData>('profile').then(async value => {
      if (!active) return;
      setProfile(value); const key = `gpu-saved-${value.id}`;
      try {
        const text = await AsyncStorage.getItem(key), parsed = text ? JSON.parse(text) : [];
        if (active) { setSaved(Array.isArray(parsed) ? parsed.filter(item => item && typeof item._id === 'string' && typeof item.title === 'string') : []); savedKey.current = key; }
      } catch { if (active) { savedKey.current = key; setError('Could not restore saved GPUs on this device.'); } }
    }).catch(cause => { if (active) report(cause); }).finally(() => { if (active) setProfileLoading(false); });
    return () => { active = false; };
  }, [signedIn, revision]);
  async function updateSaved(next: Listing[]) {
    if (!savedKey.current) throw new Error('Wait for your profile to load before saving.');
    if (saving.current) throw new Error('A save is already in progress. Try again.');
    saving.current = true; const epoch = sessionEpoch.current;
    // Avoid storing multi-megabyte uploaded photos in AsyncStorage snapshots.
    const snapshots = next.map(item => ({ ...item, imageUrls: item.imageUrls?.filter(uri => uri.startsWith('https://')).slice(0, 1) || [] }));
    try { await AsyncStorage.setItem(savedKey.current, JSON.stringify(snapshots)); if (epoch === sessionEpoch.current) setSaved(snapshots); }
    finally { saving.current = false; }
  }
  function openConversation(id: string) { setDetailId(null); setConversationId(id); setTab('Messages'); }
  const onDetails = (item: Listing) => { setError(''); setDetailId(item._id); };
  const login = () => { sessionEpoch.current++; setResetToken(''); setError(''); setSignedIn(true); };
  if (booting) return <SafeAreaView style={s.screen}><Spinner /></SafeAreaView>;
  return <SafeAreaView style={s.screen}><StatusBar style="light" /><KeyboardAvoidingView style={{ flex: 1 }} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
    <View style={s.header}><Text style={s.logo}>▦ GPU Swipe</Text><Text style={[s.eyebrow, { fontSize: 9 }]}>HARDWARE MATCHMAKER & P2P EXCHANGE</Text></View>
    {!!error && !detailId && <View style={{ paddingHorizontal: 20 }}><Notice text={error} error /><Pressable accessibilityRole="button" onPress={() => setError('')}><Text style={s.muted}>Dismiss</Text></Pressable></View>}
    <ScrollView contentContainerStyle={s.content} keyboardShouldPersistTaps="handled" key={!signedIn ? 'auth' : tab === 'Messages' ? `messages-${conversationId || 'inbox'}` : tab}>
      {!signedIn ? <Auth onLogin={login} resetToken={resetToken} /> : !profile ? <>{profileLoading ? <Spinner /> : <><Text style={s.heading}>Could not load your account.</Text><Button title="Retry" onPress={() => setRevision(value => value + 1)} /><Button secondary title="Sign out" onPress={() => void signOut()} /></>}</> : <>
        {tab === 'Explore' && <Browse saved={saved} save={item => updateSaved(saved.some(value => value._id === item._id) ? saved : [...saved, item])} onDetails={onDetails} report={report} />}
        {tab === 'Saved' && <><Text style={s.heading}>Your shortlist</Text><Text style={s.muted}>Saved on this device · {saved.length} GPUs. Open details for current photos and availability.</Text>{saved.length === 0 && <View style={s.panel}><Text style={s.cardTitle}>Find your next upgrade.</Text><Button title="Explore GPUs" onPress={() => setTab('Explore')} /></View>}{saved.map(item => <View key={item._id} style={{ marginTop: 20 }}><Card item={item} onDetails={() => onDetails(item)} /><Button secondary title="Remove from saved" onPress={() => void updateSaved(saved.filter(value => value._id !== item._id)).catch(report)} /></View>)}</>}
        {tab === 'Listings' && <Inventory onDetails={onDetails} report={report} />}
        {tab === 'Messages' && <Messages key={conversationId || 'inbox'} conversationId={conversationId} userId={profile.id} onSelect={setConversationId} report={report} />}
        {tab === 'Profile' && <Profile initial={profile} onSaved={setProfile} report={report} signOut={() => Alert.alert('Sign out?', 'Saved GPUs will stay on this device for your account.', [{ text: 'Cancel', style: 'cancel' }, { text: 'Sign out', onPress: () => void signOut() }])} />}
      </>}
    </ScrollView>
    {signedIn && <View style={s.nav}>{([['Explore', '▦'], ['Saved', '♡'], ['Listings', '＋'], ['Messages', '✉'], ['Profile', '○']] as const).map(([name, icon]) => <Pressable key={name} accessibilityRole="tab" accessibilityState={{ selected: tab === name }} onPress={() => { setTab(name); setError(''); }} style={s.navItem}><Text style={{ fontSize: 23, color: tab === name ? colors.brand : colors.muted }}>{icon}</Text><Text style={{ fontSize: 10, color: tab === name ? colors.brand : colors.muted, fontWeight: '700' }}>{name}</Text></Pressable>)}</View>}
    <Modal visible={!!detailId && signedIn} animationType="slide" onRequestClose={() => setDetailId(null)}><SafeAreaView style={s.screen}><StatusBar style="light" /><ScrollView contentContainerStyle={s.content}><Button secondary title="← Close details" onPress={() => setDetailId(null)} />{detailId && profile && <ListingDetails key={detailId} id={detailId} userId={profile.id} onConversation={openConversation} report={report} />}</ScrollView></SafeAreaView></Modal>
  </KeyboardAvoidingView></SafeAreaView>;
}
