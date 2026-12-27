// statement.js - bring in a bank statement: choose the file, put right
// what it was for, keep it. The file never leaves the device.
import { html, useMemo, useRef, useState } from '../../vendor/ui.js';
import { Page, Section, Button, Note, Segmented, Switch, say as toast } from '../../ui/kit.js';
import { addMany, patch, rows, today } from '../../data/store.js';
import { members } from '../../data/session.js';
import { bills, viewer } from '../../data/mine.js';
import { mayEdit } from '../../home/edit.js';
import { go } from '../../shell/router.js';
import { say } from '../../shell/words.js';
import { KINDS_OF_SPEND, kindOf } from '../../domain/spend.js';
import { readStatement } from '../../domain/statement.js';

const count = (n, one, many = `${one}s`) => `${n} ${n === 1 ? one : many}`;
/** The lines gathered by who was paid, so one answer settles all of them:
 *  those nobody could place first, then the largest. */
function byPayee(list, said) { const m = new Map(); for (const r of list) { const k = r.what.toLowerCase(); const g = m.get(k) ?? { key: k, what: r.what, rows: [], sum: 0, sure: r.sure, guess: r.category, billed: false }; g.rows.push(r); g.sum += r.amount; g.billed ||= !!r.bill_id; m.set(k, g); } return [...m.values()].map((g) => ({ ...g, category: said[g.key]?.category ?? g.guess, out: !!said[g.key]?.out, secret: !!said[g.key]?.secret })).sort((a, b) => (a.sure === b.sure ? b.sum - a.sum : a.sure ? 1 : -1)); }

export function Statement() {
  const [files, setFiles] = useState([]); const [said, setSaid] = useState({}); const [flip, setFlip] = useState(null); const [by, setBy] = useState(viewer()); const [most, setMost] = useState(30); const box = useRef(null); const them = members.value.filter((m) => m.id !== viewer()); const past = rows('spend');
  const got = useMemo(() => { let have = past; return files.map((f) => { const r = readStatement(f.text, { past: have, bills: bills(), today: today(), flip }); if (r.rows) have = [...have, ...r.rows.map((x, i) => ({ ...x, id: `${f.name}${i}`, status: 'active' }))]; return { ...r, name: f.name }; }); }, [files, flip, past]);
  const all = got.flatMap((g) => g.rows ?? []); const groups = byPayee(all, said); const keeping = groups.filter((g) => !g.out); const n = keeping.reduce((a, g) => a + g.rows.length, 0); const set = (k, v) => setSaid({ ...said, [k]: { ...said[k], ...v } });
  const take = async (list) => { const more = await Promise.all([...list].map(async (f) => ({ name: f.name, text: await f.text() }))); setFiles([...files, ...more]); if (box.current) box.current.value = ''; };
  const keep = () => {
    const made = keeping.flatMap((g) => g.rows.map((r) => ({ id: r.was, values: { on_date: r.on_date, amount: r.amount, what: r.what, category: g.category, bill_id: g.category === 'bills' ? r.bill_id : null, paid_by: by, source: 'statement', ref: r.ref, hidden_from: g.secret && g.category === 'presents' && them.length === 1 ? them[0].id : null, status: 'active' } })));
    const back = made.filter((x) => x.id).map((x) => patch('spend', x.id, x.values)); const done = addMany('spend', made.filter((x) => !x.id).map((x) => x.values)); toast(`${count(n, 'payment')} added`, { undo: () => { done.undo(); back.forEach((x) => x.undo()); }, ms: 12000 }); go('#/data');
  };
  const choose = html`<input ref=${box} class="sr" id="data-file" type="file" accept=".csv,text/csv,text/plain" multiple onChange=${(e) => take(e.target.files)} />`; const back = { href: '#/data', label: 'Data' };
  if (!mayEdit()) return html`<${Page} title="Bring in a statement" back=${back}><p class="t-2">Not on a shared screen.</p><//>`;
  if (!all.length && !got.some((g) => g.rows)) return html`<${Page} title="Bring in a statement" back=${back}>${got.map((g) => html`<${Note} key=${g.name} kind="warn" title=${g.name}>${g.trouble}<//>`)}
    <ol class="data-steps"><li>In your bank's app or website, open the account and look for Export or Download.</li><li>Choose CSV, and as long a stretch as it offers. A year is best.</li><li>Choose the file here.</li></ol>
    <div class="data-file">${choose}<label class="btn btn--main" for="data-file">Choose the file</label></div>
    <p class="t-2">The file is read on this device and goes nowhere. Of each payment, only the day, the amount, who was paid and what it was for are kept. Account numbers and balances are not.</p><//>`;
  const from = got.map((g) => g.from).filter(Boolean).sort()[0]; const to = got.map((g) => g.to).filter(Boolean).sort().at(-1); const left = got.reduce((o, g) => { for (const [k, v] of Object.entries(g.left ?? {})) o[k] = (o[k] ?? 0) + v; return o; }, {}); const lost = groups.filter((g) => !g.sure && !said[g.key]?.category).length; const matched = all.filter((r) => r.bill_id).length;
  const facts = [left.here && `${count(left.here, 'payment')} already written down`, matched && `${matched} matched to your bills`, left.moved && `${count(left.moved, 'move')} between accounts left out`, left.in && `${count(left.in, 'payment')} in left out`, left.wrong > 1 && `${left.wrong} lines that were not payments`].filter(Boolean);
  return html`<${Page} title="Bring in a statement" back=${back}>${got.filter((g) => g.trouble).map((g) => html`<${Note} key=${g.name} kind="warn" title=${g.name}>${g.trouble}<//>`)}
    <div class="data-answer"><p class="data-big">${n} <small>new ${n === 1 ? 'payment' : 'payments'}, ${say.pounds(keeping.reduce((a, g) => a + g.sum, 0))}</small></p><p>${from && `From ${say.day(from, true)} to ${say.day(to, true)}.`} ${facts.length ? `${facts.join(', ')}.` : ''}</p></div>
    ${n > 0 && html`${members.value.length > 1 && html`<div class="data-ask"><span>Whose account is it?</span><${Segmented} label="Whose account" value=${by} onChange=${setBy} options=${[...members.value.map((m) => ({ id: m.id, label: m.name })), { id: null, label: 'Shared' }]} /></div>`}
      ${got.some((g) => g.card !== undefined) && html`<div class="data-ask"><span>${got.some((g) => g.card) ? 'Read as a credit card' : 'Read as a bank account'}</span><${Button} small onClick=${() => setFlip(!(flip ?? got.some((g) => g.card)))}>${got.some((g) => g.card) ? 'It is a bank account' : 'It is a credit card'}<//></div>`}
      <${Section} title="What it was for" note=${lost ? `${lost} could not be placed: they come first.` : 'Every one was placed. Look it over.'}><div class="data-payees" role="list">${groups.slice(0, most).map((g) => html`<div role="listitem" key=${g.key} class="data-payee" data-out=${g.out ? 'true' : null}><span class="data-payee__name">${g.what}</span><span class="n">${say.pounds(g.sum, true)}</span><span class="t-s t-2 data-payee__sub">${g.rows.length === 1 ? say.day(g.rows[0].on_date) : count(g.rows.length, 'payment')}</span>
        <label class="data-payee__kind"><span class="sr">What ${g.what} was for</span><select value=${g.out ? 'out' : g.category} data-ask=${!g.sure && !said[g.key]?.category ? 'true' : null} onChange=${(e) => (e.target.value === 'out' ? set(g.key, { out: true }) : set(g.key, { out: false, category: e.target.value }))}>${KINDS_OF_SPEND.map((k) => html`<option key=${k.id} value=${k.id} selected=${!g.out && g.category === k.id}>${k.name}</option>`)}<option value="out" selected=${g.out}>Leave it out</option></select></label>
        ${g.category === 'presents' && !g.out && viewer() && them.length === 1 && html`<label class="data-payee__hide"><span>Keep it from ${them[0].name}</span><${Switch} on=${g.secret} label=${`Keep ${g.what} from ${them[0].name}`} onChange=${(v) => set(g.key, { secret: v })} /></label>`}</div>`)}</div>
        ${groups.length > most && html`<${Button} onClick=${() => setMost(groups.length)}>Show all ${groups.length}<//>`}<${Button} kind="quiet" onClick=${() => { setFiles([]); setSaid({}); }}>Start again with another file<//><//>`}
    <div class="data-keep flow">${n > 0 && html`<${Button} kind="main" onClick=${keep}>Keep ${count(n, 'payment')}<//>`}${choose}<label class="btn" for="data-file">Another file</label></div><//>`;
}
