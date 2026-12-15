import { useEffect, useState } from 'react';

type InstallPrompt = Event & { prompt: () => Promise<void>; userChoice: Promise<{ outcome: 'accepted' | 'dismissed' }> };
let promptEvent: InstallPrompt | undefined;
const changed = () => window.dispatchEvent(new Event('ayati-install'));
window.addEventListener('beforeinstallprompt', event => {
  event.preventDefault();
  promptEvent = event as InstallPrompt;
  changed();
});
window.addEventListener('appinstalled', () => { promptEvent = undefined; changed(); });

export function InstallButton() {
  const [available, setAvailable] = useState(!!promptEvent);
  const [message, setMessage] = useState('');
  useEffect(() => {
    const refresh = () => setAvailable(!!promptEvent);
    window.addEventListener('ayati-install', refresh);
    return () => window.removeEventListener('ayati-install', refresh);
  }, []);
  const install = async () => {
    if (!promptEvent) {
      setMessage('على آيفون أو آيباد، افتح قائمة المشاركة في سفاري واختر «إضافة إلى الشاشة الرئيسية». على المتصفحات الأخرى، ابحث عن «تثبيت التطبيق» أو «إضافة إلى الشاشة الرئيسية» في القائمة.');
      return;
    }
    const event = promptEvent;
    promptEvent = undefined;
    changed();
    try {
      await event.prompt();
      setMessage((await event.userChoice).outcome === 'accepted' ? 'تمّ تثبيت آياتي.' : 'يمكنك تثبيت آياتي في أي وقت من قائمة المتصفّح.');
    } catch {
      setMessage('يمكنك تثبيت آياتي من قائمة المتصفّح إذا كانت الميزة متاحة.');
    }
  };
  return <><button className="button secondary" onClick={() => void install()}>{available ? 'تثبيت آياتي' : 'طريقة تثبيت آياتي'}</button>{message && <p role="status">{message}</p>}</>;
}

export function PwaStatus() {
  const [worker, setWorker] = useState<ServiceWorker | null>(null);
  const [applying, setApplying] = useState(false);
  const [ready, setReady] = useState(false);
  useEffect(() => {
    if (!import.meta.env.PROD || !('serviceWorker' in navigator)) return;
    let active = true;
    const listeners: (() => void)[] = [];
    void navigator.serviceWorker.register(`${import.meta.env.BASE_URL}sw.js`).then(registration => {
      if (!active) return;
      const check = () => { if (registration.waiting && navigator.serviceWorker.controller) setWorker(registration.waiting); };
      const updateFound = () => {
        const installing = registration.installing;
        installing?.addEventListener('statechange', check);
        listeners.push(() => installing?.removeEventListener('statechange', check));
      };
      registration.addEventListener('updatefound', updateFound);
      listeners.push(() => registration.removeEventListener('updatefound', updateFound));
      updateFound();
      check();
      void navigator.serviceWorker.ready.then(() => { if (active) setReady(true); });
    }).catch(() => { if (active) setReady(false); });
    return () => { active = false; listeners.forEach(dispose => dispose()); };
  }, []);
  useEffect(() => {
    if (!applying) return;
    const reload = () => window.location.reload();
    navigator.serviceWorker.addEventListener('controllerchange', reload, { once: true });
    worker?.postMessage('ACTIVATE');
    return () => navigator.serviceWorker.removeEventListener('controllerchange', reload);
  }, [applying, worker]);
  return <>
    {ready && <span className="offline-ready">المصحف متاح دون اتصال</span>}
    {worker && <div className="update-banner notice" role="status">تحديث آياتي جاهز <button className="button secondary" disabled={applying} onClick={() => setApplying(true)}>تحديث التطبيق</button></div>}
  </>;
}
