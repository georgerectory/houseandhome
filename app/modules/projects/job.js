// job.js - one job: where it stands, what it needs, what it frees, what
// it costs and how sure anybody is, and why it ranks where it does.
import { html } from '../../vendor/ui.js';
import { Section, Schedule, Row, Figures, Figure, Meter, Button, Icon, Note } from '../../ui/kit.js';
import { link } from '../../shell/router.js';
import { say } from '../../shell/words.js';
import { funding } from '../../engine/shopping.js';
import { isTrusted, titleCase } from '../../engine/format.js';
import { itemExport } from '../../engine/roadmap-export.js';
import { barKids, stepsOf, childOrder, colStart, colEnd } from '../../engine/roadmap-model.js';
import { HousePage, Price, howSure, howSureLong, money, plural, workedOut } from '../../home/plans/which-house.js';
import { HOW, ties, inAll, isOpen, readyWord, whyHere, phaseName, themeName, workPhaseName, nice, isChecklist, BANDS } from '../../home/plans/plan.js';
import { Job, Few, bandOf, copy, howLong, hrefOf, placeOf, whose } from '../../home/plans/parts.js';
import { RoomLinks, allBy, allIn, finishes } from '../../home/plans/room.js';
import { rows } from '../../data/store.js';
import { Details } from './lists-to-tick.js';

const BENEFIT = { safety: 'Safety', habitability: 'Somewhere to live', preservation: 'Stops it getting worse', running_cost: 'Lower bills', defect_cost: 'Something broken', property_value: 'What the house is worth', time_saved: 'Time saved', comfort: 'Comfort', enjoyment: 'Enjoyment' };

/** One sentence: can this start, and if not, what is in the way. */
function Standing({ i, state, t }) {
  const names = (l) => l.map((x, n) => html`${n ? ', ' : ''}<a href=${hrefOf(x)}>${x.title}</a>`);
  if (i.status === 'done') return html`<p class="projects-stand"><${Icon} name="check" class="t-ok" /><span>Finished${i.resolved_at ? ` ${say.day(i.resolved_at.slice(0, 10))}` : ''}${i.resolution ? `. ${i.resolution}` : ''}</span></p>`;
  const before = t.before.filter(isOpen); const missing = t.needs.filter((m) => isOpen(m) && m.acquisition !== 'owned'); const f = funding(i);
  const text = state === 'waiting_on_work' ? html`After ${names(before)}` : state === 'waiting_on_materials' ? html`Needs ${names(missing)}` : state === 'waiting_on_money' ? html`${f.saved > 0 ? `${say.pounds(f.shortfall)} still to put aside` : 'Nothing put aside yet'}` : state === 'blocked' ? (i.summary ?? 'Stopped, with no reason written down') : state === 'not_decided' ? 'An idea. Nobody has decided to do it' : state === 'ready' ? (i.status === 'in_progress' ? 'Under way' : 'Could start now') : null;
  return html`<p class="projects-stand"><${Icon} name=${state === 'ready' ? 'right' : 'clock'} class=${state === 'ready' ? 'projects-can' : 't-2'} /><span><b>${i.status === 'in_progress' ? `Under way${i.progress > 0 && i.progress < 100 ? `, ${i.progress}% done` : ''}` : i.kind === 'purchase' && state === 'ready' ? 'Ready to buy' : readyWord(state)}</b>${text && !['Could start now', 'Under way'].includes(text) ? html`<br />${text}` : ''}</span></p>`;
}

/** A project costs what is inside it, never a figure of its own. */
function InAll({ s }) {
  return html`<${Section} title="Cost" side=${s.left ? (s.sure ? `${money(s.sure)} of it confirmed` : 'None of it confirmed') : null}><${Schedule}><${Row} title="Still to spend" sub=${[plural(s.jobs, 'job'), s.buys ? `${plural(s.buys, 'thing')} they need` : null].filter(Boolean).join(' and ')} end=${html`<${Price} value=${s.left} sure=${s.left === s.sure} />`} />
    ${s.spent > 0 && html`<${Row} title="Spent so far" end=${html`<${Price} value=${s.spent} sure />`} />`}${s.unknown > 0 && html`<${Row} title=${`${plural(s.unknown, 'line')} with no figure yet`} sub="Not counted above" />`}<//><//>`;
}
function Costs({ i }) {
  const f = funding(i); const has = [i.cost_best, i.cost_expected, i.cost_worst].some((v) => v != null); if (!has && i.spent_actual == null) return html`<${Section} title="Cost"><p class="projects-none">Nobody has put a figure on it.</p><//>`;
  if (i.status === 'done' && i.spent_actual != null) return html`<${Section} title="Cost"><${Schedule}><${Row} title="Paid" end=${html`<${Price} value=${i.spent_actual} sure />`} /><//><//>`;
  const free = Number(i.cost_expected) === 0 && Number(i.cost_worst ?? 0) === 0; const sure = isTrusted(i.cost_confidence);
  return html`<${Section} title="Cost" side=${howSureLong(i.cost_confidence)}>${free ? html`<p class="projects-none">Nothing to pay.</p>` : html`<${Schedule}>
    <${Row} title="Expected" sub=${i.cost_best != null && i.cost_worst != null && i.cost_best !== i.cost_worst ? `Between ${money(i.cost_best)} and ${money(i.cost_worst)}` : null} end=${html`<${Price} value=${i.cost_expected} sure=${sure} />`} />
    ${(!i.funding_stream || i.funding_stream === 'pot') && html`<${Row} title="Put aside" href=${link('money')} sub=${f.target ? html`<${Meter} value=${f.pct / 100} label=${`${Math.round(f.pct)}% put aside`} />` : null} end=${html`<${Price} value=${f.saved} sure />`} />`}
    ${i.funding_stream && i.funding_stream !== 'pot' && html`<${Row} title="Paid from" end=${html`<small>${nice(i.funding_stream)}, not the pot</small>`} />`}
    ${i.spent_actual != null && html`<${Row} title="Spent so far" end=${html`<${Price} value=${i.spent_actual} sure />`} />`}
    ${i.cost_source && html`<${Row} title="Where it came from" sub=${`${i.cost_source}${i.cost_source_date ? `, ${say.date(i.cost_source_date)}` : ''}`} />`}<//>`}<//>`;
}

/** Three marks out of five, multiplied, and what is then added. */
function Why({ i }) {
  const e = i.priority_explain ?? {}; const list = whyHere(e); if (!list.length) return null; const of = [i.room_name, i.theme && themeName(i.theme), BENEFIT[i.benefit_type]];
  return html`<${Section} title=${`Why it is number ${i.priority}`} side=${i.priority_override ? 'Moved by hand' : `${i.priority_score} points`}><${Schedule}>${list.map((x, n) => html`<${Row} key=${x.label} title=${x.label} sub=${x.add ? null : of[n]} end=${x.add ? html`<span class="row__fig">${x.add > 0 ? '+' : '\u2212'}${Math.abs(x.add)}</span>` : html`<span class="projects-pips" role="img" aria-label=${`${x.value} out of 5`}>${[1, 2, 3, 4, 5].map((k) => html`<i key=${k} data-on=${k <= x.value ? 'true' : null}></i>`)}</span>`} />`)}<//><p class="t-s t-2 gap-t">${`${e.room_weight} \u00d7 ${e.theme_weight} \u00d7 ${e.benefit_weight} is ${e.base}${list.length > 3 ? `, and the rest makes ${i.priority_score}` : ''}`}</p><//>`;
}

/** Whether what a job needs is here: from the things listed for it, or
 *  what was written down when none is. */
function materials(i, t) {
  const all = t.needs.filter((m) => m.status !== 'dropped'); const out = all.filter((m) => isOpen(m) && m.acquisition !== 'owned').length;
  return all.length ? (out ? `No, ${out} of ${all.length} still to get` : 'Yes') : i.materials_ready ? 'Yes' : 'None listed';
}
function Facts({ d, i, t, kids }) {
  const yes = (v) => (v?.length ? nice(v.join(', ')) : null); const buy = i.kind === 'purchase'; const job = !buy && i.level !== 'project' && !isChecklist(i); const who = whose(i); const person = who && rows('people').find((p) => p.name === who && p.status !== 'closed'); const inside = [...new Set(kids.map((k) => k.room_name).filter(Boolean))]; const room = placeOf(i); const wears = !buy && ['renovation', 'decoration', 'improvement'].includes(i.kind) ? finishes(d, i.room_name) : [];
  const list = [['Room', room ? html`<${RoomLinks} d=${d} i=${i} name=${room} />` : inside.length ? html`<span class="plans-room">${inside.map((r) => html`<a key=${r} href=${allIn(r)}>${r}</a>`)}</span>` : null], ['Trade', i.trade && html`<a href=${allBy(i.trade)}>${titleCase(i.trade)}</a>`], ['Also touches', yes(i.associated_trades)], ['Part of the plan', i.phase ? phaseName(i.phase) : null], ['Kind of work', buy ? null : [nice(i.kind), workPhaseName(i.work_phase)].filter(Boolean).join(', ').replace(/, (.)/, (x) => x.toLowerCase())], ...(i.priority_explain?.base ? [] : [['What it is for', i.theme && themeName(i.theme)], ['What it buys', BENEFIT[i.benefit_type]]]), ['Who', person ? html`<a href=${link('people', person.id)}>${who}</a>` : who], ['Skill', i.skill_level && i.skill_level !== 'basic' ? nice(i.skill_level) : null], ['How it is got', buy ? HOW[i.acquisition] : null],
    ['Time', buy ? null : howLong(i)], ['Shortest session', job && i.min_session_minutes && i.min_session_minutes !== i.duration_max_minutes ? say.minutes(i.min_session_minutes) : null], ['Tools', yes(i.tools_required)], ['Materials ready', job && i.status !== 'done' ? materials(i, t) : null], ['Finishes', wears.length ? html`<span class="plans-room">${wears.map((m) => html`<a key=${m.id} href=${link('materials', m.id)}>${m.name}</a>`)}</span>` : null], ['Where', !buy && i.setting ? { indoor: 'Indoors', outdoor: 'Outside', either: 'Either' }[i.setting] : null], ['Needs daylight', i.needs_daylight ? 'Yes' : null], ['Weather', yes(i.weather_needs)], ['Season', yes(i.season_window)], ['Hard work', !buy && i.physical_demand === 'heavy' ? 'Heavy' : null], ['Posture', yes(i.posture)], ['Mess', i.mess_level && i.mess_level !== 'clean' ? nice(i.mess_level) : null], ['Noise', i.noise_level === 'loud' ? 'Loud' : null], ['Needs two', i.two_person_job ? 'Yes' : null], ['Then leave it', i.drying_or_curing_hours ? (i.drying_or_curing_hours >= 48 ? `${Math.round(i.drying_or_curing_hours / 24)} days to dry` : `${i.drying_or_curing_hours} hours to dry`) : null], ['On', i.execute_on ? html`<a href=${`${link('calendar')}?day=${i.execute_on}`}>${say.day(i.execute_on)}</a>` : null], ['Buy by', i.procure_by ? say.day(i.procure_by) : null]].filter(([, v]) => v);
  return html`<${Section} title="Details"><dl class="projects-facts">${list.map(([k, v]) => html`<div key=${k}><dt>${k}</dt><dd>${v}</dd></div>`)}</dl><//>`;
}
/** What the house gets for it, and whether anybody has agreed to that. A
 *  project with nothing of its own says what its jobs bring. */
function Buys({ i, kids }) {
  const own = i.house_benefit ? [i] : kids.filter((k) => k.house_benefit); if (!own.length) return null; const sure = (x) => (x.benefit_status === 'confirmed' ? 'Confirmed' : howSureLong('drafted'));
  return own[0] === i ? html`<${Section} title="What it buys the house"><p class="projects-buys">${i.house_benefit}<small>${sure(i)}</small></p><//>` : html`<${Section} title="What it buys the house"><${Schedule}>${own.map((k) => html`<${Row} key=${k.id} title=${k.house_benefit} sub=${`${k.title} \u00b7 ${sure(k)}`} href=${link('projects', k.id)} />`)}<//><//>`;
}
const NOTE = { decision: 'Decided', fact: 'Known', risk: 'Watch out', question: 'Not settled', action: 'To do', note: 'Note' };
function Notes({ i, notes }) {
  const mine = notes.filter((n) => n.work_item_id === i.id); if (!mine.length) return null; const clash = mine.filter((n) => (n.tags ?? []).includes('review:scope-conflict')); const rest = mine.filter((n) => !clash.includes(n));
  return html`${clash.map((n) => html`<${Note} key=${n.id} kind="warn" title="This conflicts with the strip-out">${n.body}<//>`)}${rest.length > 0 && html`<${Section} title="Notes"><${Schedule}>${rest.map((n) => html`<${Row} key=${n.id} title=${n.body} sub=${NOTE[n.kind] ?? nice(n.kind)} />`)}<//><//>`}`;
}
/** Buying lines show how they are got and whether they are here. */
const Need = ({ m }) => html`<${Row} title=${m.title} href=${hrefOf(m)} done=${m.status === 'done'} sub=${[HOW[m.acquisition], m.acquisition === 'owned' || m.status === 'done' ? null : funding(m).funded ? 'paid for' : 'to buy'].filter(Boolean).join(', ')} end=${m.acquisition === 'owned' ? null : html`<${Price} value=${m.cost_expected} confidence=${m.cost_confidence} />`} />`;

function Body({ d, i, ctx }) {
  const t = ties(i.id, d.items, d.knowledge_links); const r = d.work_item_readiness.find((x) => x.id === i.id); const kids = [...barKids(i, ctx), ...stepsOf(i, ctx)].sort(childOrder); const done = kids.filter((k) => k.status === 'done').length; const time = howLong(i); const up = ctx.itemById[i.parent_id]; const all = i.level === 'project' && i.cost_expected == null ? inAll(i.id, d.items, d.knowledge_links) : null; const free = Number(i.cost_expected) === 0 && !Number(i.cost_worst ?? 0);
  const price = all ? [money(i.status === 'done' ? all.spent : all.left), i.status === 'done' ? 'Paid' : all.left === all.sure ? 'to spend' : 'to spend, roughly'] : i.status === 'done' && i.spent_actual != null ? [money(i.spent_actual), 'Paid'] : i.cost_expected == null ? ['Not known', null] : free ? ['Nothing', null] : [money(i.cost_expected), nice(howSure(i.cost_confidence))];
  return html`${up && html`<p class="projects-up"><a href=${link('projects', up.id)}>${up.title}</a></p>`}<${Standing} i=${i} state=${r?.readiness ?? (workedOut(d) ? null : 'unknown')} t=${t} />
    <${Figures} across=${3}><${Figure} label="When" value=${bandOf(i)} note=${isOpen(i) && colEnd(i) > colStart(i) ? `into ${BANDS[colEnd(i) - 1]?.toLowerCase() ?? 'later'}` : null} /><${Figure} label="Cost" value=${price[0]} note=${price[1]} />${kids.length > 0 ? html`<${Figure} label="Inside it" value=${`${done} of ${kids.length}`} note="done" />` : i.kind !== 'purchase' && html`<${Figure} label="Time" value=${time ? say.minutes(i.duration_max_minutes ?? i.duration_min_minutes) : 'Not known'} note=${time && i.duration_min_minutes != null && i.duration_min_minutes !== i.duration_max_minutes ? `${say.minutes(i.duration_min_minutes)} at best` : null} />`}<//>
    <div class="cols cols--main projects-body"><div>
      <${Notes} i=${i} notes=${d.work_notes ?? []} />
      <${Buys} i=${i} kids=${kids} />
      ${i.details && html`<${Section} title=${isChecklist(i) ? 'To tick' : 'How'}><${Details} item=${i} /><//>`}
      ${kids.length > 0 && html`<${Section} title="Inside it"><${Few} label="Inside it" list=${kids} show=${12} row=${(k) => html`<${Job} key=${k.id} i=${k} end=${html`<small>${bandOf(k)}</small>`} />`} /><//>`}
      ${t.needs.length > 0 && html`<${Section} title="Needs" side=${html`<a href="#/buying">Buying</a>`}><${Schedule}>${t.needs.map((m) => html`<${Need} key=${m.id} m=${m} />`)}<//><//>`}
      ${t.before.length > 0 && r?.readiness !== 'waiting_on_work' && html`<${Section} title="After"><${Schedule}>${t.before.map((x) => html`<${Job} key=${x.id} i=${x} />`)}<//><//>`}
      ${t.after.length > 0 && html`<${Section} title="Frees" side=${plural(t.after.length, 'job')}><${Schedule}>${t.after.map((x) => html`<${Job} key=${x.id} i=${x} />`)}<//><//>`}
      ${t.usedBy.length > 0 && html`<${Section} title="Bought for"><${Schedule}>${t.usedBy.map((x) => html`<${Job} key=${x.id} i=${x} end=${html`<small>${bandOf(x)}</small>`} />`)}<//><//>`}
      ${all ? html`<${InAll} s=${all} />` : html`<${Costs} i=${i} />`}</div><div><${Why} i=${i} /><${Facts} d=${d} i=${i} t=${t} kids=${kids} /></div></div>`;
}

export function JobPage({ id, contextOf }) {
  return html`<${HousePage} bare title=${(d) => d.items.find((x) => x.id === id)?.title ?? 'Not here'} lede=${(d) => { const i = d.items.find((x) => x.id === id); return i?.status === 'blocked' ? null : i?.summary; }}
    acts=${(d) => { const i = d.items.find((x) => x.id === id); return html`<${Button} small href="#/projects">All projects<//>${i && html`<${Button} small onClick=${() => copy(JSON.stringify(itemExport(i, contextOf(d)), null, 2), 'The job is')}>Copy<//><${Button} small onClick=${() => print()}>Print<//>`}`; }}>${(d) => { const i = d.items.find((x) => x.id === id); return i ? html`<${Body} d=${d} i=${i} ctx=${contextOf(d)} />` : html`<p class="empty">That job is not part of ${d.property?.name ?? 'this house'}. It may belong to another house.</p>`; }}<//>`;
}
