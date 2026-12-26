// roadmap-export.js - the board as a file.
//
// Export what is on SCREEN, not the whole table: an export that ignores
// the current filters is a different document to the one the person is
// looking at, and the difference is invisible once it has left the
// system.
//
// One column list feeds both formats, so CSV and JSON can never drift
// into describing different things.

import { themeLabel, bandLabel, endBandLabel, barKids, stepsOf, colStart, colEnd, roomOf } from './roadmap-model.js';

const COLUMNS = [
  ['priority', 'Priority'], ['title', 'Title'], ['kind', 'Kind'],
  ['room_name', 'Room'], ['trade', 'Trade'], ['theme', 'Intent'],
  ['benefit_type', 'Benefit'], ['horizon', 'When'], ['status', 'Status'],
  ['cost_best', 'Cost low'], ['cost_expected', 'Cost expected'],
  ['cost_worst', 'Cost high'], ['cost_confidence', 'Cost confidence'],
  ['allocated_balance', 'Saved so far'],
  ['duration_min_minutes', 'Minutes low'], ['duration_max_minutes', 'Minutes high'],
  ['min_session_minutes', 'Shortest session, minutes'],
  ['physical_demand', 'Physical demand'], ['posture', 'Posture'], ['setting', 'Setting'],
  ['needs_daylight', 'Needs daylight'], ['house_benefit', 'What it buys the house'],
];
/** Work with no room is on the whole house, in a file as on the screen. */
const cell = (i, f) => (f === 'room_name' ? (i.level === 'project' ? i.room_name : roomOf(i)) : i[f]) ?? null;

export const EXPORT_COLUMNS = COLUMNS;

/** A cell is quoted only when it has to be, so the file stays readable
 *  by eye as well as by a spreadsheet. */
const csvCell = (v) => {
  if (v == null) return '';
  const s = Array.isArray(v) ? v.join('; ') : String(v);
  return /[",\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
};

export function toCSV(items) {
  const head = COLUMNS.map(([, label]) => csvCell(label)).join(',');
  const rows = items.map((i) => COLUMNS.map(([f]) => csvCell(cell(i, f))).join(','));
  return [head, ...rows].join('\n');
}

export function toJSON(items) {
  return JSON.stringify(
    items.map((i) => Object.fromEntries(COLUMNS.map(([f]) => [f, cell(i, f)]))),
    null, 2);
}

/** The same item as data, for handing to a person or another tool. Blank
 *  fields are dropped so the file stays readable. */
export function itemExport(item, ctx) {
  const out = {
    title: item.title,
    summary: item.summary,
    details: item.details,
    kind: item.kind,
    level: item.level,
    room: cell(item, 'room_name'),
    trade: item.trade,
    also_touches: (item.associated_trades ?? []).length ? item.associated_trades : null,
    intent: themeLabel(item, ctx),
    status: item.status,
    board_placement: colEnd(item) > colStart(item)
      ? `${bandLabel(item)} through ${endBandLabel(item)}` : bandLabel(item),
    priority: item.priority,
    priority_score: item.priority_score,
    priority_explain: item.priority_explain,
    benefit_type: item.benefit_type,
    house_benefit: item.house_benefit,
    benefit_status: item.benefit_status,
    cost_best: item.cost_best,
    cost_expected: item.cost_expected,
    cost_worst: item.cost_worst,
    cost_confidence: item.cost_confidence,
    allocated_balance: item.allocated_balance,
    duration_min_minutes: item.duration_min_minutes,
    duration_max_minutes: item.duration_max_minutes,
    min_session_minutes: item.min_session_minutes,
    materials_ready: item.materials_ready,
    needs_daylight: item.needs_daylight || null,
    tools_required: (item.tools_required ?? []).length ? item.tools_required : null,
    setting: item.setting,
    physical_demand: item.physical_demand,
    posture: (item.posture ?? []).length ? item.posture : null,
    weather_needs: (item.weather_needs ?? []).length ? item.weather_needs : null,
    season_window: (item.season_window ?? []).length ? item.season_window : null,
    resolution: item.resolution,
    jobs: barKids(item, ctx).map((k) => ({ title: k.title, status: k.status })),
    steps: stepsOf(item, ctx).map((k) => ({ title: k.title, status: k.status })),
  };
  return Object.fromEntries(Object.entries(out).filter(([, v]) =>
    v != null && v !== '' && !(Array.isArray(v) && !v.length)));
}
