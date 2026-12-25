// help.js - finding a person, reaching them, and who looks after what.
import { purpose } from '../../kernel/places.js';

const open = (p) => p.status !== 'closed';
export const groupOf = (p) => (p.kind === 'member' ? 'members' : p.trade ? 'trades' : 'friends');
/** Every word typed has to be somewhere in what is known about them. */
export function findPeople(people, q) {
  const w = q.toLowerCase().split(/\s+/).filter(Boolean);
  return people.filter((p) => { if (!open(p)) return false; const hay = [p.name, p.relation, p.notes, p.address, p.email, (p.phone ?? '').replace(/\s/g, ''), p.phone].filter(Boolean).join(' ').toLowerCase(); return w.every((k) => hay.includes(k)); }).sort((a, b) => a.name.localeCompare(b.name));
}
const dial = (n) => n.replace(/[^\d+]/g, '');
/** Every way to reach somebody that is actually known. */
export function ways(p) {
  return [p.phone && { id: 'call', label: 'Call', icon: 'phone', href: `tel:${dial(p.phone)}` }, p.phone && /^(\+44|0)7/.test(dial(p.phone)) && { id: 'text', label: 'Text', icon: 'text', href: `sms:${dial(p.phone)}` },
    p.email && { id: 'email', label: 'Email', icon: 'mail', href: `mailto:${encodeURIComponent(p.email).replace('%40', '@')}` }, p.address && { id: 'map', label: 'Map', icon: 'road', href: `https://maps.apple.com/?q=${encodeURIComponent(p.address)}`, away: true }].filter(Boolean);
}

/** What a trade has done here: any date that names them. */
export function workBy(p, events) {
  const name = p.name.toLowerCase(); return events.filter((e) => e.status !== 'cancelled' && (e.people?.includes(p.id) || `${e.title} ${e.notes ?? ''}`.toLowerCase().includes(name))).sort((a, b) => b.starts_at - a.starts_at);
}

// Who looks after what. A room is a purpose, not one house's room, and a
// machine is a kind, so all of it moves house with the household. Jobs
// are kept on the job itself.
const ROOMS = { kitchen: 'Kitchen', living: 'Living room', dining: 'Dining room', hall: 'Hall', bathroom: 'Bathroom', ensuite: 'En-suite', wc: 'Downstairs loo', bedroom: 'Bedrooms', office: 'Study', utility: 'Utility', store: 'Store' };
const MACHINES = { boiler: 'Boiler', router: 'Network', washer: 'Washing machine', dishwasher: 'Dishwasher', fridge: 'Fridge-freezer', oven: 'Oven', coffee: 'Coffee machine', vacuum: 'Robot vacuum', purifier: 'Air purifiers', camera: 'Cameras', nas: 'File store', solar: 'Solar panels', charger: 'Car charger' };
const LISTS = { shopping: 'Shopping', meals: 'Meals', bills: 'Bills', cards: 'Cards and presents', calendar: 'Calendar', papers: 'Papers', car: 'The car' };
const pick = (kind, names, only) => Object.entries(names).filter(([id]) => !only || only.has(id)).map(([id, label]) => ({ key: `${kind}:${id}`, label }));
/** [{ id, title, icon, items: [{ key, label }] }] for this house. */
export function duties(building, devices) {
  const rooms = building ? new Set([...building.rooms.map(purpose)]) : null; const kinds = devices?.length ? new Set(devices.filter((d) => d.status === 'in_use').map((d) => d.kind)) : null;
  return [{ id: 'rooms', title: 'Rooms', icon: 'door', items: [...pick('room', ROOMS, rooms), { key: 'room:garden', label: 'Garden' }] }, { id: 'machines', title: 'Machines', icon: 'appliances', items: pick('device', MACHINES, kinds) }, { id: 'lists', title: 'Lists', icon: 'household', items: pick('list', LISTS) }];
}
export const keeperOf = (key, members) => members.find((m) => m.looks_after?.includes(key))?.id ?? null;
/** The changes that hand one thing to somebody, or to nobody. */
export function handOver(key, to, members) {
  return members.flatMap((m) => { const has = m.looks_after?.includes(key) ?? false; const should = m.id === to; if (has === should) return []; return [{ id: m.id, looks_after: should ? [...(m.looks_after ?? []), key] : m.looks_after.filter((k) => k !== key) }]; });
}
