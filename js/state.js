// Year Jar: app state and the questions every screen asks of it.
import { byDay, dayStr } from './logic.js';

export const S = {
  api: null,
  mode: 'live',        // 'live' | 'demo'
  profile: '',         // ?as=name keeps a second test profile apart on one computer
  me: null,
  groups: [],
  gid: null,
  g: null,             // the open jar: group, members, moments, capsules, sealed, bucket, votes, people
  tab: 'today',
  yearWho: 'all',
  yearVibes: false,
  ob: null,            // onboarding flow, when active
  inputs: {},          // text typed into fields that get redrawn
  offline: false,
  installEvent: null,
};

export const store = {
  key: k => `yj.${S.profile ? S.profile + '.' : ''}${S.mode === 'demo' ? 'demo.' : ''}${k}`,
  get(k, fallback = null) {
    try { const v = localStorage.getItem(this.key(k)); return v == null ? fallback : JSON.parse(v); } catch { return fallback; }
  },
  set(k, v) { try { localStorage.setItem(this.key(k), JSON.stringify(v)); } catch { /* storage full or blocked */ } },
  del(k) { try { localStorage.removeItem(this.key(k)); } catch { /* ignore */ } },
  wipe() { try { for (const k of Object.keys(localStorage)) if (k.startsWith(this.key(''))) localStorage.removeItem(k); } catch { /* ignore */ } },
};

export const today = () => (S.mode === 'demo' ? S.api.today : dayStr(new Date()));
export const nowMs = () => (S.mode === 'demo' ? new Date(S.api.now()).getTime() : Date.now());

function norm(m) {
  const n = Array.isArray(m.comments) ? (m.comments[0] ? m.comments[0].count : 0) : m.ncomments;
  const { comments, ...rest } = m;
  return { ...rest, reactions: m.reactions || [], ncomments: n || 0 };
}

const order = (a, b) => (a.day < b.day ? -1 : a.day > b.day ? 1 : a.created_at < b.created_at ? -1 : 1);

export function setJar(d) {
  const people = new Map();
  for (const m of d.members) if (m.person) people.set(m.person_id, m.person);
  if (S.me && people.has(S.me.id)) people.set(S.me.id, { ...people.get(S.me.id), ...S.me });
  S.g = {
    group: d.group, members: d.members, people,
    moments: d.moments.map(norm).sort(order),
    capsules: d.capsules || [], sealed: d.sealed || [], bucket: d.bucket || [], votes: d.votes || [],
    v: (S.g ? S.g.v : 0) + 1,
  };
}

export function putMoment(m) {
  const n = norm(m);
  const i = S.g.moments.findIndex(x => x.id === n.id || (x.person_id === n.person_id && x.day === n.day));
  if (i >= 0) S.g.moments[i] = { ...S.g.moments[i], ...n };
  else S.g.moments.push(n);
  S.g.moments.sort(order);
  S.g.v++;
}

export function dropMoment(id) {
  S.g.moments = S.g.moments.filter(m => m.id !== id);
  S.g.v++;
}

export const touch = () => { if (S.g) S.g.v++; };

// Derived lookups, rebuilt only when the jar's data changes.
export function D() {
  const g = S.g;
  if (g._d && g._d.v === g.v) return g._d;
  const d = { v: g.v, byDay: byDay(g.moments), byId: new Map(g.moments.map(m => [m.id, m])) };
  g._d = d;
  return d;
}

const FORMER = { name: 'Someone', color: '#9AA0A6', emoji: '👋' };
export const person = id => (S.g && S.g.people.get(id)) || (S.me && S.me.id === id ? S.me : { id, ...FORMER });
export const group = () => (S.g ? S.g.group : null);
export const isOwner = () => !!(S.g && S.g.members.find(m => m.person_id === S.me.id && m.role === 'owner'));
export const myMoment = day => (D().byDay.get(day) || []).find(m => m.person_id === S.me.id) || null;
export const postedToday = () => !!myMoment(today());

// Today's moments stay blurred until you add your own (if the jar wants that).
export const locked = m => !!(group() && group().hide_until_posted && m.person_id !== S.me.id && m.day === today() && !postedToday());
