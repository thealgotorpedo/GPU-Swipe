import { useEffect, useState } from 'react';
import { Text, View } from 'react-native';
import * as SecureStore from 'expo-secure-store';
import { api } from '../api';
import { resetTokenFromLink } from '../market.mjs';
import { Button, Field, Notice, s } from '../ui';
export function Auth({ onLogin, resetToken = '' }: { onLogin: () => void; resetToken?: string }) {
  const [mode, setMode] = useState<'login' | 'register' | 'forgot' | 'reset'>(resetToken ? 'reset' : 'login');
  const [form, setForm] = useState({ firstName: '', lastName: '', email: '', login: '', password: '' });
  const [link, setLink] = useState(resetToken), [confirmation, setConfirmation] = useState('');
  const [busy, setBusy] = useState(false), [error, setError] = useState(''), [notice, setNotice] = useState('');
  useEffect(() => { if (resetToken) { setLink(resetToken); setMode('reset'); } }, [resetToken]);
  function changeMode(next: typeof mode) { setMode(next); setError(''); setNotice(''); setForm(f => ({ ...f, password: '' })); setConfirmation(''); }
  async function submit() {
    setBusy(true); setError(''); setNotice('');
    try {
      if (mode === 'forgot') {
        const res = await api<{ message: string }>('password/forgot', 'POST', { email: form.email.trim() }, false);
        setNotice(res.message); return;
      }
      if (mode === 'reset') {
        const token = resetTokenFromLink(link);
        if (!token) throw new Error('Paste the complete reset link from your email.');
        if (form.password !== confirmation) throw new Error('Passwords must match.');
        if (form.password.length < 8) throw new Error('Use at least 8 characters for your new password.');
        const res = await api<{ message: string }>('password/reset', 'POST', { token, password: form.password }, false);
        changeMode('login'); setLink(''); setNotice(res.message); return;
      }
      if (!form.login.trim() || !form.password) throw new Error('Enter your username and password.');
      if (mode === 'register') {
        if (![form.firstName, form.lastName, form.email].every(value => value.trim())) throw new Error('Complete all account fields.');
        await api('register', 'POST', form, false);
      }
      const result = await api<{ token: string }>('login', 'POST', { login: form.login.trim(), password: form.password }, false);
      await SecureStore.setItemAsync('gpu-token', result.token);
      setForm(f => ({ ...f, password: '' })); onLogin();
    } catch (cause) { setError(cause instanceof Error ? cause.message : 'Could not complete the request.'); }
    finally { setBusy(false); }
  }
  const labels = { firstName: 'First name', lastName: 'Last name', email: 'Account email', login: 'Username', password: 'Password' };
  const keys: (keyof typeof form)[] = mode === 'register' ? ['firstName', 'lastName', 'email', 'login', 'password'] : mode === 'login' ? ['login', 'password'] : mode === 'forgot' ? ['email'] : ['password'];
  return <><Text style={s.eyebrow}>HARDWARE MATCHMAKER & P2P EXCHANGE</Text><Text style={s.heading}>{{ login: 'Welcome back.', register: 'Join GPU Swipe.', forgot: 'Forgot password?', reset: 'Set a new password.' }[mode]}</Text><Text style={s.muted}>Your next upgrade starts here.</Text><View style={s.panel}>
    {mode === 'reset' && <Field label="Reset link from your email" value={link} onChangeText={setLink} disabled={busy} />}
    {keys.map(key => <Field key={key} label={labels[key]} value={form[key]} secure={key === 'password'} onChangeText={value => setForm(f => ({ ...f, [key]: value }))} disabled={busy} />)}
    {mode === 'reset' && <Field label="Confirm password" value={confirmation} onChangeText={setConfirmation} secure disabled={busy} />}
    <Notice text={error} error /><Notice text={notice} />
    <Button disabled={busy} title={busy ? 'Please wait…' : { login: 'Sign in', register: 'Create account', forgot: 'Email reset link', reset: 'Update password' }[mode]} onPress={() => void submit()} />
    <Button secondary disabled={busy} title={mode === 'login' ? 'Create an account' : 'Back to sign in'} onPress={() => changeMode(mode === 'login' ? 'register' : 'login')} />
    {mode === 'login' && <Button secondary title="Forgot password?" onPress={() => changeMode('forgot')} disabled={busy} />}
    {(mode === 'login' || mode === 'forgot') && <Button secondary title="I have a reset link" onPress={() => changeMode('reset')} disabled={busy} />}
    {(mode === 'forgot' || mode === 'reset') && <Text style={[s.muted, { marginTop: 14 }]}>The emailed link also works on the website. You can paste it here to reset in the app.</Text>}
  </View></>;
}
