// main.js - start here. Opens the door, then the house.
import { html, render, effect } from './vendor/ui.js';
import { mode, begin, whenWriteFails } from './data/session.js';
import { start } from './home/runtime.js';
import { Frame } from './shell/frame.js';
import { Door } from './shell/door.js';
import { say } from './ui/kit.js';
import { keepUp } from './shell/updates.js';

whenWriteFails((e, again) => say(`Not saved, so it has been put back. ${e.message}`, { again, ms: 30_000 }));
const App = () => (mode.value === 'starting' ? html`<div class="wait"><span class="sr">Opening</span></div>` : mode.value === 'none' ? html`<${Door} />` : html`<${Frame} />`);
render(html`<${App} />`, document.getElementById('app'));
let running = false;
effect(() => { if (['example', 'live'].includes(mode.value) && !running) { running = true; start(); } });
begin(); keepUp();
