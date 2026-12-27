// door.js - the way in: sign in, or look round an invented house.
import { html, useState } from '../vendor/ui.js';
import { Button, Icon } from '../ui/kit.js';
import { signIn, lookAround, trouble } from '../data/session.js';

export function Door() {
  const [busy, setBusy] = useState(false); const [bad, setBad] = useState(null); const [seen, setSeen] = useState(false); const why = bad ?? trouble.value;
  const go = async (e) => { e.preventDefault(); const f = new FormData(e.currentTarget); setBusy(true); setBad(null); const no = await signIn(f.get('username'), f.get('password')); setBusy(false); setBad(no); };
  return html`<main class="door" id="main"><div class="door__card"><${Icon} name="house" large /><h1>House & Home</h1>
    <form class="stack" onSubmit=${go}><label class="field"><span>Name</span><input name="username" autocomplete="username" autocapitalize="none" spellcheck="false" aria-describedby=${why ? 'door-why' : null} required /></label>
      <div class="field"><label for="door-password">Password</label><div class="door__pass"><input id="door-password" name="password" type=${seen ? 'text' : 'password'} autocomplete="current-password" autocapitalize="none" spellcheck="false" aria-describedby=${why ? 'door-why' : null} required /><${Button} kind="quiet" icon=${seen ? 'unseen' : 'eye'} label=${seen ? 'Hide the password' : 'Show the password'} title=${seen ? 'Hide the password' : 'Show the password'} onClick=${() => setSeen(!seen)} /></div></div>
      <p class="t-alarm" id="door-why" role="alert">${why}</p><button class="btn btn--main" disabled=${busy}>${busy ? 'Signing in' : 'Sign in'}</button></form>
    <div class="door__or"><p class="t-2 t-s">No account? Look round a made-up house. Nothing you do there is sent anywhere.</p><${Button} onClick=${lookAround}>See the example<//></div></div></main>`;
}
