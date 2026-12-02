import { useEffect, useState } from 'react';
import { Alert, Image, Text, View } from 'react-native';
import * as ImagePicker from 'expo-image-picker';
import * as ImageManipulator from 'expo-image-manipulator';
import { api } from '../api';
import { listingPayload, listingRoute, validateImages } from '../market.mjs';
import type { Listing, Report } from '../types';
import { Button, Card, Chips, Field, Notice, s, Spinner } from '../ui';
const emptyForm = { title: '', modelName: '', gpuManufacturer: '', boardPartner: '', vramGB: '', price: '', condition: 'used', imageUrl: '' };
export function Inventory({ onDetails, report }: { onDetails: (item: Listing) => void; report: Report }) {
  const [creating, setCreating] = useState(false), [form, setForm] = useState(emptyForm), [images, setImages] = useState<string[]>([]);
  const [query, setQuery] = useState({ status: 'active', search: '', page: 1, revision: 0 }), [search, setSearch] = useState('');
  const [items, setItems] = useState<Listing[]>([]), [loading, setLoading] = useState(true), [busy, setBusy] = useState(false), [reading, setReading] = useState(false), [error, setError] = useState('');
  useEffect(() => {
    let active = true; setLoading(true); setItems([]);
    api<Listing[]>(listingRoute({ ...query, mine: true })).then(rows => { if (active) setItems(rows); }).catch(cause => { if (active) { setError(cause.message); report(cause); } }).finally(() => { if (active) setLoading(false); });
    return () => { active = false; };
  }, [query]);
  const refresh = () => setQuery(q => ({ ...q, revision: q.revision + 1 }));
  async function pickPhotos() {
    setReading(true); setError('');
    try {
      const selection = await ImagePicker.launchImageLibraryAsync({ mediaTypes: ['images'], allowsMultipleSelection: true, selectionLimit: 4, quality: 1 });
      if (selection.canceled) return;
      if (selection.assets.length > 4) throw new Error('Choose up to four photos.');
      const urls: string[] = [];
      for (const asset of selection.assets) {
        const width = Math.min(asset.width || 1280, 1280);
        let result = await ImageManipulator.manipulateAsync(asset.uri, [{ resize: { width } }], { compress: .72, format: ImageManipulator.SaveFormat.JPEG, base64: true });
        if (!result.base64) throw new Error('Could not read this photo.');
        if (result.base64.length > 1398100) result = await ImageManipulator.manipulateAsync(asset.uri, [{ resize: { width: Math.min(width, 900) } }], { compress: .4, format: ImageManipulator.SaveFormat.JPEG, base64: true });
        if (!result.base64) throw new Error('Could not read this photo.');
        urls.push(`data:image/jpeg;base64,${result.base64}`);
      }
      validateImages(urls); setImages(urls);
    } catch (cause) { setError(cause instanceof Error ? cause.message : 'Could not read photos.'); }
    finally { setReading(false); }
  }
  async function publish() {
    setBusy(true); setError('');
    try { await api<Listing>('listings', 'POST', listingPayload(form, images)); setForm(emptyForm); setImages([]); setCreating(false); setQuery(q => ({ ...q, status: 'active', page: 1, revision: q.revision + 1 })); Alert.alert('Listing published', 'Your GPU is now in the marketplace.'); }
    catch (cause) { setError(cause instanceof Error ? cause.message : 'Could not publish.'); report(cause); }
    finally { setBusy(false); }
  }
  async function changeStatus(item: Listing) {
    setBusy(true); setError('');
    try { await api(`listings/${item._id}/status`, 'PATCH', { status: item.status === 'sold' ? 'active' : 'sold' }); refresh(); }
    catch (cause) { setError(cause instanceof Error ? cause.message : 'Could not update status.'); report(cause); }
    finally { setBusy(false); }
  }
  function remove(item: Listing) {
    Alert.alert('Delete listing?', `Permanently delete “${item.title}”? Discussions will be archived.`, [{ text: 'Cancel', style: 'cancel' }, { text: 'Delete', style: 'destructive', onPress: () => {
      setBusy(true); setError('');
      void api(`listings/${item._id}`, 'DELETE').then(() => setQuery(q => ({ ...q, page: items.length === 1 ? Math.max(1, q.page - 1) : q.page, revision: q.revision + 1 }))).catch(cause => { setError(cause.message); report(cause); }).finally(() => setBusy(false));
    } }]);
  }
  return <><Text style={s.heading}>{creating ? 'List your GPU' : 'Your listings'}</Text><Notice text={error} error /><Button secondary title={creating ? '← Back to listings' : '+ Create listing'} disabled={busy || reading} onPress={() => { setCreating(!creating); setError(''); }} />{creating ? <View style={s.panel}>{([['title', 'Listing title'], ['modelName', 'GPU model'], ['gpuManufacturer', 'Manufacturer'], ['boardPartner', 'Board partner (optional)'], ['vramGB', 'VRAM (GB)'], ['price', 'Price (USD)']] as const).map(([key, label]) => <Field key={key} label={label} value={form[key]} numeric={key === 'price' || key === 'vramGB'} onChangeText={value => setForm(f => ({ ...f, [key]: value }))} disabled={busy || reading} />)}<Text style={s.label}>Condition</Text><Chips options={['new', 'used', 'refurbished']} value={form.condition} onChange={value => { if (!busy) setForm(f => ({ ...f, condition: value })); }} /><Text style={s.muted}>Up to four photos, at most 1 MB each. Selected photos are resized and converted to JPEG before upload.</Text><Button secondary title={reading ? 'Preparing photos…' : 'Choose photos'} disabled={busy || reading} onPress={() => void pickPhotos()} />{images.map((uri, index) => <View key={index} style={{ marginVertical: 8 }}><Image source={{ uri }} style={{ width: '100%', height: 140 }} resizeMode="contain" /><Button secondary title={`Remove photo ${index + 1}`} disabled={busy || reading} onPress={() => setImages(old => old.filter((_, i) => i !== index))} /></View>)}<Field label="Optional HTTPS photo URL" value={form.imageUrl} onChangeText={value => setForm(f => ({ ...f, imageUrl: value }))} maxLength={2048} disabled={busy || reading} /><Button title={busy ? 'Publishing…' : 'Publish GPU listing'} disabled={busy || reading} onPress={() => void publish()} /></View> : <><View style={s.panel}><Field label="Search your listings" value={search} onChangeText={setSearch} maxLength={100} /><Button secondary title="Search" disabled={loading || busy} onPress={() => setQuery(q => ({ ...q, search, page: 1, revision: q.revision + 1 }))} /><Chips options={['active', 'sold']} value={query.status} onChange={value => { if (!busy) setQuery(q => ({ ...q, status: value, page: 1 })); }} /><Text style={s.muted}>Active listings / Past listings</Text></View>{loading ? <Spinner /> : items.length === 0 ? <Text style={s.muted}>No listings match this status and search.</Text> : items.map(item => <View key={item._id} style={{ marginBottom: 20 }}><Card item={item} onDetails={() => onDetails(item)} /><Button secondary title={item.status === 'active' ? 'Mark as sold' : 'Relist GPU'} disabled={busy} onPress={() => void changeStatus(item)} />{item.status === 'active' && <Button danger title="Delete listing" disabled={busy} onPress={() => remove(item)} />}</View>)}<View style={s.row}><Button secondary title="Previous" disabled={busy || loading || query.page === 1} onPress={() => setQuery(q => ({ ...q, page: q.page - 1 }))} /><Text style={s.muted}>Page {query.page}</Text><Button secondary title="Next" disabled={busy || loading || items.length < 24} onPress={() => setQuery(q => ({ ...q, page: q.page + 1 }))} /></View><Button secondary title="Refresh listings" disabled={busy || loading} onPress={refresh} /></>}</>;
}
