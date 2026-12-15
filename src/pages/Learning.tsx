import { Bookmark, BookOpen, CalendarDays, Check, ChevronLeft, CircleAlert, Download, Flame, GraduationCap, Medal, Printer, Sparkles, Star, Target } from 'lucide-react';
import { useState } from 'react';
import { Link } from 'react-router-dom';
import { useApp } from '../context';
import { downloadCertificate } from '../certificate';
import { certificateOptions, milestones } from '../awards';
import { dayKey, difficulties, games, markStudy, percent, revisionQueue, shiftDay, stats } from '../progress';
import { num, type Ayah } from '../quran';
import { difficultyNames, Empty, gameName, Meter, Ring, SectionTitle, Title } from '../ui';
import { QuranText } from './Reader';

const formatDay = (day: string) => new Intl.DateTimeFormat('ar', { dateStyle: 'medium' }).format(new Date(`${day}T12:00:00`));
export function Progress() {
  const { profile, quran } = useApp();
  const data = stats(profile, quran);
  const [week, setWeek] = useState(0);
  const [active, setActive] = useState('');
  const [showHistory, setShowHistory] = useState(14);
  const days = Array.from({ length: 7 }, (_, i) => shiftDay(dayKey(), i - 6 - week * 7));
  const counts = new Map<string, number>();
  data.days.forEach(day => counts.set(day, (counts.get(day) ?? 0) + 1));
  const high = Math.max(1, ...days.map(day => counts.get(day) ?? 0));
  const tables = [
    { name: 'حسب اللعبة', rows: games.map(game => ({ label: gameName(game), answers: profile.sessions.filter(session => session.game === game).flatMap(session => session.answers),
      best: Math.max(0, ...profile.sessions.filter(session => session.game === game).map(session => session.score)) })) },
    { name: 'حسب الصعوبة', rows: difficulties.map(difficulty => ({ label: difficultyNames[difficulty], answers: profile.sessions.filter(session => session.difficulty === difficulty).flatMap(session => session.answers) })) },
    { name: 'حسب السورة', rows: quran.surahs.filter(surah => profile.recent[surah.id]).map(surah => ({ label: surah.name, answers: data.answers.filter(answer => answer.ref.startsWith(`${surah.id}:`)) })) },
  ];
  const labels = [
    ['السور التي بدأت دراستها', Object.keys(profile.recent).length], ['السور المحفوظة', data.completed.length],
    ['الآيات المحفوظة', data.learned], ['آيات مقروءة', data.read], ['آيات استمعت إليها', data.listened],
    ['آيات مستحقّة للمراجعة', revisionQueue(profile, quran).length], ['جولات الألعاب', profile.sessions.length], ['الإجابات الصحيحة', data.correct],
    ['الإجابات غير الصحيحة', data.answers.length - data.correct], ['النقاط', data.points], ['المواظبة الحالية', data.streak.current],
    ['أطول مواظبة', data.streak.longest],
  ] as const;
  const eventNames = { read: 'قراءة', listen: 'استماع', memorize: 'حفظ', review: 'مراجعة' };
  return <>
    <Title title="تقدّمي" desc="تابع الحفظ الذي سجّلته بنفسك ونتائج التدريبات." />
    <div className="dashboard-boards">
      <article className="panel daily-card"><div className="card-heading"><span className="tile-icon mint"><Bookmark size={20} /></span><h2>الحفظ المسجّل</h2></div>
        <div className="daily-body"><Ring value={percent(data.learned, 6236)} label="نسبة حفظ المصحف" /><div><strong>{num(data.learned)} آية</strong><p>من {num(6236)} آية في المصحف</p></div></div>
      </article>
      <article className="panel daily-card"><div className="card-heading"><span className="tile-icon lilac"><Target size={20} /></span><h2>دقّة الإجابات</h2></div>
        <div className="daily-body"><Ring value={percent(data.correct, data.answers.length)} label="نسبة الإجابات الصحيحة" /><div><strong>{num(data.correct)} / {num(data.answers.length)}</strong><p>{data.answers.length ? 'إجابات صحيحة في الألعاب' : 'ستظهر الدقّة بعد الجولة الأولى'}</p></div></div>
      </article>
    </div>
    <div className="summary-grid">{labels.map(([label, value]) => <div className="panel summary-tile" key={label}><strong>{num(value)}</strong><span>{label}</span></div>)}</div>
    <section className="panel chart-card">
      <div className="spread"><h2>النشاط الأسبوعي</h2><div className="actions"><button className="button secondary compact" onClick={() => { setWeek(week + 1); setActive(''); }}>الأسبوع السابق</button><button className="button secondary compact" disabled={week === 0} onClick={() => { setWeek(week - 1); setActive(''); }}>التالي</button></div></div>
      <div className="chart" aria-label="تفاصيل الأنشطة بحسب اليوم">{days.map(day => {
        const count = counts.get(day) ?? 0;
        return <button key={day} aria-pressed={active === day} onClick={() => setActive(day)} aria-label={`${formatDay(day)}، ${num(count)} أنشطة`}>
          <span className="chart-rail"><span style={{ height: `${Math.max(3, percent(count, high))}%` }} /></span><small>{new Intl.DateTimeFormat('ar', { weekday: 'short' }).format(new Date(`${day}T12:00:00`))}</small>
        </button>;
      })}</div>
      <p aria-live="polite">{active ? `${formatDay(active)} · ${num(counts.get(active) ?? 0)} أنشطة` : `${num(days.reduce((sum, day) => sum + (counts.get(day) ?? 0), 0))} أنشطة في هذه الفترة`}</p>
    </section>
    <div className="dashboard-boards">
      {tables.map(group => <section className="panel daily-card" key={group.name}><h2>{group.name}</h2>
        {group.rows.length ? <ul className="plain-list">{group.rows.map(row => <li key={row.label}>
          <div className="spread"><strong>{row.label}</strong><span>{row.answers.length ? `${num(percent(row.answers.filter(answer => answer.correct).length, row.answers.length))}٪` : 'بانتظار التمرين'}</span></div>
          {'best' in row && <small>أفضل نتيجة: {num(row.best as number)}</small>}
        </li>)}</ul> : <p>لا يوجد نشاط مسجّل بعد.</p>}
      </section>)}
      <section className="panel daily-card"><h2>سجلّ النشاط</h2>
        {!profile.events.length && !profile.sessions.length ? <p>ستظهر قراءاتك وجولاتك هنا.</p> : <ul className="plain-list">
          {[
            ...profile.events.map((event, i) => ({ key: `event-${i}`, day: event.day, text: `${eventNames[event.kind]} · ${quran.surahs[Number(event.ref.split(':')[0]) - 1].name} ${num(+event.ref.split(':')[1])}` })),
            ...profile.sessions.map(session => ({ key: session.id, day: session.day, text: `${gameName(session.game)} · ${num(session.score)} نقطة` })),
          ].reverse().sort((a, b) => b.day.localeCompare(a.day)).slice(0, showHistory).map(item => <li key={item.key} className="spread"><span>{item.text}</span><small>{formatDay(item.day)}</small></li>)}
        </ul>}
        {profile.events.length + profile.sessions.length > showHistory && <button className="button secondary" onClick={() => setShowHistory(showHistory + 14)}>عرض أنشطة أقدم</button>}
      </section>
    </div>
  </>;
}

export function Review() {
  const { quran, profile, update } = useApp();
  const [visible, setVisible] = useState(12);
  const [shown, setShown] = useState<string[]>([]);
  const [message, setMessage] = useState('');
  const due = revisionQueue(profile, quran);
  const mistakes = quran.verses.filter(ayah => (profile.verses[ayah.ref]?.errors ?? 0) > 0);
  const last = profile.last && quran.byRef.get(profile.last);
  const completed = stats(profile, quran).completed;
  const row = (ayah: Ayah) => <article className="panel review-card" key={ayah.ref}>
    <div className="spread"><strong>سورة {quran.surahs[ayah.surah - 1].name} · الآية {num(ayah.number)}</strong>
      <button className="button quiet compact" aria-expanded={shown.includes(ayah.ref)} onClick={() => setShown(shown.includes(ayah.ref) ? shown.filter(key => key !== ayah.ref) : [...shown, ayah.ref])}>{shown.includes(ayah.ref) ? 'إخفاء الآية' : 'إظهار الآية'}</button></div>
    {shown.includes(ayah.ref) && <p className="review-text"><QuranText>{ayah.text}</QuranText></p>}
    <div className="actions"><Link className="button secondary" to={`/memorize/${ayah.surah}?ayah=${ayah.number}&review=1`}>سمّع لنفسك</Link>
      <button className="button primary" onClick={() => { update(item => markStudy(item, quran, ayah.ref, 'review')); setMessage('سُجّلت المراجعة وحُدّد موعدها التالي.'); }}><Check size={17} /> تمّت المراجعة</button></div>
  </article>;
  return <>
    <Title title="المراجعة الذكية" desc="تتجدّد المواعيد حسب مراجعتك وأدائك في التمارين." />
    <div className="dashboard-boards">
      <section className="panel daily-card"><div className="card-heading"><span className="tile-icon sand"><CircleAlert size={21} /></span><h2>أخطائي السابقة</h2></div>
        <p>{mistakes.length ? `تحتاج ${num(mistakes.length)} آية إلى تدريب إضافي.` : 'ستظهر هنا الآيات التي أخطأت فيها أثناء التمارين.'}</p>
        {!!mistakes.length && <Link className="button secondary" to="/games/challenge?scope=mistakes">تدرّب على أخطائي</Link>}
      </section>
      <section className="panel daily-card"><div className="card-heading"><span className="tile-icon mint"><BookOpen size={21} /></span><h2>أكمل من حيث توقفت</h2></div>
        <p>{last ? `سورة ${quran.surahs[last.surah - 1].name} · الآية ${num(last.number)}` : 'ستجد هنا آخر موضع درستَه.'}</p>
        {last && <Link className="button secondary" to={`/memorize/${last.surah}?ayah=${last.number}`}>تابع الحفظ</Link>}
      </section>
    </div>
    <SectionTitle title="مراجعة اليوم" />
    <p role="status" className="success-text">{message}</p>
    {due.length ? <div className="list-stack">{due.slice(0, visible).map(row)}</div> : <Empty title="لا مراجعات مستحقّة اليوم" desc="تظهر الآيات هنا بعد تسجيل حفظها أو عند حلول موعد مراجعتها." to="/memorize" action="توجّه إلى الحفظ" />}
    {visible < due.length && <button className="button secondary" onClick={() => setVisible(visible + 12)}>عرض المزيد</button>}
    <section className="panel daily-card review-section"><SectionTitle title="السور التي سجّلت حفظها" />
      {completed.length ? <div className="actions">{completed.map(surah => <Link className="button secondary" key={surah.id} to={`/read/${surah.id}`}>{surah.name}<ChevronLeft size={16} /></Link>)}</div> :
        <p>ستظهر السورة عند اكتمال تسجيل حفظ آياتها.</p>}
    </section>
  </>;
}

export function Achievements() {
  const { profile, quran, update } = useApp();
  const [selected, setSelected] = useState('');
  const [juz, setJuz] = useState(30);
  const [group, setGroup] = useState<number[]>([]);
  const [name, setName] = useState(profile.name);
  const [imageStatus, setImageStatus] = useState('');
  const summary = stats(profile, quran);
  const awards = milestones(profile, quran);
  const records = certificateOptions(profile, quran, group, juz);
  const certificate = records.find(item => item.id === selected) ?? records[0];
  const detail = certificate?.self ? 'يستند هذا الإنجاز إلى سجلّ الحفظ الشخصي في آياتي.' : 'يستند هذا الإنجاز إلى النشاط المسجّل في آياتي.';
  const reference = certificate ? `AY-${profile.id.slice(0, 8)}-${certificate.date.replaceAll('-', '')}-${certificate.id}` : '';
  return <>
    <Title title="إنجازاتي" desc="احتفل بتقدّمك في القراءة والحفظ والمراجعة." />
    <section className="panel award-banner">
      <span className="tile-icon sand"><Medal size={34} /></span><div><h2>المستوى {num(summary.level)}</h2><p>{num(summary.points)} نقطة خبرة · {num(summary.stars)} نجمة</p><Meter value={percent(summary.points % 150, 150)} label="التقدّم إلى المستوى التالي" /></div>
      <div className="award-streak"><Flame size={21} /> {num(summary.streak.current)} أيام مواظبة</div>
    </section>
    <SectionTitle title="الأوسمة" />
    <div className="medal-grid">{awards.map((item, i) => {
      const Icon = [Sparkles, Medal, Flame, CalendarDays, BookOpen, Target, Star][i % 7];
      return <article className={`panel medal-card ${item.done ? 'earned' : ''}`} key={item.id}>
        <span className={`tile-icon ${item.done ? 'sand' : 'muted-tile'}`}><Icon size={23} /></span><h3>{item.title}</h3><p>{item.desc}</p><small>{item.done ? 'تمّ الإنجاز' : 'قيد الإنجاز'}</small>
      </article>;
    })}</div>
    <SectionTitle title="شهادات الإنجاز" />
    {!records.length ? <Empty title="شهادتك الأولى بانتظارك" desc="تُتاح الشهادات عند إتمام إنجاز أو تسجيل حفظ سورة كاملة." kind="award" /> :
      <section className="panel certificate-controls">
        <div className="inline-settings">
          <label>اسم المتعلّم<input value={name} maxLength={60} onChange={event => setName(event.target.value)} onBlur={() => update(item => { item.name = name.trim(); })} placeholder="الاسم على الشهادة" /></label>
          <label>الإنجاز<select value={certificate?.id ?? ''} onChange={event => setSelected(event.target.value)}>{records.map(item => <option key={item.id} value={item.id}>{item.title}</option>)}</select></label>
          <label>جزء الشهادة<select value={juz} onChange={event => setJuz(+event.target.value)}>{quran.juzStarts.map((key, i) => <option key={key} value={i + 1}>{num(i + 1)}</option>)}</select></label>
          <button className="button primary" disabled={!name.trim()} onClick={() => window.print()}><Printer size={18} /> طباعة أو حفظ PDF</button>
          <button className="button secondary" disabled={!name.trim() || !certificate} onClick={() => {
            if (!certificate) return;
            setImageStatus('');
            void downloadCertificate({ name: name.trim(), title: certificate.title, detail, date: formatDay(certificate.date), reference })
              .catch(() => setImageStatus('تعذّر تنزيل الصورة. يمكنك حفظ الشهادة بصيغة PDF.'));
          }}><Download size={17} /> تنزيل صورة الشهادة</button>
        </div>
        {imageStatus && <p role="status">{imageStatus}</p>}
        {summary.completed.length >= 2 && <fieldset><legend>سور الشهادة الجماعية</legend><div className="actions">{summary.completed.map(surah => <label className="check-label" key={surah.id}><input type="checkbox" checked={group.includes(surah.id)}
          onChange={() => setGroup(group.includes(surah.id) ? group.filter(id => id !== surah.id) : [...group, surah.id])} />{surah.name}</label>)}</div></fieldset>}
        {certificate && <article className="certificate" aria-label="معاينة الشهادة">
          <GraduationCap size={49} aria-hidden="true" /><p>آياتي · AYATI</p><h2>شهادة إنجاز تعليمي</h2>
          <p>تُمنح إلى</p><h3>{name.trim() || 'اسم المتعلّم'}</h3><strong>{certificate.title}</strong>
          <p>{detail}</p>
          <p>شهادة تعليمية محلية دون اعتماد رسمي.</p><time dateTime={certificate.date}>{formatDay(certificate.date)}</time><small dir="ltr">{reference}</small>
        </article>}
      </section>}
  </>;
}
