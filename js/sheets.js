// Year Jar: everything that slides up over the tabs.
import * as L from './logic.js';
import { NOTE_STARTERS, PREDICTIONS, promptFor } from './prompts.js';
import { D, S, group, isOwner, locked, nowMs, person, store, today } from './state.js';
import { $, avatar, closeSheet, esc, face, icon, isIOS, openSheet, sheetEl, sheetHead } from './ui.js';
import { bgStyle, fmtDateOnly, fmtWhen, momentCard, reactBar, thumb } from './views.js';
import { hydrate } from './photos.js';

export const part = (sheet, name) => { const w = sheetEl(sheet); return w ? w.querySelector(`[data-part="${name}"]`) : null; };
export function setPart(sheet, name, html) {
  const el = part(sheet, name);
  if (el) { el.innerHTML = html; hydrate(el); }
}

// ---------------------------------------------------------------- composer
export let C = null;

export function openComposer({ day = today(), withPrompt = false } = {}) {
  const old = (D().byDay.get(day) || []).find(m => m.person_id === S.me.id) || null;
  C = {
    day, old, photo: undefined, preview: null, processing: false, busy: false,
    caption: old ? old.caption : '',
    prompt: old ? old.prompt : withPrompt ? promptFor(day) : null,
    vibe: old ? old.vibe : null,
    bg: old && old.bg != null ? old.bg : Math.floor(Math.random() * L.CARD_BGS.length),
  };
  const t = today();
  const title = day === t ? 'Today' : L.relDay(day, t);
  const wrap = openSheet('composer', `
    ${sheetHead(`${esc(title)} <span class="sub">${esc(L.fmtDay(day, { weekday: day !== t, year: day.slice(0, 4) !== t.slice(0, 4) }))}</span>`)}
    <div class="sheet-body composer">
      <div data-part="photo">${photoPart()}</div>
      <div data-part="prompt">${promptPart()}</div>
      <label class="field"><span>What happened?</span><textarea id="c-cap" rows="3" maxlength="500" placeholder="A caption, a story, or just a few words">${esc(C.caption)}</textarea></label>
      <div class="field"><span>How was the day?</span><div class="vibes" data-part="vibes">${vibesPart()}</div></div>
      <div data-part="bgs">${bgsPart()}</div>
    </div>
    <div class="sheet-foot row-foot">${old ? `<button class="btn ghost" data-a="c-delete" aria-label="Delete this moment">${icon('trash')}</button>` : ''}
      <button class="btn sun grow" data-a="c-post">${old ? 'Save changes' : 'Drop it in the jar'}</button></div>`,
  { full: true, onClose: () => { if (C && C.preview) URL.revokeObjectURL(C.preview); C = null; } });
  hydrate(wrap);
}

export const hasPhoto = () => !!(C && (C.preview || (C.photo === undefined && C.old && C.old.photo_path)));

export function photoPart() {
  if (C.processing) return '<div class="c-drop busy"><span class="spinner" aria-hidden="true"></span><b>Getting your photo ready...</b></div>';
  if (hasPhoto()) {
    const img = C.preview ? `<img src="${C.preview}" alt="Your photo">` : `<img data-photo="${esc(C.old.photo_path)}" alt="Your photo">`;
    return `<div class="c-ph">${img}<div class="c-ph-tools"><button class="btn small glass" data-a="c-pick">${icon('image')} Change</button><button class="btn small glass" data-a="c-remove">${icon('trash')} Remove</button></div></div>`;
  }
  return `<button class="c-drop" data-a="c-pick">${icon('camera')}<b>Add a photo</b><span>Take one now or pick one from your camera roll</span></button>`;
}

export function promptPart() {
  if (C.prompt) return `<div class="c-prompt on">${icon('spark')}<span>${esc(C.prompt)}</span><button class="iconbtn sm" data-a="c-prompt" aria-label="Don't answer the spark">${icon('x')}</button></div>`;
  return `<button class="c-prompt" data-a="c-prompt">${icon('spark')}<span>Answer the spark: <b>${esc(promptFor(C.day))}</b></span></button>`;
}

export function vibesPart() {
  return L.VIBES.map(v => `<button class="vibe${C.vibe === v.v ? ' on' : ''}" data-a="c-vibe" data-v="${v.v}" aria-pressed="${C.vibe === v.v}">${face(v.v, 38)}<span>${v.label}</span></button>`).join('');
}

export function bgsPart() {
  if (hasPhoto()) return '';
  return `<div class="field"><span>Card color (for words without a photo)</span><div class="swatches">${L.CARD_BGS.map((_, i) => `<button class="sw bgsw${C.bg === i ? ' on' : ''}" style="${bgStyle(i)}" data-a="c-bg" data-v="${i}" aria-label="Card color ${i + 1}" aria-pressed="${C.bg === i}"></button>`).join('')}</div></div>`;
}

// ---------------------------------------------------------------- one moment
export const MD = { id: null, list: [], comments: [] };

function contextList(ctx, m) {
  let list;
  if (ctx === 'today') list = D().byDay.get(today()) || [];
  else if (ctx && ctx.startsWith('day:')) list = D().byDay.get(ctx.slice(4)) || [];
  else list = D().byDay.get(m.day) || [];
  const ids = list.filter(x => !locked(x)).map(x => x.id);
  return ids.includes(m.id) ? ids : [m.id];
}

export function momentHTML(m) {
  const p = person(m.person_id);
  const mine = m.person_id === S.me.id;
  const i = MD.list.indexOf(m.id);
  const prev = MD.list[i - 1], next = MD.list[i + 1];
  const nav = MD.list.length > 1 ? `<button class="navbtn prev" data-a="m-nav" data-id="${esc(prev || '')}"${prev ? '' : ' disabled'} aria-label="Previous moment">${icon('left')}</button><button class="navbtn next" data-a="m-nav" data-id="${esc(next || '')}"${next ? '' : ' disabled'} aria-label="Next moment">${icon('right')}</button>` : '';
  const sameDay = L.dayStr(new Date(m.created_at)) === m.day;
  return `<header class="sheet-head"><div class="md-who">${avatar(p, 38)}<span><b>${esc(p.name)}</b><span class="muted small">${esc(L.fmtDay(m.day))}${sameDay ? ` · ${L.fmtTime(m.created_at)}` : ''}</span></span></div>
    <div class="sheet-tools">${mine ? `<button class="iconbtn" data-a="m-edit" data-id="${esc(m.id)}" aria-label="Edit your moment">${icon('edit')}</button>` : ''}<button class="iconbtn" data-a="close-sheet" aria-label="Close">${icon('x')}</button></div></header>
    <div class="sheet-body md">
      <div class="md-media">${m.photo_path ? `<img data-photo="${esc(m.photo_path)}" alt="${esc(m.caption || `${p.name}'s photo`)}">` : `<div class="textcard big" style="${bgStyle(m.bg)}"><span>${m.prompt ? `<small>${esc(m.prompt)}</small>` : ''}${esc(m.caption)}</span></div>`}${nav}</div>
      ${m.prompt && m.photo_path ? `<p class="m-prompt">${icon('spark')}<span>${esc(m.prompt)}</span></p>` : ''}
      ${m.photo_path && m.caption ? `<p class="md-cap">${esc(m.caption)}</p>` : ''}
      ${m.vibe ? `<p class="md-vibe">${face(m.vibe, 22)}<span>${L.VIBES[m.vibe - 1].label} day</span></p>` : ''}
      <footer class="m-foot" data-part="react">${reactBar(m)}</footer>
      <section class="comments" data-part="comments"><p class="muted small">Loading comments...</p></section>
    </div>
    <form class="sheet-foot cm-form" data-form="comment"><label class="sr" for="cm-in">Write a comment</label><input id="cm-in" maxlength="500" placeholder="Say something nice" autocomplete="off" enterkeyhint="send"><button class="btn small" type="submit" aria-label="Send comment">${icon('send')}</button></form>`;
}

export function openMoment(id, { ctx = '', focus = false } = {}) {
  const m = D().byId.get(id);
  if (!m) return;
  if (locked(m)) return;
  MD.id = id;
  MD.list = contextList(ctx, m);
  MD.comments = [];
  const wrap = openSheet('moment', momentHTML(m), { full: true, onClose: () => { MD.id = null; } });
  hydrate(wrap);
  loadComments(m);
  if (focus) setTimeout(() => { const el = $('#cm-in', wrap); if (el) el.focus(); }, 300);
}

export function showMoment(id) {
  const m = D().byId.get(id);
  const wrap = sheetEl('moment');
  if (!m || !wrap) return;
  MD.id = id;
  MD.comments = [];
  wrap.querySelector('.sheet').innerHTML = momentHTML(m);
  hydrate(wrap);
  loadComments(m);
}

export async function loadComments(m) {
  try {
    const list = await S.api.comments(m.id);
    if (MD.id !== m.id) return;
    MD.comments = list;
    renderComments();
  } catch (e) {
    setPart('moment', 'comments', `<p class="muted small">${esc(e.message)}</p>`);
  }
}

export function renderComments() {
  const m = D().byId.get(MD.id);
  if (!m) return;
  const canDrop = c => c.person_id === S.me.id || m.person_id === S.me.id;
  setPart('moment', 'comments', MD.comments.length ? MD.comments.map(c => {
    const p = person(c.person_id);
    return `<div class="cmt">${avatar(p, 28)}<p class="cmt-b"><b>${esc(p.name)}</b> ${esc(c.body)} <span class="muted small">${shortAgo(c.created_at)}</span></p>
      ${canDrop(c) ? `<button class="iconbtn sm" data-a="comment-del" data-id="${esc(c.id)}" aria-label="Delete comment">${icon('x')}</button>` : ''}</div>`;
  }).join('') : '<p class="muted small">No comments yet. Be the first.</p>');
}

function shortAgo(iso) {
  const s = (nowMs() - new Date(iso).getTime()) / 1000;
  if (s < 60) return 'now';
  if (s < 3600) return `${Math.floor(s / 60)}m`;
  if (s < 86400) return `${Math.floor(s / 3600)}h`;
  if (s < 604800) return `${Math.floor(s / 86400)}d`;
  return fmtDateOnly(iso);
}

// ---------------------------------------------------------------- one day
export function dayHTML(day) {
  const t = today();
  const g = group();
  const list = D().byDay.get(day) || [];
  const mine = list.find(m => m.person_id === S.me.id);
  const can = L.canPostOn(day, g.year, t);
  const title = day === t ? 'Today' : L.fmtDay(day, { year: day.slice(0, 4) !== t.slice(0, 4) });
  return `${sheetHead(esc(title))}
    <div class="sheet-body">
      <p class="spark-mini">${icon('spark')}<span>${esc(promptFor(day))}</span></p>
      ${!mine && can ? `<button class="capture slim" data-a="compose" data-day="${day}"><span class="capture-ic">${icon('plus')}</span><span class="capture-t"><b>${day === t ? 'Add your moment' : `Add your moment for ${L.fmtShort(day)}`}</b><span>${day === t ? 'A photo, a few words, or both.' : "Missed it? It still counts."}</span></span></button>` : ''}
      ${list.length ? list.map(m => momentCard(m, { ctx: `day:${day}` })).join('') : '<p class="muted center empty-line">Nobody added a moment this day.</p>'}
    </div>`;
}

export function openDay(day) {
  const wrap = openSheet('day', dayHTML(day), { full: true });
  wrap.dataset.day = day;
  hydrate(wrap);
}

// ---------------------------------------------------------------- jars
export function openSwitcher() {
  const demo = S.mode === 'demo';
  openSheet('switcher', `${sheetHead('Your jars')}
    <div class="sheet-body">
      <ul class="menu">${S.groups.map(g => `<li><button data-a="switch-jar" data-id="${esc(g.id)}">${icon('jar')}<span><b>${esc(g.name)}</b><span class="muted small">${g.year}</span></span>${g.id === S.gid ? icon('check') : icon('right')}</button></li>`).join('')}</ul>
      <div class="stack">${demo ? '<button class="btn sun block" data-a="demo-exit">Leave the demo</button>'
        : '<button class="btn sun block" data-a="new-jar">Start another jar</button><button class="btn ghost block" data-a="join-jar">Join a jar with a code</button>'}</div>
    </div>`);
}

// ---------------------------------------------------------------- you
export const ME = { color: null, emoji: null };

export function mePreview() {
  return avatar({ name: '', color: ME.color, emoji: ME.emoji }, 84);
}

export function openMe() {
  ME.color = S.me.color;
  ME.emoji = S.me.emoji;
  openSheet('me', `${sheetHead('You')}
    <div class="sheet-body">
      <div class="ob-preview" data-part="preview">${mePreview()}</div>
      <label class="field"><span>Your name</span><input id="me-name" maxlength="30" value="${esc(S.me.name)}" autocomplete="nickname"></label>
      <div class="field"><span>Your color</span><div class="swatches" data-part="colors">${colorsPart()}</div></div>
      <div class="field"><span>Your face</span><div class="emojis" data-part="emojis">${emojisPart()}</div></div>
    </div>
    <div class="sheet-foot"><button class="btn sun block" data-a="me-save">Save</button></div>`, { full: true });
}

export const colorsPart = () => L.COLORS.map(c => `<button class="sw${c === ME.color ? ' on' : ''}" style="--c:${c}" data-a="me-color" data-v="${c}" aria-label="Color ${c}" aria-pressed="${c === ME.color}"></button>`).join('');
export const emojisPart = () => L.AVATARS.map(e => `<button class="em${e === ME.emoji ? ' on' : ''}" data-a="me-emoji" data-v="${e}" aria-pressed="${e === ME.emoji}">${e}</button>`).join('');

export function keyHTML() {
  const key = store.get('key');
  return `${sheetHead('Your secret key')}
    <div class="sheet-body">
      <p class="muted">Year Jar has no passwords. This key is your login: on a new phone, choose <b>I've used Year Jar before</b> and type it in to get your profile and jars back.</p>
      ${key ? `<div class="keybox">${esc(key)}</div><div class="row2"><button class="btn ghost" data-a="copy-key">${icon('copy')} Copy</button><button class="btn ghost" data-a="share-key">${icon('share')} Save it</button></div>`
        : '<p class="note">Your key isn\'t stored in this copy of the app. If you saved it when you joined, you\'re all set. If not, make a new one now.</p>'}
      <p class="muted small">Anyone with your key can post as you, so keep it to yourself.</p>
      ${S.mode === 'demo' ? '' : `<button class="btn ghost block" data-a="rotate-key">${icon('refresh')} Make a new key</button><p class="muted small">A new key signs out every other phone that's using your profile.</p>`}
    </div>`;
}

export function openKey() { openSheet('key', keyHTML()); }

export function openReminders() {
  const times = [['1900', '7 PM'], ['2000', '8 PM'], ['2100', '9 PM'], ['2200', '10 PM']];
  const chosen = store.get('reminder');
  openSheet('reminders', `${sheetHead('Daily reminder')}
    <div class="sheet-body">
      <p class="muted">Pick a time and add the event to your calendar. It repeats every day through December 31 with an alert, so you never miss a day.</p>
      <div class="times">${times.map(([v, label]) => `<a class="btn ${chosen === v ? 'sun' : 'ghost'}" href="reminders/year-jar-${v}.ics" target="_blank" rel="noopener" data-a="reminder-set" data-v="${v}">${icon('bell')} ${label}</a>`).join('')}</div>
      <p class="muted small">On iPhone, tap a time, then <b>Add All</b>. To stop the reminders, delete the event from your calendar.</p>
    </div>`);
}

// Safari keeps moving its Share button, so the steps follow the browser this phone is using.
function iphoneSteps() {
  const spot = L.shareSpot(navigator.userAgent, Math.min(screen.width, screen.height));
  const share = `<b>Share</b> ${icon('share')}`;
  const btn = (name, hit) => `<i${hit ? ' class="hit"' : ''}>${icon(name)}</i>`;
  const picture = `<span class="sbar" aria-hidden="true">${btn('left')}<span class="addr">${spot === 'lines' ? btn('lines', true) : ''}<b>${esc(location.hostname)}</b>${btn('refresh')}</span>${spot === 'dots' ? btn('more', true) : btn('copy')}</span>`;
  const start = {
    lines: [`Tap the <b>menu button</b> ${icon('lines')} at the left end of the address bar.${picture}`, `Tap ${share}.`],
    dots: [`Tap the <b>••• button</b> to the right of the address bar.${picture}`, `Tap ${share}.`],
    bar: [`Tap ${share} at the bottom of the screen.`],
    ipad: [`Tap ${share} at the top, by the address bar.`],
    other: [`Tap ${share} in your browser. In Chrome, it's at the right end of the address bar.`],
  }[spot];
  const webApp = { lines: 'Make sure <b>Open as Web App</b> is on, then tap', dots: 'Make sure <b>Open as Web App</b> is on, then tap', bar: 'Tap' }[spot] || 'If you see <b>Open as Web App</b>, turn it on. Then tap';
  const stuck = {
    bar: "Can't see it? Tap the web address to bring the buttons back.",
    ipad: `Can't see it? Tap ${icon('lines')} or ••• by the address bar first.`,
    other: "Can't find it? Open Year Jar in Safari and sign in there with your secret key.",
  }[spot] || `Can't see that button? Tap the web address to bring it back. If ${share} is already showing, start at step 2.`;
  const add = `<b>Add to Home Screen</b> ${icon('addhome')}`;
  const pick = spot === 'bar' ? `Scroll down and tap ${add}.` : `Tap ${add}. Don't see it? Scroll down or tap <b>View More</b>.`;
  const steps = [...start, pick, `${webApp} <b>Add</b>.`];
  return `<ol class="steps">${steps.map(s => `<li${s.includes('class="sbar"') ? ' class="pic"' : ''}><span>${s}</span></li>`).join('')}</ol>
    <p class="note"><span>${stuck}</span></p>
    <p class="muted small">From then on, open Year Jar from that icon. You'll already be signed in; if it ever asks who you are, use your secret key.</p>`;
}

export function openInstall({ onClose } = {}) {
  let body;
  if (isIOS()) {
    body = iphoneSteps();
  } else if (S.installEvent) {
    body = '<p class="muted">Your browser can install Year Jar like an app.</p><button class="btn sun block" data-a="install-go">Install Year Jar</button>';
  } else {
    body = "<ol class=\"steps\"><li><span>Open your browser's menu.</span></li><li><span>Tap <b>Install app</b> or <b>Add to Home screen</b>.</span></li></ol>";
  }
  openSheet('install', `${sheetHead('Add to Home Screen')}<div class="sheet-body">${body}</div>`, { onClose });
}

export function openAbout() {
  openSheet('about', `${sheetHead('Privacy and how it works')}
    <div class="sheet-body prose">
      <h3>Who sees what</h3>
      <p>Only people in a jar can see its moments, comments and opened notes. Nobody else can, even with the link. Sealed notes stay unreadable to everyone else until the day they open.</p>
      <h3>Your photos</h3>
      <p>Before a photo leaves your phone, Year Jar shrinks it and saves a fresh copy, which drops hidden details like location. Keep your originals in your camera roll; the jar holds smaller copies.</p>
      <h3>No passwords</h3>
      <p>Your phone signs in on its own. Your secret key brings your profile to a new phone, so keep it somewhere safe.</p>
      <h3>Leaving</h3>
      <p>Leaving a jar deletes everything you added to it: moments, photos, comments, notes and votes.</p>
      <h3>The small print</h3>
      <p>Jars are stored with Supabase. They aren't end-to-end encrypted, so don't put anything in the jar you'd hate to see leak.</p>
    </div>`);
}

export function openPerson(pid) {
  const p = person(pid);
  const g = group();
  const s = L.personStats(S.g.moments, pid, g.year, today());
  const you = pid === S.me.id;
  openSheet('person', `${sheetHead(esc(you ? 'You' : p.name))}
    <div class="sheet-body center-col">
      ${avatar(p, 92)}
      <div class="statgrid">
        <div><b>${s.count}</b><span>${s.count === 1 ? 'day' : 'days'} in the jar</span></div>
        <div><b>${s.current}</b><span>in a row now</span></div>
        <div><b>${s.longest}</b><span>longest streak</span></div>
        <div><b>${s.reactions}</b><span>reactions</span></div>
      </div>
      ${s.avgVibe ? `<p class="md-vibe">${face(Math.round(s.avgVibe), 22)}<span>Mostly ${L.vibeFor(s.avgVibe).label.toLowerCase()} days</span></p>` : ''}
      <button class="btn sun block" data-a="see-year" data-id="${esc(pid)}">${icon('year')} See ${you ? 'your' : `${esc(p.name)}'s`} year</button>
    </div>`);
}

// ---------------------------------------------------------------- notes and predictions
export const NOTE = { toSelf: false, opens: 'reveal' };

const OPENS = [['reveal', "New Year's Eve"], ['1', 'In a month'], ['3', 'In 3 months'], ['6', 'In 6 months'], ['date', 'Pick a date']];
export const notePartTo = () => `<button class="${NOTE.toSelf ? '' : 'on'}" data-a="note-to" data-v="crew" aria-pressed="${!NOTE.toSelf}">The crew</button><button class="${NOTE.toSelf ? 'on' : ''}" data-a="note-to" data-v="me" aria-pressed="${NOTE.toSelf}">Just me</button>`;
export const notePartOpens = () => OPENS.map(([v, label]) => `<button class="${NOTE.opens === v ? 'on' : ''}" data-a="note-opens" data-v="${v}" aria-pressed="${NOTE.opens === v}">${label}</button>`).join('');

export function openNote() {
  const g = group();
  NOTE.toSelf = false;
  NOTE.opens = nowMs() < new Date(g.reveal_at).getTime() ? 'reveal' : 'date';
  const t = today();
  openSheet('note', `${sheetHead('Write a sealed note')}
    <div class="sheet-body">
      <div class="starters">${NOTE_STARTERS.map(s => `<button class="chip" data-a="note-starter" data-v="${esc(s)}">${esc(s)}</button>`).join('')}</div>
      <label class="field"><span>Your note</span><textarea id="note-body" class="hand-in" rows="7" maxlength="2000" placeholder="Dear crew..."></textarea></label>
      <div class="field"><span>Who can read it</span><div class="seg" data-part="to">${notePartTo()}</div></div>
      <div class="field"><span>When it opens</span><div class="seg wrap" data-part="opens">${notePartOpens()}</div>
        <input type="date" id="note-date" class="date-in${NOTE.opens === 'date' ? '' : ' hide'}" min="${L.addDays(t, 1)}" max="${L.addDays(t, 1000)}" aria-label="Opening date"></div>
      <p class="note">${icon('lock')}<span>Nobody else can read it until it opens. It opens at 9 AM on the day you pick${NOTE.opens === 'reveal' ? `, or with the jar on ${esc(fmtWhen(g.reveal_at))}` : ''}.</span></p>
    </div>
    <div class="sheet-foot"><button class="btn sun block" data-a="note-seal">${icon('mail')} Seal it in the jar</button></div>`, { full: true });
}

export function openPredictions() {
  const g = group();
  const mine = S.g.capsules.filter(c => c.person_id === S.me.id && c.kind === 'prediction');
  const done = new Set(mine.map(c => c.question));
  const left = PREDICTIONS.filter(q => !done.has(q));
  const closed = nowMs() >= new Date(g.reveal_at).getTime();
  openSheet('predictions', `${sheetHead(`Predict ${g.year}`)}
    <div class="sheet-body">
      <p class="muted">${closed ? 'The jar is already open, so predictions are closed for this year.'
        : `Answer as many as you like. They stay sealed until the jar opens on ${esc(fmtWhen(g.reveal_at))}, then everyone finds out who called it.`}</p>
      ${mine.length ? `<p class="note">${icon('lock')}<span>You've sealed ${L.plural(mine.length, 'prediction')}. <button class="link" data-a="my-predictions">See yours</button></span></p>` : ''}
      ${closed ? '' : left.map((q, i) => `<label class="field pred"><span>${esc(q)}</span><textarea id="pred-${i}" data-q="${esc(q)}" rows="2" maxlength="300" placeholder="Your guess"></textarea></label>`).join('')}
      ${!closed && !left.length ? '<p class="muted">You answered every question. Nice.</p>' : ''}
    </div>
    ${closed || !left.length ? '' : `<div class="sheet-foot"><button class="btn sun block" data-a="pred-seal">${icon('lock')} Seal my predictions</button></div>`}`, { full: true });
}

export function openMyPredictions() {
  const mine = S.g.capsules.filter(c => c.person_id === S.me.id && c.kind === 'prediction');
  const sealed = c => new Date(c.opens_at).getTime() > nowMs();
  openSheet('mypred', `${sheetHead('Your predictions')}
    <div class="sheet-body">${mine.length ? mine.map(c => `<article class="letter"><p class="q">${esc(c.question || '')}</p><p class="hand">${esc(c.body)}</p>
      ${sealed(c) ? `<div class="row-btns"><span class="muted small">Opens ${fmtDateOnly(c.opens_at)}</span><button class="link danger" data-a="capsule-del" data-id="${esc(c.id)}">Take it back</button></div>` : ''}</article>`).join('')
      : '<p class="muted">None yet.</p>'}</div>`, { full: true });
}

export function openCapsule(id) {
  const c = S.g.capsules.find(x => x.id === id);
  if (!c) return;
  openSheet('capsule', `${sheetHead(c.to_self ? 'Your note to yourself' : 'Your note to the crew')}
    <div class="sheet-body">
      <article class="letter"><p class="hand">${esc(c.body)}</p></article>
      <p class="muted small">Sealed ${fmtDateOnly(c.created_at)}. Opens ${esc(fmtWhen(c.opens_at))}.</p>
      <button class="btn ghost block danger-text" data-a="capsule-del" data-id="${esc(c.id)}">${icon('trash')} Take this note back out</button>
    </div>`);
}

// ---------------------------------------------------------------- votes
// Month: everyone else's moments. Year: the twelve month picks, minus your own.
export function voteOptions(period) {
  if (period.length === 4) return L.monthPicks(+period, S.g.moments, S.g.votes).map(x => x.pick).filter(m => m && m.person_id !== S.me.id);
  return S.g.moments.filter(m => m.day.startsWith(period) && m.person_id !== S.me.id)
    .sort((a, b) => b.reactions.length - a.reactions.length || (a.day < b.day ? -1 : 1));
}

export function voteGrid(period) {
  const list = voteOptions(period);
  const t = L.tally(S.g.votes, period);
  const mine = (S.g.votes.find(v => v.period === period && v.voter === S.me.id) || {}).moment_id;
  if (!list.length) return '<p class="muted">There\'s nothing from anyone else to vote for yet.</p>';
  return `<div class="vote-grid">${list.map(m => `<div class="vote-c${m.id === mine ? ' on' : ''}">
      <button class="vote-pick" data-a="vote-pick" data-id="${esc(m.id)}" data-v="${period}" aria-pressed="${m.id === mine}" aria-label="Vote for ${esc(person(m.person_id).name)}'s moment from ${L.fmtShort(m.day)}">${thumb(m, 'vote-img')}
        <span class="vote-who">${avatar(person(m.person_id), 20)}<span>${L.fmtShort(m.day)}</span></span>${mine ? `<span class="vote-n">${t.get(m.id) || 0}</span>` : ''}${m.id === mine ? `<span class="vote-tick">${icon('check')}</span>` : ''}</button>
      <button class="vote-open" data-a="open-moment" data-id="${esc(m.id)}" aria-label="Look closer">${icon('eye')}</button></div>`).join('')}</div>`;
}

export function openVote(period) {
  const isYear = period.length === 4;
  const label = isYear ? period : L.MONTHS[+period.slice(5) - 1];
  const mine = S.g.votes.some(v => v.period === period && v.voter === S.me.id);
  openSheet('vote', `${sheetHead(`Moment of ${label}`)}
    <div class="sheet-body">
      <p class="muted">${isYear ? 'These are the best moments of each month.' : ''} If the crew could only keep one moment from ${label}, which one? Tap to vote. You can change your mind.</p>
      <div data-part="grid">${voteGrid(period)}</div>
      ${mine ? `<button class="link" data-a="vote-clear" data-v="${period}">Take my vote back</button>` : ''}
    </div>`, { full: true });
}

// ---------------------------------------------------------------- owner settings
const localInput = iso => {
  const d = new Date(iso);
  return `${d.getFullYear()}-${L.pad(d.getMonth() + 1)}-${L.pad(d.getDate())}T${L.pad(d.getHours())}:${L.pad(d.getMinutes())}`;
};

export function jarSettingsHTML() {
  const g = group();
  const others = S.g.members.filter(m => m.person_id !== S.me.id);
  return `${sheetHead('Jar settings')}
    <div class="sheet-body">
      <div class="field"><label for="js-name">Jar name</label><div class="inline"><input id="js-name" maxlength="40" value="${esc(g.name)}"><button class="btn small" data-a="js-save-name">Save</button></div></div>
      <div class="toggle-row"><span><b>Post to peek</b><span class="muted small">Today's moments stay blurred until you add yours.</span></span>
        <button class="switch${g.hide_until_posted ? ' on' : ''}" data-a="js-hide" role="switch" aria-checked="${g.hide_until_posted}" aria-label="Post to peek"><i></i></button></div>
      <div class="field"><label for="js-reveal">The jar opens</label><div class="inline"><input type="datetime-local" id="js-reveal" value="${localInput(g.reveal_at)}"><button class="btn small" data-a="js-save-reveal">Save</button></div>
        <span class="muted small">Predictions open then too. Notes keep their own dates.</span></div>
      <div class="field"><span>Invite code</span><div class="inline"><span class="code small">${L.fmtCode(g.invite_code)}</span><button class="btn small ghost" data-a="js-new-code">New code</button></div>
        <span class="muted small">The old code stops working. Everyone already in stays in.</span></div>
      ${others.length ? `<div class="field"><span>People</span><ul class="mini-people">${others.map(m => `<li>${avatar(person(m.person_id), 30)}<span>${esc(person(m.person_id).name)}</span>
        <button class="link danger" data-a="js-remove" data-id="${esc(m.person_id)}">Remove</button></li>`).join('')}</ul>
        <span class="muted small">Removing someone deletes what they added and gives the jar a new invite code.</span></div>` : ''}
    </div>`;
}

export function openJarSettings() {
  if (!isOwner()) return;
  openSheet('jar-settings', jarSettingsHTML(), { full: true });
}
