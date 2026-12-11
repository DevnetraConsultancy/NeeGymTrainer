import React from 'react';
import { AppProvider, useApp } from './store.jsx';
import { BottomNav, Logo } from './ui.jsx';
import { Login, Onboarding, DaysPrompt } from './pages/Auth.jsx';
import Home from './pages/Home.jsx';
import Plan from './pages/Plan.jsx';
import { Library, ExerciseDetail } from './pages/Exercises.jsx';
import Workout from './pages/Workout.jsx';
import { Logs, Settings } from './pages/Logs.jsx';

function Splash() { return <div className="splash"><Logo s={64} /><div className="spin" /></div>; }

function Shell() {
  const { user, profile, route } = useApp();
  if (user === undefined || (user && profile === null)) return <Splash />;
  if (!user) return <Login />;
  if (profile === false) return <Onboarding />;
  if (!profile.days_per_week) return <DaysPrompt />;
  const [r, a] = route;
  if (r === 'workout') return <Workout pid={a || profile.next_plan || 'A'} />;
  const page = r === 'plan' ? <Plan /> : r === 'library' ? <Library /> : r === 'ex' ? <ExerciseDetail id={a} key={a} /> : r === 'logs' ? <Logs /> : r === 'settings' ? <Settings /> : <Home />;
  return <><main className="main" key={r + (a || '')}>{page}</main><BottomNav /></>;
}

export default function App() { return <AppProvider><Shell /></AppProvider>; }
