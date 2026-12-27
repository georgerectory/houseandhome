// moving.js - what there is to find out, do and write down on moving into
// a house in England, in the order it matters, and which of it is known.
//
// Everything is worked out from the household's own lists. A stop tap that
// is already in Records is never asked for. What no list can show (a
// letter sent, a button pressed) is a tick, kept in `setup`. It never asks
// for a code, a PIN or a password: only where one is kept.
//
// `a` below is everything the app knows: the lists by name, the members,
// `house` (is it drawn, has it a computer, what is linked) and `today`.
import { addDays, daysBetween } from '../kernel/time.js';
import { dueOn } from './chores.js';
import { dueNext } from './bills.js';
import { reads } from './use.js';

const two = (n) => String(n).padStart(2, '0');
/** So many months on, and still a day: 31 August and six is 28 February. */
export const monthsOn = (key, n) => { const [y, m, d] = key.split('-').map(Number); const at = y * 12 + m - 1 + n; const yy = Math.floor(at / 12); const mm = (at % 12) + 1; return `${yy}-${two(mm)}-${two(Math.min(d, new Date(Date.UTC(yy, mm, 0)).getUTCDate()))}`; };

// --- Finding a fact in the lists -----------------------------------------
const live = (r) => !['closed', 'cancelled'].includes(r.status) && r.is_active !== false;
/** "Stop tap: under the sink" is a thing and what is known of it. */
export function said(title) { const i = title.indexOf(': '); const answer = i < 0 ? '' : title.slice(i + 2).trim(); return { name: i < 0 ? title : title.slice(0, i), answer: answer ? answer[0].toUpperCase() + answer.slice(1) : null }; }
const record = (re, ...kinds) => (a) => a.records.find((r) => live(r) && (!kinds.length || kinds.includes(r.kind)) && re.test(said(r.title).name)) ?? null;
/** "Yes" is not a place: it counts once it says where, or has a picture. */
const place = (re) => (a) => a.records.find((r) => live(r) && re.test(said(r.title).name) && (said(r.title).answer || r.notes || r.url)) ?? null;
const bill = (category, re = /./) => (a) => a.bills.find((b) => live(b) && b.category === category && re.test(b.name)) ?? null;
/** Somebody by trade. Older rows say it in `relation`, with a yes. */
const trade = (re) => (a) => a.people.find((p) => live(p) && p.kind !== 'member' && re.test(`${typeof p.trade === 'string' ? p.trade : ''} ${p.trade ? p.relation ?? '' : ''} ${p.trade ? p.notes ?? '' : ''}`)) ?? null;
const login = (re) => (a) => a.logins.find((l) => live(l) && re.test(l.service) && l.where_kept) ?? null;
const chore = (re) => (a) => a.chores.find((c) => live(c) && re.test(c.title)) ?? null;
const meter = (id) => (a) => reads(a.readings, id)[0] ?? null;
const event = (re) => (a) => a.events.find((e) => live(e) && re.test(e.title)) ?? null;
const any = (...find) => (a) => { for (const f of find) { const r = f(a); if (r) return r; } return null; };
const linked = (...kinds) => (a) => (kinds.some((k) => a.house.kinds.has(k)) ? { linked: true } : null);

// --- Ways of answering ----------------------------------------------------
/** One question, answered where it stands, and kept as a record. */
const ask = (q, name, like, kind = 'where', x = {}) => ({ ask: { q, like, ...x }, list: 'records', keeps: (v) => ({ title: `${name}: ${v}`, kind }) });
/** Where a code or a password is kept is a login, which no shared screen
 *  is ever shown. */
const kept = (q, service, like) => ({ ask: { q, like, hint: 'Never the code or the password itself', never: true }, list: 'logins', keeps: (v) => ({ service, category: 'Home', where_kept: v }) });
const form = (list, give = {}, word = 'Write it down') => ({ list, give, word });
const go = (to, word) => ({ to, word });
const say = (text) => ({ say: text });
const again = (title, every_days, minutes, x = {}) => form('chores', { title, every_days, minutes, kind: 'look after', ...x }, 'Add it to the jobs');
/** Four figures in a row is a code, whatever it was meant to be. */
export const looksLikeCode = (v) => (/\d(?:[\s.-]?\d){3,}/.test(v) ? 'That looks like the code itself. Say only where it is kept' : null);

// --- What may not be here -------------------------------------------------
/** One "no" takes everything that hangs on it off the list. `no` is what
 *  the button says; `seen` finds that it is here without being told. */
export const FITS = {
  own: { is: 'Our own, not rented', no: 'We rent', seen: any(bill('mortgage'), record(/stamp duty|^title\b|completion statement/i)) },
  mortgage: { is: 'A mortgage', no: 'No mortgage', of: 'own', seen: bill('mortgage') },
  gas: { is: 'Gas', no: 'No gas here', seen: any(meter('gas'), record(/^gas\b/i), linked('gas_meter')) },
  boiler: { is: 'A boiler', no: 'No boiler', seen: any(record(/^boiler/i), linked('boiler')) },
  fire: { is: 'A chimney, fire or stove', no: 'No fire or stove', seen: any(record(/chimney|stove|sweep/i), trade(/sweep/i)) },
  alarm: { is: 'A burglar alarm', no: 'No burglar alarm', seen: login(/alarm/i) },
  car: { is: 'A car', no: 'No car', seen: any(record(/./, 'mot'), bill('insurance', /car/i)) },
  pet: { is: 'A pet', no: 'No pet', seen: trade(/\bvet/i) },
  solar: { is: 'Solar panels', no: 'No solar panels', seen: linked('solar') },
  septic: { is: 'A septic tank', no: 'No septic tank', seen: record(/septic/i) },
  old: { is: 'Built before 2000', no: 'Built since 2000', of: 'own' },
  newbuild: { is: 'Built in the last two years', no: 'Not a new house', of: 'own' },
};

export const GROUPS = [
  { id: 'before', title: 'Before the keys', from: -Infinity }, { id: 'evening', title: 'The first evening', from: 0 }, { id: 'week', title: 'The first week', from: 1 }, { id: 'month', title: 'The first month', from: 7 },
  { id: 'half', title: 'Months two to six', from: 31 }, { id: 'round', title: 'What comes round', from: 31 }, { id: 'app', title: 'Setting up the app', from: null },
];

// --- The list -------------------------------------------------------------
const some = (list, one, many = `${one}s`) => { const n = list.filter(live).length; return `${n.toLocaleString('en-GB')} ${n === 1 ? one : many}`; };
/** `name` is what it is called once it is known, and `tells` what is then
 *  said of it, where one row does not say it all. `each`: every member does
 *  their own. `ends` is a last day, from the day of the keys or from a row.
 *  `comes` goes on coming round after it is known. `past` is no
 *  use to anybody once the keys are here. */
const T = (group, key, title, kind, why, x = {}) => ({ group, key, title, kind, why, name: null, each: false, fits: null, unlocks: null, where: null, known: () => null, ends: null, comes: false, past: false, tells: null, ...x });
const EMERGENCY = 'Goes on the page for when something goes wrong.'; const COMES = 'It comes up in Jobs when it is due.';
export const THINGS = [
  T('before', 'home-insurance', 'Start the buildings insurance', 'bill', 'It has to begin on the day contracts are exchanged, not the day you get the keys. Insure what the house would cost to rebuild, not what you paid.', { name: 'Home insurance', fits: 'own', known: any(record(/home|building|house/i, 'insurance'), bill('insurance', /home|building|house/i)), where: form('records', { title: 'Home insurance', kind: 'insurance' }), unlocks: 'You are told before it runs out.' }),
  T('before', 'solicitor', 'Save your solicitor\'s number', 'person', 'Papers, receipts and questions go through them for months after the move.', { name: 'Solicitor', fits: 'own', known: trade(/solicitor|conveyanc|lawyer/i), where: form('people', { trade: 'Solicitor' }, 'Add them'), unlocks: 'One press rings them.' }),
  T('before', 'removals', 'Book the removal firm', 'person', 'Good firms fill up. Ask for prices four to six weeks ahead, and fix the day once contracts are exchanged.', { name: 'Removal firm', known: any(trade(/remov/i), event(/removal|removers|moving (day|van)/i)), where: form('people', { trade: 'Removals' }, 'Add them'), past: true }),
  T('before', 'ask-seller', 'Ask what only the last owner knows', 'job', 'It is easier to ask before they have gone than after.', { where: { copy: 'Before we get the keys, could you tell us: where the stop tap, the gas lever and the fuse board are; where each meter is, and its cupboard key; how the heating and hot water are worked, and who services the boiler; which days the bins go; who looks after the alarm; who else has a key; and which fences are yours?', word: 'Copy the questions' }, unlocks: 'Their answers fill in most of the first evening.', past: true }),
  T('before', 'seller-forms', 'Read the seller\'s two forms', 'paper', 'One says where the stop tap and meters are and who looks after each fence. The other says what is being left behind.', { name: 'The seller\'s forms', fits: 'own', known: record(/property information|\bTA ?(6|10)\b|fittings/i), where: form('records', { title: 'Property information form', kind: 'papers' }) }),
  T('before', 'survey', 'Turn the survey into jobs', 'paper', 'It is the first list of what the house needs.', { name: 'The survey', fits: 'own', known: record(/survey/i), where: say('Here is the survey of our house. Make a job of each fault in it, the soonest first, and keep the report in Records.'), unlocks: 'Each fault becomes a job in Projects.' }),
  T('before', 'broadband', 'Order the broadband', 'bill', 'A new full fibre line can take four to six weeks. Order it once contracts are exchanged, not before.', { name: 'Broadband', known: bill('broadband'), where: say('We have ordered broadband from [company], starting on [day], at £[amount] a month until [day].'), unlocks: 'You are told before the price goes up.' }),
  T('before', 'post', 'Have your post sent on', 'date', 'It stops letters about you reaching whoever lives there next. Order it a week or two ahead. It lasts three, six or twelve months.', { name: 'Post sent on', known: record(/post (redirect|sent)|redirect/i), ends: (a, k, r) => r?.ends_on ?? null, where: form('records', { title: 'Post redirection', kind: 'papers' }), unlocks: 'Its last day is counted down here.' }),
  T('before', 'leave-old', 'Tell them you are leaving the old home', 'job', 'Energy wants 48 hours, and a metered water company five working days. Then the council, the broadband and the insurer.'),
  T('before', 'old-devices', 'Take smart things off your account', 'job', 'Anything staying at the old home: take it off your account, then reset it, before you hand it over.', { past: true }),
  T('before', 'first-box', 'Pack one box for the first night', 'job', 'Kettle, bedding, medicine, chargers, a torch, bulbs, toilet roll and a few tools.', { past: true }),

  T('evening', 'meters', 'Read the meters', 'fact', 'It settles where your bills begin. Take a photograph of each as well.', { name: 'First readings', parts: [{ name: 'Electricity', known: meter('electricity'), where: form('readings', { meter: 'electricity' }) }, { name: 'Gas', fits: 'gas', known: meter('gas'), where: form('readings', { meter: 'gas' }) }, { name: 'Water', maybe: true, known: meter('water'), where: form('readings', { meter: 'water' }) }], unlocks: 'After the second reading, Data can say what the house uses.' }),
  T('evening', 'stop-tap', 'Find the stop tap', 'fact', 'It turns the water off in a leak, and is often under the kitchen sink. Turn it once, to be sure that it moves.', { name: 'Stop tap', known: place(/^(inside |indoor |main |water )?stop ?(tap|cock)/i), where: ask('Where is it?', 'Stop tap', 'Under the kitchen sink, a quarter turn'), unlocks: EMERGENCY }),
  T('evening', 'gas-lever', 'Find the gas lever', 'fact', 'It turns the gas off. When the lever lies across the pipe, the gas is off.', { name: 'Gas lever', fits: 'gas', known: place(/gas.*(lever|tap|valve|shut|off)/i), where: ask('Where is it?', 'Gas lever', 'By the meter, in the box outside'), unlocks: EMERGENCY }),
  T('evening', 'fuse-board', 'Find the fuse board', 'fact', 'When one room goes dark, this is where to look first.', { name: 'Fuse board', known: place(/fuse ?(board|box)|consumer unit/i), where: ask('Where is it?', 'Fuse board', 'Hall cupboard, top shelf'), unlocks: EMERGENCY }),
  T('evening', 'smoke-alarms', 'Press the button on every smoke alarm', 'job', 'Before anybody sleeps here. If one says nothing, change its battery, or the alarm.', { name: 'Smoke alarms', known: (a) => { const c = chore(/smoke/i)(a); return c && a.logs.some((l) => l.chore_id === c.id && !l.undone && !l.skipped) ? c : null; } }),
  T('evening', 'co-alarm', 'Find the carbon monoxide alarm', 'fact', 'It belongs in any room with a boiler, a fire or a stove. If there is none, buy one tomorrow.', { name: 'Carbon monoxide alarm', fits: ['gas', 'boiler', 'fire'], known: place(/carbon monoxide|\bCO alarm/i), where: ask('Where is it?', 'Carbon monoxide alarm', 'By the boiler, in the utility room') }),
  T('evening', 'keys', 'Count the keys', 'fact', 'Doors, windows, the shed, the meters. Then ask who else has one.', { name: 'Keys', known: login(/^(spare |house )?keys/i), where: kept('How many, and who else has one?', 'House keys', 'Three sets, and one with next door'), unlocks: 'Kept with the logins, so it is never on a shared screen.' }),
  T('evening', 'heating', 'See how the heating is worked', 'fact', 'Take a photograph of the controls before you touch them.', { name: 'Heating', known: any(place(/^(heating|hot water|thermostat)/i), linked('radiator')), where: ask('How is it worked?', 'Heating', 'A dial in the hall, and a timer on the boiler') }),
  T('evening', 'alarm', 'Say where the alarm code is kept', 'fact', 'Not the code: only where it is kept, and who knows it. Have the code changed when you can.', { name: 'Alarm code', fits: 'alarm', known: login(/alarm/i), where: kept('Where is it kept, and who knows it?', 'Burglar alarm', 'In the password manager. We both know it') }),
  T('evening', 'two-numbers', 'Learn two numbers: 105 and 0800 111 999', 'person', '105 is for a power cut. 0800 111 999 is for a smell of gas or a carbon monoxide alarm, day and night. Both are free.', { name: '105 and 0800 111 999', where: go('#/moving/emergency', 'See the page') }),

  T('week', 'photos', 'Photograph each empty room', 'job', 'Before it is unpacked. Damage, or something missing that was meant to stay, is best said at once.'),
  T('week', 'locks', 'Change the locks', 'job', 'Nobody can say who else has a key.', { name: 'Locks changed', fits: 'own', known: trade(/locksmith/i), where: form('people', { trade: 'Locksmith' }, 'Add a locksmith') }),
  T('week', 'left-behind', 'Take over what was left connected', 'job', 'A camera, doorbell, lock or thermostat may still answer to the last owner until it is off their account.'),
  T('week', 'outside-tap', 'Find the outside stop tap', 'fact', 'The second way to stop the water. Some serve the house next door too.', { name: 'Outside stop tap', known: place(/(outside|street|pavement|external).*stop ?(tap|cock)/i), where: ask('Where is it?', 'Outside stop tap', 'Under the small lid by the gate'), unlocks: EMERGENCY }),
  T('week', 'energy', 'Find out who supplies the energy', 'bill', 'You are on the last supplier\'s standard prices until you choose.', { name: 'Energy', known: bill('energy'), where: say('Our gas and electricity come from [company]. We pay £[amount] a month, and the deal ends on [day].'), unlocks: 'It goes in Bills, and you are told when the deal ends.' }),
  T('week', 'water', 'Tell the water company', 'bill', 'You cannot choose the company, so there is nothing to compare. Give them the reading if there is a meter.', { name: 'Water', known: bill('water'), where: say('Our water company is [company]. We pay £[amount] every [month or half year].') }),
  T('week', 'council-tax', 'Tell the council', 'bill', 'Council tax starts on the day the house is yours. A week before is not too soon.', { name: 'Council tax', known: bill('council_tax'), where: say('Our council tax is band [letter], £[amount] a month, to [council].'), unlocks: 'It goes in Bills, with the months nothing is paid.' }),
  T('week', 'contents', 'See that your things are insured here', 'bill', 'The policy for the old home may not follow you.', { name: 'Contents insurance', known: any(record(/content|home/i, 'insurance'), bill('insurance', /content|home/i)), where: form('records', { title: 'Contents insurance', kind: 'insurance' }) }),
  T('week', 'car-insurer', 'Tell the car insurer', 'job', 'Before the car spends a night here. A policy can fail if they are not told.', { name: 'Car insurance', fits: 'car', known: bill('insurance', /car/i) }),
  T('week', 'tv-licence', 'Move the TV licence', 'bill', 'It does not move by itself.', { name: 'TV licence', known: bill('tv_licence'), where: say('We have moved the TV licence. It is £[amount], due on [day].') }),
  T('week', 'bins', 'Find out the bin days', 'date', 'The council lists them by address. Type "Bins out every Tuesday" in the calendar and it comes round by itself.', { name: 'Bin days', known: any(event(/\bbins?\b|recycling|refuse/i), record(/\bbins?\b/i)), where: go('#/calendar', 'Open the calendar') }),
  T('week', 'stamp-duty', 'Get the stamp duty receipt', 'paper', 'The return is due within 14 days of completion, and a late one costs a penalty. Ask the solicitor whether it has gone.', { name: 'Stamp duty', fits: 'own', ends: (a, keys) => (keys ? addDays(keys, 14) : null), known: record(/stamp duty|\bSDLT\b/i), where: form('records', { title: 'Stamp duty receipt', kind: 'papers' }) }),
  T('week', 'mortgage', 'Watch for the first mortgage payment', 'bill', 'The first is larger than the rest: the days since completion are added to it.', { name: 'Mortgage', fits: 'mortgage', known: bill('mortgage'), where: say('Our mortgage is with [lender], £[amount] a month from [day]. The deal ends on [day].'), unlocks: 'The end of the deal is counted down here.' }),
  T('week', 'neighbours', 'Meet the neighbours', 'person', 'Ask which day the bins go, and who shares the drain, the drive and the fence.', { name: 'Neighbours', known: (a) => a.people.find((p) => live(p) && /next door|neighbour/i.test(`${p.relation ?? ''} ${p.notes ?? ''}`) && !p.trade) ?? null, where: form('people', { relation: 'Next door' }, 'Add them'), unlocks: 'Their birthdays, cards and numbers are looked after with everybody else\'s.' }),
  T('week', 'router', 'Say where the router password is kept', 'fact', 'Keep the old network\'s name and password if you can, and everything you own joins by itself.', { name: 'Broadband and router', known: login(/router|broadband|wi-?fi|network/i), where: kept('Where is it kept?', 'Broadband and router', 'In the password manager, and on a card in the study') }),

  T('month', 'licence', 'Change your driving licence', 'job', 'It is free on GOV.UK. Leaving it can mean a fine of up to £1,000.', { name: 'Driving licence', each: true }),
  T('month', 'log-book', 'Change the car\'s log book', 'job', 'Free, on GOV.UK, and separate from the licence.', { name: 'Log book', fits: 'car' }),
  T('month', 'vote', 'Register to vote here', 'job', 'It does not follow you, and nobody can do it for somebody else.', { name: 'Registered to vote', each: true }),
  T('month', 'tax-office', 'Tell the tax office', 'job', 'Tax letters and codes go to the last address they were given.', { name: 'Tax office told', each: true }),
  T('month', 'doctor', 'Join a doctor\'s surgery', 'job', 'Now, not when somebody is ill. Hospital letters go to the last address given. Then the dentist and the optician.', { name: 'Doctor', each: true }),
  T('month', 'banks', 'Tell the banks, work and pensions', 'job', 'Then the shops that still have the old address. Letters go on going there until each one is told.'),
  T('month', 'microchip', 'Change the pet\'s microchip', 'job', 'The chip has to lead to you. Find a vet near here at the same time.', { name: 'Vet', fits: 'pet', known: trade(/\bvet/i), where: form('people', { trade: 'Vet' }, 'Add the vet') }),
  T('month', 'boiler', 'Write down the boiler', 'fact', 'Anybody who mends it asks for the make and model first. They are on its label.', { name: 'Boiler', fits: 'boiler', known: any(record(/^boiler$/i, 'warranty', 'manual', 'number', 'where'), record(/^boiler (make|model)/i)), where: ask('What does its label say?', 'Boiler', 'Make, model and the year it went in', 'number') }),
  T('month', 'boiler-service', 'Find when the boiler was last serviced', 'date', 'Most warranties end if a yearly service is missed.', { name: 'Boiler service', fits: 'boiler', comes: true, known: any(bill('maintenance', /boiler/i), record(/boiler service|gas safety/i), event(/boiler service/i)), where: form('records', { title: 'Boiler service', kind: 'certificate', device: 'boiler' }), unlocks: 'The next one is called out before it is due.' }),
  T('month', 'trades', 'Save a plumber and an electrician', 'person', 'It is easier on a calm day than with water on the floor.', { name: 'Trades', known: trade(/plumb|electric/i), where: form('people', { trade: 'Plumber' }, 'Add one'), unlocks: EMERGENCY }),
  T('month', 'certificates', 'Gather the papers for past work', 'paper', 'Windows, electrics, boiler, extension, damp, roof. Whoever buys from you will ask for the same ones.', { name: 'Papers for past work', fits: 'own', known: record(/window|fensa|building (control|regulations)|completion cert|damp|guarantee|electrical (report|cert|install)|eicr/i), where: form('records', { title: 'Building control certificate', kind: 'certificate' }) }),
  T('month', 'extra-help', 'Join the extra help register', 'job', 'Free, and it means early help in a power cut. It covers a short illness too. Ask the energy and the water company.'),
  T('month', 'loft', 'Look in the loft', 'fact', 'Is there a tank, how deep is the insulation, is any of it boarded?', { name: 'Loft', known: place(/^(loft|attic)/i), where: ask('What is up there?', 'Loft', 'No tank, 200 mm of insulation, boarded in the middle', 'number'), unlocks: 'The heating sums stop guessing.' }),

  T('half', 'tax-band', 'Check the council tax band', 'date', 'The right to challenge it is widest in the first six months. It can go up as well as down, so look at the neighbours\' bands first.', { ends: (a, keys) => (keys ? monthsOn(keys, 6) : null) }),
  T('half', 'title-alerts', 'Set up alerts on your title', 'job', 'Free from the Land Registry. It writes to you if somebody tries to sell the house or borrow on it.', { fits: 'own' }),
  T('half', 'compare', 'Compare energy deals', 'job', 'With two or three readings of your own there is something better than a guess to compare.'),
  T('half', 'water-meter', 'Ask about a water meter', 'job', 'If there is none. It is free, and you can usually go back within two years.', { name: 'Water meter', known: any(meter('water'), record(/water meter/i), linked('water_meter')) }),
  T('half', 'fences', 'Find out whose fence is whose', 'fact', 'Before the first storm. It may be on the title or the seller\'s form, and it may be written nowhere.', { name: 'Fences', known: place(/fence|boundar/i), where: ask('Which are yours?', 'Fences', 'Ours is the left, looking from the road') }),
  T('half', 'drains', 'Find the drain covers', 'fact', 'Before the first blockage. Which are shared decides who pays.', { name: 'Drains', known: place(/drain|manhole|sewer/i), where: ask('Where are they?', 'Drains', 'One by the back door, one shared in the drive') }),
  T('half', 'asbestos', 'Ask about asbestos before drilling', 'fact', 'It is common in textured ceilings, floor tiles and garage roofs from before 2000.', { name: 'Asbestos', fits: 'old', known: record(/asbestos/i), where: ask('What was found, and where?', 'Asbestos', 'None in the survey. The garage roof is not tested', 'papers') }),
  T('half', 'flood', 'Look up flooding and radon', 'job', 'GOV.UK says how likely each is by address. Flood warnings to your phone are free.', { name: 'Flooding and radon', known: record(/flood|radon/i) }),
  T('half', 'chimney', 'Have the chimney swept', 'person', 'Before the first fire. Twice a year for wood, once for smokeless fuel. Keep the certificate: an insurer may want it.', { name: 'Chimney sweep', fits: 'fire', known: any(trade(/sweep/i), record(/chimney|sweep/i)), where: form('people', { trade: 'Chimney sweep' }, 'Add the sweep') }),
  T('half', 'solar', 'Move the solar panels into your name', 'paper', 'So that what they earn comes to you. Check that they are owned and not leased.', { name: 'Solar panels', fits: 'solar', known: record(/solar/i), where: form('records', { title: 'Solar panels', kind: 'papers', device: 'solar' }) }),
  T('half', 'septic', 'Find the septic tank\'s papers', 'paper', 'The rules bind the owner. Find where it empties, and who emptied it last.', { name: 'Septic tank', fits: 'septic', known: record(/septic/i), where: form('records', { title: 'Septic tank', kind: 'papers' }) }),
  T('half', 'paint', 'Write down the paint and the tiles', 'fact', 'When you find the tins. One day you will want to match a wall.', { name: 'Paint', known: (a) => a.records.find((r) => live(r) && r.kind === 'finish') ?? null, where: ask('Which room, and what is it?', 'Paint', 'Hall is lime white, eggshell', 'finish') }),
  T('half', 'wills', 'Make or change your wills', 'paper', 'And find the paper that says who owns what share of the house. Only where they are kept is written here.', { name: 'Wills', known: record(/\bwills?\b/i), where: form('records', { title: 'Wills', kind: 'papers' }) }),

  T('round', 'title', 'Check the title when it comes', 'paper', 'Nine to eleven months is usual, and longer if there are questions. Look at the names and the plan.', { name: 'Title deeds', fits: 'own', known: record(/^title\b|title (deed|register|plan)|land registry/i), where: form('records', { title: 'Title register', kind: 'papers' }) }),
  T('round', 'mortgage-deal', 'Note when the mortgage deal ends', 'date', 'Look about six months before. If it is missed, the rate that follows is dearer.', { name: 'Mortgage deal', fits: 'mortgage', comes: true, known: (a) => a.bills.find((b) => live(b) && b.category === 'mortgage' && b.deal_ends_on) ?? record(/mortgage/i)(a), ends: (a, k, r) => r?.deal_ends_on ?? r?.ends_on ?? null, where: say('Our mortgage deal ends on [day]. Remind us six months before.') }),
  T('round', 'insurance-renewal', 'Look again at the home insurance', 'date', 'Three to four weeks before it renews.', { name: 'Home insurance', comes: true, known: (a) => a.records.find((r) => live(r) && r.kind === 'insurance' && r.ends_on && /home|building|house|content/i.test(r.title)) ?? a.bills.find((b) => live(b) && b.category === 'insurance' && /home|building|house|content/i.test(b.name) && (b.deal_ends_on || b.next_due_on)) ?? null, ends: (a, k, r) => r?.ends_on ?? r?.deal_ends_on ?? r?.next_due_on ?? null, where: form('records', { title: 'Home insurance', kind: 'insurance' }) }),
  T('round', 'mot', 'Write down the car\'s MOT and tax', 'date', 'By Direct Debit the tax renews without a word.', { name: 'Car MOT', fits: 'car', comes: true, known: record(/./, 'mot'), where: form('records', { title: 'Car MOT', kind: 'mot' }) }),
  T('round', 'test-alarms', 'Test the alarms every month', 'job', 'Smoke and carbon monoxide. A whole alarm wants replacing at ten years.', { name: 'Alarms tested', comes: true, known: chore(/smoke|test.*alarm/i), where: again('Test the smoke alarms', 30, 4), unlocks: COMES }),
  T('round', 'test-button', 'Press the fuse board\'s test button', 'job', 'Every three months. It proves the part that stops a bad shock. The power goes off until you switch it on again.', { name: 'Fuse board tested', comes: true, known: chore(/fuse|test button|consumer unit/i), where: again('Press the fuse board test button', 91, 5), unlocks: COMES }),
  T('round', 'turn-taps', 'Turn both stop taps', 'job', 'Twice a year, so that they still turn when it matters.', { name: 'Stop taps turned', comes: true, known: chore(/stop ?(tap|cock)/i), where: again('Turn the stop taps off and on', 182, 5), unlocks: COMES }),
  T('round', 'gutters', 'Clear the gutters', 'job', 'Late autumn, and after a big storm. Look at the roof from the ground while you are there.', { name: 'Gutters cleared', comes: true, known: chore(/gutter/i), where: again('Clear the gutters', 182, 60, { kind: 'outside', months: [4, 5, 11, 12] }), unlocks: COMES }),
  T('round', 'frost', 'Get ready for frost', 'job', 'The outside tap off and the pipes wrapped. Ask the insurer how many days the house may stand empty.', { name: 'Ready for frost', comes: true, known: chore(/frost|outside tap|lag /i), where: again('Outside tap off, pipes wrapped', 365, 20, { kind: 'outside', months: [10, 11] }), unlocks: COMES }),
  T('round', 'new-build', 'Tell the builder about faults in writing', 'date', 'All through the first two years. After that the cover may not pay for what could have been reported.', { name: 'The builder\'s two years', fits: 'newbuild', ends: (a, keys) => (keys ? monthsOn(keys, 24) : null) }),

  T('app', 'people', 'Say who lives here', 'person', 'Jobs, presents, goals and who paid all begin with a name.', { name: 'Who lives here', tells: (a) => a.members.map((m) => m.name).join(' and '), known: (a) => a.members[0] ?? null, where: say('Add [name] to our household.') }),
  T('app', 'drawing', 'Have the house drawn', 'fact', 'Send Claude a floor plan. The agent\'s will do, or a photograph of one drawn by hand.', { name: 'The drawing', known: (a) => (a.house.drawn ? { linked: true } : null), where: say('Here is a floor plan of our house. Draw it, and ask me about anything that is not clear.'), unlocks: 'House, Drawings, and every room by its own name.' }),
  T('app', 'computer', 'Give the house its own computer', 'fact', 'A small box in a cupboard that runs the lights and the heating, with or without the internet.', { name: 'The house\'s computer', known: (a) => (a.house.hub ? { linked: true } : null), where: say('Set up the house\'s own computer. Start with what to buy.'), unlocks: 'Everything in the House menu, live.' }),
  T('app', 'link-lights', 'Link the lights', 'fact', 'What is fitted already may do. Say what the switches and bulbs are.', { name: 'Lights', known: linked('ceiling_light', 'lamp', 'strip_light', 'outdoor_light'), where: say('Link our lights. They are [make].'), unlocks: 'Lights, scenes and "all off" from bed.' }),
  T('app', 'link-heating', 'Link the heating', 'fact', 'The boiler is read and never switched. The thermostat is what is changed.', { name: 'Heating', known: linked('radiator', 'heater'), where: say('Link our heating. The thermostat is [make].'), unlocks: 'Warmth and air, room by room.' }),
  T('app', 'link-sensors', 'Link smoke, leak and door sensors', 'fact', 'They are listened to. Nothing here can turn one off.', { name: 'Sensors', known: linked('smoke', 'leak', 'contact'), where: say('Link our smoke alarms, leak sensors and door sensors. They are [make].'), unlocks: 'Security, and a message when one speaks.' }),
  T('app', 'prices', 'Say what the energy costs', 'bill', 'The price of a unit and the daily charge are on the bill.', { name: 'Energy prices', tells: (a) => some(a.rates, 'price'), known: (a) => a.rates[0] ?? null, where: say('Here is our energy bill. Write down the unit prices, the daily charges and when they end.'), unlocks: 'Readings turn into pounds.' }),
  T('app', 'second-reading', 'Read the meters a second time', 'fact', 'A week or a month after the first: what is between two readings is what you used.', { name: 'Second reading', known: (a) => ['electricity', 'gas', 'water'].map((m) => reads(a.readings, m)).find((l) => new Set(l.map((r) => r.on_date)).size > 1)?.at(-1) ?? null, where: form('readings', { meter: 'electricity' }), unlocks: 'The first charts in Data.' }),
  T('app', 'jobs', 'Pick the regular jobs', 'job', 'There is a list ready, with honest times. Take what fits.', { name: 'Regular jobs', tells: (a) => some(a.chores, 'job'), known: (a) => a.chores.find(live) ?? null, where: go('#/chores', 'Open Jobs'), unlocks: 'A round of twenty minutes, shared out.' }),
  T('app', 'usuals', 'Pick what you buy every week', 'job', 'There is a list ready. Press the ones you know.', { name: 'The usuals', tells: (a) => some(a.products.filter((p) => p.is_staple), 'thing'), known: (a) => a.products.find((p) => live(p) && p.is_staple) ?? null, where: go('#/shopping', 'Open Shopping'), unlocks: 'Each is offered on the day it runs low.' }),
  T('app', 'dinners', 'Pick a few dinners', 'job', 'Start with what you already cook.', { name: 'Dinners', tells: (a) => some(a.recipes, 'recipe'), known: (a) => a.recipes.find(live) ?? null, where: go('#/recipes', 'Open Recipes'), unlocks: 'What a dinner needs goes on the shopping list.' }),
  T('app', 'bills', 'Go through the bills', 'bill', 'One at a time, in conversation, so that each says where its figure came from.', { name: 'Bills', tells: (a) => some(a.bills, 'bill'), known: (a) => a.bills.find(live) ?? null, where: say('Go through our bills with me, one at a time.'), unlocks: 'What the home costs in a month, and what is due next.' }),
  T('app', 'statement', 'Open a bank statement', 'bill', 'It is read on this device. You choose which lines are kept.', { name: 'Spending', tells: (a) => some(a.spend, 'payment'), known: (a) => a.spend.find(live) ?? null, where: go('#/data/statement', 'Choose the file'), unlocks: 'What was spent, by sort and by month.' }),
  T('app', 'birthdays', 'Put in the birthdays', 'person', 'Family first. The year can be left out.', { name: 'Birthdays', tells: (a) => some(a.people.filter((p) => p.kind !== 'member' && p.birthday), 'birthday'), known: (a) => a.people.find((p) => live(p) && p.kind !== 'member' && p.birthday) ?? null, where: form('people', {}, 'Add somebody'), unlocks: 'When to buy, when to post, and what they liked last time.' }),
  T('app', 'calendar', 'Put the next dates in the calendar', 'date', 'Type them as you would say them: "Dentist Tuesday 3pm".', { name: 'Calendar', tells: (a) => some(a.events, 'date'), known: (a) => a.events.find(live) ?? null, where: go('#/calendar', 'Open the calendar') }),
];
const BY_KEY = new Map(THINGS.map((t) => [t.key, t])); export const thing = (key) => BY_KEY.get(key) ?? null;

// --- What is settled, and by what ----------------------------------------
/** The end of a tick's key that says whose it is: short, and the same
 *  however the list of members is sorted. */
export const sideOf = (id) => String(id).toLowerCase().replace(/[^a-z0-9]/g, '').slice(0, 12) || 'x';
export const keyFor = (t, member) => (t.each && member ? `${t.key}-${sideOf(member.id)}` : t.key);
export const fitKey = (id) => `fits-${id}`;
export const KEYS_DAY = 'keys-day';
const tick = (a, key) => { const r = a.setup.find((s) => s.key === key); return r && r.state !== 'open' ? r : null; };
/** The day of the keys, or null when nobody has said. */
export const keysDay = (a) => { const r = tick(a, KEYS_DAY); return r?.state === 'done' ? r.on_date : null; };
/** Said that there is no day yet: it is not asked again. */
export const noDay = (a) => tick(a, KEYS_DAY)?.state === 'not_ours';
/** True, false, or null when nobody has said and nothing shows it. */
export function fit(a, id) {
  const f = FITS[id]; const r = tick(a, fitKey(id)); if (f.of && fit(a, f.of) === false) return false;
  return r ? r.state === 'done' : f.seen?.(a) ? true : null;
}
const out = (a, fits) => (Array.isArray(fits) ? fits.every((f) => fit(a, f) === false) : !!fits && fit(a, fits) === false);
/** { is, row, why, people }. `is`: known from the lists, done by a tick,
 *  not_ours, or open. */
export function settled(t, a) {
  const own = tick(a, t.key); if (own?.state === 'not_ours') return { is: 'not_ours', row: null, by: own };
  if (out(a, t.fits)) return { is: 'not_ours', row: null, by: null, fits: t.fits };
  if (t.each && a.members.length) { const people = a.members.map((m) => ({ member: m, by: tick(a, keyFor(t, m)) })); const mine = people.filter((p) => p.by?.state !== 'not_ours'); return { is: own || mine.every((p) => p.by) ? (mine.length ? 'done' : 'not_ours') : 'open', row: null, by: own, people }; }
  if (t.parts) { const parts = t.parts.filter((p) => !out(a, p.fits)).map((p) => ({ ...p, row: p.known(a) })); const all = parts.every((p) => p.row || p.maybe) && parts.some((p) => p.row); return { is: all ? 'known' : own ? 'done' : 'open', row: null, by: own, parts }; }
  const row = t.known(a); return row ? { is: 'known', row, by: own } : { is: own ? 'done' : 'open', row: null, by: own };
}
/** Every thing with how it stands, and its last day where it has one. */
export function everyThing(a) { const keys = keysDay(a); const here = keys && keys < a.today; return THINGS.map((t) => { const s = settled(t, a); if (here && t.past && s.is === 'open') s.is = 'gone'; return { ...t, ...s, last: ['not_ours', 'gone'].includes(s.is) ? null : t.ends?.(a, keys, s.row) ?? null }; }); }
export const isKnown = (t) => t.is === 'known' || t.is === 'done';
/** The groups, each with what is in it. What is not ours is not counted. */
export const groups = (all) => GROUPS.map((g) => { const list = all.filter((t) => t.group === g.id && !['not_ours', 'gone'].includes(t.is)); return { ...g, list, of: list.length, known: list.filter(isKnown).length }; });

/** The group that matters now. With no day given it is the first evening,
 *  and once a stretch is done, the next one with something in it. */
export function nowGroup(all, a) {
  const g = groups(all).filter((x) => x.from !== null); const keys = keysDay(a); const open = (x) => x.known < x.of; const at = (id) => g.find((x) => x.id === id);
  if (noDay(a) && open(at('before'))) return at('before'); if (keys && a.today < keys && open(at('before'))) return at('before');
  const day = keys ? Math.max(0, daysBetween(keys, a.today)) : 0; const after = g.filter((x) => x.id !== 'before');
  return after.find((x) => x.from <= day && open(x)) ?? after.find((x) => x.id !== 'round' && open(x)) ?? at('round');
}

/** The dates with a hard end that are still to come or still to do. */
export const hardDates = (all, today) => all.filter((t) => t.ends && t.last && (t.last >= today || !isKnown(t))).sort((x, y) => (x.last < y.last ? -1 : 1));
/** What goes on coming round, with the day it is next due, soonest first. */
export function comesRound(all, a) {
  return all.filter((t) => t.comes && t.is === 'known').map((t) => ({ ...t, on: nextDay(t.row, a) })).filter((t) => t.on).sort((x, y) => (x.on < y.on ? -1 : 1));
}
function nextDay(r, a) {
  if (r.every_days) { let k = dueOn(r, a.logs, a.today); if (r.months?.length) { if (k < a.today) k = a.today; for (let n = 0; !r.months.includes(+k.slice(5, 7)) && n < 12; n++) k = `${monthsOn(k, 1).slice(0, 7)}-01`; } return k; }
  return r.deal_ends_on ?? r.ends_on ?? (r.cadence ? dueNext(r, a.today).on : null);
}

// --- When something goes wrong --------------------------------------------
/** What to do, where to turn it off, and who to ring. The words follow what
 *  the gas networks, fire services and water companies tell householders in
 *  England (read 27 December 2026): change them only with a page to point
 *  at. `places` are keys of things above; `trade` finds somebody in People. */
export const WRONG = [
  { id: 'fire', icon: 'smoke', title: 'Fire', does: 'Get out, stay out, and ring 999.', places: [], ring: [{ name: 'Fire service', phone: '999' }] },
  { id: 'gas', icon: 'alert', title: 'A smell of gas', does: 'Open the doors and windows. No flames, and touch no switches. Turn the gas off at the lever if you can reach it safely. Then go outside, ring from there, and stay out until they say.', places: ['gas-lever'], ring: [{ name: 'Gas emergencies, day and night', phone: '0800 111 999' }] },
  { id: 'co', icon: 'alert', title: 'The carbon monoxide alarm', does: 'Get everybody out into fresh air, and open the doors and windows as you go. Ring from outside, and stay out until they say. If anybody feels ill, ring 999.', places: ['co-alarm'], ring: [{ name: 'Gas emergencies, day and night', phone: '0800 111 999' }] },
  { id: 'water', icon: 'water', title: 'Water where it should not be', does: 'Turn off the stop tap and the boiler, then open the cold taps to empty the pipes. If water is near a socket or a light, turn the electricity off at the fuse board, if you can reach it dry. Touch nothing electrical that is wet.', places: ['stop-tap', 'outside-tap', 'fuse-board'], ring: [], trade: /plumb/i, who: 'A plumber' },
  { id: 'power', icon: 'energy', title: 'No electricity', does: 'If the street is dark too, ring 105. If it is only this house, look at the fuse board for a switch that is down.', places: ['fuse-board'], ring: [{ name: 'Power cuts, free', phone: '105' }], trade: /electric/i, who: 'An electrician' },
  { id: 'heat', icon: 'climate', title: 'No heating or hot water', does: 'Look at the boiler for a light or a number, and write it down before you ring.', places: ['heating', 'boiler'], ring: [], trade: /heating|boiler|gas/i, who: 'Somebody for the boiler' },
];
/** The same, filled in from the lists. An answer of null is not known. */
export function whenItGoesWrong(a) {
  const say = (r) => (r?.linked ? 'In the app, under House' : r ? said(r.title).answer ?? (r.kind === 'where' ? r.notes : null) : null);
  return WRONG.map((w) => ({ ...w, places: w.places.map((k) => ({ t: thing(k), s: settled(thing(k), a) })).filter((p) => p.s.is !== 'not_ours').map(({ t, s }) => ({ key: t.key, name: t.name, is: s.is, says: say(s.row) })).filter((p) => p.says || p.is !== 'known'), person: w.trade ? trade(w.trade)(a) : null }));
}
