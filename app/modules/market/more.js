// more.js - what stands behind the list, one press deeper: the sums,
// where to look, names to know, what buying has taught, and our rules.
import { html, useState } from '../../vendor/ui.js';
import { Page, Section, Schedule, Row, Seek, Button, Chip } from '../../ui/kit.js';
import { say } from '../../shell/words.js';
import { plural } from '../../home/plans/which-house.js';
import { GRADE, WHEN, TYPES, besides, overAll, pounds, isSet, savings } from './help.js';
import { BACK, FindRow, copy, at } from './look.js';

const round = (v) => pounds(v == null ? v : Math.round(Number(v)));
const POSITION = { below: 'Below', within: 'Within', above: 'Above' };
/** Ours beside each published figure, all on one scale. */
export function Beside({ m }) {
  const rows = besides(m.beside); if (!rows.length) return html`<p class="empty">No published figures to hold it against yet.</p>`;
  return html`<div class="market-beside"><p class="market-key"><span><i class="market-key__ours"></i>Ours, at the good price</span><span><i class="market-key__theirs"></i>What others spend</span></p>${overAll(m.beside) && html`<p class="t-warn">Ours is above every one of these. Look at the list again.</p>`}${rows.map((r) => html`<div key=${r.key} class="market-vs"><div class="market-vs__top"><b>${r.label}</b><span>${POSITION[r.position] ?? ''}</span></div>
    <div class="market-vs__line" aria-hidden="true" style=${{ '--a': r.a, '--b': r.b, '--us': r.us }}><i data-one=${r.a === r.b ? '' : null}></i><b></b></div><p class="market-vs__say">Ours ${round(r.ours)}, theirs ${r.theirs}. <span class="t-2">${[r.home, r.year, r.covers].filter(Boolean).join(', ')}.</span></p></div>`)}</div>`;
}

function Sums({ m }) {
  const p = m.position; const x = m.money; const lines = p && [['Second hand', p.sh_steal, p.sh_good, p.sh_fair], [`Bought new, ${plural(p.new_kinds, 'kind')}`, p.new_low, p.new_mid, p.new_high], ['All of it', p.all_in_steal, p.all_in_good, p.all_in_fair]];
  return html`<${Page} back=${BACK} title="The plan"><div class="cols cols--main"><div>
    ${p ? html`<${Section} title="The whole list" side=${`${Math.round(p.unconfirmed_share * 100)}% priced by estimate`}><div class="scroll-x"><table class="table market-sums"><thead><tr><th></th><th class="n">Steal</th><th class="n">Good</th><th class="n">Going rate</th></tr></thead><tbody>${lines.map(([name, ...v]) => html`<tr key=${name}><th scope="row">${name}</th>${v.map((n) => html`<td class="n">${round(n)}</td>`)}</tr>`)}</tbody></table></div>
      <p class="t-2 gap-t">The same second-hand things new, about ${round(p.sh_new)}. ${p.aesthetic_share != null ? `${Math.round(p.aesthetic_share * 100)}% of the good price is for looks and not for use.` : ''} For the first night, all in, about ${round(p.day_one_all_in)}.</p><//>` : html`<p class="empty">Nothing is on the list, so there is nothing to add up.</p>`}
    <${Section} title="Beside what others spend"><${Beside} m=${m} /><//></div><div>
    ${m.totals.length > 0 && html`<${Section} title="When it is wanted" side="Still to find"><${Schedule} label="When it is wanted">${m.totals.map((t) => html`<${Row} key=${t.tier} title=${WHEN[t.tier] ?? t.tier} sub=${[t.profiles_filled ? `${t.profiles_filled} of ${plural(t.profiles, 'kind')} found` : `${plural(t.profiles, 'kind')} to find`, Number(t.spent) > 0 ? `${pounds(t.spent)} spent` : null].filter(Boolean).join(', ')} end=${html`<b>${Number(t.outstanding_good) ? `${Number(t.unconfirmed_budget) > 0 ? 'about ' : ''}${pounds(t.outstanding_good)}` : 'Nothing'}</b>`} />`)}<//><//>`}
    ${x.n > 0 && html`<${Section} title="What it has saved"><p>${pounds(Math.round(x.under))} under the going rate and about ${pounds(Math.round(x.saved))} under buying new, over ${plural(x.n, 'thing')}, with the fetching counted.</p><//>`}
    ${m.newBuys.length > 0 && html`<${Section} title="Always bought new"><${Schedule} label="Always bought new">${m.newBuys.filter((n) => n.status !== 'dropped').map((n) => html`<${Row} key=${n.id} title=${n.name} sub=${n.why_new} end=${html`<span class="market-end"><b>${n.status === 'bought' ? pounds(n.paid) : `about ${pounds(Number(n.price_mid) * Number(n.quantity))}`}</b><small>${n.status === 'bought' ? 'Bought' : `${pounds(Number(n.price_low) * Number(n.quantity))} to ${pounds(Number(n.price_high) * Number(n.quantity))}`}</small></span>`} />`)}<//><//>`}</div></div><//>`;
}

const EVERY = { daily: 'every day', twice_weekly: 'twice a week', weekly: 'every week', monthly: 'every month' };
const Search = ({ s, sub, end }) => html`<${Row} title=${s.query} sub=${sub} end=${html`${end}<${Button} small icon="copy" label=${`Copy ${s.query}`} onClick=${() => copy(s.query, `${s.query}: copied`)} />`} />`;
const upTo = (s) => [s.max_price ? `Up to ${pounds(s.max_price)}` : null, s.radius_km ? `within ${s.radius_km} km` : null].filter(Boolean).join(', ');
function Where({ m }) {
  const on = m.alerts.filter((a) => a.action !== 'retire'); const off = m.alerts.filter((a) => a.action === 'retire'); const due = m.sweeps.filter((s) => s.due); const bands = m.brief?.travel_bands ?? []; const sales = m.grounds.filter((g) => g.schedule && (g.kind === 'auction' || g.kind === 'fair')); const groups = [...bands.map((b) => ({ id: b.band, title: `Within ${plural(b.minutes_max, 'minute')}`, side: `Worth it to save ${pounds(b.min_saving)}`, use: b.use_for })), { id: 'online', title: 'Online' }].map((g) => ({ ...g, list: m.grounds.filter((x) => (x.band ?? 'online') === g.id) })).filter((g) => g.list.length);
  return html`<${Page} back=${BACK} title="Where to look" lede=${m.brief?.home_base && m.grounds.some((g) => g.drive_minutes != null) ? `Drive times are guesses, from ${m.brief.home_base}.` : null}><div class="cols cols--main"><div>
    <${Section} title="Alerts on the phone" side=${`${on.filter((a) => a.action === 'keep').length} of ${on.length} set`}>${!on.length ? html`<p class="empty">No alert is worth setting now.</p>` : html`<${Schedule} label="Alerts">${on.map((a) => html`<${Search} key=${a.id} s=${a} sub=${[a.name, upTo(a)].filter(Boolean).join('. ')} end=${html`<${Chip}>${a.action === 'set' ? 'To set' : 'Set'}<//>`} />`)}<//>`}${off.length > 0 && html`<p class="t-2 gap-t">Turn off: ${off.map((a) => a.query).join(', ')}. That is found, or can wait.</p>`}<//>
    <${Section} title="Looks to have by hand" side=${due.length ? `${due.length} due` : 'None due'} note="Alerts come late, or not at all. Sort by newest.">${!m.sweeps.length ? html`<p class="empty">None set up.</p>` : html`<${Schedule} label="Looks by hand">${m.sweeps.map((s) => html`<${Search} key=${s.id} s=${s} sub=${`${EVERY[s.cadence][0].toUpperCase()}${EVERY[s.cadence].slice(1)}. ${s.days_since === null ? 'Not done yet' : `Last done ${s.days_since === 0 ? 'today' : `${plural(s.days_since, 'day')} ago`}`}.`} end=${s.due ? html`<${Chip}>Due<//>` : null} />`)}<//>`}<//></div><div>
    ${sales.length > 0 && html`<${Section} title="Sales to watch"><${Schedule} label="Sales">${sales.map((g) => html`<${Row} key=${g.id} title=${g.name} sub=${g.schedule} end=${g.buyer_premium_pct != null ? html`<small>They add ${Number(g.buyer_premium_pct)}%</small>` : null} />`)}<//><//>`}
    ${groups.map((g) => html`<${Section} key=${g.id} title=${g.title} side=${g.side} note=${g.use}><${Schedule} label=${g.title}>${g.list.map((x) => html`<${Row} key=${x.id} title=${x.name} sub=${[x.good_for, x.tactics, x.schedule && !sales.includes(x) ? x.schedule : null].filter(Boolean).join(' ')} end=${x.drive_minutes != null ? html`<small>about ${x.drive_minutes} min</small>` : null} />`)}<//><//>`)}${!m.grounds.length && html`<p class="empty">No places written down yet.</p>`}</div></div><//>`;
}

const STAND = [['seek', 'Look for'], ['acceptable', 'Fine at the right price'], ['avoid', 'Avoid']];
export const Names = ({ list }) => html`<${Schedule} label="Makers">${list.map((k) => html`<${Row} key=${k.id} title=${k.name} sub=${[k.what, k.how_to_tell, k.price_effect].filter(Boolean).join(' ')} end=${html`<span class="market-end"><small>${STAND.find(([s]) => s === k.standing)?.[1]}</small><small>${TYPES[k.category] ?? ''}${isSet({ price_confidence: k.confidence }) ? '' : ', not checked yet'}</small></span>`} />`)}<//>`;
function Makers({ m }) {
  const [q, set] = useState(''); const want = q.trim().toLowerCase(); const list = m.makers.filter((k) => [k.name, ...(k.aliases ?? [])].join(' ').toLowerCase().includes(want));
  return html`<${Page} back=${BACK} title="Names to know" lede="A name counts once you have seen its mark.">${m.makers.length > 8 && html`<${Seek} value=${q} label="Name on the piece" onInput=${set} />`}${STAND.map(([id, title]) => ({ id, title, of: list.filter((k) => k.standing === id) })).filter((g) => g.of.length).map((g) => html`<${Section} key=${g.id} title=${g.title}><${Names} list=${g.of} /><//>`)}${!list.length && html`<p class="empty">${m.makers.length ? 'Not a name written down yet.' : 'No names written down yet.'}</p>`}<//>`;
}

const Paid = ({ list, label }) => html`<${Schedule} label=${label}>${list.map((f) => html`<${Row} key=${f.id} title=${f.title} href=${`#/market/find/${encodeURIComponent(f.id)}`} sub=${[say.date(f.bought_on), f.maker_name, Number(f.haggled_off) > 0 ? `${pounds(f.haggled_off)} talked off` : null, GRADE[f.quality_grade] ?? 'Not judged'].filter(Boolean).join('. ')} end=${html`<span class="market-end"><b>${pounds(f.paid)}</b>${savings(f).map((t) => html`<small key=${t}>${t}</small>`)}</span>`} />`)}<//>`;
function Taught({ m }) {
  const l = m.lessons; const steps = m.review.reduce((a, r) => a.set(r.name, { ...r, steps: [...(a.get(r.name)?.steps ?? []), r] }), new Map()); const stale = m.kinds.filter((k) => k.rank && k.evidence?.is_stale); const word = { steal: 'steal', good: 'good', fair: 'fair', max: 'most to pay' };
  return html`<${Page} back=${BACK} title="Bought, and learned"><div class="cols cols--main"><div>
    <${Section} title="Bought" side=${m.bought.length ? 'What each saved, once fetched' : null}>${m.bought.length ? html`<${Paid} list=${m.bought} label="Bought" />` : html`<p class="empty">Nothing yet. Tell Claude when you buy something.</p>`}<//>
    ${m.standins.length > 0 && html`<${Section} title="Standing in until the real one"><${Paid} list=${m.standins} label="Standing in" /><//>`}
    ${m.down.length > 0 && html`<${Section} title="Turned down, or gone" note="Kept with the reason, because that trains the eye."><${Schedule} label="Turned down">${m.down.map((f) => html`<${FindRow} key=${f.id} f=${f} />`)}<//><//>`}</div><div>
    <${Section} title="What people take" side=${l.enough ? `${l.purchases} bought` : null}>${!l.enough ? html`<p class="empty">Too soon to say. ${l.needed} more to buy before there is a pattern.</p>` : html`<${Schedule} label="Paid against asked">${l.byCategory.map((g) => html`<${Row} key=${g.key} title=${TYPES[g.key] ?? g.label} sub=${plural(g.purchases, 'thing')} end=${g.paid_to_asking === null ? null : html`<b>${Math.round(g.paid_to_asking * 100)}% of asking</b>`} />`)}<//>`}<//>
    ${l.enough && html`<${Section} title="Where it came from"><${Schedule} label="Where from">${l.byGround.map((g) => html`<${Row} key=${g.key} title=${`${g.label[0].toUpperCase()}${g.label.slice(1)}`} end=${plural(g.purchases, 'thing')} />`)}<//><//>`}
    <${Section} title="Prices to set again" note="Claude's to settle, from what things sold for.">${!steps.size && !stale.length ? html`<p class="empty">None. Sold prices agree with the list.</p>` : html`<${Schedule} label="Prices to set again">${[...steps.values()].map((r) => html`<${Row} key=${r.key} title=${r.name} href=${at(r)} sub=${`${plural(r.sold_n, 'sold price')}. ${r.steps.map((s) => `${word[s.threshold]} ${pounds(s.typed)}, sold prices say ${pounds(s.implied)}`).join('; ')}.`} />`)}${stale.map((k) => html`<${Row} key=${`old-${k.key}`} title=${k.name} href=${at(k)} sub=${`Set ${say.date(k.captured_on)}, over a year ago.`} />`)}<//>`}<//></div></div><//>`;
}

const RULE = { trip_cost: 'Driving', no_house_yet: 'Before there is a house', offer: 'Offers', never: 'Never', the_bar: 'What is worth having', storage: 'Storage' };
function Rules({ m }) {
  const b = m.brief; if (!b) return html`<${Page} back=${BACK} title="Our rules"><p class="empty">Nothing written down yet.</p><//>`;
  return html`<${Page} back=${BACK} title="Our rules"><${Section} title="The look"><dl class="market-want"><div><dt>Yes</dt><dd>${b.style_brief}</dd></div><div><dt>No</dt><dd>${b.reject_brief}</dd></div></dl><//>
    ${(b.rules ?? []).length > 0 && html`<${Section} title="How we buy"><${Schedule} label="Rules">${b.rules.map((r) => html`<${Row} key=${r.key} title=${RULE[r.key] ?? `${r.key[0].toUpperCase()}${r.key.slice(1).replace(/_/g, ' ')}`} sub=${[r.rule, r.why].filter(Boolean).join(' ')} />`)}<//><//>`}<//>`;
}

export const MORE = {
  plan: { title: 'The plan', icon: 'money', line: () => null, View: Sums },
  where: { title: 'Where to look', icon: 'search', line: (m) => { const set = m.alerts.filter((a) => a.action === 'set').length; const due = m.sweeps.filter((s) => s.due).length; return [set && `${plural(set, 'alert')} to set`, due && `${plural(due, 'look')} due`].filter(Boolean).join(', ') || (m.grounds.length ? plural(m.grounds.length, 'place') : 'None yet'); }, View: Where },
  names: { title: 'Names to know', icon: 'star', line: (m) => { const n = (s) => m.makers.filter((k) => k.standing === s).length; return m.makers.length ? `${n('seek')} to look for, ${n('avoid')} to avoid` : 'None yet'; }, View: Makers },
  bought: { title: 'Bought, and learned', icon: 'handbook', line: (m) => [m.bought.length && `${m.bought.length} bought`, m.down.length && `${m.down.length} turned down or gone`].filter(Boolean).join(', ') || 'Nothing yet', View: Taught },
  rules: { title: 'Our rules', icon: 'text', line: (m) => (m.brief ? 'The look, driving, and offers' : 'None yet'), View: Rules },
};
