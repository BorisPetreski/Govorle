import React, { useEffect, useRef, useState } from 'react';
import { createRoot } from 'react-dom/client';
import { ChartNoAxesColumnIncreasing, CircleHelp, Settings, X, Delete, Sun, Moon, Share2, Check } from 'lucide-react';
import dictionary from '../words-5-mk.txt?raw';
import { alphabet, answerCandidates, dateKey, normalize, puzzleNumber, score, type Mark } from './game';
import './style.css';
import { useAccount } from './useAccount';
import { useHistory } from './useHistory';
import { Account } from './Account';
import './account.css';
import './community.css';
import { Trophy, Award } from 'lucide-react';
import { Leaderboard, Milestones } from './Community';
import { achievements } from './achievements';
import { answerForDate } from './schedule';
import { usePractice } from './usePractice';
import { WordExplanation } from './WordExplanation';
import './practice.css';
import './mobile.css';

const words = new Set(dictionary.split(/\r?\n/).map(normalize));
const answers = [...new Set(answerCandidates)].filter(w => words.has(w));
const rows = ['љњертѕуиопш', 'асдфгхјклчќ', 'жзџцвбнмѓ'];
const read = <T,>(key: string, fallback: T): T => { try { return JSON.parse(localStorage.getItem(key) || 'null') ?? fallback; } catch { return fallback; } };
function App() {
  const [day, setDay] = useState(dateKey());
  const account = useAccount();
  const { history, setHistory, loading: historyLoading, syncError, retry } = useHistory(account.user?.id, account.loading);
  const [mode, setMode] = useState<'daily' | 'practice'>('daily');
  const [drafts, setDrafts] = useState({daily:'',practice:''});
  const input = drafts[mode];
  const setInput = (update: string | ((value:string)=>string)) => setDrafts(previous => ({...previous, [mode]: typeof update === 'function' ? update(previous[mode]) : update}));
  const [modal, setModal] = useState<'help' | 'stats' | 'settings' | 'account' | 'leaderboard' | 'milestones' | 'share' | null>(null);
  const [toast, setToast] = useState('');
  const [shake, setShake] = useState(false);
  const [dark, setDark] = useState(() => read('govorle-dark', false));
  const [contrast, setContrast] = useState(() => read('govorle-contrast', false));
  const [copied, setCopied] = useState(false);
  const [shareText, setShareText] = useState('');
  const shareField = useRef<HTMLTextAreaElement>(null);
  const timer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  const number = puzzleNumber(day);
  const dailyAnswer = answerForDate(day);
  const practice = usePractice(answers,dailyAnswer,words);
  const answer = mode === 'daily' ? dailyAnswer : practice.game.answer;
  const guesses = mode === 'daily' ? history[day] || [] : practice.game.guesses;
  const gameLoading = mode === 'daily' ? historyLoading : !practice.ready;
  const dailyGuesses = history[day] || [];
  const dailyEnded = dailyGuesses.includes(dailyAnswer) || dailyGuesses.length === 6;
  const won = guesses.includes(answer);
  const ended = won || guesses.length === 6;
  const personal = achievements(history, answerForDate, day);
  useEffect(() => { const id = setInterval(() => setDay(dateKey()), 1000); return () => clearInterval(id); }, []);
  useEffect(() => { setDrafts(previous=>({...previous,daily:''})); setModal(null); }, [day]);
  useEffect(() => { setDrafts(previous=>({...previous,practice:''})); }, [practice.game.round]);
  useEffect(() => { setToast(''); setCopied(false); setShake(false); }, [mode,practice.game.round]);
  useEffect(() => { if (account.recovery) setModal('account'); }, [account.recovery]);
  useEffect(() => { setDrafts(previous=>({...previous,daily:''})); }, [account.user?.id]);
  useEffect(() => { document.documentElement.dataset.theme = dark ? 'dark' : 'light'; document.documentElement.dataset.contrast = String(contrast); try { localStorage.setItem('govorle-dark', JSON.stringify(dark)); localStorage.setItem('govorle-contrast', JSON.stringify(contrast)); } catch { /* Keep settings in memory. */ } }, [dark, contrast]);
  function notify(message: string, invalid = false) { setToast(message); clearTimeout(timer.current); timer.current = setTimeout(() => setToast(''), 2600); if (invalid) { setShake(true); setTimeout(() => setShake(false), 500); } }
  function key(value: string) {
    if (document.activeElement instanceof HTMLButtonElement) document.activeElement.blur();
    if (modal || ended || gameLoading) return;
    if (value === 'Backspace') setInput(s => s.slice(0, -1));
    else if (value === 'Enter') {
      if (input.length !== 5) return notify('Внеси збор од 5 букви', true);
      if (!words.has(input)) return notify('Зборот не е во речникот', true);
      if (mode === 'practice') practice.submit(input);
      else setHistory(h => ({...h, [day]: [...(h[day] || []), input]}));
      setInput('');
      if (input === answer) notify(['Неверојатно!', 'Браво!', 'Одлично!', 'Така се прави!', 'Успеа!', 'За малку!'][guesses.length]);
    } else { const letter = normalize(value); if (letter.length === 1 && alphabet.includes(letter)) setInput(s => s.length < 5 ? s + letter : s); }
  }
  useEffect(() => {
    const handler = (e: KeyboardEvent) => { if (e.key === 'Escape') { setModal(null); return; } if (e.ctrlKey || e.metaKey || e.altKey || e.isComposing || (e.target instanceof HTMLElement && (e.target.closest('input,textarea,select') || (e.target.closest('button') && (e.key === 'Enter' || e.key === ' '))))) return; if (e.key === 'Enter' || e.key === 'Backspace' || alphabet.includes(normalize(e.key))) { e.preventDefault(); key(e.key); } };
    window.addEventListener('keydown', handler); return () => window.removeEventListener('keydown', handler);
  });
  useEffect(() => {
    if (!modal) return;
    const root = document.documentElement;
    const previousOverflow = root.style.overflow;
    root.style.overflow = 'hidden';
    const viewport = window.visualViewport;
    const updateViewport = () => {
      root.style.setProperty('--visible-height', `${viewport?.height ?? window.innerHeight}px`);
      root.style.setProperty('--visible-top', `${viewport?.offsetTop ?? 0}px`);
    };
    updateViewport();
    viewport?.addEventListener('resize', updateViewport);
    viewport?.addEventListener('scroll', updateViewport);
    window.addEventListener('resize', updateViewport);
    return () => {
      root.style.overflow = previousOverflow;
      root.style.removeProperty('--visible-height'); root.style.removeProperty('--visible-top');
      viewport?.removeEventListener('resize', updateViewport);
      viewport?.removeEventListener('scroll', updateViewport);
      window.removeEventListener('resize', updateViewport);
    };
  }, [modal]);
  useEffect(() => { if (!modal) return; const previous = document.activeElement as HTMLElement; const dialog = document.querySelector<HTMLElement>('[role="dialog"]')!; dialog.focus(); const trap = (e: KeyboardEvent) => { if (e.key !== 'Tab') return; const nodes = [...dialog.querySelectorAll<HTMLElement>('button:not(:disabled),a[href],input:not(:disabled),textarea:not(:disabled),select:not(:disabled)')]; const first = nodes[0], last = nodes[nodes.length - 1]; if (e.shiftKey && (document.activeElement === first || document.activeElement === dialog)) { e.preventDefault(); last.focus(); } else if (!e.shiftKey && document.activeElement === last) { e.preventDefault(); first.focus(); } }; dialog.addEventListener('keydown', trap); return () => { dialog.removeEventListener('keydown', trap); previous?.focus(); }; }, [modal]);
  const marks: Record<string, Mark> = {};
  const rank = {absent: 0, present: 1, correct: 2};
  guesses.forEach(g => score(g, answer).forEach((m, i) => { if (!(g[i] in marks) || rank[m] > rank[marks[g[i]]]) marks[g[i]] = m; }));
  const played = Object.entries(history).filter(([d,g]) => g.length === 6 || (g.length > 0 && answerForDate(d) === g[g.length - 1]));
  const results = played.map(([d,g]) => ({d, count: g.length, win: g[g.length - 1] === answerForDate(d)}));
  const wins = results.filter(r => r.win);
  let best = 0, run = 0, previous = -Infinity;
  results.sort((a,b) => a.d.localeCompare(b.d)).forEach(r => { const n = puzzleNumber(r.d); run = r.win ? (n === previous + 1 ? run + 1 : 1) : 0; best = Math.max(best, run); previous = n; });
  async function share(sharedMode: 'daily' | 'practice' = mode) {
    const sharedGuesses = sharedMode === 'daily' ? dailyGuesses : practice.game.guesses;
    const sharedAnswer = sharedMode === 'daily' ? dailyAnswer : practice.game.answer;
    const sharedWon = sharedGuesses.includes(sharedAnswer);
    const colors = {correct: '🟩', present: '🟨', absent: '⬜'};
    const title = sharedMode === 'daily' ? `Говорле #${number}` : `Говорле · Вежба #${practice.game.round}`;
    const text = `${title} ${sharedWon ? sharedGuesses.length : 'X'}/6\n\n${sharedGuesses.map(g => score(g, sharedAnswer).map(m => colors[m]).join('')).join('\n')}`;
    if (navigator.share && window.matchMedia('(pointer: coarse)').matches) {
      try { await navigator.share({text}); return; }
      catch (error) { if (error instanceof DOMException && error.name === 'AbortError') return; }
    }
    try { await navigator.clipboard.writeText(text); setCopied(true); setTimeout(() => setCopied(false), 2500); }
    catch { setShareText(text); setModal('share'); }
  }
  return <div className="app">
    <div className="account-bar"><span>{account.loading ? 'Се вчитува сметката…' : account.user ? 'Твоето катче за зборови' : 'Играј како гостин или зачувај го напредокот'}</span><button className="text-button" onClick={() => setModal('account')} disabled={account.loading}>{account.user ? 'Мој профил' : 'Најави се'}</button></div>
    {mode === 'daily' && historyLoading && <div className="sync-message" role="status">Се вчитува напредокот…</div>}
    {mode === 'daily' && syncError && <div className="sync-message" role="status">{syncError} <button className="text-button" onClick={retry}>Обиди се повторно</button></div>}
    <header><div className="header-inner"><button className="icon" aria-label="Како се игра" onClick={() => setModal('help')}><CircleHelp size={23}/></button><a className="wordmark" href="./">говорле<span>.</span></a><div className="header-actions"><button className="icon" aria-label="Статистика" onClick={() => setModal('stats')}><ChartNoAxesColumnIncreasing size={23}/></button><button className="icon" aria-label="Поставки" onClick={() => setModal('settings')}><Settings size={22}/></button></div></div></header>
    <nav className="community-nav" aria-label="Заедница"><button onClick={() => setModal('leaderboard')}><Trophy size={15}/> Ранг-листа</button><button onClick={() => setModal('milestones')}><Award size={15}/> Достигнувања</button></nav>
    <main><div className="game-mode-tabs" role="group" aria-label="Режим на игра"><button aria-pressed={mode === 'daily'} onClick={() => setMode('daily')}>Дневен збор</button><button aria-pressed={mode === 'practice'} onClick={() => setMode('practice')}>Вежба</button></div>
    <div className="intro"><div className="edition"><span className="live-dot"/>{mode === 'daily' ? 'ЗБОРОТ НА ДЕНОТ' : 'ВРЕМЕ ЗА ВЕЖБА'}<span className="edition-number">#{mode === 'daily' ? number : practice.game.round}</span>{mode === 'practice' && <span className="practice-badge">БЕЗ РАНГИРАЊЕ</span>}</div><h1>{mode === 'daily' ? "Збогати го својот речник" : 'Вежбај колку сакаш.'}</h1><p>{mode === 'daily' ? 'Еден нов македонски збор, секој ден.' : 'Нови зборови, без притисок. Само ти и твојата љубопитност.'}</p></div>
    <div className="board-wrap"><div className="toast" role="status" aria-live="polite">{toast && <span>{toast}</span>}</div><div className="board" role="group" aria-label="Табла со шест обиди">{Array.from({length:6}, (_, row) => { const guess = guesses[row]; const value = guess || (row === guesses.length ? input : ''); const result = guess ? score(guess, answer) : null; return <div key={`${mode === 'daily' ? day : 'practice-' + practice.game.round}-${row}`} className={`board-row ${shake && row === guesses.length ? 'shake' : ''}`} aria-label={`Обид ${row + 1}${guess ? ': ' + guess : ''}`}>{Array.from({length:5}, (_, col) => <div key={col} className={`tile ${result ? result[col] : value[col] ? 'filled' : ''}`} style={{'--delay': `${col * 90}ms`} as React.CSSProperties} aria-label={value[col] ? `${value[col]}${result ? `: ${{correct:'точно место',present:'погрешно место',absent:'ја нема'}[result[col]]}` : ''}` : 'празно'}>{value[col]?.toLocaleUpperCase('mk-MK')}</div>)}</div>; })}</div></div>
    {ended ? <div className="result"><strong>{won ? 'Браво! Го погоди зборот.' : <>Зборот е <span>{answer.toLocaleUpperCase('mk-MK')}</span></>}</strong><div className="practice-result-actions"><button className="share" onClick={() => share()}>{copied ? <Check size={17}/> : <Share2 size={17}/>} {copied ? 'Копирано!' : 'Сподели'}</button>{mode === 'practice' ? <button className="share" onClick={() => practice.next()}>Нов збор</button> : <><button className="text-button" onClick={() => setModal('stats')}>Статистика</button><button className="text-button" onClick={() => setMode('practice')}>Продолжи со вежба</button></>}</div><small>{mode === 'daily' ? 'Новиот збор пристигнува на полноќ.' : 'Вежбите не влијаат на дневните резултати и достигнувања.'}</small></div> : <div className="board-caption"><span className="tiny-tiles"><i/><i/><i/></span> Секој обид е поблиску до зборот.</div>}
    {ended && !gameLoading && <WordExplanation word={answer}/>}
    <div className="keyboard" aria-label="Македонска тастатура">{rows.map((row, i) => <div className="key-row" key={row}>{i === 2 && <button className="key wide enter-key" aria-label="Внеси збор" onClick={() => key('Enter')} disabled={ended || gameLoading}>↵</button>}{[...row].map(letter => <button key={letter} className={`key ${marks[letter] || ''}`} aria-label={letter.toLocaleUpperCase('mk-MK')} onClick={() => key(letter)} disabled={ended || gameLoading}>{letter.toLocaleUpperCase('mk-MK')}</button>)}{i === 2 && <button className="key wide" aria-label="Избриши" onClick={() => key('Backspace')} disabled={ended || gameLoading}><Delete size={21}/></button>}</div>)}</div>
    {mode === 'practice' && <p className="practice-note">Вежбата се зачувува на овој уред. Не се испраќа во ранг-листата.</p>}
    <div className="input-note">Пишувај на македонска кирилица или користи ја тастатурата погоре.</div></main>
    <footer><span>Мал предизвик. Богат јазик.</span><span>Направено за љубителите на кур <span className="footer-star">✳</span></span></footer>
    {modal && <div className="overlay" onClick={() => setModal(null)}><section className={`modal ${modal === 'leaderboard' || modal === 'milestones' ? 'community-modal' : ''}`} role="dialog" aria-modal="true" aria-labelledby="modal-title" tabIndex={-1} onClick={e => e.stopPropagation()}><button className="icon close" aria-label="Затвори" onClick={() => setModal(null)}><X/></button><span className="modal-kicker">ГОВОРЛЕ</span><h2 id="modal-title">{modal === 'share' ? 'Сподели го резултатот' : modal === 'leaderboard' ? 'Глобална ранг-листа' : modal === 'milestones' ? 'Твоите достигнувања' : modal === 'account' ? 'Твојата сметка' : modal === 'help' ? 'Како се игра' : modal === 'stats' ? 'Твојата статистика' : 'По твој вкус'}</h2>
    {modal === 'help' && <><p>Погоди го зборот од <b>пет букви</b> во најмногу <b>шест обиди</b>. По секој обид, боите ќе ти покажат колку си блиску.</p><div className="example">{[...'КНИГА'].map((l,i) => <span className={`tile ${i === 0 ? 'correct' : i === 2 ? 'present' : ''}`} key={i}>{l}</span>)}</div><ul className="legend"><li><i className="correct"/>Зелено — буквата е на точното место.</li><li><i className="present"/>Жолто — буквата е на друго место.</li><li><i className="absent"/>Сиво — буквата ја нема, или се повторува премногу пати.</li></ul><p>Љ, Њ и Џ се по една буква. Ѓ и Ќ се различни од Г и К. Прифатени се и зборовни форми од речникот.</p><p className="muted">Дневен збор: ист предизвик за сите, со нов збор на полноќ по скопско време. Вежба: неограничени игри што не влијаат на поени, низи и достигнувања.</p></>}
    {modal === 'stats' && <><div className="stats">{[[results.length,'Одиграни'],[results.length ? Math.round(wins.length / results.length * 100) : 0,'% победи'],[personal.currentStreak,'Низа'],[personal.bestStreak,'Најдолга']].map(([n,l]) => <div key={l}><strong>{n}</strong><span>{l}</span></div>)}</div><h3>Распределба на обиди</h3><div className="distribution">{Array.from({length:6},(_,i) => { const count = wins.filter(w => w.count === i + 1).length; return <div key={i}><span>{i+1}</span><b style={{width: `${Math.max(8, count / Math.max(1,...Array.from({length:6},(_,n) => wins.filter(w => w.count === n+1).length)) * 90)}%`}}>{count}</b></div>; })}</div><p className="muted">{account.user ? 'Статистиката се синхронизира со твојата сметка.' : 'Гостинската статистика се чува на овој уред.'}</p>{dailyEnded && <button className="share" onClick={() => share('daily')}><Share2 size={17}/>{copied ? 'Копирано!' : 'Сподели го резултатот'}</button>}</>}
    {modal === 'settings' && <><div className="setting"><div><b>{dark ? <Moon size={18}/> : <Sun size={18}/>} Темна тема</b><p>За вечерните љубители на зборови.</p></div><button role="switch" aria-checked={dark} aria-label="Темна тема" className={`toggle ${dark ? 'on' : ''}`} onClick={() => setDark(!dark)}><span/></button></div><div className="setting"><div><b>Висок контраст</b><p>Портокалови и сини показатели.</p></div><button role="switch" aria-checked={contrast} aria-label="Висок контраст" className={`toggle ${contrast ? 'on' : ''}`} onClick={() => setContrast(!contrast)}><span/></button></div><p className="muted">Независна македонска игра инспирирана од Wordle. Не е поврзана со The New York Times.</p><p className="muted">Зборовна база: <a href="https://github.com/whoeverest/macedonian-words" target="_blank" rel="noreferrer">macedonian-words</a>. Листата не е официјален речнички извоз.</p></>}
    {modal === 'account' && <Account user={account.user} recovery={account.recovery} finishRecovery={account.finishRecovery}/>}
    {modal === 'leaderboard' && <Leaderboard userId={account.user?.id}/>}
    {modal === 'milestones' && <Milestones milestones={personal.milestones} signedIn={Boolean(account.user)} loading={historyLoading}/>}
    {modal === 'share' && <div className="share-fallback"><p>Избери го текстот и копирај го преку менито на телефонот или прелистувачот.</p><textarea ref={shareField} aria-label="Резултат за споделување" readOnly value={shareText}/><button className="share" onClick={() => {shareField.current?.focus(); shareField.current?.select();}}>Избери текст</button></div>}
    </section></div>}
  </div>;
}
createRoot(document.getElementById('root')!).render(<React.StrictMode><App/></React.StrictMode>);
