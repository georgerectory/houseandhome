// What leaves the system: one job as data, and the board as a file.
// Provenance goes with a figure, or it is lost the moment it is shared.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { context, markRecency } from '../../app/engine/roadmap-model.js';
import { itemExport, toCSV, toJSON, EXPORT_COLUMNS } from '../../app/engine/roadmap-export.js';

const THEMES = [{ key: 'make_safe', label: 'Make safe', sort_order: 10 }];

const item = (o = {}) => ({
  id: o.id ?? 'a1', title: 'Fit smoke and CO alarms', kind: 'improvement',
  level: 'job', status: 'planned', horizon: 'now', priority: 3,
  room_name: 'Hallway', trade: 'electrical', theme: 'make_safe',
  associated_trades: [], tools_required: [], posture: [], weather_needs: [],
  season_window: [], ...o,
});
const build = (items) => {
  markRecency(items, Date.now());
  return context({ items, themes: THEMES });
};

// --- Item export -----------------------------------------------------

test('an exported item drops blanks, so the file stays readable', () => {
  const i = item({ cost_expected: 65, summary: '', tools_required: [] });
  const out = itemExport(i, build([i]));
  assert.equal(out.title, 'Fit smoke and CO alarms');
  assert.equal(out.cost_expected, 65);
  assert.ok(!('summary' in out), 'an empty string is not a value');
  assert.ok(!('tools_required' in out), 'nor is an empty list');
});

test('an exported item carries its provenance, not just its number', () => {
  const i = item({ cost_expected: 65, cost_confidence: 'drafted' });
  const out = itemExport(i, build([i]));
  assert.equal(out.cost_confidence, 'drafted',
    'a figure that leaves the system without its confidence is a figure that will be trusted');
});

test('an exported item states its placement in words', () => {
  const i = item({ horizon: 'now', end_horizon: 'later' });
  assert.equal(itemExport(i, build([i])).board_placement, 'Now through Later');
});

test('an exported project carries its jobs and steps', () => {
  const rows = [
    item({ id: 'p', level: 'project' }),
    item({ id: 'c', parent_id: 'p', title: 'Rewire' }),
    item({ id: 's', parent_id: 'p', level: 'step', title: 'Buy cable' }),
  ];
  const out = itemExport(rows[0], build(rows));
  assert.deepEqual(out.jobs, [{ title: 'Rewire', status: 'planned' }]);
  assert.deepEqual(out.steps, [{ title: 'Buy cable', status: 'planned' }]);
});

// --- Board export ----------------------------------------------------

test('CSV writes a header and one row per item', () => {
  const csv = toCSV([item({ title: 'A' }), item({ title: 'B' })]);
  const lines = csv.split('\n');
  assert.equal(lines.length, 3);
  assert.equal(lines[0].split(',')[1], 'Title');
});

test('CSV quotes only what has to be quoted, and doubles an inner quote', () => {
  const csv = toCSV([item({ title: 'Paint, then seal' }), item({ title: 'The "good" brush' })]);
  assert.match(csv, /"Paint, then seal"/);
  assert.match(csv, /"The ""good"" brush"/);
  assert.match(csv, /Hallway,electrical/, 'a plain value stays unquoted');
});

test('CSV flattens a list rather than printing an object', () => {
  assert.match(toCSV([item({ associated_trades: ['a', 'b'] })]), /Hallway/);
  assert.doesNotMatch(toCSV([item({ room_name: null })]), /null/);
});

test('JSON export is valid and carries exactly the declared columns', () => {
  const rows = JSON.parse(toJSON([item()]));
  assert.equal(rows.length, 1);
  assert.deepEqual(Object.keys(rows[0]), EXPORT_COLUMNS.map(([f]) => f),
    'CSV and JSON describe the same thing, or an export means two things');
});

test('a missing field exports as null rather than being dropped from the shape', () => {
  const rows = JSON.parse(toJSON([item({ cost_expected: undefined })]));
  assert.equal(rows[0].cost_expected, null);
});

test('exporting nothing is an empty file, not a crash', () => {
  assert.equal(toCSV([]).split('\n').length, 1, 'the header alone');
  assert.deepEqual(JSON.parse(toJSON([])), []);
});
