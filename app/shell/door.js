// door.js - the way in: sign in, or look round an invented house.
import { html, useState } from '../vendor/ui.js';
import { Button, Icon, Note } from '../ui/kit.js';
import { signIn, lookAround, trouble } from '../data/session.js';

export function Door() {
  const [busy, setBusy] = useState(false); const [bad, setBad] = useState(null);
  const go = async (e) => { e.preventDefault(); const f = new FormData(e.currentTarget); setBusy(true); setBad(null); const why = await signIn(f.get('username'), f.get('password')); setBusy(false); setBad(why); };
  return html`<main class="door" id="main"><div class="door__card"><${Icon} name="house" large /><h1>House & Home</h1>
    <form class="stack" onSubmit=${go}><label class="field"><span>Name</span><input name="username" autocomplete="username" autocapitalize="none" spellcheck="false" required /></label><label class="field"><span>Password</span><input name="password" type="password" autocomplete="current-password" required /></label>
    ${(bad ?? trouble.value) && html`<p class="t-alarm" role="alert">${bad ?? trouble.value}</p>`}<button class="btn btn--main" disabled=${busy}>${busy ? 'Signing in' : 'Sign in'}</button></form>
    <div class="door__or"><${Button} kind="quiet" onClick=${lookAround}>Look round an example house<//></div></div></main>`;
}
void Note;
