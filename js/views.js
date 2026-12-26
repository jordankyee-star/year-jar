// Year Jar: the four tabs, onboarding, and the pieces they share.
import * as L from './logic.js';
import { promptFor } from './prompts.js';
import { D, S, group, isOwner, locked, myMoment, nowMs, person, store, today } from './state.js';
import { avatar, esc, face, icon, inAppBrowser, isStandalone } from './ui.js';
import { jarSVG } from './jar.js';
import { hydrate } from './photos.js';

// ---------------------------------------------------------------- shared bits
export const bgStyle = i => {
  const [a, b, ink] = L.CARD_BGS[(i ?? 0) % L.CARD_BGS.length];
  return `--a:${a};--b:${b};--t:${ink}`;
};

export function upcomingYear() {
  const t = today();
  const y = +t.slice(0, 4);
  return +t.slice(5, 7) >= 10 ? y + 1 : y;
}

// Jars are for this year; near the end of one, for the next year too.
export function yearChoices() {
  const t = today();
  const y = +t.slice(0, 4);
  const month = +t.slice(5, 7);
  return month === 12 ? [y + 1] : month >= 10 ? [y, y + 1] : [y];
}

export function sampleColors(n, seed = 9) {
  const r = L.mulberry(seed);
  return Array.from({ length: n }, () => L.COLORS[Math.floor(r() * L.COLORS.length)]);
}

export function fmtWhen(iso) {
  const d = new Date(iso);
  return `${L.MONTHS[d.getMonth()]} ${d.getDate()}, ${d.getFullYear()} at ${L.fmtTime(iso)}`;
}
export const fmtDateOnly = iso => { const d = new Date(iso); return `${L.MONTHS[d.getMonth()].slice(0, 3)} ${d.getDate()}`; };

export function thumb(m, cls = '') {
  if (locked(m)) return `<span class="tile ${cls} lockedcell">${icon('lock')}</span>`;
  if (m.thumb_path) return `<span class="tile ${cls}"><img data-photo="${esc(m.thumb_path)}" alt=""></span>`;
  return `<span class="tile ${cls} txt" style="${bgStyle(m.bg)}"><span>${esc(m.caption.slice(0, 40))}</span></span>`;
}

export function reactBar(m) {
  const counts = new Map();
  for (const r of m.reactions) counts.set(r.emoji, (counts.get(r.emoji) || 0) + 1);
  const mine = (m.reactions.find(r => r.person_id === S.me.id) || {}).emoji;
  const chips = [...counts].sort((a, b) => b[1] - a[1]).map(([e, n]) =>
    `<button class="rx${e === mine ? ' on' : ''}" data-a="react" data-id="${esc(m.id)}" data-e="${esc(e)}" aria-label="${esc(e)} ${n}${e === mine ? ', yours' : ''}">${esc(e)}<span>${n}</span></button>`).join('');
  return `<div class="rxs">${chips}<button class="rx add" data-a="react-pick" data-id="${esc(m.id)}" aria-label="Add a reaction">${icon('smile')}</button></div>
    <button class="m-com" data-a="open-moment" data-id="${esc(m.id)}" data-focus="1" aria-label="Comments${m.ncomments ? `, ${m.ncomments}` : ''}">${icon('chat')}${m.ncomments ? `<span>${m.ncomments}</span>` : ''}</button>`;
}

export function reactPicker(m) {
  const mine = (m.reactions.find(r => r.person_id === S.me.id) || {}).emoji;
  return `<div class="rx-pick">${L.REACTIONS.map(e => `<button class="rx big${e === mine ? ' on' : ''}" data-a="react" data-id="${esc(m.id)}" data-e="${e}" aria-label="React ${e}">${e}</button>`).join('')}
    <button class="iconbtn sm" data-a="react-cancel" data-id="${esc(m.id)}" aria-label="Close">${icon('x')}</button></div>`;
}

function whenLabel(m) {
  return m.day === today() ? L.fmtTime(m.created_at) : L.relDay(m.day, today());
}

export function momentCard(m, { ctx = '' } = {}) {
  const p = person(m.person_id);
  const shut = locked(m);
  const ar = m.photo_w && m.photo_h ? Math.min(1.5, Math.max(0.8, m.photo_w / m.photo_h)) : 1;
  const open = `data-a="open-moment" data-id="${esc(m.id)}" data-ctx="${esc(ctx)}"`;
  const media = m.photo_path
    ? `<button class="ph" style="--ar:${ar.toFixed(3)}" ${open} aria-label="Open ${esc(p.name)}'s moment"><img data-photo="${esc(m.photo_path)}" alt="${esc(m.caption || `${p.name}'s photo`)}"></button>`
    : `<button class="textcard" style="${bgStyle(m.bg)}" ${open}><span>${m.prompt && !shut ? `<small>${esc(m.prompt)}</small>` : ''}${esc(m.caption)}</span></button>`;
  return `<article class="moment${shut ? ' locked' : ''}" data-mid="${esc(m.id)}">
    <header class="m-head">${avatar(p, 34)}<span class="m-who"><b>${esc(p.name)}</b><span>${whenLabel(m)}</span></span>${m.vibe && !shut ? face(m.vibe, 26) : ''}</header>
    ${media}
    ${shut ? `<div class="lockmask">${icon('lock')}<b>Add your moment to see ${esc(p.name)}'s</b><button class="btn sun" data-a="compose">Add mine</button></div>`
      : `${m.prompt && m.photo_path ? `<p class="m-prompt">${icon('spark')}<span>${esc(m.prompt)}</span></p>` : ''}${m.photo_path && m.caption ? `<p class="m-cap">${esc(m.caption)}</p>` : ''}<footer class="m-foot">${reactBar(m)}</footer>`}
  </article>`;
}

function topbar() {
  return `<div class="topbar">
    <button class="jarname" data-a="switcher"><span>${esc(group().name)}</span>${icon('down')}</button>
    <button class="me-btn" data-a="me" aria-label="Your profile">${avatar(S.me, 36)}</button>
  </div>`;
}

export function yearBar(pct, year) {
  let ticks = '';
  for (let m = 2; m <= 12; m++) {
    const p = ((L.dayOfYear(`${year}-${L.pad(m)}-01`) - 1) / L.daysInYear(year)) * 100;
    ticks += `<i style="left:${p.toFixed(2)}%"></i>`;
  }
  return `<div class="yearbar" role="progressbar" aria-valuemin="0" aria-valuemax="100" aria-valuenow="${Math.round(pct)}" aria-label="How much of the year has gone by"><b style="width:${pct.toFixed(2)}%"></b>${ticks}</div>`;
}

const streak = n => (n ? `<span class="streak" title="Days in a row">${icon('flame')}${n}</span>` : '');

// ---------------------------------------------------------------- render
export function render() {
  const app = document.getElementById('app');
  const active = document.activeElement;
  const focusId = active && active.id && app.contains(active) ? active.id : null;
  const sel = focusId && 'selectionStart' in active ? [active.selectionStart, active.selectionEnd] : null;
  let html;
  if (!S.me || S.ob) html = viewOnboarding();
  else if (!S.g) html = viewLobby();
  else html = viewMain();
  app.innerHTML = html;
  const screen = !S.me || S.ob ? (S.ob && S.ob.step !== 'welcome' ? 'ob' : 'welcome') : S.g ? S.tab : 'lobby';
  document.body.dataset.screen = screen;
  // the browser's own bar matches whatever is at the top of the page
  const yellow = ['welcome', 'today', 'jar'].includes(screen);
  for (const m of document.querySelectorAll('meta[name="theme-color"]')) {
    const dark = m.media.includes('dark');
    m.content = yellow ? (dark ? '#23242b' : '#ffd43b') : dark ? '#131418' : '#ffffff';
  }
  hydrate(app);
  if (focusId) {
    const el = document.getElementById(focusId);
    if (el) { el.focus({ preventScroll: true }); if (sel) try { el.setSelectionRange(sel[0], sel[1]); } catch { /* not a text field */ } }
  }
}

// ---------------------------------------------------------------- onboarding
function obTop(title, back = 'ob-back') {
  return `<div class="ob-top"><button class="iconbtn" data-a="${back}" aria-label="Back">${icon('left')}</button></div><h1 class="ob-title">${title}</h1>`;
}

function invitedCard(peek) {
  const members = peek.members || [];
  return `<article class="card invited">
    <p class="kicker">You're invited</p>
    <h2>${esc(peek.name)}</h2>
    <p class="muted small">A jar for ${peek.year}${members.length ? ` · ${L.plural(members.length, 'person', 'people')} so far` : ''}</p>
    <div class="faces">${members.slice(0, 8).map(m => avatar(m, 36)).join('')}</div>
  </article>`;
}

function viewOnboarding() {
  const ob = S.ob || { step: 'welcome' };
  switch (ob.step) {
    case 'profile': return viewProfileStep();
    case 'create': return viewCreateStep();
    case 'join': return viewJoinStep();
    case 'restore': return viewRestoreStep();
    case 'key': return viewKeyStep();
    case 'invite': return viewInviteStep();
    default: return viewWelcome();
  }
}

function viewWelcome() {
  const y = upcomingYear();
  const peek = S.ob && S.ob.peek;
  const opening = !peek && S.ob && S.ob.fromLink && S.ob.busy;
  return `<main class="welcome">
    <section class="band w-hero${peek || opening ? ' brief' : ''}">
      <div class="w-jar">${jarSVG({ slips: sampleColors(58), open: true, falling: 4, label: String(y), title: 'A glass jar filling up with colorful paper slips' })}</div>
      <h1 class="w-title">Year Jar</h1>
      <p class="w-lead">One moment a day, dropped into a jar you share with your friends. On New Year's Eve, you open it together.</p>
    </section>
    <section class="w-body">
      ${inAppBrowser() ? `<article class="card helper">${icon('phone')}<div><b>Open this in Safari or Chrome</b><p class="muted small">You're inside another app's browser, which forgets you when it closes.</p><div class="row-btns"><button class="btn small" data-a="copy-page">${icon('copy')} Copy the link</button></div></div></article>` : ''}
      ${isStandalone() && !peek ? `<article class="card helper">${icon('key')}<div><b>Already in a jar?</b><p class="muted small">Type your secret key to bring your jars into this app.</p><div class="row-btns"><button class="btn small" data-a="ob-restore">Use my key</button></div></div></article>` : ''}
      ${peek ? invitedCard(peek) : opening ? '<article class="card invited"><span class="spinner" aria-hidden="true"></span><p class="muted">Opening your invite...</p></article>' : ''}
      <div class="stack">
        ${peek ? `<button class="btn sun block" data-a="ob-join-peek">Join ${esc(peek.name)}</button><button class="btn ghost block" data-a="ob-start">Start my own jar instead</button>`
          : `<button class="btn sun block" data-a="ob-start">Start a jar</button><button class="btn ghost block" data-a="ob-join">I have an invite code</button>`}
      </div>
      <ul class="how">
        <li>${icon('camera')}<span><b>Every day,</b> add a photo or a few words. The whole crew gets the same little prompt.</span></li>
        <li>${icon('year')}<span><b>Watch the year fill up,</b> one square a day, with everyone's moments side by side.</span></li>
        <li>${icon('mail')}<span><b>Seal notes and predictions</b> in the jar. They stay locked until New Year's Eve.</span></li>
      </ul>
      <div class="w-links">
        <button class="link" data-a="demo-start">${icon('eye')} Look inside a demo jar</button>
        <button class="link" data-a="ob-restore">${icon('key')} I've used Year Jar before</button>
      </div>
    </section>
  </main>`;
}

function viewProfileStep() {
  const ob = S.ob;
  const name = S.inputs['ob-name'] ?? '';
  return `<main class="ob">
    ${obTop('What should your crew call you?')}
    <div class="ob-preview">${avatar({ name, color: ob.color, emoji: ob.emoji }, 92)}</div>
    <label class="field"><span>Your name</span><input id="ob-name" data-keep maxlength="30" autocomplete="nickname" enterkeyhint="next" value="${esc(name)}" placeholder="First name or nickname"></label>
    <div class="field"><span>Your color</span><div class="swatches">${L.COLORS.map(c => `<button class="sw${c === ob.color ? ' on' : ''}" style="--c:${c}" data-a="ob-color" data-v="${c}" aria-label="Color ${c}" aria-pressed="${c === ob.color}"></button>`).join('')}</div></div>
    <div class="field"><span>Your face</span><div class="emojis">${L.AVATARS.map(e => `<button class="em${e === ob.emoji ? ' on' : ''}" data-a="ob-emoji" data-v="${e}" aria-pressed="${e === ob.emoji}">${e}</button>`).join('')}</div></div>
    <div class="ob-foot"><button class="btn sun block" data-a="ob-profile-done"${ob.busy ? ' disabled' : ''}>${ob.busy ? 'One sec...' : 'Continue'}</button></div>
  </main>`;
}

function viewCreateStep() {
  const years = yearChoices();
  const y = S.ob.year || years[years.length - 1];
  return `<main class="ob">
    ${obTop('Name your jar', S.me ? 'ob-cancel' : 'ob-back')}
    <p class="muted">Something your crew will recognize. You can change it later.</p>
    <label class="field"><span>Jar name</span><input id="ob-jar" data-keep maxlength="40" enterkeyhint="done" value="${esc(S.inputs['ob-jar'] ?? '')}" placeholder="The Squad"></label>
    ${years.length > 1 ? `<div class="field"><span>Which year?</span><div class="seg">${years.map(v => `<button class="${v === y ? 'on' : ''}" data-a="ob-year" data-v="${v}" aria-pressed="${v === y}">${v}</button>`).join('')}</div></div>` : ''}
    <p class="note">${icon('mail')}<span>The jar opens on <b>December 31, ${y} at 7:00 PM</b>. That's when sealed notes and predictions come out.</span></p>
    <div class="ob-foot"><button class="btn sun block" data-a="ob-create"${S.ob.busy ? ' disabled' : ''}>${S.ob.busy ? 'Making it...' : 'Make the jar'}</button></div>
  </main>`;
}

function viewJoinStep() {
  const peek = S.ob.peek;
  return `<main class="ob">
    ${obTop('Join a jar', S.me ? 'ob-cancel' : 'ob-back')}
    <p class="muted">Ask whoever started the jar for its invite code or link.</p>
    <label class="field"><span>Invite code</span><input id="ob-code" data-keep class="codein" maxlength="12" autocapitalize="characters" autocomplete="off" spellcheck="false" enterkeyhint="go" value="${esc(S.inputs['ob-code'] ?? '')}" placeholder="ABCD-EFGH"></label>
    ${peek ? invitedCard(peek) : ''}
    <div class="ob-foot">${peek ? `<button class="btn sun block" data-a="ob-join-peek"${S.ob.busy ? ' disabled' : ''}>Join ${esc(peek.name)}</button>`
      : `<button class="btn sun block" data-a="ob-find"${S.ob.busy ? ' disabled' : ''}>${S.ob.busy ? 'Looking...' : 'Find the jar'}</button>`}</div>
  </main>`;
}

function viewRestoreStep() {
  return `<main class="ob">
    ${obTop('Welcome back')}
    <p class="muted">Type the secret key you saved when you first joined. It brings back your profile and all of your jars on this phone.</p>
    <label class="field"><span>Secret key</span><input id="ob-key" data-keep class="codein" autocapitalize="characters" autocomplete="off" spellcheck="false" enterkeyhint="go" value="${esc(S.inputs['ob-key'] ?? '')}" placeholder="XXXX-XXXX-XXXX-XXXX"></label>
    <div class="ob-foot"><button class="btn sun block" data-a="ob-restore-go"${S.ob.busy ? ' disabled' : ''}>${S.ob.busy ? 'Checking...' : 'Bring me back'}</button></div>
  </main>`;
}

function viewKeyStep() {
  const key = store.get('key') || '';
  return `<main class="ob">
    <div class="ob-icon">${icon('key')}</div>
    <h1 class="ob-title">Save your secret key</h1>
    <p class="muted">Year Jar has no passwords. If you get a new phone or clear your browser, this key is how you get back to your moments. Screenshot it or keep it in your notes.</p>
    <div class="keybox">${esc(key)}</div>
    <div class="row2"><button class="btn ghost" data-a="copy-key">${icon('copy')} Copy</button><button class="btn ghost" data-a="share-key">${icon('share')} Save it</button></div>
    <div class="ob-foot"><button class="btn sun block" data-a="ob-key-done">I saved it</button></div>
  </main>`;
}

function viewInviteStep() {
  const g = S.groups.find(x => x.id === S.ob.gid) || S.groups[0];
  return `<main class="ob">
    <div class="ob-jar">${jarSVG({ slips: [], label: String(g.year) })}</div>
    <h1 class="ob-title">${esc(g.name)} is ready</h1>
    <p class="muted">Now get your crew in. Everyone who joins sees every moment in this jar, and nobody else can.</p>
    <article class="card invite"><p class="kicker">Invite code</p><p class="code">${L.fmtCode(g.invite_code)}</p></article>
    <div class="stack"><button class="btn sun block" data-a="invite" data-id="${esc(g.id)}">${icon('share')} Send the invite</button></div>
    <div class="ob-foot"><button class="btn ghost block" data-a="ob-invite-done">Open the jar</button></div>
  </main>`;
}

function viewLobby() {
  return `<main class="ob">
    <div class="ob-jar">${jarSVG({ slips: [], label: String(upcomingYear()) })}</div>
    <h1 class="ob-title">Hi ${esc(S.me.name)}! You're not in a jar yet.</h1>
    <p class="muted">Start one for your crew, or join one with an invite code.</p>
    <div class="stack">
      <button class="btn sun block" data-a="lobby-start">Start a jar</button>
      <button class="btn ghost block" data-a="lobby-join">Join with a code</button>
    </div>
    <div class="w-links"><button class="link" data-a="show-key">${icon('key')} Your secret key</button></div>
  </main>`;
}

// ---------------------------------------------------------------- main
function viewMain() {
  const tab = S.tab;
  const body = tab === 'year' ? viewYear() : tab === 'jar' ? viewJar() : tab === 'crew' ? viewCrew() : viewToday();
  const banner = S.mode === 'demo'
    ? `<div class="banner">${icon('eye')}<span>Demo jar: nothing you do here is saved.</span><button data-a="demo-exit">Leave</button></div>`
    : S.offline ? `<div class="banner off">${icon('refresh')}<span>Offline. Showing what this phone saved.</span><button data-a="refresh">Retry</button></div>` : '';
  const tb = (id, label, ic) => `<button class="tb${tab === id ? ' on' : ''}" data-a="tab" data-v="${id}"${tab === id ? ' aria-current="page"' : ''}>${icon(ic)}<span>${label}</span></button>`;
  return `${banner}<main class="main">${body}</main>
    <nav class="tabbar" aria-label="Sections">${tb('today', 'Today', 'sun')}${tb('year', 'Year', 'year')}
      <button class="tb-add" data-a="compose" aria-label="Add today's moment">${icon('plus')}</button>
      ${tb('jar', 'Jar', 'jar')}${tb('crew', 'Crew', 'crew')}</nav>`;
}

// ---------------------------------------------------------------- today
function viewToday() {
  const t = today();
  const g = group();
  const ph = L.yearPhase(t, g.year);
  const d = L.parseDay(t);
  const list = D().byDay.get(t) || [];
  const mine = myMoment(t);
  const others = list.filter(m => m.person_id !== S.me.id);
  const waiting = S.g.members.filter(mb => mb.person_id !== S.me.id && !list.some(m => m.person_id === mb.person_id));
  const st = L.personStats(S.g.moments, S.me.id, g.year, t);
  const canPost = L.canPostOn(t, g.year, t);
  const jarCount = S.g.moments.filter(m => L.yearOf(m.day) === g.year).length;

  let hero;
  if (ph.phase === 'before') {
    hero = `<p class="dow">${L.DAYS[d.getDay()]}, ${L.MONTHS[d.getMonth()]} ${d.getDate()}</p>
      <h1 class="big">${L.plural(ph.until, 'day')} until ${g.year}</h1>${yearBar(0, g.year)}
      <p class="daycount">Daily moments start January 1. Anything you add before then goes in the December prologue.</p>`;
  } else if (ph.phase === 'after') {
    hero = `<p class="dow">${g.year} is done</p><h1 class="big">That was the year.</h1>${yearBar(100, g.year)}
      <p class="daycount">${L.plural(jarCount, 'moment')} in the jar.</p>`;
  } else {
    hero = `<p class="dow">${L.DAYS[d.getDay()]}</p><h1 class="big">${L.MONTHS[d.getMonth()]} ${d.getDate()}</h1>${yearBar(ph.pct, g.year)}
      <p class="daycount"><b>Day ${ph.day}</b> of ${ph.total} · ${ph.left} to go${st.current ? ` · ${icon('flame')} ${st.current} in a row` : ''}</p>`;
  }

  const crew = S.g.members.length > 1
    ? `<div class="sec-h"><h2>The crew today</h2><span class="muted small">${others.length} of ${S.g.members.length - 1}</span></div>
      ${others.map(m => momentCard(m, { ctx: 'today' })).join('')}
      ${waiting.length ? `<div class="waiting"><span class="faces">${waiting.slice(0, 6).map(mb => avatar(person(mb.person_id), 28)).join('')}</span><span>Still out there: ${waiting.map(mb => esc(person(mb.person_id).name)).join(', ')}</span></div>`
        : others.length ? `<div class="waiting all">${icon('check')}<span>Everyone has a moment in the jar today.</span></div>` : ''}`
    : `<article class="card nudge"><h2>It's just you so far</h2><p class="muted">A jar is better with your people in it. Send them the invite.</p><button class="btn sun" data-a="invite">${icon('share')} Invite your crew</button></article>`;

  return `<section class="band hero">${topbar()}${hero}</section>
    <div class="pad">
      ${ph.phase === 'before' ? warmup(g) : ''}
      ${revealCard(g, ph, jarCount)}
      ${canPost ? `<article class="spark"><p class="kicker">${icon('spark')} Today's spark</p><p class="spark-q">${esc(promptFor(t))}</p>
        ${mine ? '' : `<button class="link" data-a="compose" data-prompt="1">Answer it ${icon('right')}</button>`}</article>` : ''}
      ${canPost ? (mine ? `<div class="sec-h"><h2>Your moment</h2>${streak(st.current)}</div>${momentCard(mine, { ctx: 'today' })}` : captureCard(st, ph)) : ''}
      ${canPost ? crew : ''}
      ${flashbacks(t)}
      ${helperCards()}
    </div>`;
}

function captureCard(st, ph) {
  const sub = ph.phase === 'before' ? "It'll sit in the prologue, before January."
    : st.current ? `A photo, a few words, or both. Keep your ${st.current}-day streak going.` : 'A photo, a few words, or both.';
  return `<button class="capture" data-a="compose">
    <span class="capture-ic">${icon('camera')}</span>
    <span class="capture-t"><b>${ph.phase === 'before' ? 'Try a practice moment' : "Drop today's moment in the jar"}</b><span>${sub}</span></span>
  </button>`;
}

function warmup(g) {
  const invited = S.g.members.length > 1;
  const predicted = S.g.capsules.some(c => c.person_id === S.me.id && c.kind === 'prediction');
  const bucket = S.g.bucket.length > 0;
  const reminder = !!store.get('reminder');
  const practiced = S.g.moments.some(m => m.person_id === S.me.id);
  const item = (done, label, action, sub) => `<li class="${done ? 'done' : ''}"><button data-a="${action}"><span class="tick">${done ? icon('check') : ''}</span><span class="ck-t"><b>${label}</b><span>${sub}</span></span>${icon('right')}</button></li>`;
  return `<article class="card warm"><h2>Before the year starts</h2><ul class="checks">
    ${item(invited, 'Invite your crew', 'invite', invited ? `${L.plural(S.g.members.length, 'person', 'people')} in the jar` : 'Send the link to your friends')}
    ${item(predicted, `Seal your ${g.year} predictions`, 'predictions', "They stay locked until New Year's Eve")}
    ${item(bucket, 'Start the bucket list', 'go-bucket', 'Things to do together this year')}
    ${item(reminder, 'Set a daily reminder', 'reminders', 'Your calendar can nudge you every evening')}
    ${item(practiced, 'Try a practice moment', 'compose', 'See how it feels before January')}
  </ul></article>`;
}

// Shows on the day the jar opens, and from then on.
function revealCard(g, ph, count) {
  const left = new Date(g.reveal_at).getTime() - nowMs();
  const opened = left <= 0;
  if (!opened && ph.phase !== 'after' && left > 864e5) return '';
  return `<article class="card done-card"><h2>${opened ? 'The jar is open!' : `The jar opens in ${L.fmtCountdown(left, 0)}`}</h2>
    <p class="muted">${opened ? '' : `${esc(fmtWhen(g.reveal_at))}. `}${L.plural(count, 'moment')} from ${L.plural(S.g.members.length, 'person', 'people')}${opened ? ', plus every sealed note and prediction.' : '.'}</p>
    <div class="stack">${opened ? `<button class="btn sun block" data-a="recap" data-v="${g.year}">${icon('play')} Open the jar</button>` : ''}
    ${opened && ph.phase === 'after' && isOwner() ? `<button class="btn ghost block" data-a="next-year">Start a ${g.year + 1} jar for this crew</button>` : ''}</div></article>`;
}

function flashbacks(t) {
  const f = L.flashbacks(S.g.moments, t);
  if (!f.length) return '';
  return `<div class="sec-h"><h2>From the jar</h2></div><div class="flash">${f.map(x => {
    const p = person(x.moment.person_id);
    return `<button class="fb" data-a="open-day" data-day="${x.day}">${thumb(x.moment, 'fb-img')}
      <span class="fb-t"><span class="kicker">${x.label}</span><b>${esc(p.name)}</b><span class="clip2">${esc(x.moment.caption || 'A photo')}</span>
      ${x.count > 1 ? `<span class="muted small">and ${L.plural(x.count - 1, 'more moment')} that day</span>` : ''}</span></button>`;
  }).join('')}</div>`;
}

function helperCards() {
  const cards = [];
  if (!isStandalone() && !store.get('hide-install')) {
    cards.push(`<article class="card helper">${icon('phone')}<div><b>Put Year Jar on your Home Screen</b><p class="muted small">It opens like an app and remembers you.</p>
      <div class="row-btns"><button class="btn small" data-a="install">Show me how</button><button class="link" data-a="dismiss" data-v="hide-install">Not now</button></div></div></article>`);
  }
  if (!store.get('reminder') && !store.get('hide-reminder')) {
    cards.push(`<article class="card helper">${icon('bell')}<div><b>Want a nudge every evening?</b><p class="muted small">Add a daily reminder to your calendar.</p>
      <div class="row-btns"><button class="btn small" data-a="reminders">Set it up</button><button class="link" data-a="dismiss" data-v="hide-reminder">No thanks</button></div></div></article>`);
  }
  return cards.join('');
}

// ---------------------------------------------------------------- year
function viewYear() {
  const g = group();
  const t = today();
  const who = S.yearWho === 'me' ? S.me.id : S.yearWho;
  const valid = who === 'all' || S.g.members.some(m => m.person_id === who);
  const pid = valid ? who : 'all';
  const inYear = S.g.moments.filter(m => L.yearOf(m.day) === g.year);
  const ph = L.yearPhase(t, g.year);
  let line;
  if (pid === 'all') {
    const days = new Set(inYear.map(m => m.day)).size;
    line = inYear.length ? `${L.plural(inYear.length, 'moment')} on ${L.plural(days, 'day')}` : ph.phase === 'before' ? 'Every square is still ahead of you.' : 'Nothing here yet. Today is a good day to start.';
  } else {
    const s = L.personStats(S.g.moments, pid, g.year, t);
    const name = pid === S.me.id ? 'You' : esc(person(pid).name);
    line = ph.phase === 'before' ? `${name}: starts January 1` : `${name}: ${s.count} of ${s.elapsed} days · longest streak ${s.longest}`;
  }
  const chip = (v, label, p) => `<button class="chip${(v === 'me' ? S.me.id : v) === pid ? ' on' : ''}" data-a="year-who" data-v="${esc(v)}">${p ? avatar(p, 22) : ''}${esc(label)}</button>`;
  const others = S.g.members.filter(m => m.person_id !== S.me.id);
  const prologueHas = S.g.moments.some(m => m.day < `${g.year}-01-01`);
  const last = ph.phase === 'during' ? +t.slice(5, 7) - 1 : ph.phase === 'after' ? 11 : -1;
  let months = '';
  for (let m = last; m >= 0; m--) months += monthBlock(g.year, m, t, pid, false);
  if (prologueHas || ph.phase === 'before') months += monthBlock(g.year - 1, 11, t, pid, true);
  return `<section class="pad top">
    ${topbar()}
    <div class="y-head"><h1 class="big">${g.year}</h1><p class="muted">${line}</p></div>
    ${glance(g.year, t, pid)}
    <div class="chips scroll">${chip('all', 'Everyone')}${chip('me', 'Me', S.me)}${others.map(m => chip(m.person_id, person(m.person_id).name, person(m.person_id))).join('')}</div>
    ${pid !== 'all' ? `<div class="seg mini"><button class="${S.yearVibes ? '' : 'on'}" data-a="year-vibes" data-v="0" aria-pressed="${!S.yearVibes}">Photos</button><button class="${S.yearVibes ? 'on' : ''}" data-a="year-vibes" data-v="1" aria-pressed="${S.yearVibes}">Vibes</button></div>` : ''}
    ${S.yearVibes && pid !== 'all' ? `<div class="vibe-key">${L.VIBES.map(v => `<span>${face(v.v, 18)}${v.label}</span>`).join('')}</div>` : ''}
    <div class="dow-row" aria-hidden="true">${['S', 'M', 'T', 'W', 'T', 'F', 'S'].map(x => `<span>${x}</span>`).join('')}</div>
    ${months}
  </section>`;
}

function glance(year, t, pid) {
  const map = D().byDay;
  let rows = '';
  for (let m = 0; m < 12; m++) {
    const dim = L.daysInMonth(year, m);
    let dots = '';
    for (let d = 1; d <= 31; d++) {
      if (d > dim) { dots += '<i class="x"></i>'; continue; }
      const day = `${year}-${L.pad(m + 1)}-${L.pad(d)}`;
      const list = map.get(day) || [];
      let cls = day > t ? 'f' : '';
      let style = '';
      const mm = pid === 'all' ? L.topMoment(list) : list.find(x => x.person_id === pid);
      if (mm) { cls += ' on'; style = `--c:${pid !== 'all' && S.yearVibes && mm.vibe ? L.VIBES[mm.vibe - 1].color : person(mm.person_id).color}`; }
      if (day === t) cls += ' t';
      dots += `<i class="${cls.trim()}"${style ? ` style="${style}"` : ''}></i>`;
    }
    rows += `<div class="gl-row"><button class="gl-m" data-a="jump-month" data-v="${year}-${L.pad(m + 1)}" aria-label="Go to ${L.MONTHS[m]}"${`${year}-${L.pad(m + 1)}-01` > t ? ' disabled' : ''}>${L.MONTHS[m].slice(0, 1)}</button>${dots}</div>`;
  }
  return `<div class="glance">${rows}</div>`;
}

function monthBlock(year, m, t, pid, prologue) {
  const key = `${year}-${L.pad(m + 1)}`;
  const first = new Date(year, m, 1, 12).getDay();
  const dim = L.daysInMonth(year, m);
  const count = S.g.moments.filter(x => x.day.startsWith(key) && (pid === 'all' || x.person_id === pid)).length;
  let cells = '<span class="blank"></span>'.repeat(first);
  for (let d = 1; d <= dim; d++) cells += cell(`${key}-${L.pad(d)}`, t, pid);
  const started = `${key}-01` <= t;
  const ended = L.periodEnd(key) < t;
  const recapBtn = !prologue && started && count ? `<button class="pill" data-a="recap" data-v="${key}">${icon('play')} ${ended ? 'Recap' : 'So far'}</button>` : '';
  return `<section class="month" id="m-${key}">
    <header class="month-h"><h2>${prologue ? `Prologue <span class="muted">· December ${year}</span>` : L.MONTHS[m]}</h2><span class="muted small">${count ? L.plural(count, 'moment') : ''}</span>${recapBtn}</header>
    <div class="cal">${cells}</div></section>`;
}

function cell(day, t, pid) {
  const n = +day.slice(8);
  const isToday = day === t;
  if (day > t) return `<span class="cell future${isToday ? ' today' : ''}"><span class="n">${n}</span></span>`;
  const list = D().byDay.get(day) || [];
  let inner = '';
  if (pid === 'all') {
    const shown = list.slice(0, 4);
    if (shown.length === 1) inner = cellMedia(shown[0]);
    else if (shown.length > 1) inner = `<span class="mosaic k${shown.length}">${shown.map(cellMedia).join('')}</span>${list.length > 4 ? `<span class="more">+${list.length - 4}</span>` : ''}`;
  } else {
    const mm = list.find(x => x.person_id === pid);
    if (mm) inner = S.yearVibes ? `<span class="vfill" style="--c:${mm.vibe ? L.VIBES[mm.vibe - 1].color : 'var(--line)'}">${mm.vibe ? face(mm.vibe, 22) : ''}</span>` : cellMedia(mm);
  }
  return `<button class="cell${inner ? ' has' : ''}${isToday ? ' today' : ''}" data-a="open-day" data-day="${day}" aria-label="${L.fmtDay(day)}${list.length ? `, ${L.plural(list.length, 'moment')}` : ''}">${inner}<span class="n">${n}</span></button>`;
}

function cellMedia(m) {
  if (locked(m)) return `<span class="cm shut">${icon('lock')}</span>`;
  if (m.thumb_path) return `<img class="cm" data-photo="${esc(m.thumb_path)}" alt="">`;
  return `<span class="cm txt" style="${bgStyle(m.bg)}">Aa</span>`;
}

// ---------------------------------------------------------------- jar
export function sealedList() {
  const now = nowMs();
  const map = new Map();
  for (const s of S.g.sealed) if (new Date(s.opens_at).getTime() > now) map.set(s.id, s);
  for (const c of S.g.capsules) if (c.person_id === S.me.id && new Date(c.opens_at).getTime() > now) map.set(c.id, c);
  return [...map.values()];
}

export function openedCapsules() {
  const now = nowMs();
  return S.g.capsules.filter(c => new Date(c.opens_at).getTime() <= now && c.body).sort((a, b) => (a.opens_at < b.opens_at ? 1 : -1));
}

function jarSlipColors(n) {
  const g = group();
  return S.g.moments.filter(m => L.yearOf(m.day) === g.year).slice(-n).map(m => person(m.person_id).color);
}

function viewJar() {
  const g = group();
  const now = nowMs();
  const reveal = new Date(g.reveal_at).getTime();
  const opened = now >= reveal;
  const count = S.g.moments.filter(m => L.yearOf(m.day) === g.year).length;
  const capacity = S.g.members.length * L.daysInYear(g.year);
  const sealed = sealedList();
  const slips = jarSlipColors(L.jarSlips(count, capacity));
  return `<section class="band jarband">
    ${topbar()}
    <div class="jar-hero">${jarSVG({ slips, notes: Math.min(14, sealed.length), label: String(g.year), title: `The ${g.year} jar holding ${count} moments` })}</div>
    <h1 class="big center">${count ? `${L.plural(count, 'moment')} in the jar` : 'The jar is empty, for now'}</h1>
    <p class="center jar-sub">${opened ? `Opened ${fmtWhen(g.reveal_at)}` : `Opens ${fmtWhen(g.reveal_at)}<br><b>${L.fmtCountdown(reveal, now)}</b> to go`}</p>
    <div class="center">${opened ? `<button class="btn" data-a="recap" data-v="${g.year}">${icon('play')} Open the jar</button>`
      : S.mode === 'demo' ? `<button class="btn" data-a="recap" data-v="${g.year}" data-preview="1">${icon('play')} Preview New Year's Eve</button>` : ''}</div>
  </section>
  <div class="pad">
    ${capsules(opened)}
    ${bucket()}
    ${recaps()}
  </div>`;
}

function capsules() {
  const g = group();
  const mine = S.g.capsules.filter(c => c.person_id === S.me.id);
  const preds = mine.filter(c => c.kind === 'prediction');
  const sealed = sealedList();
  // one row per person for predictions, one row per note
  const rows = [];
  const predBy = new Map();
  for (const s of sealed) {
    if (s.kind === 'prediction') { const r = predBy.get(s.person_id) || { ...s, n: 0 }; r.n++; predBy.set(s.person_id, r); } else rows.push(s);
  }
  rows.push(...predBy.values());
  rows.sort((a, b) => (a.opens_at < b.opens_at ? -1 : 1));
  const opened = openedCapsules();
  const row = s => {
    const p = person(s.person_id);
    const mineRow = s.person_id === S.me.id;
    const what = s.kind === 'prediction' ? L.plural(s.n || 1, 'prediction') : s.to_self ? 'a note to themself' : 'a note for the crew';
    return `<li><span class="env">${icon('mail')}</span><span class="env-t"><b>${mineRow ? 'You' : esc(p.name)}</b> sealed ${mineRow && s.to_self ? 'a note to yourself' : what}<span class="muted small">Opens ${fmtDateOnly(s.opens_at)}</span></span>
      ${mineRow ? `<button class="pill" data-a="${s.kind === 'prediction' ? 'my-predictions' : 'open-capsule'}" data-id="${esc(s.id)}">View</button>` : ''}</li>`;
  };
  return `<div class="sec-h"><h2>Sealed in the jar</h2>${sealed.length ? `<span class="muted small">${sealed.length} inside</span>` : ''}</div>
    <article class="card">
      <div class="seal-row">
        <button class="seal-btn" data-a="write-note">${icon('mail')}<b>Write a sealed note</b><span>To the crew, or to future you</span></button>
        <button class="seal-btn" data-a="predictions">${icon('spark')}<b>${preds.length ? `${L.plural(preds.length, 'prediction')} sealed` : `Predict ${g.year}`}</b><span>${preds.length ? 'Add more any time' : "Locked until New Year's Eve"}</span></button>
      </div>
      ${rows.length ? `<ul class="env-list">${rows.map(row).join('')}</ul>` : '<p class="muted small empty-line">Nothing sealed yet. Notes open on the date you pick; predictions open with the jar.</p>'}
    </article>
    ${opened.length ? `<div class="sec-h"><h2>Opened</h2></div>${opened.map(letter).join('')}` : ''}`;
}

export function letter(c) {
  const p = person(c.person_id);
  return `<article class="letter">
    <header>${avatar(p, 30)}<span><b>${esc(p.name)}</b><span class="muted small">${c.kind === 'prediction' ? 'Predicted' : 'Wrote'} ${fmtDateOnly(c.created_at)} · opened ${fmtDateOnly(c.opens_at)}</span></span></header>
    ${c.question ? `<p class="q">${esc(c.question)}</p>` : ''}
    <p class="hand">${esc(c.body)}</p>
  </article>`;
}

function bucket() {
  const g = group();
  const items = S.g.bucket;
  const done = items.filter(b => b.done_at).length;
  const sorted = [...items].sort((a, b) => (!!a.done_at - !!b.done_at) || (a.done_at && b.done_at ? (a.done_at < b.done_at ? 1 : -1) : (a.created_at < b.created_at ? -1 : 1)));
  const canDrop = b => b.added_by === S.me.id || !b.added_by || isOwner();
  return `<div class="sec-h" id="bucket"><h2>Do it in ${g.year}</h2>${items.length ? `<span class="muted small">${done} of ${items.length} done</span>` : ''}</div>
    <article class="card bucket">
      <form class="bk-add" data-form="bucket-add"><label class="sr" for="bk-new">Add to the bucket list</label><input id="bk-new" data-keep maxlength="120" enterkeyhint="done" placeholder="Something to do together" value="${esc(S.inputs['bk-new'] ?? '')}"><button class="btn small" type="submit" aria-label="Add">${icon('plus')}</button></form>
      ${items.length ? `<ul class="bk-list">${sorted.map(b => `<li class="${b.done_at ? 'done' : ''}">
        <button class="bk-tick" data-a="bucket-toggle" data-id="${esc(b.id)}" aria-label="${b.done_at ? 'Mark as not done' : 'Mark as done'}: ${esc(b.title)}">${b.done_at ? icon('check') : ''}</button>
        <span class="bk-t"><span>${esc(b.title)}</span>${b.done_at ? `<span class="muted small">Done ${fmtDateOnly(b.done_at)}${b.done_by ? ` · ticked by ${esc(person(b.done_by).name)}` : ''}</span>` : b.added_by ? `<span class="muted small">Added by ${esc(b.added_by === S.me.id ? 'you' : person(b.added_by).name)}</span>` : ''}</span>
        ${canDrop(b) ? `<button class="iconbtn sm" data-a="bucket-del" data-id="${esc(b.id)}" aria-label="Remove ${esc(b.title)}">${icon('x')}</button>` : ''}</li>`).join('')}</ul>`
        : '<p class="muted small empty-line">Road trips, a concert, a five-course dinner: whatever you want this year to be about.</p>'}
    </article>`;
}

function recaps() {
  const g = group();
  const t = today();
  const months = L.monthsSoFar(g.year, t).reverse();
  if (!months.length) return '';
  const byId = D().byId;
  return `<div class="sec-h"><h2>Month by month</h2></div><div class="recaps">${months.map(({ period, done }) => {
    const list = S.g.moments.filter(m => m.day.startsWith(period));
    const w = L.winner(S.g.votes, period, byId);
    const voted = S.g.votes.some(v => v.period === period && v.voter === S.me.id);
    const cover = w ? w.moment : L.topMoment(list);
    const others = list.some(m => m.person_id !== S.me.id);
    const ballots = S.g.votes.filter(v => v.period === period).length;
    const settled = ballots >= S.g.members.length || t > L.addDays(L.periodEnd(period), 7);
    return `<article class="rc">
      <button class="rc-main" data-a="recap" data-v="${period}">${cover ? thumb(cover, 'rc-img') : '<span class="tile rc-img empty"></span>'}
        <span class="rc-t"><b>${L.MONTHS[+period.slice(5) - 1]}</b><span class="muted small">${L.plural(list.length, 'moment')}${done ? '' : ' so far'}</span>
        ${w ? `<span class="small win">${icon('trophy')} ${esc(person(w.moment.person_id).name)} ${settled ? 'won the month' : 'is in the lead'}</span>` : ''}</span>${icon('play', 'rc-play')}</button>
      ${done && others ? `<button class="pill${voted ? '' : ' hot'}" data-a="vote" data-v="${period}">${voted ? 'You voted' : 'Pick the moment of the month'}</button>` : ''}
    </article>`;
  }).join('')}</div>`;
}

// ---------------------------------------------------------------- crew
function last7(pid, t) {
  const days = D().byDay;
  let dots = '';
  for (let i = 6; i >= 0; i--) {
    const d = L.addDays(t, -i);
    const on = (days.get(d) || []).some(m => m.person_id === pid);
    dots += `<i class="${on ? 'on' : ''}" style="--c:${person(pid).color}"></i>`;
  }
  return `<span class="last7" title="Last 7 days">${dots}</span>`;
}

function viewCrew() {
  const g = group();
  const t = today();
  const stats = S.g.members.map(mb => ({ mb, p: person(mb.person_id), s: L.personStats(S.g.moments, mb.person_id, g.year, t) }))
    .sort((a, b) => b.s.count - a.s.count || b.s.current - a.s.current);
  const waiting = L.yearPhase(t, g.year).phase === 'before';
  const item = (a, ic, label, cls = '') => `<li><button class="${cls}" data-a="${a}">${icon(ic)}<span>${label}</span>${icon('right')}</button></li>`;
  return `<section class="pad top">
    ${topbar()}
    <h1 class="big">${esc(g.name)}</h1>
    <p class="muted">${g.year} · ${L.plural(S.g.members.length, 'person', 'people')}</p>
    <article class="card invite">
      <p class="kicker">Invite code</p>
      <p class="code">${L.fmtCode(g.invite_code)}</p>
      <div class="row2"><button class="btn sun" data-a="invite">${icon('share')} Send invite</button><button class="btn ghost" data-a="copy-code">${icon('copy')} Copy code</button></div>
    </article>
    <div class="sec-h"><h2>Who's filling the jar</h2><span class="muted small">Last 7 days</span></div>
    <ul class="people">${stats.map(({ mb, p, s }) => `<li><button data-a="person" data-id="${esc(mb.person_id)}">${avatar(p, 44)}
      <span class="pp-t"><b>${esc(p.name)}${mb.person_id === S.me.id && p.name !== 'You' ? ' (you)' : ''}</b><span class="muted small">${waiting ? `In for ${g.year}` : `${L.plural(s.count, 'day')} in the jar`}${mb.role === 'owner' ? ' · started it' : ''}</span></span>
      ${last7(mb.person_id, t)}${streak(s.current)}</button></li>`).join('')}</ul>
    <div class="sec-h"><h2>Settings</h2></div>
    <ul class="menu">
      ${item('me', 'edit', 'Your name, color and face')}
      ${item('show-key', 'key', 'Your secret key')}
      ${item('reminders', 'bell', 'Daily reminder')}
      ${isStandalone() ? '' : item('install', 'phone', 'Add to Home Screen')}
      ${isOwner() ? item('jar-settings', 'gear', 'Jar settings') : ''}
      ${item('switcher', 'jar', S.groups.length > 1 ? 'Switch jars' : 'Start or join another jar')}
      ${item('about', 'lock', 'Privacy and how it works')}
      ${S.mode === 'demo' ? item('demo-exit', 'door', 'Leave the demo') : item('leave', 'door', 'Leave this jar', 'danger')}
    </ul>
    <p class="fine">Year Jar · made for ${esc(g.name)}</p>
  </section>`;
}
