// Automations: what the house will do next, every rule as a sentence,
// and what each would do if it ran now. New ones are made by asking.
import { html } from '../../vendor/ui.js';
import { Page, Section, Schedule, Row, Button, Switch, Sheet, Who, Icon, styles, say as tell } from '../../ui/kit.js';
import { setQuery } from '../../shell/router.js';
import { say } from '../../shell/words.js';
import { home, stateOf, minute, latest, setRule } from '../../home/runtime.js';
import { hub, answerOffer } from '../../home/from-hub.js';
import { putBack, scene } from '../../home/control.js';
import { ready, lately, NotYet } from '../../home/ready.js';
import { sayRule, sayAction } from '../../kernel/rules.js';
import { holdable } from '../../kernel/capabilities.js';
import { DAY, local } from '../../kernel/time.js';
import { dryRun, ran, lastTime, ahead, along, marks } from './sums.js';

await styles(import.meta.url);
/** The rule as a sentence, with one full stop when it ends in speech. */
const sentence = (r, house) => sayRule(r, house).replace(/([.!?])"\.$/, '$1"'); const cap = (s) => s.charAt(0).toUpperCase() + s.slice(1); const ICON = { evening: 'lights', film: 'tv', bright: 'sun', night: 'moon', out: 'door' };
const does = (h, rule) => cap(rule.then.map((a) => sayAction(a, h.house)).join(', then '));
/** Why it ran, in the past tense, or nothing when the time says it. */
const why = (b) => (!b || /^it was /.test(b) ? '' : b.replace(' goes above ', ' went above ').replace(' drops below ', ' dropped below ').replace(/ is (\S+)$/, ' was $1')); const because = (b) => (why(b) ? `: ${why(b)}` : '');
const flip = (r, on) => { setRule(r.id, on); tell(`${r.name} ${on ? 'on' : 'off'}`, { undo: () => setRule(r.id, !on) }); };

/** Rules and scenes written in conversation, waiting to be let in. */
function Offers({ h }) {
  const list = hub.value?.offers ?? []; if (!list.length) return null; const answer = (o, yes) => answerOffer(o.id, yes).then((r) => tell(r.ok ? `${o.name} ${yes ? 'added' : 'declined'}` : r.reason), () => tell('The house did not answer.'));
  const words = (o) => { try { return o.kind === 'scene' ? `${does(h, o.body)}.` : sentence(o.body, h.house); } catch { return 'It cannot be read, so decline it.'; } };
  const wrong = (o) => { if (o.kind === 'scene') return null; try { return h.house.checkRule({ ...o.body, id: o.key, name: o.name })[0] ?? null; } catch { return null; } };
  return html`<${Section} class="automations__offers" title="Offered" side="Nothing runs until accepted">${list.map((o) => html`<div class="automations__offer" key=${o.id}><h3>${o.name}</h3><p>${words(o)}</p>${o.why && html`<p class="t-2">${o.why}</p>`}${wrong(o) && html`<p class="t-warn">${cap(wrong(o))}</p>`}<div class="automations__answer"><${Button} onClick=${() => answer(o, false)}>Decline<//><${Button} kind=${wrong(o) ? null : 'main'} disabled=${!!wrong(o)} onClick=${() => answer(o, true)}>Accept<//></div></div>`)}<//>`;
}

function Next({ h }) {
  void minute.value; const { due } = ahead(h.house, h.sim.time()); if (!due.length) return html`<p class="automations__say">Nothing is due by the clock today.</p>`; const [first, ...rest] = due; const t = h.sim.time();
  return html`<div class="automations__next"><span class="automations__at">${say.clock(first.at)}</span><p><button type="button" class="row__open row__title" onClick=${() => setQuery({ rule: first.rule.id })}>${first.rule.name}</button><span class="t-2">${does(h, first.rule)}${local(first.at).d === local(t).d ? '' : ', tomorrow'}</span></p></div>
    ${rest.length > 0 && html`<${Schedule} label="After that">${rest.map((x) => html`<${Row} key=${x.rule.id} icon="clock" title=${x.rule.name} sub=${does(h, x.rule)} onOpen=${() => setQuery({ rule: x.rule.id })} end=${html`<span class="row__when">${say.when(x.at)}</span>`} />`)}<//>`}`;
}

function Way({ h }) {
  void minute.value; const people = h.house.people(); const list = marks(h.house); if (!people.length || !list.length) return null; const placed = people.filter((p) => p.home || (p.home === false && Number.isFinite(p.miles))); const far = Math.max(15, ...placed.map((p) => p.miles ?? 0), ...list.map((m) => m.miles)); const out = people.filter((p) => !p.home); const at = (p) => (p.home ? 0 : along(p.miles, far)); const beside = (p) => placed.filter((q) => Math.abs(at(q) - at(p)) < 0.08).indexOf(p);
  const where = (p) => (p.home ? `${p.name} home` : p.home !== false ? `${p.name}: not known` : !Number.isFinite(p.miles) ? `${p.name} out, distance not known` : `${p.name} ${p.miles < 10 ? p.miles.toFixed(1) : Math.round(p.miles)} miles away${p.approaching ? ', heading home' : ''}`);
  return html`<${Section} title="Coming home" side=${out.length ? null : people.length > 1 ? 'Everyone is home' : 'Home'}><div class="automations__way" role="img" aria-label=${people.map(where).join('. ')}><span class="automations__home"><${Icon} name="house" /></span>${list.map((m) => html`<span key=${m.miles} class="automations__mark" data-on=${m.rules.some((r) => r.enabled) ? 'true' : null} style=${{ '--a': `${along(m.miles, far) * 100}%` }}>${m.miles} mi</span>`)}<span class="automations__mark" style=${{ '--a': '100%' }}>${Math.round(far)} mi</span>${placed.map((p) => html`<span key=${p.id} class="automations__who" style=${{ '--a': `${at(p) * 100}%`, '--i': beside(p) }}><${Who} person=${p} away=${!p.home} /></span>`)}</div>
    ${out.length > 0 && html`<p class="t-2 automations__out">${out.map(where).join('. ')}.</p>`}<${Schedule}>${list.flatMap((m) => m.rules.map((r) => { const last = lastTime(h.house, r); return html`<${Row} key=${r.id} off=${!r.enabled} lead=${html`<span class="num">${m.miles} mi</span>`} title=${r.name} sub=${!r.enabled ? 'Off' : last ? `Last ${say.past(last.at)}${because(last.because)}` : `Not run ${lately(h)}`} onOpen=${() => setQuery({ rule: r.id })} />`; }))}<//><//>`;
}

function Rule({ h, r }) {
  const last = lastTime(h.house, r); const skip = r.lastSkip && (!last || r.lastSkip.at > last.at) ? r.lastSkip : null; const tail = r.broken ? html`<span class="t-warn">Switched off: it cannot be read</span>` : !r.enabled ? (r.critical ? html`<span class="t-warn">Off, so nothing acts on it</span>` : null) : r.lastFailed && r.lastFailed === r.lastRun ? html`<span class="t-warn">Did not finish ${say.past(r.lastFailed)}</span>` : skip ? `Held back ${say.past(skip.at)}: only if ${skip.blocked}` : last ? `Last ran ${say.past(last.at)}${because(last.because)}` : `Has not run ${lately(h)}`;
  return html`<${Row} title=${r.name} sub=${html`${sentence(r, h.house)}${tail && html`<span class="automations__why">${tail}</span>`}`} onOpen=${() => setQuery({ rule: r.id })} end=${html`<${Switch} on=${r.enabled} label=${r.name} onChange=${(on) => flip(r, on)} />`} />`;
}

/** Each step, and what of it would change this moment. */
function Steps({ d }) {
  const names = (list) => { if (list.length <= 3) return list.map((x) => x.device.name).join(', '); const now = new Set(list.map((x) => x.was.target)); const [v] = now; return `${list.length} of them${now.size === 1 && Number.isFinite(v) ? `, now set to ${v}\u00b0` : ''}`; };
  const said = (s) => (s.tell ? 'On every screen in the house' : s.where ? 'In the room that sets it off' : [s.changes.length ? `Would change ${names(s.changes)}` : null, s.person ? 'A person has to do that' : null, !s.changes.length && !s.person ? (s.same ? 'Already so' : 'Nothing fitted') : null].filter(Boolean).join('. '));
  return html`<div class="automations__steps"><${Schedule}>${d.steps.map((s, i) => html`<${Row} key=${i} lead=${html`<span class="num">${i + 1}</span>`} title=${cap(s.text)} sub=${said(s)} />`)}<//></div>`;
}
function RuleSheet({ h, r }) {
  void minute.value; void latest.value; const t = h.sim.time(); const d = dryRun(h.house, r, t, stateOf); const list = ran(h.house, r.id, t - 7 * DAY); const same = d.steps.some((s) => s.where); const moves = d.steps.some((s) => s.changes.length); const danger = r.critical;
  const run = () => { const was = d.steps.flatMap((s) => s.changes).filter((c) => holdable(c.device.kind)); h.house.engine.run(r, t); tell(`${r.name} run`, { undo: was.length ? () => putBack(was.map((c) => ({ id: c.device.id, settings: c.was }))) : undefined }); };
  return html`<${Sheet} title=${r.name} onClose=${() => setQuery({ rule: null })}><p class="automations__say">${sentence(r, h.house)}</p><div class="apart"><span>${r.enabled ? 'On' : 'Off'}</span><${Switch} on=${r.enabled} label=${r.name} onChange=${(on) => flip(r, on)} /></div>
    <${Section} title="If it ran now">${d.needs.length > 0 && html`<${Schedule}>${d.needs.map((n) => html`<${Row} key=${n.text} icon=${n.ok ? 'check' : 'close'} tint=${n.ok ? 'ok' : 'warn'} title=${`Only if ${n.text}`} sub=${n.ok ? 'True now' : 'Not true now, so it would hold back'} />`)}<//>`}<${Steps} d=${d} />${h.feed !== 'hub' && !same && !danger && html`<div class="gap-t"><${Button} icon="play" disabled=${!moves} onClick=${run}>${moves ? 'Run it now' : 'Nothing would change'}<//></div>`}<//>
    <${Section} title="When it ran" side=${`${list.length} ${list.length === 1 ? 'time' : 'times'} in seven days`}>${list.length > 0 && html`<${Schedule}>${list.slice(0, 7).map((x) => html`<${Row} key=${x.at} title=${cap(say.past(x.at))} sub=${cap(why(x.because)) || null} />`)}<//>`}<//><//>`;
}
function SceneSheet({ h, s }) { void minute.value; const d = dryRun(h.house, { then: s.then }, h.sim.time(), stateOf); return html`<${Sheet} title=${s.name} onClose=${() => setQuery({ scene: null })}><${Steps} d=${d} /><div class="gap-t"><${Button} kind="main" icon=${ICON[s.id] ?? 'scenes'} onClick=${() => scene(s.id)}>Set ${s.name}<//></div><//>`; }

export default function Automations({ route }) {
  if (!ready()) return html`<${NotYet} title="Automations" />`; const h = home.value; void latest.value; void minute.value; const rules = h.house.rules; const on = rules.filter((r) => r.enabled); const off = rules.filter((r) => !r.enabled).sort((a, b) => (b.critical ? 1 : 0) - (a.critical ? 1 : 0)); const r = rules.find((x) => x.id === route.query.rule); const s = h.house.scenes.find((x) => x.id === route.query.scene);
  return html`<${Page} title="Automations"><div class="cols cols--2"><div><${Offers} h=${h} /><${Next} h=${h} /><${Way} h=${h} />
      ${h.house.scenes.length > 0 && html`<${Section} title="Scenes"><${Schedule}>${h.house.scenes.map((x) => html`<${Row} key=${x.id} icon=${ICON[x.id] ?? 'scenes'} title=${x.name} sub=${x.note} onOpen=${() => setQuery({ scene: x.id })} end=${html`<${Button} small label=${`Set ${x.name}`} onClick=${() => scene(x.id)}>Set<//>`} />`)}<//><//>`}</div>
    <div>${on.length > 0 && html`<${Section} title="Rules on" side=${`${on.length} of ${rules.length}`}><${Schedule}>${on.map((x) => html`<${Rule} key=${x.id} h=${h} r=${x} />`)}<//><//>`}${off.length > 0 && html`<${Section} title="Rules off"><${Schedule}>${off.map((x) => html`<${Rule} key=${x.id} h=${h} r=${x} />`)}<//><//>`}
      <p class="t-2 gap-t">For a new rule, or to change one, ask Claude.</p></div></div>${r && html`<${RuleSheet} key=${r.id} h=${h} r=${r} />`}${s && html`<${SceneSheet} key=${s.id} h=${h} s=${s} />`}<//>`;
}
