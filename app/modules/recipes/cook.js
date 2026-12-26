// cook.js - one step to a screen, read from across a kitchen.
import { html, useEffect, useRef, useState } from '../../vendor/ui.js';
import { Button, Icon, Tick, Toasts, say as toast } from '../../ui/kit.js';
import { setQuery } from '../../shell/router.js';
import { say } from '../../shell/words.js';
import { rows, patch, add, together, today } from '../../data/store.js';
import { ofKind, stateOf, roomName } from '../../home/runtime.js';
import { send } from '../../home/control.js';
import { counted, isDinner, ovenAt, wantsAir, timerName, countdown, live } from './sums.js';
import { factorFor } from '../../domain/recipes.js';
import { timers, start, stop, more, left, running } from './timers.js';
import { servingsOf, Said } from './page.js';

/** The screen stays lit while this is up, and is asked for again when the
 *  reader comes back to it. A phone that will not is simply a phone. */
function useAwake() {
  useEffect(() => {
    let lock = null; let gone = false; const ask = async () => { if (document.hidden || gone) return; try { lock = await navigator.wakeLock.request('screen'); if (gone) lock.release(); } catch { lock = null; } };
    ask(); document.addEventListener('visibilitychange', ask); return () => { gone = true; document.removeEventListener('visibilitychange', ask); lock?.release?.(); };
  }, []);
}

/** The oven and the hood, if the house can work them, on a press only. */
function House({ step, last }) {
  const fitted = (d) => d.status === 'in_use'; const oven = ofKind('oven').find(fitted); const hood = ofKind('extractor').find((d) => fitted(d) && /kitchen/i.test(roomName(d.room))); const heat = step && ovenAt(step.text);
  const ovenOn = oven && stateOf(oven.id)?.on; const hoodOn = hood && stateOf(hood.id)?.on; const out = [];
  if (oven && ((heat && !ovenOn) || (last && ovenOn))) out.push(html`<${Button} icon="oven" onClick=${() => send(oven.id, { on: !ovenOn }) && toast(ovenOn ? 'Oven off' : 'Oven on')}>${ovenOn ? 'Turn the oven off' : 'Turn the oven on'}<//>`); else if (oven && ovenOn && heat) out.push(html`<span class="t-2"><${Icon} name="oven" /> Oven is on</span>`);
  if (hood && ((step && wantsAir(step.text) && !hoodOn) || (last && hoodOn))) out.push(html`<${Button} icon="fan" onClick=${() => send(hood.id, { on: !hoodOn }) && toast(hoodOn ? 'Extractor off' : 'Extractor on')}>${hoodOn ? 'Extractor off' : 'Extractor on'}<//>`);
  return out.length ? html`<div class="recipes-cook__house">${out}</div>` : null;
}

function Timer({ recipe, step, i }) {
  const t = running(recipe.id, i); const name = timerName(step, recipe); if (!t) return html`<button type="button" class="recipes-timer" onClick=${() => start({ name, recipe: recipe.id, step: i, minutes: step.minutes })}><${Icon} name="clock" />Start ${say.minutes(step.minutes)}</button>`;
  const ms = left(t); return html`<div class="recipes-timer recipes-timer--on" data-done=${ms <= 0 ? '' : null}><span role="timer" aria-label=${`${name} timer`}>${ms > 0 ? countdown(ms) : 'Time'}</span><div><${Button} onClick=${() => more(t.id)}>1 more min<//><${Button} kind=${ms > 0 ? 'quiet' : 'main'} onClick=${() => stop(t.id)}>${ms > 0 ? 'Stop' : 'Done'}<//></div></div>`;
}
/** Timers from other steps, so the potatoes are not forgotten. */
function Others({ recipe, i }) {
  const list = timers.value.filter((t) => !(t.recipe === recipe.id && t.step === i)); if (!list.length) return null;
  return html`<div class="recipes-others" role="group" aria-label="Other timers">${list.map((t) => { const ms = left(t); const mine = t.recipe === recipe.id; return html`<button type="button" key=${t.id} data-done=${ms <= 0 ? '' : null} onClick=${() => { if (ms <= 0) stop(t.id); if (mine) setQuery({ step: t.step }); }}><${Icon} name="clock" />${t.name} <b>${ms > 0 ? countdown(ms) : 'Time'}</b></button>`; })}</div>`;
}

function Gather({ recipe, factor }) {
  const [got, set] = useState(() => new Set()); const flip = (i) => { const n = new Set(got); if (n.has(i)) n.delete(i); else n.add(i); set(n); };
  return html`<ul class="recipes-gather">${recipe.ingredients.map((x, i) => html`<li key=${i} data-got=${got.has(i) ? '' : null}><${Tick} on=${got.has(i)} label=${counted(x, factor)} onChange=${() => flip(i)} /><span onClick=${() => flip(i)}>${counted(x, factor)}</span></li>`)}</ul>`;
}

/** Eaten: the night is marked, and a count somebody made by eye before
 *  this was cooked is no longer to be trusted. A cake does not take the
 *  place of the dinner that was planned. */
function cooked(recipe, servings) {
  const k = today(); const m = live(rows('meals')).find((x) => x.on_date === k); const used = recipe.ingredients.map((i) => rows('products').find((p) => p.id === i.product_id && p.stock > 0)).filter(Boolean).map((p) => patch('products', p.id, { stock: null }));
  const dinner = m?.recipe_id === recipe.id || isDinner(recipe);
  const d = together([!dinner ? null : m?.recipe_id === recipe.id ? patch('meals', m.id, { status: 'cooked' }) : m ? patch('meals', m.id, { recipe_id: recipe.id, label: null, servings, status: 'cooked' }) : add('meals', { on_date: k, recipe_id: recipe.id, servings, cook: null, status: 'cooked' }), ...used]); toast(`${recipe.name}: cooked`, d);
}

export function Cook({ recipe, route }) {
  useAwake(); const ref = useRef(null); const from = useRef(null); const leaving = useRef(false); const steps = recipe.steps; const last = steps.length; const i = Math.min(last, Math.max(0, Math.round(+route.query.step) || 0)); const n = servingsOf(recipe, route); const factor = factorFor(recipe, n); const step = i ? steps[i - 1] : null;
  const move = (d) => { const to = Math.min(last, Math.max(0, i + d)); if (to !== i) setQuery({ step: to || null }); };
  const out = () => { if (leaving.current) return; leaving.current = true; location.replace(`#/recipes/${encodeURIComponent(recipe.id)}${n === recipe.serves ? '' : `?for=${n}`}`); };
  useEffect(() => { const d = ref.current; if (!d.open) d.showModal(); d.focus({ preventScroll: true }); return () => { leaving.current = true; if (d.open) d.close(); }; }, []);
  useEffect(() => { const key = (e) => { if (e.key === 'ArrowRight' || e.key === 'PageDown') move(1); else if (e.key === 'ArrowLeft' || e.key === 'PageUp') move(-1); else return; e.preventDefault(); }; addEventListener('keydown', key); return () => removeEventListener('keydown', key); }, [i]);
  useEffect(() => { ref.current?.querySelector('.recipes-cook__main')?.scrollTo(0, 0); }, [i]);
  const down = (e) => { from.current = e.pointerType === 'mouse' ? null : { x: e.clientX, y: e.clientY }; }; const up = (e) => { const f = from.current; from.current = null; if (!f) return; const dx = e.clientX - f.x; if (Math.abs(dx) > 60 && Math.abs(dx) > Math.abs(e.clientY - f.y) * 1.8) move(dx < 0 ? 1 : -1); };
  return html`<dialog ref=${ref} class="recipes-cook" tabindex="-1" aria-label=${`Cooking ${recipe.name}`} onClose=${out}>
    <div class="recipes-cook__head"><h2>${recipe.name}</h2><span class="t-2">For ${n}</span><${Button} kind="quiet" icon="close" label="Stop cooking" onClick=${out} /></div>
    <div class="recipes-cook__line" role="img" aria-label=${i ? `Step ${i} of ${last}` : 'Get out'}>${[...Array(last + 1).keys()].map((x) => html`<i key=${x} data-on=${x <= i ? '' : null}></i>`)}</div>
    <div class="recipes-cook__main" onPointerDown=${down} onPointerUp=${up} onPointerCancel=${() => { from.current = null; }}><div class="recipes-cook__step" key=${i} aria-live="polite">
      <p class="recipes-cook__n">${i ? `Step ${i} of ${last}` : 'Get out'}</p>${step ? html`<p class="recipes-cook__say"><${Said} step=${step} recipe=${recipe} factor=${factor} /></p>` : html`<${Gather} recipe=${recipe} factor=${factor} />`}
      ${step?.minutes ? html`<${Timer} recipe=${recipe} step=${step} i=${i} />` : null}<${House} step=${step} last=${i === last} />${i === last && recipe.note ? html`<p class="t-2">${recipe.note}</p>` : null}</div></div>
    <div class="recipes-cook__foot"><${Others} recipe=${recipe} i=${i} /><div><${Button} icon="left" disabled=${i === 0} onClick=${() => move(-1)}>Back<//>${i === last ? html`<${Button} kind="main" icon="check" onClick=${() => { cooked(recipe, n); timers.value.filter((t) => t.recipe === recipe.id).forEach((t) => stop(t.id)); out(); }}>Cooked<//>` : html`<${Button} kind="main" onClick=${() => move(1)}>${i ? 'Next' : 'Start'}<${Icon} name="right" /><//>`}</div></div><${Toasts} /></dialog>`;
}
