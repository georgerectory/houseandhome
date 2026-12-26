// Kept for Claude: what was jotted down, until it has been dealt with.
import { html, useState } from '../../vendor/ui.js';
import { Page, Section, Schedule, Row, Button, Empty, say as toast } from '../../ui/kit.js';
import { rows, add } from '../../data/store.js';
import { me, person } from '../../data/session.js';
import { shared } from '../../data/mine.js';
import { dateKey } from '../../kernel/time.js';
import { say } from '../../shell/words.js';
import { setQuery } from '../../shell/router.js';
import { EditSheet } from '../../home/edit.js';

export default function Notes({ route }) {
  const [text, set] = useState(''); const list = shared() ? [] : rows('inbox').filter((n) => n.status === 'open').sort((a, b) => b.at - a.at); const open = list.find((n) => n.id === route.query.note);
  const keep = (e) => { e.preventDefault(); const t = text.trim(); if (!t) return; const d = add('inbox', { text: t, by: me.value?.id ?? null }); toast('Kept for Claude', { undo: d.undo }); set(''); };
  return html`<${Page} title="Kept for Claude" lede="Anything to be looked into, added or put right. Claude reads these at the start of a conversation.">
    <form class="stack-s" onSubmit=${keep}><label class="field"><span>Jot something down</span><textarea rows="3" value=${text} onInput=${(e) => set(e.target.value)}></textarea></label><div><button type="submit" class="btn btn--main" disabled=${!text.trim()}>Keep it</button></div></form>
    ${shared() ? html`<${Empty}>What is already kept is not shown on a shared screen.<//>` : !list.length ? html`<${Empty}>Nothing is waiting.<//>` : html`<${Section} title="Waiting" side=${list.length}><${Schedule}>${list.map((n) => html`<${Row} key=${n.id} icon="mail" title=${n.text} sub=${[person(n.by)?.name, say.nearby(dateKey(n.at))].filter(Boolean).join(', ')} onOpen=${() => setQuery({ note: n.id })} />`)}<//><//>`}
    ${open && html`<${EditSheet} list="inbox" row=${open} title="Change the note" onClose=${() => setQuery({ note: null })} />`}<//>`;
}
