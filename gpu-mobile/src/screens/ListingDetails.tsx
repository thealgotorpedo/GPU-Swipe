import { useEffect, useState } from 'react';
import { Linking, Text, View } from 'react-native';
import { api } from '../api';
import type { Conversation, Listing, Report, SellerRating } from '../types';
import { Button, Card, Chips, Notice, Photo, s, Spinner } from '../ui';
export function ListingDetails({ id, userId, onConversation, report }: { id: string; userId: string; onConversation: (id: string) => void; report: Report }) {
  const [item, setItem] = useState<Listing | null>(null), [busy, setBusy] = useState(false), [loading, setLoading] = useState(true);
  const [rating, setRating] = useState<number | null>(null), [ratingReady, setRatingReady] = useState(false), [score, setScore] = useState('5');
  const [error, setError] = useState(''), [revision, setRevision] = useState(0);
  useEffect(() => {
    let active = true; setLoading(true); setError(''); setItem(null); setRatingReady(false);
    api<Listing>(`listings/${id}`).then(value => { if (active) setItem(value); }).catch(cause => { if (active) { setError(cause.message); report(cause); } }).finally(() => { if (active) setLoading(false); });
    api<{ score: number | null }>(`listings/${id}/rating`).then(value => { if (active) { setRating(value.score); setRatingReady(true); } }).catch(cause => { if (active) { setError(cause.message); report(cause); } });
    return () => { active = false; };
  }, [id, revision]);
  async function messageSeller() {
    if (!item || busy) return; setBusy(true); setError('');
    try {
      if (item.activeConversationId) onConversation(item.activeConversationId);
      else { const thread = await api<Conversation>('conversations', 'POST', { listingId: item._id }); onConversation(thread.id); }
    } catch (cause) { setError(cause instanceof Error ? cause.message : 'Could not start conversation.'); report(cause); }
    finally { setBusy(false); }
  }
  async function rate() {
    setBusy(true); setError('');
    try { const res = await api<{ score: number; sellerRating: SellerRating }>(`listings/${id}/rating`, 'POST', { score: Number(score) }); setRating(res.score); setItem(old => old && ({ ...old, seller: old.seller && { ...old.seller, sellerRating: res.sellerRating } })); }
    catch (cause) { setError(cause instanceof Error ? cause.message : 'Could not submit rating.'); report(cause); }
    finally { setBusy(false); }
  }
  const own = item?.sellerId === userId;
  return <><Notice text={error} error />{loading ? <Spinner /> : item ? <><Card item={item} />{item.imageUrls.slice(1).map((uri, index) => <View key={index} style={s.card}><Photo uri={uri} /></View>)}<Text style={s.badge}>{item.status.toUpperCase()}</Text><View style={s.panel}><Text style={s.cardTitle}>Hardware details</Text><Text style={s.muted}>{item.graphicsCard?.modelName || 'Model unavailable'} · {item.graphicsCard?.boardPartner || 'No board partner provided'}</Text><Text style={s.muted}>{item.graphicsCard?.vramGB ?? '—'} GB VRAM · {item.condition}</Text></View><View style={s.panel}><Text style={s.cardTitle}>Seller information</Text><Text style={s.label}>{item.seller?.displayName || 'Seller unavailable'}</Text><Text style={s.muted}>{item.seller?.bio || 'No bio yet.'}</Text><Text style={s.muted}>Seller rating: {item.seller?.sellerRating?.average?.toFixed(1) ?? 'No ratings'} ({item.seller?.sellerRating?.count ?? 0})</Text>
    {!!item.seller?.contactEmail && <Button secondary title="Email seller" onPress={() => void Linking.openURL(`mailto:${encodeURIComponent(item.seller!.contactEmail)}`).catch(report)} />}{!!item.seller?.contactPhone && <Text selectable style={s.label}>Phone: {item.seller.contactPhone}</Text>}
    {!own && <><Button title={item.activeConversationId ? 'Open conversation' : item.hasClosedConversation ? 'Start new discussion' : 'Message seller'} disabled={busy || (!item.activeConversationId && item.status !== 'active')} onPress={() => void messageSeller()} />{item.status === 'sold' && !item.activeConversationId && <Text style={s.muted}>New discussions are unavailable for sold listings.</Text>}<Text style={s.cardTitle}>Rate this seller</Text>{rating !== null ? <Text style={s.muted}>Your final rating: {rating} / 5</Text> : <><Chips options={['1', '2', '3', '4', '5']} value={score} onChange={setScore} /><Button secondary title="Submit final rating" disabled={busy || !ratingReady} onPress={() => void rate()} /><Text style={s.muted}>Ratings are final and apply once per listing.</Text></>}</>}
    </View></> : <Text style={s.muted}>Listing unavailable or removed.</Text>}<Button secondary title="Refresh details" disabled={loading || busy} onPress={() => setRevision(v => v + 1)} /></>;
}
