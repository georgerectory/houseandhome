// sums.js - which rooms are playing the same thing.
/** Rooms playing one tune are one group: [{ key, title, artist, list }]. */
export function groups(speakers, state) {
  const by = new Map();
  for (const d of speakers) { const s = state(d.id); if (!s?.playing) continue; const key = `${s.title}|${s.artist}`; if (!by.has(key)) by.set(key, { key, title: s.title, artist: s.artist, list: [] }); by.get(key).list.push(d); }
  return [...by.values()].sort((a, b) => b.list.length - a.list.length);
}
/** Rooms said the way a person would: "Kitchen, Snug and Living room". */
export const sayRooms = (names) => (names.length < 2 ? names[0] ?? '' : `${names.slice(0, -1).join(', ')} and ${names.at(-1)}`);
