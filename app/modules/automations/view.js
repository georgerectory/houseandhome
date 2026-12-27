// Automations: what the house will do next, what it did and why, and
// every rule as a sentence. New ones are made by asking.
import { html } from '../../vendor/ui.js';
import { Page, Section, Schedule, Row, Button, Switch, Sheet, Who, Icon, Blank, styles, say as tell } from '../../ui/kit.js';
import { setQuery } from '../../shell/router.js';
import { say } from '../../shell/words.js';
import { home, stateOf, minute, latest, setRule, unlinked } from '../../home/runtime.js';
import { hub, answerOffer } from '../../home/from-hub.js';
import { putBack, scene, sendAll } from '../../home/control.js';
import { ready, lately, NotYet } from '../../home/ready.js';
import { canDo, canRun } from '../house/common.js';
import { sayRule, sayThen } from '../../kernel/rules.js';
import { holdable } from '../../kernel/capabilities.js';
import { DAY, dateKey, local } from '../../kernel/time.js';
import { dryRun, ran, ahead, along, marks, did, why } from './sums.js';

await styles(import.meta.url);
const cap = (s) => s.charAt(0).toUpperCase() + s.slice(1); const ICON = { evening: 'lights', film: 'tv', bright: 'sun', night: 'moon', out: 'door' };
const does = (h, rule) => cap(sayThen(rule.then, h.house, rule.when)); /** What a scene does here: its own words, or only the steps that reach
 *  something fitted. */
const note = (h, x) => { const some = x.then.filter((a) => a.type === 'tell' || canDo([a], h.house)); return some.length === x.then.length ? x.note : `${cap(sayThen(some, h.house))}.`; };
const plural = (n, one) => `${n} ${n === 1 ? one : `${one}s`}`;
const flip = (r, on) => { setRule(r.id, on); tell(`${r.name} ${on ? 'on' : 'off'}`, { undo: () => setRule(r.id, !on) }); };

/** Rules and scenes written in conversation, waiting to be let in. */
function Offers({ h }) {
  const list = hub.value?.offers ?? []; if (!list.length) return null; const answer = (o, yes) => answerOffer(o.id, yes).then((r) => tell(r.ok ? `${o.name} ${yes ? 'added' : 'declined'}` : r.reason), () => tell('The house did not answer.'));
  const words = (o) => { try { return o.kind === 'scene' ? `${does(h, o.body)}.` : sayRule(o.body, h.house); } catch { return 'It cannot be read, so decline it.'; } };
  const wrong = (o) => { if (o.kind === 'scene') return null; try { return h.house.checkRule({ ...o.body, id: o.key, name: o.name })[0] ?? null; } catch { return null; } };
  return html`<${Section} class="automations__offers" title="Offered" side="Nothing runs until accepted">${list.map((o) => html`<div class="automations__offer" key=${o.id}><h3>${o.name}</h3><p>${words(o)}</p>${o.why && html`<p class="t-2">${o.why}</p>`}${wrong(o) && html`<p class="t-warn">${cap(wrong(o))}</p>`}<div class="automations__answer"><${Button} onClick=${() => answer(o, false)}>Decline<//><${Button} kind=${wrong(o) ? null : 'main'} disabled=${!!wrong(o)} onClick=${() => answer(o, true)}>Accept<//></div></div>`)}<//>`;
}

function Next({ h, rules }) {
  void minute.value; const { due } = ahead(h.house, h.sim.time(), rules); if (!due.length) return html`<p class="automations__say">Nothing is due by the clock today.</p>`; const [first, ...rest] = due; const t = h.sim.time();
  return html`<div class="automations__next"><span class="automations__at">${say.clock(first.at)}</span><p><button type="button" class="row__open row__title" onClick=${() => setQuery({ rule: first.rule.id })}>${first.rule.name}</button><span class="t-2">${does(h, first.rule)}${local(first.at).d === local(t).d ? '' : ', tomorrow'}</span></p></div>
    ${rest.length > 0 && html`<${Schedule} label="After that">${rest.map((x) => html`<${Row} key=${x.rule.id} icon="clock" title=${x.rule.name} sub=${does(h, x.rule)} onOpen=${() => setQuery({ rule: x.rule.id })} end=${html`<span class="row__when">${say.when(x.at)}</span>`} />`)}<//>`}`;
}

/** "Why did that come on?", in one list. */
const FEW = 5;
function Did({ h, rules, all }) {
  void minute.value; void latest.value; const t = h.sim.time(); const list = did(h.house, t - DAY).filter((x) => x.scene || !x.rule.id || rules.includes(x.rule)); const more = list.length > FEW + 1; const at = (x) => (dateKey(x.at) === dateKey(t) ? say.clock(x.at) : `yesterday ${say.clock(x.at)}`);
  const sub = (x) => (x.scene ? `${x.who ?? 'Somebody'} set it` : x.held ? `Held back: only if ${x.held}` : [why(x.because), x.rule.then.length && does(h, x.rule)].filter(Boolean).map(cap).join('. '));
  return html`<${Section} title="What it did" side="Last 24 hours">${list.length ? html`<${Schedule}>${(more && !all ? list.slice(0, FEW) : list).map((x) => html`<${Row} key=${`${x.at}-${(x.rule ?? x.scene).id}`} icon=${x.scene ? ICON[x.scene.id] ?? 'scenes' : x.held ? 'pause' : 'automations'} off=${!!x.held} title=${(x.rule ?? x.scene).name} sub=${sub(x)} onOpen=${(x.rule ?? x.scene).id === null ? null : () => setQuery(x.rule ? { rule: x.rule.id } : { scene: x.scene.id })} end=${html`<time class="row__when">${at(x)}</time>`} />`)}<//>` : html`<p class="t-2">Nothing by itself.</p>`}${more && html`<div class="gap-t"><${Button} small onClick=${() => setQuery({ all: all ? null : 1 })}>${all ? 'Show fewer' : `Show all ${list.length}`}<//></div>`}<//>`;
}

/** Who is on the way, and the rules that wait for them. */
function Way({ h, rules }) {
  void minute.value; const people = h.house.people(); const list = marks(rules); const placed = people.filter((p) => p.home || (p.home === false && Number.isFinite(p.miles))); const far = Math.max(15, ...placed.map((p) => p.miles ?? 0), ...list.map((m) => m.miles)); const out = people.filter((p) => !p.home); const at = (p) => (p.home ? 0 : along(p.miles, far)); const beside = (p) => placed.filter((q) => Math.abs(at(q) - at(p)) < 0.08).indexOf(p);
  const where = (p) => (p.home ? `${p.name} home` : p.home !== false ? `${p.name}: not known` : !Number.isFinite(p.miles) ? `${p.name} out, distance not known` : `${p.name} ${p.miles < 10 ? p.miles.toFixed(1) : Math.round(p.miles)} miles away${p.approaching ? ', heading home' : ''}`);
  return html`<${Section} title="Coming home" side=${out.length ? null : people.length > 1 ? 'Everyone is home' : 'Home'}><div class="automations__way" role="img" aria-label=${people.map(where).join('. ')}><span class="automations__home"><${Icon} name="house" /></span>${list.map((m) => html`<span key=${m.miles} class="automations__mark" data-on=${m.rules.some((r) => r.enabled) ? 'true' : null} style=${{ '--a': `${along(m.miles, far) * 100}%` }}>${m.miles} mi</span>`)}<span class="automations__mark" style=${{ '--a': '100%' }}>${Math.round(far)} mi</span>${placed.map((p) => html`<span key=${p.id} class="automations__who" style=${{ '--a': `${at(p) * 100}%`, '--i': beside(p) }}><${Who} person=${p} away=${!p.home} /></span>`)}</div>
    ${out.length > 0 && html`<p class="t-2 automations__out">${out.map(where).join('. ')}.</p>`}<${Schedule}>${[...new Set(list.flatMap((m) => m.rules))].map((r) => html`<${Rule} key=${r.id} h=${h} r=${r} />`)}<//><//>`;
}

/** One rule. A line of its own under the sentence only when something is
 *  wrong: when it last ran is told once, above. */
function Rule({ h, r, waits }) {
  const tail = r.broken ? 'Switched off: it cannot be read' : !r.enabled ? (r.critical ? 'Off, so nothing acts on it' : null) : r.lastFailed && r.lastFailed === r.lastRun ? `Did not finish ${say.past(r.lastFailed)}` : null;
  return html`<${Row} title=${r.name} off=${waits} sub=${html`${sayRule(r, h.house)}${tail && html`<span class="automations__why t-warn">${tail}</span>`}`} onOpen=${() => setQuery({ rule: r.id })} end=${!waits && html`<${Switch} on=${r.enabled} label=${r.name} onChange=${(on) => flip(r, on)} />`} />`;
}
const Rules = ({ h, title, list, waits }) => list.length > 0 && html`<${Section} title=${title}><${Schedule}>${list.map((r) => html`<${Rule} key=${r.id} h=${h} r=${r} waits=${waits} />`)}<//><//>`;

/** Each step, and what of it would change this moment. */
function Steps({ d }) {
  const names = (list) => { if (list.length <= 3) return list.map((x) => x.device.name).join(', '); const now = new Set(list.map((x) => x.was.target)); const [v] = now; return `${list.length} of them${now.size === 1 && Number.isFinite(v) ? `, now set to ${v}\u00b0` : ''}`; };
  const said = (s) => (s.tell ? 'On every screen in the house' : s.where ? 'In the room that sets it off' : [s.changes.length ? `Would change ${names(s.changes)}` : null, s.person ? 'A person has to do that' : null, !s.changes.length && !s.person ? (s.same ? 'Already so' : 'Nothing fitted') : null].filter(Boolean).join('. '));
  return html`<div class="automations__steps"><${Schedule}>${d.steps.map((s, i) => html`<${Row} key=${i} lead=${html`<span class="num">${i + 1}</span>`} title=${cap(s.text)} sub=${said(s)} />`)}<//></div>`;
}
function RuleSheet({ h, r }) {
  void minute.value; void latest.value; const t = h.sim.time(); const d = dryRun(h.house, r, t, stateOf); const list = ran(h.house, r.id, t - 7 * DAY); const same = d.steps.some((s) => s.where); const moves = d.steps.some((s) => s.changes.length); const danger = r.critical; const atHome = h.feed === 'hub'; const all = d.steps.flatMap((s) => s.changes.map((c) => ({ ...c, set: s.set }))); const easy = all.every((c) => holdable(c.device.kind));
  // The real house runs its own rules. Pressed here, each step is a person
  // asking, so it is offered only where a tap is enough.
  const run = () => { if (atHome) { sendAll(all.map((c) => ({ id: c.device.id, settings: c.set })), `${r.name} run`); return; } const was = all.filter((c) => holdable(c.device.kind)); h.house.engine.run(r, t); tell(`${r.name} run`, { undo: was.length ? () => putBack(was.map((c) => ({ id: c.device.id, settings: c.was }))) : undefined }); };
  return html`<${Sheet} title=${r.name} onClose=${() => setQuery({ rule: null })}><p class="automations__say">${sayRule(r, h.house)}</p><div class="apart"><span>${r.enabled ? 'On' : 'Off'}</span><${Switch} on=${r.enabled} label=${r.name} onChange=${(on) => flip(r, on)} /></div>
    <${Section} title="If it ran now">${d.needs.length > 0 && html`<${Schedule}>${d.needs.map((n) => html`<${Row} key=${n.text} icon=${n.ok ? 'check' : 'close'} tint=${n.ok ? 'ok' : 'warn'} title=${`Only if ${n.text}`} sub=${n.ok ? 'True now' : 'Not true now, so it would hold back'} />`)}<//>`}<${Steps} d=${d} />${!same && !danger && (!atHome || easy) && html`<div class="gap-t"><${Button} icon="play" disabled=${!moves} onClick=${run}>${moves ? 'Run it now' : 'Nothing would change'}<//></div>`}<//>
    <${Section} title="When it ran" side=${list.length > 0 && `${plural(list.length, 'time')}, last 7 days`}>${!list.length ? html`<p class="t-2">Not run ${lately(h)}.</p>` : html`<${Schedule}>${list.slice(0, 7).map((x) => html`<${Row} key=${x.at} title=${cap(say.past(x.at))} sub=${why(x.because) && cap(why(x.because))} />`)}<//>`}<//><//>`;
}
function SceneSheet({ h, s }) { void minute.value; const d = dryRun(h.house, { then: s.then }, h.sim.time(), stateOf); return html`<${Sheet} title=${s.name} onClose=${() => setQuery({ scene: null })}><${Steps} d=${d} /><div class="gap-t"><${Button} kind="main" icon=${ICON[s.id] ?? 'scenes'} onClick=${() => scene(s.id)}>Set ${s.name}<//></div><//>`; }

export default function Automations({ route }) {
  if (!ready()) return html`<${NotYet} title="Automations" />`; const h = home.value; void latest.value; void minute.value; const { rules } = h.house; const r = rules.find((x) => x.id === route.query.rule); const s = h.house.scenes.find((x) => x.id === route.query.scene);
  // Only what could happen here is offered as though it could. The rest is
  // named apart, with no switch, until what it needs is linked.
  const able = rules.filter((x) => canRun(x, h.house)); const waits = rules.filter((x) => !able.includes(x)); const scenes = h.house.scenes.filter((x) => canDo(x.then, h.house)); const offers = (hub.value?.offers ?? []).length > 0;
  const way = h.house.people().length ? able.filter((x) => x.when.some((w) => w.type === 'distance')) : []; const rest = able.filter((x) => !way.includes(x)); const sheets = html`${r && html`<${RuleSheet} key=${r.id} h=${h} r=${r} />`}${s && html`<${SceneSheet} key=${s.id} h=${h} s=${s} />`}`;
  if (!able.length && !scenes.length) return html`<${Page} title="Automations"><${Offers} h=${h} />${!offers && html`<${Blank} icon="automations" title="Nothing runs by itself yet" ask=${unlinked.value ? 'Set up the house\'s own computer, then suggest two or three automations to start with.' : 'Suggest two or three automations for what is linked so far.'}>Once lights, heating or doors are linked, the house can do things by itself: warm the rooms before anyone is up, light the porch at dusk, shut the water off when something leaks.<//>`}<${Rules} h=${h} title="Waiting for something to be linked" list=${waits} waits />${sheets}<//>`;
  return html`<${Page} title="Automations"><div class="cols cols--2"><div><${Offers} h=${h} />${able.length > 0 && html`<${Next} h=${h} rules=${able} /><${Did} h=${h} rules=${able} all=${!!route.query.all} />`}${way.length > 0 && html`<${Way} h=${h} rules=${way} />`}</div>
    <div>${scenes.length > 0 && html`<${Section} title="Scenes"><${Schedule}>${scenes.map((x) => html`<${Row} key=${x.id} icon=${ICON[x.id] ?? 'scenes'} title=${x.name} sub=${note(h, x)} onOpen=${() => setQuery({ scene: x.id })} end=${html`<${Button} small label=${`Set ${x.name}`} onClick=${() => scene(x.id)}>Set<//>`} />`)}<//><//>`}
      <${Rules} h=${h} title="Rules on" list=${rest.filter((x) => x.enabled)} /><${Rules} h=${h} title="Rules off" list=${rest.filter((x) => !x.enabled).sort((a, b) => (b.critical ? 1 : 0) - (a.critical ? 1 : 0))} /><${Rules} h=${h} title="Waiting for something to be linked" list=${waits} waits />
      <p class="t-2 gap-t">For a new rule, or to change one, ask Claude.</p></div></div>${sheets}<//>`;
}
