import React, { useEffect, useRef, useState } from 'react';
import { createRoot } from 'react-dom/client';
import { ChartNoAxesColumnIncreasing, CircleHelp, Settings, X, Delete, Sun, Moon, Share2, Check } from 'lucide-react';
import dictionary from '../words-5-mk.txt?raw';
import { alphabet, answerCandidates, dateKey, normalize, puzzleNumber, score, type Mark } from './game';
import './style.css';

const words = new Set(dictionary.split(/\r?\n/).map(normalize));
const answers = [...new Set(answerCandidates)].filter(w => words.has(w));
const rows = ['љњертѕуиопш', 'асдфгхјклчќ', 'жзџцвбнмѓ'];
const read = <T,>(key: string, fallback: T): T => { try { return JSON.parse(localStorage.getItem(key) || 'null') ?? fallback; } catch { return fallback; } };
type History = Record<string, string[]>;
function App() {
  const [day, setDay] = useState(dateKey());
  const [history, setHistory] = useState<History>(() => read('govorle-history-v1', {}));
  const [input, setInput] = useState('');
  const [modal, setModal] = useState<'help' | 'stats' | 'settings' | null>(null);
  const [toast, setToast] = useState('');
  const [shake, setShake] = useState(false);
  const [dark, setDark] = useState(() => read('govorle-dark', false));
  const [contrast, setContrast] = useState(() => read('govorle-contrast', false));
  const [copied, setCopied] = useState(false);
  const timer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  const number = puzzleNumber(day);
  const answer = answers[((number - 1) % answers.length + answers.length) % answers.length];
  const guesses = history[day] || [];
  const won = guesses.includes(answer);
  const ended = won || guesses.length === 6;
  useEffect(() => { const id = setInterval(() => setDay(dateKey()), 1000); return () => clearInterval(id); }, []);
  useEffect(() => { setInput(''); setModal(null); }, [day]);
  useEffect(() => { try { localStorage.setItem('govorle-history-v1', JSON.stringify(history)); } catch { /* Storage may be unavailable. */ } }, [history]);
  useEffect(() => { document.documentElement.dataset.theme = dark ? 'dark' : 'light'; document.documentElement.dataset.contrast = String(contrast); try { localStorage.setItem('govorle-dark', JSON.stringify(dark)); localStorage.setItem('govorle-contrast', JSON.stringify(contrast)); } catch { /* Keep settings in memory. */ } }, [dark, contrast]);
  function notify(message: string, invalid = false) { setToast(message); clearTimeout(timer.current); timer.current = setTimeout(() => setToast(''), 2600); if (invalid) { setShake(true); setTimeout(() => setShake(false), 500); } }
  function key(value: string) {
    if (document.activeElement instanceof HTMLButtonElement) document.activeElement.blur();
    if (modal || ended) return;
    if (value === 'Backspace') setInput(s => s.slice(0, -1));
    else if (value === 'Enter') {
      if (input.length !== 5) return notify('Внеси збор од 5 букви', true);
      if (!words.has(input)) return notify('Зборот не е во речникот', true);
      setHistory(h => ({...h, [day]: [...(h[day] || []), input]})); setInput('');
      if (input === answer) notify(['Неверојатно!', 'Браво!', 'Одлично!', 'Така се прави!', 'Успеа!', 'За малку!'][guesses.length]);
    } else { const letter = normalize(value); if (letter.length === 1 && alphabet.includes(letter)) setInput(s => s.length < 5 ? s + letter : s); }
  }
  useEffect(() => {
    const handler = (e: KeyboardEvent) => { if (e.key === 'Escape') { setModal(null); return; } if (e.ctrlKey || e.metaKey || e.altKey || e.isComposing || (e.target instanceof HTMLElement && e.target.closest('button,input'))) return; if (e.key === 'Enter' || e.key === 'Backspace' || alphabet.includes(normalize(e.key))) { e.preventDefault(); key(e.key); } };
    window.addEventListener('keydown', handler); return () => window.removeEventListener('keydown', handler);
  });
  useEffect(() => { if (!modal) return; const previous = document.activeElement as HTMLElement; const dialog = document.querySelector<HTMLElement>('[role="dialog"]')!; dialog.focus(); const trap = (e: KeyboardEvent) => { if (e.key !== 'Tab') return; const nodes = [...dialog.querySelectorAll<HTMLElement>('button,a[href]')]; const first = nodes[0], last = nodes[nodes.length - 1]; if (e.shiftKey && (document.activeElement === first || document.activeElement === dialog)) { e.preventDefault(); last.focus(); } else if (!e.shiftKey && document.activeElement === last) { e.preventDefault(); first.focus(); } }; dialog.addEventListener('keydown', trap); return () => { dialog.removeEventListener('keydown', trap); previous?.focus(); }; }, [modal]);
  const marks: Record<string, Mark> = {};
  const rank = {absent: 0, present: 1, correct: 2};
  guesses.forEach(g => score(g, answer).forEach((m, i) => { if (!(g[i] in marks) || rank[m] > rank[marks[g[i]]]) marks[g[i]] = m; }));
  const played = Object.entries(history).filter(([d,g]) => g.length === 6 || (g.length > 0 && answers[((puzzleNumber(d) - 1) % answers.length + answers.length) % answers.length] === g[g.length - 1]));
  const results = played.map(([d,g]) => ({d, count: g.length, win: g[g.length - 1] === answers[((puzzleNumber(d) - 1) % answers.length + answers.length) % answers.length]}));
  const wins = results.filter(r => r.win);
  let best = 0, run = 0, previous = -Infinity;
  results.sort((a,b) => a.d.localeCompare(b.d)).forEach(r => { const n = puzzleNumber(r.d); run = r.win ? (n === previous + 1 ? run + 1 : 1) : 0; best = Math.max(best, run); previous = n; });
  async function share() { const colors = {correct: '🟩', present: '🟨', absent: '⬜'}; const text = `Говорле #${number} ${won ? guesses.length : 'X'}/6\n\n${guesses.map(g => score(g, answer).map(m => colors[m]).join('')).join('\n')}`; try { await navigator.clipboard.writeText(text); setCopied(true); setTimeout(() => setCopied(false), 2500); } catch { notify('Копирањето не е достапно во овој прелистувач.'); } }
  return <div className="app">
    <header><div className="header-inner"><button className="icon" aria-label="Како се игра" onClick={() => setModal('help')}><CircleHelp size={23}/></button><a className="wordmark" href="./">говорле<span>.</span></a><div className="header-actions"><button className="icon" aria-label="Статистика" onClick={() => setModal('stats')}><ChartNoAxesColumnIncreasing size={23}/></button><button className="icon" aria-label="Поставки" onClick={() => setModal('settings')}><Settings size={22}/></button></div></div></header>
    <main><div className="intro"><div className="edition"><span className="live-dot"/> ЗБОРОТ НА ДЕНОТ <span className="edition-number">#{number}</span></div><h1>Пет букви. Шест обиди.</h1><p>Еден нов македонски збор, секој ден.</p></div>
    <div className="board-wrap"><div className="toast" role="status" aria-live="polite">{toast && <span>{toast}</span>}</div><div className="board" role="group" aria-label="Табла со шест обиди">{Array.from({length:6}, (_, row) => { const guess = guesses[row]; const value = guess || (row === guesses.length ? input : ''); const result = guess ? score(guess, answer) : null; return <div key={`${day}-${row}`} className={`board-row ${shake && row === guesses.length ? 'shake' : ''}`} aria-label={`Обид ${row + 1}${guess ? ': ' + guess : ''}`}>{Array.from({length:5}, (_, col) => <div key={col} className={`tile ${result ? result[col] : value[col] ? 'filled' : ''}`} style={{'--delay': `${col * 90}ms`} as React.CSSProperties} aria-label={value[col] ? `${value[col]}${result ? `: ${{correct:'точно место',present:'погрешно место',absent:'ја нема'}[result[col]]}` : ''}` : 'празно'}>{value[col]?.toLocaleUpperCase('mk-MK')}</div>)}</div>; })}</div></div>
    {ended ? <div className="result"><strong>{won ? 'Браво! Го погоди зборот.' : <>Денешниот збор е <span>{answer.toLocaleUpperCase('mk-MK')}</span></>}</strong><div><button className="share" onClick={share}>{copied ? <Check size={17}/> : <Share2 size={17}/>} {copied ? 'Копирано!' : 'Сподели'}</button><button className="text-button" onClick={() => setModal('stats')}>Статистика</button></div><small>Новиот збор пристигнува на полноќ.</small></div> : <div className="board-caption"><span className="tiny-tiles"><i/><i/><i/></span> Секој обид е поблиску до зборот.</div>}
    <div className="keyboard" aria-label="Македонска тастатура">{rows.map((row, i) => <div className="key-row" key={row}>{i === 2 && <button className="key wide" onClick={() => key('Enter')} disabled={ended}>ВНЕС</button>}{[...row].map(letter => <button key={letter} className={`key ${marks[letter] || ''}`} aria-label={letter.toLocaleUpperCase('mk-MK')} onClick={() => key(letter)} disabled={ended}>{letter.toLocaleUpperCase('mk-MK')}</button>)}{i === 2 && <button className="key wide" aria-label="Избриши" onClick={() => key('Backspace')} disabled={ended}><Delete size={21}/></button>}</div>)}</div>
    <div className="input-note">Пишувај на македонска кирилица или користи ја тастатурата погоре.</div></main>
    <footer><span>Мал предизвик. Богат јазик.</span><span>Направено за љубителите на зборови <span className="footer-star">✳</span></span></footer>
    {modal && <div className="overlay" onClick={() => setModal(null)}><section className="modal" role="dialog" aria-modal="true" aria-labelledby="modal-title" tabIndex={-1} onClick={e => e.stopPropagation()}><button className="icon close" aria-label="Затвори" onClick={() => setModal(null)}><X/></button><span className="modal-kicker">ГОВОРЛЕ</span><h2 id="modal-title">{modal === 'help' ? 'Како се игра' : modal === 'stats' ? 'Твојата статистика' : 'По твој вкус'}</h2>
    {modal === 'help' && <><p>Погоди го зборот од <b>пет букви</b> во најмногу <b>шест обиди</b>. По секој обид, боите ќе ти покажат колку си блиску.</p><div className="example">{[...'КНИГА'].map((l,i) => <span className={`tile ${i === 0 ? 'correct' : i === 2 ? 'present' : ''}`} key={i}>{l}</span>)}</div><ul className="legend"><li><i className="correct"/>Зелено — буквата е на точното место.</li><li><i className="present"/>Жолто — буквата е на друго место.</li><li><i className="absent"/>Сиво — буквата ја нема, или се повторува премногу пати.</li></ul><p>Љ, Њ и Џ се по една буква. Ѓ и Ќ се различни од Г и К. Прифатени се и зборовни форми од речникот.</p><p className="muted">Истиот збор за сите. Нов предизвик на полноќ по скопско време.</p></>}
    {modal === 'stats' && <><div className="stats">{[[results.length,'Одиграни'],[results.length ? Math.round(wins.length / results.length * 100) : 0,'% победи'],[run,'Низа*'],[best,'Најдолга']].map(([n,l]) => <div key={l}><strong>{n}</strong><span>{l}</span></div>)}</div><h3>Распределба на обиди</h3><div className="distribution">{Array.from({length:6},(_,i) => { const count = wins.filter(w => w.count === i + 1).length; return <div key={i}><span>{i+1}</span><b style={{width: `${Math.max(8, count / Math.max(1,...Array.from({length:6},(_,n) => wins.filter(w => w.count === n+1).length)) * 90)}%`}}>{count}</b></div>; })}</div><p className="muted">Статистиката се чува само во овој прелистувач. *Низата завршува со последниот одигран ден.</p>{ended && <button className="share" onClick={share}><Share2 size={17}/>{copied ? 'Копирано!' : 'Сподели го резултатот'}</button>}</>}
    {modal === 'settings' && <><div className="setting"><div><b>{dark ? <Moon size={18}/> : <Sun size={18}/>} Темна тема</b><p>За вечерните љубители на зборови.</p></div><button role="switch" aria-checked={dark} aria-label="Темна тема" className={`toggle ${dark ? 'on' : ''}`} onClick={() => setDark(!dark)}><span/></button></div><div className="setting"><div><b>Висок контраст</b><p>Портокалови и сини показатели.</p></div><button role="switch" aria-checked={contrast} aria-label="Висок контраст" className={`toggle ${contrast ? 'on' : ''}`} onClick={() => setContrast(!contrast)}><span/></button></div><p className="muted">Независна македонска игра инспирирана од Wordle. Не е поврзана со The New York Times.</p><p className="muted">Зборовна база: <a href="https://github.com/whoeverest/macedonian-words" target="_blank" rel="noreferrer">macedonian-words</a>. Листата не е официјален речнички извоз.</p></>}
    </section></div>}
  </div>;
}
createRoot(document.getElementById('root')!).render(<React.StrictMode><App/></React.StrictMode>);
