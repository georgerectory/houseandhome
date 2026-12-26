// updates.js - word of a newer version, and the app kept on this device
// so that it opens with no connection. Only the published site does
// either: tools/publish.mjs gives each version its own mark.
import { signal } from '../vendor/ui.js';
import { BUILD } from '../version.js';

/** A newer version is here, and is waiting to be opened. */
export const newer = signal(false);
/** This device can open the app with no connection. */
export const kept = signal(false);

async function look() {
  if (document.hidden) return; let is = null; try { const r = await fetch('files.json', { cache: 'no-store' }); is = r.ok ? await r.json() : null; } catch { return; } if (!is) return;
  const sw = 'serviceWorker' in navigator ? await navigator.serviceWorker.ready.catch(() => null) : null; if (sw) sw.active.postMessage(is); else newer.value = is.build !== BUILD;
}
/** Start looking: now, on coming back to it, and every hour. */
export function keepUp() {
  if (BUILD === 'here') return;
  if ('serviceWorker' in navigator) { navigator.serviceWorker.addEventListener('message', (e) => { if (!e.data?.ready) return; kept.value = true; newer.value = e.data.ready !== BUILD; }); navigator.serviceWorker.register('sw.js').catch(() => { /* it still works, with a connection */ }); }
  setTimeout(look, 3000); setInterval(look, 3600_000); document.addEventListener('visibilitychange', look); addEventListener('online', look);
}
