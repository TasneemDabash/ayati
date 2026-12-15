import { ArrowDown, ArrowLeft, ArrowUp, CheckCircle2, ChevronLeft, CircleX, Gamepad2, Headphones, Lightbulb, Pause, Play, RotateCcw, Search, Sparkles, Timer, Trophy, X } from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import { Link, useParams, useSearchParams } from 'react-router-dom';
import { AudioBar, useAudio } from '../audio';
import { useApp } from '../context';
import { difficulties, finishGame, games, newId, percent, type Attempt, type Difficulty, type Game, type Session } from '../progress';
import { generate, instructions, labelText, makeSession, orderCorrect, type Label, type Question, type Scope } from '../questions';
import { matchWords, num, searchKey, type Ayah } from '../quran';
import { difficultyNames, Empty, gameInfo, gameName, GameCards, Meter, Title } from '../ui';
import { QuranText, VerseEnd } from './Reader';

type Run = { id: string; questions: Question[]; difficulty: Difficulty; duration: number };
type ScopeMode = 'single' | 'multiple' | 'juz' | 'memorized' | 'memorized-surahs' | 'range' | 'all' | 'mistakes';
const modes: { id: ScopeMode; title: string }[] = [
  { id: 'single', title: 'سورة واحدة' }, { id: 'multiple', title: 'عدة سور' }, { id: 'juz', title: 'جزء كامل' },
  { id: 'memorized', title: 'الآيات المحفوظة' }, { id: 'memorized-surahs', title: 'السور المحفوظة' }, { id: 'range', title: 'مجموعة آيات من سورة' },
  { id: 'all', title: 'المصحف كاملًا' }, { id: 'mistakes', title: 'أخطائي السابقة' },
];
function Setup({ game, start }: { game: Game; start: (run: Run) => void }) {
  const { quran, profile } = useApp();
  const [params] = useSearchParams();
  const [difficulty, setDifficulty] = useState(profile.settings.difficulty);
  const initialSurah = quran.surahs[+(params.get('surah') ?? 112) - 1]?.id ?? 112;
  const [surah, setSurah] = useState(initialSurah);
  const [selected, setSelected] = useState<number[]>([initialSurah]);
  const [scope, setScope] = useState<ScopeMode>(params.get('scope') === 'mistakes' ? 'mistakes' : 'single');
  const [juz, setJuz] = useState(30);
  const [from, setFrom] = useState(1);
  const [to, setTo] = useState(quran.surahs[initialSurah - 1].count);
  const [query, setQuery] = useState('');
  const [duration, setDuration] = useState(60);
  const [count, setCount] = useState(game === 'memory' ? 1 : game === 'challenge' ? 10 : 5);
  const [custom, setCustom] = useState(12);
  const [error, setError] = useState('');
  const info = gameInfo.find(item => item.id === game)!;
  const Icon = info.icon;
  const best = Math.max(0, ...profile.sessions.filter(session => session.game === game && session.difficulty === difficulty).map(session => session.score));
  const surahData = quran.surahs[surah - 1];
  const memorized = quran.verses.filter(item => profile.verses[item.ref]?.memorized).map(item => item.ref);
  const memorizedSurahs = quran.surahs.filter(item => item.verses.every(ayah => profile.verses[ayah.ref]?.memorized)).map(item => item.id);
  const mistakes = quran.verses.filter(item => (profile.verses[item.ref]?.errors ?? 0) > 0).map(item => item.ref);
  const submit = () => {
    let source: Scope = {};
    if (scope === 'single' || scope === 'range') source = { surahs: [surah], ...(scope === 'range' ? { range: [from, to] } : {}) };
    if (scope === 'multiple') source = { surahs: selected };
    if (scope === 'juz') source = { juz };
    if (scope === 'memorized') source = { memorized };
    if (scope === 'memorized-surahs') source = { surahs: memorizedSurahs };
    if (scope === 'mistakes') source = { mistakes };
    const wanted = game === 'speed' && duration ? 100 : count || Math.min(100, Math.max(1, custom));
    const recent = profile.sessions.slice(-3).flatMap(session => session.answers.map(answer => answer.id));
    const questions = generate(quran, game, difficulty, source, Date.now(), wanted, recent);
    setError('');
    if (questions.length) start({ id: newId(), questions, difficulty, duration: game === 'speed' ? duration : 0 });
    else setError(scope === 'memorized' && !memorized.length ? 'سجّل حفظ بعض الآيات أولًا.' :
      scope === 'memorized-surahs' && !memorizedSurahs.length ? 'سجّل حفظ سورة كاملة أولًا.' :
      scope === 'mistakes' && !mistakes.length ? 'لا توجد أخطاء سابقة للتدرّب عليها.' :
      'المادة المختارة لا تكفي لتكوين هذا التمرين. جرّب توسيع النطاق أو اختيار لعبة أخرى.');
  };
  return <>
    <Link className="back-link" to="/games"><ChevronLeft size={17} /> مركز الألعاب</Link>
    <Title title={info.title} desc={info.desc}><span className={`tile-icon ${info.color}`}><Icon size={26} /></span></Title>
    <section className="panel game-setup">
      <div className="spread"><h2>إعداد الجولة</h2><span className="best"><Trophy size={18} /> أفضل نتيجة: {num(best)}</span></div>
      <fieldset className="difficulty"><legend>مستوى الصعوبة</legend><div className="actions">
        {difficulties.map(item => <button type="button" className="button secondary" key={item} aria-pressed={item === difficulty} onClick={() => setDifficulty(item)}>{difficultyNames[item]}</button>)}
      </div></fieldset>
      <form onSubmit={event => { event.preventDefault(); submit(); }}>
        <div className="inline-settings">
          <label>نطاق الأسئلة<select value={scope} onChange={event => setScope(event.target.value as ScopeMode)}>{modes.map(item => <option value={item.id} key={item.id}>{item.title}</option>)}</select></label>
          {(scope === 'single' || scope === 'range') && <label>السورة<select value={surah} onChange={event => { const next = +event.target.value; setSurah(next); setFrom(1); setTo(quran.surahs[next - 1].count); }}>
            {quran.surahs.map(item => <option value={item.id} key={item.id}>{item.name}</option>)}</select></label>}
          {scope === 'juz' && <label>الجزء<select value={juz} onChange={event => setJuz(+event.target.value)}>{quran.juzStarts.map((key, i) => <option value={i + 1} key={key}>{i === 29 ? 'جزء عمّ' : num(i + 1)}</option>)}</select></label>}
          {scope === 'range' && <><label>من الآية<select value={from} onChange={event => { setFrom(+event.target.value); setTo(Math.max(+event.target.value, to)); }}>
            {surahData.verses.map(ayah => <option key={ayah.ref} value={ayah.number}>{num(ayah.number)}</option>)}</select></label>
            <label>إلى الآية<select value={to} onChange={event => setTo(+event.target.value)}>{surahData.verses.slice(from - 1).map(ayah => <option key={ayah.ref} value={ayah.number}>{num(ayah.number)}</option>)}</select></label></>}
          {game === 'speed' && <label>مدة الجولة<select value={duration} onChange={event => setDuration(+event.target.value)}><option value={0}>من دون توقيت</option>{[30, 60, 120].map(time => <option key={time} value={time}>{num(time)} ثانية</option>)}</select></label>}
          {game !== 'memory' && !(game === 'speed' && duration) && <label>عدد الأسئلة<select value={count} onChange={event => setCount(+event.target.value)}>
            {[5, 10, 15, 20, 30].map(value => <option key={value} value={value}>{num(value)}</option>)}<option value={0}>عدد مخصّص</option></select></label>}
          {count === 0 && !(game === 'speed' && duration) && <label>العدد المخصّص<input type="number" min={1} max={100} required value={custom || ''} onChange={event => setCustom(+event.target.value)} /></label>}
        </div>
        {scope === 'multiple' && <fieldset><legend>السور المختارة ({num(selected.length)})</legend>
          <label className="search"><Search size={18} /><input aria-label="ابحث لاختيار السور" placeholder="ابحث باسم السورة أو رقمها" value={query} onChange={event => setQuery(event.target.value)} /></label>
          <div className="multi-scope">{quran.surahs.filter(item => searchKey(item.name).includes(searchKey(query)) || String(item.id) === searchKey(query)).map(item =>
            <label className="check-label" key={item.id}><input type="checkbox" checked={selected.includes(item.id)} onChange={() => setSelected(selected.includes(item.id) ? selected.filter(id => id !== item.id) : [...selected, item.id])} />{item.name}</label>)}</div>
        </fieldset>}
        {error && <p className="notice" role="alert">{error}</p>}
        <button className="button primary" type="submit" disabled={scope === 'multiple' && !selected.length}><Play size={17} /> ابدأ الجولة</button>
      </form>
    </section>
  </>;
}

function ContentLabel({ label }: { label: Label }) {
  const { quran } = useApp();
  const text = labelText(quran, label);
  return 'value' in label ? <span>{text}</span> : <QuranText>{text}</QuranText>;
}
function Masked({ ayah, masks }: { ayah: Ayah; masks: number[][] }) {
  let position = 0;
  return <div className="masked" translate="no">{masks.map((group, i) => {
    const start = ayah.words[group[0]].start;
    const end = ayah.words[group[group.length - 1]].end;
    const before = ayah.text.slice(position, start);
    position = end;
    return <span key={start}><QuranText>{before}</QuranText><span className="word-mask" aria-label={`الفراغ ${num(i + 1)}`}>⋯</span></span>;
  })}<QuranText>{ayah.text.slice(position)}</QuranText></div>;
}
type Confirm = (correct: boolean) => void;

function ChoicePuzzle({ question, answer, locked }: { question: Extract<Question, { format: 'choice' }>; answer: Confirm; locked: boolean }) {
  const { quran, profile } = useApp();
  const [option, setOption] = useState(-1);
  const [heard, setHeard] = useState(false);
  const { state, play, stop } = useAudio();
  const anchor = quran.byRef.get(question.anchor)!;
  const cue = question.audio;
  useEffect(() => stop, [stop]);
  const allowAnswer = !cue || heard;
  return <>
    {cue && <div className="listen-prompt">
      <button className="button secondary" disabled={locked} onClick={() => play([cue], 0, {
        speed: profile.settings.speed, reciter: profile.settings.reciter, onPlayed: () => setHeard(true),
      })}><Headphones size={19} /> {heard || state.status !== 'idle' ? 'أعد الاستماع' : 'استمع إلى التلاوة'}</button>
      <AudioBar discreet />
    </div>}
    {(!cue || question.masks) && <div className="prompt-text">
      {(question.kind === 'next' || question.kind === 'previous' || question.kind === 'position') &&
        <small>سورة {quran.surahs[anchor.surah - 1].name}{question.kind !== 'position' && ` · الآية ${num(anchor.number)}`}</small>}
      {question.masks ? <Masked ayah={anchor} masks={question.masks} /> : <QuranText>{anchor.text}</QuranText>}
    </div>}
    <fieldset className="choice-field"><legend className="sr-only">الإجابات</legend>
      {question.options.map((label, index) => {
        const correct = index === question.answer;
        return <label key={index} className={`choice-card ${locked && correct ? 'right' : ''} ${locked && option === index && !correct ? 'wrong' : ''}`}>
          <input type="radio" name="choice" checked={option === index} onChange={() => setOption(index)} disabled={locked || !allowAnswer} />
          <ContentLabel label={label} />
          {locked && correct && <CheckCircle2 size={20} aria-label="الإجابة الصحيحة" />}
          {locked && option === index && !correct && <CircleX size={20} aria-label="الإجابة المختارة غير صحيحة" />}
        </label>;
      })}
    </fieldset>
    {!locked && <button className="button primary" disabled={option < 0 || !allowAnswer} onClick={() => { stop(); answer(option === question.answer); }}>تحقّق من الإجابة</button>}
  </>;
}

function BlankPuzzle({ question, answer, locked }: { question: Extract<Question, { format: 'blank' }>; answer: Confirm; locked: boolean }) {
  const { quran } = useApp();
  const verse = quran.byRef.get(question.anchor)!;
  const [interaction, setInteraction] = useState<'tiles' | 'typing'>('tiles');
  const [entries, setEntries] = useState<string[]>(question.masks.map(() => ''));
  const [placed, setPlaced] = useState<number[]>([]);
  const length = question.masks.flat().length;
  const complete = interaction === 'tiles' ? placed.length === length : entries.every(item => item.trim());
  const verify = () => {
    let offset = 0;
    const correct = question.masks.map((group, i) => {
      const submission = interaction === 'typing' ? entries[i] : placed.slice(offset, offset + group.length).map(index => labelText(quran, question.options[index])).join(' ');
      offset += group.length;
      return matchWords(submission, group.map(index => verse.words[index]));
    }).every(Boolean);
    answer(correct);
  };
  return <form onSubmit={event => { event.preventDefault(); if (complete && !locked) verify(); }}>
    <div className="prompt-text"><Masked ayah={verse} masks={question.masks} /></div>
    {!locked && <div className="actions option-tabs">
      <button type="button" className="button secondary" aria-pressed={interaction === 'tiles'} onClick={() => setInteraction('tiles')}>اختيار كلمات</button>
      <button type="button" className="button secondary" aria-pressed={interaction === 'typing'} onClick={() => setInteraction('typing')}>كتابة الإجابة</button>
    </div>}
    {interaction === 'typing' ? <div className="inline-settings">{question.masks.map((_, i) =>
      <label key={i}>الفراغ {num(i + 1)}<input lang="ar" autoComplete="off" disabled={locked} value={entries[i]} onChange={event => setEntries(entries.map((entry, index) => index === i ? event.target.value : entry))} /></label>)}</div> :
      <>
        <div className="tile-tray inset" aria-label="الكلمات الموضوعة">
          {placed.length ? placed.map((value, i) => <button type="button" className="word-tile" disabled={locked} key={value} onClick={() => setPlaced(placed.filter((_, index) => index !== i))}><ContentLabel label={question.options[value]} /><X size={15} /></button>) : <p>اختر الكلمات بالترتيب، من الفراغ الأول إلى الأخير.</p>}
        </div>
        {!locked && <div className="tile-tray" aria-label="خيارات الكلمات">{question.options.map((option, i) =>
          <button type="button" key={i} className="word-tile" disabled={placed.includes(i) || placed.length === length} onClick={() => setPlaced([...placed, i])}><ContentLabel label={option} /></button>)}</div>}
      </>}
    {!locked && <button className="button primary" type="submit" disabled={!complete}>تحقّق من الإجابة</button>}
  </form>;
}

function OrderPuzzle({ question, answer, locked, difficulty }: { question: Extract<Question, { format: 'order' }>; answer: Confirm; locked: boolean; difficulty: Difficulty }) {
  const { quran } = useApp();
  const [placed, setPlaced] = useState<number[]>([]);
  const [hint, setHint] = useState(false);
  const wordGame = question.kind === 'word-order';
  const reposition = (index: number, movement: number) => {
    const target = index + movement;
    if (target < 0 || target >= placed.length || locked) return;
    const arrangement = [...placed];
    const [value] = arrangement.splice(index, 1);
    arrangement.splice(target, 0, value);
    setPlaced(arrangement);
  };
  const drop = (data: string, at: number) => {
    if (locked || !/^\d+$/.test(data)) return;
    const value = Number(data);
    if (!question.original[value]) return;
    const existing = placed.indexOf(value);
    if (existing !== -1) reposition(existing, Math.min(placed.length - 1, at) - existing);
    else setPlaced([...placed.slice(0, at), value, ...placed.slice(at)]);
  };
  return <>
    <p className="exercise-label">بطاقات تمرين. اضغط على البطاقة لإضافتها، أو اسحبها إلى الترتيب.</p>
    {!locked && <div className={`tile-tray ${wordGame ? '' : 'verse-tiles'}`} aria-label="بطاقات التمرين">
      {question.shuffled.filter(index => !placed.includes(index)).map(index => <button key={index} className="word-tile" draggable
        onDragStart={event => event.dataTransfer.setData('text/plain', String(index))} onClick={() => setPlaced([...placed, index])}><ContentLabel label={question.original[index]} /></button>)}
    </div>}
    <ol className={`arrangement inset ${wordGame ? 'word-arrangement' : ''}`} aria-label="ترتيب البطاقات" onDragOver={event => event.preventDefault()} onDrop={event => drop(event.dataTransfer.getData('text/plain'), placed.length)}>
      {!placed.length && <li>سيظهر ترتيبك هنا.</li>}
      {placed.map((index, i) => <li key={index} onDragOver={event => event.preventDefault()} onDrop={event => { event.stopPropagation(); drop(event.dataTransfer.getData('text/plain'), i); }}>
        <div className="placed-tile" draggable={!locked} onDragStart={event => event.dataTransfer.setData('text/plain', String(index))}>
          <ContentLabel label={question.original[index]} />
          {!locked && <div className="tile-controls">
            <button className="icon-button" aria-label={`قدّم البطاقة ${num(i + 1)}`} disabled={i === 0} onClick={() => reposition(i, -1)}><ArrowUp size={16} /></button>
            <button className="icon-button" aria-label={`أخّر البطاقة ${num(i + 1)}`} disabled={i === placed.length - 1} onClick={() => reposition(i, 1)}><ArrowDown size={16} /></button>
            <button className="icon-button" aria-label={`أزل البطاقة ${num(i + 1)}`} onClick={() => setPlaced(placed.filter((_, n) => i !== n))}><X size={16} /></button>
          </div>}
        </div>
      </li>)}
    </ol>
    {hint && <div className="notice">البطاقة الأولى <ContentLabel label={question.original[0]} /></div>}
    {!locked && <div className="actions">
      <button className="button primary" disabled={placed.length !== question.original.length} onClick={() => answer(orderCorrect(quran, question, placed))}>تحقّق من الإجابة</button>
      <button className="button secondary" disabled={!placed.length} onClick={() => setPlaced(placed.slice(0, -1))}>تراجع</button>
      <button className="button quiet" onClick={() => { setPlaced([]); setHint(false); }}>إعادة الترتيب</button>
      {difficulty !== 'hard' && <button className="button quiet" disabled={hint} onClick={() => setHint(true)}><Lightbulb size={17} /> تلميح</button>}
    </div>}
  </>;
}

function MemoryPuzzle({ question, answer, locked }: { question: Extract<Question, { format: 'memory' }>; answer: Confirm; locked: boolean }) {
  const { quran } = useApp();
  const [open, setOpen] = useState<number[]>([]);
  const [matched, setMatched] = useState<number[]>([]);
  const [attempts, setAttempts] = useState(0);
  const [message, setMessage] = useState('');
  const timeout = useRef<number | undefined>(undefined);
  useEffect(() => () => window.clearTimeout(timeout.current), []);
  const flip = (index: number) => {
    if (open.length === 2 || open.includes(index) || matched.includes(question.cards[index].pair)) return;
    if (!open.length) { setOpen([index]); return; }
    setAttempts(attempts + 1);
    const pair = question.cards[index].pair;
    if (question.cards[open[0]].pair === pair) {
      setMatched([...matched, pair]);
      setOpen([]);
      setMessage('وجدت زوجًا متطابقًا.');
      if ((matched.length + 1) * 2 === question.cards.length) answer(attempts + 1 === question.cards.length / 2);
    } else {
      setOpen([...open, index]);
      setMessage('جرب زوجًا مختلفًا.');
      timeout.current = window.setTimeout(() => setOpen([]), 1100);
    }
  };
  return <>
    <div className="spread memory-stats"><span>المحاولات: {num(attempts)}</span><span>الأزواج: {num(matched.length)} / {num(question.cards.length / 2)}</span></div>
    <div className="memory-grid">{question.cards.map(({ label, pair }, index) => {
      const visible = matched.includes(pair) || open.includes(index);
      return <button key={index} className={`memory-card ${visible ? 'flipped' : ''} ${matched.includes(pair) ? 'matched' : ''}`} disabled={locked || matched.includes(pair)}
        aria-label={visible ? labelText(quran, label) : `اكشف البطاقة ${num(index + 1)}`} onClick={() => flip(index)}>
        {visible ? <ContentLabel label={label} /> : <><Sparkles size={20} aria-hidden="true" /><span>{num(index + 1)}</span></>}
      </button>;
    })}</div>
    <p role="status">{message}</p>
  </>;
}

function Solution({ question, correct }: { question: Question; correct: boolean }) {
  const { quran } = useApp();
  const refs = question.kind === 'ayah-order' || question.kind === 'memory' ? [question.anchor, ...(question.related ?? [])] :
    question.kind === 'next' || question.kind === 'previous' || question.kind === 'audio-next' || question.kind === 'audio-sequence' ?
      (question.related ?? [question.anchor]) : [question.anchor];
  return <div className={`feedback ${correct ? 'right' : 'wrong'}`} role="status">
    <strong>{correct ? <CheckCircle2 size={21} /> : <CircleX size={21} />}{correct ? 'إجابة صحيحة، أحسنت!' : question.kind === 'memory' ? 'أكملت المطابقة. جرّب تقليل المحاولات في الجولة التالية.' : 'راجع الإجابة الصحيحة.'}</strong>
    {question.format === 'choice' && <p className="solution-answer">الإجابة <ContentLabel label={question.options[question.answer]} /></p>}
    {refs.map(key => {
      const verse = quran.byRef.get(key)!;
      return <div className="verified-text" key={key}>
        <Link to={`/read/${verse.surah}?ayah=${verse.number}`}>سورة {quran.surahs[verse.surah - 1].name} · الآية {num(verse.number)}</Link>
        <p><QuranText>{verse.text}</QuranText> <VerseEnd number={verse.number} /></p>
      </div>;
    })}
  </div>;
}

function useCountdown(duration: number, paused: boolean, expired: () => void) {
  const [remaining, setRemaining] = useState(duration);
  const stored = useRef(duration * 1000);
  const done = useRef(false);
  const expire = useRef(expired);
  expire.current = expired;
  useEffect(() => {
    if (!duration || paused || done.current) return;
    let last = performance.now();
    let visible = document.visibilityState !== 'hidden';
    const tick = () => {
      const now = performance.now();
      if (visible) stored.current = Math.max(0, stored.current - (now - last));
      visible = document.visibilityState !== 'hidden';
      last = now;
      setRemaining(Math.ceil(stored.current / 1000));
      if (stored.current <= 0 && !done.current) {
        done.current = true;
        expire.current();
      }
    };
    const handle = window.setInterval(tick, 200);
    document.addEventListener('visibilitychange', tick);
    return () => {
      window.clearInterval(handle);
      document.removeEventListener('visibilitychange', tick);
      if (visible) stored.current = Math.max(0, stored.current - (performance.now() - last));
    };
  }, [duration, paused]);
  return remaining;
}

function groupAnswers<K>(answers: Attempt[], getKey: (answer: Attempt) => K) {
  const groups = new Map<K, Attempt[]>();
  for (const answer of answers) {
    const key = getKey(answer);
    const items = groups.get(key) ?? [];
    items.push(answer);
    groups.set(key, items);
  }
  return groups;
}

function Results({ session, questions, restart, retry }: { session: Session; questions: Question[]; restart: () => void; retry: (questions: Question[]) => void }) {
  const { profile, quran } = useApp();
  const correct = session.answers.filter(answer => answer.correct).length;
  const errors = session.answers.filter(answer => !answer.correct);
  const best = Math.max(session.score, ...profile.sessions.filter(item => item.game === session.game && item.difficulty === session.difficulty).map(item => item.score));
  const byType = groupAnswers(session.answers, answer => answer.kind);
  const bySurah = groupAnswers(session.answers, answer => +answer.ref.split(':')[0]);
  const difficult = [...new Set(errors.flatMap(answer => [answer.ref, ...(answer.extras ?? [])]))];
  const incorrect = questions.filter(question => errors.some(answer => answer.id === question.id));
  return <>
    <Title title="نتيجة الجولة" desc={gameName(session.game)} />
    <section className="panel results">
      <span className="tile-icon sand"><Trophy size={30} /></span>
      <h2>{correct ? 'أحسنت على إتمام الجولة!' : 'شكرًا على المحاولة'}</h2>
      <div className="summary-grid"><div className="summary-tile"><strong>{num(session.score)}</strong>النقاط</div>
        <div className="summary-tile"><strong>{num(percent(correct, session.answers.length))}٪</strong>الدقّة</div>
        <div className="summary-tile"><strong>{num(correct)}</strong>صحيحة</div><div className="summary-tile"><strong>{num(errors.length)}</strong>تحتاج إلى مراجعة</div></div>
      <p>أفضل نتيجة في هذا المستوى: {num(best)}</p>
      <div className="actions">
        <button className="button primary" onClick={restart}><RotateCcw size={18} /> جولة جديدة</button>
        {!!incorrect.length && <button className="button secondary" onClick={() => retry(incorrect)}>أعد التمرّن على الأخطاء</button>}
        <Link className="button quiet" to="/games">العودة إلى الألعاب</Link>
      </div>
    </section>
    {session.game === 'challenge' && session.answers.length > 0 && <div className="dashboard-boards">
      <section className="panel daily-card"><h2>الأداء حسب السورة</h2><ul className="plain-list">{[...bySurah].map(([id, items]) => <li key={id} className="spread"><span>{quran.surahs[id - 1].name}</span><strong>{num(items.filter(answer => answer.correct).length)} / {num(items.length)}</strong></li>)}</ul></section>
      <section className="panel daily-card"><h2>الأداء حسب نوع السؤال</h2><ul className="plain-list">{[...byType].map(([kind, items]) =>
        <li key={kind} className="spread"><span>{instructions[kind as Question['kind']]}</span><strong>{num(items.filter(answer => answer.correct).length)} / {num(items.length)}</strong></li>)}</ul></section>
    </div>}
    {!!errors.length && <section className="panel daily-card review-section"><h2>مراجعة الأخطاء</h2>
      <p>الآيات المقترحة للمراجعة</p>
      <div className="actions">{difficult.slice(0, 15).map(key => {
        const ayah = quran.byRef.get(key)!;
        return <Link className="button secondary compact" key={key} to={`/memorize/${ayah.surah}?ayah=${ayah.number}&review=1`}>{quran.surahs[ayah.surah - 1].name} · {num(ayah.number)}</Link>;
      })}</div>
      {incorrect.map((question, i) => <details key={question.id}><summary>التمرين {num(i + 1)} · {instructions[question.kind]}</summary><Solution question={question} correct={false} /></details>)}
    </section>}
  </>;
}

function Round({ game, run, restart, retry }: { game: Game; run: Run; restart: () => void; retry: (run: Run) => void }) {
  const { update, profile } = useApp();
  const { state, stop } = useAudio();
  const [index, setIndex] = useState(0);
  const [answers, setAnswers] = useState<Attempt[]>([]);
  const [response, setResponse] = useState<boolean | null>(null);
  const [finished, setFinished] = useState<Session | null>(null);
  const [paused, setPaused] = useState(false);
  const [online, setOnline] = useState(navigator.onLine);
  const persisted = useRef(false);
  const title = useRef<HTMLHeadingElement>(null);
  const question = run.questions[index];
  const best = Math.max(0, ...profile.sessions.filter(item => item.game === game && item.difficulty === run.difficulty).map(item => item.score));
  const finish = () => {
    if (persisted.current) return;
    persisted.current = true;
    stop();
    const result = makeSession(run.id, game, run.difficulty, answers);
    if (result.answers.length) update(item => finishGame(item, result));
    setFinished(result);
  };
  const time = useCountdown(run.duration, paused || !!finished, finish);
  const score = makeSession(run.id, game, run.difficulty, answers).score;
  let streak = 0;
  for (let i = answers.length - 1; i >= 0 && answers[i].correct; i--) streak++;
  useEffect(() => {
    const connection = () => setOnline(navigator.onLine);
    window.addEventListener('online', connection);
    window.addEventListener('offline', connection);
    return () => {
      window.removeEventListener('online', connection);
      window.removeEventListener('offline', connection);
    };
  }, []);
  useEffect(() => { title.current?.focus(); }, [index]);

  const next = () => {
    stop();
    if (index + 1 >= run.questions.length) finish();
    else { setResponse(null); setIndex(index + 1); }
  };
  const submit = (correct: boolean) => {
    if (response !== null || persisted.current) return;
    setResponse(correct);
    setAnswers([...answers, { id: question.id, ref: question.anchor, kind: question.kind, correct, extras: question.related }]);
  };
  if (finished) return <Results session={finished} questions={run.questions} restart={restart}
    retry={questions => retry({ ...run, id: newId(), questions, duration: 0 })} />;
  return <>
    <div className="game-top spread">
      <h1>{gameName(game)}</h1>
      <Link className="button quiet" to="/games"><X size={17} /> خروج</Link>
    </div>
    <section className="panel game-round">
      <div className="round-meta">
        <span>السؤال {num(index + 1)} / {num(run.questions.length)}</span>
        <span><Sparkles size={18} /> {num(score)} نقطة</span><span><Trophy size={18} /> أفضل نتيجة {num(best)}</span>
        {game === 'speed' && <span>الإجابات المتتالية {num(streak)}</span>}
        {!!run.duration && <><span role="timer" aria-label="الوقت المتبقّي"><Timer size={18} /> {num(time)} ث</span>
          <button className="button secondary compact" aria-pressed={paused} onClick={() => setPaused(!paused)}>{paused ? <Play size={17} /> : <Pause size={17} />}{paused ? 'استئناف الجولة' : 'إيقاف مؤقت'}</button></>}
      </div>
      <Meter value={percent(index + (response === null ? 0 : 1), run.questions.length)} label="تقدّم الجولة" />
      <h2 ref={title} tabIndex={-1}>{paused ? 'الجولة متوقّفة مؤقتًا' : instructions[question.kind]}</h2>
      <div key={question.id} hidden={paused}>
        {question.format === 'choice' && <ChoicePuzzle question={question} answer={submit} locked={response !== null} />}
        {question.format === 'blank' && <BlankPuzzle question={question} answer={submit} locked={response !== null} />}
        {question.format === 'order' && <OrderPuzzle question={question} answer={submit} locked={response !== null} difficulty={run.difficulty} />}
        {question.format === 'memory' && <MemoryPuzzle question={question} answer={submit} locked={response !== null} />}
      </div>
      {!paused && response === null && question.audio && (!online || state.status === 'error') &&
        <div className="notice">{!online && <p>تحتاج التلاوة إلى اتصال بالإنترنت.</p>}<button className="button secondary" onClick={next}>تجاوز السؤال دون احتسابه</button></div>}
      {!paused && response !== null && <>
        <Solution question={question} correct={response} />
        <button className="button primary next-question" onClick={next}>{index + 1 === run.questions.length ? 'عرض النتيجة' : 'السؤال التالي'} <ArrowLeft size={18} /></button>
      </>}
      {!!run.duration && answers.length > 0 && <button className="button quiet" onClick={finish}>إنهاء الجولة وعرض النتيجة</button>}
    </section>
  </>;
}

function GameRoute({ game }: { game: Game }) {
  const [run, setRun] = useState<Run | null>(null);
  return run ? <Round key={run.id} game={game} run={run} restart={() => setRun(null)} retry={setRun} /> :
    <Setup game={game} start={setRun} />;
}
export default function Games() {
  const { id } = useParams();
  if (!id) return <><Title title="مركز الألعاب" desc="ثمانية تمارين تساعدك على استرجاع ما حفظت، بالسرعة التي تناسبك."><span className="tile-icon mint"><Gamepad2 size={26} /></span></Title><GameCards /></>;
  if (!games.includes(id as Game)) return <Empty title="اللعبة غير متاحة" desc="اختر لعبة من مركز الألعاب." to="/games" action="مركز الألعاب" kind="game" />;
  return <GameRoute key={id} game={id as Game} />;
}
