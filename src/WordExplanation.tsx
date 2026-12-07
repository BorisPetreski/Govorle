import { BookOpen, ExternalLink } from 'lucide-react';
import { dictionaryUrl, explanations } from './definitions';

export function WordExplanation({word}: {word: string}) {
  const entry = explanations[word];
  return <section className="word-explanation" aria-labelledby="word-explanation-title">
    <div className="word-explanation-heading"><BookOpen size={16}/><span>ЗБОРОТ ОДБЛИЗУ</span></div>
    <div className="word-explanation-title"><h2 id="word-explanation-title">{word}</h2>{entry && <span>{entry.kind}</span>}</div>
    {entry ? <><p>{entry.meaning}</p><blockquote>{entry.example}</blockquote></> : <p>За значењето и употребата на овој збор, отвори го официјалниот речник.</p>}
    <a href={dictionaryUrl(word)} target="_blank" rel="noreferrer">Отвори во официјалниот речник <ExternalLink size={13}/></a>
    {entry && <small>Кратко објаснување и пример од Говорле. За целосните значења, погледни во речникот.</small>}
  </section>;
}
