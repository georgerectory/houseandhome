// record.js - the record behind the sums: what was decided, what was
// said, every figure and where it came from, what changed, and the
// rules. Read only; each is written in conversation.
import { html, useState } from '../../vendor/ui.js';
import { Section, Schedule, Row, Seek, Chip } from '../../ui/kit.js';
import { setQuery } from '../../shell/router.js';
import { decisionGroups, signalGroups, changeRows } from '../../engine/road-ahead/page/record.js';
import { variableGroups, showFigure, unitOf } from '../../engine/road-ahead/page/figures.js';
import { Fold, howSure } from '../../home/plans/which-house.js';
import { day, named, plural, ruleWords } from './help.js';

const FIRM = { open: 'Still open', lean: 'Leaning', locked: 'Settled' };
const facts = (l) => l.filter((f) => f[1]).map(([name, v]) => html`<p key=${name}><b>${name}</b> ${v}</p>`);
export function Decisions({ w, today }) {
  const g = decisionGroups(w.data.decisions); if (!g.total) return html`<p class="empty">Nothing has been decided yet.</p>`; const title = Object.fromEntries(w.data.decisions.map((d) => [d.code, d.decided]));
  const One = (d) => html`<${Fold} key=${d.code} title=${d.title} sub=${d.decided ?? 'No answer yet'} end=${d.firmness === 'lean' && html`<${Chip}>${FIRM[d.firmness]}<//>`}><div class="road-why">${facts([['Why.', d.rationale], ['Look again if:', d.reopen_if], ['Before this:', (d.supersedes ?? []).map((c) => title[c]).filter(Boolean).join('; ')], [d.door === 'one-way' ? 'Hard to undo.' : null, d.door === 'one-way' ? ' ' : null], ['Decided', [d.decided_on && day(d.decided_on, today), d.source].filter(Boolean).join('. ')], ['', d.code]])}</div><//>`;
  return html`${g.open.length > 0 && html`<${Section} title="Still open" side=${g.open.length}><div class="road-folds" role="list">${g.open.map(One)}</div><//>`}${g.topics.map((t) => { const rows = t.rows.filter((d) => d.firmness !== 'open'); return rows.length ? html`<${Section} title=${t.topic} key=${t.topic}><div class="road-folds" role="list">${rows.map(One)}</div><//>` : null; })}`;
}
export function Words({ w, today }) {
  const groups = signalGroups(w.data.signals); if (!groups.length) return html`<p class="empty">Nothing you have said about houses is written down yet.</p>`; const NAMES = { signal: 'What you said', pattern: 'What it adds up to', reaction: 'What you made of each house' }; const house = (s) => s.links?.find((l) => l.type === 'listing')?.code;
  return groups.map((g) => html`<${Section} key=${g.kind} title=${NAMES[g.kind] ?? g.label}>${g.rows.map((s) => { const x = house(s) && w.of(house(s)); return html`<blockquote class="road-quote" key=${s.code}>${s.words}<footer>${[x && x.row.name, s.rating, s.said_on && day(s.said_on, today), s.implies && `Taken to mean: ${s.implies.charAt(0).toLowerCase()}${s.implies.slice(1)}`, g.kind === 'signal' && !s.is_reflected && 'Not in the sums yet'].filter(Boolean).join('. ')}</footer></blockquote>`; })}<//>`);
}
export function Figures({ w, q, today }) {
  const words = q.q ?? ''; const want = words.toLowerCase().split(/\s+/).filter(Boolean); const groups = variableGroups(w.data.variables, w.data.changes); if (!groups.length) return html`<p class="empty">No figures are written down yet.</p>`;
  const hit = (v) => want.every((x) => `${v.key} ${v.label ?? ''} ${v.source ?? ''}`.toLowerCase().includes(x)); const sure = w.data.variables.length - groups.reduce((a, g) => a + g.unconfirmed, 0);
  const One = (v) => html`<div class="road-var" key=${v.key} role="listitem"><span><b>${named(v.label ?? v.key)}</b><small>${[howSure(v.confidence), v.range && `could be ${v.range}`, v.source, v.changed && `changed ${day(v.changed.changed_at, today)}`].filter(Boolean).join('. ')}</small><small class="road-var__key">${v.key}</small></span><b class="road-var__now">${v.shown === '\u2014' ? 'Not known' : v.shown}</b></div>`;
  return html`<${Seek} value=${words} label="Find a figure" onInput=${(v) => setQuery({ q: v })} /><p class="t-s t-2 gap-t">${sure} of ${w.data.variables.length} are confirmed.</p>${want.length ? html`<div role="list" class="gap-t">${groups.flatMap((g) => g.rows.filter(hit)).map(One)}</div>${!groups.some((g) => g.rows.some(hit)) && html`<p class="empty">Nothing found for "${words}".</p>`}` : html`<div class="road-folds gap-t" role="list">${groups.map((g) => html`<${Fold} key=${g.key} title=${g.name} sub=${g.unconfirmed ? `${g.unconfirmed} of ${g.rows.length} not confirmed` : 'All confirmed'} end=${g.rows.length}><div role="list">${g.rows.map(One)}</div><//>`)}</div>`}`;
}
const MANY = 20;
export function Changes({ w, today }) {
  const [all, set] = useState(false); const rows = changeRows(w.data.changes, w.data.variables); if (!rows.length) return html`<p class="empty">Nothing has changed since it was set up.</p>`;
  return html`<${Section} title="What changed" side=${plural(rows.length, 'change')}><${Schedule}>${(all ? rows : rows.slice(0, MANY)).map((c) => html`<${Row} key=${`${c.code}${c.field}${c.changed_at}`} title=${`${named(c.label ?? c.code)}${c.what === 'Value' ? '' : `: ${c.what.toLowerCase()}`}`} sub=${html`${c.was === '\u2014' ? 'Not set' : c.was} to <b>${c.now === '\u2014' ? 'not set' : c.now}</b>. ${c.why}`} end=${html`<small class="nowrap">${day(c.on, today)}</small>`} />`)}<//>${rows.length > MANY && html`<p class="gap-t"><button type="button" class="btn btn--small" onClick=${() => set(!all)}>${all ? 'Show fewer' : `Show all ${rows.length}`}</button></p>`}<//>`;
}
export function Rules({ w }) {
  const P = w.base.P; const say = (r) => { const key = r.params?.[0]; const v = key ? P[key] : null; return ruleWords({ rule: r.rule, value: v }) + (key && /this many/.test(r.rule) === false && v != null ? `: ${showFigure(v, unitOf(key))}` : ''); };
  const Set = ({ title, rows, note }) => rows.length > 0 && html`<${Section} title=${title} note=${note}><ul class="road-points">${rows.map((r) => html`<li key=${r.code}>${say(r)}</li>`)}</ul><//>`;
  return html`${w.data.rules.length ? html`<${Set} title="Never" note="A house that breaks one of these is out." rows=${w.data.rules.filter((r) => r.severity === 'block')} /><${Set} title="Unless there is a good reason" rows=${w.data.rules.filter((r) => r.severity !== 'block')} />` : html`<p class="empty">No rules are written down yet.</p>`}`;
}
