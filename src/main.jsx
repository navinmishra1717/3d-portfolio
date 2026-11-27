import React from 'react';
import { createRoot } from 'react-dom/client';
import App from './App.jsx';
import { useStore, runtime } from './state/store.js';
import { audio } from './audio/AudioManager.js';
import './styles.css';

// Dev-only handle for debugging and automated browser tests.
if (import.meta.env.DEV) window.__castle = { useStore, runtime, audio };

createRoot(document.getElementById('root')).render(
  <React.StrictMode>
    <App />
  </React.StrictMode>
);
