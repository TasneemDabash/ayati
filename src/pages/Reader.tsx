import { AudioLines, Bookmark, BookOpen, ChevronLeft, ChevronRight, Gamepad2, Heart, Maximize, Minimize, Play, Repeat, Volume2 } from 'lucide-react';
import { useEffect, useState } from 'react';
import { Link, useParams, useSearchParams } from 'react-router-dom';
import { AudioBar, useAudio } from '../audio';
import { useApp } from '../context';
import { markStudy, percent, reciters, type Settings } from '../progress';
import { num, type Surah, type Ref } from '../quran';
import { Empty, Meter, Title } from '../ui';

export function QuranText({ children, className = '' }: { children: string; className?: string }) {
  return <span className={`quran ${className}`} translate="no">{children}</span>;
}
export function VerseEnd({ number }: { number: number }) {
  return <span className="verse-end" aria-label={`الآية ${num(number)}`}>{num(number)}</span>;
}
export function StudyAudioSettings({ settings, change, repeat = false, showReciter = true }: { settings: Settings; change: (settings: Partial<Settings>) => void; repeat?: boolean; showReciter?: boolean }) {
  return <>
    {showReciter && <label>القارئ<select value={settings.reciter} onChange={event => change({ reciter: event.target.value as Settings['reciter'] })}>{reciters.map(item => <option key={item.id} value={item.id}>{item.name}</option>)}</select></label>}
    <label>سرعة التلاوة<select value={settings.speed} onChange={event => change({ speed: +event.target.value })}>{[0.75, 1, 1.25, 1.5].map(value => <option key={value} value={value}>{value}×</option>)}</select></label>
    {repeat && <>
      <label>مرات التكرار<select value={settings.repeat} onChange={event => change({ repeat: +event.target.value })}>{[1, 3, 5, 10, 0].map(value => <option key={value} value={value}>{value ? num(value) : 'مستمر'}</option>)}</select></label>
      <label>وقفة بين التكرارات<select value={settings.gap} onChange={event => change({ gap: +event.target.value })}>{[0, 1, 2, 3, 5, 10].map(value => <option key={value} value={value}>{value ? `${num(value)} ث` : 'دون وقفة'}</option>)}</select></label>
    </>}
  </>;
}

function Reading({ surah }: { surah: Surah }) {
  const { quran, profile, update } = useApp();
  const [params] = useSearchParams();
  const saved = profile.reading[surah.id] || 1;
  const requested = Math.min(surah.count, Math.max(1, Number(params.get('ayah')) || 1));
  const [current, setCurrent] = useState(requested);
  const [full, setFull] = useState(false);
  const [comfort, setComfort] = useState(false);
  const { state, play, stop } = useAudio();
  const settings = profile.settings;
  const refs = surah.verses.map(ayah => ayah.ref);
  const favorite = profile.favorites.includes(surah.id);
  const read = surah.verses.filter(ayah => profile.verses[ayah.ref]?.read).length;
  const save = (key: Ref) => {
    setCurrent(quran.byRef.get(key)!.number);
    update(item => markStudy(item, quran, key, 'read'));
  };
  const go = (number: number) => {
    save(surah.verses[number - 1].ref);
    document.getElementById(`ayah-${number}`)?.scrollIntoView({ block: 'center', behavior: 'instant' });
  };
  useEffect(() => stop, [stop]);
  useEffect(() => {
    if (requested > 1) document.getElementById(`ayah-${requested}`)?.scrollIntoView({ block: 'center', behavior: 'instant' });
  }, [requested]);
  useEffect(() => {
    if (!full) return;
    const close = (event: KeyboardEvent) => { if (event.key === 'Escape') setFull(false); };
    window.addEventListener('keydown', close);
    return () => window.removeEventListener('keydown', close);
  }, [full]);
  const playFrom = (index: number, single = false, loop = false) => play(refs, index, {
    single, loop, speed: settings.speed, reciter: settings.reciter,
    onPlayed: key => {
      setCurrent(quran.byRef.get(key)!.number);
      update(item => markStudy(item, quran, key, 'listen'));
    },
  });

  return <div className={full ? 'full-reader' : undefined}>
    <Title title={`سورة ${surah.name}`} desc={`${surah.type === 'Meccan' ? 'مكية' : 'مدنية'} · ${num(surah.count)} آية · رواية حفص عن عاصم`}>
      <div className="actions">
        <button className="icon-button" aria-label="السورة المفضّلة" aria-pressed={favorite} onClick={() => update(item => {
          item.favorites = favorite ? item.favorites.filter(id => id !== surah.id) : [...item.favorites, surah.id];
        })}><Heart size={21} fill={favorite ? 'currentColor' : 'none'} /></button>
        <button className="icon-button" aria-label={full ? 'الخروج من ملء الشاشة' : 'ملء الشاشة'} onClick={() => setFull(!full)}>{full ? <Minimize size={21} /> : <Maximize size={21} />}</button>
      </div>
    </Title>
    <section className="reader-tools panel">
      <div className="actions">
        <button className="button primary" onClick={() => playFrom(current - 1)}><Play size={17} /> تشغيل السورة من هنا</button>
        <button className="button secondary" onClick={() => playFrom(0, false, true)}><Repeat size={17} /> تكرار السورة</button>
        {saved > 1 && <button className="button secondary" onClick={() => go(saved)}><Bookmark size={17} /> أكمل من الآية {num(saved)}</button>}
        <Link className="button quiet" to={`/memorize/${surah.id}?ayah=${current}`}><BookOpen size={17} /> ابدأ الحفظ</Link>
        <Link className="button quiet" to={`/tajweed?surah=${surah.id}&ayah=${current}`}><AudioLines size={17} /> أحكام التجويد</Link>
        <Link className="button quiet" to={`/games/choice?surah=${surah.id}`}><Gamepad2 size={17} /> العب بهذه السورة</Link>
      </div>
      <div className="inline-settings">
        <label>حجم الخط<input aria-label="حجم خط الآيات" type="range" min={22} max={64} value={settings.size} onChange={event => update(item => { item.settings.size = +event.target.value; })} /></label>
        <label>انتقل إلى آية<select value={current} onChange={event => go(+event.target.value)}>{surah.verses.map(ayah => <option key={ayah.ref} value={ayah.number}>{num(ayah.number)}</option>)}</select></label>
        <StudyAudioSettings settings={settings} change={change => update(item => Object.assign(item.settings, change))} />
        <label className="check-label"><input type="checkbox" checked={comfort} onChange={event => setComfort(event.target.checked)} /> قراءة مريحة</label>
      </div>
      <Meter value={percent(read, surah.count)} label="تقدّم قراءة السورة" />
    </section>
    <AudioBar />
    <article className={`mushaf panel ${comfort ? 'comfort' : ''}`} aria-label={`نص سورة ${surah.name}`}>
      {surah.basmala && <p className="basmala"><QuranText>{surah.basmala}</QuranText></p>}
      {surah.verses.map(ayah => {
        const marked = profile.bookmarks.includes(ayah.ref);
        const playing = state.current === ayah.ref;
        return <section id={`ayah-${ayah.number}`} key={ayah.ref} className={`verse-row ${playing ? 'playing' : ''}`} aria-label={`الآية ${num(ayah.number)}`}>
          <p><QuranText>{ayah.text}</QuranText> <VerseEnd number={ayah.number} /></p>
          <div className="verse-actions">
            <button className="icon-button" aria-label={`استمع إلى الآية ${num(ayah.number)}`} onClick={() => playFrom(ayah.number - 1, true)}><Volume2 size={19} /></button>
            <button className="icon-button" aria-label={`إشارة الآية ${num(ayah.number)}`} aria-pressed={marked} onClick={() => {
              save(ayah.ref);
              update(item => { item.bookmarks = marked ? item.bookmarks.filter(key => key !== ayah.ref) : [...item.bookmarks, ayah.ref]; });
            }}><Bookmark size={19} fill={marked ? 'currentColor' : 'none'} /></button>
            <button className="button quiet compact" aria-pressed={!!profile.verses[ayah.ref]?.read} onClick={() => save(ayah.ref)}>{profile.verses[ayah.ref]?.read ? 'تمّت القراءة' : 'تمّت قراءتها'}</button>
          </div>
        </section>;
      })}
    </article>
    <nav className="spread page-links" aria-label="التنقل بين السور">
      {surah.id > 1 ? <Link className="button secondary" to={`/read/${surah.id - 1}`}><ChevronRight size={18} /> {quran.surahs[surah.id - 2].name}</Link> : <span />}
      {surah.id < 114 && <Link className="button secondary" to={`/read/${surah.id + 1}`}>{quran.surahs[surah.id].name} <ChevronLeft size={18} /></Link>}
    </nav>
  </div>;
}

export default function Reader() {
  const { quran } = useApp();
  const { id } = useParams();
  const [params] = useSearchParams();
  const surah = quran.surahs[Number(id) - 1];
  return surah ? <Reading key={`${surah.id}:${params.get('ayah') ?? ''}`} surah={surah} /> :
    <Empty title="السورة غير متاحة" desc="اختر سورة من مكتبة المصحف." to="/library" action="مكتبة السور" />;
}
