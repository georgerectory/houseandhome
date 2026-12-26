// answers.js - each part of Plans in one line, from the rows behind it.
// They load only when Plans is opened, so the first screen never waits.
import { say } from '../../shell/words.js';
import { shared } from '../../data/mine.js';
import { isTrusted } from '../../engine/format.js';
import { doable, isOpen, jobsOf } from '../../home/plans/plan.js';

const n = (k, one, many = `${one}s`) => `${k.toLocaleString('en-GB')} ${k === 1 ? one : many}`;
const about = (list) => { const v = list.reduce((a, i) => a + (i.cost_expected ?? 0), 0); return v > 0 ? `, ${list.every((i) => isTrusted(i.cost_confidence)) ? '' : 'about '}${say.pounds(v)}` : ''; };
/** The first of what a long title says. */
const brief = (t) => (t.length < 60 ? t : t.split(/, |: (?=[a-z])/)[0]);
/** { projects, buying, ... }: what each has to say, or null until read. */
export function answers({ house, road, market }) {
  const out = {}; const say1 = (id, fn) => { try { out[id] = fn(); } catch (e) { console.error(id, e); out[id] = null; } };
  if (shared()) return { money: 'Not shown here' };
  if (house) {
    const none = house.property ? null : 'No house is being worked on'; const todo = jobsOf(house.items).live.length;
    say1('projects', () => (none && !jobsOf(house.items).live.length ? none : null) ?? (() => { const can = doable(house.work_item_readiness ?? [], house.items, { minutes: 1e6 }).length; return `${n(todo, 'job')} to do${can ? `, ${can} could start today` : ''}`; })());
    say1('buying', () => { const l = house.items.filter((i) => i.kind === 'purchase' && isOpen(i) && ['now', 'next'].includes(i.horizon)); return l.length ? `${n(l.length, 'thing')} wanted soon${about(l)}` : 'Nothing wanted soon'; });
    say1('money', () => { const p = house.pot; return p?.monthly_contribution ? `${p.name}: ${isTrusted(p.contribution_confidence) ? '' : 'about '}${say.pounds(p.monthly_contribution)} a month going in` : 'What we have, and what it costs'; });
    say1('materials', () => { const l = (house.theme_book ?? []).filter((x) => !['rejected', 'retired'].includes(x.status)); const set = l.filter((x) => isTrusted(x.confidence)).length; return l.length ? `${n(l.length, 'choice')}, ${set || 'none'} settled` : null; });
    say1('drawings', () => (house.property ? `${house.property.name}, ${n(house.rooms.length, 'room')}` : 'No house chosen'));
    say1('handbook', () => 'The house written up, and how this works');
  }
  if (road) say1('road', () => { const x = (road.next ?? []).filter((r) => r.days_until >= 0).sort((a, b) => a.days_until - b.days_until)[0]; return x ? `${brief(x.title)}, ${say.inDays(x.days_until)}` : `${n(road.register?.length ?? 0, 'house')} looked at`; });
  if (market) say1('market', () => { const l = market.mp_find_ledger ?? []; const live = l.filter((f) => !['bought', 'passed', 'gone', 'lost', 'dropped', 'closed'].includes(f.status)); return live.length ? `${n(live.length, 'find')} open of ${l.length} seen` : `${n(l.length, 'find')} seen`; });
  say1('known', () => 'Every fact, source and decision, to search');
  return out;
}
