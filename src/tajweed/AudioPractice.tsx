import { AudioLines, CircleHelp, Headphones, Play, Upload, X } from 'lucide-react';
import { useCallback, useEffect, useRef, useState, type FormEvent } from 'react';
import { AudioBar, useAudio } from '../audio';
import { asset, useApp } from '../context';
import { num } from '../quran';
import { QuranText } from '../pages/Reader';
import { assess, type Finding } from './assessment';
import { sampleRate } from './features';
import { practice, practiceRef, practiceStart } from './practice';
import type { AudioMessage, AudioRequest, AudioResponse } from './recognition';
import { ruleName } from './rules';
import { maxRecordingSeconds, readPcm16 } from './wav';
function feedback(finding: Finding) {
  if (finding.result === 'unclear') return 'تعذّر التحقّق من هذا الموضع في التسجيل.';
  if (finding.result === 'located') return 'حُدّد موضع الحكم في التسجيل لتستمع إليه وتقارنه بالمثال.';
  return finding.rule === 'ikhfa-haqiqi'
    ? 'يُحتمل أنك أظهرت النون في موضع الإخفاء. أعد الاستماع وقارن بالمثال.'
    : 'يُحتمل أن تكون الغنّة قصيرة في هذا الموضع. أعد الاستماع وقارن بالمثال.';
}

async function decode(file: File) {
  const bytes = await file.arrayBuffer();
  const wav = readPcm16(bytes);
  if (wav) {
    if (wav.rate === sampleRate) return wav.samples;
    const context = new OfflineAudioContext(1, Math.ceil(wav.samples.length * sampleRate / wav.rate), sampleRate);
    const buffer = context.createBuffer(1, wav.samples.length, wav.rate);
    buffer.copyToChannel(wav.samples, 0);
    const source = context.createBufferSource();
    source.buffer = buffer;
    source.connect(context.destination);
    source.start();
    return (await context.startRendering()).getChannelData(0);
  }
  const context = new OfflineAudioContext(1, 1, sampleRate);
  const audio = await context.decodeAudioData(bytes);
  if (audio.duration < 1 || audio.duration > maxRecordingSeconds) throw Error('duration');
  const pcm = new Float32Array(audio.length);
  for (let channel = 0; channel < audio.numberOfChannels; channel++) {
    const data = audio.getChannelData(channel);
    for (let i = 0; i < data.length; i++) pcm[i] += data[i] / audio.numberOfChannels;
  }
  return pcm;
}

export default function AudioPractice({ showPlayer, onListen }: { showPlayer: boolean; onListen: () => void }) {
  const { quran, profile } = useApp();
  const { state, play, stop } = useAudio();
  const verse = quran.byRef.get(practiceRef)!;
  const excerpt = verse.text.slice(verse.words[practiceStart].start);
  const [file, setFile] = useState<File>();
  const [url, setUrl] = useState('');
  const [findings, setFindings] = useState<Finding[]>();
  const [message, setMessage] = useState('');
  const [busy, setBusy] = useState(false);
  const [phase, setPhase] = useState<'reading' | 'loading' | 'analyzing'>('reading');
  const [nativePreview, setNativePreview] = useState(true);
  const [previewing, setPreviewing] = useState(false);
  const operation = useRef(0);
  const worker = useRef<Worker | null>(null);
  const player = useRef<HTMLAudioElement>(null);
  const localPreview = useRef<AudioContext | null>(null);

  const disposePreview = useCallback(() => {
    player.current?.pause();
    const context = localPreview.current;
    localPreview.current = null;
    if (context && context.state !== 'closed') void context.close();
  }, []);
  const pausePreview = useCallback(() => {
    disposePreview();
    setPreviewing(false);
  }, [disposePreview]);

  const cancel = useCallback(() => {
    operation.current++;
    worker.current?.terminate();
    worker.current = null;
  }, []);
  useEffect(() => () => { cancel(); disposePreview(); }, [cancel, disposePreview]);
  useEffect(() => {
    if (!file) return;
    const source = URL.createObjectURL(file);
    setUrl(source);
    return () => URL.revokeObjectURL(source);
  }, [file]);
  useEffect(() => {
    if (state.status === 'playing') pausePreview();
  }, [pausePreview, state.status]);

  const playFrom = async (at = 0) => {
    if (!file) return;
    stop();
    const audio = player.current;
    if (audio && !audio.error) {
      audio.currentTime = at;
      try {
        await audio.play();
        return;
      } catch {
        setNativePreview(false);
      }
    }
    pausePreview();
    let context: AudioContext | undefined;
    try {
      context = new AudioContext();
      localPreview.current = context;
      setPreviewing(true);
      await context.resume();
      const pcm = await decode(file);
      if (localPreview.current !== context) return;
      const buffer = context.createBuffer(1, pcm.length, sampleRate);
      buffer.copyToChannel(pcm, 0);
      const source = context.createBufferSource();
      source.buffer = buffer;
      source.connect(context.destination);
      source.onended = () => { if (localPreview.current === context) pausePreview(); };
      source.start(0, Math.min(at, buffer.duration));
    } catch {
      if (!context || localPreview.current === context) {
        pausePreview();
        setMessage('تعذّر تشغيل التسجيل على هذا الجهاز.');
      }
    }
  };

  const check = async (event: FormEvent) => {
    event.preventDefault();
    if (!file || busy) return;
    stop();
    pausePreview();
    const current = ++operation.current;
    setBusy(true);
    setPhase('reading');
    setFindings(undefined);
    setMessage('');
    try {
      const pcm = await decode(file);
      if (current !== operation.current) return;
      const local = new Worker(new URL('./recitation.worker.ts', import.meta.url), { type: 'module' });
      worker.current = local;
      const finish = (response: AudioResponse) => {
        if (current !== operation.current) return;
        cancel();
        setBusy(false);
        if ('tokens' in response) setFindings(assess(practice, response.tokens));
        else setMessage(response.issue === 'silent' ? 'الصوت منخفض جدًا. جرّب تسجيلًا أوضح.' :
          'تعذّر تشغيل الفحص على هذا الجهاز. تحقّق من الاتصال في أول استخدام ثم حاول مجددًا.');
      };
      local.onmessage = ({ data }: MessageEvent<AudioMessage>) => {
        if (current !== operation.current) return;
        if ('phase' in data) setPhase(data.phase);
        else finish(data);
      };
      local.onerror = () => finish({ issue: 'unavailable' });
      const assetBase = new URL(asset('tajweed-audio/'), document.baseURI).href;
      const request: AudioRequest = { pcm, assetBase };
      local.postMessage(request, [pcm.buffer]);
    } catch (error) {
      if (current !== operation.current) return;
      cancel();
      setBusy(false);
      setMessage(error instanceof Error && error.message === 'duration'
        ? 'اختر تسجيلًا مدّته من ثانية إلى ٢٩ ثانية.'
        : 'تعذّر قراءة التسجيل. جرّب ملفًا بصيغة WAV أو MP3.');
    }
  };

  return <details className="panel study-card tajweed-practice" id="tajweed-check" onToggle={event => {
    if (event.currentTarget.open) return;
    cancel();
    setBusy(false);
    pausePreview();
  }}>
    <summary><AudioLines size={22} aria-hidden="true" /> فحص تسجيل التلاوة</summary>
    <p>جرّب الإخفاء الحقيقي وغنّة النون المشدّدة في هذا المقطع من سورة المائدة، الآية {num(verse.number)}. اقرأ المقطع وحده وصِل كلماته ثم قف في نهايته.</p>
    <div className="inset"><QuranText>{excerpt}</QuranText></div>
    <div className="actions">
      <button className="button secondary" type="button" onClick={() => {
        onListen();
        play([practiceRef], 0, { reciter: profile.settings.reciter });
      }}>
        <Headphones size={18} aria-hidden="true" /> استمع للآية كاملة
      </button>
    </div>
    {showPlayer && <AudioBar />}
    <form className="field-stack" onSubmit={event => void check(event)}>
      <p>تُحلَّل التلاوة على جهازك. يبقى الملف في هذه الصفحة ويحتاج الفحص عند أول تشغيل إلى تنزيل نحو ٣٨ ميغابايت.</p>
      <div className="actions">
        <label className="tajweed-file button secondary">
          <Upload size={17} aria-hidden="true" /> اختر تسجيلًا صوتيًا
          <input className="sr-only" type="file" accept="audio/*,.mp3,.wav,.m4a,.webm,.ogg" onChange={event => {
            const next = event.target.files?.[0];
            cancel();
            pausePreview();
            setNativePreview(true);
            setBusy(false);
            setFindings(undefined);
            setUrl('');
            if (next && next.size > 20 * 1024 * 1024) {
              setFile(undefined);
              event.target.value = '';
              setMessage('اختر ملفًا حجمه أقل من ٢٠ ميغابايت.');
            } else {
              setFile(next);
              setMessage('');
            }
          }} />
        </label>
        {file && <bdi className="tajweed-filename">{file.name}</bdi>}
      </div>
      {file && url && (nativePreview
        ? <audio ref={player} className="local-recitation" aria-label="استمع إلى تسجيلك" src={url} controls preload="metadata" onPlay={stop} onError={() => setNativePreview(false)} />
        : <button className="button secondary" type="button" onClick={() => previewing ? pausePreview() : void playFrom()}>
          <Play size={16} aria-hidden="true" /> {previewing ? 'أوقف تشغيل التسجيل' : 'استمع إلى تسجيلك'}
        </button>)}
      <div className="actions">
        <button className="button primary" type="submit" disabled={!file || busy}><AudioLines size={18} aria-hidden="true" /> افحص التسجيل</button>
        {busy && <button className="button secondary" type="button" onClick={() => { cancel(); setBusy(false); }}><X size={17} aria-hidden="true" /> إلغاء الفحص</button>}
      </div>
    </form>
    <p role="status">{busy ? {
      reading: 'جارٍ قراءة الملف الصوتي…',
      loading: 'جارٍ تنزيل أدوات الفحص على جهازك…',
      analyzing: 'جارٍ تحليل التسجيل على جهازك…',
    }[phase] : message}</p>
    {findings && <section className="tajweed-findings" aria-label="نتيجة الفحص" aria-live="polite">
      <h3>ملاحظات على المقطع</h3>
      {findings.map(finding => <div className="inset tajweed-finding" key={finding.rule}>
        <div><strong>{ruleName(finding.rule)}</strong> <QuranText>{verse.words[finding.word].text}</QuranText>
          <p>{feedback(finding)}</p>
        </div>
        {finding.at !== undefined && <button className="button secondary" type="button" onClick={() => void playFrom(Math.max(0, (finding.at ?? 0) - 0.35))}>
          <Play size={16} aria-hidden="true" /> استمع من الموضع
        </button>}
      </div>)}
    </section>}
    <p className="tajweed-note"><CircleHelp size={17} aria-hidden="true" /> الملاحظات الآلية للتدريب وقد تخطئ. للمراجعة الدقيقة اعرض تلاوتك على معلّم تجويد.</p>
  </details>;
}
