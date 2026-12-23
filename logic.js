// Pure logic: dates, recurrence, bid pricing, import parsing. No DOM, so it can be tested in Node.
const L = (() => {
  const DAYS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
  const FREQ = { once: 'One time', weekly: 'Weekly', biweekly: 'Every 2 weeks', every4: 'Every 4 weeks', monthly: 'Monthly' };
  const pad = n => String(n).padStart(2, '0');
  const iso = d => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
  const date = s => { const [y, m, d] = s.split('-').map(Number); return new Date(y, m - 1, d, 12); };
  const today = () => iso(new Date());
  const add = (s, n) => { const d = date(s); d.setDate(d.getDate() + n); return iso(d); };
  const dow = s => date(s).getDay();
  const weekStart = s => add(s, -dow(s));
  const monthEnd = ym => { const [y, m] = ym.split('-').map(Number); return new Date(y, m, 0, 12).getDate(); };
  const gap = (a, b) => Math.round((date(b) - date(a)) / 864e5);
  const isISO = s => /^\d{4}-\d\d-\d\d$/.test(s || '') && iso(date(s)) === s;
  const num = v => { const n = parseFloat(String(v ?? '').replace(/[^0-9.\-]/g, '')); return isFinite(n) ? n : 0; };
  const cents = n => Math.round((n + Number.EPSILON) * 100) / 100;

  // Does the job's repeat rule land on this date?
  function occurs(j, s) {
    if (j.status !== 'active' || !isISO(j.start) || s < j.start || (j.end && s > j.end)) return false;
    if (j.freq === 'once') return s === j.start;
    if (j.freq === 'monthly') return +s.slice(8) === Math.min(+j.start.slice(8), monthEnd(s.slice(0, 7)));
    const days = j.days?.length ? j.days : [dow(j.start)];
    if (!days.includes(dow(s))) return false;
    const n = { weekly: 1, biweekly: 2, every4: 4 }[j.freq] || 1;
    return Math.round(gap(weekStart(j.start), weekStart(s)) / 7) % n === 0;
  }
  // Everything on one day: rule visits, plus visits moved here, minus those moved away.
  // Finished work always stays, even if the job was later paused or its days changed.
  function visitsOn(jobs, visits, s) {
    const out = [];
    for (const j of jobs) {
      const own = visits[j.id + '_' + s];
      if (own ? !own.movedTo && (own.status || occurs(j, s) || own.start || own.log?.length) : occurs(j, s))
        out.push({ id: j.id + '_' + s, job: j, date: s, rec: own || {} });
    }
    for (const [id, v] of Object.entries(visits)) if (v.movedTo === s) {
      const job = jobs.find(j => j.id === v.jobId);
      if (job) out.push({ id, job, date: s, rec: v, moved: v.date });
    }
    return out.sort((a, b) => (a.job.time || '99').localeCompare(b.job.time || '99') || a.job.name.localeCompare(b.job.name));
  }
  function visitsPerMonth(freq, days) {
    const n = Math.max(1, days?.length || 1);
    return { once: 1, weekly: n * 52 / 12, biweekly: n * 26 / 12, every4: n * 13 / 12, monthly: 1 }[freq] || 1;
  }

  // How many times a month each task frequency comes round.
  const PER = { visit: Infinity, week3: 13, week2: 26 / 3, week: 13 / 3, month2: 2, month: 1, quarter: 1 / 3, half: 1 / 6, year: 1 / 12 };
  const share = (f, per, once) => once ? 1 : Math.min(1, (PER[f] ?? Infinity) / (per || 1));
  const CARPET = { 'All carpet': 1, 'Mostly carpet': .75, 'Half carpet, half hard': .5, 'Mostly hard floor': .25 };
  const LEVEL = { light: .85, average: 1, heavy: 1.25 };
  // Average time one area takes per visit: size over speed, scaled by the tasks chosen and how often each is done,
  // plus counted items and any tasks given their own minutes. Bids saved before tasks had weights keep their old time.
  function areaHours(a, per = 1, once = true) {
    const mine = share(a.f, per, once), at = f => share(f, per * mine, once);
    if (a.porter) return num(a.hours) * mine;
    if (num(a.fixtures) > 0) return num(a.fixtures) * 3 / 60;
    const c = CARPET[a.floor] || 0, items = (a.items || []).reduce((t, x) => t + num(x.q) * num(x.m) * at(x.f) / 60, 0), own = (a.tasks || []).reduce((t, x) => t + num(x.min) * at(x.f) / 60, 0);
    // Counted fixtures replace the usual restroom speed; the floor and walls still take time.
    const rate = a.wet && items ? 2500 : num(a.rate), load = a.ref ? (a.tasks || []).reduce((t, x) => t + num(x.w) * (x.s === 'c' ? c : x.s === 'h' ? 1 - c : 1) * at(x.f), 0) / a.ref : 1;
    return ((rate > 0 ? num(a.sqft) / rate * load : 0) + items) * (LEVEL[a.level] || 1) * mine + own * mine;
  }
  // Average of several wages, weighted by the hours each person works.
  const avgWage = w => { const h = w.reduce((t, x) => t + num(x.hours), 0); return h ? cents(w.reduce((t, x) => t + num(x.wage) * num(x.hours), 0) / h) : 0; };
  function price(b) {
    const per = visitsPerMonth(b.freq, b.days), once = b.freq === 'once', sqft = b.areas.reduce((t, a) => t + num(a.sqft), 0);
    const extra = (b.extras || []).reduce((t, x) => t + (num(x.m) + num(x.k) * sqft / 1000) / 60, 0);
    // A home cleaned less often takes longer each time.
    const slow = b.v >= 2 && b.service === 'house' ? { biweekly: 1.15, every4: 1.3, monthly: 1.3, once: 1.5 }[b.freq] || 1 : 1;
    const calc = b.areas.reduce((t, a) => t + areaHours(a, per, once), 0) * slow + extra + num(b.extraHours), hours = num(b.hoursFix) > 0 ? num(b.hoursFix) : calc;
    const wages = hours * num(b.wage), taxes = wages * num(b.payroll) / 100, labor = wages + taxes;
    const supplies = labor * num(b.supplies) / 100, overhead = labor * num(b.overhead) / 100, paper = num(b.paper) / per;
    const other = num(b.other), cost = labor + supplies + overhead + other + paper, m = Math.min(90, Math.max(0, num(b.margin)));
    const at = x => cents(Math.max(cost / (1 - Math.min(90, Math.max(0, x)) / 100), hours ? num(b.minimum) : 0));
    const suggested = b.method === 'rate' && num(b.hourly) > 0 ? cents(num(b.hourly) * hours) : at(m), own = num(b.fixed), monthly = own > 0 && b.fixedPer === 'month' && !once;
    const visit = own > 0 ? cents(monthly ? own / per : own) : suggested, month = monthly ? cents(own) : cents(visit * per), profit = (monthly ? own / per : visit) - cost;
    return { hours, calc, wages, taxes, labor, supplies, overhead, paper, other, cost, suggested, low: at(m - 10), high: at(m + 10), visit, profit, pct: visit ? Math.round(profit / visit * 1000) / 10 : 0, rate: hours ? cents(visit / hours) : 0, per, month, sqft };
  }
  // Square feet by floor, for the totals under the area list.
  function floors(areas) {
    const o = { Carpet: 0, Waxed: 0, 'Hard floor': 0, Wood: 0 };
    for (const a of areas) { const n = num(a.sqft), c = CARPET[a.floor] || 0; if (!n || !a.floor) continue; if (a.floor === 'All wood') o.Wood += n; else { o.Carpet += n * c; o[a.wax ? 'Waxed' : 'Hard floor'] += n * (1 - c); } }
    return Object.entries(o).filter(x => x[1] >= .5).map(([k, v]) => [k, Math.round(v)]);
  }
  // Tasks due on one visit. Weekly, monthly and rarer tasks fall on the first visit of their period; "2 times a week" is spread out.
  const label = (a, t) => a.name ? `${a.name}: ${t.t}` : t.t;
  function dueTasks(j, s) {
    if (!j.areas?.length) return j.tasks || [];
    const all = j.areas.flatMap(a => a.tasks.map(t => ({ f: t.f, text: label(a, t) }))); if (j.freq === 'once') return all.map(t => t.text);
    const known = {}, due = f => known[f] ??= (() => {
      const y = s.slice(0, 5), mo = +s.slice(5, 7), dd = n => String(n).padStart(2, '0'), wk = weekStart(s);
      const [from, to, n] = { week3: [wk, add(wk, 6), 3], week2: [wk, add(wk, 6), 2], week: [wk, add(wk, 6), 1], month2: +s.slice(8) < 16 ? [s.slice(0, 8) + '01', s.slice(0, 8) + '15', 1] : [s.slice(0, 8) + '16', s.slice(0, 8) + '31', 1], month: [s.slice(0, 8) + '01', s.slice(0, 8) + '31', 1],
        quarter: [y + dd(mo - (mo - 1) % 3) + '-01', y + dd(mo - (mo - 1) % 3 + 2) + '-31', 1], half: [y + (mo < 7 ? '01-01' : '07-01'), y + (mo < 7 ? '06-31' : '12-31'), 1], year: [y + '01-01', y + '12-31', 1] }[f] || [];
      if (!from) return true;
      // Count from the job's own first visit when it began partway through a period.
      let before = 0, total = 0; for (let d = from; d <= to; d = add(d, 1)) if (occurs({ ...j, status: 'active' }, d)) { total++; if (d < s) before++; }
      return before === 0 || n >= total || Math.floor(before * n / total) !== Math.floor((before - 1) * n / total);
    })();
    return all.filter(t => due(t.f)).map(t => t.text);
  }
  // The rarer of two frequencies: a weekly task in an area cleaned monthly happens monthly.
  const rarer = (a, b) => (PER[a] ?? Infinity) <= (PER[b] ?? Infinity) ? a || 'visit' : b || 'visit';
  // What a won bid hands to the job: each area with its tasks and counted items.
  const jobAreas = b => b.areas.map(a => ({ name: (a.name || a.type).trim(), ...(num(a.sqft) ? { sqft: num(a.sqft) } : {}), ...(a.floor ? { floor: a.floor } : {}), tasks: [...(a.tasks || []).filter(t => t.t.trim()).map(t => ({ t: t.t.trim(), f: rarer(a.f, t.f) })), ...(a.items || []).filter(x => num(x.q) > 0).map(x => ({ t: `Clean ${x.n.toLowerCase()} (${num(x.q)})`, f: rarer(a.f, x.f) }))] })).filter(a => a.tasks.length);
  // Old task lists were plain lines, some written "Area: task". Sort them into areas without changing their text.
  function groupTasks(lines) {
    const n = {}, cut = l => { const m = /^([^:]{2,40}): (.+)$/.exec(l); return m ? [m[1], m[2]] : ['', l]; }, out = [];
    for (const l of lines) n[cut(l)[0]] = (n[cut(l)[0]] || 0) + 1;
    for (const l of lines) { let [a, t] = cut(l); if (a && n[a] < 2) [a, t] = ['', l]; let g = out.find(x => x.name === a); if (!g) out.push(g = { name: a, tasks: [] }); g.tasks.push({ t, f: 'visit' }); }
    return out;
  }
  const flatTasks = areas => areas.flatMap(a => a.tasks.map(t => label(a, t)));
  const paperCost = (people, days, rows) => cents(rows.reduce((t, r) => t + (r.on ? num(people) * days * r.use / r.units * num(r.cost) : 0), 0));

  // ---------- import ----------
  function parseTable(text) {
    text = text.replace(/^\uFEFF/, '').replace(/\r\n?/g, '\n');
    const first = text.split('\n').slice(0, 12).join('\n'); // several lines, since a title line may come first
    const sep = ['\t', ',', ';', '|'].map(c => [c, first.split(c).length]).sort((a, b) => b[1] - a[1])[0][0];
    const rows = []; let row = [], cell = '', q = false;
    for (let i = 0; i < text.length; i++) {
      const c = text[i];
      if (q) { if (c === '"') { if (text[i + 1] === '"') { cell += '"'; i++; } else q = false; } else cell += c; }
      else if (c === '"' && !cell.trim()) { q = true; cell = ''; }
      else if (c === sep) { row.push(cell.trim()); cell = ''; }
      else if (c === '\n') { row.push(cell.trim()); rows.push(row); row = []; cell = ''; }
      else cell += c;
    }
    row.push(cell.trim()); rows.push(row);
    return rows.filter(r => r.some(x => x));
  }
  const FIELDS = {
    name: ['Job or customer name', /^(job|site|account|building|location|facility|customer|client|company|business)?[\s_]*(name|title)?$/i],
    contact: ['Contact person', /contact|attn|person/i],
    phone: ['Phone', /phone|mobile|cell|tel/i],
    email: ['Email', /e-?mail/i],
    address: ['Address', /address|street/i],
    city: ['City', /city|town/i], state: ['State', /^(state|province|region)$/i], zip: ['Zip', /zip|postal/i],
    price: ['Price', /price|amount|rate|charge|fee|total|bid/i],
    billing: ['Billing', /billing|bill(ed)? (by|per)|price (type|per)/i],
    freq: ['How often', /freq|recurr|repeat|how often|schedule|interval/i],
    days: ['Days', /days?( of|$)|weekday/i],
    start: ['Start or next date', /start.*date|date.*start|next|begin|^date$|service date/i],
    time: ['Time', /time/i],
    hours: ['Hours per visit', /hours|hrs|duration/i],
    sqft: ['Square feet', /sq|footage/i],
    crew: ['Crew', /crew|cleaner|employee|assigned|team|staff/i],
    tasks: ['Task list', /task|scope|checklist|specification/i],
    status: ['Status', /status|active/i],
    notes: ['Notes', /note|comment|instruction|description|detail/i],
  };
  const ORDER = ['email', 'phone', 'contact', 'sqft', 'billing', 'days', 'freq', 'start', 'city', 'state', 'zip', 'address', 'hours', 'time', 'price', 'crew', 'tasks', 'status', 'notes', 'name'];
  function guessMap(head) {
    const map = head.map(() => ''), used = new Set();
    // An exact job or site name wins over the customer's name; the customer's name is the fallback.
    const rank = h => /^(job|site|building|location|facility|account)[\s_]*(name|title)?$/i.test(h) ? 3 : /^(name|title)$/i.test(h) ? 2 : FIELDS.name[1].test(h) && h ? 1 : 0;
    const best = head.map((h, i) => [rank(h.trim()), i]).sort((a, b) => b[0] - a[0] || a[1] - b[1])[0];
    if (best?.[0]) { map[best[1]] = 'name'; used.add('name'); }
    for (const f of ORDER) if (!used.has(f)) {
      const i = head.findIndex((h, k) => !map[k] && h.trim() && FIELDS[f][1].test(h.trim()));
      if (i >= 0) { map[i] = f; used.add(f); }
    }
    return map;
  }
  function parseDate(v) {
    v = String(v ?? '').trim();
    let m;
    const make = (y, mo, d) => { y = +y; if (y < 100) y += 2000; const s = `${y}-${pad(+mo)}-${pad(+d)}`; return isISO(s) ? s : ''; };
    if (m = v.match(/^(\d{4})-(\d{1,2})-(\d{1,2})/)) return make(m[1], m[2], m[3]);
    if (m = v.match(/(\d{1,2})[\/.\-](\d{1,2})[\/.\-](\d{2,4})/)) return +m[1] > 12 ? make(m[3], m[2], m[1]) : make(m[3], m[1], m[2]);
    if (/[a-z]{3}/i.test(v) && /\d{4}/.test(v)) { const d = new Date(v); if (!isNaN(d)) return iso(d); }
    return '';
  }
  function parseTime(v) {
    const m = String(v ?? '').match(/(\d{1,2})(?::(\d\d))?(?::\d\d)?\s*([ap])?\.?m?/i);
    if (!m || (!m[2] && !m[3])) return '';
    let h = +m[1]; if (m[3]) h = h % 12 + (/p/i.test(m[3]) ? 12 : 0);
    return h < 24 ? `${pad(h)}:${m[2] || '00'}` : '';
  }
  function parseDays(v) {
    if (Array.isArray(v)) v = v.join(' ');
    v = String(v ?? '').toLowerCase();
    if (/week ?days|mon\w*\s*(-|–|to|through|thru)\s*fri/.test(v)) return [1, 2, 3, 4, 5];
    if (/\bdaily|every ?day|7 (days|x)/.test(v)) return [0, 1, 2, 3, 4, 5, 6];
    let out = ['sun', 'mon', 'tue', 'wed', 'thu', 'fri', 'sat'].map((d, i) => new RegExp('\\b' + d + '(?!th)').test(v) ? i : -1).filter(i => i >= 0);
    if (!out.length && /^(m|tu?|w|th|r|f|sa|su|[\s,\/&])+$/.test(v.trim()) && v.trim())
      out = [...v.matchAll(/th|tu|sa|su|m|t|w|r|f/g)].map(x => ({ su: 0, m: 1, tu: 2, t: 2, w: 3, th: 4, r: 4, f: 5, sa: 6 })[x[0]]);
    return [...new Set(out)].sort();
  }
  function parseFreq(v) {
    v = String(v ?? '').toLowerCase().replace(/_/g, ' ');
    if (!v.trim()) return { freq: '' };
    if (/every ?(4|four)|4 weeks/.test(v)) return { freq: 'every4' };
    if (/bi-? ?weekly|every ?(2|two|other)|fortnight|2 weeks/.test(v)) return { freq: 'biweekly' };
    if (/once|one[- ]?time|single|never/.test(v) && !/(a|per|\/) ?(week|month)/.test(v)) return { freq: 'once' };
    if (/bi-? ?monthly|quarter|annual|year|twice a month|semi/.test(v)) return { freq: 'monthly', unsure: `“${v.trim()}” was set to monthly` };
    if (/month/.test(v)) return { freq: 'monthly' };
    const days = parseDays(v);
    if (days.length) return { freq: 'weekly', days };
    const n = +(v.match(/(\d)\s*(x|times|days|\/|per)/)?.[1] || (/twice/.test(v) ? 2 : /three/.test(v) ? 3 : 0));
    if (n > 1) return { freq: 'weekly', days: [[1, 4], [1, 3, 5], [1, 2, 4, 5], [1, 2, 3, 4, 5], [1, 2, 3, 4, 5, 6], [0, 1, 2, 3, 4, 5, 6]][Math.min(n, 7) - 2], unsure: `check which ${n} days` };
    if (/week/.test(v)) return { freq: 'weekly' };
    return { freq: '', unsure: `“${v.trim()}” wasn’t understood` };
  }
  // One raw row (from any source) into a job, listing what to double-check.
  function toJob(r, now = today()) {
    const t = k => String(Array.isArray(r[k]) ? r[k].join('\n') : r[k] ?? '').trim();
    const f = parseFreq(t('freq')), check = [];
    let days = parseDays(r.days); if (!days.length) days = f.days || [];
    let start = parseDate(t('start')), freq = f.freq;
    if (f.unsure && !parseDays(r.days).length) check.push(f.unsure);
    if (!freq) { freq = days.length ? 'weekly' : 'once'; if (!days.length) check.push('how often?'); }
    if (!start) { start = now; if (freq === 'once' || freq === 'monthly' || !days.length) check.push('start date set to today'); }
    if (!days.length || freq === 'once' || freq === 'monthly') days = freq === 'weekly' || freq === 'biweekly' || freq === 'every4' ? [dow(start)] : [];
    const p = num(t('price')); if (!p) check.push('no price');
    const st = t('status').toLowerCase();
    return {
      name: t('name') || t('contact'), contact: t('contact'), phone: t('phone'), email: t('email'),
      address: [t('address'), t('city'), [t('state'), t('zip')].filter(Boolean).join(' ')].filter(Boolean).join(', '),
      price: Math.max(0, p), billing: /month/i.test(t('billing') || t('price')) ? 'month' : 'visit', freq, days, start, end: '',
      time: parseTime(t('time')), hours: num(t('hours')), sqft: num(t('sqft')), crew: t('crew'),
      tasks: t('tasks').split(/\n|;|•/).map(x => x.trim()).filter(Boolean), notes: t('notes'),
      status: /inactive|pause|hold|cancel|closed|^no$|false/.test(st) ? 'paused' : 'active', check,
    };
  }
  // ---------- PDFs: positioned text ({s,x,y,w,h}, y growing downward) into a table or labelled records ----------
  const med = a => a.length ? [...a].sort((x, y) => x - y)[a.length >> 1] : 10;
  function pdfLines(items, stops = []) {
    const it = items.filter(i => i.s.trim()).sort((a, b) => a.y - b.y || a.x - b.x), lines = [];
    for (const i of it) { const l = lines.at(-1); if (l && Math.abs(i.y - l.y) < Math.max(2, Math.min(i.h, l.h) * .45)) { l.items.push(i); l.h = Math.max(l.h, i.h); } else lines.push({ y: i.y, h: i.h, items: [i] }); }
    for (const l of lines) {
      l.cells = [];
      for (const i of l.items.sort((a, b) => a.x - b.x)) {
        const c = l.cells.at(-1), g = c ? i.x - c.r : 0;
        if (!c || g > i.h * .9 || (g > i.h * .1 && stops.some(x => Math.abs(x - i.x) < 1.5))) l.cells.push({ s: i.s.trim(), x: i.x, r: i.x + i.w, h: i.h });
        else { c.s += (g > i.h * .12 || /^\s/.test(i.s) ? ' ' : '') + i.s.trim(); c.r = Math.max(c.r, i.x + i.w); }
      }
      l.text = l.cells.map(c => c.s).join(' ');
    }
    return lines;
  }
  const JUNK = /^(page\s*\d+|\d+\s*(of|\/)\s*\d+$|printed|generated|(grand |sub)?total\b)/i;
  function pdfTable(pages) {
    let head = null, cols, fields; const rows = [];
    for (const items of pages) {
      let lines = pdfLines(items), at = lines.findIndex(l => { const m = guessMap(l.cells.map(c => c.s.replace(/:$/, ''))); return l.cells.length >= 3 && !l.cells.some(c => /:\s*\S/.test(c.s) || /\d{3}/.test(c.s)) && m.filter(Boolean).length >= Math.max(2, l.cells.length / 2) && (m.includes('name') || m.includes('contact')); });
      if (at >= 0) { const text = lines[at].cells.map(c => c.s); if (!head) { head = text; fields = guessMap(head); } if (text.length === head.length) cols = lines[at].cells; }
      if (!head) continue;
      const from = at >= 0 ? lines[at].y : -1; let last = null, lastY = 0;
      for (const l of pdfLines(items, cols.map(c => c.x))) {
        if (l.y <= from || JUNK.test(l.text)) continue;
        const row = head.map(() => '');
        for (const c of l.cells) {
          const near = cols.map((k, i) => [Math.min(Math.abs(c.x - k.x), Math.abs(c.r - k.r), Math.abs((c.x + c.r) / 2 - (k.x + k.r) / 2)), i]).sort((a, b) => a[0] - b[0])[0][1];
          row[near] = (row[near] + ' ' + c.s).trim();
        }
        const close = last && l.y - lastY < l.h * 1.75, nm = row[fields.indexOf(fields.includes('name') ? 'name' : 'contact')];
        const fixed = fields.some((f, i) => ['price', 'phone', 'start', 'email'].includes(f) && row[i]);
        if (close && (!nm || !fixed)) row.forEach((v, i) => { if (v) last[i] = (last[i] + ' ' + v).trim(); });
        else { rows.push(row); last = row; }
        lastY = l.y;
      }
    }
    return head && rows.length ? { head, rows } : null;
  }
  const known = s => { s = s.trim(); return s.length < 34 && /[a-z]/i.test(s) ? guessMap([s])[0] : ''; };
  function pdfRecords(pages) {
    const recs = [], body = med(pages.flat().filter(i => i.s.trim()).map(i => i.h)); let cur = null, first = '', title = '', last = null;
    const put = (label, v) => {
      const k = label.toLowerCase();
      if (!cur || (k in cur.v && (k === first || known(label) === 'name'))) { cur = { title, v: {}, label: {} }; title = ''; recs.push(cur); }
      if (!first) first = k;
      cur.v[k] = cur.v[k] ? cur.v[k] + ' ' + v : v; cur.label[k] = label;
    };
    for (const items of pages) {
      last = null;
      for (const l of pdfLines(items)) {
        if (JUNK.test(l.text) && !/:/.test(l.text)) continue;
        const big = l.h > body * 1.15 && l.cells.length === 1 && !/:/.test(l.text);
        if (big) { title = l.text; last = null; continue; }
        let hit = false;
        for (let i = 0; i < l.cells.length; i++) {
          const c = l.cells[i], m = c.s.match(/^([A-Za-z][A-Za-z #./&'()\-]{1,32}?)\s*:\s*(.*)$/), nx = l.cells[i + 1];
          if (m) { let v = m[2], x = c.x; if (!v && nx && !/^[A-Za-z][^:]{1,32}:/.test(nx.s)) { v = nx.s; x = nx.x; i++; } put(m[1].trim(), v); last = { k: m[1].trim().toLowerCase(), x, lx: c.x, y: l.y }; hit = true; }
          else if (!hit && i === 0 && nx && known(c.s) && !known(nx.s) && l.cells.length === 2) { put(c.s, nx.s); last = { k: c.s.toLowerCase(), x: nx.x, lx: c.x, y: l.y }; hit = true; i++; }
          else if (cur && last && l.y - last.y < l.h * 1.9 && l.y > last.y && (Math.abs(c.x - last.x) < 4 || !cur.v[last.k])) { cur.v[last.k] = (cur.v[last.k] + (/task|scope|checklist/.test(last.k) ? '\n' : ' ') + c.s).trim(); last.y = l.y; }
        }
      }
    }
    const out = recs.map(r => {
      const ks = Object.keys(r.v), map = guessMap(ks.map(k => r.label[k])), o = {}, extra = [];
      ks.forEach((k, i) => { if (!r.v[k]) return; if (map[i]) o[map[i]] = o[map[i]] ? o[map[i]] + ' ' + r.v[k] : r.v[k]; else extra.push(`${r.label[k]}: ${r.v[k]}`); });
      if (!o.name && r.title) o.name = r.title;
      if (extra.length) o.notes = [o.notes, ...extra].filter(Boolean).join('\n');
      return o;
    }).filter(o => (o.name || o.contact) && Object.keys(o).length >= 2);
    return out.length ? out : null;
  }
  function pdfJobs(pages) {
    const t = pdfTable(pages); if (t) return { table: t };
    const records = pdfRecords(pages); if (records) return { records };
    return { text: pages.map(p => pdfLines(p).map(l => l.cells.map(c => c.s).join('\t')).join('\n')).join('\n\n').trim() };
  }

  // ---------- time, inspections, money owed ----------
  // Older visits hold one start and stop; newer ones hold a list with a name on each.
  // Crew phones keep each person's time apart, as clock[person][entry]. Everything else reads one list.
  const crewNames = {};
  const entries = v => [...own(v), ...Object.entries(v.clock || {}).flatMap(([pid, m]) => Object.entries(m || {}).map(([id, e]) => ({ ...e, who: crewNames[pid] || e.who, pid, id }))).sort((a, b) => a.start.localeCompare(b.start))];
  const splitLog = list => { const log = [], clock = {}; for (const { pid, id, ...e } of list) pid ? (clock[pid] ||= {})[id] = e : log.push(e); return { log, clock }; };
  const notes = v => [v.note, ...Object.entries(v.crewNotes || {}).filter(([, n]) => n?.text).map(([pid, n]) => `${crewNames[pid] || n.who}: ${n.text}`)].filter(Boolean);
  // Crew access needs the exact name in the job's crew line. "Ana" must not open Anabel's jobs.
  const assigned = (j, name) => { const n = String(name || '').trim().toLowerCase(); return !!n && String(j.crew || '').toLowerCase().split(/[,;&\/\n+]|\sand\s/).some(x => x.trim() === n); };
  const pickKeys = (o, keys) => Object.fromEntries(keys.filter(k => o[k] !== undefined).map(k => [k, o[k]]));
  // The crew copy of a job: listed fields only, so anything added to jobs later stays private until it is added here.
  const crewJob = (j, o = {}) => ({ ...pickKeys(j, ['name', 'address', 'building', 'category', 'sqft', 'freq', 'days', 'start', 'end', 'time', 'timeEnd', 'hours', 'crew', 'tasks', 'areas', 'notes', 'status', 'loc', 'parking', 'supplyRoom', ...(o.contact === 'no' ? [] : ['contact', 'role', 'phone']), ...(o.alarm === 'no' ? [] : ['alarm']), ...(o.entry === 'no' ? [] : ['entry'])]), todos: (j.todos || []).filter(t => !t.done).map(t => ({ id: t.id, t: t.t })), ...(o.files === 'no' ? {} : { files: crewFiles(j) }) });
  const crewFiles = j => (j.files || []).filter(f => f.crew).map(f => pickKeys(f, ['id', 'name', 'size', 'parts', 'kind']));
  // The pieces of a job that only some roles get. Each is stored apart, so the database can refuse it.
  const crewParts = j => { const o = { alarm: pickKeys(j, ['alarm']), entry: pickKeys(j, ['entry']), contact: pickKeys(j, ['contact', 'role', 'phone']), files: { files: crewFiles(j) } }; if (!o.files.files.length) delete o.files; for (const k in o) if (!Object.values(o[k]).some(Boolean)) delete o[k]; return o; };
  const ROLES = { helper: { name: 'Helper', can: [], see: 'mine' }, cleaner: { name: 'Cleaner', can: ['alarm', 'entry', 'files', 'team'], see: 'mine' }, lead: { name: 'Team lead', can: ['alarm', 'entry', 'files', 'team', 'contact'], see: 'all' } };
  const roleOf = (can, see) => Object.keys(ROLES).find(k => ROLES[k].see === (see || 'mine') && same([...ROLES[k].can].sort(), [...can].sort())) || 'custom';
  // One line in a crew member's job list. A locked job gives its name, and its schedule if they are assigned to it, but nothing else.
  const crewLine = (j, mine, lock) => ({ id: j.id, name: j.name, ...(mine ? { mine: true } : {}), ...(lock ? { lock: j.pinAt || '1', ...(mine ? pickKeys(j, ['freq', 'days', 'start', 'end', 'time', 'timeEnd']) : {}) } : {}) });
  const goodPin = p => /^\d{4,8}$/.test(p || '');
  const crewVisit = v => ({ ...pickKeys(v, ['jobId', 'date', 'movedTo', 'status', 'doneAt', 'doneBy', 'ticks', 'photos', 'clock', 'crewNotes', 'didTodos']), ...(own(v).length ? { log: own(v).map(e => pickKeys(e, ['who', 'start', 'stop'])) } : {}) });
  const same = (a, b) => { if (a === b) return true; if (!a || !b || typeof a !== 'object' || typeof b !== 'object' || Array.isArray(a) !== Array.isArray(b)) return false; const k = Object.keys(a); return k.length === Object.keys(b).length && k.every(x => same(a[x], b[x])); };
  const own = v => v.log?.length ? v.log : v.start ? [{ who: '', start: v.start, ...(v.stop ? { stop: v.stop } : {}) }] : [];
  const span = e => e.start && e.stop ? Math.max(0, (new Date(e.stop) - new Date(e.start)) / 36e5) : 0;
  const worked = v => entries(v).reduce((t, e) => t + span(e), 0);
  const running = v => entries(v).some(e => !e.stop);
  // Hours and pay per person for seven days starting at `from`.
  function timesheet(visits, people, from) {
    const to = add(from, 6), by = {};
    for (const v of Object.values(visits)) for (const e of entries(v)) {
      const d = iso(new Date(e.start)); if (!e.stop || d < from || d > to) continue;
      const who = e.who || 'No name', row = by[who] ||= { who, days: Array(7).fill(0), hours: 0, off: 0, items: [] };
      row.days[gap(from, d)] += span(e); row.hours += span(e); if (e.off) row.off++; row.items.push({ ...e, jobId: v.jobId, day: d });
    }
    return Object.values(by).map(r => { const wage = num(people.find(p => p.name === r.who)?.wage); return { ...r, wage, pay: cents(r.hours * wage) }; }).sort((a, b) => a.who.localeCompare(b.who));
  }
  // A job's week: visits due, visits from the week before, extra to-dos (open, or finished this week), and last week's extras.
  function ticket(job, visits, inspections, from) {
    const span7 = f => [...Array(7)].flatMap((_, i) => visitsOn([job], visits, add(f, i))), prev = add(from, -7), end = add(from, 6), within = (d, f) => d && d >= f && d <= add(f, 6);
    return { job, now: span7(from), last: span7(prev), todos: (job.todos || []).filter(t => (t.added || '') <= end && (!t.done || within(t.done, from))), did: (job.todos || []).filter(t => within(t.done, prev)), checks: inspections.filter(i => i.jobId === job.id && within(i.date, prev)) };
  }
  const GRADE = { pass: 1, fix: .5, fail: 0, 1: .2, 2: .4, 3: .6, 4: .8, 5: 1 };
  const score = items => { const g = items.filter(x => x.g); return g.length ? Math.round(g.reduce((t, x) => t + GRADE[x.g], 0) / g.length * 100) : null; };
  const poor = items => items.filter(x => x.g && GRADE[x.g] < .7);
  // Unpaid totals by how late they are: not due, 1-30, 31-60, 61-90, over 90 days.
  function aging(list, now = today()) { const o = [0, 0, 0, 0, 0]; for (const i of list) { const d = gap(i.due, now); o[d <= 0 ? 0 : d <= 30 ? 1 : d <= 60 ? 2 : d <= 90 ? 3 : 4] += i.total; } return o.map(cents); }
  function meters(a, b) { const r = x => x * Math.PI / 180, h = Math.sin(r(b.lat - a.lat) / 2) ** 2 + Math.cos(r(a.lat)) * Math.cos(r(b.lat)) * Math.sin(r(b.lng - a.lng) / 2) ** 2; return Math.round(12742000 * Math.asin(Math.sqrt(h))); }

  const key = j => (j.name + '|' + (j.address || '')).toLowerCase().replace(/[^a-z0-9|]/g, '');
  const csv = rows => rows.map(r => r.map(c => { c = String(c ?? ''); if (/^[=+\-@\t]/.test(c) && isNaN(c)) c = "'" + c; return /[",\n]/.test(c) ? '"' + c.replace(/"/g, '""') + '"' : c; }).join(',')).join('\r\n');
  return { DAYS, FREQ, FIELDS, areaHours, floors, dueTasks, rarer, jobAreas, groupTasks, flatTasks, paperCost, avgWage, crewNames, splitLog, notes, assigned, crewJob, crewParts, ROLES, roleOf, crewLine, goodPin, crewVisit, same, entries, span, worked, running, timesheet, score, poor, aging, ticket, meters, gap, iso, date, today, add, dow, weekStart, monthEnd, isISO, num, cents, occurs, visitsOn, visitsPerMonth, price, parseTable, guessMap, pdfJobs, parseDate, parseTime, parseDays, parseFreq, toJob, key, csv };
})();
if (typeof module !== 'undefined') module.exports = L;
