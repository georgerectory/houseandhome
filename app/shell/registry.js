// registry.js - everything the app can open, in the order it is listed.
//
// `line` answers the module's one question before it is opened. `needs`
// says what fitting it takes, for things that are not there yet.
import { lines } from './lines.js';

export const PLACES = [{ id: 'today', title: 'Today', icon: 'today' }, { id: 'house', title: 'House', icon: 'house' }, { id: 'household', title: 'Household', icon: 'household' }, { id: 'plans', title: 'Plans', icon: 'plans' }];
const M = (place, id, title, icon, about, extra = {}) => ({ place, id, title, icon, about, line: lines[id] ?? null, view: () => import(`../modules/${id}/view.js`), ...extra });
export const MODULES = [
  M('house', 'climate', 'Warmth and air', 'climate', 'heating radiators temperature humidity fans purifier air conditioning'),
  M('house', 'lights', 'Lights and blinds', 'lights', 'lamps scenes blinds'),
  M('house', 'energy', 'Energy and water', 'energy', 'electricity gas water meter cost usage carbon'),
  M('house', 'appliances', 'Appliances', 'appliances', 'washing machine dishwasher oven fridge coffee vacuum'),
  M('house', 'network', 'Network', 'network', 'wifi internet router devices mesh cables speed'),
  M('house', 'security', 'Security', 'security', 'locks cameras doorbell alarm smoke gates'),
  M('house', 'sound', 'Sound and screens', 'sound', 'music speakers television'),
  M('house', 'automations', 'Automations', 'automations', 'rules scenes schedules coming home'),
  M('household', 'shopping', 'Shopping', 'shopping', 'basket list order reorder amazon staples bulk'),
  M('household', 'recipes', 'Recipes', 'recipes', 'cook book dinner meals food'),
  M('household', 'chores', 'Jobs', 'chores', 'cleaning chores hoover round'),
  M('household', 'calendar', 'Calendar', 'calendar', 'diary dates events free days'),
  M('household', 'occasions', 'Birthdays and cards', 'occasions', 'presents gifts christmas cards birthday'),
  M('household', 'people', 'People', 'people', 'contacts phone numbers trades family'),
  M('household', 'goals', 'Goals', 'goals', 'resolutions habits year'),
  M('household', 'records', 'Records', 'records', 'manuals warranties documents logins passwords where'),
  M('household', 'notes', 'Kept for Claude', 'mail', 'notes inbox ask thoughts ideas'),
  M('plans', 'projects', 'Projects', 'projects', 'roadmap backlog renovation jobs timeline'),
  M('plans', 'buying', 'Buying for the work', 'buying', 'materials shopping list trips stockpile'),
  M('plans', 'money', 'Money', 'money', 'budget funds deposit allocation savings pot'),
  M('plans', 'bills', 'Bills', 'bills', 'subscriptions savings suggestions council tax'),
  M('plans', 'road', 'Finding a house', 'road', 'road ahead listings offers mortgage auctions'),
  M('plans', 'market', 'Second-hand', 'marketplace', 'marketplace hunt furniture finds'),
  M('plans', 'materials', 'Materials', 'materials', 'theme colours paint finishes spec'),
  M('plans', 'drawings', 'Drawings', 'drawings', 'floor plan survey measurements walls rooms stages'),
  M('plans', 'handbook', 'Handbook', 'handbook', 'how to guides reference'),
  M('plans', 'known', 'What we know', 'search', 'research sources evidence findings documents decisions places mortgages facts brain library'),
];
export const SYSTEM = { place: null, id: 'system', title: 'This system', icon: 'system', about: 'settings version backup export sign out panel theme', view: () => import('../modules/system/view.js') };
export const moduleFor = (id) => MODULES.find((m) => m.id === id) ?? (id === 'system' ? SYSTEM : null);
export const placeOf = (id) => PLACES.find((p) => p.id === id)?.id ?? moduleFor(id)?.place ?? null;
