// record.js - the household's record, from every place that keeps some of
// it: daily totals the house left in the database, what the running house
// remembers since, meters somebody read, payments, jobs and dinners.
import { rows, today } from '../data/store.js';
import { outgoings, shared } from '../data/mine.js';
import { home, caught, minute, pretend, unlinked } from './runtime.js';
import { book } from '../domain/measures.js';
import { dayLine } from '../domain/energy.js';
import { addDays } from '../kernel/time.js';

const lived = new Map(); let whose = null;
/** Every day known. What the database holds is a finished day and wins;
 *  an invented house adds nothing to a real household's record. */
export function dayRows() {
  const have = rows('days'); const h = home.value; if (!h || caught.value < 1 || pretend.value || unlinked.value) return have; if (whose !== h.house) { whose = h.house; lived.clear(); }
  const t = today(); const known = new Set(have.map((d) => d.on_date)); const keys = [...h.house.history.daily('kwh').keys(), ...h.house.history.daily('gas').keys(), ...h.house.history.daily('litres').keys()]; const out = [...have];
  for (const key of [...new Set(keys)].sort()) { if (known.has(key) || key > t) continue; if (key < addDays(t, -1) && lived.has(key)) { out.push(lived.get(key)); continue; } const d = dayLine(h.house, h.building.rooms.filter((r) => r.id !== 'outside' && !r.outside).map((r) => r.id), key); lived.set(key, d); out.push(d); }
  return out;
}
/** The whole of it, for the Data screen and anybody who asks the same. */
export function record() { void minute.value; return book({ days: dayRows(), readings: rows('readings'), rates: rows('rates'), money: outgoings(), logs: shared() ? [] : rows('chore_logs'), cooked: rows('meals') }, today()); }
