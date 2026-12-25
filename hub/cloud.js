// cloud.js - the hub's one errand outside: once an hour it reads rules
// offered in conversation, and once a day it leaves a line of meter
// totals. It signs in as the household's `hub` account, which the
// database lets do exactly that. It never holds the service key, and
// with no internet the house does not notice.

export function createCloud({ url, key, email, password, household, property }, { get = fetch } = {}) {
  let token = null; let until = 0;
  const call = async (path, { method = 'GET', body, headers = {} } = {}) => { const r = await get(`${url}${path}`, { method, signal: AbortSignal.timeout(15_000), headers: { apikey: key, 'content-type': 'application/json', ...(token ? { authorization: `Bearer ${token}` } : {}), ...headers }, body: body === undefined ? undefined : JSON.stringify(body) }); if (!r.ok) throw new Error(`The database said ${r.status}.`); const text = await r.text(); return text ? JSON.parse(text) : null; };
  const signIn = async () => { if (token && Date.now() < until) return; token = null; const s = await call('/auth/v1/token?grant_type=password', { method: 'POST', body: { email, password } }); token = s.access_token; until = Date.now() + (s.expires_in - 120) * 1000; };
  return {
    async offers() { await signIn(); return call(`/rest/v1/home_rules?select=id,key,kind,name,body,why&status=eq.proposed&household_id=eq.${household}`); },
    async leave(day, sums) {
      await signIn(); const row = Object.fromEntries(Object.entries(sums).filter(([, v]) => v !== null && v !== undefined && !Number.isNaN(v)));
      const had = await call(`/rest/v1/home_days?property_id=eq.${property}&on_date=eq.${day}&select=id`, { method: 'PATCH', body: row, headers: { prefer: 'return=representation' } });
      if (!had?.length) await call('/rest/v1/home_days', { method: 'POST', body: { household_id: household, property_id: property, on_date: day, ...row }, headers: { prefer: 'return=minimal' } });
    },
  };
}
