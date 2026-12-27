// Finding a house: which one next, why, and what to do about it this
// week. Every sum is the engine's (engine/road-ahead); every figure is
// changed in conversation. What-ifs live in the address and are saved
// nowhere.
import { html, useMemo, useState } from '../../vendor/ui.js';
import { Page, Segmented, Blank, Empty, Note, Button, styles } from '../../ui/kit.js';
import { setQuery } from '../../shell/router.js';
import { usePlans, loadPlans } from '../../data/plans.js';
import { mode } from '../../data/session.js';
import { today as todayIs } from '../../data/store.js';
import { shared } from '../../data/mine.js';
import { workOut, whatIfs, day, lacks, plural } from './help.js';
import { Asked, ByHand, WhatIf, WhatIfButton, to } from './parts.js';
import { Next } from './next.js';
import { Houses, Paste } from './houses.js';
import { HousePage } from './house.js';
import { Auctions } from './auctions.js';
import { Roads } from './roads.js';
import { Behind } from './behind.js';

await styles(import.meta.url);

const TITLE = 'Finding a house';
const TABS = [['next', 'Next', Next], ['houses', 'Houses', Houses], ['auctions', 'Auctions', Auctions], ['roads', 'Roads', Roads], ['behind', 'Why', Behind]].map(([id, label, View]) => ({ id, label, View }));

/** Nobody has looked at a house yet: the first listing starts it. */
function FirstHouse() {
  const [paste, setPaste] = useState(false);
  return html`<${Page} title=${TITLE}><${Blank} icon="road" title="Is this house worth it?" act=${html`<${Button} kind="main" icon="plus" onClick=${() => setPaste(true)}>Found one<//>`} ask="We are looking for a house. Ask me what we want, where, and what we have, one question at a time.">Send a listing and it comes back with what it would likely go for, the most to pay, what the work would come to, and what to do next.<//>${paste && html`<${Paste} onClose=${() => setPaste(false)} />`}<${ByHand} /><//>`;
}

function Loaded({ data, route }) {
  const q = route.query; const today = mode.value === 'live' ? todayIs() : data.meta?.generated ?? todayIs();
  const w = useMemo(() => workOut(data, q), [data, whatIfs(q), q.f, q.sort]);
  const nothing = !data.variables.length && !data.register.length; const code = route.rest[0]?.toUpperCase(); const x = code && w.of(code); const about = html`${mode.value !== 'live' && html`<p class="road-foot">This is an example, set on ${day(today, `${+today.slice(0, 4) - 1}`)}. None of it is real.</p>`}<${WhatIf} w=${w} /><${ByHand} />`;
  if (code && !x) return html`<${Page} title=${TITLE}><${Empty}>There is no house ${code} here. <a href=${to(q, null, { tab: 'houses' })}>See them all</a>.<//><//>`;
  if (x) return html`<${HousePage} x=${x} w=${w} q=${q} today=${today} />${about}`;
  if (nothing) return html`<${FirstHouse} />`;
  const tab = TABS.find((t) => t.id === q.tab) ?? TABS[0];
  return html`<${Page} title=${TITLE} acts=${w.missing.length ? null : html`<${WhatIfButton} />`}><div class="scroll-x road-tabs"><${Segmented} label="What to look at" options=${TABS} value=${tab.id} onChange=${(v) => setQuery({ tab: v === 'next' ? null : v, view: null, with: null, see: null, q: null, f: null, sort: null })} /></div><${Asked} w=${w} />
    ${w.missing.length > 0 && html`<div class="road-wait"><${Note} title="Not worked out yet">${plural(w.missing.length, 'figure')} the sums need ${w.missing.length === 1 ? 'is' : 'are'} not written down${w.missing.length < 4 ? `: ${lacks(w.missing).join('; ')}` : ''}. The houses are here; what they come to is not.<//></div>`}<${tab.View} w=${w} q=${q} today=${today} />${about}<//>`;
}

export default function Road({ route }) {
  const { data, error, busy } = usePlans('road');
  if (shared()) return html`<${Page} title=${TITLE}><${Empty}>This is not shown on a shared screen.<//><//>`;
  if (error) return html`<${Page} title=${TITLE}><${Note} kind="alarm" title="Could not read the houses" act=${html`<${Button} onClick=${() => loadPlans('road', { again: true })}>Try again<//>`}>${error}<//><//>`;
  if (!data) return html`<${Page} title=${TITLE}><div class="wait" role="status">${busy ? 'Reading the houses' : ''}</div><//>`;
  return html`<${Loaded} data=${data} route=${route} />`;
}
