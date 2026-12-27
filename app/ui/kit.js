// kit.js - the pieces. A module composes these and writes no CSS of its
// own unless it draws something nobody else draws.
import { html, useEffect, useLayoutEffect, useRef, useState, signal } from '../vendor/ui.js';
import { Icon } from './icons.js';

export { Icon };
export const cx = (...a) => a.filter(Boolean).join(' ');

/** A page of the set: a title, one plain sentence, what can be done. */
export function Page({ title, lede, back, acts, children }) {
  useEffect(() => { document.title = `${title} - House & Home`; }, [title]);
  return html`${back && html`<a class="page__back" href=${back.href}><${Icon} name="left" />${back.label}</a>`}<div class="page__head"><h1 tabindex="-1">${title}</h1>${acts && html`<div class="page__acts">${acts}</div>`}${lede && html`<p class="page__lede">${lede}</p>`}</div>${children}`;
}
export const Section = ({ title, side, note, id, class: c, children }) => html`<section class=${cx('sec', c)} id=${id} aria-label=${title}><div class="sec__head"><h2>${title}</h2>${side && html`<div class="sec__side">${side}</div>`}</div>${note && html`<p class="sec__note">${note}</p>`}${children}</section>`;

export const Schedule = ({ label, children }) => html`<div class="sched" role="list" aria-label=${label}>${children}</div>`;
/** One line of a schedule. `href` or `onOpen` makes the whole row open. */
export function Row({ icon, tint, lead, title, sub, end, href, onOpen, off, done }) {
  const name = href ? html`<a class="row__open row__title" href=${href}>${title}</a>` : onOpen ? html`<button type="button" class="row__open row__title" onClick=${onOpen}>${title}</button>` : html`<span class="row__title">${title}</span>`;
  const first = lead ?? (icon ? html`<${Icon} name=${icon} class=${tint ? `t-${tint}` : ''} />` : null);
  return html`<div class=${cx('row', !first && 'row--plain')} role="listitem" data-off=${off ? 'true' : null} data-done=${done ? 'true' : null}>${first && html`<span class="row__lead">${first}</span>`}<span class="row__body">${name}${sub && html`<span class="row__sub">${sub}</span>`}</span>${end && html`<span class="row__end">${end}</span>`}</div>`;
}

/** `across` holds that many side by side, however narrow the screen. */
export const Figures = ({ across, children }) => html`<div class=${cx('figs', across && 'figs--row')} style=${across ? { '--n': across } : null}>${children}</div>`;
export const Figure = ({ label, value, unit, note, icon, tint }) => html`<div class="fig"><div class="fig__label">${icon && html`<${Icon} name=${icon} class=${tint ? `t-${tint}` : ''} />`}${label}</div><div class="fig__value">${value}${unit && html`<small>${unit}</small>`}</div>${note && html`<div class="fig__note">${note}</div>`}</div>`;
/** How much of something, drawn as a dimension line. */
export const Meter = ({ value, mark, tint, label }) => html`<div class=${cx('dim', tint && `t-${tint}`)} role="img" aria-label=${label} style=${{ '--v': clamp(value), '--m': clamp(mark ?? 0) }}><span class="dim__fill"></span>${mark !== undefined && html`<span class="dim__mark"></span>`}</div>`;
const clamp = (v) => Math.min(1, Math.max(0, Number.isFinite(v) ? v : 0));

const WORD = { live: 'Live', simulated: 'Simulated', example: 'Example', planned: 'Not fitted', attention: 'Needs you' };
export const State = ({ is, children }) => html`<span class=${`state state--${is}`}>${children ?? WORD[is] ?? is}</span>`;
export const Chip = ({ on, children }) => html`<span class=${cx('chip', on && 'chip--on')}>${children}</span>`;
export const Who = ({ person, away }) => html`<span class=${cx('who', away && 'who--away')} title=${person.name}><span aria-hidden="true">${person.initials}</span><span class="sr">${person.name}${away ? ', out' : ''}</span></span>`;

export const Button = ({ kind, small, icon, label, onClick, href, disabled, pressed, children, ...rest }) => {
  const c = cx('btn', kind && `btn--${kind}`, small && 'btn--small', !children && 'btn--icon');
  const inside = html`${icon && html`<${Icon} name=${icon} />`}${children}`;
  return href ? html`<a class=${c} href=${href} aria-label=${label} ...${rest}>${inside}</a>` : html`<button type="button" class=${c} aria-label=${label} aria-pressed=${pressed} disabled=${disabled} onClick=${onClick} ...${rest}>${inside}</button>`;
};
export const Switch = ({ on, label, onChange, disabled }) => html`<button type="button" class="switch" role="switch" aria-checked=${on ? 'true' : 'false'} aria-label=${label} disabled=${disabled} onClick=${() => onChange(!on)}></button>`;
export const Tick = ({ on, label, onChange }) => html`<button type="button" class="tick" role="checkbox" aria-checked=${on ? 'true' : 'false'} aria-label=${label} onClick=${() => onChange(!on)}><${Icon} name="check" /></button>`;
/** `value` may be null: the thumb waits in the middle, unfilled, and says so. */
export function Range({ value, min = 0, max = 100, step = 1, label, unit = '', tint, onChange, onSettle }) {
  const [v, set] = useState(value); const held = useRef(false); const blank = v === null || v === undefined;
  useEffect(() => { if (!held.current) set(value); }, [value]);
  return html`<input type="range" class=${cx('range', tint && `t-${tint}`)} min=${min} max=${max} step=${step} value=${blank ? (min + max) / 2 : v} aria-label=${label} aria-valuetext=${blank ? 'Not known' : `${v}${unit}`} style=${{ '--v': blank ? 0 : (v - min) / (max - min) }}
    onInput=${(e) => { held.current = true; set(+e.target.value); onChange?.(+e.target.value); }} onChange=${(e) => { held.current = false; onSettle?.(+e.target.value); }} />`;
}
/** A line of choices that may be longer than the screen. Whichever is
 *  chosen is brought into view, and an end with more past it fades. */
export function Along({ class: c, label, now, children }) {
  const el = useRef(null);
  useLayoutEffect(() => { const b = el.current; const on = b?.querySelector('[aria-pressed="true"], [aria-current]'); if (on && b.scrollWidth > b.clientWidth + 1) b.scrollLeft = on.offsetLeft - b.offsetLeft - (b.clientWidth - on.offsetWidth) / 2; }, [now]);
  useEffect(() => { const b = el.current; const look = () => { const far = b.scrollWidth - b.clientWidth; b.dataset.more = far < 2 ? '' : `${b.scrollLeft > 2 ? 'before ' : ''}${b.scrollLeft < far - 2 ? 'after' : ''}`; }; const watch = new ResizeObserver(look); watch.observe(b); b.addEventListener('scroll', look, { passive: true }); return () => { watch.disconnect(); b.removeEventListener('scroll', look); }; }, []);
  return html`<div class=${cx('along', c)} ref=${el} role="group" aria-label=${label}>${children}</div>`;
}
export const Segmented = ({ options, value, onChange, label }) => html`<${Along} class="seg" label=${label} now=${value}>${options.map((o) => html`<button type="button" class="seg__opt" key=${o.id} aria-pressed=${o.id === value ? 'true' : 'false'} onClick=${() => onChange(o.id)}>${o.icon && html`<${Icon} name=${o.icon} />`}${o.label}</button>`)}<//>`;

/**
 * A button for what must not happen by accident. A finger holds it for
 * most of a second; a tap says to keep holding. A keyboard or a screen
 * reader, which cannot hold, presses once to arm it and again to confirm.
 */
export function HoldButton({ children, onDone, kind, ms = 800, icon }) {
  const [h, setH] = useState(0); const [armed, arm] = useState(null); const timer = useRef(0); const did = useRef(false); const off = useRef(0);
  const stop = () => { cancelAnimationFrame(timer.current); setH(0); };
  useEffect(() => () => { cancelAnimationFrame(timer.current); clearTimeout(off.current); }, []);
  const down = (e) => {
    if (e.button) return; did.current = false; const t0 = performance.now(); const el = e.currentTarget; el.setPointerCapture?.(e.pointerId);
    const go = () => { const p = (performance.now() - t0) / ms; setH(Math.min(1, p)); if (p >= 1) { did.current = true; stop(); arm(null); onDone(); } else timer.current = requestAnimationFrame(go); };
    timer.current = requestAnimationFrame(go);
  };
  const click = (e) => {
    if (e.detail !== 0 && did.current) return;
    if (e.detail === 0 && armed === 'key') { arm(null); onDone(); return; }
    arm(e.detail === 0 ? 'key' : 'hand'); clearTimeout(off.current); off.current = setTimeout(() => arm(null), 5000);
  };
  return html`<button type="button" class=${cx('btn', kind && `btn--${kind}`)} onPointerDown=${down} onPointerUp=${stop} onPointerCancel=${stop} onPointerLeave=${stop} onClick=${click} onContextMenu=${(e) => e.preventDefault()}><span class="btn__hold" style=${{ '--h': h }}></span>${icon && html`<${Icon} name=${icon} />`}<span aria-live="polite">${armed === 'key' ? 'Press again' : armed ? 'Keep holding' : children}</span></button>`;
}

/** A sheet over the page: the browser's own dialog, so focus, Escape and
 *  the back of the page behave as they should. What was just said is
 *  repeated inside it, where Undo can be reached. */
export function Sheet({ title, onClose, wide, children }) {
  // A sheet that has already gone, because a link in it was followed, is
  // told by the browser that it closed. That is not somebody closing it.
  const ref = useRef(null); const here = useRef(true); const shut = () => { if (here.current) onClose(); };
  useEffect(() => { const d = ref.current; const back = document.activeElement; if (!d.open) d.showModal(); (d.querySelector('[data-first]') ?? d.querySelector('h2'))?.focus({ preventScroll: true }); return () => { here.current = false; if (d.open) d.close(); if (back?.isConnected) back.focus?.({ preventScroll: true }); }; }, []);
  return html`<dialog ref=${ref} class=${cx('sheet', wide && 'sheet--wide')} aria-label=${title} onClose=${shut} onCancel=${shut} onClick=${(e) => { if (e.target === ref.current) shut(); }}>
    <div class="sheet__head"><h2 tabindex="-1">${title}</h2><${Button} kind="quiet" icon="close" label="Close" onClick=${shut} /></div><div class="sheet__body">${children}</div><${Toasts} /></dialog>`;
}

// --- Saying what just happened, and taking it back --------------------
const toasts = signal([]); let n = 0;
export function say(text, { undo, again, ms = 6000 } = {}) {
  const id = ++n; toasts.value = [...toasts.value.slice(-1), { id, text, act: undo ?? again, word: undo ? 'Undo' : 'Try again', icon: undo ? 'undo' : 'rotate' }];
  setTimeout(() => { toasts.value = toasts.value.filter((t) => t.id !== id); }, ms);
}
export const Toasts = () => html`<div class="toasts" role="status" aria-live="polite">${toasts.value.map((t) => html`<div class="toast" key=${t.id}><span class="grow">${t.text}</span>${t.act ? html`<${Button} kind="quiet" icon=${t.icon} onClick=${() => { t.act(); toasts.value = toasts.value.filter((x) => x.id !== t.id); }}>${t.word}<//>` : html`<span></span>`}</div>`)}</div>`;

/** A screen with nothing in it yet: what it is for, and the first thing
 *  to do about it. `ask` is a line to say to Claude, for what only a
 *  conversation can fill in. Never just "Nothing here". */
export function Blank({ icon, title, act, ask, children }) {
  const copy = () => navigator.clipboard?.writeText(ask).then(() => say('Copied. Paste it to Claude'), () => say('Copy it by hand: this browser would not'));
  return html`<div class="blank">${icon && html`<${Icon} name=${icon} class="blank__icon" />`}<h2 class="blank__title">${title}</h2>${children && html`<p>${children}</p>`}${act && html`<div class="blank__act">${act}</div>`}${ask && html`<div class="blank__ask"><span class="t-s t-2">${act ? 'Or say' : 'Say'} to Claude</span><p>${ask}</p><${Button} small icon="copy" onClick=${copy}>Copy<//></div>`}</div>`;
}
export const Empty = ({ children, act }) => html`<div class="empty stack-s"><p>${children}</p>${act}</div>`;
export const Note = ({ kind, icon = 'info', title, children, act }) => html`<div class=${cx('note', kind && `note--${kind}`)}><${Icon} name=${kind === 'alarm' || kind === 'warn' ? 'alert' : icon} class=${kind ? `t-${kind}` : ''} /><div><strong>${title}</strong>${children && html`<div class="t-2">${children}</div>`}</div>${act ?? html`<span></span>`}</div>`;
export const Seek = ({ value, onInput, label, placeholder, autofocus }) => { const r = useRef(null); useEffect(() => { if (autofocus) r.current?.focus(); }, []); return html`<label class="seek"><${Icon} name="search" class="t-2" /><span class="sr">${label}</span><input ref=${r} data-first=${autofocus ? '' : null} type="search" value=${value} placeholder=${placeholder ?? label} onInput=${(e) => onInput(e.target.value)} enterkeyhint="search" autocomplete="off" /></label>`; };

/** Old renderers return HTML they have already escaped. This is the one
 *  place that is allowed to put it on the page. */
export const Html = ({ of, class: c, tag = 'div' }) => html`<${tag} class=${c} dangerouslySetInnerHTML=${{ __html: of }} />`;

/** A module that draws something nobody else draws keeps its own sheet:
 *  `await styles(import.meta.url)` at the top of its view.js, and a
 *  style.css beside it. Waits, so the page never shows unstyled. */
export function styles(from, file = './style.css') { const href = new URL(file, from).href; const have = [...document.styleSheets].some((s) => s.href === href) || document.querySelector(`link[href="${href}"]`); if (have) return Promise.resolve(); return new Promise((done) => { const l = document.createElement('link'); l.rel = 'stylesheet'; l.href = href; l.onload = done; l.onerror = done; document.head.append(l); }); }
