// parts.js - one goal's year, one goal opened, and a list pasted in.
import { html, useState } from '../../vendor/ui.js';
import { Sheet, Section, Schedule, Row, Button, Icon, say as toast } from '../../ui/kit.js';
import { TimeChart, AsTable } from '../../ui/charts.js';
import { say } from '../../shell/words.js';
import { rows, add, patch, close, together, today } from '../../data/store.js';
import { viewer } from '../../data/mine.js';
import { EditSheet } from '../../home/edit.js';
import { diary } from '../../data/diary.js';
import { now } from '../../data/now.js';
import { dateKey, fromKey } from '../../kernel/time.js';
import { logsOf, progress, startOf } from '../../domain/goals.js';
import { datesFor, leadOf } from '../../domain/joined.js';
import { marks, amount, sayGoal, keptOf, readList, sayRead, beginsOn } from './help.js';

/** Twelve months, one line. What is done is drawn; what is not is left out. */
export function YearLine({ goal, year }) {
  const t = today(); const m = marks(goal, rows('goal_logs'), year, t); const X = (x) => (x * 1000).toFixed(1);
  return html`<svg class="goals-year" viewBox="0 0 1000 28" preserveAspectRatio="none" aria-hidden="true"><path class="goals-year__base" d="M0 27H1000" /><path class="goals-year__now" d=${`M${X(year.now)} 0V28`} />
    ${m.bars?.map((b) => html`<rect key=${b.key} class=${b.held ? 'is-held' : b.v >= 1 ? 'is-full' : ''} x=${X(b.x)} width=${Math.max(3, b.w * 1000).toFixed(1)} y=${27 - Math.max(b.v ? 5 : 1.5, b.v * 24)} height=${Math.max(b.v ? 5 : 1.5, b.v * 24)} />`)}
    ${m.line?.length > 0 && html`<path class="goals-year__line" d=${m.line.map((p, i) => `${i ? 'L' : 'M'}${X(p.x)} ${(25 - p.v * 22).toFixed(1)}`).join('')} />`}</svg>`;
}
export const Months = ({ year }) => html`<div class="goals-months" aria-hidden="true">${year.months.map((m) => html`<span key=${m.name} style=${{ '--x': m.x }}>${m.name[0]}<span>${m.name.slice(1)}</span></span>`)}</div>`;

const undone = (l) => patch('goal_logs', l.id, { undone: true });
/** One more towards a number. */
export function oneMore(g) { const d = add('goal_logs', { goal_id: g.id, on_date: today(), value: 1 }); toast(`${g.title}: ${progress(g, rows('goal_logs'), today()).line}`, { undo: d.undo }); }
/** Done once, or not done after all. */
export function flip(g) { const was = logsOf(g, rows('goal_logs')); if (was.length) { toast(`${g.title}: back on the list`, { undo: together(was.map(undone)).undo }); return; } const d = add('goal_logs', { goal_id: g.id, on_date: today(), value: 1 }); toast(`${g.title}: done`, { undo: d.undo }); }
function measured(g, value) { const had = rows('goal_logs').find((l) => l.goal_id === g.id && l.on_date === today() && !l.undone); const d = had ? patch('goal_logs', had.id, { value }) : add('goal_logs', { goal_id: g.id, on_date: today(), value }); toast(`${g.title}: ${amount(g, value)}`, { undo: d.undo }); }

function Measure({ g }) {
  const logs = logsOf(g, rows('goal_logs')); const begun = startOf(g, logs); const last = logs.at(-1)?.value ?? g.start_value ?? null; const [v, set] = useState(''); const put = (e) => { e.preventDefault(); const n = Number(String(v).replace(/[^\d.-]/g, '')); if (v === '' || !Number.isFinite(n)) return; measured(g, n); set(''); }; const given = g.start_value !== null && g.start_value !== undefined && g.starts_on && g.starts_on < (logs[0]?.on_date ?? today()); const from = fromKey(given ? g.starts_on : logs[0]?.on_date ?? today()); const pts = [...(given ? [[from, g.start_value]] : []), ...logs.map((l) => [fromKey(l.on_date), l.value])];
  const down = begun !== null && g.target < begun; const digits = Number.isInteger(last ?? 0) && Number.isInteger(g.target) ? 0 : 1; const unit = g.unit === 'pounds' ? '' : g.unit ? ` ${g.unit}` : '';
  return html`<form class="goals-entry" onSubmit=${put}><label class="field grow"><span>Today${g.unit ? `, in ${g.unit}` : ''}</span><input inputmode="decimal" value=${v} placeholder=${last === null ? '' : last.toLocaleString('en-GB', { maximumFractionDigits: 1 })} onInput=${(e) => set(e.target.value)} autocomplete="off" enterkeyhint="done" /></label><button class="btn btn--main" disabled=${v === ''}>Keep</button></form>
    ${pts.length > 1 && html`<${TimeChart} label=${g.title} series=${[{ name: g.title, tint: 'clean', points: pts }]} unit=${unit} digits=${digits} floor=${down || begun > 0 ? null : 0} from=${from} to=${Math.max(fromKey(today()), from + 30 * 864e5)} line=${{ value: g.target, label: `Aim ${amount(g, g.target)}` }} height=${200} area=${!down && !(begun > 0)} /><${AsTable} head=${['Day', g.unit ?? 'Number']} rows=${[...logs].reverse().map((l) => [say.date(l.on_date), l.value.toLocaleString('en-GB', { maximumFractionDigits: 1 })])} />`}`;
}

/** What helps with it: dates in the diary, and the screen it is about. */
function Towards({ g }) {
  const dates = g.kind === 'avoid' ? [] : datesFor(g, diary(), now()).slice(0, 3); const lead = leadOf(g); if (!dates.length && !lead) return null;
  return html`<${Section} title="Towards it"><${Schedule}>${dates.map((e) => html`<${Row} key=${e.id} icon="calendar" title=${e.title} sub=${say.near(dateKey(e.starts_at))} href=${`#/calendar?event=${encodeURIComponent(e.id)}`} />`)}${lead && html`<${Row} icon=${lead.icon} title=${lead.title} href=${lead.href} />`}<//><//>`;
}

export function GoalSheet({ g, year, onClose }) {
  const [edit, setEdit] = useState(false);
  const t = today(); const p = progress(g, rows('goal_logs'), t); const logs = logsOf(g, rows('goal_logs')); const k = g.kind === 'weekly' ? keptOf(g, p.weeks, t) : null;
  if (edit) return html`<${EditSheet} list="goals" row=${g} onClose=${() => setEdit(false)} />`;
  return html`<${Sheet} title=${g.title} onClose=${onClose}><div class="stack">
    <p class="sheet__now">${g.kind === 'avoid' ? p.line : sayGoal(g, p, rows('goal_logs'))}</p>
    ${g.kind === 'measure' ? html`<${Measure} g=${g} />` : html`<div><${Months} year=${year} /><${YearLine} goal=${g} year=${year} /></div>`}
    ${k?.of > 1 && html`<p class="t-2">Full in ${k.kept} of the last ${k.of} weeks.</p>`}${g.note && html`<p>${g.note}</p>`}
    ${g.kind === 'avoid' && html`<div><${Button} small onClick=${() => { const d = add('goal_logs', { goal_id: g.id, on_date: t, value: 1 }); toast('Noted. Tomorrow is a clear day again.', { undo: d.undo }); }}>It happened today<//></div>`}
    <${Towards} g=${g} />
    ${logs.length > 0 && g.kind !== 'measure' && html`<${Section} title=${g.kind === 'avoid' ? 'When it happened' : 'Lately'}><${Schedule}>${[...logs].reverse().slice(0, 6).map((l) => html`<${Row} key=${l.id} title=${say.near(l.on_date)} sub=${g.kind === 'count' && l.value > 1 ? amount(g, l.value) : null} end=${html`<${Button} kind="quiet" icon="close" label=${`Take ${say.near(l.on_date)} off`} onClick=${() => { const d = undone(l); toast(`${say.near(l.on_date)} taken off`, { undo: d.undo }); }} />`} />`)}<//><//>`}
    <div class="flow"><${Button} icon="edit" onClick=${() => setEdit(true)}>Change it<//><${Button} kind="quiet" icon="bin" onClick=${() => { const d = close('goals', g.id); toast(`${g.title}: let go`, { undo: d.undo }); onClose(); }}>Let this one go<//></div>
  </div><//>`;
}

const TURN = ['weekly', 'count', 'once', 'avoid']; const TARGET = { weekly: 3, count: 12, once: 1, avoid: 90 };
/** Paste the whole list. Each line says how it was read; a tap changes it. */
export function Paste({ onClose }) {
  const [text, setText] = useState(''); const [turned, turn] = useState({}); const list = readList(text).map((g) => (turned[g.title] ? { ...g, kind: turned[g.title], target: g.kind === turned[g.title] ? g.target : TARGET[turned[g.title]], unit: null } : g)); const t = today(); const from = beginsOn(t);
  const put = () => { const n = rows('goals').length; const done = list.map((g, i) => add('goals', { owner: viewer(), private: true, year: +from.slice(0, 4), starts_on: from, sort: Math.min(9999, n + i), start_value: null, unit: null, ...g })); toast(`${list.length} ${list.length === 1 ? 'goal' : 'goals'} kept. Only you can see them.`, together(done)); onClose(); };
  return html`<${Sheet} title="Paste a list" onClose=${onClose} wide><div class="stack"><label class="field"><span>One to a line</span><textarea rows="7" value=${text} onInput=${(e) => setText(e.target.value)} placeholder=${'Swim twice a week\nRead 12 books\nSave \u00a32,000\nStop buying lunch\nSort the photos'}></textarea></label>
    ${list.length > 0 && html`<${Schedule} label="How it was read">${list.map((g, i) => html`<${Row} key=${i} title=${g.title} end=${html`<${Button} small label=${`${g.title}: ${sayRead(g)}. Change`} onClick=${() => turn({ ...turned, [g.title]: TURN[(TURN.indexOf(g.kind) + 1) % TURN.length] })}>${sayRead(g)}<${Icon} name="rotate" /><//>`} />`)}<//>${from !== t && html`<p class="t-2">These begin on 1 January. Anything to do once can be ticked before then.</p>`}<div><${Button} kind="main" icon="check" onClick=${put}>Keep ${list.length}<//></div>`}</div><//>`;
}
