// look.js - one thing in front of you: is it the right thing, is it any
// good, and what to pay. The same page for a kind of thing and for one
// listing, because they are the same three questions.
import { html, useState } from '../../vendor/ui.js';
import { Page, Section, Schedule, Row, Button, Icon, Note, say as toast } from '../../ui/kit.js';
import { say } from '../../shell/words.js';
import { Fold, plural } from '../../home/plans/which-house.js';
import { BAND, GRADE, HOW, LIVE, WHEN, WHO, about, disputed, forClaude, judge, pounds, rests, savings, typed } from './help.js';
import { held, keep, drop } from './hand.js';
import { Drawn } from './drawn.js';
import { PriceLine } from './line.js';

export const Back = ({ to = '#/market', children = 'Second-hand' }) => html`<a class="market-back" href=${to}><${Icon} name="left" />${children}</a>`;
export async function copy(text, done) { try { await navigator.clipboard.writeText(text); toast(done); } catch { toast('This browser would not copy it'); } }
export const at = (kind) => `#/market/${encodeURIComponent(kind.key)}`; export const atFind = (f) => `#/market/find/${encodeURIComponent(f.id)}`;
const PLACE = { facebook_marketplace: 'Facebook Marketplace', ebay: 'eBay', gumtree: 'Gumtree', auction: 'an auction', charity_shop: 'a charity shop', car_boot: 'a car boot sale', antiques_centre: 'an antiques centre', reclamation: 'a reclamation yard', private: 'a private seller' };

/** The things on a page that a hand changes, and where they start. */
function useHand(kind, find) {
  const id = find ? `find:${find.id}` : kind.key; const start = { price: find?.asking_price == null ? '' : String(Number(find.asking_price)), count: find?.count ?? 1, maker: find?.maker_id ?? null, answers: Object.fromEntries(Object.entries(find?.checks ?? {}).filter(([, a]) => a.answer === 'pass' || a.answer === 'fail').map(([k, a]) => [k, a.answer])) };
  const mine = held.value[id]; return { ...start, ...mine, touched: !!mine, set: (x) => keep(id, { ...start, ...mine, ...x }), clear: () => drop(id) };
}

function Checks({ kind, hand, find, fixed, j }) {
  const flip = (c, v) => { const a = { ...hand.answers }; if (a[c.key] === v) delete a[c.key]; else a[c.key] = v; hand.set({ answers: a }); };
  return html`<${Section} title="Check, in this order" side=${j.proof}>${!kind.checks.length ? html`<p class="t-2">Nobody has worked out what to check yet.</p>` : html`<ol class="market-checks">${kind.checks.map((c, i) => {
    const a = hand.answers[c.key]; const was = find?.checks?.[c.key]?.evidence; const Side = ({ is, icon, text }) => html`<button type="button" class="market-check__is" data-is=${is} aria-pressed=${a === is ? 'true' : 'false'} disabled=${fixed} onClick=${() => flip(c, is)}><${Icon} name=${icon} /><span>${text}</span></button>`;
    return html`<li key=${c.key} class="market-check" data-said=${a ?? null}><span class="market-check__n">${i + 1}</span><div class="market-check__q"><b>${c.question}</b><small>${[c.must_pass ? null : c.distinction ? 'Marks a better one' : 'Good to know', HOW[c.how]].filter(Boolean).join('. ')}</small>${was && a && html`<small>${was}</small>`}</div><div class="market-check__two" role="group" aria-label=${c.question}><${Side} is="pass" icon="check" text=${c.pass_looks_like ?? 'Passes'} /><${Side} is="fail" icon="close" text=${c.fail_looks_like ?? 'Fails'} /></div></li>`; })}</ol>`}<//>`;
}

/** The names on this sort of thing. A name counts once its mark is seen. */
function Names({ kind, hand, fixed }) {
  const order = { seek: 0, acceptable: 1, avoid: 2 }; const WORD = { seek: 'Look for', acceptable: 'Fine', avoid: 'Avoid' }; const list = [...kind.makers].sort((a, b) => order[a.standing] - order[b.standing] || a.name.localeCompare(b.name)); if (!list.length) return null;
  return html`<${Section} title="Is there a name on it?" side="Once you see the mark"><${Schedule} label="Makers">${list.map((k) => html`<${Row} key=${k.id} title=${k.name} sub=${[`${WORD[k.standing]}.`, k.how_to_tell].filter(Boolean).join(' ')} end=${fixed ? hand.maker === k.id && 'Seen' : html`<${Button} small pressed=${hand.maker === k.id ? 'true' : 'false'} label=${`Seen the mark of ${k.name}`} onClick=${() => hand.set({ maker: hand.maker === k.id ? null : k.id })}>Seen it<//>`} />`)}<//><//>`;
}

function PriceFrom({ kind }) {
  const r = rests(kind, (d) => say.date(d)); const off = disputed(kind); const NAME = { steal: 'A steal', good: 'Good', fair: 'Fair' };
  return html`<div class="stack-s"><p>${r.sold} ${r.when}</p>${off.length > 0 && html`<p>They disagree with the line. Claude has this to settle.</p><div class="scroll-x"><table class="table"><thead><tr><th></th><th class="n">On the line</th><th class="n">Sold prices say</th></tr></thead><tbody>${off.map((x) => html`<tr key=${x.t}><td>${NAME[x.t]}</td><td class="n">${pounds(x.set)}</td><td class="n">${pounds(x.sold)}</td></tr>`)}</tbody></table></div>`}${r.asking && html`<p class="t-2">${r.asking}</p>`}${kind.price_max != null && html`<p>Never over ${pounds(kind.price_max)}, however much you like it.</p>`}${kind.price_new != null && html`<p class="t-2">New, about ${pounds(kind.price_new)}.</p>`}</div>`;
}

const Trip = ({ f }) => { if (f.distance_miles == null) return html`<span>Distance not known, so the drive is not counted.</span>`; const t = f.trip; const p = f.status === 'bought' ? f.paid : f.open ?? f.asking_price; const far = `${Number(f.distance_miles)} miles away`; if (!t) return html`<span>${far}.</span>`; return html`<span>${far}. At ${pounds(p)}, ${pounds(Math.abs(Math.round(t.margin)))} ${t.margin >= 0 ? 'under' : 'over'} the going rate once ${pounds(Math.round(t.tripCost))} of driving is counted.</span>`; };

/** What is on record about one listing. */
function Told({ f }) {
  return html`<${Section} title="What was seen" side=${say.date(f.seen_on)}><div class="stack-s">${f.what_it_is && html`<p>${f.what_it_is}</p>`}${f.verdict_reason && html`<p>${f.verdict_reason}</p>`}${f.maker_name && html`<p>${`Made by ${f.maker_name}${f.maker_evidence ? `: ${f.maker_evidence}` : ', though nobody wrote down the mark'}`}</p>`}<p class="t-2 t-s">${[PLACE[f.platform] && `On ${PLACE[f.platform]}`, f.style_fit ? `suits the house ${f.style_fit} out of 5` : 'nobody has said how it suits the house'].filter(Boolean).join(', ')}. ${html`<${Trip} f=${f} />`}</p></div>
    ${f.message && html`<div class="market-words"><p>${f.message}</p><${Button} icon="copy" onClick=${() => copy(f.message, 'Copied. Send it to the seller yourself')}>Copy the message<//></div><p class="t-2 t-s">No deposit, and pay on the doorstep.</p>`}<//>`;
}

export function Look({ kind, find, m }) {
  const hand = useHand(kind, find); const fixed = !!find && !LIVE.has(find.status); const [text, setText] = useState(hand.price); const price = typed(hand.price); const maker = kind.makers.find((k) => k.id === hand.maker) ?? m.makers.find((k) => k.id === hand.maker) ?? null;
  const settled = find && ['offered', 'agreed'].includes(find.status); const j = judge({ kind: settled ? { ...kind, early: null } : kind, price, count: hand.count, answers: hand.answers, maker, state: m.state, own: find && { open: find.open, stop: find.stop } });
  const many = Number(kind.wanted_qty) > 1 || (kind.unit && kind.unit !== 'each') || hand.count > 1; const seen = m.finds.filter((f) => f.profile_id === kind.id && f.id !== find?.id);
  const line = kind.work_item_id && kind.list_title ? html`<a class="market-up" href=${`#/buying/${encodeURIComponent(kind.work_item_id)}`}>${kind.list_title} on the buying list</a>` : null;
  const lede = find ? html`<a class="market-up" href=${at(kind)}>${kind.name}</a>` : `${WHEN[kind.tier]}. ${kind.standing === 'have' ? `You have ${Number(kind.wanted_qty) === 1 ? 'the one' : `the ${Number(kind.wanted_qty)}`} you wanted.` : kind.standing === 'none' ? 'None wanted.' : Number(kind.wanted_qty) === 1 ? 'Still to find.' : `${kind.left} of ${Number(kind.wanted_qty)} still to find.`}${kind.weeks > 0 ? ` ${plural(kind.weeks, 'week')} looking so far.` : ''}${Number(kind.placeholder_qty) > 0 && kind.left > 0 ? ' A stand-in will do until then.' : ''}`;
  const say1 = j.act === 'leave' ? j : fixed ? { head: BAND[find.price_band] ?? null, text: find.status === 'bought' ? `Paid ${pounds(find.paid)}${Number(find.travel_cost) ? ` and ${pounds(find.travel_cost)} to fetch it` : ''}, ${say.date(find.bought_on)}. ${[savings(find).join(' and '), GRADE[find.quality_grade] ?? 'Not judged'].filter(Boolean).join('. ')}.` : find.status === 'lost' ? 'Gone to somebody else.' : 'Turned down.' }
    : find && !hand.touched ? { head: BAND[find.price_band] ?? null, text: `${find.waits.who === 'house' ? 'Too early to buy' : WHO[find.waits.who]}. ${find.waits.text}` } : find?.status === 'agreed' ? { ...j, text: j.open.length ? `${plural(j.open.length, 'check')} to do before you pay.` : 'Pay what was agreed.' } : j;
  const type = (e) => { setText(e.target.value); hand.set({ price: e.target.value }); }; const again = () => { hand.clear(); setText(find?.asking_price == null ? '' : String(Number(find.asking_price))); };
  return html`<${Back} /><${Page} title=${find?.title ?? kind.name} lede=${lede}>
    ${line && html`<p class="market-line"><span class="t-2">For</span> ${line}</p>`}
    ${!find && kind.fallbackDue && html`<div class="market-waited"><${Note} kind="warn" title="Waited long enough">${kind.fallback} Then keep looking for the real one.<//></div>`}
    <div class="market-look"><div class="market-look__price">
      <div class="market-ask"><${Drawn} kind=${kind} have=${find ? find.status === 'bought' : Number(kind.bought_qty) > 0} />${fixed ? html`<div class="market-ask__was"><span>They asked</span><b>${find.asking_price == null ? 'Not known' : pounds(find.asking_price)}</b></div>` : html`<label class="market-ask__field"><span>They want</span><span class="market-ask__box"><i aria-hidden="true">${'\u00a3'}</i><input type="text" inputmode="decimal" autocomplete="off" enterkeyhint="done" maxlength="9" placeholder="price" value=${text} onInput=${type} /></span></label>`}</div>
        ${many && !fixed && html`<div class="market-ask__many" role="group" aria-label="How many for that"><${Button} icon="minus" label="One fewer" disabled=${hand.count <= 1} onClick=${() => hand.set({ count: hand.count - 1 })} /><span>for ${hand.count}</span><${Button} icon="plus" label="One more" disabled=${hand.count >= 24} onClick=${() => hand.set({ count: hand.count + 1 })} /></div>`}
      <${PriceLine} kind=${kind} unit=${j.unit} />
      <div class="market-say" role="status" data-act=${j.act}>${say1.head ? html`<b>${say1.head}</b>${say1.text && html`<p>${say1.text}</p>`}` : text && price === null ? html`<p>That is not a price.</p>` : kind.price_good != null ? html`<b>Good at ${about(kind, kind.price_good)} or less</b>${kind.early && html`<p>Too early to buy. ${kind.early}</p>`}` : html`<p>No prices worked out for this yet.</p>`}${hand.count > 1 && j.unit !== null && !fixed && html`<p class="t-2 t-s">${pounds(j.unit)} each.</p>`}</div>
      <p class="t-2 t-s">${rests(kind, (d) => say.date(d)).sold}</p>
      ${hand.touched && !fixed && html`<div class="flow market-keep"><${Button} small icon="copy" onClick=${() => copy(forClaude({ name: find?.title ?? kind.name, kind, price, count: hand.count, answers: hand.answers, maker, j }), 'Copied. Paste it to Claude to keep it')}>Copy for Claude<//><${Button} small kind="quiet" icon="undo" onClick=${again}>Start again<//><small>Kept on this device for half a day.</small></div>`}
    </div><div class="market-look__rest">
      ${find && html`<${Told} f=${find} />`}
      <${Section} title="Is it the right thing?"><dl class="market-want"><div><dt><${Icon} name="check" class="t-ok" />Look for</dt><dd>${kind.spec ?? 'Not written down yet.'}</dd></div>${kind.reject_if && html`<div><dt><${Icon} name="close" class="t-warn" />A no if</dt><dd>${kind.reject_if}</dd></div>`}</dl><//>
      <${Checks} kind=${kind} hand=${hand} find=${find} fixed=${fixed} j=${j} />
      <${Names} kind=${kind} hand=${hand} fixed=${fixed} />
      <div class="sched market-folds" role="list" aria-label="More about it"><${Fold} title="Where the price comes from" sub=${kind.review.length ? 'The sold prices now disagree' : null}><${PriceFrom} kind=${kind} /><//>
        ${(kind.reasons.length > 0 || kind.fallback) && html`<${Fold} title=${kind.rank ? `Why it is number ${kind.rank} to look for` : 'If none turns up'}><div class="stack-s">${kind.reasons.length > 0 && html`<p>${kind.reasons.join(' ')}</p>`}${kind.fallback && html`<p>${kind.rank ? `If none turns up${kind.fallbackFrom ? ` by ${say.date(kind.fallbackFrom)}${m.state === 'none' ? ', and there is a house' : ''}` : ''}: ` : ''}${kind.fallback}</p>`}</div><//>`}
        ${(kind.keywords ?? []).length > 0 && html`<${Fold} title="What to type to find one"><div class="chips">${[...kind.keywords, ...(kind.misspellings ?? [])].map((w) => html`<button type="button" class="chip" key=${w} onClick=${() => copy(w, `${w}: copied`)}><${Icon} name="copy" />${w}</button>`)}</div><//>`}
        ${seen.length > 0 && html`<${Fold} title="Others of these" sub=${plural(seen.length, 'listing')}><${Schedule} label="Others">${seen.map((f) => html`<${FindRow} key=${f.id} f=${f} />`)}<//><//>`}</div>
    </div></div><//>`;
}

export function FindRow({ f }) {
  const closed = !LIVE.has(f.status); const sub = f.status === 'bought' ? `Paid ${pounds(f.paid)}, ${say.date(f.bought_on)}. ${GRADE[f.quality_grade] ?? 'Not judged'}.` : closed || f.verdict === 'pass' ? f.verdict_reason ?? 'No reason written down.' : f.waits.text;
  return html`<${Row} lead=${html`<${Drawn} kind=${f.kind ?? {}} have=${f.status === 'bought'} small />`} title=${f.title} sub=${sub} href=${atFind(f)} end=${html`<span class="market-end"><b>${f.asking_price == null ? 'No price' : pounds(f.asking_price)}</b><small>${BAND[f.price_band] ?? 'Not judged'}</small></span>`} />`;
}
/** A listing of something nobody has a kind for yet. */
export const Unknown = ({ f }) => html`<${Back} /><${Page} title=${f.title} lede=${f.asking_price == null ? null : `They want ${pounds(f.asking_price)}`}><p class="market-say"><b>${WHO[f.waits.who]}</b></p><p>${f.waits.text}</p><${Told} f=${f} /><//>`;
