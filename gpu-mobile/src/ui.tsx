import { useEffect, useState } from 'react';
import { ActivityIndicator, Image, Pressable, StyleSheet, Text, TextInput, View } from 'react-native';
import type { Listing } from './types';
import { price } from './market.mjs';
export const colors = { bg: '#020617', panel: '#0f172a', border: '#1e293b', text: '#f8fafc', muted: '#94a3b8', brand: '#34d399', button: '#10b981', teal: '#2dd4bf', danger: '#fb7185' };
export function Button({ title, onPress, secondary = false, disabled = false, danger = false }: { title: string; onPress: () => void; secondary?: boolean; disabled?: boolean; danger?: boolean }) {
  return <Pressable accessibilityRole="button" disabled={disabled} onPress={onPress} style={({ pressed }) => [s.button, secondary && s.secondary, danger && { backgroundColor: '#3b1728' }, { opacity: disabled ? .45 : pressed ? .7 : 1 }]}><Text style={[s.buttonText, secondary && { color: colors.brand }, danger && { color: colors.danger }]}>{title}</Text></Pressable>;
}
export function Field({ label, value, onChangeText, secure = false, numeric = false, multiline = false, maxLength, disabled = false }: { label: string; value: string; onChangeText: (v: string) => void; secure?: boolean; numeric?: boolean; multiline?: boolean; maxLength?: number; disabled?: boolean }) {
  return <View style={{ marginBottom: 14 }}><Text style={s.label}>{label}</Text><TextInput accessibilityLabel={label} style={[s.input, multiline && { minHeight: 90, textAlignVertical: 'top' }]} placeholderTextColor="#64748b" value={value} onChangeText={onChangeText} secureTextEntry={secure} autoCapitalize="none" autoCorrect={false} keyboardType={numeric ? 'decimal-pad' : label.toLowerCase().includes('email') ? 'email-address' : 'default'} multiline={multiline} maxLength={maxLength} editable={!disabled} /></View>;
}
export function Notice({ text, error = false }: { text: string; error?: boolean }) { return text ? <View accessibilityRole={error ? 'alert' : undefined} accessibilityLiveRegion="polite" style={[s.notice, error && { borderColor: '#773348' }]}><Text style={{ color: error ? colors.danger : colors.brand, lineHeight: 21 }}>{text}</Text></View> : null; }
export function Spinner() { return <ActivityIndicator color={colors.brand} accessibilityLabel="Loading" style={{ marginVertical: 20 }} />; }
export function Photo({ uri, height = 220 }: { uri?: string; height?: number }) {
  const [failed, setFailed] = useState(false);
  useEffect(() => setFailed(false), [uri]);
  return <View style={[s.photo, { height }]}>{uri && !failed ? <Image source={{ uri }} style={{ width: '100%', height: '100%' }} resizeMode="contain" accessibilityLabel="Seller's GPU photo" onError={() => setFailed(true)} /> : <><Text style={{ fontSize: 60, color: colors.brand }}>▦</Text><Text style={s.muted}>No seller photo</Text></>}</View>;
}
export function Card({ item, onDetails }: { item: Listing; onDetails?: () => void }) {
  return <View style={s.card}><Photo uri={item.imageUrls?.[0]} /><View style={{ padding: 20 }}><View style={s.row}><Text style={s.badge}>{item.condition.toUpperCase()}</Text><Text style={s.muted}>{item.graphicsCard?.gpuManufacturer}</Text></View><Text style={s.cardTitle}>{item.title}</Text><Text style={s.muted}>{item.graphicsCard?.modelName} · {item.graphicsCard?.vramGB ?? '—'} GB VRAM</Text><View style={[s.row, { marginTop: 16 }]}><Text style={s.price}>{price(item)}</Text>{onDetails && <Button secondary title="Details ↗" onPress={onDetails} />}</View></View></View>;
}
export function Chips({ options, value, onChange }: { options: string[]; value: string; onChange: (v: string) => void }) {
  return <View style={[s.row, { flexWrap: 'wrap', gap: 8, justifyContent: 'flex-start', marginVertical: 12 }]}>{options.map(option => <Pressable accessibilityRole="button" accessibilityState={{ selected: value === option }} key={option} style={[s.chip, value === option && s.selectedChip]} onPress={() => onChange(option)}><Text style={{ color: value === option ? colors.bg : colors.muted, fontWeight: '700' }}>{option}</Text></Pressable>)}</View>;
}
export const s = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.bg }, content: { padding: 20, paddingBottom: 40, width: '100%', maxWidth: 620, alignSelf: 'center' },
  header: { paddingHorizontal: 20, paddingVertical: 15, borderBottomWidth: 1, borderColor: colors.border, backgroundColor: colors.panel }, logo: { color: colors.brand, fontSize: 24, fontWeight: '800' }, muted: { color: colors.muted, fontSize: 13, lineHeight: 21 },
  heading: { color: colors.text, fontSize: 28, fontWeight: '800', marginVertical: 10 }, eyebrow: { color: colors.teal, letterSpacing: 1.8, fontSize: 10, fontWeight: '700', marginTop: 10 },
  row: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }, panel: { backgroundColor: colors.panel, borderWidth: 1, borderColor: colors.border, borderRadius: 18, padding: 20, marginVertical: 10 },
  card: { backgroundColor: colors.panel, borderWidth: 1, borderColor: colors.border, borderRadius: 22, overflow: 'hidden', marginBottom: 14 }, photo: { backgroundColor: '#131d33', alignItems: 'center', justifyContent: 'center' }, cardTitle: { color: colors.text, fontSize: 21, fontWeight: '700', marginVertical: 12 },
  badge: { color: colors.brand, backgroundColor: '#10332e', padding: 7, borderRadius: 6, fontSize: 10, fontWeight: '700', letterSpacing: .7 }, price: { color: colors.brand, fontSize: 27, fontWeight: '800' },
  label: { color: '#cbd5e1', fontSize: 13, fontWeight: '600', marginBottom: 7 }, input: { backgroundColor: colors.bg, borderWidth: 1, borderColor: '#334155', paddingHorizontal: 14, paddingVertical: 13, borderRadius: 10, color: colors.text, fontSize: 16 },
  button: { backgroundColor: colors.button, borderRadius: 12, paddingHorizontal: 16, paddingVertical: 14, alignItems: 'center', marginTop: 10 }, secondary: { backgroundColor: '#10332e', borderColor: '#1c5246', borderWidth: 1 }, buttonText: { color: colors.bg, fontWeight: '800', fontSize: 14 },
  chip: { borderWidth: 1, borderColor: '#334155', borderRadius: 20, paddingHorizontal: 14, paddingVertical: 9 }, selectedChip: { backgroundColor: colors.brand, borderColor: colors.brand },
  notice: { backgroundColor: colors.panel, borderWidth: 1, borderColor: '#1c5246', padding: 13, borderRadius: 10, marginVertical: 8 }, nav: { flexDirection: 'row', borderTopWidth: 1, borderColor: colors.border, backgroundColor: colors.panel, paddingVertical: 12 }, navItem: { flex: 1, alignItems: 'center', gap: 5 },
});
