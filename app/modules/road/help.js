// help.js - what the house-finding screen says beyond the sums. The sums
// are engine/road-ahead; nothing here works out a price, a profit or a
// budget again. This decides which house leads and why, what stops one,
// how much is known about it, and where things sit on a line. Pure.
import { resolve, defaultScenario, currentValues, keysMonth } from '../../engine/road-ahead/page/resolve.js';
import { readState, showValue, formatValue, dayName, monthName, CONTROLS } from '../../engine/road-ahead/page/state.js';
import { runAll, registerRows, compare } from '../../engine/road-ahead/page/model.js';
import { shortlist } from '../../engine/road-ahead/page/shortlist.js';
import { agenda, addDays, daysBetween } from '../../engine/road-ahead/page/auctions.js';
import { roadPhases } from '../../engine/road-ahead/charts/timeline.js';
import { kilo, ticks } from '../../engine/road-ahead/charts/scale.js';
import { monthIndex, addMonths, parseYm } from '../../engine/road-ahead/money.js';
import { provenance, DEPENDS } from '../../engine/road-ahead/provenance.js';
import { showFigure, unitOf } from '../../engine/road-ahead/page/figures.js';
import { isTrusted } from '../../engine/format.js';
import { walk, priceToMatch, resolveInputs } from '../../engine/routes.js';

export { daysBetween, keysMonth, monthName, DEPENDS };
const has = (v) => v !== null && v !== undefined && v !== '';
export const plural = (n, one, many = `${one}s`) => `${n} ${n === 1 ? one : many}`;
/** A round figure, \u00a3310k. Nobody knowing it is not a nought. */
export const k = (v) => (has(v) && Number.isFinite(+v) ? kilo(+v) : 'Not known');
/** Room or shortfall, which always carries its sign in words elsewhere. */
export const gap = (v) => kilo(Math.abs(v));
export const day = (iso, today) => dayName(iso, +today.slice(0, 4));
/** The first part of a name: Mill House, not Mill House, Ashcombe. */
export const short = (name) => String(name).split(',')[0];
/** '2029-08' as Aug 2029. */
export const month = (ym) => (ym ? monthName(Array.isArray(ym) ? ym : parseYm(ym)).replace(/^(\w{3})\w*/, '$1') : 'Not known');

/** Everything the screen draws from, under the what-ifs in the address.
 *  With a figure missing the houses still show; only the sums that need
 *  it do not. */
export function workOut(data, query = {}) {
  const fallback = defaultScenario(data.scenarios); const known = { scenarios: data.scenarios.map((s) => s.key), listings: data.register.map((r) => r.code), fallback };
  const state = readState(new URLSearchParams(query), known); const base = resolve(data, fallback); const current = currentValues(data, state.scenario);
  const changes = CONTROLS.filter((c) => has(state.values[c.id]) && showValue(c, state.values[c.id]) !== showValue(c, current[c.id])).map((c) => ({ control: c, was: current[c.id], now: state.values[c.id] }));
  const asked = state.scenario !== fallback || changes.length > 0; const ctx = asked ? resolve(data, state.scenario, state.values) : base; const missing = [...new Set([...base.missing, ...ctx.missing])]; const roadsMissing = [...new Set([...base.roadsMissing, ...ctx.roadsMissing])];
  // A rule whose figure is not written down cannot be broken.
  const fair = (c) => (has(c.value) ? c : { ...c, pass: null });
  const rows = missing.length ? data.register.map((row) => ({ row, L: null, now: null, moved: [], drift: [], fit: null, rules: [] })) : registerRows(data.register, ctx, data.rules, base).map((x) => ({ ...x, rules: x.rules.map(fair) }));
  let runs; let heads; let plain;
  return { data, state, base, ctx, current, changes, asked, missing, roadsMissing, rows, labels: Object.fromEntries(data.variables.map((v) => [v.key, v])), of: (code) => rows.find((x) => x.row.code === code) ?? null,
    runs: () => (runs ??= roadsMissing.length ? [] : runAll(ctx)), heads: () => (heads ??= roadsMissing.length ? [] : compare(data, state.values)), plainRuns: () => (plain ??= base.roadsMissing.length ? [] : runAll(base)) };
}
/** What a figure is, from the engine's own line naming one it lacks. */
export const lacks = (list) => list.map((m) => /\((.+?)\.?\)$/.exec(m)?.[1] ?? m);
/** The what-ifs alone, to carry from one page of this screen to another. */
export const whatIfs = (query) => { const q = new URLSearchParams(); for (const key of ['s', ...CONTROLS.map((c) => c.id)]) if (has(query[key])) q.set(key, query[key]); return q.toString(); };
export const noWhatIfs = () => Object.fromEntries(['s', ...CONTROLS.map((c) => c.id)].map((key) => [key, null]));
/** What a control writes in the address: nothing, when it is back where it was. */
export const queryFor = (c, v, current) => ({ [c.id]: showValue(c, v) === showValue(c, current[c.id]) ? null : formatValue(c, v) });

/** The most to pay: the owner's own figure where there is one, else the sums'. */
export const limitOf = (x) => (x.now ? (x.now.judgement ? { at: x.now.judgement.bid_limit, yours: true } : { at: x.now.bid_limit, yours: false }) : null);
export const guideOf = (row) => (has(row.guide_price) ? { at: +row.guide_price, kind: 'Guide' } : has(row.asking_price) ? { at: +row.asking_price, kind: 'Asking' } : null);
export const priceOf = (x) => { const lim = limitOf(x); const likely = x.L?.likely_buy ?? null; return { guide: guideOf(x.row), likely, limit: lim?.at ?? null, yours: !!lim?.yours, room: lim && has(likely) ? lim.at - likely : null }; };

export const ruleWords = (c) => { const said = has(c.value) ? c.rule.replace(/this many/, c.value) : c.rule; return +c.value === 1 ? said.replace(/(minute|bedroom|month)s\b/, '$1') : said; };
/** What stands in the way of a house as things are. Not knowing is not one. */
export function stops(x) {
  const out = x.rules.filter((c) => c.pass === false && c.severity === 'block').map((c) => ({ id: 'rule', text: `Breaks a rule: ${ruleWords(c)}` })); if (!x.now) return out;
  const p = priceOf(x); if (p.room < 0) out.push({ id: 'over', text: `Likely ${gap(p.room)} over ${p.yours ? 'your' : 'its'} limit` });
  if (x.now.cash_left < 0) out.push({ id: 'cash', text: `${gap(x.now.cash_left)} short of the cash to buy it` });
  if (/^Walk away/.test(x.now.grade)) out.push({ id: 'profit', text: 'Too little left in it at that price' });
  return out;
}
/** Every rule a house breaks or misses, by its code and in words. */
export const misses = (x) => x.rules.filter((c) => c.pass === false).map((c) => ({ code: c.code, text: `${c.severity === 'block' ? 'Breaks' : 'Misses'} ${c.code}: ${ruleWords(c).replace(/^No /, 'no ')}` }));
/** The next step written down for a house, its long label cut at the colon. */
export function nextStep(row, today) {
  const s = row.next_step; if (!s) return null; const what = s.step.split(':')[0]; const on = String(s.due_on).slice(0, 10); if (row.auction_on && on === row.auction_on.slice(0, 10)) return what;
  return on < today ? `${what}, was due ${day(on, today)}` : `${what}, ${on === today ? 'today' : day(on, today)}`;
}
/** The money's answer in words, beside what it leaves. */
export const verdict = (x) => { const g = x.now?.grade; if (!g) return 'Not worked out yet'; const [, main, extra] = /^(.*?)(?: \((.*)\))?$/.exec(g); return extra === 'stretch' ? `${main}, cash thin` : extra ? `${main}, ${extra}` : main; };

/** The houses being chased, in the engine's order, but with what can go
 *  ahead first, then what is not worked out, then what is stopped. */
export function chased(w, today) {
  const { rows } = shortlist(w.rows, today, { houses: w.data.houses, top: 1000 }); const place = (s) => (s.stops.length ? 2 : s.x.now ? 0 : 1);
  return rows.map((s, i) => { const x = w.of(s.code); return { ...s, x, at: i, stops: stops(x) }; }).sort((a, b) => place(a) - place(b) || a.at - b.at);
}
/** The one to say first, why, and what it was put ahead of. */
export function leader(list) {
  const lead = list[0]; if (!lead) return null; const clear = !lead.stops.length && !!lead.x.now; const before = clear ? list.filter((s) => s.at < lead.at && s.stops.length) : [];
  return { lead, clear, before, why: clear ? verdict(lead.x) : lead.stops[0]?.text ?? 'Not worked out yet' };
}

/** What anybody would want to know before bidding, and whether it is known. */
const WANTED = [['price', (r) => guideOf(r)], ['bedrooms', (r) => r.beds], ['bathrooms', (r) => r.baths], ['size', (r) => r.floor_area_m2], ['plot', (r) => r.plot_acres], ['condition', (r) => r.condition], ['distance from home', (r) => r.minutes_from_home], ['how it is sold', (r) => (r.sale_method === 'unknown' ? null : r.sale_method)],
  ['cost of the work', (r) => r.inputs?.works], ['finished value', (r) => r.inputs?.fin_lo], ['something sold nearby', (r, near) => (near.some((c) => c.listing_code === r.code && c.kind === 'sold') ? 1 : null)], ['the listing itself', (r) => r.links?.[0]]];
export function coverage(row, comparables = []) { const got = WANTED.map(([name, of]) => [name, has(of(row, comparables))]); return { known: got.filter((g) => g[1]).length, of: got.length, not: got.filter((g) => !g[1]).map((g) => g[0]) }; }

/** Each road's own tests of a house, and the owner's score where one was
 *  given. The engine reads a missing score as 0; here it is not given. */
export const fits = (x) => (x.fit ?? []).map((f) => { const own = (x.row.fits ?? []).find(([r]) => r === f.road); return { road: f.road, yours: own ? own[1] : null, met: f.met, failed: f.failed, unknown: f.unknown, differs: !!own && f.agrees === false }; });
export const bestFit = (x) => { const l = fits(x).filter((f) => f.yours > 0).sort((a, b) => b.yours - a.yours); return l[0] ?? null; };

/** A price scale the houses in view share, in round figures. */
export function scaleFor(prices) {
  const all = prices.flatMap((p) => [p.guide?.at, p.likely, p.limit]).filter(has); if (!all.length) return null;
  const lo = Math.floor((Math.min(...all) - 5000) / 50000) * 50000; const hi = Math.max(lo + 100000, Math.ceil((Math.max(...all) + 5000) / 50000) * 50000);
  return { lo, hi, at: (v) => (v - lo) / (hi - lo), ticks: ticks(lo, hi, 4) };
}

/** A house's run in to its sale: every step on a line of days, which
 *  ends at the sale until that has been. */
export function runIn(pipeline, code, today) {
  const steps = pipeline.filter((p) => p.code === code).sort((a, b) => a.sort_order - b.sort_order || (a.due_on < b.due_on ? -1 : 1)); if (!steps.length) return null;
  const next = steps.find((s) => !s.is_done) ?? null; const from = [steps[0].due_on, today].sort()[0]; const sale = steps[0].auction_on; const to = sale && sale >= today ? sale : [steps.at(-1).due_on, today].sort()[1]; const n = Math.max(1, daysBetween(from, to));
  return { next, sale: steps[0].auction_on, days: steps[0].auction_on ? daysBetween(today, steps[0].auction_on) : null, late: steps.filter((s) => !s.is_done && s.due_on < today).length, today: daysBetween(from, today) / n,
    steps: steps.map((s) => ({ key: s.step_key, label: s.label, settles: s.settles, on: s.due_on, done: s.is_done, outcome: s.outcome, late: !s.is_done && s.due_on < today, next: s === next, sale: s.due_on === s.auction_on, x: daysBetween(from, s.due_on) / n })) };
}
/** 'Fairbank & Co 21 Oct: Viewing (lot 3)' in its parts, the houses by name. */
export const parted = (i) => { const at = i.what.indexOf(': '); const who = i.what.slice(0, at); const what = i.what.slice(at + 2); return i.lots.length ? { title: what.replace(/ \([^()]*\)$/, ''), sub: `${i.lots.map((l) => short(l.name)).join(', ')}. ${who}` } : { title: `${who}: ${what.charAt(0).toLowerCase()}${what.slice(1)}`, sub: [i.notes, i.status === 'moved' ? 'The date moved' : null].filter(Boolean).join('. ') || null }; };
/** What has a date in the next week, or failing that the next thing that has. */
export function thisWeek(data, today, days = 7) {
  const own = data.next.filter((n) => n.source !== 'pipeline' && n.on_date >= today).map((n) => ({ on: n.on_date, title: n.title, sub: null, lots: [], diary: true })); const sale = agenda(data, today).map((i) => ({ on: i.on, ...parted(i), lots: i.lots }));
  const all = [...sale, ...own].sort((a, b) => (a.on < b.on ? -1 : a.on > b.on ? 1 : 0)); const until = addDays(today, days); const soon = all.filter((i) => i.on <= until); return { soon, then: all.find((i) => i.on > until) ?? null };
}

/** The figures behind an answer that somebody writes down. The income
 *  multiple is worked out from two others unless it is set, so unless it
 *  is there is nothing of it to confirm. */
const written = (keys, labels) => keys.filter((key) => key !== 'mortgage.house1_max_multiple' || labels[key]);
/** How far they have been confirmed. */
const resting = (keys, labels) => { const p = provenance(written(keys, labels), labels); return { of: p.inputs, sure: p.inputs - p.untrusted.length }; };
/** What a limit rests on: the walk-away sums, and the most ever bid. */
export const LIMIT_RESTS = Object.freeze([...DEPENDS.walk_away, 'ceiling.hard']);
/** Exactly what is counted, said in one line. The figures in `keys` are
 *  the ones used for every house (or every road); a house's own price,
 *  value and work are never in that count, so they are said apart.
 *  `own` is the house, or the houses, being spoken of. */
export function restsOn(keys, labels, { who = 'house', own = [] } = {}) {
  const r = resting(keys, labels); const loose = own.filter((row) => !isTrusted(row.confidence)).length; const whose = own.length > 1 ? "each house's" : "this house's"; const all = r.sure === r.of; const count = `${plural(r.of, 'figure')} behind it that ${r.of === 1 ? 'applies' : 'apply'} to every ${who}`;
  const said = r.sure === 0 ? `None of the ${count} is confirmed` : all ? `All of the ${count} are confirmed` : `${r.sure} of the ${count} ${r.sure === 1 ? 'is' : 'are'} confirmed`;
  return `${said}${loose ? `, ${r.sure === 0 ? 'nor are' : 'but not'} ${whose} own price, value and work` : ''}.`;
}
/** Those figures one by one, with what each is now. */
export const restingOn = (keys, labels) => written(keys, labels).map((key) => { const v = labels[key]; return { key, name: named(v?.label ?? key), now: has(v?.value) ? showFigure(v.value, unitOf(key, v.unit)) : 'Not known', confidence: v?.confidence ?? null, evidence: v?.evidence ?? null }; });
/** What a house's own sums were given, and what each was based on. */
export function ownFigures(x) {
  if (!x.L) return []; const l = x.row.labels ?? {}; const { L } = x; const fee = L.pct ? `${Math.round(L.pct * 1000) / 10}%${L.fee ? `, at least ${k(L.fee)}` : ''}` : has(L.fee) ? `\u00a3${Math.round(L.fee).toLocaleString('en-GB')}` : null;
  return [['Likely to go for', k(L.likely_buy), l.likely_buy], ['Worth when finished', `${k(L.fin_lo)} to ${k(L.fin_hi)}`, l.fin_hi ?? l.fin_lo], ['The work, before any help', k(L.works), l.works], ['Minutes from home', has(L.mins) ? String(L.mins) : 'Not known', l.mins], ["Buyer's fee", fee ?? 'Not known', l.fee ?? l.pct]].map(([name, now, evidence]) => ({ name, now, evidence: evidence ?? null }));
}
/** Several things said on one line, each as its own sentence. */
export const sentences = (parts) => parts.filter(Boolean).map((p) => String(p).replace(/\.$/, '')).join('. ').replace(/([?!])\. /g, '$1 ');
/** With a small first letter, to follow a colon; a name or "I" keeps its own. */
export const small = (text) => (/^(I\b|[A-Z]{2}|\S+ [A-Z])/.test(text) ? String(text) : `${String(text).charAt(0).toLowerCase()}${String(text).slice(1)}`);
/** The four kinds of evidence, in words (docs/GLOSSARY.md). */
const EVIDENCE = { STATED: 'you said it', VERIFIED: 'a dated source', ESTIMATE: 'an estimate', CHECK: 'needs a professional to check' };
export const evidenceOf = (label) => (has(label) ? EVIDENCE[label] ?? String(label) : null);
export const certainty = (c) => ({ H: 'High', M: 'Medium', L: 'Low' }[c] ?? null);
/** When a decision is looked at again. The record holds a checkpoint's
 *  code; its day is in the diary, under a title that starts with it. */
export function checkpointOf(checkpoint, diary, today) {
  if (!has(checkpoint)) return null; const at = (diary ?? []).find((n) => String(n.title).startsWith(`${checkpoint}:`)); if (!at) return `${checkpoint}, no date`;
  const what = at.title.slice(checkpoint.length + 1).trim(); return `${day(at.on_date, today)}, ${what.charAt(0).toLowerCase()}${what.slice(1)} (${checkpoint})`;
}
/** What the owner's words are joined to, each by its name, so a figure
 *  they would change is named beside them. */
export function joinedTo(s, data) {
  const cut = (t) => (String(t).length > 80 ? `${String(t).slice(0, 78).replace(/\s+\S*$/, '')}...` : String(t)); const by = (list, code, key = 'code') => (list ?? []).find((r) => r[key] === code);
  const say = { ra_variable: ['the figure', (c) => { const v = by(data.variables, c, 'key'); return v && `${named(v.label ?? c)} (${showFigure(v.value, unitOf(c, v.unit))})`; }], ra_rule: ['rule', (c) => { const r = by(data.rules, c); return r && `${ruleWords({ rule: r.rule, value: by(data.variables, r.params?.[0], 'key')?.value })} (${c})`; }], road: ['the road', (c) => by(data.roads, c)?.name], decision: ['the decision', (c) => by(data.decisions, c)?.title], listing: ['', (c) => by(data.register, c)?.name], signal: ['your words', (c) => { const o = by(data.signals, c); return o && cut(o.words); }], evidence: ['the finding', (c) => { const e = by(data.evidence, c); return e && cut(e.claim); }] };
  return (s.links ?? []).filter((l) => l.code).map((l) => { const [word, name] = say[l.type] ?? [l.type, () => null]; return { type: l.type, code: l.code, reads: String(l.reads ?? 'About'), word, name: name(l.code) ?? l.code }; });
}
/** The loan at a price beside the mortgage in principle. */
export function loanAt(price, ctx) { const mip = ctx.P['mortgage.mip_amount']; const dep = ctx.V.deposit_pct; if (![price, mip, dep].every(Number.isFinite)) return null; const loan = price * (1 - dep); return { loan, mip, over: Math.max(0, loan - mip) }; }

/** The roads on one line of months, each stretch with what it is. */
export function lanes(w) {
  const runs = w.runs(); if (!runs.length) return null; const start = w.ctx.P['timeline.start']; const last = runs.map((r) => r.head.forever_when).filter(Boolean).map(parseYm).reduce((a, b) => (monthIndex(b) > monthIndex(a) ? b : a), addMonths(start, 24)); const end = addMonths(last, 18);
  const at = (m) => Math.min(1, Math.max(0, (monthIndex(m) - monthIndex(start)) / (monthIndex(end) - monthIndex(start)))); const years = []; for (let y = start[0] + 1; y <= end[0]; y += 1) years.push({ y, x: at([y, 1]) });
  return { years, lanes: runs.map(({ road, head }) => ({ code: road.code, name: road.name, head, phases: roadPhases(road, { start, familyUntil: w.ctx.P['timeline.family_until'], end }).map((p) => ({ ...p, a: at(p.from), b: at(p.to) })) })) };
}
/** The first month a road's cash is below nothing: not its worst month. */
export const dryFrom = (trace) => trace.find(([, cash]) => cash < 0)?.[0] ?? null;
/** The two things to know about a road's cash, which are two months: the
 *  first it is below zero, if it ever is, and the one it is lowest in. */
export const cashOf = ({ result, head }) => ({ below: dryFrom(result.trace), low: head.min_cash, when: head.min_cash_when });
/** One scale for the cash of every road being compared, nought included. */
export function cashRange(runs) { const all = runs.flatMap((r) => r.result.trace.map(([, c]) => c)); return all.length ? { lo: Math.min(0, ...all), hi: Math.max(0, ...all) } : null; }
export const howFar = (road) => (road.near === true ? 'Near home' : road.near === false ? 'Further away' : null);
/** Where the other headline scenarios would put each road's budget. */
export const spread = (w, code) => { const v = w.heads().map((h) => ({ key: h.key, name: h.name, value: h.heads.get(code)?.forever_today ?? null })).filter((h) => has(h.value)); return v.length ? { all: v, lo: Math.min(...v.map((h) => h.value)), hi: Math.max(...v.map((h) => h.value)) } : null; };

/** The ways to live until the next home, month by month (engine/routes). */
export function routesOf(variables) {
  const stored = variables.find((v) => v.key === 'routes.inputs')?.value; if (!stored?.routes?.length || !stored?.targets?.length) return null; const { value: inp, missing } = resolveInputs(stored, variables); if (missing.length) return { missing };
  const run = (r, target) => { const shared = { ...inp.shared, ...(r.shared ?? {}) }; const next = target && { ...inp.next, price: target, multiple: r.nextMultiple ?? inp.next.multiple }; return { shared, next, res: walk(shared, r.terms, next) }; };
  const targets = inp.targets.map((t) => { const each = inp.routes.map((r) => ({ r, ...run(r, t) })); const rent = each.find((e) => e.r.terms.kind === 'rent'); return { target: t, each: each.map((e) => ({ name: e.r.name, reached: e.res.reached, beats: e.r.terms.kind === 'buy' && rent?.res.reached ? priceToMatch(e.shared, e.r.terms, e.next, rent.res.reached, { low: e.r.terms.price - 80000, high: e.r.terms.price + 20000 }) : null, buys: e.r.terms.kind === 'buy' })) }; });
  const worth = inp.compareAt ? inp.routes.map((r) => { const row = run(r, null).res.rows.find((x) => x.month === inp.compareAt); return row ? { name: r.name, value: row.cash + (r.terms.kind === 'buy' && r.terms.sell ? row.saleNet : 0) } : null; }).filter(Boolean) : [];
  return { missing: [], names: inp.routes.map((r) => r.name), targets, worth, at: inp.compareAt ?? null, horizon: inp.shared.horizon };
}

/** What a house is, as far as its listing says, for a drawing of one. */
export function sketchOf(row) {
  const t = String(row.property_type ?? '').toLowerCase(); const kind = /bungalow|single.storey/.test(t) ? 'low' : /barn|chapel|mill\b/.test(t) ? 'barn' : /flat|apartment|maisonette/.test(t) ? 'flat' : /\bend.(of.)?terrace|semi/.test(t) ? 'semi' : /terrace/.test(t) ? 'row' : /detached|house|villa|cottage|rectory|hall|farm/.test(t) || row.detached ? 'own' : 'unknown';
  return { kind, windows: has(row.beds) ? Math.min(5, Math.max(1, +row.beds)) : null };
}

/** Houses by a word of the name, the place, the kind or the code. */
export function found(rows, words) { const want = String(words ?? '').toLowerCase().split(/\s+/).filter(Boolean); if (!want.length) return rows; return rows.filter(({ row: r }) => { const hay = [r.code, r.name, r.address, r.postcode, r.property_type].filter(Boolean).join(' ').toLowerCase(); return want.every((x) => hay.includes(x)); }); }

/** The auction houses' own dates, a line each: a catalogue, then a sale. */
export function saleLanes(data, today, horizon = 120) {
  const until = addDays(today, horizon); const names = Object.fromEntries(data.houses.map((h) => [h.code, h.name])); const dates = data.calendar.filter((c) => c.on_date <= until).sort((a, b) => (a.on_date < b.on_date ? -1 : 1)); const ahead = dates.filter((c) => c.on_date >= today); if (!ahead.length) return null;
  const end = addDays(ahead.at(-1).on_date, 7); const at = (on) => Math.min(1, Math.max(0, daysBetween(today, on) / daysBetween(today, end))); const months = []; const [y, m] = today.split('-').map(Number);
  for (let i = 1; i < 6; i += 1) { const [yy, mm] = addMonths([y, m], i); const on = `${yy}-${String(mm).padStart(2, '0')}-01`; if (on < end) months.push({ label: month([yy, mm]).slice(0, 3), x: at(on) }); }
  const codes = [...new Set(ahead.map((c) => c.house_code))];
  return { months, lanes: codes.map((code) => { const own = dates.filter((c) => c.house_code === code); const spans = own.filter((c) => c.kind === 'auction' && c.on_date >= today).map((sale) => { const cat = own.findLast((c) => c.kind === 'catalogue' && c.on_date <= sale.on_date); const last = own.findLast((c) => c.kind === 'auction' && c.on_date < sale.on_date); return cat && !(last && last.on_date > cat.on_date) ? { a: at(cat.on_date), b: at(sale.on_date) } : null; }).filter(Boolean);
    return { code, name: names[code] ?? code, spans, marks: own.filter((c) => c.on_date >= today).map((c) => ({ on: c.on_date, kind: c.kind, status: c.status, x: at(c.on_date) })) }; }) };
}

/** A figure's name without its full stop. */
export const named = (label) => String(label).replace(/\.\s*$/, '');
/** What a figure moves, in the names a person uses: 'H1 forever budget'
 *  is one road's forever home, 'L03 walk-away' is one house's limit. */
export function moves(list, roads, register) {
  const by = new Map(); for (const m of list ?? []) { const [who, ...rest] = String(m).split(' '); const what = rest.join(' '); by.set(what, [...(by.get(what) ?? []), who]); }
  const name = (c) => roads.find((r) => r.code === c)?.name ?? short(register.find((r) => r.code === c)?.name ?? c); const live = roads.length;
  return [...by].map(([what, who]) => { const thing = /forever/.test(what) ? 'forever home' : /walk/.test(what) ? 'limit' : what; const on = who.length >= live && who.every((c) => roads.some((r) => r.code === c)) ? 'every road' : who.length > 2 ? `${plural(who.length, /forever/.test(what) ? 'road' : 'house')}` : who.map(name).join(' and '); return `the ${thing} on ${on}`; }).join(', and ');
}
