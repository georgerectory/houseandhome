# Vendored libraries

Everything the browser runs is in this repository. Nothing is loaded from
a third-party host, so the content security policy can refuse one.

| File | From | Version |
|---|---|---|
| `ui.js` | preact, htm, @preact/signals | 11.3.0, 3.1.1, 2.12.0 |
| `supabase.js` | @supabase/supabase-js | 2.121.0 |
| `three.module.min.js` | three | 0.169.0 |
| `three-lines.js` | three, examples/jsm/lines | 0.169.0 |
| `leaflet/` | leaflet | see its README |

`ui.js`, `supabase.js` and `three-lines.js` are single-file ES module
bundles made with `node tools/vendor.mjs`. Never edit them by hand.

three stays at 0.169.0 on purpose: later releases no longer ship a
minified build, and an unminified one is three times the download on a
wall panel.
