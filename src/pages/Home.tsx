import { ArrowLeft, ArrowUpLeft, BookOpen, Bookmark, CirclePlay, Flame, Gamepad2, Medal, RotateCcw, Sparkles, Star, Target } from 'lucide-react';
import { Link } from 'react-router-dom';
import { asset, useApp } from '../context';
import { revisionQueue, stats, percent } from '../progress';
import { num } from '../quran';
import { GameCards, Meter, Ring, SectionTitle } from '../ui';
import { milestones } from '../awards';

export default function Home() {
  const { quran, profile } = useApp();
  const summary = stats(profile, quran);
  const due = revisionQueue(profile, quran);
  const last = profile.last ? quran.byRef.get(profile.last) : undefined;
  const latestPlan = [...quran.surahs].filter(surah => profile.plans[surah.id]).sort((a, b) => (profile.recent[b.id] ?? '').localeCompare(profile.recent[a.id] ?? ''))[0];
  const resume = latestPlan ? `/memorize/${latestPlan.id}` : '/memorize/112';
  const recent = Object.entries(profile.recent).sort((a, b) => b[1].localeCompare(a[1])).slice(0, 4)
    .map(([id]) => quran.surahs[+id - 1]).filter(Boolean);
  const latest = milestones(profile, quran).filter(item => item.done).sort((a, b) => (b.date ?? '').localeCompare(a.date ?? '')).slice(0, 2);
  const remaining = Math.max(0, profile.settings.goal - summary.today);
  const tiles = [
    { icon: BookOpen, value: summary.learned, title: 'آيات محفوظة', color: 'mint', path: '/progress' },
    { icon: Bookmark, value: summary.completed.length, title: 'سور مكتملة', color: 'blue', path: '/progress' },
    { icon: Star, value: summary.stars, title: 'النجوم المكتسبة', color: 'sand', path: '/achievements' },
    { icon: Flame, value: summary.streak.current, title: 'أيام المواظبة', color: 'rose', path: '/progress' },
  ] as const;
  return <>
    <section className="hero" aria-labelledby="hero-title">
      <div className="hero-text">
        <div className="hero-greeting"><Sparkles size={17} aria-hidden="true" /> {profile.name ? `أهلًا يا ${profile.name}` : 'أهلًا بك في آياتي'}</div>
        <h1 id="hero-title">رحلتك مع القرآن<br />تبدأ بآية<span>.</span></h1>
        <p>احفظ، راجع، وتعلّم مع آياتي.</p>
        <div className="actions">
          <Link className="button gold" to={resume}><BookOpen size={18} aria-hidden="true" />{latestPlan ? 'أكمل الحفظ' : 'ابدأ الحفظ'} <ArrowLeft size={16} aria-hidden="true" /></Link>
          <Link className="button glass" to="/games"><Gamepad2 size={19} aria-hidden="true" /> ابدأ اللعب</Link>
        </div>
      </div>
      <img className="hero-art" src={asset('hero-art.svg')} alt="" width="420" height="260" />
    </section>

    <section className="home-section" aria-label="لمحة عن تقدّمك">
      <SectionTitle title="لمحة عن تقدّمك" to="/progress" action="تفاصيل التقدّم" />
      <div className="stat-grid">{tiles.map(({ icon: Icon, value, title, color, path }) => <Link className="stat-card panel" to={path} key={title}>
        <span className={`tile-icon ${color}`}><Icon size={22} aria-hidden="true" /></span>
        <span><strong>{num(value)}</strong><small>{title}</small></span>
      </Link>)}</div>
    </section>

    <div className="home-columns">
      <section className="panel daily-card">
        <div className="card-heading"><span className="tile-icon mint"><Target size={21} aria-hidden="true" /></span><h2>هدف اليوم</h2><Link className="icon-button" to="/settings" aria-label="تعديل هدف اليوم"><ArrowUpLeft size={17} /></Link></div>
        <div className="daily-body"><Ring value={Math.min(100, percent(summary.today, profile.settings.goal))} label={`حُفظت ${num(summary.today)} من ${num(profile.settings.goal)} آيات`} />
          <div><strong>{num(summary.today)} من {num(profile.settings.goal)} آيات</strong><p>{remaining ? `بقي ${num(remaining)} لإكمال هدفك اليوم.` : 'أحسنت، أتممت هدف اليوم!'}</p></div>
        </div>
      </section>
      <section className="panel daily-card">
        <div className="card-heading"><span className="tile-icon sand"><RotateCcw size={21} aria-hidden="true" /></span><h2>مراجعة اليوم</h2><Link className="icon-button" to="/review" aria-label="فتح مراجعة اليوم"><ArrowUpLeft size={17} /></Link></div>
        <strong>{due.length ? `${num(due.length)} آيات مستحقّة للمراجعة` : 'جدولك خالٍ اليوم'}</strong>
        <p>{due.length ? `ابدأ بسورة ${quran.surahs[due[0].surah - 1].name}.` : 'ستظهر الآيات هنا بعد حفظها أو التدرّب عليها.'}</p>
        <Link className="text-link" to={due.length ? '/review' : '/library?juz=30'}>{due.length ? 'ابدأ المراجعة' : 'تصفّح جزء عمّ'} <ArrowLeft size={15} aria-hidden="true" /></Link>
      </section>
      <section className="panel daily-card continue-card">
        <div className="card-heading"><span className="tile-icon lilac"><CirclePlay size={21} aria-hidden="true" /></span><h2>أكمل من حيث توقفت</h2></div>
        {last ? <><strong>سورة {quran.surahs[last.surah - 1].name}</strong><p>الآية {num(last.number)}</p><Link className="text-link" to={latestPlan ? resume : `/read/${last.surah}?ayah=${last.number}`}>{latestPlan ? 'أكمل الحفظ' : 'أكمل القراءة'} <ArrowLeft size={15} /></Link></> :
          <><strong>خطوتك الأولى</strong><p>ابدأ بسور جزء عمّ أو اختر سورة من المصحف.</p><Link className="text-link" to="/library?juz=30">افتح جزء عمّ <ArrowLeft size={15} /></Link></>}
      </section>
    </div>
    <section className="home-section">
      <SectionTitle title="ألعاب مختارة" to="/games" action="كل الألعاب" />
      <GameCards featured />
    </section>
    <div className="home-columns lower-columns">
      <section className="panel daily-card">
        <div className="card-heading"><span className="tile-icon mint"><BookOpen size={21} /></span><h2>السور الأخيرة</h2></div>
        {recent.length ? <ul className="plain-list">{recent.map(surah => <li key={surah.id}>
          <Link to={`/read/${surah.id}`}>{surah.name} <ArrowUpLeft size={15} /></Link>
          <Meter value={percent(surah.verses.filter(ayah => profile.verses[ayah.ref]?.memorized).length, surah.count)} label={`حفظ سورة ${surah.name}`} />
        </li>)}</ul> : <p>ابدأ قراءة سورة لتظهر هنا.</p>}
      </section>
      <section className="panel daily-card">
        <div className="card-heading"><span className="tile-icon sand"><Medal size={21} /></span><h2>أحدث الإنجازات</h2></div>
        {latest.length ? <ul className="plain-list">{latest.map(item => <li key={item.id}><Link to="/achievements">{item.title}<ArrowUpLeft size={15} /></Link></li>)}</ul> :
          <><p>تبدأ إنجازاتك بأول خطوة في رحلتك.</p><Link className="text-link" to="/achievements">اطّلع على الإنجازات <ArrowLeft size={15} /></Link></>}
      </section>
    </div>
  </>;
}
