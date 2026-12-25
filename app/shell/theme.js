// theme.js - night by default, day when asked, remembered on this device.
import { signal } from '../vendor/ui.js';
export const theme = signal(document.documentElement.dataset.theme === 'light' ? 'light' : 'dark');
export function setTheme(t) { theme.value = t; if (t === 'light') document.documentElement.dataset.theme = 'light'; else delete document.documentElement.dataset.theme; try { localStorage.setItem('hh-theme', t); } catch { /* this page only */ } const c = getComputedStyle(document.documentElement).getPropertyValue('--ground').trim(); document.querySelector('meta[name="theme-color"]')?.setAttribute('content', c); }
// Paper is always light, whichever way the page is showing.
addEventListener('beforeprint', () => { document.documentElement.dataset.theme = 'light'; });
addEventListener('afterprint', () => { if (theme.value !== 'light') delete document.documentElement.dataset.theme; });
