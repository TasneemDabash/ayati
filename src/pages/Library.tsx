import { BookOpen, Bookmark, BookmarkCheck, Heart, LibraryBig, Search } from 'lucide-react';
import { useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { useApp } from '../context';
import { percent } from '../progress';
import { num, searchKey } from '../quran';
import { Empty, Meter, Title } from '../ui';

export default function Library() {
  const { quran, profile, update } = useApp();
  const [params, setParams] = useSearchParams();
  const [query, setQuery] = useState('');
  const [type, setType] = useState('');
  const [status, setStatus] = useState('');
  const [sort, setSort] = useState('');
  const [limit, setLimit] = useState(24);
  const juz = Number(params.get('juz')) || 0;
  const chooseJuz = (next: number) => { setLimit(24); setParams(next ? { juz: String(next) } : {}); };
  const needle = searchKey(query);
  const rows = quran.surahs.map(surah => ({
    ...surah, learned: surah.verses.filter(ayah => profile.verses[ayah.ref]?.memorized).length,
    read: surah.verses.filter(ayah => profile.verses[ayah.ref]?.read).length,
    due: surah.verses.filter(ayah => profile.verses[ayah.ref]?.due).length,
  })).filter(surah => (!juz || surah.juz.includes(juz)) && (!type || surah.type === type) &&
    (!needle || searchKey(surah.name).includes(needle) || String(surah.id) === needle) &&
    (!status || (status === 'favorites' && profile.favorites.includes(surah.id)) ||
      (status === 'completed' && surah.learned === surah.count) ||
      (status === 'learning' && surah.learned < surah.count && (surah.learned || profile.plans[surah.id])) ||
      (status === 'new' && !surah.learned && !profile.plans[surah.id])));
  if (sort === 'length') rows.sort((a, b) => a.count - b.count || a.id - b.id);
  if (sort === 'recent') rows.sort((a, b) => (profile.recent[b.id] ?? '').localeCompare(profile.recent[a.id] ?? '') || a.id - b.id);

  return <>
    <Title title="مكتبة السور" desc="تصفّح سور القرآن الكريم واختر ما تودّ قراءته أو حفظه.">
      <Link className="button secondary" to="/memorize/record"><BookmarkCheck size={18} aria-hidden="true" /> تسجيل الحفظ</Link>
    </Title>
    <section className="library-banner panel">
      <span className="tile-icon mint"><LibraryBig size={25} aria-hidden="true" /></span>
      <div><h2>جزء عمّ</h2><p>السور من النبأ إلى الناس.</p></div>
      <button className="button secondary" aria-pressed={juz === 30} onClick={() => chooseJuz(juz === 30 ? 0 : 30)}>{juz === 30 ? 'عرض المصحف كاملًا' : 'عرض جزء عمّ'}</button>
    </section>
    <div className="filter-panel panel">
      <label className="search"><Search size={20} aria-hidden="true" /><input placeholder="ابحث باسم السورة أو رقمها" aria-label="ابحث باسم السورة أو رقمها" value={query} onChange={event => { setQuery(event.target.value); setLimit(24); }} /></label>
      <label>الجزء<select value={juz} onChange={event => chooseJuz(+event.target.value)}><option value={0}>جميع الأجزاء</option>{quran.juzStarts.map((key, i) => <option key={key} value={i + 1}>{i === 29 ? 'جزء عمّ' : `الجزء ${num(i + 1)}`}</option>)}</select></label>
      <label>نوع السورة<select value={type} onChange={event => setType(event.target.value)}><option value="">الكل</option><option value="Meccan">مكية</option><option value="Medinan">مدنية</option></select></label>
      <label>الحالة<select value={status} onChange={event => setStatus(event.target.value)}><option value="">جميع السور</option><option value="favorites">المفضّلة</option><option value="completed">محفوظة</option><option value="learning">قيد الحفظ</option><option value="new">لم يبدأ حفظها</option></select></label>
      <label>الترتيب<select value={sort} onChange={event => setSort(event.target.value)}><option value="">ترتيب المصحف</option><option value="length">الأقصر أولًا</option><option value="recent">آخر نشاط</option></select></label>
    </div>
    <p className="result-count" role="status">{num(rows.length)} سورة</p>
    {!rows.length && <Empty title="لا توجد سور مطابقة" desc="جرّب تغيير البحث أو أحد عوامل التصفية." />}
    <div className="surah-grid">{rows.slice(0, limit).map(surah => {
      const favorite = profile.favorites.includes(surah.id);
      const start = juz ? surah.verses.find(ayah => ayah.juz === juz)?.number : undefined;
      const reading = `/read/${surah.id}${start ? `?ayah=${start}` : ''}`;
      return <article className="surah-card panel" key={surah.id}>
        <div className="surah-head"><span className="chapter-number">{num(surah.id)}</span><div><h2><Link to={reading}>{surah.name}</Link></h2>
          <small>{surah.type === 'Meccan' ? 'مكية' : 'مدنية'} · {num(surah.count)} آية</small></div>
          <button className="icon-button" aria-label={`${favorite ? 'إزالة' : 'إضافة'} ${surah.name} ${favorite ? 'من' : 'إلى'} المفضلة`} aria-pressed={favorite}
            onClick={() => update(item => { item.favorites = favorite ? item.favorites.filter(id => id !== surah.id) : [...item.favorites, surah.id]; })}><Heart size={20} fill={favorite ? 'currentColor' : 'none'} /></button>
        </div>
        <div className="surah-stat"><span>الحفظ</span><strong>{num(surah.learned)} / {num(surah.count)}</strong></div>
        <Meter value={percent(surah.learned, surah.count)} label="تقدّم الحفظ" />
        <div className="surah-stat"><span>القراءة {num(percent(surah.read, surah.count))}٪</span><span>{surah.due ? `آيات مجدولة: ${num(surah.due)}` : 'لا مراجعة مجدولة'}</span></div>
        <div className="actions"><Link className="button secondary" to={reading}><BookOpen size={17} /> قراءة</Link><Link className="button quiet" to={`/memorize/${surah.id}`}><Bookmark size={17} /> الحفظ</Link></div>
      </article>;
    })}</div>
    {limit < rows.length && <div className="center"><button className="button secondary" onClick={() => setLimit(limit + 24)}>عرض المزيد من السور</button></div>}
  </>;
}
