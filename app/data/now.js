// now.js - the one clock. A test or a picture can hold it still with
// ?at=2027-01-14T18:20; nothing else may set it.
const at = typeof location === 'undefined' ? null : new URLSearchParams(location.search).get('at');
export const HELD = at && Number.isFinite(Date.parse(at)) ? Date.parse(at) : null;
export const now = () => HELD ?? Date.now();
