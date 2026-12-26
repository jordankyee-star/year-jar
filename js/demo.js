// Year Jar: a made-up crew's year, so people can see what a full jar looks like
// before they start one. Nothing here is saved or sent anywhere.
import { REACTIONS, addDays, mulberry, pad, parseDay } from './logic.js';
import { PREDICTIONS, promptFor } from './prompts.js';
import { paintDemo } from './photos.js';

export const DEMO_YEAR = 2027;
export const DEMO_TODAY = '2027-10-12';

const PEOPLE = [
  { id: 'me', name: 'You', color: '#FF5A47', emoji: '🦊' },
  { id: 'maya', name: 'Maya', color: '#3D8BFF', emoji: '🌻' },
  { id: 'leo', name: 'Leo', color: '#3CC46B', emoji: '🐸' },
  { id: 'priya', name: 'Priya', color: '#C356E8', emoji: '🦋' },
  { id: 'sam', name: 'Sam', color: '#FF9A2E', emoji: '🎧' },
];
const HABIT = { me: 0.84, maya: 0.93, leo: 0.64, priya: 0.81, sam: 0.72 };

const CAPTIONS = {
  snow: ['First real snow of the year', 'Built a very sad snowman', 'Snow day means no plans'],
  coffee: ['The new café on 5th is the real deal', 'Coffee and a quiet morning', 'Third coffee, no regrets'],
  sunset: ['The sky did that tonight', 'Pulled over for this one', 'Golden hour on the walk home'],
  beach: ['Toes in the sand, finally', 'Found the quiet end of the beach', 'Beach day, mild sunburn'],
  pizza: ['Friday pizza tradition lives on', 'Homemade dough attempt #3. Getting there', "Best slice in town, don't argue"],
  dog: ['Met the goodest boy on my run', 'Biscuit learned to sit (sort of)', 'Dog park chaos'],
  cat: ['She chose my laptop again', 'Cat tax', 'Napping professional'],
  concert: ['Front row and my ears are ringing', 'They played THE song', 'Concert with the crew!!'],
  hike: ['Made it to the top, legs are jelly', 'Muddy trail, worth it', 'Summit snacks hit different'],
  books: ['Finished it in one sitting', 'Library haul', 'Rainy day and a new book'],
  flowers: ['Spring finally showed up', 'Farmers market tulips', 'The tree outside exploded with flowers'],
  game: ['Beat the final boss at 1 AM', 'Game night got competitive', 'Co-op with Leo till midnight'],
  cake: ['Happy birthday Priya!!', "Baked a cake that didn't collapse", 'Cake for breakfast, why not'],
  city: ['City lights from the rooftop', 'Got lost downtown on purpose', 'Day trip into the city'],
  rain: ['Rain all day, stayed in', 'Puddle jumping on the way home', 'Cozy rain sounds'],
  pool: ['Cannonball contest (I lost)', 'Pool day!', 'First swim of summer'],
  bike: ['Biked to work for once', 'New bike route along the river', 'Flat tire, long walk home'],
  plant: ['My plant has a new leaf!', 'Repotted everything', 'Plant shopping again, oops'],
  ramen: ['Ramen night with Maya', 'Made ramen from scratch (eight hours)', 'Spicy level 3 was a mistake'],
  movie: ['Movie night pick was a hit', 'Cried at an animated movie, no shame', 'Popcorn and a double feature'],
  stars: ['Saw a shooting star!!', 'So many stars out here', 'Stargazing on the roof'],
  soccer: ['We won 3-2!', 'Pickup game at the park', 'Sore but happy'],
  leaves: ['The trees are on fire (colors)', 'Leaf pile, instant joy', 'Fall walk in the park'],
  tacos: ['Taco Tuesday champion', 'Food truck find of the year', 'Tacos on the curb with the crew'],
  icecream: ['Ice cream for dinner', 'Two scoops, obviously', 'Heatwave survival'],
  fireworks: ['Happy New Year from us!', 'Fireworks over the lake', 'Sparklers in the backyard'],
  pumpkin: ['Pumpkin carving night', 'The corn maze won', 'Spooky season starts now'],
  tree: ['Tree is up!', 'Lights everywhere', 'Holiday market'],
  train: ['Weekend trip, window seat', 'Train to see grandma', 'Commute views'],
  cookie: ['Cookie experiment: success', "Grandma's recipe", 'Cookies for the whole office'],
};
const WORDS = [
  'Called my grandma for an hour. Best part of the week.', 'Quiet day. Made soup. Felt like a reset.', 'Got the job!!!',
  'Ran 5K without stopping for the first time', 'Said yes to the thing I was scared of', 'Long talk on the porch until 1 AM',
  'Finally cleaned my room. Who am I', 'Learned three chords on guitar', 'Booked the trip!!', 'Rain, tea and a good book',
  'Laughed so hard at lunch I cried', 'Small win: inbox zero', 'Sunday reset complete', 'Tried pottery. Made a bowl. Sort of.',
];
const SEASON = [
  ['snow', 'coffee', 'books', 'game', 'movie', 'ramen', 'cat', 'rain', 'city', 'cookie'],
  ['snow', 'coffee', 'cake', 'movie', 'books', 'ramen', 'game', 'cat', 'city', 'pizza'],
  ['rain', 'coffee', 'flowers', 'plant', 'bike', 'dog', 'books', 'game', 'soccer', 'pizza'],
  ['flowers', 'plant', 'bike', 'dog', 'rain', 'coffee', 'hike', 'soccer', 'tacos'],
  ['flowers', 'hike', 'bike', 'tacos', 'dog', 'sunset', 'soccer', 'plant', 'icecream'],
  ['beach', 'pool', 'sunset', 'icecream', 'hike', 'concert', 'tacos', 'bike', 'stars'],
  ['beach', 'pool', 'icecream', 'sunset', 'concert', 'stars', 'hike', 'pizza'],
  ['beach', 'pool', 'sunset', 'icecream', 'stars', 'concert', 'train', 'hike', 'tacos'],
  ['coffee', 'books', 'soccer', 'city', 'train', 'sunset', 'hike', 'tacos', 'leaves'],
  ['leaves', 'pumpkin', 'coffee', 'movie', 'hike', 'rain', 'cat', 'game'],
  ['leaves', 'coffee', 'cookie', 'rain', 'movie', 'books', 'game', 'ramen'],
  ['tree', 'snow', 'cookie', 'coffee', 'movie'],
];
const SPECIAL = { '01-01': 'fireworks', '07-04': 'fireworks', '10-31': 'pumpkin', '12-25': 'tree', '02-11': 'cake' };
const COMMENTS = ['I love this!!', 'wait where is this', 'jealous', 'this is so you', 'core memory', 'we need to go back',
  'the lighting!!', 'iconic', 'why was I not invited', 'okay this made my day', 'framing this', 'never forget'];

function at(day, hour, min) {
  const d = parseDay(day);
  d.setHours(hour, min, 0, 0);
  return d.toISOString();
}

function build(todayStr) {
  const rnd = mulberry(4242);
  const pick = list => list[Math.floor(rnd() * list.length)];
  const moments = [];
  const comments = new Map();
  let n = 0;
  const posted = {};
  const lastDay = todayStr < `${DEMO_YEAR}-12-31` ? todayStr : `${DEMO_YEAR}-12-31`;
  for (let day = `${DEMO_YEAR - 1}-12-27`; day <= lastDay; day = addDays(day, 1)) {
    const prologue = day < `${DEMO_YEAR}-01-01`;
    for (const p of PEOPLE) {
      if (day === todayStr && p.id === 'me') continue;
      const base = HABIT[p.id] * (prologue ? 0.5 : 1);
      const chance = posted[p.id] === addDays(day, -1) ? Math.min(0.97, base + 0.08) : base - 0.12;
      if (rnd() > chance) continue;
      posted[p.id] = day;
      const month = parseDay(day).getMonth();
      const special = SPECIAL[day.slice(5)];
      const scene = special || pick(SEASON[month]);
      const words = !special && rnd() < 0.14;
      const id = `m${++n}`;
      const seed = Math.floor(rnd() * 1e6) + 1;
      const hour = 8 + Math.floor(rnd() * 15);
      const created = at(day, hour, Math.floor(rnd() * 60));
      const r = rnd();
      const vibe = rnd() < 0.82 ? (r < 0.05 ? 1 : r < 0.17 ? 2 : r < 0.42 ? 3 : r < 0.77 ? 4 : 5) : null;
      const m = {
        id, group_id: 'demo', person_id: p.id, day, vibe,
        caption: words ? pick(WORDS) : pick(CAPTIONS[scene]),
        prompt: special && !prologue ? promptFor(day) : null,
        photo_path: words ? null : `demo:${scene}:${seed}`,
        thumb_path: words ? null : `demo:${scene}:${seed}:t`,
        photo_w: words ? null : 1080, photo_h: words ? null : 1350,
        bg: words ? Math.floor(rnd() * 8) : null,
        created_at: created, updated_at: created, reactions: [],
      };
      for (const q of PEOPLE) {
        if (q.id !== p.id && rnd() < 0.46) m.reactions.push({ person_id: q.id, emoji: rnd() < 0.45 ? '❤️' : pick(REACTIONS) });
      }
      if (rnd() < 0.12) {
        const list = [];
        const k = 1 + Math.floor(rnd() * 3);
        for (let i = 0; i < k; i++) {
          const who = pick(PEOPLE.filter(q => q.id !== p.id));
          list.push({ id: `c${n}-${i}`, person_id: who.id, body: pick(COMMENTS), created_at: at(day, Math.min(23, hour + 1 + i), 10 + i * 7) });
        }
        comments.set(id, list);
      }
      m.ncomments = (comments.get(id) || []).length;
      moments.push(m);
    }
  }
  const reveal = new Date(DEMO_YEAR, 11, 31, 19, 0, 0).toISOString();
  const capsules = [
    { id: 'k1', person_id: 'maya', kind: 'note', to_self: false, question: null, opens_at: new Date(DEMO_YEAR, 6, 1, 9).toISOString(), created_at: at(`${DEMO_YEAR}-01-02`, 21, 4),
      body: "Happy (half) new year, crew! Writing this on January 2nd with a sore throat and a full heart. By the time you read this I hope we did the lake trip. If we didn't, we're doing it in August. No excuses. Love you all." },
    { id: 'k2', person_id: 'sam', kind: 'note', to_self: false, question: null, opens_at: new Date(DEMO_YEAR, 8, 1, 9).toISOString(), created_at: at(`${DEMO_YEAR}-01-09`, 22, 40),
      body: "I bet we're still arguing about the best pizza place. It's Gino's. It was always Gino's." },
  ];
  const sealed = [
    { id: 's1', person_id: 'leo', kind: 'note', to_self: false, opens_at: reveal, created_at: at(`${DEMO_YEAR}-01-01`, 13, 0) },
    { id: 's2', person_id: 'priya', kind: 'note', to_self: false, opens_at: new Date(DEMO_YEAR, 10, 1, 9).toISOString(), created_at: at(`${DEMO_YEAR}-03-14`, 20, 0) },
  ];
  // [question number, answer]
  const predictions = {
    maya: [[0, 'Unstoppable.'], [1, 'Learn to surf (and stand up at least once)'], [2, 'Leo, because he finally starts the band'], [3, 'Lisbon!!'], [4, 'Reading before bed']],
    sam: [[0, 'Chaotic, in a good way'], [1, 'Win karaoke night. Finally.'], [7, "At Maya's, obviously"]],
    priya: [[0, 'Bloom'], [1, 'Run a half marathon'], [3, 'Japan'], [4, 'Morning walks']],
  };
  let s = 3;
  for (const [pid, answers] of Object.entries(predictions)) {
    answers.forEach(([qi, a], i) => {
      sealed.push({ id: `s${s++}`, person_id: pid, kind: 'prediction', to_self: false, opens_at: reveal, created_at: at(`${DEMO_YEAR}-01-01`, 15, i), _body: a, _q: PREDICTIONS[qi] });
    });
  }
  const done = (title, day, by) => ({ id: `b${title.length}${day}`, title, added_by: 'maya', done_at: day ? at(day, 18, 0) : null, done_by: by, moment_id: null, created_at: at(`${DEMO_YEAR - 1}-12-29`, 20, 0) });
  const bucket = [
    done('Lake weekend', `${DEMO_YEAR}-08-14`, 'maya'), done('Karaoke night (everyone sings)', `${DEMO_YEAR}-02-20`, 'sam'),
    done('See a meteor shower', `${DEMO_YEAR}-08-12`, 'leo'), done('Cook a five-course dinner together', null, null),
    done('Road trip to the coast', `${DEMO_YEAR}-06-26`, 'priya'), done('Run a 5K together', `${DEMO_YEAR}-05-15`, 'me'),
    done('Camp under the stars', `${DEMO_YEAR}-07-24`, 'leo'), done('Try a new restaurant every month', null, null),
    done('Matching Halloween costumes', null, null), done('Learn one dance, perform it badly', `${DEMO_YEAR}-03-08`, 'priya'),
    done('Go to a concert together', `${DEMO_YEAR}-06-12`, 'sam'), done("New Year's Eve at Maya's", null, null),
  ].map((b, i) => ({ ...b, id: `b${i + 1}` }));
  const votes = [];
  for (let mo = 1; mo <= 9; mo++) {
    const key = `${DEMO_YEAR}-${pad(mo)}`;
    const inMonth = moments.filter(m => m.day.startsWith(key)).sort((a, b) => b.reactions.length - a.reactions.length);
    for (const p of PEOPLE) {
      if (p.id === 'me' && mo === 9) continue;
      const choices = inMonth.filter(m => m.person_id !== p.id).slice(0, 4);
      if (!choices.length) continue;
      const choice = choices[Math.floor(rnd() * Math.min(choices.length, 3))];
      votes.push({ period: key, voter: p.id, moment_id: choice.id });
    }
  }
  return { moments, comments, capsules, sealed, bucket, votes };
}

// todayStr lets tests stand on another day (?demo=1&on=2027-12-31)
export function demoApi(todayStr = DEMO_TODAY) {
  const data = build(todayStr);
  const blobs = new Map();
  const group = {
    id: 'demo', name: 'The Lake Crew', year: DEMO_YEAR, invite_code: 'DEMOJAR7', hide_until_posted: true,
    reveal_at: new Date(DEMO_YEAR, 11, 31, 19, 0, 0).toISOString(), created_by: 'maya', created_at: at(`${DEMO_YEAR - 1}-12-20`, 12, 0),
  };
  const members = PEOPLE.map((p, i) => ({ person_id: p.id, role: p.id === 'maya' ? 'owner' : 'member', joined_at: at(`${DEMO_YEAR - 1}-12-2${i}`, 12, 0), person: { ...p } }));
  const me = { ...PEOPLE[0], created_at: members[0].joined_at };
  let ids = 0;
  const clone = v => JSON.parse(JSON.stringify(v));
  const nowIso = () => { const d = new Date(); const t = parseDay(todayStr); t.setHours(d.getHours(), d.getMinutes(), d.getSeconds()); return t.toISOString(); };

  return {
    kind: 'demo',
    myId: 'me',
    sealedPreview: () => data.sealed.filter(s => s._body).map(s => ({ id: s.id, person_id: s.person_id, kind: 'prediction', to_self: false, question: s._q, body: s._body, opens_at: s.opens_at, created_at: s.created_at })),
    async me() { return { ...me }; },
    async groups() { return [{ ...group }]; },
    async load() {
      return {
        group: { ...group }, members: clone(members), moments: clone(data.moments),
        capsules: [...clone(data.capsules), ...this.sealedPreview().filter(c => c.opens_at <= nowIso())],
        sealed: data.sealed.filter(s => s.opens_at > nowIso()).map(({ _body, _q, ...s }) => ({ ...s })), bucket: clone(data.bucket), votes: clone(data.votes),
      };
    },
    async updateMe(patch) { Object.assign(me, patch); Object.assign(members[0].person, patch); },
    async updateGroup(gid, patch) { Object.assign(group, patch); },
    async newCode() { group.invite_code = 'DEMO' + Math.floor(1000 + Math.random() * 8999); return group.invite_code; },
    async saveMoment(gid, d) {
      const old = data.moments.find(m => m.person_id === 'me' && m.day === d.day);
      const m = old || { id: `new${++ids}`, group_id: 'demo', person_id: 'me', day: d.day, reactions: [], ncomments: 0, created_at: nowIso() };
      if (d.photo === null) { m.photo_path = m.thumb_path = null; m.photo_w = m.photo_h = null; }
      if (d.photo) {
        const base = `mem:${m.id}:${++ids}`;
        blobs.set(`${base}.jpg`, d.photo.full); blobs.set(`${base}_t.jpg`, d.photo.thumb);
        m.photo_path = `${base}.jpg`; m.thumb_path = `${base}_t.jpg`; m.photo_w = d.photo.w; m.photo_h = d.photo.h;
      }
      Object.assign(m, { caption: d.caption || '', prompt: d.prompt || null, vibe: d.vibe || null, bg: m.photo_path ? null : (d.bg ?? 0), updated_at: nowIso() });
      if (!old) data.moments.push(m);
      return clone(m);
    },
    async deleteMoment(m) { data.moments = data.moments.filter(x => x.id !== m.id); },
    async react(m, emoji) {
      const t = data.moments.find(x => x.id === m.id);
      if (!t) return;
      t.reactions = t.reactions.filter(r => r.person_id !== 'me');
      if (emoji) t.reactions.push({ person_id: 'me', emoji });
    },
    async comments(mid) { return clone(data.comments.get(mid) || []); },
    async addComment(mid, body) {
      const c = { id: `c-new${++ids}`, person_id: 'me', body, created_at: nowIso() };
      if (!data.comments.has(mid)) data.comments.set(mid, []);
      data.comments.get(mid).push(c);
      const t = data.moments.find(x => x.id === mid);
      if (t) t.ncomments = data.comments.get(mid).length;
      return { ...c };
    },
    async deleteComment(id) {
      for (const [mid, list] of data.comments) {
        const i = list.findIndex(c => c.id === id);
        if (i >= 0) { list.splice(i, 1); const t = data.moments.find(x => x.id === mid); if (t) t.ncomments = list.length; }
      }
    },
    async addCapsules(gid, list) {
      const rows = list.map(c => ({ id: `k-new${++ids}`, person_id: 'me', kind: c.kind, to_self: !!c.to_self, question: c.question || null, body: c.body, opens_at: c.opens_at, created_at: nowIso() }));
      data.capsules.push(...rows);
      return clone(rows);
    },
    async deleteCapsule(id) { data.capsules = data.capsules.filter(c => c.id !== id); },
    async addBucket(gid, title) {
      const b = { id: `b-new${++ids}`, title, added_by: 'me', done_at: null, done_by: null, moment_id: null, created_at: nowIso() };
      data.bucket.push(b);
      return { ...b };
    },
    async setBucket(id, patch) {
      const b = data.bucket.find(x => x.id === id);
      if (!b) return null;
      Object.assign(b, patch);
      if ('done_at' in patch) { b.done_by = patch.done_at ? 'me' : null; if (!patch.done_at) b.moment_id = null; }
      return { ...b };
    },
    async deleteBucket(id) { data.bucket = data.bucket.filter(b => b.id !== id); },
    async vote(gid, period, momentId) {
      data.votes = data.votes.filter(v => !(v.period === period && v.voter === 'me'));
      data.votes.push({ period, voter: 'me', moment_id: momentId });
    },
    async unvote(gid, period) { data.votes = data.votes.filter(v => !(v.period === period && v.voter === 'me')); },
    async removeMember(gid, pid) { const i = members.findIndex(m => m.person_id === pid); if (i >= 0) members.splice(i, 1); },
    async photo(path) {
      if (path.startsWith('mem:')) return blobs.get(path);
      return paintDemo(path);
    },
    now: nowIso,
    today: todayStr,
  };
}
