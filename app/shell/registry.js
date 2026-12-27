// registry.js - everything the app can open, in the order it is listed.
//
// `line` answers the module's one question before it is opened. `needs`
// says what fitting it takes, for things that are not there yet.
import { lines } from './lines.js';

export const PLACES = [{ id: 'today', title: 'Today', icon: 'today' }, { id: 'house', title: 'House', icon: 'house' }, { id: 'household', title: 'Household', icon: 'household' }, { id: 'plans', title: 'Plans', icon: 'plans' }];
const M = (place, id, title, icon, about, extra = {}) => ({ place, id, title, icon, about, line: lines[id] ?? null, view: () => import(`../modules/${id}/view.js`), ...extra });
// Most used first in each place: a list is read from the top.
export const MODULES = [
  M('data', 'data', 'Data', 'data', 'graphs charts numbers history use spend usage consumption cost trends'),
  M('house', 'lights', 'Lights and blinds', 'lights', 'lamps bulbs scenes blinds curtains switch'),
  M('house', 'climate', 'Warmth and air', 'climate', 'heating thermostat radiators temperature humidity damp fans purifier air conditioning boiler'),
  M('house', 'security', 'Security', 'security', 'locks doors windows cameras doorbell alarm smoke leak gates who is in'),
  M('house', 'energy', 'Energy and water', 'energy', 'electricity gas water meter readings cost usage use carbon'),
  M('house', 'appliances', 'Appliances', 'appliances', 'washing machine dishwasher oven fridge freezer coffee vacuum'),
  M('house', 'sound', 'Sound and screens', 'sound', 'music speakers television tv radio volume'),
  M('house', 'automations', 'Automations', 'automations', 'rules scenes schedules timers coming home going out'),
  M('house', 'network', 'Network', 'network', 'wifi wi-fi internet broadband router devices mesh cables speed'),
  M('household', 'shopping', 'Shopping', 'shopping', 'basket list order reorder food groceries staples bulk buy'),
  M('household', 'calendar', 'Calendar', 'calendar', 'diary dates events appointments free days week'),
  M('household', 'chores', 'Jobs', 'chores', 'cleaning chores hoover tidy round bins'),
  M('household', 'recipes', 'Recipes', 'recipes', 'cook book dinner tea supper meals food tonight'),
  M('household', 'occasions', 'Birthdays and cards', 'occasions', 'presents gifts christmas cards birthday anniversary'),
  M('household', 'people', 'People', 'people', 'contacts phone numbers address book trades plumber electrician family friends'),
  M('household', 'bills', 'Bills', 'bills', 'subscriptions direct debits renewals savings suggestions council tax insurance'),
  M('household', 'records', 'Records', 'records', 'manuals warranties documents logins passwords certificates serial numbers where things are fuse box stopcock'),
  M('household', 'goals', 'Goals', 'goals', 'resolutions habits year'),
  M('household', 'notes', 'Kept for Claude', 'mail', 'notes inbox ask thoughts ideas'),
  M('household', 'moving', 'Moving in', 'key', 'setting up start first day new house unpacking begin fill in stop tap stopcock fuse board gas lever meter readings emergency power cut leak'),
  M('plans', 'projects', 'Projects', 'projects', 'roadmap backlog renovation work timeline diy'),
  M('plans', 'buying', 'Buying for the work', 'buying', 'materials shopping list trips stockpile'),
  M('plans', 'market', 'Second-hand', 'marketplace', 'marketplace hunt furniture finds'),
  M('plans', 'money', 'Money', 'money', 'budget funds deposit allocation savings pot'),
  M('plans', 'road', 'Finding a house', 'road', 'road ahead listings offers mortgage auctions'),
  M('plans', 'materials', 'Materials', 'materials', 'theme colours paint finishes spec'),
  M('plans', 'drawings', 'Drawings', 'drawings', 'floor plan survey measurements walls rooms stages'),
  M('plans', 'handbook', 'Handbook', 'handbook', 'how to guides reference'),
  M('plans', 'known', 'What we know', 'search', 'research sources evidence findings documents decisions places mortgages facts brain library'),
];
export const SYSTEM = { place: null, id: 'system', title: 'Settings', icon: 'systems', about: 'system this device version update backup copy export sign out log in light dark mode colours wall panel theme who is using this batteries', view: () => import('../modules/system/view.js') };
export const moduleFor = (id) => MODULES.find((m) => m.id === id) ?? (id === 'system' ? SYSTEM : null);
export const placeOf = (id) => PLACES.find((p) => p.id === id)?.id ?? moduleFor(id)?.place ?? null;
