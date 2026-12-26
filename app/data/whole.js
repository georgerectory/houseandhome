// whole.js - all of a list, however long. The database answers a question
// with a thousand rows at most and does not say that it stopped, so a list
// read once would lose its end without a word.
const PAGE = 1000;
export async function whole(ask) {
  const out = [];
  for (let from = 0; ; from += PAGE) { const r = await ask.range(from, from + PAGE - 1); if (r.error) return r; out.push(...r.data); if (r.data.length < PAGE) return { data: out, error: null }; }
}
