// share.js - who looks after what, one line each. Changing one is a tap.
import { html } from '../../vendor/ui.js';
import { Sheet, Schedule, Row, Segmented, say as toast } from '../../ui/kit.js';
import { setQuery } from '../../shell/router.js';
import { rows, patch, together } from '../../data/store.js';
import { members, person } from '../../data/session.js';
import { keeperOf, handOver } from './help.js';
import { sayEvery } from '../../domain/chores.js';

const Whose = ({ label, value, onChange }) => html`<${Segmented} label=${`Who looks after ${label}`} value=${value ?? 'none'} onChange=${(v) => onChange(v === 'none' ? null : v)} options=${[...members.value.map((m) => ({ id: m.id, label: m.initials ?? m.name })), { id: 'none', label: 'Either' }]} />`;
const said = (label, to) => (to ? `${label}: ${person(to)?.name}` : `${label}: either of you`);
export function give(item, to) { const done = handOver(item.key, to, members.value).map((c) => patch('people', c.id, { looks_after: c.looks_after })); toast(said(item.label, to), together(done)); }
export function giveJob(c, to) { const d = patch('chores', c.id, { assigned_to: to }); toast(said(c.title, to), { undo: d.undo }); }

export function ShareOut({ all, tab }) {
  const tabs = [...all, { id: 'jobs', title: 'Jobs', items: [] }]; const g = tabs.find((t) => t.id === tab) ?? tabs[0]; const jobs = rows('chores').filter((c) => c.status === 'active').sort((a, b) => a.every_days - b.every_days);
  return html`<${Sheet} title="Who looks after what" wide onClose=${() => setQuery({ share: null })}><div class="stack"><div><${Segmented} label="What" value=${g.id} onChange=${(t) => setQuery({ share: t })} options=${tabs.map((t) => ({ id: t.id, label: t.title }))} /></div>
    <${Schedule}>${g.id === 'jobs' ? jobs.map((c) => html`<${Row} key=${c.id} title=${c.title} sub=${`${sayEvery(c.every_days)[0].toUpperCase()}${sayEvery(c.every_days).slice(1)}, ${c.minutes} min`} end=${html`<${Whose} label=${c.title.toLowerCase()} value=${c.assigned_to} onChange=${(to) => giveJob(c, to)} />`} />`) : g.items.map((i) => html`<${Row} key=${i.key} title=${i.label} end=${html`<${Whose} label=${i.label.toLowerCase()} value=${keeperOf(i.key, members.value)} onChange=${(to) => give(i, to)} />`} />`)}<//></div><//>`;
}
