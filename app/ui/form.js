// form.js - a few questions about one thing. Nothing is changed until it
// is kept, and what is wrong is said beside the answer it is about.
import { html, useEffect, useRef, useState } from '../vendor/ui.js';
import { Button, Segmented, Switch } from './kit.js';
import { changed, start, wrong } from '../kernel/fields.js';

const MONTHS = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
const KEYS = { tel: 'tel', email: 'email', url: 'url', number: 'decimal' };

function Answer({ f, v, id, bad, set }) {
  const tell = { id, 'aria-invalid': bad ? 'true' : null, 'aria-describedby': bad || f.hint ? `${id}-say` : null };
  if (f.type === 'long') return html`<textarea ...${tell} rows=${f.rows ?? 3} value=${v} onInput=${(e) => set(e.target.value)}></textarea>`;
  if (f.type === 'pick') return html`<select ...${tell} value=${String(v ?? '')} onChange=${(e) => set(f.options.find((o) => String(o.id ?? '') === e.target.value)?.id ?? null)}>${f.options.map((o) => html`<option key=${String(o.id)} value=${String(o.id ?? '')} selected=${String(o.id ?? '') === String(v ?? '')}>${o.label}</option>`)}</select>`;
  if (f.type === 'date') return html`<input ...${tell} type="date" value=${v} onInput=${(e) => set(e.target.value)} />`;
  return html`<input ...${tell} type=${f.type === 'tel' ? 'tel' : 'text'} inputmode=${KEYS[f.type] ?? null} autocapitalize=${['email', 'url'].includes(f.type) ? 'off' : 'sentences'} autocomplete="off" data-1p-ignore placeholder=${f.like ?? null} value=${v} onInput=${(e) => set(e.target.value)} />`;
}

function One({ f, v, set, bad, all }) {
  const id = `f-${f.key}`; const label = typeof f.label === 'function' ? f.label(all) : f.label; const say = bad ?? f.hint;
  const note = say && html`<small id=${`${id}-say`} class=${bad ? 'form__bad' : 't-2'}>${say}</small>`;
  if (f.type === 'yes') return html`<div class="apart form__yes"><span>${label}${note}</span><${Switch} on=${v} label=${label} onChange=${set} /></div>`;
  if (f.type === 'choose') return html`<div class="field"><span>${label}</span><div><${Segmented} label=${label} value=${v} options=${f.options} onChange=${set} /></div>${note}</div>`;
  if (f.type === 'many') return html`<div class="field" role="group" aria-label=${label}><span>${label}</span><div class="flow">${f.options.map((o) => html`<${Button} small key=${String(o.id)} pressed=${v.includes(o.id) ? 'true' : 'false'} onClick=${() => set(v.includes(o.id) ? v.filter((x) => x !== o.id) : [...v, o.id])}>${o.label}<//>`)}</div>${note}</div>`;
  if (f.type === 'day') return html`<fieldset class="field form__day" aria-describedby=${say ? `${id}-say` : null}><legend>${label}</legend><div><label><span class="sr">Day</span><input id=${id} inputmode="numeric" maxlength="2" placeholder="Day" autocomplete="off" value=${v.d} onInput=${(e) => set({ ...v, d: e.target.value.replace(/\D/g, '') })} /></label><label><span class="sr">Month</span><select value=${v.m} onChange=${(e) => set({ ...v, m: e.target.value })}><option value="" selected=${!v.m}>Month</option>${MONTHS.map((m, i) => html`<option key=${m} value=${String(i + 1)} selected=${v.m === String(i + 1)}>${m}</option>`)}</select></label>${!f.noYear && html`<label><span class="sr">Year, if known</span><input inputmode="numeric" maxlength="4" placeholder="Year" autocomplete="off" value=${v.y} onInput=${(e) => set({ ...v, y: e.target.value.replace(/\D/g, '') })} /></label>`}</div>${note}</fieldset>`;
  return html`<label class="field"><span>${label}</span><${Answer} f=${f} v=${v} id=${id} bad=${bad} set=${set} />${note}</label>`;
}

/** What is wrong, by the name of each question, for somebody who cannot
 *  see which box is marked. */
const amiss = (shown, bad, v) => { const l = shown.filter((f) => bad[f.key]).map((f) => (typeof f.label === 'function' ? f.label(v) : f.label)); return l.length ? `To put right: ${l.join(', ')}` : ''; };

/** `onKeep` is given only what was changed, or all of it when it is new.
 *  Something typed is never lost to a stray press: outside the sheet, on
 *  its cross or with Escape, it asks first. Cancel means it. */
export function Form({ fields, row = null, fresh = !row, word = 'Save', onKeep, onCancel, children }) {
  const [v, setV] = useState(() => start(fields, row)); const [tried, setTried] = useState(false); const [asking, ask] = useState(false); const box = useRef(null); const begun = useRef(JSON.stringify(v)); const touched = useRef(false); const shown = fields.filter((f) => !f.show || f.show(v)); const bad = Object.fromEntries(shown.map((f) => [f.key, wrong(f, v[f.key], v)]));
  touched.current = JSON.stringify(v) !== begun.current;
  useEffect(() => {
    const d = box.current?.closest('dialog'); if (!d || !onCancel) return undefined;
    const stay = (e) => { if (!touched.current) return; e.preventDefault(); e.stopImmediatePropagation(); ask(true); requestAnimationFrame(() => box.current?.querySelector('.form__end button')?.focus()); };
    const press = (e) => { if (e.target === d || e.target.closest?.('.sheet__head button')) stay(e); }; d.addEventListener('click', press, true); d.addEventListener('cancel', stay, true);
    return () => { d.removeEventListener('click', press, true); d.removeEventListener('cancel', stay, true); };
  }, []);
  const keep = (e) => { e.preventDefault(); if (Object.values(bad).some(Boolean)) { setTried(true); ask(false); requestAnimationFrame(() => box.current?.querySelector('[aria-invalid="true"], .form__bad')?.closest('.field')?.querySelector('input, select, textarea')?.focus()); return; } onKeep(changed(shown, v, fresh ? null : row)); };
  const put = (key, x) => { ask(false); setV((was) => ({ ...was, [key]: x })); };
  return html`<form class="form" ref=${box} onSubmit=${keep} novalidate>${shown.map((f) => html`<${One} key=${f.key} f=${f} v=${v[f.key]} all=${v} bad=${tried ? bad[f.key] : null} set=${(x) => put(f.key, x)} />`)}
    ${children}<p class="form__say" role="alert">${asking ? `This is not saved. Press ${word} to keep it, or cancel and lose it.` : tried ? amiss(shown, bad, v) : ''}</p><div class="flow form__end"><button type="submit" class="btn btn--main">${word}</button>${onCancel && html`<${Button} onClick=${onCancel}>${asking ? 'Cancel, and lose it' : 'Cancel'}<//>`}</div></form>`;
}
