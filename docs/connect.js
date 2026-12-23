'use strict';
// Standalone edition: pairing codes, optional email login, and storage in Firebase.
// Offers app.js the same small interface that the Claude-hosted edition provides.
{
const cfg = window.FIREBASE_CONFIG || {}, local = window.SHINE_EMULATOR, ABC = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
const el = (id, tag) => { const e = document.createElement(tag); e.id = id; document.body.append(e); return e; };
const gate = el('gate', 'div'), dlg = el('dev', 'dialog');
const esc = v => String(v ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
const store = { get: k => { try { return localStorage.getItem('shinebook.' + k) || ''; } catch { return ''; } }, set: (k, v) => { try { v ? localStorage.setItem('shinebook.' + k, v) : localStorage.removeItem('shinebook.' + k); } catch {} } };
const clean = s => String(s || '').toUpperCase().replace(/^.*#/, '').replace(/[^A-Z0-9]/g, '');
const show = c => c.match(/.{1,4}/g).join('-');
const mint = () => { const a = new Uint8Array(16); crypto.getRandomValues(a); return [...a].map(x => ABC[x % 32]).join(''); };
const device = () => /iPad/.test(navigator.userAgent) || (/Mac/.test(navigator.userAgent) && navigator.maxTouchPoints > 1) ? 'iPad' : /iPhone/.test(navigator.userAgent) ? 'iPhone' : /Android/.test(navigator.userAgent) ? 'Android' : 'Computer';
const installed = () => navigator.standalone || matchMedia('(display-mode: standalone)').matches;
let F, auth, fs, book = '', person = '', go, view = 'welcome', msg = '', typed = '', cam, info = {}, members = [], stops = [], confirmId = '', note = '';
const ready = new Promise(r => go = r);

// ---------- interface used by app.js ----------
const at = (col, id) => F.doc(fs, 'books', book, col, id);
// Firestore answers a write only once the server has it. Offline, the change is already stored on the device, so don't wait.
function settle(p) {
  p.catch(() => {});
  if (!navigator.onLine) return Promise.race([p, new Promise(r => setTimeout(r, 30))]);
  return Promise.race([p, new Promise(r => setTimeout(r, 2500))]);
}
const db = { collection(path) {
  const col = path.split('/').pop();
  return {
    doc: id => ({ get: () => F.getDoc(at(col, id)), set: v => settle(F.setDoc(at(col, id), v)),
      // Replace only the named fields, so work that a crew phone recorded meanwhile is kept.
      patch: v => settle(F.setDoc(at(col, id), Object.fromEntries(Object.entries(v).map(([k, x]) => [k, x === undefined ? F.deleteField() : x])), { mergeFields: Object.keys(v) })), delete: () => settle(F.deleteDoc(at(col, id))) }),
    onSnapshot: (next, fail) => F.onSnapshot(F.collection(fs, 'books', book, col), { includeMetadataChanges: true }, next, e => e.code === 'permission-denied' ? removed() : fail(e)),
  };
} };
const downloads = { async save({ filename, data }) {
  const ext = filename.split('.').pop(), type = { pdf: 'application/pdf', csv: 'text/csv', json: 'application/json', jpg: 'image/jpeg' }[ext] || 'application/octet-stream';
  const f = new File([data], filename, { type });
  if (/iPad|iPhone/.test(device()) && navigator.canShare?.({ files: [f] })) try { return await navigator.share({ files: [f] }); } catch (e) { if (e.name === 'AbortError') throw { code: 'declined' }; }
  const a = document.createElement('a'); a.href = URL.createObjectURL(f); a.download = filename; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 60000);
} };
// Direct access for crew logins. A path is relative to the book, or to the root when it starts with '/'.
const spot = p => p[0][0] === '/' ? [p[0].slice(1), ...p.slice(1)] : ['books', book, ...p];
let leaving = false;
const net = {
  get book() { return book; }, get person() { return person; }, mint, show, qr,
  add: (...x) => F.arrayUnion(...x), rem: (...x) => F.arrayRemove(...x), gone: () => F.deleteField(), now: () => F.serverTimestamp(),
  watch(p, next, fail = () => {}, since) {
    const o = { includeMetadataChanges: true };
    if (p.length % 2 === 0) return F.onSnapshot(F.doc(fs, ...spot(p)), o, s => next(s.exists() ? s.data() : null, s.metadata.fromCache), fail);
    const c = F.collection(fs, ...spot(p)); return F.onSnapshot(since ? F.query(c, F.where('date', '>=', since)) : c, o, s => next(Object.fromEntries(s.docs.map(d => [d.id, d.data()])), s.metadata.fromCache), fail);
  },
  // ops: [path, data or null to delete, merge]. sure waits for the server instead of trusting the copy on this device.
  async commit(ops, sure) {
    for (let i = 0; i < ops.length; i += 400) { const w = F.writeBatch(fs); for (const [p, v, merge] of ops.slice(i, i + 400)) { const r = F.doc(fs, ...spot(p)); v === null ? w.delete(r) : w.set(r, v, merge ? { merge: true } : {}); } const c = w.commit(); await (sure ? c : settle(c)); }
  },
  // Jobs this phone has opened with a PIN. The server decides; this only saves asking again.
  // Each is kept with the stamp of its PIN, so a changed PIN locks the job again.
  opened: (id, stamp) => store.get('open').split(',').includes(`${id}:${stamp}`),
  mark(id, stamp) { const l = store.get('open').split(',').filter(x => x && !x.startsWith(id + ':')); if (stamp) l.push(`${id}:${stamp}`); store.set('open', l.join(',')); },
  async unlock(job, pin, stamp) {
    if (!navigator.onLine) throw { say: 'You’re offline. A PIN can only be checked with a connection.' };
    const r = F.doc(fs, 'books', book, 'opens', `${person}_${job}`), old = (await F.getDocFromServer(r)).data(), n = old?.n || 0;
    const left = n && n % 5 === 0 ? Math.ceil((old.at.toMillis() + 3e5 - Date.now()) / 6e4) : 0; if (left > 0) throw { say: `Too many tries. Wait ${left} minute${left > 1 ? 's' : ''}, then try again.` };
    try { await F.setDoc(r, { job, pin, n: n + 1, at: F.serverTimestamp() }); } catch (e) { if (e.code === 'permission-denied') throw { say: 'That could not be checked. Wait a few minutes, then try again.' }; throw e; }
    try { await F.getDocFromServer(F.doc(fs, 'books', book, 'sites', job)); } catch (e) { if (e.code === 'permission-denied') throw { say: 'That PIN is not right. Ask the office for the current one.' }; throw e; }
    net.mark(job, stamp);
  },
  // Ask the server whether this crew login still exists. Deleted logins aren't always announced to an open app.
  async check() { if (!person || leaving) return true; try { if ((await F.getDocFromServer(F.doc(fs, 'books', book, 'staff', auth.currentUser.uid))).exists()) return true; crewOff(); return false; } catch { return true; } },
  async leave() { leaving = true; const u = auth.currentUser.uid, w = F.writeBatch(fs); w.delete(F.doc(fs, 'books', book, 'staff', u)); w.delete(F.doc(fs, 'users', u)); try { await w.commit(); } catch (e) { leaving = false; throw e; } leaving = false; return wipe('You signed out. Use your crew code to come back.'); },
};
window.SHINE = {
  net,
  libs: { jspdf: './vendor/jspdf.js', exceljs: './vendor/exceljs.js' },
  use: async n => { if (n === 'sample') return null; if (n === 'downloads') return downloads; await ready; return { db, user: { id: async () => 'me' } }[n] ?? null; },
  devices: openDevices,
};

// ---------- pairing ----------
const wrong = e => ({ 'auth/invalid-credential': 'That email and password don’t match.', 'auth/wrong-password': 'That email and password don’t match.', 'auth/user-not-found': 'That email and password don’t match.', 'auth/invalid-email': 'That email address doesn’t look right.', 'auth/missing-password': 'Enter a password.', 'auth/weak-password': 'Use a password of at least 6 characters.', 'auth/email-already-in-use': 'That email is already used for a Shinebook login.', 'auth/too-many-requests': 'Too many tries. Wait a few minutes and try again.', 'auth/operation-not-allowed': 'This kind of login is not switched on in Firebase yet.', 'auth/admin-restricted-operation': 'Anonymous sign-in is not switched on in Firebase yet.', 'permission-denied': 'The security rules refused that. Check that firestore.rules is published in Firebase.' }[e?.code] || (navigator.onLine ? 'That didn’t work. Try again in a moment.' : 'You’re offline. Connect to the internet and try again.'));
const user = async () => auth.currentUser || (await F.signInAnonymously(auth)).user;
const me = code => ({ name: device(), joined: new Date().toISOString(), code, email: !!auth.currentUser?.email });
async function create() {
  const u = await user(), id = F.doc(F.collection(fs, 'books')).id, code = mint(), b = F.writeBatch(fs);
  b.set(F.doc(fs, 'books', id), { owner: u.uid, code, created: new Date().toISOString(), recovery: '' });
  b.set(F.doc(fs, 'books', id, 'members', u.uid), me(''));
  b.set(F.doc(fs, 'codes', code), { book: id }); b.set(F.doc(fs, 'users', u.uid), { book: id });
  await b.commit(); enter(id);
}
async function join(code) {
  code = clean(code);
  if (code.length !== 16) throw { say: 'The code has 16 letters and numbers. Check that it is all there.' };
  const u = await user(), s = await F.getDocFromServer(F.doc(fs, 'codes', code)).catch(e => { throw e; });
  if (!s.exists()) { const c = await F.getDocFromServer(F.doc(fs, 'crewcodes', code)).catch(() => null); if (c?.exists()) return joinCrew(u, code, c.data()); }
  if (!s.exists()) throw { say: 'That code doesn’t open a book. It may have been changed. Look for the current one on your other device, or ask for a new crew code.' };
  const id = s.data().book, b = F.writeBatch(fs);
  b.set(F.doc(fs, 'books', id, 'members', u.uid), me(code)); b.set(F.doc(fs, 'users', u.uid), { book: id });
  await b.commit(); enter(id);
}
async function joinCrew(u, code, { book: id, person: p }) {
  const w = F.writeBatch(fs);
  w.set(F.doc(fs, 'books', id, 'staff', u.uid), { person: p, code, name: device(), joined: new Date().toISOString() }); w.set(F.doc(fs, 'users', u.uid), { book: id, person: p });
  await w.commit(); store.set('crew', p); enter(id, p);
}
async function login(email, pw) {
  const u = (await F.signInWithEmailAndPassword(auth, email.trim(), pw)).user;
  const s = await F.getDocFromServer(F.doc(fs, 'users', u.uid)), id = s.data()?.book;
  const ok = id && await F.getDocFromServer(F.doc(fs, 'books', id, 'members', u.uid)).then(x => x.exists(), () => false);
  if (!ok) { await F.signOut(auth); throw { say: 'That login works, but it no longer has access to a book. Use a pairing code instead.' }; }
  enter(id);
}
function enter(id, p = '') {
  book = id; person = p; store.set('book', id); stopCam(); gate.hidden = true; gate.innerHTML = ''; go();
  // No listener on the crew login itself: while one is open, Firestore answers later checks from it instead of the server.
  if (p) return net.check();

  stops.push(F.onSnapshot(F.doc(fs, 'books', id), s => { info = s.data() || {}; if (dlg.open) drawDevices(); }, e => e.code === 'permission-denied' && removed()));
  stops.push(F.onSnapshot(F.collection(fs, 'books', id, 'members'), s => { members = s.docs.map(d => ({ ...d.data(), id: d.id })); if (dlg.open) drawDevices(); }, () => {}));
}
// This device lost access: forget everything it stored, then start over at the welcome screen.
async function wipe(why) {
  if (leaving) return; leaving = true; store.set('book', ''); store.set('crew', ''); store.set('open', ''); store.set('why', why);
  stops.forEach(f => f());
  try { await F.terminate(fs); await F.clearIndexedDbPersistence(fs); } catch {}
  try { await F.signOut(auth); } catch {}
  location.reload();
}
const removed = () => wipe('This device no longer has access to the book. Enter the current pairing code to join again.');
const crewOff = () => wipe('You were removed from the crew. Ask the office for a new invite.');
async function newCode(b, extra = {}) { const code = mint(); if (info.code) b.delete(F.doc(fs, 'codes', info.code)); b.set(F.doc(fs, 'codes', code), { book }); b.update(F.doc(fs, 'books', book), { code, ...extra }); }

// ---------- welcome screens ----------
const button = (a, t, cls = '') => `<button type="button" data-c="${a}" class="${cls}">${t}</button>`;
function draw() {
  gate.hidden = false;
  const tip = !installed() && /iPad|iPhone/.test(device()) ? '<p class="warn"><strong>Add it to your Home Screen first.</strong> In Safari tap Share, then Add to Home Screen, and open Shinebook from its new icon. The icon keeps its own data, so pair from there.</p>' : '';
  const body = {
    setup: '<h2>Not connected yet</h2><p>This copy of Shinebook still needs its Firebase details in firebase-config.js.</p>',
    welcome: `${tip}<h2>Open your book</h2><p>Already using Shinebook on another device? Pair this one and your jobs appear here. If you clean for someone who uses Shinebook, enter the crew code they gave you.</p>${button('pair', 'Enter a code', 'go')}${button('new', 'Start a new book')}${button('mail', 'Sign in with email', 'txt')}`,
    pair: `<h2>Enter your code</h2><p>To pair your own second device, look on the first one under More, Devices and pairing code. Crew get their code from the office.</p><video id="cam" playsinline muted hidden></video><label>Code<input id="g-code" value="${esc(typed)}" placeholder="XXXX-XXXX-XXXX-XXXX" autocapitalize="characters" autocomplete="off" autocorrect="off" spellcheck="false"></label>${button('join', 'Continue', 'go')}${button('scan', 'Scan the QR code')}${button('back', 'Back', 'txt')}`,
    mail: `<h2>Sign in with email</h2><p>This works if you added an email login on another device.</p><label>Email<input id="g-email" type="email" autocomplete="username"></label><label>Password<input id="g-pw" type="password" autocomplete="current-password"></label>${button('login', 'Sign in', 'go')}${button('forgot', 'Send a password reset')}${button('back', 'Back', 'txt')}`,
  }[view];
  gate.innerHTML = `<div class="top"><h1>Shinebook</h1></div><div class="wrap">${msg ? `<p class="warn" role="alert">${esc(msg)}</p>` : ''}<form class="gateform">${body}</form></div>`;
}
const V = id => document.getElementById(id)?.value || '';
function stopCam() { cam?.getTracks().forEach(t => t.stop()); cam = null; }
async function scan() {
  try { cam = await navigator.mediaDevices.getUserMedia({ video: { facingMode: 'environment' } }); } catch { msg = 'The camera isn’t available. Type the code instead.'; return draw(); }
  if (view !== 'pair' || !document.getElementById('cam')) return stopCam();
  const v = document.getElementById('cam'), c = document.createElement('canvas'), x = c.getContext('2d', { willReadFrequently: true });
  v.hidden = false; v.srcObject = cam; await v.play();
  const tick = () => {
    if (!cam) return;
    if (v.videoWidth) {
      const k = Math.min(1, 640 / v.videoWidth); c.width = v.videoWidth * k; c.height = v.videoHeight * k; x.drawImage(v, 0, 0, c.width, c.height);
      const r = jsQR(x.getImageData(0, 0, c.width, c.height).data, c.width, c.height), code = r && clean(r.data);
      if (code?.length === 16) { stopCam(); typed = show(code); draw(); return act('join'); }
    }
    setTimeout(tick, 150);
  };
  tick();
}
async function act(a) {
  if (a === 'pair' || a === 'mail') { view = a; msg = ''; return draw(); }
  if (a === 'back') { stopCam(); view = 'welcome'; msg = ''; return draw(); }
  if (a === 'scan') return scan();
  const code = V('g-code'), email = V('g-email'), pw = V('g-pw'); if (a === 'join') typed = code;
  gate.querySelectorAll('button').forEach(b => b.disabled = true); msg = '';
  try {
    if (a === 'new') await create(); if (a === 'join') await join(code); if (a === 'login') await login(email, pw);
    if (a === 'forgot') { await F.sendPasswordResetEmail(auth, email.trim()); msg = 'If that email has a login, a reset link is on its way.'; draw(); document.getElementById('g-email').value = email; }
  } catch (e) { msg = e?.say || wrong(e); draw(); if (email) document.getElementById('g-email').value = email; }
}
gate.addEventListener('click', e => { const b = e.target.closest('[data-c]'); if (b) act(b.dataset.c); });
gate.addEventListener('submit', e => { e.preventDefault(); act(view === 'mail' ? 'login' : view === 'pair' ? 'join' : ''); });

// ---------- devices sheet ----------
function openDevices() { confirmId = note = ''; drawDevices(); dlg.showModal(); }
function qr(code) { const q = qrcode(0, 'M'); q.addData(location.origin + location.pathname + '#' + code); q.make(); return q.createSvgTag({ cellSize: 5, margin: 20, scalable: true }); }
function drawDevices() {
  if (dlg.contains(document.activeElement) && /INPUT/.test(document.activeElement.tagName)) return;
  const mine = auth.currentUser?.uid, mail = auth.currentUser?.email;
  dlg.innerHTML = `<div class="bar">${button('d-close', 'Close', 'txt')}<h2>Devices</h2></div><div class="body">${note ? `<p class="warn" role="status">${esc(note)}</p>` : ''}
  <section style="display:grid;gap:12px"><h3>Pair another device</h3><p>On the new device, open Shinebook from its Home Screen icon, tap Enter a code, then scan this or type it in.</p>${info.code ? `<div class="qr">${qr(info.code)}</div><p class="code">${show(info.code)}</p>` : ''}<div class="row">${button('d-copy', 'Copy code')}${button('d-code', 'Change code')}</div><small>Anyone with this code can open your jobs. Keep a copy somewhere safe: it is also how you get back in if you lose your devices.</small></section>
  <section style="display:grid;gap:10px"><h3>Paired devices</h3><ul class="list">${members.sort((a, b) => (a.joined || '').localeCompare(b.joined || '')).map(m => `<li class="row between nowrap" style="padding:10px 0"><span><strong>${esc(m.name)}</strong>${m.id === mine ? ' (this one)' : ''}<br><small>Added ${esc(new Date(m.joined).toLocaleDateString())}${m.email ? ', email login' : ''}</small></span>${button('d-rm:' + esc(m.id), confirmId === m.id ? 'Tap again to confirm' : m.id === mine ? 'Sign out' : 'Remove', 'bad')}</li>`).join('')}</ul><small>Removing a device also changes the pairing code. A removed device deletes its copy the next time it goes online.</small></section>
  <section style="display:grid;gap:12px"><h3>Email login</h3>${mail ? `<p>You can also sign in as ${esc(mail)}.</p>` : info.recovery ? `<p>Set up on another device, as ${esc(info.recovery)}.</p>` : `<p>A second way back in, in case you lose the code.</p><form id="d-form" style="display:grid;gap:12px"><label>Email<input id="d-email" type="email" autocomplete="username"></label><label>New password<input id="d-pw" type="password" autocomplete="new-password"></label><button class="go">Add email login</button></form>`}</section></div>`;
}
const blurred = () => { document.activeElement?.blur(); drawDevices(); };
dlg.addEventListener('click', async e => {
  const b = e.target.closest('[data-c]'); if (!b) return; const [a, id] = b.dataset.c.split(':'); note = '';
  if (a === 'd-close') return dlg.close();
  if (a === 'd-copy') { try { await navigator.clipboard.writeText(show(info.code)); note = 'Code copied.'; } catch { note = 'Copying was blocked. Write the code down instead.'; } return drawDevices(); }
  const key = id || a; if (confirmId !== key) { confirmId = key; if (a === 'd-code') { note = 'The old code will stop working. Paired devices stay paired. Tap Change code again to confirm.'; } else if (id === auth.currentUser.uid && members.length === 1 && !auth.currentUser.email) note = 'This is the only device. Without the pairing code written down, you could not get back in.'; return drawDevices(); }
  confirmId = '';
  if (!navigator.onLine) { note = 'You’re offline. Connect to the internet and try again.'; return drawDevices(); }
  try {
    const w = F.writeBatch(fs);
    if (a === 'd-code') { await newCode(w); await w.commit(); note = 'The code was changed.'; }
    else if (id === auth.currentUser.uid) { if (!auth.currentUser.email) w.delete(F.doc(fs, 'books', book, 'members', id)); w.delete(F.doc(fs, 'users', id)); if (auth.currentUser.email) { await wipe('You signed out of this device.'); return; } leaving = true; await w.commit(); leaving = false; return wipe('You signed out of this device. Use the pairing code to come back.'); }
    else { const m = members.find(x => x.id === id); w.delete(F.doc(fs, 'books', book, 'members', id)); await newCode(w, m?.email ? { recovery: '' } : {}); await w.commit(); note = m?.email ? 'Removed, and the code was changed. That device held the email login, so add an email login again here.' : 'Removed, and the code was changed.'; }
  } catch (x) { leaving = false; note = wrong(x); }
  drawDevices();
});
dlg.addEventListener('submit', async e => {
  e.preventDefault(); const email = V('d-email').trim(), pw = V('d-pw'), hide = email.replace(/^(.).*(@.*)$/, '$1•••$2');
  try {
    const u = (await F.linkWithCredential(auth.currentUser, F.EmailAuthProvider.credential(email, pw))).user;
    const w = F.writeBatch(fs); w.update(F.doc(fs, 'books', book, 'members', u.uid), { email: true }); w.update(F.doc(fs, 'books', book), { recovery: hide }); await w.commit(); note = 'Email login added.'; blurred();
  } catch (x) { note = wrong(x); blurred(); document.getElementById('d-email') && (document.getElementById('d-email').value = email); }
});

// ---------- start ----------
(async () => {
  const linked = clean(location.hash); if (location.hash) history.replaceState(null, '', location.pathname);
  if (!cfg.apiKey || !cfg.projectId) { view = 'setup'; return draw(); }
  F = window.FB; const app = F.initializeApp(cfg); auth = F.getAuth(app);
  fs = F.initializeFirestore(app, { localCache: F.persistentLocalCache({ tabManager: F.persistentMultipleTabManager() }) });
  if (local) { F.connectAuthEmulator(auth, 'http://127.0.0.1:9099', { disableWarnings: true }); F.connectFirestoreEmulator(fs, '127.0.0.1', 8080); }
  navigator.storage?.persist?.().catch(() => {});
  await auth.authStateReady();
  const id = auth.currentUser && store.get('book');
  if (id) return enter(id, store.get('crew'));
  msg = store.get('why'); store.set('why', '');
  if (linked.length === 16) { view = 'pair'; typed = show(linked); }
  draw();
})();
if ('serviceWorker' in navigator && !local) navigator.serviceWorker.register('./sw.js').catch(() => {});
}
