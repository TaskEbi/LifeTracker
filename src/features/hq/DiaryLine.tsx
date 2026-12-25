import { useEffect, useState } from 'react';
import { questionFor } from '../../domain/hq/diary';
import { saveDiary, useHq } from './store';

/** Today's question and your line; also used in closing the day. */
export function DiaryLine({ date }: { date: string }) {
  const hq = useHq();
  const entry = hq.diary.find((e) => e.date === date);
  const [text, setText] = useState(entry?.text ?? '');
  useEffect(() => setText(entry?.text ?? ''), [entry?.text]);
  return (
    <label className="dy-line">
      <span className="dy-q">{questionFor(date)}</span>
      <textarea className="i-textarea" value={text} onChange={(e) => setText(e.target.value)} onBlur={() => text.trim() !== (entry?.text ?? '') && text.trim() && saveDiary(date, text)} placeholder="One line is enough" maxLength={1000} aria-label={questionFor(date)} />
      {entry && text.trim() === entry.text && <small className="dy-saved">Saved</small>}
    </label>
  );
}
