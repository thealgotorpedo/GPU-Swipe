import { useEffect, useRef, useState } from 'react';
import { Alert, AppState, Text, View } from 'react-native';
import { api } from '../api';
import type { Conversation, Meetup, Message, Report } from '../types';
import { Button, Field, Notice, s, Spinner } from '../ui';
export function Messages({ conversationId, userId, onSelect, report }: { conversationId: string | null; userId: string; onSelect: (id: string | null) => void; report: Report }) {
  const [inbox, setInbox] = useState<Conversation[]>([]), [thread, setThread] = useState<Conversation | null>(null), [messages, setMessages] = useState<Message[]>([]), [meetups, setMeetups] = useState<Meetup[]>([]);
  const [body, setBody] = useState(''), [placeName, setPlaceName] = useState(''), [address, setAddress] = useState(''), [notes, setNotes] = useState('');
  const [loading, setLoading] = useState(true), [busy, setBusy] = useState(false), [error, setError] = useState(''), [notice, setNotice] = useState('');
  const reload = useRef<() => Promise<void>>(async () => {}), mutating = useRef(false);
  useEffect(() => {
    let active = true, requestNumber = 0;
    async function refresh() {
      if (AppState.currentState && AppState.currentState !== 'active') return;
      const request = ++requestNumber;
      try {
        const [rows, details] = await Promise.all([
          api<Conversation[]>('conversations'),
          conversationId ? Promise.all([api<Conversation>(`conversations/${conversationId}`), api<Message[]>(`conversations/${conversationId}/messages`), api<Meetup[]>(`conversations/${conversationId}/meetups`)]) : null,
        ]);
        if (!active || request !== requestNumber) return;
        setInbox(rows); setError('');
        if (details) {
          const [conversation, history, suggestions] = details;
          setThread(conversation); setMessages(history); setMeetups(suggestions);
          const latest = history.at(-1);
          if (latest && history.some(message => message.recipientId === userId && message.readAt === null) && AppState.currentState === 'active') {
            await api(`conversations/${conversationId}/read`, 'PATCH', { messageId: latest.id });
            if (active) setInbox(current => current.map(item => item.id === conversationId ? { ...item, unreadCount: 0 } : item));
          }
        }
      } catch (cause) { if (active) { setError(cause instanceof Error ? cause.message : 'Could not load messages.'); report(cause); } }
      finally { if (active && request === requestNumber) setLoading(false); }
    }
    reload.current = refresh;
    void refresh();
    const timer = setInterval(() => { if (!mutating.current) void refresh(); }, 10000);
    const subscription = AppState.addEventListener('change', state => { if (state === 'active' && !mutating.current) void refresh(); });
    return () => { active = false; ++requestNumber; clearInterval(timer); subscription.remove(); };
  }, [conversationId, userId]);
  async function act(path: string, method: string, payload?: unknown, success?: () => void) {
    if (mutating.current) return;
    mutating.current = true; setBusy(true); setError(''); setNotice('');
    try { await api(path, method, payload); success?.(); await reload.current(); }
    catch (cause) { setError(cause instanceof Error ? cause.message : 'Could not complete the request.'); report(cause); }
    finally { mutating.current = false; setBusy(false); }
  }
  function closeDiscussion() {
    if (!conversationId) return;
    Alert.alert('Close discussion?', 'This cannot be undone. Messages and meetup changes will be disabled.', [{ text: 'Cancel', style: 'cancel' }, { text: 'Close discussion', style: 'destructive', onPress: () => void act(`conversations/${conversationId}/close`, 'PATCH', undefined, () => setNotice('Discussion closed.')) }]);
  }
  return <><View style={s.row}><Text style={s.heading}>{conversationId ? 'Conversation' : 'Private messages'}</Text><Button secondary title="Refresh" disabled={busy} onPress={() => void reload.current()} /></View><Notice text={error} error /><Notice text={notice} />
    {loading && <Spinner />}
    {!conversationId ? <>{!loading && inbox.length === 0 && <Text style={s.muted}>No conversations yet. Open a listing and choose Message seller.</Text>}{inbox.map(item => <View key={item.id} style={s.panel}><Text style={s.cardTitle}>{item.listing?.title || 'Removed listing'}</Text><Text style={s.muted}>With {item.otherParticipant?.displayName || 'Marketplace user'} · {item.isArchived ? 'Archived' : item.isClosed ? 'Closed' : 'Open'}</Text><Text numberOfLines={2} style={s.label}>{item.lastMessage?.body || 'No messages yet'}</Text>{!!item.unreadCount && <Text style={s.badge}>{item.unreadCount} unread</Text>}{item.meetupStatus && <Text style={s.muted}>{item.meetupStatus === 'agreed' ? 'Location agreed' : 'Location proposed'}</Text>}<Button title="Open conversation" disabled={busy} onPress={() => onSelect(item.id)} />{item.isClosed && <Button danger title="Delete from inbox" disabled={busy} onPress={() => Alert.alert('Delete conversation?', 'This removes it from your inbox.', [{ text: 'Cancel', style: 'cancel' }, { text: 'Delete', style: 'destructive', onPress: () => void act(`conversations/${item.id}`, 'DELETE') }])} />}</View>)}</> : <><Button secondary title="← Back to inbox" onPress={() => onSelect(null)} disabled={busy} />{thread && <><Text style={s.cardTitle}>{thread.listing?.title || 'Removed listing'}</Text><Text style={s.muted}>With {thread.otherParticipant?.displayName || 'Marketplace user'}</Text><Text style={s.badge}>{thread.isArchived ? 'ARCHIVED — LISTING REMOVED' : thread.isClosed ? 'CLOSED' : 'OPEN'}</Text>{!thread.isClosed && <Button danger title="Close discussion" disabled={busy} onPress={closeDiscussion} />}
      <View style={s.panel}><Text style={s.cardTitle}>Message history</Text>{messages.length === 0 && <Text style={s.muted}>No messages yet.</Text>}{messages.map(message => <View key={message.id} style={{ backgroundColor: message.senderId === userId ? '#10332e' : '#020617', borderRadius: 12, padding: 14, marginBottom: 10, maxWidth: '95%', alignSelf: message.senderId === userId ? 'flex-end' : 'flex-start' }}><Text selectable style={[s.label, { lineHeight: 22 }]}>{message.body}</Text><Text style={s.muted}>{message.senderId === userId ? 'You' : thread.otherParticipant?.displayName || 'Other participant'} · {new Date(message.createdAt).toLocaleString()}</Text></View>)}<Field label="Private message" value={body} onChangeText={setBody} multiline maxLength={4000} disabled={busy || thread.isClosed} /><Button title="Send message" disabled={busy || thread.isClosed || !body.trim()} onPress={() => void act(`conversations/${conversationId}/messages`, 'POST', { body: body.trim() }, () => setBody(''))} />{thread.isClosed && <Text style={s.muted}>This discussion is closed.</Text>}</View>
      <View style={s.panel}><Text style={s.cardTitle}>Meetup location</Text><Text style={s.muted}>The other participant must accept your suggestion to confirm a location.</Text>{thread.locationSet && <Notice text="Meetup agreed. This app does not process payments. Review your payment provider’s fees and refund policies before paying." />}{meetups.map(meetup => <View key={meetup.id} style={[s.notice, { marginTop: 14 }]}><Text style={s.label}>{meetup.placeName}</Text><Text selectable style={s.muted}>{meetup.address}</Text>{!!meetup.notes && <Text style={s.muted}>{meetup.notes}</Text>}<Text style={s.muted}>{meetup.status} · suggested by {meetup.suggestedBy === userId ? 'you' : 'the other participant'}</Text>{!thread.isClosed && meetup.status === 'proposed' && (meetup.suggestedBy === userId ? <Button secondary title="Withdraw suggestion" disabled={busy} onPress={() => void act(`conversations/${conversationId}/meetups/${meetup.id}`, 'DELETE')} /> : <><Button title="Accept location" disabled={busy} onPress={() => void act(`conversations/${conversationId}/meetups/${meetup.id}/accept`, 'POST')} /><Button secondary title="Decline location" disabled={busy} onPress={() => void act(`conversations/${conversationId}/meetups/${meetup.id}/decline`, 'POST')} /></>)}</View>)}{!thread.isClosed && <><Field label="Place name" value={placeName} onChangeText={setPlaceName} maxLength={150} disabled={busy} /><Field label="Address" value={address} onChangeText={setAddress} maxLength={500} disabled={busy} /><Field label="Meetup notes (optional)" value={notes} onChangeText={setNotes} maxLength={1000} multiline disabled={busy} /><Button secondary title="Suggest location" disabled={busy || !placeName.trim() || !address.trim()} onPress={() => void act(`conversations/${conversationId}/meetups`, 'POST', { placeName: placeName.trim(), address: address.trim(), notes: notes.trim() }, () => { setPlaceName(''); setAddress(''); setNotes(''); setNotice('Location suggested. Waiting for the other participant.'); })} /></>}</View>
    </>}</>}
  </>;
}
