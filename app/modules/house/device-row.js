// device-row.js - one device in a list: what it is, what it is doing, and
// its switch.
import { html } from '../../vendor/ui.js';
import { Row } from '../../ui/kit.js';
import { KIND_ICON } from '../../ui/icons.js';
import { stateOf, roomName } from '../../home/runtime.js';
import { open } from '../../home/control.js';
import { Flick, flicks } from '../../home/ready.js';
import { tintOf, describe, isActive } from '../../kernel/capabilities.js';

export const DeviceRow = ({ d, where }) => { const s = stateOf(d.id); const off = d.status !== 'in_use'; const on = !off && d.kind !== 'blind' && isActive(d, s); return html`<${Row} icon=${KIND_ICON[d.kind] ?? 'info'} tint=${on ? tintOf(d.kind) : null} title=${d.name} off=${off} sub=${off ? 'Not fitted' : `${where ? `${roomName(d.room ?? 'outside')}. ` : ''}${describe(d, s)}`} onOpen=${() => open(d.id)} end=${flicks(d) && html`<${Flick} d=${d} />`} />`; };
