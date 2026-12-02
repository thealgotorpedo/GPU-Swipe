import { useState } from 'react';
import { Text, View } from 'react-native';
import { api } from '../api';
import type { Profile as ProfileData, Report } from '../types';
import { Button, Field, Notice, s } from '../ui';
export function Profile({ initial, onSaved, signOut, report }: { initial: ProfileData; onSaved: (p: ProfileData) => void; signOut: () => void; report: Report }) {
  const [form, setForm] = useState(initial), [busy, setBusy] = useState(false), [notice, setNotice] = useState('');
  async function save() {
    setBusy(true); setNotice('');
    try { const { displayName, bio, contactEmail, contactPhone } = form; const value = await api<ProfileData>('profile', 'PATCH', { displayName, bio, contactEmail, contactPhone }); setForm(value); onSaved(value); setNotice('Profile saved.'); }
    catch (error) { report(error); }
    finally { setBusy(false); }
  }
  return <><Text style={s.heading}>Your profile</Text><View style={s.panel}><Text style={s.cardTitle}>@{initial.login}</Text><Text style={s.muted}>Seller rating: {initial.sellerRating?.average?.toFixed(1) ?? 'No ratings'} ({initial.sellerRating?.count ?? 0})</Text>{([['displayName', 'Display name', 100], ['bio', 'Bio', 1000], ['contactEmail', 'Public contact email', 254], ['contactPhone', 'Public contact phone', 40]] as const).map(([key, label, max]) => <Field key={key} label={label} value={form[key]} onChangeText={value => setForm(old => ({ ...old, [key]: value }))} maxLength={max} multiline={key === 'bio'} disabled={busy} />)}<Text style={s.muted}>These contact details are public on your listings. Clear a field to remove it.</Text><Notice text={notice} /><Button title={busy ? 'Saving…' : 'Save profile'} disabled={busy} onPress={() => void save()} /></View><Button secondary title="Sign out" disabled={busy} onPress={signOut} /></>;
}
