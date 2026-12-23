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
  const tasks = (s, type) => { const v = SERVICES[s]?.rates ? SERVICES[s].tasks?.[type] || SERVICES[s].all || [] : kinds[AREAS[type]?.[1] || 'hall']; return v.map(([text, f]) => ({ t: text, f })); };
  const area = (s, type) => ({ type, sqft: '', rate: rates(s)[type] || 2500, floor: SERVICES[s]?.rates ? '' : AREAS[type]?.[2] || '', fixtures: '', tasks: tasks(s, type) });
  // The areas a new bid starts with; a total size spreads across them by share.
  function areas(service, building, total) {
    const s = SERVICES[service]; total = +total || 0;
    if (s.rates) return s.start.map((k, i) => ({ ...area(service, k), sqft: total ? (s.same ? total : { house: [35, 40, 13, 12], move: [75, 13, 12] }[service] ? Math.round(total * { house: [35, 40, 13, 12], move: [75, 13, 12] }[service][i] / 100) : total) : '' }));
    return (BUILDINGS[building] || BUILDINGS['Other building']).map(([k, share]) => ({ ...area(service, k), sqft: total ? Math.round(total * share / 100) : '' }));
  }
  return { AREAS, BUILDINGS, SERVICES, FLOORS: ['Carpet', 'Vinyl', 'Tile', 'Wood', 'Concrete', 'Rubber', 'Mixed'], WHEN: { visit: 'Every visit', week: 'Weekly', month: 'Monthly', quarter: 'Every 3 months' }, rates, tasks, area, areas };
})();
if (typeof module !== 'undefined') module.exports = CATALOG;
