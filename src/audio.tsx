import { createContext, useCallback, useContext, useEffect, useRef, useState, type ReactNode } from 'react';
import { ChevronLeft, ChevronRight, Pause, Play, RotateCcw, Square, Volume2 } from 'lucide-react';
import { num, type Ref } from './quran';
import { reciters, type Settings } from './progress';

type Options = { repeat?: number; gap?: number; speed?: number; reciter?: Settings['reciter']; loop?: boolean; single?: boolean; onPlayed?: (ref: Ref) => void };
type Queue = { refs: readonly Ref[]; index: number; iteration: number; options: Options; token: number };
type Status = 'idle' | 'loading' | 'playing' | 'paused' | 'waiting' | 'error' | 'ended';
type PlayerState = { status: Status; current?: Ref; reciter?: Settings['reciter']; time: number; duration: number };
const initial: PlayerState = { status: 'idle', time: 0, duration: 0 };

export function streamUrl(key: Ref, id: Settings['reciter'] = 'alafasy') {
  const base = reciters.find(item => item.id === id)?.base ?? reciters[0].base;
  const index = key.split(':').map(item => item.padStart(3, '0')).join('');
  return `${base}/${index}.mp3`;
}

function useController(speed: number) {
  const element = useRef<HTMLAudioElement | null>(null);
  const queue = useRef<Queue | null>(null);
  const timeout = useRef<number | undefined>(undefined);
  const watchdog = useRef<number | undefined>(undefined);
  const token = useRef(0);
  const [state, setState] = useState<PlayerState>(initial);
  const stop = useCallback(() => {
    token.current++;
    window.clearTimeout(timeout.current);
    window.clearTimeout(watchdog.current);
    const audio = element.current;
    if (audio) {
      audio.pause();
      audio.removeAttribute('src');
      audio.load();
    }
    queue.current = null;
    setState(initial);
  }, []);

  const begin = useCallback(function open(next: Queue, reload = true) {
    window.clearTimeout(timeout.current);
    window.clearTimeout(watchdog.current);
    const audio = element.current;
    if (!audio) return;
    const key = next.refs[next.index];
    const identity = ++token.current;
    next.token = identity;
    queue.current = next;
    if (reload) {
      setState({ status: 'loading', current: key, reciter: next.options.reciter ?? 'alafasy', time: 0, duration: 0 });
      audio.src = streamUrl(key, next.options.reciter);
      audio.playbackRate = next.options.speed ?? 1;
    } else {
      setState(previous => ({ ...previous, status: 'loading' }));
    }

    const fail = () => {
      if (token.current !== identity) return;
      window.clearTimeout(watchdog.current);
      audio.pause();
      setState(previous => ({ ...previous, status: 'error' }));
    };
    audio.onerror = fail;
    audio.onwaiting = () => {
      if (token.current === identity) {
        setState(previous => ({ ...previous, status: 'loading' }));
        window.clearTimeout(watchdog.current);
        watchdog.current = window.setTimeout(fail, 16000);
      }
    };
    audio.onplaying = () => {
      if (token.current !== identity) return;
      window.clearTimeout(watchdog.current);
      setState(previous => ({ ...previous, status: 'playing' }));
      next.options.onPlayed?.(key);
    };
    const timeline = () => {
      if (token.current === identity) setState(previous => ({
        ...previous, time: audio.currentTime, duration: Number.isFinite(audio.duration) ? audio.duration : 0,
      }));
    };
    audio.ontimeupdate = timeline;
    audio.ondurationchange = timeline;
    audio.onended = () => {
      if (token.current !== identity) return;
      const repeat = next.options.repeat ?? 1;
      const repeating = repeat === 0 || next.iteration < repeat;
      let index = repeating ? next.index : next.index + 1;
      if (!repeating && next.options.loop && index === next.refs.length) index = 0;
      if ((!repeating && next.options.single) || index >= next.refs.length) {
        setState(previous => ({ ...previous, status: 'ended' }));
        return;
      }
      const sequence = { ...next, index, iteration: repeating ? next.iteration + 1 : 1 };
      if (next.options.gap) {
        setState(previous => ({ ...previous, status: 'waiting' }));
        timeout.current = window.setTimeout(() => open(sequence), next.options.gap * 1000);
      } else {
        open(sequence);
      }
    };
    watchdog.current = window.setTimeout(fail, 16000);
    void audio.play().catch(fail);
  }, []);

  const play = useCallback((refs: readonly Ref[], index = 0, options: Options = {}) => {
    if (refs[index]) begin({ refs, index, iteration: 1, options, token: 0 });
  }, [begin]);
  useEffect(() => {
    if (queue.current) queue.current.options.speed = speed;
    if (element.current?.src) element.current.playbackRate = speed;
  }, [speed]);
  const move = useCallback((delta: number) => {
    const current = queue.current;
    if (current?.refs[current.index + delta]) begin({ ...current, index: current.index + delta, iteration: 1 });
  }, [begin]);
  const pause = () => {
    token.current++;
    window.clearTimeout(timeout.current);
    window.clearTimeout(watchdog.current);
    element.current?.pause();
    setState(previous => ({ ...previous, status: 'paused' }));
  };
  const resume = () => {
    if (queue.current) begin(queue.current, state.status !== 'paused');
  };
  const seek = (time: number) => {
    if (element.current && state.duration) element.current.currentTime = time;
  };
  useEffect(() => stop, [stop]);
  const canMove = (delta: number) => !!queue.current?.refs[queue.current.index + delta];
  return { element, state, play, move, canMove, pause, resume, stop, seek };
}

const AudioContext = createContext<ReturnType<typeof useController> | null>(null);
export function AudioProvider({ children, speed }: { children: ReactNode; speed: number }) {
  const controller = useController(speed);
  return <AudioContext.Provider value={controller}>
    <audio ref={controller.element} preload="none" />
    {children}
  </AudioContext.Provider>;
}
export function useAudio() {
  const value = useContext(AudioContext);
  if (!value) throw Error('AudioProvider required');
  return value;
}

export function AudioBar({ discreet = false }: { discreet?: boolean }) {
  const { state, move, canMove, pause, resume, stop, seek } = useAudio();
  if (state.status === 'idle') return null;
  const active = ['playing', 'waiting', 'loading'].includes(state.status);
  return <section className="audio-bar panel" aria-label="مشغّل التلاوة">
    <div className="audio-title" role="status">
      <Volume2 size={19} aria-hidden="true" />
      {state.status === 'error' ? 'تعذّر تشغيل التلاوة. تحقّق من الاتصال ثم أعد المحاولة.' :
        state.status === 'loading' ? 'جارٍ تحميل التلاوة…' :
        state.status === 'waiting' ? 'وقفة بين التكرارات' :
        !discreet && state.current ? `الآية ${num(+state.current.split(':')[1])}` : 'التلاوة'}
    </div>
    <small className="audio-credit">{reciters.find(item => item.id === state.reciter)?.name} · مؤسسة القرآن</small>
    <div className="audio-controls">
      {!discreet && <button className="icon-button" aria-label="الآية السابقة صوتيًا" disabled={!canMove(-1)} onClick={() => move(-1)}><ChevronRight size={19} /></button>}
      <button className="icon-button" aria-label={active ? 'إيقاف مؤقت' : state.status === 'error' ? 'إعادة محاولة التلاوة' : 'استئناف التلاوة'} onClick={active ? pause : resume}>
        {active ? <Pause size={19} /> : state.status === 'error' ? <RotateCcw size={18} /> : <Play size={18} />}
      </button>
      <button className="icon-button" aria-label="إيقاف التلاوة" onClick={stop}><Square size={17} /></button>
      {!discreet && <button className="icon-button" aria-label="الآية التالية صوتيًا" disabled={!canMove(1)} onClick={() => move(1)}><ChevronLeft size={19} /></button>}
      {!discreet && <input aria-label="موضع التلاوة" type="range" dir="ltr" min={0} max={state.duration || 1} step={0.05} value={state.time} disabled={!state.duration} onChange={event => seek(+event.target.value)} />}
    </div>
  </section>;
}
