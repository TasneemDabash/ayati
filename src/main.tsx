import { AudioLines, BookOpen, Bookmark, ChartNoAxesColumnIncreasing, ChevronDown, Gamepad2, House, Menu, Moon, RotateCcw, Settings as Gear, Star, Sun, UserRound } from 'lucide-react';
import { Component, lazy, Suspense, useLayoutEffect, type ReactNode } from 'react';
import { createRoot } from 'react-dom/client';
import { HashRouter, Link, NavLink, Route, Routes, useLocation } from 'react-router-dom';
import { AppProvider, asset, useApp } from './context';
import Home from './pages/Home';
import { PwaStatus } from './pwa';
import { dayKey } from './progress';
import { num } from './quran';
import { Empty } from './ui';
import './styles.css';

const Library = lazy(() => import('./pages/Library'));
const Reader = lazy(() => import('./pages/Reader'));
const Memorize = lazy(() => import('./pages/Memorize'));
const RecordMemorization = lazy(() => import('./pages/RecordMemorization'));
const Tajweed = lazy(() => import('./pages/Tajweed'));
const Games = lazy(() => import('./pages/Games'));
const Progress = lazy(() => import('./pages/Learning').then(module => ({ default: module.Progress })));
const Review = lazy(() => import('./pages/Learning').then(module => ({ default: module.Review })));
const Achievements = lazy(() => import('./pages/Learning').then(module => ({ default: module.Achievements })));
const Settings = lazy(() => import('./pages/Settings'));
const Privacy = lazy(() => import('./pages/Settings').then(module => ({ default: module.Privacy })));
const Sources = lazy(() => import('./pages/Settings').then(module => ({ default: module.Sources })));

const navigation = [
  { to: '/', title: 'الرئيسية', icon: House },
  { to: '/library', title: 'السور', icon: BookOpen, match: '/read' },
  { to: '/memorize', title: 'الحفظ', icon: Bookmark },
  { to: '/tajweed', title: 'التجويد', icon: AudioLines },
  { to: '/games', title: 'الألعاب', icon: Gamepad2 },
  { to: '/review', title: 'المراجعة', icon: RotateCcw },
  { to: '/progress', title: 'تقدّمي', icon: ChartNoAxesColumnIncreasing },
  { to: '/achievements', title: 'إنجازاتي', icon: Star },
  { to: '/settings', title: 'الإعدادات', icon: Gear },
] as const;

function Brand() {
  return <Link className="brand" to="/">
    <img src={asset('logo.svg')} alt="" width="47" height="47" />
    <span><strong>آياتي</strong><small lang="en">AYATI</small></span>
  </Link>;
}
function Navigation({ mobile = false, full = false }: { mobile?: boolean; full?: boolean }) {
  const location = useLocation();
  const items = mobile && !full ? navigation.slice(0, 6) : navigation;
  return <nav className={mobile && !full ? 'bottom-nav' : 'main-nav'} aria-label={mobile ? 'التنقّل على الجوال' : 'التنقّل الرئيسي'}>
    {items.map(item => <NavLink key={item.to} to={item.to} end={item.to === '/'} className={({ isActive }) =>
      isActive || ('match' in item && location.pathname.startsWith(item.match)) ? 'active' : ''}>
      <item.icon size={21} strokeWidth={1.75} aria-hidden="true" /><span>{item.title}</span>
    </NavLink>)}
  </nav>;
}

class PageError extends Component<{ children: ReactNode }, { failed: boolean }> {
  state = { failed: false };
  static getDerivedStateFromError() { return { failed: true }; }
  render() {
    return this.state.failed ? <section className="panel article"><h1>تعذّر عرض الصفحة</h1><p>أعد تحميل آياتي وحاول مرة أخرى.</p>
      <button className="button primary" onClick={() => window.location.reload()}>إعادة التحميل</button></section> : this.props.children;
  }
}

function Layout() {
  const { profile, update } = useApp();
  const location = useLocation();
  const stars = Math.floor(Object.values(profile.rewards).reduce((sum, points) => sum + points, 0) / 50);
  const selected = navigation.find(item => item.to !== '/' && (location.pathname.startsWith(item.to) || ('match' in item && location.pathname.startsWith(item.match)))) ?? navigation[0];
  const toggleTheme = () => update(item => { item.settings.theme = document.documentElement.dataset.theme === 'dark' ? 'light' : 'dark'; });
  useLayoutEffect(() => { window.scrollTo({ top: 0, behavior: 'instant' }); }, [location.pathname]);
  return <div className="app">
    <a className="skip" href="#main" onClick={event => { event.preventDefault(); document.getElementById('main')?.focus(); }}>تجاوز إلى المحتوى</a>
    <aside className="sidebar">
      <Brand />
      <Navigation />
      <div className="sidebar-bottom">
        <div className="sidebar-juz"><BookOpen size={21} aria-hidden="true" /><span><strong>جزء عمّ</strong><small>سور الجزء الثلاثين</small></span><Link to="/library?juz=30" aria-label="افتح جزء عمّ">‹</Link></div>
        <Link className="sidebar-profile" to="/settings"><span className="avatar"><UserRound size={19} aria-hidden="true" /></span>
          <span><strong>{profile.name || 'ملفي المحلي'}</strong><small>{profile.name ? 'إدارة الملف' : 'أضف اسمًا إن رغبت'}</small></span><ChevronDown size={15} aria-hidden="true" /></Link>
      </div>
    </aside>
    <div className="workspace">
      <header className="topbar">
        <div className="desktop-heading"><span>{selected.title}</span><time dateTime={dayKey()}>{new Intl.DateTimeFormat('ar', { weekday: 'long', day: 'numeric', month: 'long' }).format(new Date())}</time></div>
        <div className="mobile-heading"><Brand /></div>
        <div className="top-actions">
          <Link to="/achievements" className="star-total" aria-label={`${num(stars)} نجوم، إنجازاتي`}><Star size={19} aria-hidden="true" />{num(stars)}</Link>
          <button className="icon-button top-theme" onClick={toggleTheme} aria-label="تبديل المظهر الفاتح والداكن">{profile.settings.theme === 'dark' ? <Sun size={20} /> : <Moon size={20} />}</button>
          <Link className="icon-button top-profile" to="/settings" aria-label="الملف المحلي والإعدادات"><UserRound size={20} /></Link>
          <details className="mobile-menu" key={location.key}><summary className="icon-button" aria-label="القائمة"><Menu size={22} /></summary><Navigation mobile full /></details>
        </div>
      </header>
      <main id="main" className="content" tabIndex={-1}>
        <PageError key={location.pathname}><Suspense fallback={<div className="skeleton" role="status" aria-label="جارٍ التحميل" />}>
          <Routes>
            <Route path="/" element={<Home />} />
            <Route path="/library" element={<Library />} />
            <Route path="/read/:id" element={<Reader />} />
            <Route path="/memorize/record" element={<RecordMemorization />} />
            <Route path="/memorize/:id?" element={<Memorize />} />
            <Route path="/tajweed" element={<Tajweed />} />
            <Route path="/games/:id?" element={<Games />} />
            <Route path="/review" element={<Review />} />
            <Route path="/progress" element={<Progress />} />
            <Route path="/achievements" element={<Achievements key={profile.id} />} />
            <Route path="/settings" element={<Settings key={profile.id} />} />
            <Route path="/privacy" element={<Privacy />} />
            <Route path="/sources" element={<Sources />} />
            <Route path="*" element={<Empty title="هذه الصفحة غير متاحة" desc="يمكنك المتابعة من الصفحة الرئيسية." to="/" action="الرئيسية" />} />
          </Routes>
        </Suspense></PageError>
      </main>
      <footer className="footer">
        <span>آياتي · النص القرآني من <a href="https://tanzil.net/" target="_blank" rel="noreferrer">مشروع تنزيل</a></span>
        <div><PwaStatus /><Link to="/privacy">الخصوصية</Link><Link to="/sources">المصادر والتراخيص</Link></div>
      </footer>
    </div>
    <Navigation mobile />
  </div>;
}

createRoot(document.getElementById('root')!).render(
  <PageError><HashRouter><AppProvider><Layout /></AppProvider></HashRouter></PageError>,
);
