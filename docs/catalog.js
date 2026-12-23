// Building types, kinds of cleaning, areas and tasks used to start a bid.
// Speeds are Shinebook's own rough starting points (square feet one person cleans per hour); every one can be edited in a bid.
const CATALOG = (() => {
  const V = 'visit', W = 'week', M = 'month';
  const kinds = {
    office: [['Empty bins and replace liners', V], ['Dust desks and open surfaces', V], ['Vacuum or mop the floor', V], ['Wipe door handles and switches', V], ['Dust ledges and blinds', M]],
    wet: [['Clean and disinfect toilets and sinks', V], ['Polish mirrors and fixtures', V], ['Restock paper and soap', V], ['Empty bins', V], ['Mop with disinfectant', V], ['Wash walls and partitions', M]],
    kitchen: [['Wipe counters and tables', V], ['Clean sinks', V], ['Wipe appliance fronts', V], ['Empty bins', V], ['Mop the floor', V], ['Clean inside the microwave and fridge', W]],
    hall: [['Vacuum or mop the floor', V], ['Pick up litter', V], ['Spot clean walls and doors', W], ['Dust corners and baseboards', M]],
    entry: [['Clean entrance glass', V], ['Vacuum mats', V], ['Vacuum or mop the floor', V], ['Wipe the front desk and seating', V], ['Dust fixtures and signs', W]],
    public: [['Pick up litter and empty bins', V], ['Vacuum or mop the floor', V], ['Wipe seating and touch points', V], ['Spot clean glass', V], ['Dust high ledges', M]],
    care: [['Disinfect touch points and surfaces', V], ['Empty bins', V], ['Mop with disinfectant', V], ['Wipe chairs and equipment exteriors', V], ['Dust vents and ledges', M]],
    heavy: [['Sweep or machine scrub open floor', V], ['Empty bins', V], ['Clear cobwebs and dust ledges', M]],
    lift: [['Wipe panels, rails and doors', V], ['Clean the floor and tracks', V], ['Polish metal', W]],
    home: [['Dust surfaces', V], ['Vacuum and mop floors', V], ['Make beds or tidy', V], ['Wipe baseboards', M]],
  };
  // name: [square feet an hour, kind, usual floor]
  const AREAS = {
    'Open office': [4000, 'office', 'Carpet'], 'Private offices': [2800, 'office', 'Carpet'], 'Meeting rooms': [3200, 'office', 'Carpet'], 'Restrooms': [600, 'wet', 'Tile'], 'Kitchen or break room': [1500, 'kitchen', 'Vinyl'],
    'Lobby': [3500, 'entry', 'Tile'], 'Hallways': [6000, 'hall', 'Carpet'], 'Stairs': [1800, 'hall', 'Concrete'], 'Elevators': [700, 'lift', 'Tile'], 'Mail and package room': [2500, 'hall', 'Vinyl'], 'Laundry room': [1500, 'hall', 'Vinyl'],
    'Classrooms': [4000, 'office', 'Vinyl'], 'Cafeteria': [3000, 'public', 'Vinyl'], 'Gym floor': [7000, 'heavy', 'Wood'], 'Locker rooms': [900, 'wet', 'Tile'], 'Exam rooms': [1800, 'care', 'Vinyl'], 'Waiting area': [3000, 'public', 'Carpet'], 'Treatment or lab rooms': [1600, 'care', 'Vinyl'],
    'Retail floor': [5000, 'public', 'Vinyl'], 'Stockroom': [7000, 'heavy', 'Concrete'], 'Warehouse': [10000, 'heavy', 'Concrete'], 'Production floor': [8000, 'heavy', 'Concrete'], 'Service bays': [6000, 'heavy', 'Concrete'], 'Showroom': [4500, 'entry', 'Tile'],
    'Dining area': [2500, 'public', 'Tile'], 'Commercial kitchen': [900, 'kitchen', 'Tile'], 'Bar': [1200, 'kitchen', 'Tile'], 'Dance floor': [5000, 'heavy', 'Wood'], 'Food court': [2500, 'public', 'Tile'], 'Concession stand': [1200, 'kitchen', 'Tile'],
    'Worship hall': [5000, 'public', 'Carpet'], 'Auditorium seating': [3000, 'public', 'Carpet'], 'Concourse': [7000, 'public', 'Tile'], 'Gate or boarding areas': [4500, 'public', 'Carpet'], 'Workout floor': [3000, 'care', 'Rubber'], 'Bowling lanes and seating': [4000, 'public', 'Wood'],
    'Salon floor': [1800, 'care', 'Vinyl'], 'Play areas': [2000, 'care', 'Vinyl'], 'Reading rooms and shelves': [4000, 'public', 'Carpet'], 'Teller and service area': [3000, 'entry', 'Carpet'], 'Guest rooms': [900, 'home', 'Carpet'], 'Outdoor entrance': [6000, 'hall', 'Concrete'],
    'Other': [2500, 'hall', 'Mixed'],
  };
  // Floor mix: how much of an area is carpet. The rest is hard floor or wood.
  const FLOORS = { 'All carpet': 1, 'Mostly carpet': .75, 'Half carpet, half hard': .5, 'Mostly hard floor': .25, 'All hard floor': 0, 'All wood': 0 };
  const MIX = { Carpet: ['All carpet'], Vinyl: ['All hard floor', 'yes'], Tile: ['All hard floor'], Concrete: ['All hard floor'], Rubber: ['All hard floor'], Wood: ['All wood'], Mixed: ['Half carpet, half hard'] };
  // Things counted one by one: [name, minutes each time].
  const ITEMS = {
    wet: [['Toilets', 3], ['Urinals', 2], ['Sinks', 1.5], ['Showers', 5]], entry: [['Glass doors', 2], ['Entrance mats', 1.5]], kitchen: [['Microwaves', 2], ['Refrigerators', 3], ['Tables', 1]],
    office: [['Desks', .5], ['Whiteboards', 1]], public: [['Drinking fountains', 1.5], ['Tables', 1]], lift: [['Elevator cars', 5]], care: [['Sinks', 1.5]], hall: [['Drinking fountains', 1.5]],
  };
  // How much of an area's time each task takes, relative to the others.
  const weigh = t => [[/toilets/i, 4], [/vacuum carpet/i, 3], [/machine scrub/i, 4], [/buff/i, 3], [/wash walls/i, 3], [/^mop/i, 2.5], [/damp mop/i, 2], [/^sweep/i, 1.5], [/dust (desks|surfaces|high)/i, 2], [/inside the microwave/i, 2], [/counters|seating|surfaces|mirrors/i, 1.5], [/spot clean/i, .8]].find(x => x[0].test(t))?.[1] || 1.2;
  const mark = (t, f, x) => ({ t, f, w: weigh(t), ...x });
  // Floor tasks follow the floor mix, so changing the floor changes the work and the time.
  function floorTasks(kind, floor, wax) {
    const c = FLOORS[floor] ?? .5, out = [];
    if (kind === 'heavy' && !c) return [mark('Sweep or machine scrub open floor', V, { s: 'h' })];
    if (c) out.push(mark('Vacuum carpet', V, { s: 'c' }), mark('Spot clean carpet stains', W, { s: 'c' }));
    if (floor === 'All wood') out.push(mark('Sweep wood floors with a dust mop', V, { s: 'h' }), mark('Damp mop wood floors with wood cleaner', W, { s: 'h' }));
    else if (c < 1) ['wet', 'care', 'kitchen'].includes(kind) ? out.push(mark('Mop hard floors with disinfectant', V, { s: 'h' })) : out.push(mark('Sweep or dust mop hard floors', V, { s: 'h' }), mark('Damp mop hard floors', V, { s: 'h' }));
    if (wax && c < 1 && floor !== 'All wood') out.push(mark('Buff waxed floors', M, { s: 'h' }));
    return out.map(t => ({ ...t, fl: 1 }));
  }
  const load = (tasks, c) => tasks.reduce((t, x) => t + (x.f === V ? x.w * (x.s === 'c' ? c : x.s === 'h' ? 1 - c : 1) : 0), 0);
  // Building: areas with the share of the total size each usually takes. Shares add up to 100.
  const BUILDINGS = {
    'Office': [['Open office', 45], ['Private offices', 20], ['Meeting rooms', 8], ['Hallways', 10], ['Lobby', 6], ['Kitchen or break room', 5], ['Restrooms', 6]],
    'Commercial office common areas': [['Lobby', 25], ['Hallways', 40], ['Restrooms', 15], ['Elevators', 3], ['Stairs', 10], ['Mail and package room', 3], ['Outdoor entrance', 4]],
    'Airport': [['Concourse', 45], ['Gate or boarding areas', 30], ['Restrooms', 8], ['Food court', 10], ['Private offices', 7]],
    'Apartment building': [['Guest rooms', 75], ['Hallways', 14], ['Lobby', 4], ['Stairs', 5], ['Laundry room', 2]],
    'Apartment common areas': [['Hallways', 50], ['Lobby', 14], ['Stairs', 14], ['Elevators', 2], ['Laundry room', 6], ['Mail and package room', 4], ['Workout floor', 8], ['Restrooms', 2]],
    'Arena': [['Auditorium seating', 50], ['Concourse', 28], ['Restrooms', 9], ['Concession stand', 6], ['Locker rooms', 4], ['Private offices', 3]],
    'Auto dealer': [['Showroom', 35], ['Service bays', 35], ['Private offices', 15], ['Waiting area', 8], ['Restrooms', 5], ['Kitchen or break room', 2]],
    'Bank': [['Teller and service area', 40], ['Private offices', 30], ['Lobby', 12], ['Restrooms', 7], ['Kitchen or break room', 6], ['Hallways', 5]],
    'Bowling alley': [['Bowling lanes and seating', 65], ['Bar', 6], ['Dining area', 14], ['Lobby', 6], ['Restrooms', 7], ['Private offices', 2]],
    'Church': [['Worship hall', 50], ['Classrooms', 20], ['Lobby', 10], ['Hallways', 8], ['Restrooms', 6], ['Kitchen or break room', 4], ['Private offices', 2]],
    'Day care': [['Play areas', 50], ['Classrooms', 20], ['Restrooms', 10], ['Kitchen or break room', 8], ['Lobby', 7], ['Private offices', 5]],
    'Grocery store': [['Retail floor', 68], ['Stockroom', 18], ['Restrooms', 3], ['Lobby', 5], ['Kitchen or break room', 3], ['Private offices', 3]],
    'Hair salon': [['Salon floor', 65], ['Waiting area', 14], ['Restrooms', 9], ['Laundry room', 6], ['Kitchen or break room', 6]],
    'Health club': [['Workout floor', 55], ['Locker rooms', 18], ['Gym floor', 12], ['Lobby', 7], ['Restrooms', 5], ['Private offices', 3]],
    'Hotel': [['Guest rooms', 65], ['Hallways', 14], ['Lobby', 7], ['Dining area', 6], ['Restrooms', 2], ['Workout floor', 3], ['Stairs', 3]],
    'Library': [['Reading rooms and shelves', 70], ['Lobby', 8], ['Meeting rooms', 8], ['Restrooms', 6], ['Private offices', 5], ['Kitchen or break room', 3]],
    'Mall': [['Concourse', 62], ['Food court', 14], ['Restrooms', 7], ['Hallways', 9], ['Lobby', 5], ['Private offices', 3]],
    'Manufacturing': [['Production floor', 70], ['Open office', 12], ['Restrooms', 5], ['Kitchen or break room', 5], ['Locker rooms', 4], ['Hallways', 4]],
    'Medical': [['Exam rooms', 35], ['Waiting area', 15], ['Treatment or lab rooms', 15], ['Private offices', 12], ['Hallways', 12], ['Restrooms', 7], ['Kitchen or break room', 4]],
    'Movie theater': [['Auditorium seating', 65], ['Lobby', 15], ['Concession stand', 5], ['Hallways', 7], ['Restrooms', 7], ['Private offices', 1]],
    'Nightclub': [['Dance floor', 30], ['Bar', 14], ['Waiting area', 34], ['Restrooms', 12], ['Lobby', 7], ['Private offices', 3]],
    'Restaurant': [['Dining area', 55], ['Commercial kitchen', 25], ['Restrooms', 8], ['Bar', 7], ['Lobby', 5]],
    'Retail store': [['Retail floor', 75], ['Stockroom', 14], ['Restrooms', 4], ['Private offices', 4], ['Kitchen or break room', 3]],
    'School': [['Classrooms', 55], ['Hallways', 16], ['Cafeteria', 8], ['Gym floor', 8], ['Restrooms', 6], ['Private offices', 5], ['Lobby', 2]],
    'Warehouse': [['Warehouse', 85], ['Open office', 8], ['Restrooms', 3], ['Kitchen or break room', 4]],
    'Other building': [['Other', 90], ['Restrooms', 10]],
  };
  const t = (...a) => a.map(x => [x, V]);
  // Other kinds of cleaning price by method rather than by building area.
  const SERVICES = {
    janitorial: { name: 'Regular building cleaning', unit: 'sq ft', freq: 'weekly' },
    house: { name: 'House cleaning', unit: 'sq ft', freq: 'biweekly', rates: { 'Bedrooms': 900, 'Living areas': 1000, 'Kitchen': 450, 'Bathrooms at home': 250, 'Hall and stairs': 1200, 'Laundry room': 600 }, start: ['Bedrooms', 'Living areas', 'Kitchen', 'Bathrooms at home'], tasks: { 'Bathrooms at home': t('Scrub shower, tub and toilet', 'Polish mirror and taps', 'Mop the floor'), 'Kitchen': t('Wipe counters and cabinet fronts', 'Clean the stovetop and sink', 'Mop the floor') }, all: t('Dust surfaces', 'Vacuum and mop floors', 'Empty bins') },
    carpet: { name: 'Carpet cleaning', unit: 'sq ft', freq: 'once', rates: { 'Hot water extraction': 700, 'Dry shampoo': 1100, 'Bonnet pad': 1800, 'Absorbent compound': 1400 }, start: ['Hot water extraction'], all: t('Move light furniture', 'Vacuum first', 'Treat visible spots', 'Clean the carpet', 'Groom and leave to dry') },
    floor: { name: 'Hard floor care', unit: 'sq ft', freq: 'once', rates: { 'Strip and refinish': 200, 'Scrub and recoat': 450, 'Scrub and rinse': 1500, 'High-speed buff': 5000 }, start: ['Strip and refinish'], all: t('Clear and dust mop the floor', 'Protect baseboards and edges', 'Carry out the floor treatment', 'Put furniture back when dry') },
    window: { name: 'Window cleaning', unit: 'panes', freq: 'once', rates: { 'Inside and outside': 12, 'Outside only': 22, 'Inside only': 24, 'High or hard to reach': 6 }, start: ['Inside and outside'], all: t('Wash and squeegee the glass', 'Wipe frames and sills', 'Dry any drips') },
    construction: { name: 'After construction', unit: 'sq ft', freq: 'once', rates: { 'First rough clean': 600, 'Main detailed clean': 300, 'Final touch-up': 900 }, start: ['First rough clean', 'Main detailed clean', 'Final touch-up'], same: true, tasks: { 'First rough clean': t('Remove leftover debris', 'Sweep and vacuum heavy dust', 'Remove stickers and film'), 'Main detailed clean': t('Dust walls, ledges and fixtures', 'Clean inside cabinets', 'Clean glass and frames', 'Wash all floors'), 'Final touch-up': t('Remove settled dust', 'Clear fingerprints and smudges', 'Final floor pass') } },
    move: { name: 'Move in or move out', unit: 'sq ft', freq: 'once', rates: { 'Empty rooms': 500, 'Kitchen': 200, 'Bathrooms at home': 150, 'Carpets': 700 }, start: ['Empty rooms', 'Kitchen', 'Bathrooms at home'], tasks: { 'Kitchen': t('Clean inside cabinets and drawers', 'Clean inside the oven and fridge', 'Scrub counters, sink and floor') }, all: t('Clean inside closets', 'Wipe baseboards, doors and switches', 'Clean windowsills', 'Vacuum and mop floors') },
    disinfect: { name: 'Disinfecting', unit: 'sq ft', freq: 'once', rates: { 'Spray and wipe by hand': 1200, 'Electrostatic sprayer': 8000, 'Fogging': 12000 }, start: ['Electrostatic sprayer'], all: t('Clean visibly dirty surfaces first', 'Apply disinfectant to touch points', 'Keep surfaces wet for the time on the label') },
  };
  const rates = s => SERVICES[s]?.rates || Object.fromEntries(Object.entries(AREAS).map(([k, v]) => [k, v[0]]));
  const kindOf = type => AREAS[type]?.[1] || 'hall';
  const FLOORY = /^(Vacuum or mop the floor|Mop with disinfectant|Mop the floor|Sweep or machine scrub open floor|Vacuum and mop floors)$/;
  function tasks(s, type, floor, wax) {
    if (SERVICES[s]?.rates) return (SERVICES[s].tasks?.[type] || SERVICES[s].all || []).map(([t, f]) => ({ t, f }));
    const [mix, w] = floor ? [floor, wax] : MIX[AREAS[type]?.[2]] || MIX.Mixed, kind = kindOf(type);
    return [...kinds[kind].filter(x => !FLOORY.test(x[0])).map(([t, f]) => mark(t, f)), ...(kind === 'lift' ? [] : floorTasks(kind, mix, w))];
  }
  function area(s, type) {
    const base = { type, name: '', qty: '', len: '', wid: '', sqft: '', rate: rates(s)[type] || 2500, level: 'average', f: V, floor: '', wax: '', items: [], tasks: tasks(s, type) };
    if (SERVICES[s]?.rates) return base;
    const [floor, wax = ''] = MIX[AREAS[type]?.[2]] || MIX.Mixed, kind = kindOf(type);
    // ref is the usual load at the listed speed. More or fewer tasks move the time away from it.
    return { ...base, floor, wax, wet: kind === 'wet' ? 1 : 0, items: (ITEMS[kind] || []).map(([n, m]) => ({ n, m, q: '', f: V })), ref: Math.round(load(base.tasks, FLOORS[floor]) * 100) / 100 };
  }
  // Swap the floor tasks after the floor type changes; everything else the person edited stays.
  const refloor = a => { a.tasks = [...a.tasks.filter(t => !t.fl), ...(kindOf(a.type) === 'lift' ? [] : floorTasks(kindOf(a.type), a.floor, a.wax))]; };
  const porter = () => ({ type: 'Day porter', name: '', porter: 1, hours: 4, f: V, sqft: '', items: [], tasks: ['Check and restock restrooms', 'Wipe break room tables and counters', 'Keep entrance glass clean', 'Mop up spills and tracked-in water', 'Empty full bins', 'Tidy shared areas', 'Check in with the building manager'].map(t => ({ t, f: V })) });
  // Every standard task, for adding one to any area.
  const LIBRARY = [...new Set([...Object.values(kinds).flat().map(x => x[0]).filter(x => !FLOORY.test(x)), 'Vacuum carpet', 'Spot clean carpet stains', 'Sweep or dust mop hard floors', 'Damp mop hard floors', 'Buff waxed floors', 'Wash inside windows', 'Vacuum upholstered seating', 'Wipe light switches and door handles', 'Clean drinking fountains', 'Take recycling out', 'Wash bins inside and out', 'Dust air vents', 'Wipe phones and keyboards', 'Clean partition glass', 'Descale taps and showers', 'Lock up and set the alarm'])].sort();
  // Extras that add time: [name, minutes, minutes per 1,000 units].
  const EXTRAS = {
    house: [['Pets in the home', 15, 0], ['Inside the oven', 30, 0], ['Inside the fridge', 25, 0], ['Inside windows', 0, 20]], carpet: [['Move furniture', 0, 25], ['Protect the carpet', 0, 12], ['Deodorize', 0, 8]],
    window: [['Set up ladders', 30, 0], ['Remove stickers or paint', 0, 900]], floor: [['Move furniture', 0, 25], ['Extra coat of finish', 0, 40]], move: [['Inside the oven', 30, 0], ['Inside the fridge', 25, 0], ['Inside windows', 0, 25], ['Haul away trash', 45, 0]],
    construction: [['Remove stickers and labels', 0, 20], ['Windows inside and out', 0, 45], ['Haul away debris', 60, 0]], disinfect: [['Post notices and close off areas', 20, 0]], janitorial: [],
  };
  // Paper, soap and liners: [name, what a case holds, units in a case, units one person uses a day, rough cost of a case].
  const SUPPLIES = [['Toilet paper, 2-ply', '96 rolls of 500 sheets', 48000, 25, 60], ['Toilet paper, 1-ply', '96 rolls of 1,000 sheets', 96000, 40, 70], ['Roll towels', '6 rolls of 800 feet', 4800, 2.5, 55], ['Folded towels', '4,000 towels', 4000, 3, 35], ['Hand soap', '4 gallons', 15140, 3, 45], ['Small bin liners', '1,000 liners', 1000, .125, 40]];
  // The areas a new bid starts with; a total size spreads across them by share.
  function areas(service, building, total) {
    const s = SERVICES[service]; total = +total || 0;
    if (s.rates) return s.start.map((k, i) => ({ ...area(service, k), sqft: total ? (s.same ? total : { house: [35, 40, 13, 12], move: [75, 13, 12] }[service] ? Math.round(total * { house: [35, 40, 13, 12], move: [75, 13, 12] }[service][i] / 100) : total) : '' }));
    return (BUILDINGS[building] || BUILDINGS['Other building']).map(([k, share]) => ({ ...area(service, k), sqft: total ? Math.round(total * share / 100) : '' }));
  }
  return { AREAS, BUILDINGS, SERVICES, FLOORS, MIX, ITEMS, EXTRAS, SUPPLIES, LIBRARY, WHEN: { visit: 'Every visit', week3: '3 times a week', week2: '2 times a week', week: 'Weekly', month2: 'Twice a month', month: 'Monthly', quarter: 'Every 3 months', half: 'Every 6 months', year: 'Yearly' }, rates, tasks, area, areas, refloor, porter, kindOf, task: t => mark(t, V, /carpet/i.test(t) ? { s: 'c' } : /hard floors|waxed/i.test(t) ? { s: 'h' } : {}) };
})();
if (typeof module !== 'undefined') module.exports = CATALOG;
