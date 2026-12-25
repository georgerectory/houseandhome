// bills.js - what the year costs, what is coming, and what could cost less.
import { addDays, daysBetween } from '../kernel/time.js';

export const PER_YEAR = { weekly: 52, monthly: 12, quarterly: 4, biannual: 2, annual: 1, one_off: 0, variable: 12 };
export const yearly = (b) => (b.amount ?? 0) * PER_YEAR[b.cadence ?? 'monthly'];
export const totals = (bills) => { const y = bills.filter((b) => b.is_active !== false && b.amount !== null).reduce((a, b) => a + yearly(b), 0); return { year: y, month: y / 12, day: y / 365, unknown: bills.filter((b) => b.is_active !== false && (b.amount === null || b.amount === undefined)).length }; };

/** Only these may be stated as fact. */
export const sure = (b) => ['confirmed', 'actual', 'quoted'].includes(b.confidence);
export const live = (bills) => bills.filter((b) => b.is_active !== false);
/** { sure, unsure }, each with month, year and how many bills. */
export function splitTotals(bills) { const part = (l) => ({ ...totals(l), n: l.length }); const l = live(bills); return { sure: part(l.filter(sure)), unsure: part(l.filter((b) => !sure(b))) }; }

const step = (key, cadence) => { const [y, m, d] = key.split('-').map(Number); const add = { monthly: 1, variable: 1, quarterly: 3, biannual: 6, annual: 12 }[cadence]; if (cadence === 'weekly') return addDays(key, 7); if (!add) return null; const t = new Date(Date.UTC(y, m - 1 + add, 1)); const last = new Date(Date.UTC(t.getUTCFullYear(), t.getUTCMonth() + 1, 0)).getUTCDate(); return `${t.getUTCFullYear()}-${String(t.getUTCMonth() + 1).padStart(2, '0')}-${String(Math.min(d, last)).padStart(2, '0')}`; };
/** Each payment due in the next `days`, in order. */
export function coming(bills, today, days = 30) {
  const out = []; for (const b of bills) { if (b.is_active === false || !b.next_due_on) continue; let k = b.next_due_on; let guard = 0; while (k && k < today && guard++ < 400) k = step(k, b.cadence); while (k && daysBetween(today, k) <= days && !(b.ends_on && k > b.ends_on) && guard++ < 400) { out.push({ bill: b, on: k, days: daysBetween(today, k) }); k = step(k, b.cadence); } }
  return out.sort((a, b) => (a.on < b.on ? -1 : 1));
}

/** Suggestions worth a phone call, biggest first. Each says its sum. */
export function savings({ bills, energy = null, tariff = null, today }) {
  const out = [];
  for (const b of bills) {
    if (b.is_active === false || !b.amount) continue; const y = yearly(b);
    if (b.deal_ends_on && daysBetween(today, b.deal_ends_on) <= 45 && daysBetween(today, b.deal_ends_on) >= -400) out.push({ id: `end-${b.id}`, title: `${b.name}: deal ${daysBetween(today, b.deal_ends_on) < 0 ? 'has ended' : `ends in ${daysBetween(today, b.deal_ends_on)} days`}`, why: 'Out of contract is usually the dearest price.', about: Math.round(y * 0.2), assumed: 'about a fifth off for switching' });
    if (b.last_used_on && daysBetween(b.last_used_on, today) > 60) out.push({ id: `idle-${b.id}`, title: `${b.name}: not used for ${Math.round(daysBetween(b.last_used_on, today) / 30)} months`, why: 'Stop it, or start using it.', about: Math.round(y), assumed: 'the whole of it' });
    if (b.previous_amount && b.amount > b.previous_amount * 1.05) out.push({ id: `rise-${b.id}`, title: `${b.name}: up ${Math.round((b.amount / b.previous_amount - 1) * 100)}%`, why: `Was \u00a3${b.previous_amount.toFixed(2)}.`, about: Math.round((b.amount - b.previous_amount) * PER_YEAR[b.cadence]), assumed: 'back to the old price' });
  }
  if (energy && tariff) {
    if (energy.alwaysOn > 0.15) out.push({ id: 'always-on', title: `Always on: ${Math.round(energy.alwaysOn * 1000)} W, day and night`, why: `Costs \u00a3${Math.round(energy.alwaysOn * 8760 * tariff.electricity.unit)} a year. The biggest: ${energy.alwaysOnTop}.`, about: Math.round(energy.alwaysOn * 0.25 * 8760 * tariff.electricity.unit), assumed: 'a quarter of it off' });
    if (energy.gasYear) out.push({ id: 'degree', title: 'One degree cooler', why: 'Every radiator, all winter.', about: Math.round(energy.gasYear * 0.08 * tariff.gas.unit), assumed: '8% less gas per degree' });
  }
  return out.filter((s) => s.about >= 5).sort((a, b) => b.about - a.about);
}
