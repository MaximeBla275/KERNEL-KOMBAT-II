import {createRoot} from 'react-dom/client';
import App from './App.tsx';
import './index.css';
import { initPwaInstallPrompt, registerServiceWorker } from './client/pwa.ts';

// PWA : manifest + service worker (shell statique uniquement ; /api et /ws toujours réseau)
initPwaInstallPrompt();
registerServiceWorker();

createRoot(document.getElementById('root')!).render(<App />);
