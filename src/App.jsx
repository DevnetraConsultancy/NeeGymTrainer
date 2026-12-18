import React from 'react';
import { AppProvider, useApp } from './store.jsx';
import { TopBar, Logo, COPYRIGHT } from './ui.jsx';
import { Login, Onboarding, DaysPrompt } from './pages/Auth.jsx';
import Home from './pages/Home.jsx';
import { HealthPage } from './health.jsx';

// Pages other than Home load in their own small files, so the first screen on a phone opens faster.
// After the app starts they are all fetched in the background, so they still open instantly (and in a gym with bad signal).
const pageFiles = {
  plan: () => import('./pages/Plan.jsx'),
  ex: () => import('./pages/Exercises.jsx'),
  workout: () => import('./pages/Workout.jsx'),
  logs: () => import('./pages/Logs.jsx'),
  custom: () => import('./pages/Custom.jsx'),
  guide: () => import('./pages/Guide.jsx'),
  anatomy: () => import('./pages/Anatomy.jsx'),
  logday: () => import('./pages/LogDay.jsx'),
};
const lazyPage = (file, name) => React.lazy(() => pageFiles[file]().then((m) => ({ default: m[name] })));
const Plan = lazyPage('plan', 'default');
const Library = lazyPage('ex', 'Library');
const ExerciseDetail = lazyPage('ex', 'ExerciseDetail');
const Workout = lazyPage('workout', 'default');
const Logs = lazyPage('logs', 'Logs');
const Settings = lazyPage('logs', 'Settings');
const Profile = lazyPage('logs', 'Profile');
const Custom = lazyPage('custom', 'default');
const PlanDay = lazyPage('plan', 'PlanDay');
const Week = lazyPage('plan', 'Week');
const Guide = lazyPage('guide', 'default');
const Anatomy = lazyPage('anatomy', 'default');
const LogDay = lazyPage('logday', 'default');
let prefetched = false;
function prefetchPages() {
  if (prefetched) return; prefetched = true;
  // The 3D viewer too, so it is saved for offline use (public/sw.js)
  const run = () => [...Object.values(pageFiles), () => import('./three/viewer.js')].forEach((f) => f().catch(() => { prefetched = false; }));
  (window.requestIdleCallback || ((cb) => setTimeout(cb, 1500)))(run);
}

function Splash() { return <div className="splash"><Logo s={132} /><b className="splash-name">NeeAtGym</b><div className="spin" /><small className="copyright">{COPYRIGHT}</small></div>; }

// Shown when the first data load fails (no network, server error). Never show the setup screen in that case.
function LoadError() {
  const { t, reload } = useApp();
  return <div className="splash"><Logo s={64} /><p className="muted center" style={{ maxWidth: 280 }}>{t('loadFail')}</p><button className="btn btn-primary" onClick={reload}>{t('retry')}</button></div>;
}

function Shell() {
  const { user, profile, route, loadError, todayPlan } = useApp();
  if (user && loadError && !profile) return <LoadError />;
  if (user === undefined || (user && profile === null)) return <Splash />;
  if (!user) return <Login />;
  if (profile === false) return <Onboarding />;
  if (!profile.days_per_week) return <DaysPrompt />;
  prefetchPages();
  const [r, a] = route;
  if (r === 'workout') { const pid = a || todayPlan; return <React.Suspense fallback={<Splash />}><Workout key={pid} pid={pid} /></React.Suspense>; }
  const pages = { plan: [Plan, 'nav_myplan'], week: [Week, 'nav_week'], library: [Library, 'nav_lib'], logs: [Logs, 'nav_progress'], settings: [Settings, 'nav_set'], profile: [Profile, 'nav_profile'], custom: [Custom, 'customTile'], guide: [Guide, 'nav_guide'], anatomy: [Anatomy, 'nav_anatomy'], health: [HealthPage, 'hqTitle'] };
  const [P, title] = pages[r] || [];
  const page = r === 'ex' ? <ExerciseDetail id={a} key={a} /> : r === 'list' ? <PlanDay pid={a || todayPlan} /> : r === 'logday' ? <LogDay date={a} /> : P ? <P /> : <Home />;
  return <><TopBar title={r === 'ex' ? null : r === 'list' ? 'todayList' : r === 'logday' ? 'nav_myplan' : title} /><main className="main" key={r + (a || '')}><React.Suspense fallback={<div className="page"><div className="spin" style={{ margin: '40px auto' }} /></div>}>{page}</React.Suspense></main></>;
}

export default function App() { return <AppProvider><Shell /></AppProvider>; }
