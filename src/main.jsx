import React from 'react';
import { createRoot } from 'react-dom/client';
import App from './App.jsx';
// Fonts ship with the app (audit L9): they work offline and no third party sees the visitor
import '@fontsource-variable/geologica';
import '@fontsource-variable/anek-bangla';
import './styles.css';
createRoot(document.getElementById('root')).render(<App />);
// Offline support (public/sw.js, audit H4): only in the built app, not in the dev server
if (import.meta.env.PROD && 'serviceWorker' in navigator) window.addEventListener('load', () => navigator.serviceWorker.register('/sw.js').catch(() => {}));
