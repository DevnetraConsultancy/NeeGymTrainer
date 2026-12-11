import React from 'react';
import { AppProvider, useApp } from './store.jsx';
import { TopBar, Logo, COPYRIGHT } from './ui.jsx';
import { Login, Onboarding, DaysPrompt } from './pages/Auth.jsx';
import Home from './pages/Home.jsx';
import Plan from './pages/Plan.jsx';
import { Library, ExerciseDetail } from './pages/Exercises.jsx';
import Workout from './pages/Workout.jsx';
import { Logs, Settings, Profile } from './pages/Logs.jsx';
import Custom from './pages/Custom.jsx';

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
  const [r, a] = route;
  if (r === 'workout') { const pid = a || todayPlan; return <Workout key={pid} pid={pid} />; }
  const pages = { plan: [Plan, 'nav_myplan'], library: [Library, 'nav_lib'], logs: [Logs, 'nav_progress'], settings: [Settings, 'nav_set'], profile: [Profile, 'nav_profile'], custom: [Custom, 'customTile'] };
  const [P, title] = pages[r] || [];
  const page = r === 'ex' ? <ExerciseDetail id={a} key={a} /> : P ? <P /> : <Home />;
  return <><TopBar title={r === 'ex' ? null : title} /><main className="main" key={r + (a || '')}>{page}</main></>;
}

export default function App() { return <AppProvider><Shell /></AppProvider>; }
