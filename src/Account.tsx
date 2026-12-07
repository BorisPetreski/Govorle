import { useEffect, useState, type FormEvent } from 'react';
import type { User } from '@supabase/supabase-js';
import { supabase } from './supabase';

type Props = { user: User | null; recovery: boolean; finishRecovery: () => void };
export function Account({user, recovery, finishRecovery}: Props) {
  const [mode, setMode] = useState<'login' | 'signup' | 'forgot' | 'reset'>(recovery ? 'reset' : 'login');
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState('');
  const [error, setError] = useState('');
  const [name, setName] = useState('');
  const [visible, setVisible] = useState(false);
  useEffect(() => { if (recovery) setMode('reset'); }, [recovery]);
  useEffect(() => {
    if (!user || !supabase) return;
    let active = true;
    void supabase.from('profiles').select('display_name, leaderboard_visible').eq('id', user.id).single().then(({data, error}) => {
      if (active) { if (error) setError('Профилот не може да се вчита. Провери ја врската и обиди се повторно.'); else { setName(data?.display_name || ''); setVisible(Boolean(data?.leaderboard_visible)); } }
    });
    return () => { active = false; };
  }, [user?.id]);
  if (!supabase) return <p>Најавувањето сè уште не е достапно. Можеш да продолжиш да играш како гостин.</p>;
  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault(); if (busy) return;
    const fields = new FormData(event.currentTarget);
    const email = String(fields.get('email') || '').trim();
    const password = String(fields.get('password') || '');
    setBusy(true); setError(''); setMessage('');
    try {
      if (user && mode !== 'reset') {
        const {error} = await supabase!.from('profiles').update({display_name: name.trim(), leaderboard_visible: visible}).eq('id', user.id);
        if (error) throw error;
        setMessage('Профилот е зачуван.');
      } else if (mode === 'signup') {
        const {data, error} = await supabase!.auth.signUp({email, password, options: {emailRedirectTo: window.location.origin + window.location.pathname, data: {display_name: name.trim()}}});
        if (error) throw error;
        setMessage(data.session ? 'Добредојде во Говорле!' : 'Провери ја е-поштата за да ја потврдиш сметката.');
      } else if (mode === 'forgot') {
        const {error} = await supabase!.auth.resetPasswordForEmail(email, {redirectTo: window.location.origin + window.location.pathname});
        if (error) throw error;
        setMessage('Ако постои сметка со оваа адреса, ќе добиеш врска за нова лозинка.');
      } else if (mode === 'reset') {
        const {error} = await supabase!.auth.updateUser({password});
        if (error) throw error;
        finishRecovery(); setMode('login'); setMessage('Лозинката е променета.');
      } else {
        const {error} = await supabase!.auth.signInWithPassword({email, password});
        if (error) throw error;
        setMessage('Успешна најава.');
      }
    } catch (reason) {
      const code = (reason as {code?: string})?.code;
      setError(code === 'invalid_credentials' ? 'Погрешна е-пошта или лозинка.' : code === 'email_not_confirmed' ? 'Потврди ја е-поштата пред да се најавиш.' : code === 'over_email_send_rate_limit' || code === 'over_request_rate_limit' ? 'Премногу обиди. Почекај малку и обиди се повторно.' : code === 'weak_password' ? 'Избери посилна лозинка со најмалку 8 знаци.' : 'Барањето не успеа. Провери ги податоците и врската, па обиди се повторно.');
    } finally { setBusy(false); }
  }
  async function signOut() {
    setBusy(true); setError('');
    try { const {error} = await supabase!.auth.signOut(); if (error) throw error; setMessage('Успешно се одјави.'); setName(''); } catch { setError('Одјавувањето не успеа. Обиди се повторно.'); } finally { setBusy(false); }
  }
  return <div className="account">
    <p>{user && mode !== 'reset' ? user.email : mode === 'signup' ? 'Создај сметка и зачувај го напредокот меѓу уреди.' : mode === 'forgot' ? 'Ќе ти испратиме врска за промена на лозинката.' : mode === 'reset' ? 'Избери нова лозинка.' : 'Најави се за да го зачуваш напредокот меѓу уреди.'}</p>
    <form onSubmit={submit}>
      {(mode === 'signup' || (user && mode !== 'reset')) && <label>Корисничко име<input name="display_name" autoComplete="nickname" maxLength={40} value={name} onChange={e => setName(e.target.value)} disabled={busy}/></label>}
      {!user && mode !== 'reset' && <label>Е-пошта<input name="email" type="email" autoComplete="email" required maxLength={254} disabled={busy}/></label>}
      {(!user && mode !== 'forgot' || mode === 'reset') && <label>{mode === 'reset' ? 'Нова лозинка' : 'Лозинка'}<input name="password" type="password" autoComplete={mode === 'login' ? 'current-password' : 'new-password'} minLength={mode === 'login' ? 1 : 8} maxLength={128} required disabled={busy}/></label>}
      {user && mode !== 'reset' && <div className="ranking-choice"><label><input type="checkbox" checked={visible} onChange={event => setVisible(event.target.checked)} disabled={busy}/><span>Учествувај во глобалната ранг-листа. Корисничкото име и резултатите ќе бидат јавни.</span></label></div>}
      <button className="share" disabled={busy}>{busy ? 'Почекај…' : user && mode !== 'reset' ? 'Зачувај профил' : mode === 'signup' ? 'Создај сметка' : mode === 'forgot' ? 'Испрати врска' : mode === 'reset' ? 'Промени лозинка' : 'Најави се'}</button>
    </form>
    {message && <p role="status" className="account-success">{message}</p>}{error && <p role="alert" className="account-error">{error}</p>}
    {user && mode !== 'reset' ? <button className="text-button" onClick={signOut} disabled={busy}>Одјави се</button> : mode !== 'reset' && <div className="account-links"><button className="text-button" disabled={busy} onClick={() => {setMode(mode === 'signup' || mode === 'forgot' ? 'login' : 'signup'); setError(''); setMessage('');}}>{mode === 'login' ? 'Немаш сметка? Регистрирај се' : 'Назад кон најава'}</button>{mode === 'login' && <button className="text-button" disabled={busy} onClick={() => {setMode('forgot'); setError(''); setMessage('');}}>Заборавена лозинка?</button>}</div>}
    <p className="muted">Гостинскиот напредок останува одделен од твојата сметка.</p>
  </div>;
}
