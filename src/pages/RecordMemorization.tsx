import { BookmarkCheck, Check, ChevronLeft, Search } from 'lucide-react';
import { useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { useApp } from '../context';
import { recordMemorization } from '../progress';
import { num, searchKey, type Ayah, type Ref } from '../quran';
import { Title } from '../ui';
import { QuranText } from './Reader';

export default function RecordMemorization() {
  const { profile, quran, update } = useApp();
  const [params] = useSearchParams();
  const initial = quran.surahs[Number(params.get('surah')) - 1] ?? quran.surahs[111];
  const [scope, setScope] = useState<'surahs' | 'ayahs'>('surahs');
  const [search, setSearch] = useState('');
  const [surahId, setSurahId] = useState(initial.id);
  const [range, setRange] = useState({ from: 1, to: initial.count });
  const [selected, setSelected] = useState<Set<Ref>>(new Set());
  const [saved, setSaved] = useState(0);
  const active = quran.surahs[surahId - 1];
  const needle = searchKey(search);
  const chapters = quran.surahs.map(surah => {
    const available = surah.verses.filter(ayah => !profile.verses[ayah.ref]?.memorized);
    return { surah, available, chosen: available.filter(ayah => selected.has(ayah.ref)).length };
  });
  const chosenChapters = chapters.filter(chapter => chapter.chosen > 0);
  const matches = chapters.filter(({ surah }) => !needle || searchKey(surah.name).includes(needle) || String(surah.id) === needle);
  const count = chosenChapters.reduce((total, chapter) => total + chapter.chosen, 0);
  const rangeVerses = active.verses.slice(range.from - 1, range.to).filter(ayah => !profile.verses[ayah.ref]?.memorized);
  const rangeChosen = rangeVerses.every(ayah => selected.has(ayah.ref));

  const select = (verses: readonly Ayah[], checked: boolean) => {
    setSelected(previous => {
      const next = new Set(previous);
      for (const ayah of verses) {
        if (checked) next.add(ayah.ref);
        else next.delete(ayah.ref);
      }
      return next;
    });
    setSaved(0);
  };

  return <>
    <Link className="back-link" to={`/memorize/${initial.id}`}><ChevronLeft size={17} aria-hidden="true" /> الحفظ</Link>
    <Title title="تسجيل الحفظ" desc="بعدما تحفظ، اختر السور أو الآيات التي أتممت حفظها وسجّلها دفعة واحدة." />
    <form className="panel study-card record-form" onSubmit={event => {
      event.preventDefault();
      const keys = [...selected].filter(key => !profile.verses[key]?.memorized);
      if (!keys.length) return;
      update(item => recordMemorization(item, quran, keys));
      setSelected(new Set());
      setSaved(keys.length);
    }}>
      <fieldset className="record-scope">
        <legend>ما الذي حفظته؟</legend>
        <div className="actions">
          <button className="button secondary" type="button" aria-pressed={scope === 'surahs'} onClick={() => setScope('surahs')}>سور كاملة</button>
          <button className="button secondary" type="button" aria-pressed={scope === 'ayahs'} onClick={() => setScope('ayahs')}>آيات محدّدة</button>
        </div>
      </fieldset>
      {scope === 'surahs' ? <>
        <label className="search"><Search size={19} aria-hidden="true" /><input type="search" aria-label="ابحث عن سورة" placeholder="ابحث باسم السورة أو رقمها" value={search} onChange={event => setSearch(event.target.value)} /></label>
        {matches.length ? <div className="record-chapters" role="group" aria-label="اختر السور المحفوظة">
          {matches.map(({ surah, available, chosen }) => {
            const complete = available.length === 0;
            const checked = chosen === available.length;
            return <label className="record-option" key={surah.id}>
              <input type="checkbox" checked={checked} disabled={complete}
                ref={input => { if (input) input.indeterminate = chosen > 0 && !checked; }}
                onChange={event => select(available, event.target.checked)} />
              <span>{surah.name}<small>{complete ? 'محفوظة' : `عدد الآيات: ${num(surah.count)}`}</small></span>
            </label>;
          })}
        </div> : <p className="result-count">لا توجد سور مطابقة للبحث.</p>}
      </> : <>
        <div className="inline-settings">
          <label>السورة<select value={surahId} onChange={event => {
            const next = Number(event.target.value);
            setSurahId(next);
            setRange({ from: 1, to: quran.surahs[next - 1].count });
          }}>{quran.surahs.map(surah => <option value={surah.id} key={surah.id}>{surah.name}</option>)}</select></label>
          <label>من الآية<select value={range.from} onChange={event => {
            const from = Number(event.target.value);
            setRange({ from, to: Math.max(from, range.to) });
          }}>{active.verses.map(ayah => <option key={ayah.ref} value={ayah.number}>{num(ayah.number)}</option>)}</select></label>
          <label>إلى الآية<select value={range.to} onChange={event => setRange({ ...range, to: Number(event.target.value) })}>
            {active.verses.slice(range.from - 1).map(ayah => <option key={ayah.ref} value={ayah.number}>{num(ayah.number)}</option>)}
          </select></label>
          <button className="button secondary" type="button" disabled={!rangeVerses.length} onClick={() => select(rangeVerses, !rangeChosen)}>{rangeChosen && rangeVerses.length ? 'ألغِ تحديد النطاق' : 'حدّد النطاق'}</button>
        </div>
        <div className="record-ayahs" role="group" aria-label={`آيات سورة ${active.name}`}>
          {active.verses.map(ayah => {
            const memorized = !!profile.verses[ayah.ref]?.memorized;
            return <label className="record-option" key={ayah.ref}>
              <input type="checkbox" checked={memorized || selected.has(ayah.ref)}
                disabled={memorized} onChange={event => select([ayah], event.target.checked)} />
              <span><small>الآية {num(ayah.number)}{memorized && ' · محفوظة'}</small><QuranText>{ayah.text}</QuranText></span>
            </label>;
          })}
        </div>
      </>}
      <div className="record-submit">
        {chosenChapters.length > 0 && <div className="actions record-selection" role="group" aria-label="السور التي فيها آيات محدّدة">
          {chosenChapters.map(({ surah, available, chosen }) =>
            <button className="button secondary compact" type="button" key={surah.id} aria-label={`أزل تحديد سورة ${surah.name}`}
              onClick={() => select(available, false)}>{surah.name} ({num(chosen)}) ×</button>)}
        </div>}
        <div className="spread">
          <p>عدد الآيات المحدّدة: <strong>{num(count)}</strong></p>
          <button className="button primary" type="submit" disabled={!count}><BookmarkCheck size={18} aria-hidden="true" /> سجّل الحفظ</button>
        </div>
      </div>
      <p className="success-text" role="status">{saved > 0 && <><Check size={18} aria-hidden="true" />تم تسجيل الحفظ. عدد الآيات المضافة: {num(saved)}.</>}</p>
    </form>
  </>;
}
