---
paths:
  - "app/**"
  - "*.html"
---

# The app

`app/README.md` is the contract: layers, how a module is made, how it
looks and reads. These are the parts that have caused trouble.

- No build step. What is in `app/` is what the browser runs. One library
  (`app/vendor/ui.js`); do not add another.
- Layers go one way, and `tests/unit/layers.test.mjs` holds them. A sum
  is a pure function with a test, not something inside a view.
- Every colour and size comes from `app/ui/tokens.css`. Layout changes at
  900px and 1040px, `min-width` only, never between 600 and 800: that is
  where an iPad held upright sits.
- `100%`, not `100vw`. `dvh` or `svh`, not `vh`. Safe areas on all four
  sides of anything fixed. Text a person types is 16px or more, or iOS
  zooms.
- Targets 44px, never under 24. WCAG 2.2 AA. Never colour alone.
  Everything works by keyboard, and nothing fixed may cover the focus.
  Anything dragged can also be done by pressing.
- Focus is a `box-shadow` ring. As an `outline` the token is invalid and
  the ring silently vanishes.
- Every chart answers a question in words and has its numbers as a table.
- Presents, goals and bills are read through `app/data/mine.js`, counts and
  one-line answers included.
- A new screen needs example rows, or it opens empty and the check fails.
- A list that belongs to the household is shown with or without a house:
  try `#/buying` with none chosen as well as with one.
- Before calling it done: `node tools/check-app.mjs <module>`, `node
  tools/check-app.mjs forms` if a form changed, then
  `npm run look`, and look at it at phone, iPad and wide in both themes.
