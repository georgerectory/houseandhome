// one.js - one record, or one login. A login has no place for a password.
import { html, useState } from '../../vendor/ui.js';
import { Page, Section, Schedule, Row, Button, Meter, State, say as toast } from '../../ui/kit.js';
import { KIND_ICON } from '../../ui/icons.js';
import { say } from '../../shell/words.js';
import { go, link } from '../../shell/router.js';
import { patch, close, today } from '../../data/store.js';

import { home, pretend, roomName, stateOf } from '../../home/runtime.js';
import { open } from '../../home/control.js';
import { EditSheet, mayEdit } from '../../home/edit.js';
import { describe } from '../../kernel/capabilities.js';
import { split, kindOf, left, used, renews, renewal, roomNamed, groupOf, SOON } from './help.js';

const ICON = { where: 'eye', papers: 'records', cover: 'handbook' };
/** One record in a list, with its answer showing when it is short. */
export const RecordRow = ({ r }) => { const { name, answer } = split(r.title); const sub = answer ?? (r.ends_on ? `${kindOf(r)} until ${say.date(r.ends_on)}` : r.notes ?? (kindOf(r) === name ? null : kindOf(r))); return html`<${Row} icon=${ICON[groupOf(r)]} title=${name} sub=${sub || null} href=${link('records', r.id)} />`; };

/** The house on the screen, unless it is an invented one and the records are real. */
const ours = () => (pretend.value ? null : home.value);
const BACK = { href: '#/records', label: 'Records' };
const Change = ({ list, row }) => { const [edit, setEdit] = useState(false); return mayEdit() && html`<${Button} icon="edit" onClick=${() => setEdit(true)}>Change<//>${edit && html`<${EditSheet} list=${list} row=${row} onClose=${() => setEdit(false)} />`}`; };
const gone = (table, id, name) => { const d = close(table, id); toast(`${name}: put away`, { undo: d.undo }); go('/records'); };
const Away = ({ onClick }) => html`<div class="gap-t"><${Button} kind="quiet" icon="bin" onClick=${onClick}>Not needed any more<//></div>`;
const long = (n) => (n < 0 ? 'Ended' : n < 21 ? `${n} ${n === 1 ? 'day' : 'days'} left` : n < 90 ? `${Math.round(n / 7)} weeks left` : n < 700 ? `${Math.round(n / 30.4)} months left` : `${(n / 365.25).toFixed(1).replace('.0', '')} years left`);

export function Record({ r, all }) {
  const t = today(); const { name, answer } = split(r.title); const n = left(r, t); const v = used(r, t); const h = ours();
  const device = r.device && h?.house.devices.find((d) => d.id === r.device || d.kind === r.device); const room = h && (roomNamed(`${answer ?? ''} ${r.notes ?? ''}`, h.building.rooms) ?? (device ? h.building.rooms.find((x) => x.id === device.room) : null)); const others = r.device ? all.filter((x) => x.id !== r.id && x.device === r.device) : [];
  const renew = () => { const c = renewal(r); const d = patch('records', r.id, c); toast(`${name}: good until ${say.date(c.ends_on)}`, { undo: d.undo }); };
  return html`<${Page} title=${name} lede=${groupOf(r) === 'where' || kindOf(r) === name ? null : kindOf(r)} back=${BACK} acts=${html`<${Change} list="records" row=${r} />`}>
    ${answer && html`<p class="records-answer">${answer}</p>`}
    ${r.ends_on && html`<div class="records-life"><p class="records-answer">${long(n)}</p>${v === null ? html`<p class="t-2">${n < 0 ? 'It ended' : 'Until'} ${say.day(r.ends_on, true)}</p>` : html`<${Meter} value=${v} label=${`${Math.round(v * 100)}% of its time gone`} /><div class="records-life__ends"><span>${say.date(r.starts_on)}</span><span>${say.day(r.ends_on, true)}</span></div>`}
      ${renews(r) && n <= SOON && html`<div><${Button} icon="check" onClick=${renew}>Renewed for a year<//></div>`}</div>`}
    <${Schedule}>${r.notes && html`<${Row} icon="handbook" title=${r.notes} />`}
      ${r.url && /^https:\/\//.test(r.url) && html`<div class="row" role="listitem"><span class="row__lead"></span><span class="row__body"><a class="row__open row__title" href=${r.url} target="_blank" rel="noreferrer noopener">Open it</a><span class="row__sub">${new URL(r.url).hostname}</span></span></div>`}
      ${device && html`<${Row} icon=${KIND_ICON[device.kind] ?? 'link'} title=${device.name} sub=${device.status === 'in_use' ? `${roomName(device.room)}. ${describe(device, stateOf(device.id))}` : roomName(device.room)} onOpen=${() => open(device.id)} end=${html`<${State} is=${device.status !== 'in_use' ? 'planned' : device.source === 'simulated' ? 'simulated' : 'live'} />`} />`}
      ${room && html`<${Row} icon="house" title=${room.name} sub="On the drawing" href=${`#/house?room=${encodeURIComponent(room.id)}`} />`}<//>
    ${others.length > 0 && html`<${Section} title="Also kept"><${Schedule}>${others.map((x) => html`<${RecordRow} key=${x.id} r=${x} />`)}<//><//>`}
    <${Away} onClick=${() => gone('records', r.id, name)} /><//>`;
}

export function Login({ l }) {
  const t = today(); const check = () => { const d = patch('logins', l.id, { reviewed_on: t }); toast(`${l.service}: checked`, { undo: d.undo }); };
  return html`<${Page} title=${l.service} lede=${l.category} back=${BACK} acts=${html`<${Change} list="logins" row=${l} />`}><${Schedule}>
    <${Row} icon="people" title=${l.notes ?? 'Not written down'} sub="Signs in as" />
    <${Row} icon="key" title=${l.where_kept ?? 'Not written down'} sub="Where the password is. It is never kept here" />
    <${Row} icon="lock" title=${l.two_step === true ? 'A second step is on' : l.two_step === false ? 'No second step' : 'Second step not known'} sub=${l.two_step === false ? 'Worth turning on in the account' : null} />
    <${Row} icon="calendar" title=${l.reviewed_on ? `Checked ${say.date(l.reviewed_on)}` : 'Never checked'} end=${l.reviewed_on === t ? null : html`<${Button} small icon="check" onClick=${check}>Still right<//>`} /><//>
    <${Away} onClick=${() => gone('logins', l.id, l.service)} /><//>`;
}
