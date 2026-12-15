import { Download, HardDrive, Moon, Plus, ShieldCheck, Sun, Trash2, Upload, UserRound } from 'lucide-react';
import { useRef, useState, type FormEvent } from 'react';
import { Link } from 'react-router-dom';
import { asset, useApp } from '../context';
import { difficulties, newId, newProfile, reciters, scheduleDefault, type Profile, type Settings as Preferences } from '../progress';
import { num } from '../quran';
import { InstallButton } from '../pwa';
import { importBackup } from '../storage';
import { difficultyNames, Title } from '../ui';
import { StudyAudioSettings } from './Reader';

type Confirmation = { text: string; act: () => void };
function createDownload(profile: Profile) {
  const url = URL.createObjectURL(new Blob([JSON.stringify({ format: 'ayati-profile', version: 1, profile }, null, 2)], { type: 'application/json' }));
  const anchor = document.createElement('a');
  anchor.href = url;
  anchor.download = 'ayati-progress.json';
  anchor.click();
  window.setTimeout(() => URL.revokeObjectURL(url), 1000);
}

export default function Settings() {
  const { quran, state, profile, update, updateState } = useApp();
  const [name, setName] = useState(profile.name);
  const [adding, setAdding] = useState(false);
  const [notice, setNotice] = useState('');
  const [schedule, setSchedule] = useState(profile.settings.schedule.join('، '));
  const [confirm, setConfirm] = useState<Confirmation | null>(null);
  const dialog = useRef<HTMLDialogElement>(null);
  const file = useRef<HTMLInputElement>(null);
  const change = (settings: Partial<Preferences>) => update(item => Object.assign(item.settings, settings));
  const ask = (confirmation: Confirmation) => { setConfirm(confirmation); dialog.current?.showModal(); };
  const submitProfile = (event: FormEvent) => {
    event.preventDefault();
    const text = name.trim();
    if (adding) {
      if (!text) return;
      const account = newProfile(text);
      updateState(draft => {
        draft.profiles.push(account);
        draft.active = account.id;
      });
      setAdding(false);
    } else update(item => { item.name = text; });
    setNotice(adding ? 'تمّ إنشاء الملف المحلي.' : 'تمّ حفظ الاسم.');
  };
  const restore = async (backup?: File) => {
    if (!backup) return;
    try {
      if (backup.size > 10_000_000) throw Error('Backup size');
      const item = importBackup(await backup.text(), quran);
      const id = newId();
      updateState(draft => { draft.profiles.push({ ...item, id }); draft.active = id; });
      setNotice('أُضيفت النسخة الاحتياطية في ملف محلي مستقل.');
    } catch {
      setNotice('تعذّر الاستيراد. اختر نسخة JSON صالحة صادرة من آياتي.');
    } finally {
      if (file.current) file.current.value = '';
    }
  };
  const saveSchedule = (event: FormEvent) => {
    event.preventDefault();
    const values = schedule.trim().split(/[،,\s]+/).map(part => Number(part.replace(/[٠-٩۰-۹]/g, number => String(number.charCodeAt(0) & 15))));
    if (values.length !== 6 || values[0] !== 0 || values.some((item, index) => !Number.isInteger(item) || item > 365 || (index > 0 && item <= values[index - 1]))) {
      setNotice('أدخل ست مدد متصاعدة تبدأ بصفر ولا تتجاوز ٣٦٥ يومًا.');
      return;
    }
    change({ schedule: values });
    setNotice('تمّ حفظ جدول المراجعة.');
  };
  return <>
    <Title title="الإعدادات" desc="خصّص تجربة القراءة والحفظ وأدر ملفاتك على هذا الجهاز." />
    <div className="settings-grid">
      <section className="panel daily-card"><div className="card-heading"><span className="tile-icon sand"><Sun size={21} /></span><h2>المظهر والقراءة</h2></div>
        <div className="field-stack">
          <label>المظهر<select value={profile.settings.theme} onChange={event => change({ theme: event.target.value as Preferences['theme'] })}><option value="system">حسب الجهاز</option><option value="light">فاتح</option><option value="dark">داكن</option></select></label>
          <label>حجم خط الآيات ({num(profile.settings.size)})<input type="range" min={22} max={64} value={profile.settings.size} onChange={event => change({ size: +event.target.value })} /></label>
          <label className="check-label"><input type="checkbox" checked={profile.settings.motion} onChange={event => change({ motion: event.target.checked })} /> تفعيل الحركات البصرية</label>
        </div>
      </section>
      <section className="panel daily-card"><div className="card-heading"><span className="tile-icon mint"><HardDrive size={21} /></span><h2>الحفظ والتلاوة</h2></div>
        <div className="field-stack">
          <label>القارئ<select value={profile.settings.reciter} onChange={event => change({ reciter: event.target.value as Preferences['reciter'] })}>{reciters.map(item => <option value={item.id} key={item.id}>{item.name}</option>)}</select></label>
          <StudyAudioSettings settings={profile.settings} change={change} repeat showReciter={false} />
          <label>هدف الحفظ اليومي (آيات)<input type="number" min={1} max={100} value={profile.settings.goal} onChange={event => { const number = +event.target.value; if (Number.isInteger(number) && number >= 1 && number <= 100) change({ goal: number }); }} /></label>
          <label>صعوبة الألعاب الافتراضية<select value={profile.settings.difficulty} onChange={event => change({ difficulty: event.target.value as Preferences['difficulty'] })}>{difficulties.map(item => <option key={item} value={item}>{difficultyNames[item]}</option>)}</select></label>
        </div>
      </section>
      <section className="panel daily-card"><div className="card-heading"><span className="tile-icon lilac"><UserRound size={21} /></span><h2>الملفات المحلية</h2></div>
        <label>الملف النشط<select value={state.active} onChange={event => { const next = event.target.value; updateState(draft => { draft.active = next; }); }}>
          {state.profiles.map((item, index) => <option key={item.id} value={item.id}>{item.name || `الملف ${num(index + 1)}`}</option>)}</select></label>
        <form className="field-stack" onSubmit={submitProfile}>
          <label>{adding ? 'اسم الملف الجديد' : 'اسم العرض (اختياري)'}<input maxLength={60} value={name} required={adding} onChange={event => setName(event.target.value)} /></label>
          <div className="actions"><button type="submit" className="button primary">{adding ? 'إنشاء الملف' : 'حفظ الاسم'}</button>
            <button className="button secondary" type="button" onClick={() => { setAdding(!adding); setName(adding ? profile.name : ''); }}><Plus size={17} />{adding ? 'إلغاء' : 'ملف جديد'}</button></div>
        </form>
        <button className="button danger" onClick={() => ask({ text: 'هل تريد حذف هذا الملف وكل تقدّمه من الجهاز؟', act: () => updateState(draft => {
          draft.profiles = draft.profiles.filter(item => item.id !== draft.active);
          if (!draft.profiles.length) draft.profiles.push(newProfile());
          draft.active = draft.profiles[0].id;
        }) })}><Trash2 size={17} /> حذف الملف</button>
      </section>
      <section className="panel daily-card"><div className="card-heading"><span className="tile-icon blue"><ShieldCheck size={21} /></span><h2>النسخ الاحتياطي والخصوصية</h2></div>
        <p>يُحفظ تقدّمك في هذا المتصفّح. استخدم نسخة احتياطية لنقله إلى جهاز آخر.</p>
        <div className="actions">
          <button className="button secondary" onClick={() => createDownload(profile)}><Download size={17} /> تصدير التقدّم</button>
          <button className="button secondary" onClick={() => file.current?.click()}><Upload size={17} /> استيراد نسخة</button>
          <input ref={file} type="file" accept=".json,application/json" hidden onChange={event => void restore(event.target.files?.[0])} />
          <button className="button danger" onClick={() => ask({ text: 'هل تريد مسح سجل الحفظ والمراجعة والألعاب لهذا الملف؟', act: () => update(item => {
            const fresh = newProfile(item.name, item.id);
            Object.assign(item, fresh, { last: undefined, settings: item.settings });
          }) })}><Trash2 size={17} /> تصفير التقدّم</button>
        </div>
        <Link className="text-link" to="/privacy">سياسة الخصوصية</Link>
      </section>
      <section className="panel daily-card"><h2>جدول المراجعة</h2>
        <p>أدخل عدد الأيام حتى المراجعة التالية لكل درجة من درجات التمرين.</p>
        <form className="field-stack" onSubmit={saveSchedule}><label>فواصل المراجعة بالأيام<input value={schedule} onChange={event => setSchedule(event.target.value)} /></label>
          <div className="actions"><button className="button primary" type="submit">حفظ الجدول</button><button className="button secondary" type="button" onClick={() => { change({ schedule: [...scheduleDefault] }); setSchedule(scheduleDefault.join('، ')); }}>استعادة الجدول الافتراضي</button></div>
        </form>
      </section>
      <section className="panel daily-card"><div className="card-heading"><span className="tile-icon mint"><Moon size={21} /></span><h2>عن آياتي</h2></div>
        <p>منصّة تعليمية عربية تساعدك على قراءة القرآن الكريم وحفظه ومراجعته. يمكنك تثبيتها لاستخدام المصحف والتمارين النصية دون اتصال.</p>
        <div className="actions"><InstallButton /><Link className="button quiet" to="/sources">المصادر والتراخيص</Link></div>
      </section>
    </div>
    <p className="notice" role="status" hidden={!notice}>{notice}</p>
    <dialog ref={dialog} className="panel" aria-labelledby="confirm-title" onClose={() => setConfirm(null)}>
      <h2 id="confirm-title">تأكيد العملية</h2><p>{confirm?.text}</p><div className="actions">
        <button className="button secondary" autoFocus onClick={() => dialog.current?.close()}>إلغاء</button>
        <button className="button danger" onClick={() => { confirm?.act(); dialog.current?.close(); setNotice('تمّ تنفيذ العملية.'); }}>تأكيد</button>
      </div>
    </dialog>
  </>;
}

export function Privacy() {
  return <><Title title="الخصوصية" /><article className="panel article">
    <h2>ملفك محفوظ في متصفّحك</h2>
    <p>يحفظ آياتي اسم العرض الاختياري وإعداداتك وتقدّمك في تخزين المتصفّح على الجهاز. لا يلزم حساب، ولا يطلب التطبيق بريدًا إلكترونيًا أو موقعًا أو كلمة مرور أو إذن الميكروفون. لا يستخدم التطبيق أدوات التتبّع أو الإعلانات.</p>
    <p>إذا اخترت ملفًا لفحص التجويد، يُحلّله المتصفّح على جهازك ضمن الصفحة. يُنزَّل النموذج من آياتي عند طلب الفحص. لا يرسل التطبيق الملف أو نتيجة الفحص إلى أي خادم ولا يحفظ التسجيل.</p>
    <p>تخزين المتصفّح خاص بالجهاز وملف المتصفّح. يمكنك تصدير بياناتك بصيغة JSON واستيرادها يدويًا أو حذفها من الإعدادات. قد تتضمّن النسخة اسم العرض. احتفظ بها في مكان تختاره.</p>
    <h2>الاتصال بالإنترنت</h2>
    <p>عند تشغيل تلاوة، يتصل متصفّحك مباشرة بخادم مؤسسة القرآن (Quran Foundation). يتلقّى الخادم عنوان الإنترنت ومعلومات الطلب، بما فيها معرّف التسجيل. لا نرسل اسمك أو نتائجك إليه. يحفظ عامل الخدمة موارد آياتي المحلية للعمل دون اتصال، ويبثّ الصوت عند الحاجة.</p>
    <div className="actions"><Link className="button secondary" to="/settings">إدارة بياناتي</Link><Link className="button secondary" to="/sources">المصادر وشروط الاستخدام</Link></div>
  </article></>;
}
export function Sources() {
  return <><Title title="المصادر والتراخيص" /><article className="panel article">
    <h2>نصّ المصحف</h2>
    <p>النص العثماني ونسخة المقارنة الإملائية من مشروع تنزيل، الإصدار ١٫١. يُعرض النص العثماني كما ورد في المصدر، وتُستخدم النسخة الإملائية للمقارنة عند إدخال الإجابات. بيانات السور والأجزاء من مشروع تنزيل، الإصدار ١٫٠.</p>
    <p><a href="https://tanzil.net/download/" target="_blank" rel="noreferrer">مشروع تنزيل</a> · <a href="https://tanzil.net/docs/Text_License" target="_blank" rel="noreferrer">رخصة النص وشروط النقل الحرفي (CC BY 3.0)</a></p>
    <h2>التلاوة الصوتية</h2>
    <p>تلاوات برواية حفص عن عاصم لمشاري راشد العفاسي، ومحمود خليل الحصري، وعبد الباسط عبد الصمد، ومحمد صديق المنشاوي، وعبد الرحمن السديس. البث مباشر من مؤسسة القرآن وشبكة «كل آية». يتطلّب الاستماع اتصالًا بالإنترنت. حقوق التسجيل تعود لأصحابها.</p>
    <p><a href="https://www.quran.foundation/" target="_blank" rel="noreferrer">مؤسسة القرآن (Quran Foundation)</a> · <a href="https://api-docs.quran.foundation/legal/developer-terms/" target="_blank" rel="noreferrer">شروط البث والاستخدام</a></p>
    <h2>الخطوط والأيقونات</h2>
    <p><a href={asset('fonts/Cairo-OFL.txt')}>رخصة خط القاهرة</a> · <a href={asset('fonts/AmiriQuran-OFL.txt')}>رخصة خط أميري قرآن</a> · <a href="https://lucide.dev/license" target="_blank" rel="noreferrer">رخصة أيقونات لوسيد</a></p>
    <h2>التجويد</h2>
    <p>تحديد مواضع الأحكام بمكتبة غُنّة. تحليل التسجيل اختياري ومحلي، باستخدام نموذج HisnLabs Tajweed v2 ورواية حفص.</p>
    <p><a href="https://ghunna.com/ar/" target="_blank" rel="noreferrer">مكتبة غُنّة ورخصة MIT</a> · <a href="https://huggingface.co/Hisnlabs/tajweed-v2" target="_blank" rel="noreferrer">نموذج HisnLabs</a> · <a href={asset('tajweed-audio/APACHE-2.0.txt')}>رخصة Apache 2.0</a></p>
    <h2>استخدام آياتي</h2><p>آياتي أداة تعليمية مجانية. سجلات الحفظ قائمة على إقرار المتعلّم، والشهادات توضّح الإنجاز المسجّل داخل التطبيق. ملاحظات التجويد الآلية للتدريب، والشهادات تعليمية محلية دون اعتماد رسمي.</p>
  </article></>;
}
