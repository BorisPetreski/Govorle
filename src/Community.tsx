import { useEffect, useState } from 'react';
import { Award, Check, LockKeyhole, RefreshCw, Trophy } from 'lucide-react';
import { supabase } from './supabase';
import type { Milestone } from './achievements';

type Leader = {rank: number; display_name: string; points: number; wins: number; played: number; average_attempts: number | null; is_me: boolean};
export function Leaderboard({userId}: {userId?: string}) {
  const [period, setPeriod] = useState('week');
  const [rows, setRows] = useState<Leader[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [revision, retry] = useState(0);
  useEffect(() => {
    let active = true;
    setLoading(true); setError(''); setRows([]);
    void (async () => {
      try {
        if (!supabase) { setError('Рангирањето сè уште не е достапно.'); return; }
        const {data, error} = await supabase.rpc('get_leaderboard', {period});
        if (error) throw error;
        if (active) setRows(data || []);
      } catch { if (active) setError('Ранг-листата не може да се вчита. Обиди се повторно подоцна.'); }
      finally { if (active) setLoading(false); }
    })();
    return () => {active = false;};
  }, [period, revision, userId]);
  return <div className="community">
    <p className="community-intro">Мал дневен предизвик. Големо друштво љубители на зборови.</p>
    <div className="period-tabs" role="group" aria-label="Период на рангирање">{[['today','Денес'],['week','Оваа недела'],['all','Сите времиња']].map(([value,label]) => <button key={value} aria-pressed={period === value} onClick={() => setPeriod(value)}>{label}</button>)}</div>
    <button className="text-button leaderboard-refresh" disabled={loading} onClick={() => retry(n => n+1)}><RefreshCw size={13}/> Освежи резултати</button>
    {loading ? <p role="status">Се вчитува ранг-листата…</p> : error ? <div role="alert"><p>{error}</p><button className="text-button" onClick={() => retry(n => n+1)}><RefreshCw size={14}/> Обиди се повторно</button></div> : !rows.length ? <div className="community-empty"><Trophy size={36}/><h3>Првото место те чека.</h3><p>Вклучи јавно рангирање во профилот и заврши го денешниот предизвик.</p></div> : <div className="leaderboard-scroll"><table className="leaderboard-table"><caption className="sr-only">Глобална ранг-листа</caption><thead><tr><th scope="col">Место</th><th scope="col">Играч</th><th scope="col">Поени</th><th scope="col">Победи</th></tr></thead><tbody>{rows.map((row,i) => <tr key={i} className={row.is_me ? 'your-rank' : ''}><td><span className={`rank-badge rank-${row.rank}`}>{row.rank}</span></td><th scope="row">{row.display_name}{row.is_me && <span className="you-tag">ТИ</span>}<small>{row.played} одиграни · {row.average_attempts ? Number(row.average_attempts).toFixed(1) : '—'} просек во победи</small></th><td><strong>{row.points}</strong></td><td>{row.wins}</td></tr>)}</tbody></table></div>}
    <div className="scoring-note"><b>Како се освојуваат поени?</b><p>Победа во 1 обид = 6 поени, во 2 = 5, сè до 1 поен во 6 обиди. Пораз = 0. При ист број поени, предност имаат повеќе победи, па помалку обиди.</p><p>Се бројат резултати завршени истиот ден, по скопско време. Неделата почнува во понеделник. Топ 50 и твоето место ако си подолу. Точните изедначувања делат место.</p></div>
    <p className="muted">Јавно рангирање се вклучува во „Мој профил“. Се прикажуваат само корисничкото име и резултатите. Е-поштата и обидите остануваат приватни.</p>
    {!userId && <p className="muted">Најави се за да учествуваш.</p>}
  </div>;
}

export function Milestones({milestones, signedIn, loading}: {milestones: Milestone[]; signedIn: boolean; loading: boolean}) {
  if (loading) return <p role="status">Се вчитуваат достигнувањата…</p>;
  const unlocked = milestones.filter(m => m.unlocked).length;
  return <div className="community"><div className="milestone-summary"><Award size={32}/><div><strong>{unlocked} од {milestones.length}</strong><span>отклучени достигнувања</span></div></div><p className="community-intro">Секој збор е мал чекор напред. Изгради ја твојата збирка победи.</p><div className="milestone-grid">{milestones.map(m => <article key={m.id} className={`milestone-card ${m.unlocked ? 'unlocked' : ''}`}><div className="milestone-icon">{m.unlocked ? <Award size={24}/> : <LockKeyhole size={21}/>}</div><h3>{m.title}</h3><p>{m.description}</p><div className="milestone-progress" role="progressbar" aria-label={m.title} aria-valuenow={m.current} aria-valuemin={0} aria-valuemax={m.target}><span style={{width: `${m.current / m.target * 100}%`}}/></div><small>{m.unlocked ? <><Check size={12}/> Отклучено</> : `${m.current} / ${m.target}`}</small></article>)}</div><p className="muted">{signedIn ? 'Достигнувањата се пресметуваат од твоите зачувани игри.' : 'Гостинските достигнувања се чуваат само на овој уред. Напредокот на сметка е одделен.'}</p></div>;
}
