// Year Jar: start-up, loading, and what every button does.
import * as L from './logic.js';
import { promptFor } from './prompts.js';
import { D, S, dropMoment, group, isOwner, nowMs, person, putMoment, setJar, store, today, touch } from './state.js';
import { $, $$, closeAllSheets, closeSheet, confirmSheet, copyText, esc, icon, isIOS, isStandalone, shareText, sheetEl, toast, topSheet } from './ui.js';
import { fmtDateOnly, reactBar, reactPicker, render, yearChoices } from './views.js';
import * as SH from './sheets.js';
import { closeRecap, openRecap, recapOpen } from './recap.js';
import { forgetPhotos, hydrate, processPhoto, rememberPhoto, setPhotoFetcher } from './photos.js';
import { liveApi, liveReady } from './api.js';
import { demoApi } from './demo.js';
import { jarSVG } from './jar.js';

const pickOne = list => list[Math.floor(Math.random() * list.length)];
const freshOb = (extra = {}) => ({ step: 'welcome', color: pickOne(L.COLORS), emoji: pickOne(L.AVATARS), ...extra });
const focusSoon = id => setTimeout(() => { const el = document.getElementById(id); if (el) el.focus(); }, 60);
const appUrl = () => location.href.split('#')[0].split('?')[0];
let lastLoad = 0;

function needLive() {
  if (S.api) return true;
  toast("This copy of Year Jar isn't connected to its database yet. Try the demo jar!", 'err');
  return false;
}

// ---------------------------------------------------------------- loading
function saveSnapshot() {
  if (S.mode !== 'live' || !S.g) return;
  const { group: g, members, moments, capsules, sealed, bucket, votes } = S.g;
  store.set(`snap.${S.gid}`, { group: g, members, moments, capsules, sealed, bucket, votes });
}

// This phone is no longer in a jar: drop everything it saved from it.
function forgetJar(id) {
  store.del(`snap.${id}`);
  store.set('groups', (store.get('groups') || []).filter(x => x.id !== id));
  forgetPhotos(id);
}

function syncGroupList() {
  const g = group();
  if (!g) return;
  S.groups = S.groups.map(x => (x.id === g.id ? { ...x, ...g } : x));
  store.set('groups', S.groups);
}

async function refresh({ quiet = true } = {}) {
  if (!S.gid || !S.api) return;
  lastLoad = Date.now();
  try {
    const d = await S.api.load(S.gid);
    if (!d.group) {
      // removed from this jar, or it was deleted
      const gone = S.groups.find(x => x.id === S.gid);
      forgetJar(S.gid);
      S.g = null;
      S.gid = null;
      closeAllSheets();
      toast(`You're no longer in ${gone ? gone.name : 'that jar'}.`, 'err');
      await loadGroups();
      return;
    }
    setJar(d);
    syncGroupList();
    S.offline = false;
    saveSnapshot();
  } catch (e) {
    S.offline = true;
    if (!quiet) toast(e.message, 'err');
  }
  render();
  refreshSheets();
}

async function openJar(gid) {
  S.gid = gid;
  store.set('gid', gid);
  const snap = store.get(`snap.${gid}`);
  if (snap && snap.group) { setJar(snap); render(); }
  await refresh();
}

async function loadGroups(preferId) {
  try {
    S.groups = await S.api.groups();
    S.offline = false;
    for (const old of store.get('groups') || []) {
      if (S.groups.some(x => x.id === old.id)) continue;
      forgetJar(old.id);
      toast(`You're no longer in ${old.name}.`, 'err');
    }
    store.set('groups', S.groups);
  } catch {
    S.groups = store.get('groups') || [];
    S.offline = true;
  }
  const want = preferId || store.get('gid');
  const g = S.groups.find(x => x.id === want) || S.groups[0];
  if (g) await openJar(g.id);
  else { S.gid = null; S.g = null; render(); }
}

function refreshSheets() {
  const day = sheetEl('day');
  if (day && S.g) {
    const body = day.querySelector('.sheet-body');
    const top = body ? body.scrollTop : 0;
    day.querySelector('.sheet').innerHTML = SH.dayHTML(day.dataset.day);
    hydrate(day);
    const nb = day.querySelector('.sheet-body');
    if (nb) nb.scrollTop = top;
  }
  if (SH.MD.id && S.g) {
    const m = D().byId.get(SH.MD.id);
    if (m) SH.setPart('moment', 'react', reactBar(m));
  }
}

function updateMomentViews(m) {
  for (const foot of $$(`[data-mid="${CSS.escape(m.id)}"] .m-foot`)) foot.innerHTML = reactBar(m);
  if (SH.MD.id === m.id) SH.setPart('moment', 'react', reactBar(m));
}

// ---------------------------------------------------------------- iPhone Home Screen
// iPhones keep Home Screen apps apart from Safari, so without help the new icon
// would open as a stranger. A one-time pass crosses over two ways: in the page's
// address while the "Add to Home Screen" steps are showing, and in a cookie
// (iOS 17.2 and later copies those). The secret key is the backup.
const cleanUrl = () => history.replaceState(null, '', location.pathname + location.search);
function setPassCookie(token, seconds) {
  const path = location.pathname.replace(/[^/]*$/, '');
  document.cookie = `yj-pass=${token}; path=${path}; max-age=${seconds}; samesite=strict${location.protocol === 'https:' ? '; secure' : ''}`;
}
const passCookie = () => (document.cookie.match(/(?:^|; )yj-pass=([A-Z0-9]+)/) || [])[1] || null;

async function readyPass(fresh = false) {
  if (S.mode !== 'live' || !S.me || !isIOS() || isStandalone()) return null;
  const saved = store.get('pass');
  if (!fresh && saved && Date.now() - saved.at < 12 * 36e5 && passCookie()) return saved.token;
  const token = await S.api.makeLink();
  store.set('pass', { token, at: Date.now() });
  setPassCookie(token, 86400);
  return token;
}

// ---------------------------------------------------------------- onboarding
async function peekCode(code) {
  if (!needLive()) return;
  S.ob.code = L.normCode(code);
  S.ob.busy = true;
  render();
  try {
    const p = await S.api.peek(S.ob.code);
    S.ob.peek = p || null;
    if (!p) toast("That invite code didn't work. Check it, or ask for a fresh one.", 'err');
  } catch (e) {
    toast(e.message, 'err');
  }
  if (S.ob) S.ob.busy = false;
  render();
}

async function joinFromLink(code) {
  try {
    const p = await S.api.peek(code);
    if (!p) { toast("That invite link didn't work. Ask for a fresh one.", 'err'); return; }
    if (p.already) { if (p.id !== S.gid) await openJar(p.id); toast(`You're already in ${p.name}.`); return; }
    const people = (p.members || []).map(m => esc(m.name)).slice(0, 5).join(', ');
    const yes = await confirmSheet({ title: `Join ${p.name}?`, body: `A jar for ${p.year}${people ? ` with ${people}` : ''}.`, ok: 'Join' });
    if (!yes) return;
    const g = await S.api.join(code);
    await loadGroups(g.id);
    S.tab = 'today';
    render();
    toast(`You're in ${g.name}!`);
  } catch (e) {
    toast(e.message, 'err');
  }
}

// ---------------------------------------------------------------- posting
async function onFilePicked(input) {
  const file = input.files && input.files[0];
  input.value = '';
  const C = SH.C;
  if (!file || !C) return;
  if (file.type && !file.type.startsWith('image/')) { toast("That file isn't a photo.", 'err'); return; }
  C.processing = true;
  SH.setPart('composer', 'photo', SH.photoPart());
  setPostButton('Getting your photo ready...', true);
  try {
    const out = await processPhoto(file);
    if (SH.C !== C) { URL.revokeObjectURL(out.preview); return; }
    if (C.preview) URL.revokeObjectURL(C.preview);
    C.photo = { full: out.full, thumb: out.thumb, w: out.w, h: out.h };
    C.preview = out.preview;
  } catch (e) {
    toast(e.message, 'err');
  }
  C.processing = false;
  if (SH.C === C) {
    SH.setPart('composer', 'photo', SH.photoPart());
    SH.setPart('composer', 'bgs', SH.bgsPart());
    setPostButton(postLabel(C), false);
  }
}

const postLabel = C => (C.old ? 'Save changes' : 'Drop it in the jar');
function setPostButton(text, disabled) {
  const b = sheetEl('composer') && sheetEl('composer').querySelector('[data-a="c-post"]');
  if (b) { b.textContent = text; b.disabled = disabled; }
}

async function post() {
  const C = SH.C;
  if (!C || C.busy || C.processing) return;
  const cap = $('#c-cap');
  C.caption = (cap ? cap.value : C.caption).trim();
  if (!SH.hasPhoto() && !C.caption) { toast('Add a photo or a few words first.', 'err'); return; }
  C.busy = true;
  setPostButton(C.photo ? 'Uploading...' : 'Saving...', true);
  try {
    const saved = await S.api.saveMoment(S.gid, { day: C.day, caption: C.caption, prompt: C.prompt, vibe: C.vibe, bg: C.bg, photo: C.photo, old: C.old });
    if (C.photo && saved.photo_path) {
      await rememberPhoto(saved.photo_path, C.photo.full);
      await rememberPhoto(saved.thumb_path, C.photo.thumb);
    }
    putMoment(saved);
    saveSnapshot();
    const fresh = !C.old;
    const day = C.day;
    closeSheet('composer');
    render();
    refreshSheets();
    if (fresh) celebrate(day); else toast('Saved');
  } catch (e) {
    toast(e.message, 'err');
    if (SH.C === C) { C.busy = false; setPostButton(postLabel(C), false); }
  }
}

function celebrate(day) {
  const g = group();
  const t = today();
  const ph = L.yearPhase(day, g.year);
  const st = L.personStats(S.g.moments, S.me.id, g.year, t);
  const inYear = S.g.moments.filter(m => L.yearOf(m.day) === g.year);
  const slips = inYear.slice(-Math.min(48, inYear.length)).map(m => person(m.person_id).color);
  const title = day < `${g.year}-01-01` ? 'In the prologue!' : day === t ? `Day ${ph.day} is in the jar` : `${L.fmtShort(day)} is in the jar`;
  const el = document.createElement('div');
  el.className = 'dropped';
  el.setAttribute('role', 'status');
  el.innerHTML = `<div class="dropped-jar">${jarSVG({ slips, open: true, label: String(g.year) })}<span class="drop-slip" style="--c:${esc(S.me.color)}"></span></div>
    <h2>${title}</h2>${day === t && st.current > 1 ? `<p>${icon('flame')} ${st.current} days in a row</p>` : '<p>Tap to keep going</p>'}`;
  document.body.appendChild(el);
  const done = () => { el.classList.add('out'); setTimeout(() => el.remove(), 250); };
  el.addEventListener('click', done);
  setTimeout(done, 2200);
}

async function react(id, emoji) {
  const m = D().byId.get(id);
  if (!m) return;
  const mine = m.reactions.find(r => r.person_id === S.me.id);
  const next = mine && mine.emoji === emoji ? null : emoji;
  const before = m.reactions;
  m.reactions = m.reactions.filter(r => r.person_id !== S.me.id).concat(next ? [{ person_id: S.me.id, emoji: next }] : []);
  touch();
  updateMomentViews(m);
  try {
    await S.api.react(m, next);
    saveSnapshot();
  } catch (e) {
    m.reactions = before;
    touch();
    updateMomentViews(m);
    throw e;
  }
}

// ---------------------------------------------------------------- the jar's extras
async function sealNote() {
  const body = (($('#note-body') || {}).value || '').trim();
  if (!body) { toast('Write something first.', 'err'); return; }
  const g = group();
  let opens;
  const o = SH.NOTE.opens;
  if (o === 'reveal') opens = new Date(g.reveal_at);
  else if (o === 'date') {
    const v = ($('#note-date') || {}).value;
    if (!v) { toast('Pick the day it should open.', 'err'); return; }
    const [y, m, d] = v.split('-').map(Number);
    opens = new Date(y, m - 1, d, 9, 0, 0);
  } else {
    opens = L.parseDay(L.monthsAgo(today(), -Number(o)));
    opens.setHours(9, 0, 0, 0);
  }
  if (opens.getTime() <= nowMs()) { toast('Pick a time that hasn\'t happened yet.', 'err'); return; }
  const btn = sheetEl('note').querySelector('[data-a="note-seal"]');
  btn.disabled = true;
  try {
    const rows = await S.api.addCapsules(S.gid, [{ kind: 'note', to_self: SH.NOTE.toSelf, body, opens_at: opens.toISOString() }]);
    S.g.capsules.push(...rows);
    touch();
    saveSnapshot();
    closeSheet('note');
    render();
    toast(`Sealed. It opens ${fmtDateOnly(opens.toISOString())}.`);
  } finally {
    btn.disabled = false;
  }
}

async function sealPredictions() {
  const g = group();
  const wrap = sheetEl('predictions');
  const list = $$('textarea[data-q]', wrap).map(t => ({ question: t.dataset.q, body: t.value.trim() })).filter(x => x.body);
  if (!list.length) { toast('Answer at least one first.', 'err'); return; }
  const btn = wrap.querySelector('[data-a="pred-seal"]');
  btn.disabled = true;
  try {
    const rows = await S.api.addCapsules(S.gid, list.map(x => ({ kind: 'prediction', question: x.question, body: x.body, opens_at: g.reveal_at })));
    S.g.capsules.push(...rows);
    touch();
    saveSnapshot();
    closeSheet('predictions');
    render();
    toast(`${L.plural(rows.length, 'prediction')} sealed until the jar opens.`);
  } finally {
    btn.disabled = false;
  }
}

async function toggleBucket(el) {
  const b = S.g.bucket.find(x => x.id === el.dataset.id);
  if (!b) return;
  const before = { ...b };
  const done = !b.done_at;
  b.done_at = done ? new Date(nowMs()).toISOString() : null;
  b.done_by = done ? S.me.id : null;
  render();
  try {
    const r = await S.api.setBucket(b.id, { done_at: b.done_at });
    if (r) Object.assign(b, r);
    saveSnapshot();
    render();
    if (done) toast('Checked off!');
  } catch (e) {
    Object.assign(b, before);
    render();
    throw e;
  }
}

async function invite(gid) {
  const g = (gid && S.groups.find(x => x.id === gid)) || group();
  if (!g) return;
  const url = `${appUrl()}#join=${L.normCode(g.invite_code)}`;
  await shareText({
    title: `Join ${g.name} on Year Jar`,
    text: `Join our Year Jar "${g.name}": one moment a day in ${g.year}, and we open the jar together on New Year's Eve. Invite code ${L.fmtCode(g.invite_code)}`,
    url,
  });
}

async function leaveJar() {
  const g = group();
  const ok = await confirmSheet({
    title: `Leave ${g.name}?`,
    body: 'Everything you added to this jar (moments, photos, comments, notes and votes) gets deleted. This can\'t be undone.',
    ok: 'Leave and delete my things', danger: true,
  });
  if (!ok) return;
  await S.api.leave(g.id);
  forgetJar(g.id);
  S.groups = S.groups.filter(x => x.id !== g.id);
  S.g = null;
  S.gid = null;
  closeAllSheets();
  S.tab = 'today';
  await loadGroups();
  render();
  toast(`You left ${g.name}.`);
}

function reopenJarSettings() {
  const w = sheetEl('jar-settings');
  if (w) w.querySelector('.sheet').innerHTML = SH.jarSettingsHTML();
}

// ---------------------------------------------------------------- demo
async function startDemo(on) {
  S.prev = { api: S.api, me: S.me, groups: S.groups, gid: S.gid, g: S.g, ob: S.ob, tab: S.tab, yearWho: S.yearWho };
  closeAllSheets();
  S.mode = 'demo';
  S.api = demoApi(typeof on === 'string' ? on : undefined);
  setPhotoFetcher(p => S.api.photo(p));
  S.me = await S.api.me();
  S.groups = await S.api.groups();
  S.ob = null;
  S.tab = 'today';
  S.yearWho = 'all';
  S.gid = 'demo';
  setJar(await S.api.load('demo'));
  render();
  window.scrollTo(0, 0);
}

function exitDemo() {
  closeAllSheets();
  closeRecap();
  const p = S.prev || {};
  S.mode = 'live';
  S.api = p.api || null;
  setPhotoFetcher(path => S.api.photo(path));
  S.me = p.me || null;
  S.groups = p.groups || [];
  S.gid = p.gid || null;
  S.g = p.g || null;
  S.ob = S.me ? p.ob || null : p.ob || freshOb();
  S.tab = p.tab || 'today';
  S.yearWho = p.yearWho || 'all';
  S.prev = null;
  render();
  window.scrollTo(0, 0);
}

// ---------------------------------------------------------------- actions
const ACTIONS = {
  // onboarding
  'ob-start': () => { if (!needLive()) return; S.ob = { ...S.ob, step: 'profile', intent: 'create', peek: null }; render(); focusSoon('ob-name'); },
  'ob-join': () => { if (!needLive()) return; S.ob = { ...S.ob, step: 'join', intent: 'join' }; render(); focusSoon('ob-code'); },
  'ob-restore': () => { if (!needLive()) return; S.ob = { ...S.ob, step: 'restore' }; render(); focusSoon('ob-key'); },
  'ob-back': () => {
    if (S.ob.step === 'profile' && S.ob.intent === 'join' && !S.ob.fromLink) S.ob.step = 'join';
    else S.ob.step = 'welcome';
    render();
  },
  'ob-cancel': () => { S.ob = null; render(); },
  'ob-color': el => { S.ob.color = el.dataset.v; render(); },
  'ob-emoji': el => { S.ob.emoji = el.dataset.v; render(); },
  'ob-profile-done': async () => {
    const name = (S.inputs['ob-name'] || '').trim();
    if (!name) { toast('Add your name first.', 'err'); focusSoon('ob-name'); return; }
    if (S.ob.busy) return;
    S.ob.busy = true;
    render();
    try {
      const key = L.newKey();
      S.me = await S.api.createMe({ name, color: S.ob.color, emoji: S.ob.emoji }, key);
      store.set('key', key);
      store.set('me', S.me);
      delete S.inputs['ob-name'];
      if (S.ob.intent === 'join' && S.ob.peek) {
        const g = await S.api.join(S.ob.code);
        S.ob = { step: 'key', next: 'main', gid: g.id };
        await loadGroups(g.id);
      } else {
        S.ob = { step: 'create' };
      }
    } catch (e) {
      toast(e.message, 'err');
      if (S.ob) S.ob.busy = false;
    }
    render();
  },
  'ob-year': el => { S.ob.year = +el.dataset.v; render(); },
  'ob-create': async () => {
    if (S.ob.busy) return;
    const name = (S.inputs['ob-jar'] || '').trim() || 'Our jar';
    const years = yearChoices();
    const y = S.ob.year || years[years.length - 1];
    S.ob.busy = true;
    render();
    try {
      const g = await S.api.createGroup(name, y, L.defaultReveal(y));
      delete S.inputs['ob-jar'];
      S.groups = [...S.groups.filter(x => x.id !== g.id), g];
      S.ob = store.get('keySeen') ? { step: 'invite', gid: g.id } : { step: 'key', next: 'invite', gid: g.id };
      S.tab = 'today';
      await openJar(g.id);
    } catch (e) {
      toast(e.message, 'err');
      if (S.ob) S.ob.busy = false;
    }
    render();
  },
  'ob-find': async () => {
    const code = L.normCode(S.inputs['ob-code']);
    if (code.length < 6) { toast('That code looks too short.', 'err'); focusSoon('ob-code'); return; }
    await peekCode(code);
  },
  'ob-join-peek': async () => {
    if (!S.me) { S.ob = { ...S.ob, step: 'profile', intent: 'join' }; render(); focusSoon('ob-name'); return; }
    if (S.ob.busy) return;
    S.ob.busy = true;
    render();
    try {
      const g = await S.api.join(S.ob.code);
      S.ob = null;
      S.tab = 'today';
      await loadGroups(g.id);
      toast(`You're in ${g.name}!`);
    } catch (e) {
      toast(e.message, 'err');
      if (S.ob) S.ob.busy = false;
    }
    render();
  },
  'ob-restore-go': async () => {
    const key = S.inputs['ob-key'] || '';
    if (L.normCode(key).length < 16) { toast('Your key has 16 letters and numbers.', 'err'); focusSoon('ob-key'); return; }
    if (S.ob.busy) return;
    S.ob.busy = true;
    render();
    try {
      S.me = await S.api.restore(key);
      store.set('key', L.fmtCode(key));
      store.set('keySeen', true);
      store.set('me', S.me);
      S.ob = null;
      delete S.inputs['ob-key'];
      await loadGroups();
      toast(`Welcome back, ${S.me.name}!`);
    } catch (e) {
      toast(e.message, 'err');
      if (S.ob) S.ob.busy = false;
    }
    render();
  },
  'ob-key-done': () => {
    const { next, gid } = S.ob;
    store.set('keySeen', true);
    S.ob = next === 'invite' ? { step: 'invite', gid } : null;
    render();
    window.scrollTo(0, 0);
  },
  'ob-invite-done': () => { S.ob = null; S.tab = 'today'; render(); window.scrollTo(0, 0); },
  'lobby-start': () => { S.ob = { step: 'create' }; render(); focusSoon('ob-jar'); },
  'lobby-join': () => { S.ob = { step: 'join' }; render(); focusSoon('ob-code'); },
  'new-jar': () => { closeAllSheets(); S.ob = { step: 'create' }; render(); focusSoon('ob-jar'); },
  'join-jar': () => { closeAllSheets(); S.ob = { step: 'join' }; render(); focusSoon('ob-code'); },
  'demo-start': startDemo,
  'demo-exit': exitDemo,

  // moving around
  tab: el => { S.tab = el.dataset.v; render(); window.scrollTo(0, 0); },
  'close-sheet': () => closeSheet(),
  refresh: () => refresh({ quiet: false }),
  'go-bucket': () => {
    S.tab = 'jar';
    render();
    requestAnimationFrame(() => {
      const b = document.getElementById('bucket');
      if (b) b.scrollIntoView({ block: 'start', behavior: 'smooth' });
      const i = $('#bk-new');
      if (i) i.focus({ preventScroll: true });
    });
  },
  'jump-month': el => {
    const sec = document.getElementById(`m-${el.dataset.v}`);
    if (sec) sec.scrollIntoView({ behavior: 'smooth', block: 'start' });
  },
  'year-who': el => { S.yearWho = el.dataset.v; render(); },
  'year-vibes': el => { S.yearVibes = el.dataset.v === '1'; render(); },
  'see-year': el => {
    closeAllSheets();
    S.yearWho = el.dataset.id === S.me.id ? 'me' : el.dataset.id;
    S.tab = 'year';
    render();
    window.scrollTo(0, 0);
  },

  // moments
  compose: el => {
    if (!S.g) return;
    const day = el.dataset.day || today();
    const g = group();
    if (!L.canPostOn(day, g.year, today())) { toast(`This jar is for ${g.year}, so there's nothing to add today.`, 'err'); return; }
    SH.openComposer({ day, withPrompt: el.dataset.prompt === '1' });
  },
  'c-pick': () => $('#filepick').click(),
  'c-remove': () => {
    const C = SH.C;
    if (C.preview) URL.revokeObjectURL(C.preview);
    C.preview = null;
    C.photo = C.old && C.old.photo_path ? null : undefined;
    SH.setPart('composer', 'photo', SH.photoPart());
    SH.setPart('composer', 'bgs', SH.bgsPart());
  },
  'c-prompt': () => { const C = SH.C; C.prompt = C.prompt ? null : promptFor(C.day); SH.setPart('composer', 'prompt', SH.promptPart()); },
  'c-vibe': el => { const C = SH.C; const v = +el.dataset.v; C.vibe = C.vibe === v ? null : v; SH.setPart('composer', 'vibes', SH.vibesPart()); },
  'c-bg': el => { SH.C.bg = +el.dataset.v; SH.setPart('composer', 'bgs', SH.bgsPart()); },
  'c-post': post,
  'c-delete': async () => {
    const C = SH.C;
    if (!C || !C.old) return;
    const ok = await confirmSheet({ title: 'Delete this moment?', body: 'It comes out of the jar for good, with its reactions and comments.', ok: 'Delete', danger: true });
    if (!ok) return;
    await S.api.deleteMoment(C.old);
    dropMoment(C.old.id);
    saveSnapshot();
    closeSheet('composer');
    closeSheet('moment');
    render();
    refreshSheets();
    toast('Deleted');
  },
  'open-moment': el => {
    // the comment button inside an open moment just jumps to the comment box
    if (SH.MD.id === el.dataset.id && sheetEl('moment')) { focusSoon('cm-in'); return; }
    SH.openMoment(el.dataset.id, { ctx: el.dataset.ctx || '', focus: el.dataset.focus === '1' });
  },
  'open-day': el => SH.openDay(el.dataset.day),
  'm-nav': el => { if (el.dataset.id) SH.showMoment(el.dataset.id); },
  'm-edit': el => {
    const m = D().byId.get(el.dataset.id);
    if (!m) return;
    closeSheet('moment');
    SH.openComposer({ day: m.day });
  },
  react: el => react(el.dataset.id, el.dataset.e),
  'react-pick': el => {
    const foot = el.closest('.m-foot');
    const m = D().byId.get(el.dataset.id);
    if (foot && m) foot.innerHTML = reactPicker(m);
  },
  'react-cancel': el => {
    const foot = el.closest('.m-foot');
    const m = D().byId.get(el.dataset.id);
    if (foot && m) foot.innerHTML = reactBar(m);
  },
  'comment-del': async el => {
    const id = el.dataset.id;
    await S.api.deleteComment(id);
    SH.MD.comments = SH.MD.comments.filter(c => c.id !== id);
    SH.renderComments();
    const m = D().byId.get(SH.MD.id);
    if (m) { m.ncomments = Math.max(0, (m.ncomments || 1) - 1); updateMomentViews(m); }
  },

  // recaps and votes
  recap: el => openRecap(el.dataset.v, { preview: el.dataset.preview === '1' }),
  'recap-close': () => closeRecap(),
  'recap-vote': el => { closeRecap(); SH.openVote(el.dataset.v); },
  vote: el => SH.openVote(el.dataset.v),
  'vote-pick': async el => {
    const period = el.dataset.v;
    const id = el.dataset.id;
    const before = S.g.votes;
    S.g.votes = S.g.votes.filter(v => !(v.period === period && v.voter === S.me.id)).concat([{ period, voter: S.me.id, moment_id: id }]);
    touch();
    SH.setPart('vote', 'grid', SH.voteGrid(period));
    try {
      await S.api.vote(S.gid, period, id);
      saveSnapshot();
      render();
    } catch (e) {
      S.g.votes = before;
      touch();
      SH.setPart('vote', 'grid', SH.voteGrid(period));
      throw e;
    }
  },
  'vote-clear': async el => {
    const period = el.dataset.v;
    await S.api.unvote(S.gid, period);
    S.g.votes = S.g.votes.filter(v => !(v.period === period && v.voter === S.me.id));
    touch();
    saveSnapshot();
    closeSheet('vote');
    render();
  },

  // sealed notes and predictions
  'write-note': () => SH.openNote(),
  'note-to': el => { SH.NOTE.toSelf = el.dataset.v === 'me'; SH.setPart('note', 'to', SH.notePartTo()); },
  'note-opens': el => {
    SH.NOTE.opens = el.dataset.v;
    SH.setPart('note', 'opens', SH.notePartOpens());
    const d = $('#note-date');
    if (d) { d.classList.toggle('hide', SH.NOTE.opens !== 'date'); if (SH.NOTE.opens === 'date') d.focus(); }
  },
  'note-starter': el => {
    const ta = $('#note-body');
    if (!ta) return;
    ta.value = ta.value ? `${ta.value}\n\n${el.dataset.v} ` : `${el.dataset.v} `;
    ta.focus();
    ta.setSelectionRange(ta.value.length, ta.value.length);
  },
  'note-seal': sealNote,
  predictions: () => SH.openPredictions(),
  'pred-seal': sealPredictions,
  'my-predictions': () => SH.openMyPredictions(),
  'open-capsule': el => SH.openCapsule(el.dataset.id),
  'capsule-del': async el => {
    const ok = await confirmSheet({ title: 'Take it out of the jar?', body: 'It gets deleted and nobody will ever read it.', ok: 'Take it out', danger: true });
    if (!ok) return;
    const id = el.dataset.id;
    await S.api.deleteCapsule(id);
    S.g.capsules = S.g.capsules.filter(c => c.id !== id);
    S.g.sealed = S.g.sealed.filter(c => c.id !== id);
    touch();
    saveSnapshot();
    closeSheet('capsule');
    closeSheet('mypred');
    render();
    toast('Taken out of the jar');
  },

  // bucket list
  'bucket-toggle': toggleBucket,
  'bucket-del': async el => {
    const b = S.g.bucket.find(x => x.id === el.dataset.id);
    if (!b) return;
    const ok = await confirmSheet({ title: 'Remove it from the list?', body: esc(b.title), ok: 'Remove', danger: true });
    if (!ok) return;
    await S.api.deleteBucket(b.id);
    S.g.bucket = S.g.bucket.filter(x => x.id !== b.id);
    saveSnapshot();
    render();
  },

  // crew and settings
  switcher: () => SH.openSwitcher(),
  'switch-jar': async el => {
    closeAllSheets();
    if (el.dataset.id === S.gid) return;
    S.tab = 'today';
    S.yearWho = 'all';
    await openJar(el.dataset.id);
    window.scrollTo(0, 0);
  },
  me: () => SH.openMe(),
  'me-color': el => { SH.ME.color = el.dataset.v; SH.setPart('me', 'colors', SH.colorsPart()); SH.setPart('me', 'preview', SH.mePreview()); },
  'me-emoji': el => { SH.ME.emoji = el.dataset.v; SH.setPart('me', 'emojis', SH.emojisPart()); SH.setPart('me', 'preview', SH.mePreview()); },
  'me-save': async () => {
    const name = (($('#me-name') || {}).value || '').trim();
    if (!name) { toast("Your name can't be empty.", 'err'); return; }
    const patch = { name, color: SH.ME.color, emoji: SH.ME.emoji };
    await S.api.updateMe(patch);
    Object.assign(S.me, patch);
    store.set('me', S.me);
    if (S.g) {
      S.g.people.set(S.me.id, { ...(S.g.people.get(S.me.id) || {}), ...patch, id: S.me.id });
      const mb = S.g.members.find(m => m.person_id === S.me.id);
      if (mb && mb.person) Object.assign(mb.person, patch);
      touch();
      saveSnapshot();
    }
    closeSheet('me');
    render();
    toast('Saved');
  },
  invite: el => invite(el.dataset.id),
  'copy-page': () => copyText(S.ob && S.ob.code ? `${appUrl()}#join=${S.ob.code}` : appUrl(), 'Link copied'),
  'copy-code': () => copyText(L.fmtCode(group().invite_code), 'Invite code copied'),
  'show-key': () => SH.openKey(),
  'copy-key': () => copyText(store.get('key') || '', 'Key copied. Paste it somewhere safe.'),
  'share-key': () => shareText({ title: 'My Year Jar key', text: `My Year Jar secret key (keep it private): ${store.get('key') || ''}` }),
  'rotate-key': async () => {
    const ok = await confirmSheet({ title: 'Make a new key?', body: 'Your old key stops working, and any other phone signed in as you gets signed out.', ok: 'Make a new key' });
    if (!ok) return;
    const key = L.newKey();
    await S.api.rotateKey(key);
    store.set('key', key);
    closeSheet('key');
    SH.openKey();
    toast('New key made. Save it somewhere safe!');
  },
  reminders: () => SH.openReminders(),
  'reminder-set': el => { store.set('reminder', el.dataset.v); setTimeout(() => { closeSheet('reminders'); render(); }, 600); },
  install: () => {
    SH.openInstall({ onClose: cleanUrl });
    readyPass(true).then(token => {
      if (token && sheetEl('install')) history.replaceState(null, '', `${location.pathname}${location.search}#pass=${token}`);
    }).catch(() => { /* offline: the secret key still works */ });
  },
  'install-go': async () => {
    const ev = S.installEvent;
    if (!ev) return;
    ev.prompt();
    try { await ev.userChoice; } catch { /* dismissed */ }
    S.installEvent = null;
    closeSheet('install');
    render();
  },
  dismiss: el => { store.set(el.dataset.v, true); render(); },
  person: el => SH.openPerson(el.dataset.id),
  about: () => SH.openAbout(),
  leave: leaveJar,
  'jar-settings': () => SH.openJarSettings(),
  'js-save-name': async () => {
    const name = (($('#js-name') || {}).value || '').trim();
    if (!name) { toast("The jar needs a name.", 'err'); return; }
    await S.api.updateGroup(S.gid, { name });
    group().name = name;
    syncGroupList();
    saveSnapshot();
    render();
    toast('Renamed');
  },
  'js-hide': async () => {
    const g = group();
    const v = !g.hide_until_posted;
    await S.api.updateGroup(S.gid, { hide_until_posted: v });
    g.hide_until_posted = v;
    syncGroupList();
    touch();
    saveSnapshot();
    reopenJarSettings();
    render();
  },
  'js-save-reveal': async () => {
    const v = ($('#js-reveal') || {}).value;
    const d = v ? new Date(v) : null;
    const g = group();
    if (!d || Number.isNaN(d.getTime())) { toast('Pick a date and time.', 'err'); return; }
    if (d < new Date(g.year, 0, 1) || d > new Date(g.year + 1, 1, 1)) { toast(`Pick a time near the end of ${g.year}.`, 'err'); return; }
    if (d.getTime() <= nowMs()) { toast("Pick a time that hasn't happened yet.", 'err'); return; }
    await S.api.updateGroup(S.gid, { reveal_at: d.toISOString() });
    g.reveal_at = d.toISOString();
    syncGroupList();
    await refresh();
    reopenJarSettings();
    toast('Saved');
  },
  'js-new-code': async () => {
    const ok = await confirmSheet({ title: 'Make a new invite code?', body: 'The old code and links stop working. Everyone already in stays in.', ok: 'New code' });
    if (!ok) return;
    const code = await S.api.newCode(S.gid);
    group().invite_code = code;
    syncGroupList();
    saveSnapshot();
    reopenJarSettings();
    render();
    toast(`New code: ${L.fmtCode(code)}`);
  },
  'js-remove': async el => {
    const p = person(el.dataset.id);
    const ok = await confirmSheet({ title: `Remove ${p.name}?`, body: `Everything ${esc(p.name)} added to this jar gets deleted, and the jar gets a new invite code.`, ok: 'Remove', danger: true });
    if (!ok) return;
    await S.api.removeMember(S.gid, el.dataset.id);
    await refresh();
    reopenJarSettings();
    toast(`${p.name} was removed.`);
  },
  'next-year': async () => {
    if (!isOwner()) return;
    const g = group();
    const y = g.year + 1;
    const ng = await S.api.createGroup(g.name, y, L.defaultReveal(y));
    S.groups.push(ng);
    S.ob = { step: 'invite', gid: ng.id };
    await openJar(ng.id);
    render();
  },
};

const FORMS = {
  comment: async f => {
    const input = f.querySelector('#cm-in');
    const body = input.value.trim();
    const mid = SH.MD.id;
    if (!body || !mid) return;
    input.disabled = true;
    try {
      const c = await S.api.addComment(mid, body);
      input.value = '';
      if (SH.MD.id === mid) { SH.MD.comments.push(c); SH.renderComments(); }
      const m = D().byId.get(mid);
      if (m) { m.ncomments = (m.ncomments || 0) + 1; updateMomentViews(m); saveSnapshot(); }
    } finally {
      input.disabled = false;
      input.focus();
    }
  },
  'bucket-add': async f => {
    const input = f.querySelector('#bk-new');
    const title = input.value.trim();
    if (!title) return;
    input.disabled = true;
    try {
      const b = await S.api.addBucket(S.gid, title);
      S.g.bucket.push(b);
      delete S.inputs['bk-new'];
      saveSnapshot();
      render();
      focusSoon('bk-new');
    } finally {
      input.disabled = false;
    }
  },
};

// ---------------------------------------------------------------- wiring
const fail = err => { console.error(err); toast((err && err.message) || 'Something went wrong. Try again.', 'err'); };

document.addEventListener('click', e => {
  const el = e.target.closest('[data-a]');
  if (!el || el.disabled) return;
  const fn = ACTIONS[el.dataset.a];
  if (!fn) return;
  if (el.tagName === 'A' && el.dataset.a !== 'reminder-set') e.preventDefault();
  try { Promise.resolve(fn(el, e)).catch(fail); } catch (err) { fail(err); }
});

document.addEventListener('submit', e => {
  const f = e.target.closest('form[data-form]');
  if (!f) return;
  e.preventDefault();
  const fn = FORMS[f.dataset.form];
  if (fn) Promise.resolve(fn(f)).catch(fail);
});

document.addEventListener('input', e => {
  const t = e.target;
  if (t.id && t.dataset && 'keep' in t.dataset) S.inputs[t.id] = t.value;
  if (t.id === 'ob-code' && S.ob && S.ob.peek && L.normCode(t.value) !== S.ob.code) { S.ob.peek = null; render(); }
});

document.addEventListener('change', e => {
  if (e.target.id === 'filepick') onFilePicked(e.target);
});

document.addEventListener('keydown', e => {
  if (e.key === 'Escape') {
    if (recapOpen()) return;
    if (topSheet()) { e.preventDefault(); closeSheet(); }
    return;
  }
  if (e.key !== 'Enter' || e.isComposing) return;
  const map = { 'ob-name': 'ob-profile-done', 'ob-jar': 'ob-create', 'ob-code': S.ob && S.ob.peek ? 'ob-join-peek' : 'ob-find', 'ob-key': 'ob-restore-go' };
  const a = map[e.target.id];
  if (a) { e.preventDefault(); Promise.resolve(ACTIONS[a]()).catch(fail); }
});

document.addEventListener('visibilitychange', () => {
  if (!document.hidden && S.g && S.mode === 'live' && Date.now() - lastLoad > 15000) refresh();
});
setInterval(() => { if (!document.hidden && S.g && S.mode === 'live') refresh(); }, 120000);
window.addEventListener('online', () => { if (S.g && S.mode === 'live') refresh(); });
window.addEventListener('beforeinstallprompt', e => { e.preventDefault(); S.installEvent = e; });

async function boot() {
  const params = new URLSearchParams(location.search);
  S.profile = (params.get('as') || '').replace(/[^a-z0-9]/gi, '').slice(0, 12);
  const hash = new URLSearchParams(location.hash.slice(1));
  const join = hash.get('join');
  const pass = isStandalone() ? hash.get('pass') || passCookie() : null;
  if (location.hash) cleanUrl();

  S.api = liveReady() ? liveApi(S.profile) : null;
  setPhotoFetcher(path => S.api.photo(path));
  if (S.api) {
    // open at once with what this phone saved last time, then catch up
    const savedMe = store.get('me');
    const gid = store.get('gid');
    const snap = savedMe && gid ? store.get(`snap.${gid}`) : null;
    if (snap && snap.group) {
      S.me = savedMe;
      S.api.assume(savedMe.id);
      S.groups = store.get('groups') || [];
      S.gid = gid;
      setJar(snap);
      render();
      document.body.classList.add('ready');
    }
    try {
      S.me = await S.api.me();
      if (S.me) store.set('me', S.me);
      else if (store.get('me')) {
        // signed out from another phone: leave nothing behind
        store.wipe();
        forgetPhotos();
        S.g = null;
        S.gid = null;
        S.groups = [];
        closeAllSheets();
        toast('This phone was signed out. Your secret key gets you back in.', 'err');
      }
    } catch {
      S.offline = true;
      S.me = store.get('me');
      if (S.me) S.api.assume(S.me.id);
    }
  }
  if (S.api && !S.me && !S.offline && pass) {
    try {
      S.me = await S.api.useLink(pass);
      store.set('me', S.me);
      store.set('keySeen', true);
      setPassCookie('', 0);
      toast(`You're all set, ${S.me.name}!`);
    } catch { /* used or expired: the welcome screen offers the secret key */ }
  }
  if (S.me) {
    await loadGroups();
    if (join) joinFromLink(join);
    readyPass().catch(() => { /* try again next time */ });
  } else {
    S.ob = freshOb();
    if (join) { S.inputs['ob-code'] = L.fmtCode(join); S.ob.fromLink = true; S.ob.intent = 'join'; peekCode(join); }
    render();
  }
  if (params.get('demo') === '1') await startDemo(/^\d{4}-\d\d-\d\d$/.test(params.get('on') || '') ? params.get('on') : undefined);
  document.body.classList.add('ready');
}

if ('serviceWorker' in navigator && location.protocol === 'https:') {
  navigator.serviceWorker.register('sw.js').catch(() => {});
}

boot().catch(err => {
  console.error(err);
  document.getElementById('app').innerHTML = `<main class="ob"><h1 class="ob-title">Year Jar couldn't start</h1><p class="muted">${esc(err.message || err)}</p><button class="btn sun" onclick="location.reload()">Try again</button></main>`;
});
