# app/ - how it fits together

No build step: what is here is what the browser runs. One page, hash
routes, one 10 KB library (`vendor/ui.js`: Preact, hooks, htm, signals).

## Layers

| Folder | Is | May import |
|---|---|---|
| `kernel/` | the house: vocabulary, commands, rules, history, places, time | nothing |
| `sim/` | an invented household living in a drawn house | kernel |
| `engine/` | the tested sums: budget, priority, roadmap, takeoff, Road Ahead, Marketplace, building model | engine, vendor |
| `domain/` | household sums: chores, shopping, recipes, dates, bills, goals, energy, capture | kernel, domain |
| `data/` | where rows come from and how they change | kernel, domain, vendor, data |
| `ui/` | tokens, components, charts, icons | kernel, vendor |
| `scene/` | the drawn house on a canvas | kernel, engine, vendor |
| `home/` | the running house in this page, asking it to do things, and what the planning screens share (`home/plans/`) | all above except modules, and of `shell/` only the words and the address bar |
| `shell/` | frame, router, registry, find-or-add, words | all above |
| `modules/<id>/` | one screen each | all above, and `modules/house/` for the drawing |

`tests/unit/layers.test.mjs` holds this. Kernel, sim, engine and domain
are pure: no DOM, no fetch, no clock of their own.

## A module

A line in `shell/registry.js`, an optional one-line answer in
`shell/lines.js`, and `modules/<id>/view.js`:

```js
import { html } from '../../vendor/ui.js';
import { Page, Section, Schedule, Row } from '../../ui/kit.js';
export default function Bills({ route }) {           // route: { id, rest: [], query: {} }
  return html`<${Page} title="Bills" lede="One plain sentence, or none.">...<//>`;
}
```

- **Rows people change** (shopping, jobs, dates): `rows(table)`, `add`,
  `patch`, `close`, `together` from `data/store.js`. Each returns
  `{ undo }`; pass it to `say('Milk added', { undo })`. Reading `rows()`
  while rendering subscribes.
- **The diary**: `diary()` from `data/diary.js`, never the rows behind it:
  what comes round again is written out on each of its days there.
- **Presents, goals and bills**: through `data/mine.js`, counts included.
- **A form**: `home/edit.js` says what can be asked about each everyday
  thing; `ui/form.js` draws it and `kernel/fields.js` turns the answers
  into a row, sending only what was changed. A new field goes there.
- **Plans rows** (projects, money, Road Ahead, Marketplace): `usePlans('house' | 'road' | 'market')`
  from `data/plans.js`. Read only, always.
- **What it used and cost**: `record()` from `home/record.js` is the one
  book of days, payments, readings, jobs and dinners; `domain/measures.js`
  says what is usual and why it changed. Never add payments up again
  somewhere else: lead there with `#/data?see=<measure>`.
- **A chart**: `ui/plots.js` for what a finger reads, `ui/charts.js` for
  the small ones. Each has its numbers as a table (`AsTable`).
- **The house**: `home`, `stateOf(id)`, `beat`, `minute`, `caught` from
  `home/runtime.js`; `send`, `hold`, `open`, `scene` from `home/control.js`.
  `caught.value < 1` means the week is still being worked out: say so.
- **Place in the page** (tab, filter, what is open) goes in the address:
  `setQuery({ tab: 'x' })` and `route.query.tab`; a thing of its own is
  `#/recipes/<id>`, read from `route.rest[0]`.
- Remembered conveniences: `data/prefs.js`. Nothing that a sum rests on.
- Own drawing? `await styles(import.meta.url)` and a `style.css` beside
  the view, every class starting with the module's id. Otherwise compose
  `ui/kit.js` and write no CSS.
- Old engines that return HTML strings (they escape for themselves) go
  through `<${Html} of=${string} />`. Nothing else may.

## The drawing

`scene/scene.js` puts it together; each part beside it does one thing.
`draw.js` is the building and `stand.js` where each thing goes, both pure.
`shapes.js` is what each kind looks like, drawn with `pen.js`: a new kind
of device needs a shape there, or the test fails. `camera.js` is where it
is seen from, `sight.js` the side nothing hides it from, and `hands.js` the
fingers, wheel and keys that move it.

A screen uses it through `modules/house/drawing.js`, never by itself.
What to look at goes in the address (`room`, `floor`, `see`, `layer`,
`above`), so Back and a link both work. What a person has hidden is kept on
the device in `modules/house/shown.js`. Hiding a thing never switches it.

## With no connection

`sw.js` keeps one whole version of the app on the device and nothing
else. `data/kept.js` keeps the lists as last read, and changes wait in
line until there is a connection. `shell/updates.js` says when a newer
version is ready. Only the published site does this, so it is tried by
`node tools/check-offline.mjs` and not by opening the page here.

## How it looks and reads

- A measured drawing: hairlines and rows, not cards. No shadows, no
  boxes inside boxes, no pills around everything. One thing per screen
  may be big.
- Every colour and size from `ui/tokens.css`. Layout changes at 900px and
  1040px with `min-width`; never between 600 and 800. No `100vw`, no raw
  `vh`, no static inline style (a custom property is fine).
- Colour means something: yellow is on, or yours to press. Red is only
  for danger. Never colour alone.
- At twice the text size the frame sets `data-large` on the page: a row
  that would be squeezed stacks. The check opens every screen that way.
- Targets 44px, never under 24. Everything works by keyboard. Anything
  dragged can also be done by pressing.
- Words: name, state, number. British English, sentence case, no full
  stop on a label, no exclamation, no emoji. If a line only explains the
  screen, delete it.
- A figure nobody has confirmed says so beside it, once, quietly. A sum
  is never "you can afford this". Unknown is "Not known", never 0.
- Charts from `ui/charts.js`, each with its numbers as a table.
