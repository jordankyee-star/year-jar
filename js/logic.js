// Year Jar: pure rules (dates, streaks, stats, recaps). No DOM, so Node can test it.

export const MONTHS = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
export const DAYS = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];

export const COLORS = ['#FF5A47', '#FF9A2E', '#E8B400', '#3CC46B', '#19B5B0', '#3D8BFF', '#7B6CFF', '#C356E8', '#FF5FA2', '#9A6B4F'];
export const AVATARS = ['🦊', '🐻', '🐼', '🐸', '🐯', '🦁', '🐨', '🐵', '🦄', '🐙', '🦋', '🐢', '🐳', '🦉', '🐝', '🐧',
  '🌻', '🌵', '🍄', '🍕', '🍩', '🍓', '🥑', '🌮', '⚡', '🌙', '⭐', '🔥', '🌈', '🎧', '🎸', '🏀', '⚽', '🎮', '📸', '🛼'];
export const REACTIONS = ['❤️', '😂', '🔥', '🥹', '😮', '👏'];
export const VIBES = [
  { v: 1, label: 'Rough', color: '#6C7BD9' },
  { v: 2, label: 'Meh', color: '#5BB5D6' },
  { v: 3, label: 'Okay', color: '#8CCB6A' },
  { v: 4, label: 'Good', color: '#F5C542' },
  { v: 5, label: 'Great', color: '#FF7A4F' },
];
// Backgrounds for moments with words and no photo: [from, to, text colour]
export const CARD_BGS = [
  ['#FF5A47', '#FF9A2E', '#fff'], ['#3D8BFF', '#7B6CFF', '#fff'], ['#19B5B0', '#3D8BFF', '#fff'],
  ['#FFD43B', '#FF9A2E', '#15161A'], ['#FF5FA2', '#FF5A47', '#fff'], ['#23253A', '#3E4266', '#fff'],
  ['#3CC46B', '#19B5B0', '#fff'], ['#F4F1E8', '#E9E4D6', '#15161A'],
];

export const ALPHABET = '23456789ABCDEFGHJKMNPQRSTUVWXYZ';

// ---------------------------------------------------------------- dates
export const pad = n => String(n).padStart(2, '0');
export const dayStr = d => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
export function parseDay(s) {
  const [y, m, d] = s.split('-').map(Number);
  return new Date(y, m - 1, d, 12); // noon: immune to DST edges
}
export function addDays(s, n) {
  const d = parseDay(s);
  d.setDate(d.getDate() + n);
  return dayStr(d);
}
export const diffDays = (a, b) => Math.round((parseDay(b) - parseDay(a)) / 864e5);
export const isLeap = y => (y % 4 === 0 && y % 100 !== 0) || y % 400 === 0;
export const daysInYear = y => (isLeap(y) ? 366 : 365);
export const daysInMonth = (y, m) => new Date(y, m + 1, 0).getDate(); // m is 0-based
export const dayOfYear = s => diffDays(`${s.slice(0, 4)}-01-01`, s) + 1;
export const yearOf = s => +s.slice(0, 4);
export const monthKey = s => s.slice(0, 7);
export const weekday = s => parseDay(s).getDay();

export function monthsAgo(s, n) {
  const d = parseDay(s);
  const target = new Date(d.getFullYear(), d.getMonth() - n, 1, 12);
  const last = daysInMonth(target.getFullYear(), target.getMonth());
  target.setDate(Math.min(d.getDate(), last));
  return dayStr(target);
}

export function fmtDay(s, opts = {}) {
  const d = parseDay(s);
  const base = `${MONTHS[d.getMonth()]} ${d.getDate()}`;
  const withYear = opts.year ? `${base}, ${d.getFullYear()}` : base;
  return opts.weekday === false ? withYear : `${DAYS[d.getDay()]}, ${withYear}`;
}
export const fmtShort = s => { const d = parseDay(s); return `${MONTHS[d.getMonth()].slice(0, 3)} ${d.getDate()}`; };

export function relDay(s, today) {
  const n = diffDays(s, today);
  if (n === 0) return 'Today';
  if (n === 1) return 'Yesterday';
  if (n > 1 && n < 7) return DAYS[weekday(s)];
  return fmtShort(s) + (yearOf(s) !== yearOf(today) ? `, ${yearOf(s)}` : '');
}

export function fmtTime(ts) {
  const d = new Date(ts);
  let h = d.getHours();
  const ap = h >= 12 ? 'PM' : 'AM';
  h = h % 12 || 12;
  return `${h}:${pad(d.getMinutes())} ${ap}`;
}

// Where today sits in the jar's year.
export function yearPhase(today, year) {
  const total = daysInYear(year);
  const start = `${year}-01-01`;
  const end = `${year}-12-31`;
  if (today < start) return { phase: 'before', total, day: 0, left: total, pct: 0, until: diffDays(today, start) };
  if (today > end) return { phase: 'after', total, day: total, left: 0, pct: 100, until: 0 };
  const day = dayOfYear(today);
  return { phase: 'during', total, day, left: total - day, pct: (day / total) * 100, until: 0 };
}

// Days a person may post to: the December before (the "prologue") through
// the jar's last day, and never after today.
export function canPostOn(day, year, today) {
  return day >= `${year - 1}-12-01` && day <= `${year}-12-31` && day <= today;
}

// Default moment the jar opens: Dec 31 of its year at 7 PM, phone's own time.
export function defaultReveal(year) {
  return new Date(year, 11, 31, 19, 0, 0);
}

export function countdown(toMs, nowMs) {
  const ms = Math.max(0, toMs - nowMs);
  const d = Math.floor(ms / 864e5);
  const h = Math.floor((ms % 864e5) / 36e5);
  const m = Math.floor((ms % 36e5) / 6e4);
  return { ms, d, h, m, done: ms === 0 };
}

export function fmtCountdown(toMs, nowMs) {
  const c = countdown(toMs, nowMs);
  if (c.done) return 'now';
  if (c.d >= 2) return `${c.d} days`;
  if (c.d === 1) return `1 day, ${c.h} hr`;
  if (c.h >= 1) return `${c.h} hr ${c.m} min`;
  return `${Math.max(1, c.m)} min`;
}

// ---------------------------------------------------------------- codes and keys
export const normCode = s => String(s || '').toUpperCase().replace(/[^A-Z0-9]/g, '');
export const fmtCode = s => normCode(s).replace(/(.{4})(?=.)/g, '$1-');

export function randomCode(n, rand = defaultRand) {
  let out = '';
  for (let i = 0; i < n; i++) out += ALPHABET[rand(ALPHABET.length)];
  return out;
}
function defaultRand(max) {
  // unbiased pick from crypto bytes
  const lim = 256 - (256 % max);
  const b = new Uint8Array(1);
  do { globalThis.crypto.getRandomValues(b); } while (b[0] >= lim);
  return b[0] % max;
}
export const newKey = rand => fmtCode(randomCode(16, rand));

// Small seeded PRNG for stable layouts (jar slips, demo data).
export function mulberry(seed) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
export function hashStr(s) {
  let h = 2166136261;
  for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 16777619); }
  return h >>> 0;
}

// ---------------------------------------------------------------- moments
export function byDay(moments) {
  const map = new Map();
  for (const m of moments) {
    if (!map.has(m.day)) map.set(m.day, []);
    map.get(m.day).push(m);
  }
  return map;
}

export const reactionCount = m => (m.reactions ? m.reactions.length : 0);

// The moment that speaks for a day: most reactions, then the earliest posted.
export function topMoment(list) {
  if (!list || !list.length) return null;
  return [...list].sort((a, b) => reactionCount(b) - reactionCount(a) || (a.created_at < b.created_at ? -1 : 1))[0];
}

export function streakInfo(days, today) {
  let current = 0;
  let d = days.has(today) ? today : addDays(today, -1);
  while (days.has(d)) { current++; d = addDays(d, -1); }
  let longest = 0, run = 0, prev = null;
  for (const s of [...days].sort()) {
    run = prev && diffDays(prev, s) === 1 ? run + 1 : 1;
    if (run > longest) longest = run;
    prev = s;
  }
  return { current, longest, today: days.has(today) };
}

export function personStats(moments, pid, year, today) {
  const mine = moments.filter(m => m.person_id === pid && yearOf(m.day) === year);
  const days = new Set(mine.map(m => m.day));
  const ph = yearPhase(today, year);
  const st = streakInfo(days, today > `${year}-12-31` ? `${year}-12-31` : today);
  const vibes = mine.filter(m => m.vibe).map(m => m.vibe);
  return {
    count: days.size,
    elapsed: ph.phase === 'before' ? 0 : ph.day,
    current: st.current,
    longest: st.longest,
    postedToday: st.today,
    reactions: mine.reduce((n, m) => n + reactionCount(m), 0),
    avgVibe: vibes.length ? vibes.reduce((a, b) => a + b, 0) / vibes.length : null,
  };
}

export const vibeFor = v => VIBES[Math.min(4, Math.max(0, Math.round(v) - 1))];

// Flashbacks: the same date a week, a month, three and six months back.
export function flashbacks(moments, today, limit = 2) {
  const map = byDay(moments);
  const spots = [
    [addDays(today, -7), 'A week ago today'],
    [monthsAgo(today, 1), 'A month ago today'],
    [monthsAgo(today, 3), 'Three months ago'],
    [monthsAgo(today, 6), 'Six months ago'],
    [monthsAgo(today, 12), 'A year ago today'],
  ];
  const out = [];
  for (const [day, label] of spots) {
    const m = topMoment(map.get(day));
    if (m) out.push({ day, label, moment: m, count: map.get(day).length });
    if (out.length >= limit) break;
  }
  return out;
}

// How many paper slips to draw in the jar.
export function jarSlips(count, capacity, max = 120) {
  if (!count) return 0;
  const f = Math.min(1, count / Math.max(1, capacity));
  return Math.min(count, Math.max(1, Math.round(Math.pow(f, 0.6) * max)));
}

// ---------------------------------------------------------------- votes
export function tally(votes, period) {
  const t = new Map();
  for (const v of votes) if (v.period === period) t.set(v.moment_id, (t.get(v.moment_id) || 0) + 1);
  return t;
}

export function winner(votes, period, momentsById) {
  const t = tally(votes, period);
  let best = null;
  for (const [id, n] of t) {
    const m = momentsById.get(id);
    if (!m) continue;
    if (!best || n > best.votes || (n === best.votes && (reactionCount(m) > reactionCount(best.moment)
      || (reactionCount(m) === reactionCount(best.moment) && m.day < best.moment.day)))) {
      best = { moment: m, votes: n };
    }
  }
  return best;
}

// ---------------------------------------------------------------- recaps
export function periodLabel(period) {
  if (period.length === 4) return period;
  const [y, m] = period.split('-').map(Number);
  return `${MONTHS[m - 1]} ${y}`;
}

export function periodDays(period) {
  if (period.length === 4) return daysInYear(+period);
  const [y, m] = period.split('-').map(Number);
  return daysInMonth(y, m - 1);
}

export function periodEnd(period) {
  if (period.length === 4) return `${period}-12-31`;
  const [y, m] = period.split('-').map(Number);
  return `${period}-${pad(daysInMonth(y, m - 1))}`;
}

// Months of the jar's year that have started by today (and have moments, if asked).
export function monthsSoFar(year, today) {
  const out = [];
  for (let m = 1; m <= 12; m++) {
    const key = `${year}-${pad(m)}`;
    if (`${key}-01` > today) break;
    out.push({ period: key, done: periodEnd(key) < today });
  }
  return out;
}

// Each month's pick: the crew's winner, or the most-loved moment if nobody voted.
// These twelve are also the ballot for moment of the year.
export function monthPicks(year, moments, votes) {
  const byId = new Map(moments.map(m => [m.id, m]));
  return Array.from({ length: 12 }, (_, i) => {
    const key = `${year}-${pad(i + 1)}`;
    const w = winner(votes, key, byId);
    const list = moments.filter(m => monthKey(m.day) === key);
    return { period: key, count: list.length, pick: w ? w.moment : topMoment(list), voted: !!w };
  });
}

export function buildRecap(period, { moments, members, bucket = [], votes = [], capsules = [], today }) {
  const isYear = period.length === 4;
  const year = +period.slice(0, 4);
  const inP = moments.filter(m => (isYear ? yearOf(m.day) === year : monthKey(m.day) === period));
  const totalDays = periodDays(period);
  const end = periodEnd(period);
  const elapsed = end <= today ? totalDays : Math.max(0, diffDays(isYear ? `${year}-01-01` : `${period}-01`, today) + 1);
  const days = byDay(inP);
  const people = members.map(mb => {
    const mine = inP.filter(m => m.person_id === mb.person_id);
    const set = new Set(mine.map(m => m.day));
    const st = streakInfo(set, end <= today ? end : today);
    return {
      person_id: mb.person_id, count: set.size, longest: st.longest,
      reactions: mine.reduce((n, m) => n + reactionCount(m), 0),
    };
  }).sort((a, b) => b.count - a.count || b.longest - a.longest);

  const fullHouse = [...days.entries()].filter(([, list]) => members.length > 1 && list.length >= members.length).map(([d]) => d).sort();
  const loved = [...inP].sort((a, b) => reactionCount(b) - reactionCount(a) || (a.day < b.day ? -1 : 1)).filter(m => reactionCount(m) > 0).slice(0, 3);
  const vibeDays = [];
  if (!isYear) {
    for (let i = 1; i <= totalDays; i++) {
      const d = `${period}-${pad(i)}`;
      const vs = (days.get(d) || []).filter(m => m.vibe).map(m => m.vibe);
      vibeDays.push(vs.length ? vs.reduce((a, b) => a + b, 0) / vs.length : null);
    }
  } else {
    for (let i = 1; i <= 12; i++) {
      const key = `${year}-${pad(i)}`;
      const vs = inP.filter(m => monthKey(m.day) === key && m.vibe).map(m => m.vibe);
      vibeDays.push(vs.length ? vs.reduce((a, b) => a + b, 0) / vs.length : null);
    }
  }
  const allVibes = inP.filter(m => m.vibe).map(m => m.vibe);
  const avgVibe = allVibes.length ? allVibes.reduce((a, b) => a + b, 0) / allVibes.length : null;

  const doneInP = bucket.filter(b => b.done_at && (isYear ? new Date(b.done_at).getFullYear() === year : dayStr(new Date(b.done_at)).slice(0, 7) === period));
  const byId = new Map(moments.map(m => [m.id, m]));
  const months = isYear ? monthPicks(year, moments, votes) : [];
  const mosaic = isYear ? months.map(x => x.pick).filter(Boolean)
    : Array.from({ length: totalDays }, (_, i) => topMoment(days.get(`${period}-${pad(i + 1)}`))).filter(Boolean);
  const opened = capsules.filter(c => c.body && !c.to_self && new Date(c.opens_at) <= new Date(`${today}T23:59:59`));

  return {
    period, isYear, label: periodLabel(period), year,
    count: inP.length, totalDays, elapsed,
    daysWithAny: days.size,
    people, fullHouse, loved, vibeDays, avgVibe,
    bucketDone: doneInP, bucketTotal: bucket.length, bucketAllDone: bucket.filter(b => b.done_at).length,
    months, mosaic,
    predictions: opened.filter(c => c.kind === 'prediction'),
    notes: opened.filter(c => c.kind === 'note'),
    winner: winner(votes, period, byId),
  };
}

// ---------------------------------------------------------------- misc
// Where this phone keeps its Share button. iOS 26 tucked it behind a three-dot button and
// iOS 27 behind a three-line one. From iOS 26 on, the "iPhone OS" number a browser reports
// stays at 18, so this goes by Safari's own Version number.
export function shareSpot(ua, shortSide = 0) {
  const safari = Number((ua.match(/Version\/(\d+)/) || [])[1]) || 0;
  if (!safari || /CriOS|FxiOS|EdgiOS|OPT\/|OPiOS|DuckDuckGo|Ddg\/|GSA\//.test(ua)) return 'other';
  if (/iPad/.test(ua) || (/Macintosh/.test(ua) && shortSide >= 700)) return 'ipad';
  return safari >= 27 ? 'lines' : safari === 26 ? 'dots' : 'bar';
}

export function initials(name) {
  return String(name || '?').trim().slice(0, 1).toUpperCase() || '?';
}

export function plural(n, one, many = one + 's') {
  return `${n.toLocaleString('en-US')} ${n === 1 ? one : many}`;
}
