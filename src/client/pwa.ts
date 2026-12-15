// PWA : enregistrement du service worker + capture du prompt d'installation.
// Le SW ne met en cache QUE le shell statique (voir public/sw.js) : jamais /api, /ws,
// ni aucune réponse contenant des jetons — le duel et le chat exigent Internet.

export interface InstallState {
  canInstall: boolean; // beforeinstallprompt reçu
  installed: boolean; // déjà installée (display-mode standalone)
}

let deferredPrompt: Event | null = null;
const listeners = new Set<(s: InstallState) => void>();

export function installState(): InstallState {
  return {
    canInstall: deferredPrompt !== null,
    installed: window.matchMedia?.('(display-mode: standalone)').matches ?? false,
  };
}

export function onInstallStateChange(fn: (s: InstallState) => void): () => void {
  listeners.add(fn);
  fn(installState());
  return () => listeners.delete(fn);
}

function emit(): void {
  const s = installState();
  for (const fn of listeners) fn(s);
}

export function registerServiceWorker(): void {
  if (!('serviceWorker' in navigator)) return;
  window.addEventListener('load', () => {
    navigator.serviceWorker.register('/sw.js').catch(() => {
      // SW indisponible (ex. HTTP non-local) : le jeu reste utilisable en ligne
    });
  });
}

export function initPwaInstallPrompt(): void {
  window.addEventListener('beforeinstallprompt', (e) => {
    e.preventDefault();
    deferredPrompt = e;
    emit();
  });
  window.addEventListener('appinstalled', () => {
    deferredPrompt = null;
    emit();
  });
}

/** Déclenche l'installation si le navigateur le permet ; sinon false (l'UI explique). */
export async function promptInstall(): Promise<boolean> {
  if (!deferredPrompt) return false;
  const evt = deferredPrompt as Event & { prompt?: () => void; userChoice?: Promise<{ outcome: string }> };
  evt.prompt?.();
  const choice = await evt.userChoice;
  if (choice?.outcome === 'accepted') {
    deferredPrompt = null;
    emit();
    return true;
  }
  return false;
}
