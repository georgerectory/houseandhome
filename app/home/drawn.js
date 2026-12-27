// drawn.js - the household's own house before it has a computer: its
// drawing, and the register of what is fitted, with nothing to say what
// any of it is doing. Same shape as the simulator and the hub give, so no
// screen knows which; what is not known stays unknown.
import { composeBuilding } from '../engine/building.js';
import { createHouse } from '../kernel/house.js';
import { walkGraph } from '../kernel/places.js';
import { KINDS } from '../kernel/capabilities.js';
import { now } from '../data/now.js';

/** own: { name, drawing: { property, stage, variant }, place, devices }. */
export function drawnHouse(own, tariff = {}) {
  const building = composeBuilding(own.drawing.property, own.drawing.stage, own.drawing.variant ?? null); if (!building?.rooms?.length) throw new Error('The drawing of the house has no rooms in it.');
  const devices = (own.devices ?? []).filter((d) => KINDS[d.kind]).map(({ key, facts, ...d }) => ({ ...(facts ?? {}), ...d, id: key, source: 'drawing' }));
  const house = createHouse({ rooms: building.rooms, devices, rules: [], scenes: [], people: () => [], place: own.place ?? undefined, now });
  house.use('drawing', { apply() { throw new Error('Nothing here is linked yet. That needs the house\'s own computer.'); } });
  const graph = walkGraph(building);
  return { name: own.name, building, house, graph, tariff, feed: 'drawing', sim: { house, graph, time: now, weather: () => null, faults: new Set(), folk: null, catchUp: () => 1, runTo: () => house.expire() } };
}
