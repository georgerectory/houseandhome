# Vendored libraries

Everything the browser runs is in this repository. Nothing is loaded from
a third-party host, so the content security policy can refuse one.

| File | From | Version |
|---|---|---|
| `ui.js` | preact, htm, @preact/signals | 11.3.0, 3.1.1, 2.12.0 |
| `supabase.js` | @supabase/supabase-js | 2.121.0 |
| `three.js` | three, with addons/lines and OrbitControls | 0.188.0 |
| `leaflet/` | leaflet | see its README |

The three `.js` files are single-file ES module bundles made with
`node tools/vendor.mjs <empty folder>`. Never edit them by hand.

`three.js` holds only the parts the drawings use, listed in
`tools/vendor.mjs`. That keeps it smaller than the full minified build,
which three no longer ships. A drawing that needs another part adds its
name there; a unit test compares the two.
