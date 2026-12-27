// device-row.js - one device in a list: what it is, what it is doing, and
// its switch.
import { html } from '../../vendor/ui.js';
import { Row, State } from '../../ui/kit.js';
import { KIND_ICON } from '../../ui/icons.js';
import { stateOf, roomName, unlinked } from '../../home/runtime.js';
import { open } from '../../home/control.js';
import { Flick, flicks } from '../../home/ready.js';
import { tintOf, describe, isActive } from '../../kernel/capabilities.js';
import { under } from './common.js';

/** Not there yet, or there with nothing to answer for it. */
export const Off = ({ d }) => html`<${State} is="planned">${d.status === 'in_use' ? 'Not linked' : null}<//>`;
export function DeviceRow({ d, where }) {
  const s = stateOf(d.id); const off = d.status !== 'in_use' || unlinked.value; const on = !off && d.kind !== 'blind' && isActive(d, s); const room = where ? roomName(d.room ?? 'outside') : null;
  return html`<${Row} icon=${KIND_ICON[d.kind] ?? 'info'} tint=${on ? tintOf(d.kind) : null} title=${d.name} off=${off} sub=${under(d.name, room, off ? null : describe(d, s))} onOpen=${() => open(d.id)} end=${off ? html`<${Off} d=${d} />` : flicks(d) && html`<${Flick} d=${d} />`} />`;
}
