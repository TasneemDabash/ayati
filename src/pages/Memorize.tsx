import { BookmarkCheck, BookOpen, Check, ChevronLeft, ChevronRight, Eye, EyeOff, Headphones, Layers3, ListOrdered, Repeat, Sparkles, Volume2 } from 'lucide-react';
import { useEffect, useState } from 'react';
import { Link, useNavigate, useParams, useSearchParams } from 'react-router-dom';
import { AudioBar, useAudio } from '../audio';
import { useApp } from '../context';
import { dayKey, markStudy, percent, type Mode, type Plan } from '../progress';
import { num, type Surah } from '../quran';
import { Meter, Title } from '../ui';
import { QuranText, StudyAudioSettings, VerseEnd } from './Reader';

const modeInfo = [
  { id: 'read', name: 'اقرأ واحفظ', icon: BookOpen, desc: 'اقرأ آيةً واحدة واستمع إليها، ثم سجّل حفظك.' },
  { id: 'listen', name: 'استمع وكرّر', icon: Headphones, desc: 'اختر عدد التكرارات واستمع للآية بالوتيرة التي تناسبك.' },
  { id: 'hide', name: 'أخفِ الآية وسمّع', icon: EyeOff, desc: 'أخفِ نص الآية وسمّعها لنفسك ثم أظهرها للتحقّق.' },
  { id: 'progressive', name: 'الحفظ التدريجي', icon: ListOrdered, desc: 'احفظ آيةً جديدة ثم راجع الآيات التي سبقتها بالتسلسل.' },
  { id: 'range', name: 'حفظ مجموعة آيات', icon: Layers3, desc: 'حدّد أول آية وآخر آية للعمل على مجموعة من السورة.' },
] as const;
function Study({ surah, starting, revealReview }: { surah: Surah; starting?: number; revealReview: boolean }) {
  const { quran, profile, update } = useApp();
  const navigate = useNavigate();
  const saved = profile.plans[surah.id];
  const startAt = starting ? Math.min(surah.count, Math.max(1, starting)) : undefined;
  const plan: Plan = startAt && (!saved || saved.current !== startAt || (revealReview && saved.mode !== 'hide')) ?
    { mode: revealReview ? 'hide' : (saved?.mode ?? 'read'), current: startAt, start: 1, end: surah.count } :
    (saved ?? { mode: 'read', current: 1, start: 1, end: surah.count });
  const [hidden, setHidden] = useState(revealReview);
  const [reviewing, setReviewing] = useState(false);
  const [notice, setNotice] = useState('');
  const { play, stop, state } = useAudio();
  const mode = modeInfo.find(item => item.id === plan.mode)!;
  const verse = surah.verses[plan.current - 1];
  const studied = profile.verses[verse.ref];
  const learned = surah.verses.filter(ayah => profile.verses[ayah.ref]?.memorized).length;
  const settings = profile.settings;
  const changePlan = (draft: Partial<Plan>) => {
    const next = { ...plan, ...draft };
    update(item => {
      item.plans[surah.id] = next;
      item.recent[surah.id] = new Date().toISOString();
      item.last = surah.verses[next.current - 1].ref;
    });
    if (starting) navigate(`/memorize/${surah.id}`, { replace: true });
  };
  const changeMode = (next: Mode) => {
    stop();
    setHidden(next === 'hide');
    setReviewing(false);
    setNotice('');
    changePlan({ mode: next, start: next === 'range' ? plan.start : 1, end: next === 'range' ? plan.end : surah.count });
  };
  const move = (number: number) => {
    stop();
    setHidden(plan.mode === 'hide');
    setNotice('');
    changePlan({ current: Math.min(plan.end, Math.max(plan.start, number)) });
  };
  useEffect(() => stop, [stop]);
  const recite = (start: number, end: number, single = false, loop = false, repeat = 1) => {
    const sequence = surah.verses.slice(start - 1, end).map(ayah => ayah.ref);
    play(sequence, single ? plan.current - start : 0, {
      single, loop, repeat, speed: settings.speed, gap: settings.gap, reciter: settings.reciter,
      onPlayed: key => update(item => markStudy(item, quran, key, 'listen')),
    });
  };
  const remember = () => {
    update(item => {
      item.plans[surah.id] = plan;
      markStudy(item, quran, verse.ref, 'memorize');
    });
    setNotice(learned === surah.count - 1 ? 'أحسنت! سجّلت حفظ السورة كاملةً.' : `سُجّل حفظ الآية ${num(verse.number)}.`);
    if (starting) navigate(`/memorize/${surah.id}`, { replace: true });
  };
  const rows = plan.mode === 'progressive' && reviewing ? surah.verses.slice(0, plan.current) : [verse];
  return <>
    <Title title="الحفظ" desc="اختر طريقة الحفظ التي تناسبك. تقدّم الحفظ هنا يعتمد على تسجيلك الشخصي.">
      <Link className="button primary" to={`/memorize/record?surah=${surah.id}`}><BookmarkCheck size={18} aria-hidden="true" /> تسجيل الحفظ</Link>
    </Title>
    <div className="study-top panel"><label>السورة<select value={surah.id} onChange={event => navigate(`/memorize/${event.target.value}`)}>{quran.surahs.map(item => <option key={item.id} value={item.id}>{item.name}</option>)}</select></label>
      <div><div className="spread"><strong>حفظ سورة {surah.name}</strong><span>{num(learned)} / {num(surah.count)}</span></div><Meter value={percent(learned, surah.count)} label="تقدّم الحفظ" /></div>
      <Link className="button secondary" to={`/read/${surah.id}`}><BookOpen size={17} /> قراءة السورة</Link>
    </div>
    <div className="mode-grid" aria-label="طرق الحفظ">{modeInfo.map(({ id, name, icon: Icon }) => <button className="mode-button panel" key={id}
      aria-pressed={plan.mode === id} onClick={() => changeMode(id)}><Icon size={20} aria-hidden="true" />{name}</button>)}</div>
    <section className="study-card panel">
      <header className="spread"><div><h2>{mode.name}</h2><p>{mode.desc}</p></div><span className="chapter-number">{num(plan.current)}</span></header>
      {(plan.mode === 'range' || plan.mode === 'listen') && <div className="inline-settings inset">
        {plan.mode === 'range' && <>
          <label>من الآية<select value={plan.start} onChange={event => { const start = +event.target.value; stop(); changePlan({ start, end: Math.max(plan.end, start), current: Math.max(start, plan.current) }); }}>
            {surah.verses.map(ayah => <option value={ayah.number} key={ayah.ref}>{num(ayah.number)}</option>)}</select></label>
          <label>إلى الآية<select value={plan.end} onChange={event => { const end = +event.target.value; stop(); changePlan({ end, current: Math.min(end, plan.current) }); }}>
            {surah.verses.slice(plan.start - 1).map(ayah => <option value={ayah.number} key={ayah.ref}>{num(ayah.number)}</option>)}</select></label>
        </>}
        <StudyAudioSettings settings={settings} change={change => update(item => Object.assign(item.settings, change))} repeat />
      </div>}
      <div className="study-verse">
        {plan.mode === 'hide' && hidden ? <div className="hidden-verse"><EyeOff size={29} aria-hidden="true" /><p>سمّع الآية لنفسك، ثم أظهرها للتحقّق.</p></div> :
          rows.map(ayah => <p className={state.current === ayah.ref ? 'playing' : undefined} key={ayah.ref}><QuranText>{ayah.text}</QuranText> <VerseEnd number={ayah.number} /></p>)}
      </div>
      <div className="actions">
        <button className="button secondary" onClick={() => recite(plan.start, plan.end, true, false, plan.mode === 'listen' ? settings.repeat : 1)}><Volume2 size={18} /> {plan.mode === 'listen' ? 'شغّل التكرار' : 'استمع إلى الآية'}</button>
        {plan.mode === 'hide' && <button className="button secondary" onClick={() => setHidden(!hidden)}>{hidden ? <Eye size={18} /> : <EyeOff size={18} />}{hidden ? 'أظهر الآية' : 'أخفِ الآية'}</button>}
        {plan.mode === 'progressive' && <><button className="button secondary" disabled={plan.current === 1} onClick={() => setReviewing(!reviewing)}>{reviewing ? 'عرض الآية الحالية' : 'عرض التسلسل إلى هنا'}</button>
          {reviewing && <button className="button secondary" onClick={() => recite(1, plan.current)}>استمع إلى التسلسل</button>}</>}
        {plan.mode === 'range' && <><button className="button secondary" onClick={() => recite(plan.start, plan.end)}>استمع إلى المجموعة</button>
          <button className="button secondary" onClick={() => recite(plan.start, plan.end, false, true)}><Repeat size={17} /> كرّر المجموعة</button></>}
      </div>
      <AudioBar />
      <div className="study-response">
        <div className="actions">
          <button className="button primary" disabled={!!studied?.memorized} onClick={remember}><Check size={18} />{studied?.memorized ? 'تمّ تسجيل الحفظ' : 'سجّل الآية كمحفوظة'}</button>
          <button className="button quiet" onClick={() => { update(item => { item.plans[surah.id] = plan; const progress = item.verses[verse.ref] ??= {}; progress.due = dayKey(); progress.level = 0; }); setNotice('أُضيفت الآية إلى مراجعة اليوم.'); }}><Repeat size={17} /> تحتاج إلى مراجعة</button>
        </div>
        <p role="status" className="success-text">{notice && <><Sparkles size={17} aria-hidden="true" />{notice}</>}</p>
      </div>
      <nav className="spread page-links" aria-label="التنقّل بين الآيات">
        <button className="button secondary" disabled={plan.current <= plan.start} onClick={() => move(plan.current - 1)}><ChevronRight size={18} /> السابقة</button>
        <span>{num(plan.current)} / {num(plan.end)}</span>
        <button className="button secondary" disabled={plan.current >= plan.end} onClick={() => move(plan.current + 1)}>التالية <ChevronLeft size={18} /></button>
      </nav>
    </section>
  </>;
}

export default function Memorize() {
  const { quran, profile } = useApp();
  const { id } = useParams();
  const [params] = useSearchParams();
  const recent = Object.keys(profile.plans).sort((a, b) => (profile.recent[+b] ?? '').localeCompare(profile.recent[+a] ?? ''))[0];
  const surah = quran.surahs[+(id || recent || 112) - 1] ?? quran.surahs[111];
  return <Study key={surah.id} surah={surah} starting={+(params.get('ayah') ?? 0) || undefined} revealReview={params.has('review')} />;
}
