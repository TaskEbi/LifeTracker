import { createRoot } from 'react-dom/client';
import './styles/tokens.css';
import './styles/instrument.css';
import './styles/features';
import { registerSW } from 'virtual:pwa-register';
import { App } from './app/App';
import { Fault } from './app/Fault';
import { applyTheme } from './app/theme';
import { reloadWhenSafe } from './app/update';

document.body.classList.add('lt');
applyTheme();

createRoot(document.getElementById('root')!).render(
  <Fault>
    <App />
  </Fault>,
);

// Offline app shell + share target. Not in dev, where it would cache stale code.
if (import.meta.env.PROD && 'serviceWorker' in navigator) registerSW({ immediate: true, onNeedReload: reloadWhenSafe });
