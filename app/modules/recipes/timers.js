// timers.js - kitchen timers. They belong to the page, not to a screen:
// they run on while you look something else up, and survive a reload.
import { signal } from '../../vendor/ui.js';
import { say as toast } from '../../ui/kit.js';

const KEY = 'hh-timers'; const kept = () => { try { return (JSON.parse(localStorage.getItem(KEY)) ?? []).filter((t) => t.ends > Date.now() - 3600e3); } catch { return []; } };
/** { id, name, recipe, step, minutes, ends, rang } */
export const timers = signal(kept());
/** Moves once a second while anything is running. */
export const tick = signal(0);
const put = (list) => { timers.value = list; try { localStorage.setItem(KEY, JSON.stringify(list)); } catch { /* lasts as long as the page */ } if (list.length) run(); };

// A phone will only make a sound it was given leave to make by a press,
// so the voice is opened when a timer is started.
let voice = null; const wake = () => { try { voice ??= new AudioContext(); voice.resume?.(); } catch { /* silent, but still shown */ } };
function chime() { if (!voice) return; const t = voice.currentTime; [660, 880, 990].forEach((f, i) => { const o = voice.createOscillator(); const g = voice.createGain(); o.frequency.value = f; o.type = 'triangle'; g.gain.setValueAtTime(0.0001, t + i * 0.22); g.gain.exponentialRampToValueAtTime(0.4, t + i * 0.22 + 0.03); g.gain.exponentialRampToValueAtTime(0.0001, t + i * 0.22 + 0.5); o.connect(g).connect(voice.destination); o.start(t + i * 0.22); o.stop(t + i * 0.22 + 0.55); }); }

let beat = 0;
function run() {
  if (beat) return; beat = setInterval(() => {
    const now = Date.now(); tick.value += 1; const list = timers.value; if (!list.length) { clearInterval(beat); beat = 0; return; }
    for (const t of list) { const late = now - t.ends; if (late >= 0 && !t.rang) { put(list.map((x) => (x.id === t.id ? { ...x, rang: true } : x))); toast(`${t.name}: time is up`, { ms: 15000 }); navigator.vibrate?.([200, 100, 200, 100, 400]); chime(); } else if (t.rang && late < 45000 && Math.floor(late / 1000) % 8 === 0) chime(); }
  }, 1000);
}
export const running = (recipe, step) => timers.value.find((t) => t.recipe === recipe && t.step === step) ?? null;
export function start({ name, recipe, step, minutes }) { wake(); put([...timers.value.filter((t) => !(t.recipe === recipe && t.step === step)), { id: `${recipe}-${step}-${Date.now()}`, name, recipe, step, minutes, ends: Date.now() + minutes * 60000, rang: false }]); tick.value += 1; }
export const stop = (id) => put(timers.value.filter((t) => t.id !== id));
export const more = (id, minutes = 1) => { wake(); put(timers.value.map((t) => (t.id === id ? { ...t, ends: Math.max(t.ends, Date.now()) + minutes * 60000, rang: false } : t))); };
export const left = (t) => { void tick.value; return t.ends - Date.now(); };
if (timers.value.length) run();
