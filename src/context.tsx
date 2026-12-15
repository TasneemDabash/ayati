import { createContext, useCallback, useContext, useEffect, useState, type ReactNode } from 'react';
import { AudioProvider } from './audio';
import { KEY, type Profile, type State } from './progress';
import { loadQuran, type Quran } from './quran';
import { readState } from './storage';

type AppData = {
  quran: Quran; state: State; profile: Profile; update: (change: (profile: Profile) => void) => void;
  updateState: (change: (state: State) => void) => void;
};
const Context = createContext<AppData | null>(null);
const asset = (name: string) => `${import.meta.env.BASE_URL}${name}`;
export { asset };

export function useApp() {
  const data = useContext(Context);
  if (!data) throw Error('App context required');
  return data;
}

export function AppProvider({ children }: { children: ReactNode }) {
  const [state, setState] = useState(() => readState());
  const [quran, setQuran] = useState<Quran | null>(null);
  const [issue, setIssue] = useState(false);
  const [warning, setWarning] = useState(false);
  const profile = state.profiles.find(item => item.id === state.active)!;
  const updateState = useCallback((change: (draft: State) => void) => {
    setState(previous => {
      const next = structuredClone(previous);
      change(next);
      return next;
    });
  }, []);
  const update = useCallback((change: (item: Profile) => void) => updateState(draft => {
    const item = draft.profiles.find(candidate => candidate.id === draft.active);
    if (item) change(item);
  }), [updateState]);

  const requestData = useCallback(() => {
    setIssue(false);
    loadQuran().then(setQuran, () => setIssue(true));
  }, []);
  useEffect(requestData, [requestData]);
  useEffect(() => {
    try {
      localStorage.setItem(KEY, JSON.stringify(state));
      setWarning(false);
    } catch {
      setWarning(true);
    }
  }, [state]);
  useEffect(() => {
    const query = window.matchMedia('(prefers-color-scheme: dark)');
    const apply = () => {
      const theme = profile.settings.theme;
      document.documentElement.dataset.theme = theme === 'system' ? (query.matches ? 'dark' : 'light') : theme;
      document.documentElement.dataset.motion = profile.settings.motion ? 'on' : 'off';
      document.documentElement.style.setProperty('--quran-size', `${profile.settings.size}px`);
    };
    apply();
    query.addEventListener('change', apply);
    return () => query.removeEventListener('change', apply);
  }, [profile.settings]);

  if (!quran) return <main className="loading-screen">
    <img src={asset('logo.svg')} alt="آياتي" width="66" height="66" />
    {issue ? <><h1>تعذّر تحميل المصحف</h1><p>تحقّق من الاتصال بالإنترنت ثم أعد المحاولة.</p><button className="button primary" onClick={requestData}>إعادة المحاولة</button></> :
      <><div className="skeleton" aria-hidden="true" /><p role="status">جارٍ تحميل المصحف والتحقّق من بياناته…</p></>}
  </main>;
  return <Context.Provider value={{ quran, state, profile, update, updateState }}>
    {warning && <p className="notice storage-warning" role="alert">تعذّر حفظ التقدّم على الجهاز. صدّر نسخة احتياطية من الإعدادات.</p>}
    <AudioProvider key={profile.id} speed={profile.settings.speed}>{children}</AudioProvider>
  </Context.Provider>;
}
