import { useEffect, useRef, useState } from 'react';
import { Animated, PanResponder, Text, View } from 'react-native';
import { api } from '../api';
import { filterListings, listingRoute } from '../market.mjs';
import type { Listing, Report } from '../types';
import { Button, Card, Chips, Field, s, Spinner } from '../ui';
export function Browse({ saved, save, onDetails, report }: { saved: Listing[]; save: (item: Listing) => Promise<void>; onDetails: (item: Listing) => void; report: Report }) {
  const [items, setItems] = useState<Listing[]>([]), [brand, setBrand] = useState('All'), [mode, setMode] = useState('Browse');
  const [input, setInput] = useState(''), [query, setQuery] = useState({ search: '', page: 1, revision: 0 });
  const [skipped, setSkipped] = useState<string[]>([]), [loading, setLoading] = useState(true), [saving, setSaving] = useState(false);
  const position = useRef(new Animated.ValueXY()).current;
  useEffect(() => {
    let active = true; setLoading(true); setItems([]); setSkipped([]);
    api<Listing[]>(listingRoute(query)).then(rows => { if (active) setItems(rows); }).catch(error => { if (active) report(error); }).finally(() => { if (active) setLoading(false); });
    return () => { active = false; };
  }, [query]);
  const deck: Listing[] = filterListings(items, brand, saved.map(item => item._id), skipped);
  const current = deck[0];
  const rows = items.filter(item => brand === 'All' || item.graphicsCard?.gpuManufacturer?.toLowerCase() === brand.toLowerCase());
  async function swipe(like: boolean) {
    if (!current || saving) return;
    position.setValue({ x: 0, y: 0 });
    if (like) { setSaving(true); try { await save(current); } catch (error) { report(error); } finally { setSaving(false); } }
    else setSkipped(old => [...old, current._id]);
  }
  const pan = PanResponder.create({ onMoveShouldSetPanResponder: (_, g) => !saving && Math.abs(g.dx) > 15 && Math.abs(g.dx) > Math.abs(g.dy), onPanResponderMove: (_, g) => position.setValue({ x: g.dx, y: 0 }), onPanResponderRelease: (_, g) => { if (Math.abs(g.dx) > 95) void swipe(g.dx > 0); else Animated.spring(position, { toValue: { x: 0, y: 0 }, useNativeDriver: true }).start(); }, onPanResponderTerminate: () => position.setValue({ x: 0, y: 0 }) });
  return <><Text style={s.heading}>Find Graphics Cards</Text><Text style={s.muted}>Browse the marketplace or swipe to build your shortlist.</Text><View style={s.panel}><Field label="Search GPU model" value={input} onChangeText={setInput} maxLength={100} /><Button title="Search" disabled={loading} onPress={() => setQuery(q => ({ search: input, page: 1, revision: q.revision + 1 }))} /><Chips options={['Browse', 'Swipe']} value={mode} onChange={setMode} /><Chips options={['All', 'NVIDIA', 'AMD', 'Intel']} value={brand} onChange={setBrand} /></View>
    {loading ? <Spinner /> : mode === 'Browse' ? <>{rows.length === 0 && <Text style={s.muted}>No GPUs match this page and filter.</Text>}{rows.map(item => <View key={item._id}><Card item={item} onDetails={() => onDetails(item)} /><Button secondary title={saved.some(x => x._id === item._id) ? 'Saved on this device' : '♡ Save GPU'} disabled={saving || saved.some(x => x._id === item._id)} onPress={() => { setSaving(true); void save(item).catch(report).finally(() => setSaving(false)); }} /></View>)}</> : current ? <><Animated.View {...pan.panHandlers} style={{ transform: [{ translateX: position.x }, { rotate: position.x.interpolate({ inputRange: [-250, 0, 250], outputRange: ['-12deg', '0deg', '12deg'] }) }] }}><Card item={current} onDetails={() => onDetails(current)} /></Animated.View><View style={[s.row, { gap: 20, justifyContent: 'center' }]}><Button secondary title="✕ Pass" onPress={() => void swipe(false)} disabled={saving} /><Button title="♥ Save" onPress={() => void swipe(true)} disabled={saving} /></View></> : <View style={s.panel}><Text style={s.cardTitle}>You're caught up on this page.</Text><Button secondary title="Revisit passed GPUs" onPress={() => setSkipped([])} /></View>}
    <View style={[s.row, { flexWrap: 'wrap', marginTop: 20 }]}><Button secondary title="Previous" disabled={loading || query.page === 1} onPress={() => setQuery(q => ({ ...q, page: q.page - 1 }))} /><Text style={s.muted}>Page {query.page}</Text><Button secondary title="Next" disabled={loading || items.length < 24} onPress={() => setQuery(q => ({ ...q, page: q.page + 1 }))} /></View><Button secondary title="Refresh marketplace" disabled={loading} onPress={() => setQuery(q => ({ ...q, revision: q.revision + 1 }))} />
  </>;
}
