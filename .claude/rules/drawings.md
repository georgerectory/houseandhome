---
paths:
  - "app/scene/**"
  - "app/engine/model3d/**"
  - "app/engine/floorplan*/**"
  - "app/engine/survey/**"
  - "app/engine/takeoff/**"
  - "data/buildings/**"
---

# Drawings and quantities

`docs/BUILDING-MODEL.md` is the reference and `data/buildings/larch-house/sources/CHECKLIST.md`
the contract. Read them before changing geometry.

- The source drawings decide. A checker may fail a layout and say why; it
  may never move anything.
- Nothing here is measured until somebody measures it. Every figure names
  the drawing it came from, and a difference is reported, not absorbed.
- Plan `(x, y)` is world `(x, h, y)`: x east, y from north to south.
  Negating the last term is a mirror image that looks right.
- A stage is a structural state and owns walls and rooms. A variant is an
  arrangement of furniture in one stage. A fork is a copy;
  `stageDiff()` says what changed.
- Quantities come from `npm run takeoff`, each with its working in words.
- A real house's drawing stays out of this repository. Only the example
  house is here.
