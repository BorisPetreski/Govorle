import { useCallback, useEffect, useRef, useState } from 'react';
import { mergeHistory, parseHistory, type History } from './history';
import { supabase } from './supabase';

export function useHistory(userId: string | undefined, authLoading: boolean) {
  const storageKey = userId ? `govorle-history-v1:${userId}` : 'govorle-history-v1';
  const [state, setState] = useState<{key: string; history: History; ready: boolean}>({key: '', history: {}, ready: false});
  const [syncError, setSyncError] = useState('');
  const [revision, retry] = useState(0);
  const generation = useRef(0);
  useEffect(() => {
    const current = ++generation.current;
    if (authLoading) return;
    let active = true;
    let local: History = {};
    try { local = parseHistory(JSON.parse(localStorage.getItem(storageKey) || '{}')); } catch { /* Corrupt or unavailable storage. */ }
    setSyncError('');
    setState({key: storageKey, history: local, ready: !userId});
    if (userId && supabase) {
      void (async () => {
        try {
          const records: {puzzle_date: string; guesses: unknown}[] = [];
          for (let offset = 0; ; offset += 500) {
            const {data, error} = await supabase!.from('game_progress').select('puzzle_date, guesses').eq('user_id', userId).eq('schedule_version', 'v1').order('puzzle_date').range(offset, offset + 499);
            if (error) throw error;
            if (!active) return;
            records.push(...(data || []));
            if (!data || data.length < 500) break;
          }
          if (!active) return;
          const cloud = parseHistory(Object.fromEntries(records.map(row => [row.puzzle_date, row.guesses])));
          setState({key: storageKey, history: mergeHistory(local, cloud), ready: true});
        } catch {
          if (!active) return;
          setSyncError('Нема врска со сметката. Напредокот се чува на овој уред.');
          setState({key: storageKey, history: local, ready: false});
        }
      })();
    }
    return () => { active = false; if (generation.current === current) generation.current++; };
  }, [storageKey, userId, authLoading, revision]);
  useEffect(() => {
    if (authLoading || state.key !== storageKey) return;
    try { localStorage.setItem(storageKey, JSON.stringify(state.history)); } catch { /* Keep in-memory gameplay available. */ }
    if (!userId || !supabase || !state.ready || !Object.keys(state.history).length) return;
    const current = generation.current;
    const timeout = setTimeout(() => {
      void (async () => {
        try {
          const {error} = await supabase!.rpc('save_game_progress', { entries: Object.entries(state.history).map(([puzzle_date, guesses]) => ({puzzle_date, guesses})) });
          if (error) throw error;
          if (generation.current === current) setSyncError('');
        } catch { if (generation.current === current) setSyncError('Синхронизацијата не успеа. Напредокот е зачуван на овој уред.'); }
      })();
    }, 400);
    return () => clearTimeout(timeout);
  }, [state, storageKey, userId, authLoading]);
  const setHistory = useCallback((update: (history: History) => History) => {
    setState(previous => previous.key === storageKey ? {...previous, history: update(previous.history)} : previous);
  }, [storageKey]);
  return { history: state.key === storageKey && !authLoading ? state.history : {}, setHistory,
    loading: authLoading || state.key !== storageKey || Boolean(userId && !state.ready && !syncError),
    syncError, retry: () => retry(n => n + 1) };
}
