import { ArrowUpLeft, ChevronLeft, CircleHelp, Gamepad2, Headphones, LayoutGrid, Layers3, ListOrdered, Medal, Shuffle, Sparkles, Timer, Type } from 'lucide-react';
import { Link } from 'react-router-dom';
import type { ReactNode } from 'react';
import type { Difficulty, Game } from './progress';
import { num } from './quran';

export const difficultyNames: Record<Difficulty, string> = { easy: 'سهل', medium: 'متوسط', hard: 'صعب' };
export const gameInfo = [
  { id: 'choice', title: 'ضع دائرة', desc: 'اختر الإجابة الصحيحة من بين عدة خيارات.', icon: CircleHelp, color: 'mint' },
  { id: 'blank', title: 'أكمل الفراغ', desc: 'استرجع الكلمات الناقصة وأكمل موضعها.', icon: Type, color: 'sand' },
  { id: 'ayah-order', title: 'رتّب الآيات', desc: 'أعد الآيات إلى ترتيبها الصحيح في السورة.', icon: ListOrdered, color: 'lilac' },
  { id: 'memory', title: 'لعبة الذاكرة', desc: 'اكشف البطاقات واعثر على الأزواج المتطابقة.', icon: LayoutGrid, color: 'blue' },
  { id: 'audio', title: 'اسمع وأجب', desc: 'استمع إلى التلاوة وأجب عمّا سمعت.', icon: Headphones, color: 'rose' },
  { id: 'word-order', title: 'رتّب الكلمات', desc: 'رتّب الكلمات كما وردت في الآية.', icon: Shuffle, color: 'mint' },
  { id: 'speed', title: 'تحدّي السرعة', desc: 'راجع ما حفظت في تحدٍّ قصير، مع وقت أو بدونه.', icon: Timer, color: 'sand' },
  { id: 'challenge', title: 'التحدّي الشامل', desc: 'اختبر حفظك بأسئلة متنوعة من اختيارك.', icon: Layers3, color: 'lilac' },
] as const;

export const gameName = (id: Game) => gameInfo.find(info => info.id === id)!.title;

export function Title({ title, desc, children }: { title: string; desc?: string; children?: ReactNode }) {
  return <header className="page-title"><div><h1>{title}</h1>{desc && <p>{desc}</p>}</div>{children}</header>;
}
export function SectionTitle({ title, to, action }: { title: string; to?: string; action?: string }) {
  return <div className="section-title"><h2>{title}</h2>{to && <Link to={to}>{action} <ChevronLeft size={16} aria-hidden="true" /></Link>}</div>;
}
export function Meter({ value, label }: { value: number; label: string }) {
  return <div className="meter" role="progressbar" aria-label={label} aria-valuemin={0} aria-valuemax={100} aria-valuenow={value}><span style={{ width: `${value}%` }} /></div>;
}
export function Ring({ value, children, label }: { value: number; children?: ReactNode; label: string }) {
  return <div className="ring" style={{ background: `conic-gradient(var(--green) ${value}%, var(--track) 0)` }} role="img" aria-label={label}>
    <div>{children ?? <strong>{num(value)}٪</strong>}</div>
  </div>;
}
export function Empty({ title, desc, to, action, kind = 'spark' }: { title: string; desc: string; to?: string; action?: string; kind?: 'game' | 'award' | 'spark' }) {
  const Icon = kind === 'game' ? Gamepad2 : kind === 'award' ? Medal : Sparkles;
  return <div className="empty"><span className="tile-icon mint"><Icon size={23} aria-hidden="true" /></span><strong>{title}</strong><p>{desc}</p>
    {to && <Link className="button secondary" to={to}>{action}</Link>}
  </div>;
}
export function GameCards({ featured = false }: { featured?: boolean }) {
  return <div className={`games-grid ${featured ? 'featured' : ''}`}>{gameInfo.slice(0, featured ? 4 : undefined).map(({ id, title, desc, icon: Icon, color }) =>
    <Link key={id} to={`/games/${id}`} className={`game-card ${color}`}>
      <span className="tile-icon"><Icon size={24} aria-hidden="true" /></span>
      <ArrowUpLeft className="game-arrow" size={17} aria-hidden="true" />
      <h3>{title}</h3><p>{desc}</p>
    </Link>
  )}</div>;
}
