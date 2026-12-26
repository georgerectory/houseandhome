// fixtures-house.mjs - an invented renovation for the example house.
//
// build-fixtures.mjs carries the plain backlog and shopping list. This
// adds what a house under way has and an empty one does not: projects
// with jobs inside them, work that waits on other work, money put aside,
// receipts, piles being collected, a materials book with colours, and a
// handbook. EVERY WORD AND FIGURE HERE IS MADE UP. The people are Alex
// and Sam, the paint maker is "Example Paints" and nothing is a price
// anybody was quoted.
const uid = (p, i) => `${p}-${String(i).padStart(4, '0')}`;

/** [key, title, options, [jobs]]; a job is [key, title, options]. */
const PROJECTS = [
  ['bought', 'Buying the house', { phase: 'before_purchase', work_phase: 'P0', trade: 'admin', theme: 'make_safe', benefit: 'habitability', done: 150, summary: 'Survey, searches, insurance and the keys.' }, [
    ['survey', 'Building survey', { done: 196, spent: 640, trade: 'admin', by: 'contractor' }],
    ['solicitor', 'Solicitor and searches', { done: 152, spent: 1450, trade: 'admin', by: 'contractor' }],
    ['insure', 'Insure the building', { done: 151, spent: 212, trade: 'admin' }],
  ]],
  ['dry', 'Safe and dry', { buys: ['No water coming in anywhere, and a certificate for the wiring.', 'confirmed'], phase: 'move_in', work_phase: 'P7', trade: 'roofing', theme: 'make_dry', benefit: 'preservation', horizon: 'now', status: 'in_progress', progress: 60, summary: 'Stop the water, make the electrics safe, and know what is under the drains.' }, [
    ['eicr', 'Electrical safety inspection', { done: 52, spent: 230, trade: 'electrical', theme: 'make_safe', benefit: 'safety', by: 'contractor', room: 'hallway' }],
    ['gas', 'Cap the old gas fire', { done: 41, spent: 85, trade: 'plumbing', theme: 'make_safe', benefit: 'safety', by: 'contractor', room: 'lounge' }],
    ['slates', 'Refix three slipped slates', { daylight: true, posture: ['overhead'], buys: ['The back bedroom ceiling stays dry through the winter.', 'confirmed'], horizon: 'now', status: 'in_progress', progress: 50, cost: [180, 180, 180, 'confirmed'], held: 180, by: 'contractor', setting: 'outdoor', on: 34, assignee: 'Example Roofing' }],
    ['drains', 'Drain camera survey', { daylight: true, horizon: 'now', cost: [150, 165, 180, 'quoted'], held: 165, trade: 'groundwork', by: 'contractor', setting: 'outdoor', on: 40, time: [60, 120], summary: 'One quote in writing. Lift the cover by the back door first.' }],
    ['chimney-gutter', 'Clear the gutter behind the chimney', { daylight: true, posture: ['reaching'], horizon: 'now', cost: [0, 0, 0, 'confirmed'], setting: 'outdoor', weather: ['dry'], time: [45, 90], tools: ['ladder', 'bucket'], demand: 'moderate', two: true, assignee: 'Alex' }],
  ]],
  ['strip', 'Strip out the ground floor', { buys: ['Every wall and floor on the ground floor seen, so nothing is covered up wet or unsafe.'], phase: 'strip_out', work_phase: 'P5', trade: 'plastering', theme: 'make_safe', benefit: 'habitability', horizon: 'now', end: 'next', progress: 25, summary: 'One room at a time, back to something sound. Nothing goes back on until the wires and pipes are in.' }, [
    ['carpet', 'Lift the hall carpet and look at the boards', { posture: ['kneeling'], session: 30, horizon: 'now', cost: [0, 0, 0, 'confirmed'], room: 'hallway', trade: 'flooring', time: [40, 90], tools: ['knife', 'pliers'], mess: 'dusty', effort: 'small', assignee: 'Sam', summary: 'Photograph the boards before anything is swept.' }],
    ['ceiling-test', 'Test the textured ceiling', { horizon: 'now', cost: [35, 45, 55, 'confirmed'], held: 45, room: 'dining', time: [20, 30], tools: ['spray bottle'], effort: 'small', assignee: 'Alex', summary: 'Post a sample before a tool goes near it.' }],
    ['ceiling', 'Take down the dining room ceiling', { session: 120, buys: ['Wires and pipes can run above the dining room without a cut in new plaster.'], horizon: 'next', cost: [0, 0, 40, 'drafted'], room: 'dining', time: [240, 420], tools: ['pry bar', 'masks'], demand: 'heavy', mess: 'very_messy', noise: 'loud', two: true, posture: ['overhead'], after: ['ceiling-test'], needs: ['sheets', 'masks'] }],
    ['strip-dining', 'Strip the dining room to brick', { session: 180, posture: ['kneeling', 'overhead'], horizon: 'next', cost: [0, 60, 120, 'drafted'], room: 'dining', time: [960, 1500], tools: ['breaker', 'bolster'], demand: 'heavy', mess: 'very_messy', noise: 'loud', two: true, after: ['ceiling'], needs: ['skip', 'breaker', 'masks'] }, [
      ['strip-cover', 'Cover the doorway and the floor', { room: 'dining' }], ['strip-walls', 'Take the plaster to brick', { room: 'dining' }], ['strip-photo', 'Brush down and photograph every wall', { room: 'dining' }]]],
  ]],
  ['services', 'Rewire and heating', { buys: ['Lights, sockets and heating that work in every room, on one set of drawings.'], phase: 'first_year', work_phase: 'P12', trade: 'electrical', theme: 'make_safe', benefit: 'safety', horizon: 'next', end: 'later', summary: 'First fix while the walls are open.' }, [
    ['points', 'Agree where every socket and light goes', { horizon: 'now', cost: [0, 0, 0, 'confirmed'], work_phase: 'P1', time: [60, 120], effort: 'small', demand: 'light', tools: ['tape', 'chalk'], assignee: 'Sam', summary: 'Walk each room with chalk and mark the wall.' }],
    ['wires', 'First fix wiring', { horizon: 'later', cost: [6000, 8000, 11000, 'drafted'], by: 'contractor', skill: 'professional', time: [2400, 3600], after: ['points', 'strip-dining'], funding: 'advance' }],
    ['pipes', 'Pipe runs and radiators', { buys: ['A lower gas bill, and a warm room to sleep in.'], horizon: 'later', cost: [5000, 7000, 10000, 'drafted'], work_phase: 'P13', trade: 'heating', theme: 'make_warm', benefit: 'running_cost', by: 'contractor', skill: 'professional', time: [1800, 2700], after: ['strip-dining'], funding: 'advance' }],
    ['board', 'Fit the new consumer unit', { horizon: 'later', cost: [520, 650, 780, 'quoted'], work_phase: 'P21', room: 'hallway', by: 'contractor', skill: 'professional', time: [360, 480], after: ['wires'], needs: ['consumer'] }],
  ]],
  ['plaster', 'Plaster and floors back', { phase: 'first_year', work_phase: 'P15', trade: 'plastering', theme: 'make_working', benefit: 'habitability', horizon: 'later', summary: 'Walls, then ceilings, then boards.' }, [
    ['plaster-dining', 'Plaster the dining room and hall', { horizon: 'later', cost: [900, 1250, 1700, 'researched'], source: 'Three published day rates, invented for the example', room: 'dining', by: 'contractor', time: [960, 1440], drying: 672, after: ['wires', 'pipes'], needs: ['plaster'] }],
    ['boards', 'Lay reclaimed boards in the dining room', { posture: ['kneeling'], horizon: 'later', cost: [40, 80, 140, 'drafted'], work_phase: 'P16', trade: 'flooring', room: 'dining', time: [480, 840], tools: ['nailer', 'saw'], demand: 'heavy', after: ['plaster-dining'], needs: ['pine'] }],
  ]],
  ['bath', 'Bathroom refitted in place', { phase: 'second_year', work_phase: 'P20', trade: 'plumbing', theme: 'make_working', benefit: 'habitability', room: 'bathroom', horizon: 'next', end: 'later', summary: 'Same positions, new everything. One toilet must keep working throughout.' }, [
    ['bath-choose', 'Choose the bath, basin and tiles', { horizon: 'next', cost: [0, 0, 0, 'confirmed'], room: 'bathroom', trade: 'decorating', time: [60, 150], demand: 'light', effort: 'small' }],
    ['bath-waste', 'Move the waste to the outside wall', { horizon: 'later', cost: [220, 350, 520, 'drafted'], held: 60, room: 'bathroom', by: 'contractor', time: [240, 420] }],
    ['bath-fit', 'Fit the bath and basin', { horizon: 'later', cost: [350, 480, 700, 'drafted'], room: 'bathroom', by: 'contractor', time: [480, 720], after: ['bath-waste'], needs: ['suite'] }],
    ['bath-tile', 'Tile and grout', { posture: ['kneeling'], session: 90, horizon: 'later', cost: [60, 110, 180, 'drafted'], room: 'bathroom', trade: 'decorating', time: [720, 1200], drying: 24, mess: 'wet', after: ['bath-fit'], needs: ['tiles'] }],
  ]],
  ['kitchen', 'Kitchen refitted in place', { phase: 'fit_out', work_phase: 'P20', trade: 'carpentry', theme: 'make_working', benefit: 'habitability', room: 'kitchen', horizon: 'later', summary: 'Second-hand units, a new worktop, the sink where it is.' }, [
    ['kitchen-plan', 'Measure up and draw three layouts', { horizon: 'later', cost: [0, 0, 0, 'drafted'], room: 'kitchen', time: [120, 240], demand: 'light' }],
    ['kitchen-fit', 'Fit the units and worktop', { horizon: 'later', cost: [400, 900, 1600, 'drafted'], room: 'kitchen', by: 'mixed', time: [1440, 2400], after: ['kitchen-plan', 'pipes'], needs: ['units'] }],
  ]],
  ['lawn', 'Garden back to a lawn', { phase: 'garden', work_phase: 'P4', trade: 'planting', theme: 'outdoor', benefit: 'enjoyment', room: 'garden', horizon: 'now', end: 'later', summary: 'Clear it this winter, sow it in spring.' }, [
    ['brambles', 'Clear the brambles by the back fence', { daylight: true, posture: ['bending'], session: 45, horizon: 'now', cost: [0, 0, 0, 'confirmed'], room: 'garden', setting: 'outdoor', weather: ['dry'], time: [120, 240], tools: ['loppers', 'gloves'], demand: 'heavy', effort: 'medium' }],
    ['sow', 'Level, seed and feed the lawn', { daylight: true, posture: ['bending'], horizon: 'next', cost: [40, 60, 90, 'confirmed'], held: 40, work_phase: 'P24', room: 'garden', setting: 'outdoor', weather: ['dry', 'frost-free'], season: ['spring'], time: [180, 300], tools: ['rake', 'roller'], after: ['brambles'], needs: ['seed'] }],
    ['hedge', 'Plant a hedge along the north side', { horizon: 'later', cost: [0, 20, 40, 'drafted'], work_phase: 'P24', room: 'garden', setting: 'outdoor', season: ['autumn', 'winter'], time: [240, 420], tools: ['spade'], demand: 'heavy', needs: ['hedging'] }],
    ['patio', 'Lay a patio by the back door', { horizon: 'someday', status: 'idea', cost: [900, 1600, 2600, 'drafted'], work_phase: 'P23', trade: 'groundwork', room: 'garden', setting: 'outdoor' }],
  ]],
  ['upstairs', 'Bedrooms painted and carpeted', { phase: 'fit_out', work_phase: 'P21', trade: 'decorating', theme: 'cosmetic', benefit: 'comfort', room: 'bedroom', horizon: 'later', end: 'someday', summary: 'Last, so nothing has to come up again.' }, [
    ['paint-back', 'Paint the two back bedrooms', { horizon: 'later', cost: [70, 110, 160, 'drafted'], room: 'bedroom', time: [480, 840], tools: ['roller'], drying: 6, after: ['wires'] }],
    ['stairs', 'Carpet the stairs and landing', { horizon: 'someday', cost: [350, 520, 800, 'drafted'], trade: 'flooring', by: 'contractor', after: ['paint-back'] }],
  ]],
  ['loft', 'Loft boarded for storage', { phase: 'ongoing', work_phase: 'P27', trade: 'carpentry', theme: 'storage', benefit: 'time_saved', room: 'loft', horizon: 'someday', status: 'idea', summary: 'Worth doing once the insulation is settled.' }, [
    ['loft-legs', 'Raise the joists on loft legs', { horizon: 'someday', status: 'idea', cost: [120, 190, 280, 'drafted'], room: 'loft', time: [240, 420] }],
  ]],
];

const SINGLES = [
  ['boiler', 'Service the boiler', { phase: 'ongoing', work_phase: 'P13', kind: 'maintenance', trade: 'heating', theme: 'make_warm', benefit: 'running_cost', done: 20, spent: 92, by: 'contractor', room: 'kitchen' }],
  ['meter', 'Move the electricity meter outside', { phase: 'first_year', work_phase: 'P12', trade: 'electrical', theme: 'make_working', benefit: 'habitability', horizon: 'next', status: 'blocked', cost: [0, 0, 0, 'drafted'], by: 'contractor', summary: 'The network operator has not given a date.', room: 'hallway' }],
];

/** [key, title, options] - things to buy, in every way of coming by them. */
const KIT = [
  ['skip', 'Skip, 8 yard', { how: 'hire', phase: 'strip_out', cost: [260, 290, 320, 'confirmed'], held: 290, horizon: 'next', room: 'dining', category: 'material' }],
  ['breaker', 'Breaker, one weekend', { how: 'hire', phase: 'strip_out', cost: [48, 62, 80, 'researched'], held: 20, horizon: 'next', room: 'dining', category: 'tool', source: 'Two hire desks, invented' }],
  ['masks', 'Dust masks and goggles', { how: 'owned', phase: 'strip_out', cost: [0, 0, 0, 'confirmed'], horizon: 'now', room: 'dining', category: 'tool' }],
  ['sheets', 'Dust sheets and tape', { how: 'new', phase: 'strip_out', cost: [18, 24, 30, 'confirmed'], held: 24, horizon: 'now', room: 'dining', category: 'material' }],
  ['consumer', 'Consumer unit, 12 way', { how: 'new', phase: 'first_year', cost: [160, 185, 230, 'quoted'], horizon: 'later', room: 'hallway', category: 'material' }],
  ['plaster', 'Finish plaster, 22 bags', { how: 'new', phase: 'first_year', cost: [200, 240, 290, 'researched'], horizon: 'later', room: 'dining', category: 'material', source: 'Two merchants, invented' }],
  ['pine', 'Pine floorboards, 14 m\u00b2', { how: 'reclaimed', phase: 'first_year', cost: [320, 420, 600, 'researched'], horizon: 'later', room: 'dining', category: 'material', source: 'Two reclamation yards, invented' }],
  ['suite', 'Bath, basin and taps', { how: 'either', phase: 'second_year', cost: [250, 480, 900, 'drafted'], horizon: 'later', room: 'bathroom', category: 'material' }],
  ['tiles', 'Wall tiles, 18 m\u00b2', { how: 'new', phase: 'second_year', cost: [250, 390, 620, 'drafted'], horizon: 'later', room: 'bathroom', category: 'material' }],
  ['seed', 'Lawn seed and feed', { how: 'new', phase: 'garden', cost: [38, 46, 58, 'confirmed'], held: 46, horizon: 'next', room: 'garden', category: 'material' }],
  ['hedging', 'Bare-root hedging, 40 plants', { how: 'new', phase: 'garden', cost: [50, 72, 110, 'researched'], horizon: 'later', room: 'garden', category: 'material', source: 'Two nurseries, invented' }],
  ['units', 'Kitchen units, second-hand set', { how: 'reclaimed', phase: 'fit_out', cost: [700, 1400, 2400, 'researched'], horizon: 'later', room: 'kitchen', category: 'furniture', source: 'Six finished listings, invented' }],
];

/** [what it prices, channel, low, typical, high, days ago, note] */
const PRICES = [
  ['pine', 'reclamation', 320, 420, 560, 24, 'Two yards, collected'], ['pine', 'trade_counter', 610, 690, 780, 24, 'New boards, same width'],
  ['suite', 'second_hand', 90, 180, 320, 40, 'Nine finished listings'], ['suite', 'online', 520, 640, 980, 12, 'Three shops'],
  ['units', 'second_hand', 700, 1300, 2200, 33, 'Six finished listings'], ['units', 'trade_counter', 3100, 4200, 6400, 33, 'Two showrooms'],
  ['tiles', 'trade_counter', 220, 300, 360, 18, 'Tile counter, by the box'], ['tiles', 'reclamation', 140, 260, 500, 290, 'One yard'],
  ['Lawn mower', 'second_hand', 60, 110, 190, 30, 'Eleven finished listings'], ['Lawn mower', 'high_street', 210, 320, 450, 30, 'Two shops'],
  ['Cordless drill', 'second_hand', 25, 45, 70, 55, 'Eight finished listings'], ['Cordless drill', 'online', 65, 95, 140, 55, 'Three shops'],
  ['Sofa bed', 'second_hand', 80, 150, 280, 210, 'Seven finished listings'],
];

/** [name, options] - piles being collected ahead of the job that needs them. */
const PILES = [
  ['Reclaimed stock bricks', { category: 'brick', unit: 'bricks', need: 600, held: 240, hauls: 3, spent: 96, used: 0.45, fresh: 1.1, cap: 320, by: 210, where: 'By the shed, under a sheet', from: 'Skips and small ads within 20 minutes', spec: 'Imperial, 9 x 4 1/2 x 2 5/8 in, soft red, lime mortar still on them.', reject: 'Cement mortar, spalled faces, frogged both sides.', basis: 'Takeoff of the garden wall', wastage: 10 }],
  ['Pine floorboards', { category: 'timber', unit: 'm\u00b2', need: 14, held: 5, hauls: 1, spent: 140, used: 30, fresh: 48, cap: 420, by: 260, where: 'Garage rack, off the floor', from: 'Reclamation yard', spec: '150 mm wide, 22 mm thick, lengths over 1.8 m.', reject: 'Live woodworm, tongue broken along the length.', basis: 'Dining room floor', wastage: 12 }],
  ['Roof slates', { category: 'other', unit: 'slates', need: 50, held: 60, hauls: 1, spent: 90, used: 1.5, fresh: 4.2, cap: 90, by: 30, where: 'Stacked on edge in the shed', from: 'Reclamation yard', spec: '20 x 10 in, blue-grey, ring when tapped.', reject: 'A dull knock, flaking edges.', basis: 'Slipped and cracked, counted from the ground', wastage: 20 }],
  ['Cobbles for the path edge', { category: 'aggregate', unit: 'kg', need: 250, held: 0, hauls: 0, spent: 0, used: null, fresh: 0.32, cap: null, by: null, where: null, from: 'Small ads', spec: 'Rounded, 60 to 100 mm.', reject: 'Crushed or sharp stone.', basis: null, wastage: null }],
];

/** [category, name, options] - the materials book. */
const MATERIALS = [
  ['plaster', 'Dining room and hall walls', { surface: 'wall', spec: 'Gypsum finish on the cavity walls, trowelled flat, no bonding coat over brick dust.', reject: 'Pre-mixed tub filler as a finish coat.', rooms: 'Dining room', confidence: 'drafted', sort: 5 }],
  ['paint', 'Chalk Wall', { surface: 'wall', hex: '#e7e1d2', code: 'EX 014', brand: 'Example Paints', finish: 'Flat matt', spec: 'Every wall downstairs. Two coats over a mist coat.', reject: 'Silk, or anything whiter than the sample.', rooms: 'Downstairs walls', status: 'chosen', confidence: 'confirmed', cost: 42, unit: '5 litres', supplier: 'Example Paints', sort: 11 }],
  ['paint', 'Moss Door', { surface: 'joinery', hex: '#4d5a45', code: 'EX 131', brand: 'Example Paints', finish: 'Eggshell', spec: 'Internal doors and their frames.', reject: 'A green with blue in it under a warm lamp.', rooms: 'Doors and frames', status: 'chosen', confidence: 'confirmed', cost: 31, unit: '2.5 litres', supplier: 'Example Paints', sort: 12 }],
  ['paint', 'Old Linen', { surface: 'ceiling', hex: '#f1ece0', code: 'EX 003', brand: 'Example Paints', finish: 'Flat matt', spec: 'Ceilings, one shade lighter than Chalk Wall.', reject: 'Brilliant white beside Chalk Wall.', rooms: 'Ceilings', status: 'shortlisted', confidence: 'drafted', sort: 13 }],
  ['paint', 'Brick Dust', { surface: 'wall', hex: '#a5654d', code: 'EX 208', brand: 'Example Paints', finish: 'Flat matt', spec: 'One wall in the back bedroom.', reject: 'Orange in daylight.', rooms: 'Main bedroom', status: 'idea', confidence: 'drafted', sort: 14 }],
  ['timber', 'Old pine', { surface: 'floor', hex: '#b88a5a', code: null, finish: 'Hard wax oil, satin', spec: 'Reclaimed boards, 150 mm, sanded once and oiled.', reject: 'Orange varnish, bevelled edges, printed grain.', rooms: 'Dining room, hall', match: 'Moss Door', status: 'chosen', confidence: 'researched', cost: 30, unit: 'm\u00b2', sort: 21 }],
  ['metalwork', 'Handles and hinges', { surface: 'metalwork', hex: '#8c6d3f', code: null, finish: 'Unlacquered brass', spec: 'Solid, unlacquered, so it dulls with use.', reject: 'Plated steel: a magnet sticks to it.', rooms: 'All doors', match: 'Moss Door', status: 'chosen', confidence: 'confirmed', cost: 18, unit: 'pair', sort: 31 }],
  ['tile', 'Bathroom wall tile', { surface: 'wall', hex: '#dfe3dc', code: null, finish: 'Gloss, hand-made edge', spec: '130 x 130 mm, off-white with a little grey.', reject: 'Rectified edges. Pure white.', rooms: 'Bathroom', match: 'Chalk Wall', status: 'shortlisted', confidence: 'drafted', cost: 22, unit: 'm\u00b2', sort: 41 }],
  ['stone', 'Hearth', { surface: 'hearth', hex: '#6c7074', code: null, finish: 'Honed', spec: 'Slate, one piece, 50 mm.', reject: 'Polished, or a visible join.', rooms: 'Lounge', status: 'idea', confidence: 'drafted', sort: 51 }],
  ['lighting', 'Kitchen and bathroom lamps', { surface: 'lighting', kelvin: 3000, cri: 90, spec: 'Dimmable, sealed for the bathroom.', reject: 'Above 3000K anywhere in the house.', rooms: 'Kitchen, bathroom', confidence: 'drafted', sort: 95 }],
  ['textile', 'Curtain linen', { surface: 'window', hex: '#c9b896', code: 'EX L7', brand: 'Example Cloth', finish: 'Washed', spec: 'Heavy linen, lined, to the floor.', reject: 'Shine, or a slub you can see across the room.', rooms: 'Lounge, bedrooms', match: 'Chalk Wall', status: 'idea', confidence: 'drafted', sort: 101 }],
];

const HANDBOOK = [
  ['GETTING IN', 'Your first weekend', 'Water, power, heat, locks, in that order.', 'Find the stopcock and turn it off and on once, so you know it moves.\nPhotograph every meter with the date.\nChange the locks before the first box goes in.\nTake nothing off a wall yet.', 'drafted'],
  ['GETTING IN', 'Where everything turns off', 'Three valves and one switch.', 'WHAT\nWHERE\nNOTE\nWater\nKitchen, under the sink\nQuarter turn\nGas\nMeter box by the door\nLever across the pipe is off\nElectricity\nHall cupboard\nMain switch, far left\nHeating\nBeside the boiler\nOff at the spur', 'confirmed'],
  ['THE ORDER', 'Why the strip-out comes first', 'Paint put on now is paint taken off later.', 'A room is opened once. Wires, pipes and any repair to the brick go in while it is open, and only then does plaster go back.\nCarpet, paint and draught strips fitted before that are bought twice.', 'confirmed'],
  ['THE ORDER', 'One room, start to finish', 'The same nine steps every time.', 'STEP\nWHO\nEmpty the room and cover the floor\nAlex and Sam\nCeiling down, walls to brick\nAlex and Sam\nLook, photograph, repair\nBuilder if it is wet\nWires and pipes in the wall\nElectrician, plumber\nPlaster, then wait four weeks\nPlasterer\nMist coat, two coats\nAlex and Sam\nFloor\nAlex and Sam\nSkirting and doors\nAlex and Sam\nFurniture back\nEverybody', 'drafted'],
  ['HOW TO', 'Before you take a ceiling down', 'Test first. Always.', 'A textured ceiling can hold asbestos. Send a sample and wait for the letter.\nTurn the lighting circuit off and prove it dead.\nWork from the middle to the edges, with the door taped.', 'researched'],
  ['HOW TO', 'Reading a damp wall', 'Where the mark is tells you what it is.', 'WHERE\nLIKELY\nBelow the sill\nRain past the window\nA band at the skirting\nGround against the wall outside\nThe top corner\nGutter or flashing\nAll over a cold wall\nCondensation: open a window first', 'researched'],
  ['MONEY', 'How the pot is shared out', 'The top of the list gets the most, and nothing gets nothing.', 'Each deposit is split by rank. The first job takes the largest share, the next takes 85% of that, and so on.\nA tenth of every deposit is shared equally, so the bottom of the list still moves.\nWhen a job is paid for, its share goes to the rest.', 'confirmed'],
  ['KEEPING IT', 'Every spring, every autumn', 'Two mornings a year.', 'SPRING\nGutters, slates from the ground with binoculars, paintwork on the sills\nAUTUMN\nGutters again, the boiler service, bleed the radiators, sweep the chimney', 'drafted'],
];

const NOTES = [
  ['stairs', 'risk', 'Carpet laid before the rewire would come up again. It waits for the first fix.', ['review:scope-conflict']],
  ['slates', 'fact', 'Three slipped, two cracked, seen from the garden with binoculars.', []],
  ['bath-fit', 'decision', 'Keep the bath under the window. Moving it needs a longer waste run for no gain.', []],
  ['wires', 'question', 'Does the garage want its own circuit now, while the floor is up?', []],
  ['strip-dining', 'action', 'Ring the skip firm a week ahead: they need the road clear.', []],
];

const round = (n) => Math.round(n * 100) / 100;

/** The rows, in the generator's own shape. `dayOffset(n)` is a date n
 *  days from the build; `old` finds a row the plain backlog already has. */
export function exampleHouse({ roomBy, dayOffset, themeW, benefitW, old }) {
  const items = []; const links = []; const id = new Map(); const seen = { proj: 0, job: 0, kit: 0 };
  const known = (key) => id.get(key) ?? old(key)?.id;
  const put = (kind, key, title, o, up = null) => {
    const me = uid(kind, seen[kind]++); id.set(key, me);
    const room = roomBy[o.room ?? up?.room]; const theme = o.theme ?? up?.theme ?? 'make_working'; const benefit = o.benefit ?? up?.benefit ?? 'habitability';
    const [low, mid, high, conf] = o.cost ?? [null, null, null, 'drafted']; const when = o.done ? `${dayOffset(-o.done)}T12:00:00Z` : null;
    items.push({
      id: me, title, summary: o.summary ?? null, details: o.details ?? null, level: o.level ?? 'job', parent_id: up?.id ?? null, kind: o.kind ?? (o.how ? 'purchase' : 'renovation'),
      trade: o.how ? null : (o.trade ?? up?.trade ?? null), theme, benefit_type: benefit, category: o.category ?? null,
      room_id: room?.id ?? null, room_key: room?.key ?? null, room_name: room?.name ?? null,
      phase: o.phase ?? up?.phase ?? null, work_phase: o.how ? null : (o.work_phase ?? up?.work_phase ?? null),
      cost_best: low, cost_expected: o.spent ?? mid, cost_worst: high, cost_confidence: o.spent ? 'actual' : conf, cost_source: o.source ?? null, cost_source_date: o.source ? dayOffset(-24) : null,
      allocated_balance: o.held ?? 0, spent_actual: o.spent ?? null, spent_at: o.spent ? when : null, funding_stream: o.funding ?? 'pot',
      duration_min_minutes: o.time?.[0] ?? null, duration_max_minutes: o.time?.[1] ?? null, min_session_minutes: o.session ?? (o.time ? Math.min(o.time[0], 60) : null), effort: o.effort ?? null, skill_level: o.skill ?? 'basic',
      tools_required: o.tools ?? [], setting: o.setting ?? 'indoor', physical_demand: o.demand ?? 'moderate', posture: o.posture ?? [], mess_level: o.mess ?? 'clean', noise_level: o.noise ?? 'quiet',
      weather_needs: o.weather ?? [], needs_daylight: !!o.daylight, drying_or_curing_hours: o.drying ?? null, season_window: o.season ?? [], two_person_job: !!o.two, materials_ready: !o.needs,
      performed_by: o.by ?? 'self', assignee: o.assignee ?? null, acquisition: o.how ?? 'new', execute_on: o.on ? dayOffset(o.on) : null, tags: o.tags ?? [],
      status: o.done ? 'done' : (o.status ?? 'planned'), horizon: o.horizon ?? 'now', end_horizon: o.end ?? null, progress: o.done ? 100 : (o.progress ?? 0),
      resolved_at: when, updated_at: when, resolution: o.done ? 'Done and paid for' : null, house_benefit: o.buys?.[0] ?? null, benefit_status: o.buys ? (o.buys[1] ?? 'drafted') : null, confidence: 'drafted', sort_order: 100 + items.length,
      after: o.after ?? [], needs: o.needs ?? [], roomWeight: room?.room_weight ?? 3, themeWeight: themeW[theme] ?? 3, benefitWeight: benefitW[benefit] ?? 3,
    });
    return { ...o, id: me, theme, benefit, room: o.room ?? up?.room, phase: o.phase ?? up?.phase, work_phase: o.work_phase ?? up?.work_phase, trade: o.trade ?? up?.trade };
  };
  for (const [key, title, o, jobs] of PROJECTS) { const up = put('proj', key, title, { ...o, level: 'project' }); for (const [k, t, j, steps = []] of jobs) { const job = put('job', k, t, j, up); for (const [sk, st, s] of steps) put('job', sk, st, { horizon: j.horizon, ...s, level: 'step' }, job); } }
  for (const [key, title, o] of SINGLES) put('job', key, title, o);
  for (const [key, title, o] of KIT) put('kit', key, title, o);
  const link = (from, to, kind) => links.push({ id: uid('need', links.length), from_type: 'work_item', from_id: known(from), to_type: 'work_item', to_id: known(to), kind, confidence: 'drafted', valid_to: null });
  const byId = new Map([...id].map(([k, v]) => [v, k]));
  for (const i of items) { for (const before of i.after) link(before, byId.get(i.id), 'must_precede'); for (const m of i.needs) link(byId.get(i.id), m, 'requires_material'); }
  for (const i of items) { const open = (o) => items.find((x) => x.id === o)?.status !== 'done'; i.unblocks = links.filter((l) => l.kind === 'must_precede' && l.from_id === i.id && open(l.to_id)).length; i.blockedBy = links.filter((l) => l.kind === 'must_precede' && l.to_id === i.id && open(l.from_id)).length; delete i.after; delete i.needs; }

  const label = (key) => items.find((i) => i.id === id.get(key))?.title ?? key;
  return {
    items, links,
    work_notes: NOTES.map(([key, kind, body, tags], i) => ({ id: uid('note', i), work_item_id: id.get(key), kind, body, tags, status: 'active', created_at: `${dayOffset(-30 + i * 3)}T12:00:00Z` })),
    price_references: PRICES.map(([key, channel, low, typical, high, ago, note], i) => ({ id: uid('price', i), work_item_id: known(key), item_label: label(key), channel, price_low: low, price_typical: typical, price_high: high, unit: 'each', source_note: `${note}, invented`, captured_on: dayOffset(-ago), confidence: 'researched' })),
    stock_plan: PILES.map(([name, o], i) => {
      const all = round(o.need * (1 + (o.wastage ?? 0) / 100)); const left = round(Math.max(0, all - o.held)); const months = o.by == null ? null : round(o.by / 30.44);
      return { id: uid('pile', i), name, category: o.category, spec: o.spec, reject_if: o.reject, acquisition: 'reclaimed', unit: o.unit, quantity_needed: o.need, quantity_basis: o.basis, wastage_pct: o.wastage, quantity_held: o.held, haul_count: o.hauls, spent_so_far: o.spent, quantity_to_collect: all, quantity_outstanding: left, pct_collected: Math.min(100, round((o.held / all) * 100)),
        unit_price_reclaimed: o.used, unit_price_new: o.fresh, outstanding_cost_reclaimed: o.used == null ? null : round(left * o.used), outstanding_cost_new: o.fresh == null ? null : round(left * o.fresh), saving_if_reclaimed: o.used == null ? null : round(all * (o.fresh - o.used)), price_confidence: 'researched', quantity_confidence: o.basis ? 'drafted' : 'carried_over',
        budget_cap: o.cap, budget_remaining: o.cap == null ? null : o.cap - o.spent, over_budget: o.cap == null ? null : o.spent > o.cap, storage_note: o.where, collect_from: o.from, needed_by: o.by == null ? null : dayOffset(o.by), months_remaining: months, required_rate_per_month: months ? round(left / Math.max(0.5, months)) : null, status: left ? 'collecting' : 'ready' };
    }),
    theme_book: MATERIALS.map(([category, name, o], i) => ({ id: uid('mat', i), category, surface: o.surface ?? null, name, spec: o.spec, reject_if: o.reject ?? null, rationale: null, brand: o.brand ?? null, colour_name: o.code ? name : null, colour_code: o.code ?? null, finish: o.finish ?? null, hex: o.hex ?? null, kelvin: o.kelvin ?? null, cri: o.cri ?? null, supplier: o.supplier ?? null, unit_cost: o.cost ?? null, unit: o.unit ?? null, status: o.status ?? 'idea', confidence: o.confidence, notes: [o.rooms && `Goes on: ${o.rooms}`, o.match && `Must sit with: ${o.match}`].filter(Boolean).join('\n') || null, sort_order: o.sort, room_name: null, is_shoppable: true, is_trusted: ['quoted', 'confirmed', 'actual'].includes(o.confidence) })),
    document_sections: HANDBOOK.map(([part, title, lede, body, confidence], i) => ({ id: uid('hand', i), part, title, lede, body, page_from: 50 + i, page_to: 50 + i, sort_order: 500 + i * 10, confidence })),
    accounts: [
      { id: 'acct-2', name: 'House savings', provider: 'Example Bank', kind: 'savings', is_liability: false, balance: 6200, facility_limit: null, earmark_pct: 80, earmarked_for: 'the work', as_of: dayOffset(-6), confidence: 'confirmed', is_active: true },
      { id: 'acct-3', name: 'Credit card', provider: 'Example Bank', kind: 'credit_card', is_liability: true, balance: 380, facility_limit: 2000, earmark_pct: 0, earmarked_for: null, as_of: dayOffset(-6), confidence: 'confirmed', is_active: true },
      { id: 'acct-4', name: 'Premium Bonds', provider: 'Example Bank', kind: 'savings', is_liability: false, balance: 1500, facility_limit: null, earmark_pct: 0, earmarked_for: null, as_of: null, confidence: 'drafted', is_active: true },
    ],
    carried_finance: [['ongoing_bills', 'Old broadband deal', 31, 'monthly'], ['ongoing_bills', 'Storage unit', 55, 'monthly'], ['shopping_list', 'Garden shears', 24, null], ['shopping_list', 'Second-hand wardrobe', 120, null], ['one_off_costs', 'Removal van', 380, null], ['one_off_costs', 'Mail redirection', null, null]].map(([source_group, name, amount, cadence], i) => ({ id: `carried-${i + 2}`, source_system: 'rec', source_group, source_ref: `sample-${i + 3}`, label: name, amount, cadence, review_status: 'pending' })),
    whats_next: [['event', 'Skip arrives', 'Outside the house, on the road side.', 33], ['milestone', 'Ground floor open to brick', 'The electrician can start the week after.', 75], ['event', 'Plasterer, two days', null, 145], ['milestone', 'Lawn sown', 'Any later and it needs watering all summer.', 110]].map(([source, title, description, n], i) => ({ source, id: uid('when', i), key: null, title, description, on_date: dayOffset(n), starts_at: null, location: null, status: 'planned', days_until: n, open_items: source === 'milestone' ? 2 : 0 })),
  };
}

/** What a review would ask about first: the rule in 57_review.sql. */
export function reviewQueue(items, shopping, most = 40) {
  const state = new Map(shopping.map((s) => [s.id, s.demand_state]));
  return items.filter((w) => !['done', 'dropped'].includes(w.status) && (!state.has(w.id) || ['live', 'standalone'].includes(state.get(w.id)))).map((w) => {
    const sure = ['quoted', 'confirmed', 'actual'].includes(w.cost_confidence);
    return { id: w.id, title: w.title, kind: w.kind, phase: w.phase ?? null, status: w.status, horizon: w.horizon, room_name: w.room_name, cost_expected: w.cost_expected, cost_confidence: w.cost_confidence, priority: w.priority, reviewed_at: null,
      gaps: [!w.phase && 'phase', !w.effort && 'effort', w.cost_expected == null && 'cost', ['drafted', 'carried_over', 'researched'].includes(w.cost_confidence) && 'cost unconfirmed', 'never reviewed'].filter(Boolean),
      review_score: round(Math.log(1 + Number(w.cost_expected ?? 0)) * 12 + 60 + (sure ? 0 : 25) + (w.phase ? 0 : 20)) };
  }).sort((a, b) => b.review_score - a.review_score || a.priority - b.priority).slice(0, most);
}

/** Open work summed by phase, trade and room, as 86_costs.sql does it. */
export function rollUp(items) {
  const out = new Map(); const sure = new Set(['quoted', 'confirmed', 'actual']);
  for (const w of items) {
    if (['done', 'dropped'].includes(w.status)) continue;
    const tags = (w.tags ?? []).filter((t) => /^(stage|idea|case|condition|plan):/.test(t)).map((t) => t.split(':'));
    for (const [dim, key] of [['phase', w.work_phase ?? 'unplaced'], ['trade', w.trade ?? 'unassigned'], ['room', w.room_key ?? 'whole-house'], ...tags]) {
      const r = out.get(`${dim} ${key}`) ?? { dim, key, items: 0, items_costed: 0, cost_low: 0, cost_base: 0, cost_high: 0, cost_base_unconfirmed: 0 }; const c = Number(w.cost_expected ?? 0);
      r.items += 1; r.items_costed += w.cost_expected == null ? 0 : 1; r.cost_low += Number(w.cost_best ?? 0); r.cost_base += c; r.cost_high += Number(w.cost_worst ?? 0); if (!sure.has(w.cost_confidence)) r.cost_base_unconfirmed += c; out.set(`${dim} ${key}`, r);
    }
  }
  return [...out.values()].map((r) => ({ ...r, unconfirmed_share: r.cost_base ? Math.round((r.cost_base_unconfirmed / r.cost_base) * 1000) / 1000 : null }));
}
