// node test/check.js : checks the rules in js/logic.js and the prompts.
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import * as L from '../js/logic.js';
import { GENERAL, WEEKLY, PREDICTIONS, promptFor, easter } from '../js/prompts.js';

let passed = 0;
const test = (name, fn) => {
  try { fn(); passed++; } catch (e) { console.error(`FAIL ${name}\n  ${e.message}`); process.exitCode = 1; }
};

test('dates', () => {
  assert.equal(L.addDays('2027-01-31', 1), '2027-02-01');
  assert.equal(L.addDays('2027-12-31', 1), '2028-01-01');
  assert.equal(L.addDays('2027-03-14', 1), '2027-03-15'); // US DST change day
  assert.equal(L.addDays('2027-11-07', -1), '2027-11-06');
  assert.equal(L.diffDays('2027-01-01', '2027-12-31'), 364);
  assert.equal(L.dayOfYear('2027-12-31'), 365);
  assert.equal(L.dayOfYear('2028-12-31'), 366);
  assert.equal(L.monthsAgo('2027-03-31', 1), '2027-02-28');
  assert.equal(L.monthsAgo('2027-01-15', 1), '2026-12-15');
  assert.equal(L.monthsAgo('2028-02-29', 12), '2027-02-28');
  assert.equal(L.fmtDay('2027-01-01'), 'Friday, January 1');
  assert.equal(L.fmtShort('2027-07-04'), 'Jul 4');
  assert.equal(L.relDay('2027-05-05', '2027-05-05'), 'Today');
  assert.equal(L.relDay('2027-05-04', '2027-05-05'), 'Yesterday');
  assert.equal(L.relDay('2027-05-02', '2027-05-05'), 'Sunday');
  assert.equal(L.relDay('2026-12-20', '2027-05-05'), 'Dec 20, 2026');
});

test('year phase and posting window', () => {
  const b = L.yearPhase('2026-12-18', 2027);
  assert.equal(b.phase, 'before');
  assert.equal(b.until, 14);
  const d = L.yearPhase('2027-02-01', 2027);
  assert.deepEqual([d.phase, d.day, d.left], ['during', 32, 333]);
  assert.equal(L.yearPhase('2028-01-02', 2027).phase, 'after');
  assert.ok(L.canPostOn('2026-12-18', 2027, '2026-12-18'));
  assert.ok(!L.canPostOn('2026-11-30', 2027, '2026-12-18'));
  assert.ok(!L.canPostOn('2026-12-19', 2027, '2026-12-18'));
  assert.ok(!L.canPostOn('2028-01-01', 2027, '2028-01-05'));
  assert.equal(L.defaultReveal(2027).getMonth(), 11);
  assert.equal(L.fmtCountdown(Date.UTC(2027, 0, 3), Date.UTC(2027, 0, 1)), '2 days');
  assert.equal(L.fmtCountdown(Date.UTC(2027, 0, 1, 5), Date.UTC(2027, 0, 1, 2, 30)), '2 hr 30 min');
  assert.equal(L.fmtCountdown(0, 5), 'now');
});

test('streaks', () => {
  const days = new Set(['2027-01-01', '2027-01-02', '2027-01-03', '2027-01-05', '2027-01-06']);
  assert.deepEqual(L.streakInfo(days, '2027-01-06'), { current: 2, longest: 3, today: true });
  // today not posted yet: the streak from yesterday still counts
  assert.deepEqual(L.streakInfo(days, '2027-01-07'), { current: 2, longest: 3, today: false });
  assert.equal(L.streakInfo(days, '2027-01-08').current, 0);
  assert.equal(L.streakInfo(new Set(), '2027-01-08').longest, 0);
});

test('person stats', () => {
  const ms = [
    { person_id: 'a', day: '2027-01-01', vibe: 4, reactions: [{}, {}] },
    { person_id: 'a', day: '2027-01-02', vibe: 2, reactions: [] },
    { person_id: 'a', day: '2026-12-20', vibe: 5, reactions: [{}] },
    { person_id: 'b', day: '2027-01-02', vibe: 5, reactions: [] },
  ];
  const s = L.personStats(ms, 'a', 2027, '2027-01-03');
  assert.deepEqual([s.count, s.elapsed, s.current, s.longest, s.reactions, s.avgVibe], [2, 3, 2, 2, 2, 3]);
  assert.equal(s.postedToday, false);
});

test('flashbacks pick the most-loved moment of each spot', () => {
  const ms = [
    { id: 1, day: '2027-03-01', reactions: [], created_at: '1' },
    { id: 2, day: '2027-03-01', reactions: [{}], created_at: '2' },
    { id: 3, day: '2027-02-08', reactions: [], created_at: '3' },
  ];
  const f = L.flashbacks(ms, '2027-03-08');
  assert.deepEqual(f.map(x => [x.label, x.moment.id]), [['A week ago today', 2], ['A month ago today', 3]]);
});

test('codes and keys', () => {
  assert.equal(L.fmtCode('abcd2345'), 'ABCD-2345');
  assert.equal(L.normCode(' ab-cd 23 '), 'ABCD23');
  const k = L.newKey();
  assert.match(k, /^[2-9A-HJKMNP-Z]{4}(-[2-9A-HJKMNP-Z]{4}){3}$/);
  assert.equal(L.ALPHABET.length, 31);
  assert.ok(!/[01ILO]/.test(L.ALPHABET));
  const seen = new Set(Array.from({ length: 2000 }, () => L.randomCode(1)));
  assert.equal(seen.size, 31);
});

test('jar slips grow with the year', () => {
  assert.equal(L.jarSlips(0, 1825), 0);
  assert.equal(L.jarSlips(3, 1825), 3);
  assert.equal(L.jarSlips(1825, 1825), 120);
  assert.ok(L.jarSlips(400, 1825) < L.jarSlips(900, 1825));
});

test('votes: most votes, then most reactions, then earliest', () => {
  const byId = new Map([
    ['x', { id: 'x', day: '2027-01-05', reactions: [{}] }],
    ['y', { id: 'y', day: '2027-01-03', reactions: [{}] }],
    ['z', { id: 'z', day: '2027-01-02', reactions: [] }],
  ]);
  const votes = [
    { period: '2027-01', moment_id: 'x' }, { period: '2027-01', moment_id: 'y' },
    { period: '2027-01', moment_id: 'z' }, { period: '2027-02', moment_id: 'z' },
  ];
  assert.equal(L.winner(votes, '2027-01', byId).moment.id, 'y');
  assert.equal(L.tally(votes, '2027-02').get('z'), 1);
  assert.equal(L.winner([], '2027-01', byId), null);
});

test('month recap', () => {
  const members = [{ person_id: 'a' }, { person_id: 'b' }];
  const moments = [
    { id: 1, person_id: 'a', day: '2027-01-01', vibe: 5, reactions: [{}, {}], created_at: '1' },
    { id: 2, person_id: 'b', day: '2027-01-01', vibe: 3, reactions: [], created_at: '2' },
    { id: 3, person_id: 'a', day: '2027-01-02', vibe: 4, reactions: [{}], created_at: '3' },
    { id: 4, person_id: 'b', day: '2027-02-01', vibe: 1, reactions: [], created_at: '4' },
  ];
  const r = L.buildRecap('2027-01', { moments, members, today: '2027-02-03' });
  assert.equal(r.label, 'January 2027');
  assert.equal(r.count, 3);
  assert.equal(r.elapsed, 31);
  assert.deepEqual(r.fullHouse, ['2027-01-01']);
  assert.equal(r.people[0].person_id, 'a');
  assert.equal(r.loved[0].id, 1);
  assert.equal(r.mosaic.length, 2);
  assert.equal(r.vibeDays.length, 31);
  assert.equal(r.vibeDays[0], 4);
  const y = L.buildRecap('2027', { moments, members, today: '2028-01-01' });
  assert.equal(y.months.length, 12);
  assert.equal(y.count, 4);
  assert.equal(y.mosaic.length, 2);
  const soFar = L.buildRecap('2027-02', { moments, members, today: '2027-02-03' });
  assert.equal(soFar.elapsed, 3);
  assert.deepEqual(L.monthsSoFar(2027, '2027-02-03'), [{ period: '2027-01', done: true }, { period: '2027-02', done: false }]);
});

test('prompts', () => {
  assert.equal(new Set(GENERAL).size, GENERAL.length, 'duplicate general prompt');
  assert.equal(new Set(WEEKLY).size, WEEKLY.length, 'duplicate weekly prompt');
  for (const p of [...GENERAL, ...WEEKLY, ...PREDICTIONS]) assert.ok(p.length > 5 && p.length <= 200, p);
  assert.equal(easter(2027), '2027-03-28');
  assert.equal(easter(2028), '2028-04-16');
  assert.match(promptFor('2027-11-25'), /Thanksgiving/);
  assert.match(promptFor('2027-05-09'), /Mother/);
  assert.match(promptFor('2027-06-20'), /Father/);
  assert.match(promptFor('2027-01-01'), /First moment/);
  assert.match(promptFor('2027-04-10'), /Day 100/);
  assert.match(promptFor('2027-07-02'), /Halfway/);
  assert.match(promptFor('2027-10-27'), /last 65 days/);
  for (const y of [2026, 2027, 2028]) {
    const general = new Map();
    let d = `${y}-01-01`;
    for (let i = 0; i < L.daysInYear(y); i++) {
      const p = promptFor(d);
      assert.ok(p, `no prompt for ${d}`);
      if (GENERAL.includes(p)) general.set(p, (general.get(p) || 0) + 1);
      d = L.addDays(d, 1);
    }
    const repeats = [...general.values()].filter(n => n > 1).length;
    assert.equal(repeats, 0, `${y} repeats ${repeats} prompts`);
  }
  assert.notEqual(promptFor('2027-03-02'), promptFor('2027-03-03'));
});

test('Home Screen steps start at the button this phone really has', () => {
  const iphone = rest => `Mozilla/5.0 (iPhone; CPU iPhone OS 18_7 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) ${rest}`;
  const safari = v => iphone(`Version/${v} Mobile/15E148 Safari/604.1`);
  const desktop = 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/27.0 Safari/605.1.15';
  assert.equal(L.shareSpot(safari('27.1'), 390), 'lines');
  assert.equal(L.shareSpot(safari('28.0'), 390), 'lines'); // newer than we know about: treat it like the latest
  assert.equal(L.shareSpot(safari('26.5'), 390), 'dots');
  assert.equal(L.shareSpot(safari('18.6'), 390), 'bar');
  assert.equal(L.shareSpot(desktop, 820), 'ipad'); // iPads call themselves Macs
  assert.equal(L.shareSpot(desktop, 390), 'lines'); // so does an iPhone asking for the desktop site
  for (const rest of ['CriOS/143.0.7499.92 Mobile/15E148 Safari/604.1', 'FxiOS/146.0 Mobile/15E148 Safari/605.1.15',
    'Version/26.0 EdgiOS/143.0.0.0 Mobile/15E148 Safari/605.1.15', 'Version/26.0 Mobile/15E148 DuckDuckGo/7 Safari/605.1.15', 'Mobile/22H20']) {
    assert.equal(L.shareSpot(iphone(rest), 390), 'other', rest);
  }
});

test('offline list has every file, and they all exist', () => {
  const root = path.join(path.dirname(fileURLToPath(import.meta.url)), '..');
  const sw = fs.readFileSync(path.join(root, 'sw.js'), 'utf8');
  const shell = [...sw.slice(sw.indexOf('SHELL'), sw.indexOf('];')).matchAll(/'\.\/([^']*)'/g)].map(m => m[1]).filter(Boolean);
  for (const f of shell) assert.ok(fs.existsSync(path.join(root, f)), `sw.js lists ${f}, which doesn't exist`);
  const js = fs.readdirSync(path.join(root, 'js')).map(f => `js/${f}`);
  for (const f of [...js, 'css/app.css', 'index.html']) assert.ok(shell.includes(f), `sw.js is missing ${f}`);
  const html = fs.readFileSync(path.join(root, 'index.html'), 'utf8');
  for (const [, f] of html.matchAll(/(?:src|href)="((?!https?:)[^"#]+)"/g)) assert.ok(fs.existsSync(path.join(root, f)), `index.html points at ${f}`);
});

test('reminders are valid calendar files for the whole year', () => {
  const dir = path.join(path.dirname(fileURLToPath(import.meta.url)), '..', 'reminders');
  const files = fs.readdirSync(dir);
  assert.equal(files.length, 4);
  for (const f of files) {
    const t = fs.readFileSync(path.join(dir, f), 'utf8');
    assert.match(t, /^BEGIN:VCALENDAR\r\n/);
    assert.match(t, /RRULE:FREQ=DAILY;UNTIL=20271231T235959\r\n/);
    assert.ok(t.split('\r\n').every(l => Buffer.byteLength(l) <= 75), `${f} has a line over 75 bytes`);
  }
});

console.log(`${passed} checks passed, ${GENERAL.length} daily prompts, ${WEEKLY.length} weekly`);
