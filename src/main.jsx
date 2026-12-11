import React from 'react';
import ReactDOM from 'react-dom/client';
import { App } from './App.jsx';
import {
  loadAppearanceFromStorage,
  applyAppearanceToDocument,
} from './services/appearanceService';
import './index.css';

applyAppearanceToDocument(loadAppearanceFromStorage());

ReactDOM.createRoot(document.getElementById('root')).render(
  <React.StrictMode>
    <App />
  </React.StrictMode>
);

if (
  typeof window !== 'undefined' &&
  'serviceWorker' in navigator &&
  window.isSecureContext
) {
  window.addEventListener('load', () => {
    navigator.serviceWorker.register('./sw.js', { scope: './' }).catch(() => {});
  });
}
