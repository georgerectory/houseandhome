// hub-door.js - letting the house know who is here, and the PIN pad a
// wall panel shows before it will unlock anything.
import { html, useState, useEffect } from '../vendor/ui.js';
import { Sheet, Button, Segmented, Icon } from '../ui/kit.js';
import { hub, hubSignIn, wantsPin, givePin } from './from-hub.js';
import { start, home } from './runtime.js';

function SignIn({ onClose }) {
  const [busy, setBusy] = useState(false); const [bad, setBad] = useState(null); const [kind, setKind] = useState(document.documentElement.dataset.panel ? 'panel' : 'mine');
  const go = async (e) => { e.preventDefault(); const f = new FormData(e.currentTarget); setBusy(true); const why = await hubSignIn(f.get('name'), f.get('passphrase'), { panel: kind === 'panel' }); setBusy(false); setBad(why); if (!why) start(); };
  return html`<${Sheet} title="Sign in to the house" onClose=${onClose}><form class="stack" onSubmit=${go}>
    <label class="field"><span>Name</span><input name="name" autocomplete="username" autocapitalize="none" spellcheck="false" required /></label><label class="field"><span>Passphrase</span><input name="passphrase" type="password" autocomplete="current-password" required /></label>
    <${Segmented} label="This device" value=${kind} onChange=${setKind} options=${[{ id: 'mine', label: 'My device' }, { id: 'panel', label: 'On the wall' }]} />
    ${kind === 'panel' && html`<p class="t-2">Anyone in the house can use it. Unlocking asks for a PIN.</p>`}${bad && html`<p class="t-alarm" role="alert">${bad}</p>`}<button class="btn btn--main" disabled=${busy}>${busy ? 'Signing in' : 'Sign in'}</button></form><//>`;
}
function PinPad() {
  const w = wantsPin.value; const people = home.value?.house.people() ?? []; const [who, setWho] = useState(people[0]?.id); const [pin, setPin] = useState(''); const [busy, setBusy] = useState(false);
  useEffect(() => { setPin(''); setBusy(false); }, [w]);
  const press = (k) => setPin((p) => (k === 'back' ? p.slice(0, -1) : (p + k).slice(0, 12)));
  return html`<${Sheet} title=${w.device.name} onClose=${() => { wantsPin.value = null; }}><div class="pin" onKeyDown=${(e) => { if (/^\d$/.test(e.key)) press(e.key); if (e.key === 'Backspace') press('back'); }}>
    <${Segmented} label="Who is asking" value=${who} onChange=${setWho} options=${people.map((p) => ({ id: p.id, label: p.name }))} />
    <div class="pin__dots" role="status" aria-label=${`${pin.length} digits`}>${Array.from({ length: Math.max(6, pin.length) }, (_, i) => html`<i data-on=${i < pin.length ? 'true' : null}></i>`)}</div>${w.reason && html`<p class="t-alarm" role="alert">${w.reason}</p>`}
    <div class="pin__keys">${[1, 2, 3, 4, 5, 6, 7, 8, 9].map((k) => html`<button type="button" class="pin__key" onClick=${() => press(String(k))}>${k}</button>`)}<button type="button" class="pin__key" aria-label="Take one back" onClick=${() => press('back')}><${Icon} name="left" /></button><button type="button" class="pin__key" onClick=${() => press('0')}>0</button><span></span></div>
    <${Button} kind="main" disabled=${pin.length < 6 || busy} onClick=${() => { setBusy(true); givePin(who, pin); }}>${busy ? 'Asking' : 'Confirm'}<//></div><//>`;
}
export function HubDoor() { const [later, setLater] = useState(false); const h = hub.value; if (wantsPin.value) return html`<${PinPad} />`; if (h?.state === 'out' && !later) return html`<${SignIn} onClose=${() => setLater(true)} />`; return null; }
