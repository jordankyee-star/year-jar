// Checks sql/*.sql and tries to break the privacy rules: node test/db.mjs (see pg.mjs)
import assert from 'node:assert/strict';
import { freshDb } from './pg.mjs';

const db = await freshDb();
let n = 0;
const uid = k => `00000000-0000-4000-8000-${String(k).padStart(12, '0')}`;
const root = async (sql, p = []) => (await db.query(sql, p)).rows;
// run as a signed-in phone, the way PostgREST does
async function as(k, sql, p = [], role = 'authenticated') {
  return db.transaction(async tx => {
    await tx.query(`select set_config('request.jwt.claims', $1, true)`, [k ? JSON.stringify({ sub: uid(k), role }) : '']);
    await tx.exec(`set local role ${role}`);
    const r = await tx.query(sql, p);
    return Object.assign(r.rows, { hit: r.affectedRows });
  });
}
const no = async (name, promise, re) => {
  n++;
  try { await promise; } catch (e) { assert.match(e.message, re, `${name}: wrong error "${e.message}"`); return; }
  assert.fail(`${name}: should have been refused`);
};
const yes = (name, ok) => { n++; assert.ok(ok, name); };
const eq = (name, a, b) => { n++; assert.deepEqual(a, b, name); };

const [A, B, C, E, F] = [1, 2, 3, 5, 6];
for (const k of [A, B, C, E, F]) await root('insert into auth.users values ($1)', [uid(k)]);
const KEY = { [A]: 'AAAA-2222-BBBB-3333', [B]: 'CCCC-4444-DDDD-5555', [C]: 'EEEE-6666-FFFF-7777' };
const who = {};
for (const [k, name] of [[A, 'Ana'], [B, 'Ben'], [C, 'Cal']]) {
  who[k] = (await as(k, 'select public.create_person($1,$2,$3,$4) as p', [name, '#FF5A47', '🦊', KEY[k]]))[0].p.id;
}

// ---- profiles
await no('second profile on one phone', as(A, "select public.create_person('X','#FF5A47','🦊','ZZZZ-ZZZZ-ZZZZ-ZZZZ')"), /already has a profile/);
await no('short key', as(E, "select public.create_person('X','#FF5A47','🦊','SHORT')"), /too short/);
await no('key hashes stay private', as(A, 'select * from public.person_keys'), /permission denied/);
await no('nobody can claim a person by inserting a device', as(E, 'insert into public.devices (auth_uid, person_id) values ($1,$2)', [uid(E), who[A]]), /permission denied/);
eq('strangers cannot see each other', (await as(C, 'select name from public.people')).map(r => r.name), ['Cal']);

// ---- jars
const reveal = '2027-12-31T19:00:00-06:00';
await no('reveal date must fit the year', as(A, "select * from public.create_group('X', 2027, '2029-01-01')"), /near the end/);
const g = (await as(A, 'select * from public.create_group($1,2027,$2)', ['Test jar', reveal]))[0];
const other = (await as(C, 'select * from public.create_group($1,2027,$2)', ['Other jar', reveal]))[0];
yes('invite code is 8 safe characters', /^[2-9A-HJKMNP-Z]{8}$/.test(g.invite_code));
eq('outsiders see no jar', (await as(C, 'select * from public.groups where id=$1', [g.id])).length, 0);
const peek = (await as(C, 'select public.peek_group($1) as p', [g.invite_code]))[0].p;
eq('invite preview', [peek.name, peek.already, peek.members.map(m => m.name)], ['Test jar', false, ['Ana']]);
eq('bad code previews nothing', (await as(C, "select public.peek_group('NOPE2222') as p"))[0].p, null);
await no('bad code cannot join', as(B, "select * from public.join_group('NOPE2222')"), /didn't work/);
await as(B, 'select * from public.join_group($1)', [`${g.invite_code.slice(0, 4)}-${g.invite_code.slice(4)}`.toLowerCase()]);
await as(B, 'select * from public.join_group($1)', [g.invite_code]);
eq('joined once, sees both people', (await as(B, 'select p.name from public.members m join public.people p on p.id=m.person_id where m.group_id=$1 order by p.name', [g.id])).map(r => r.name), ['Ana', 'Ben']);
await no('no joining by writing to members', as(C, 'insert into public.members (group_id, person_id) values ($1,$2)', [g.id, who[C]]), /permission denied/);
await no('no promoting yourself', as(B, "update public.members set role='owner' where person_id=$1", [who[B]]), /permission denied/);

// ---- moments (written the way the app does: upsert on jar+person+day)
const day = (await root("select (now() at time zone 'utc')::date::text as d"))[0].d;
const up = (k, o) => as(k, `insert into public.moments (group_id, person_id, day, caption, photo_path, thumb_path) values ($1,$2,$3,$4,$5,$6)
  on conflict (group_id, person_id, day) do update set group_id=excluded.group_id, person_id=excluded.person_id, day=excluded.day,
  caption=excluded.caption, photo_path=excluded.photo_path, thumb_path=excluded.thumb_path returning *`,
[o.g ?? g.id, o.p ?? who[k], o.day ?? day, o.caption ?? 'hi', o.photo ?? null, o.thumb ?? null]);
const inYear = day >= '2026-12-01' && day <= '2027-12-31';
yes('test clock is inside the 2027 jar window', inYear);
const m1 = (await up(A, { caption: 'first' }))[0];
const m1b = (await up(A, { caption: 'edited' }))[0];
eq('posting again edits the same moment', [m1b.id, m1b.caption, String(m1b.created_at)], [m1.id, 'edited', String(m1.created_at)]);
eq('crew sees it', (await as(B, 'select caption from public.moments')).map(r => r.caption), ['edited']);
eq('outsiders do not', (await as(C, 'select * from public.moments')).length, 0);
await no('cannot post as someone else', up(B, { p: who[A], day }), /row-level security/);
await no('outsider cannot post', up(C, { }), /row-level security/);
eq('cannot edit a friend\'s moment', (await as(B, "update public.moments set caption='hacked' where id=$1", [m1.id])).hit, 0);
eq('cannot delete a friend\'s moment', (await as(B, 'delete from public.moments where id=$1', [m1.id])).hit, 0);
await no('no future days', up(A, { day: '2027-12-30' }), /hasn't happened/);
await no('no days outside the year', up(A, { day: '2026-11-30' }), /outside this jar/);
await no('no empty moments', up(A, { caption: '   ' }), /check constraint/);
await no('photo must be in your own folder', up(A, { photo: `${g.id}/${who[B]}/x.jpg` }), /Bad photo path/);
yes('photo in your own folder is fine', (await up(A, { caption: 'edited', photo: `${g.id}/${who[A]}/x.jpg`, thumb: `${g.id}/${who[A]}/x_t.jpg` }))[0].photo_path);
const m2 = (await up(B, { caption: 'ben here' }))[0];

// ---- reactions and comments
await as(B, "insert into public.reactions (moment_id, person_id, emoji) values ($1,$2,'🔥') on conflict (moment_id, person_id) do update set moment_id=excluded.moment_id, person_id=excluded.person_id, emoji=excluded.emoji", [m1.id, who[B]]);
await as(B, "insert into public.reactions (moment_id, person_id, emoji) values ($1,$2,'❤️') on conflict (moment_id, person_id) do update set moment_id=excluded.moment_id, person_id=excluded.person_id, emoji=excluded.emoji", [m1.id, who[B]]);
eq('one reaction each, latest wins', (await as(A, 'select emoji from public.reactions')).map(r => r.emoji), ['❤️']);
await no('outsider cannot react', as(C, "insert into public.reactions (moment_id, person_id, emoji) values ($1,$2,'🔥')", [m1.id, who[C]]), /row-level security/);
await no('faking the jar id does not help', as(C, "insert into public.reactions (moment_id, person_id, group_id, emoji) values ($1,$2,$3,'🔥')", [m1.id, who[C], other.id]), /row-level security/);
const c1 = (await as(B, "insert into public.comments (moment_id, person_id, body) values ($1,$2,'nice') returning id", [m1.id, who[B]]))[0].id;
eq('outsider sees no comments', (await as(C, 'select * from public.comments')).length, 0);
await no('outsider cannot comment', as(C, "insert into public.comments (moment_id, person_id, body) values ($1,$2,'hey')", [m1.id, who[C]]), /row-level security/);
eq('owner of the moment can tidy comments', (await as(A, 'delete from public.comments where id=$1', [c1])).hit, 1);
await as(B, "insert into public.comments (moment_id, person_id, body) values ($1,$2,'again')", [m1.id, who[B]]);

// ---- sealed notes
const seal = (k, body, extra = {}) => as(k, 'insert into public.capsules (group_id, person_id, kind, to_self, body, opens_at) values ($1,$2,$3,$4,$5,$6) returning id',
  [g.id, who[k], extra.kind ?? 'note', extra.self ?? false, body, extra.at ?? '2027-06-01T09:00:00Z']);
const note = (await seal(B, 'secret words'))[0].id;
await seal(B, 'dear me', { self: true });
await seal(B, 'we go to Japan', { kind: 'prediction', at: reveal });
eq('sealed note is unreadable to the crew', (await as(A, 'select body from public.capsules')).length, 0);
const sealed = await as(A, 'select * from public.sealed_capsules($1)', [g.id]);
eq('crew sees that something is sealed, not what', [sealed.length, sealed.some(s => 'body' in s || 'question' in s)], [2, false]);
eq('notes to self are not even mentioned', sealed.filter(s => s.to_self).length, 0);
eq('outsider learns nothing', (await as(C, 'select * from public.sealed_capsules($1)', [g.id])).length, 0);
eq('author can reread their own', (await as(B, 'select * from public.capsules')).length, 3);
await no('cannot seal into the past', seal(B, 'x', { at: '2020-01-01T00:00:00Z' }), /row-level security/);
await no('cannot seal in a jar you are not in', seal(C, 'x'), /row-level security/);
await root("update public.capsules set opens_at = now() - interval '1 minute' where kind='note'");
eq('opened: the crew reads the crew note only', (await as(A, 'select body from public.capsules')).map(r => r.body), ['secret words']);
eq('opened notes cannot be rewritten', (await as(B, "update public.capsules set body='nah', opens_at='2027-06-01' where id=$1", [note])).hit, 0);
eq('or pulled back out', (await as(B, 'delete from public.capsules where id=$1', [note])).hit, 0);

// ---- bucket list
const bk = (await as(A, "insert into public.bucket (group_id, title, added_by) values ($1,'Lake trip',$2) returning *", [g.id, who[A]]))[0];
const tick = (await as(B, 'update public.bucket set done_at=now() where id=$1 returning *', [bk.id]))[0];
eq('ticking stamps who did it', tick.done_by, who[B]);
eq('unticking clears it', (await as(B, 'update public.bucket set done_at=null where id=$1 returning *', [bk.id]))[0].done_by, null);
await no('cannot fake who did it', as(B, 'update public.bucket set done_by=$2 where id=$1', [bk.id, who[A]]), /permission denied/);
eq('only the adder or owner removes items', (await as(B, 'delete from public.bucket where id=$1', [bk.id])).hit, 0);
eq('outsider sees no list', (await as(C, 'select * from public.bucket')).length, 0);

// ---- votes
const vote = (k, mid, gid = g.id) => as(k, "insert into public.votes (group_id, period, voter, moment_id) values ($1,'2027-01',$2,$3) on conflict (group_id, period, voter) do update set group_id=excluded.group_id, period=excluded.period, voter=excluded.voter, moment_id=excluded.moment_id", [gid, who[k], mid]);
await vote(B, m1.id);
await vote(B, m2.id);
eq('one vote per month, can change', (await as(A, 'select moment_id from public.votes')).map(r => r.moment_id), [m2.id]);
await no('cannot vote across jars', vote(C, m1.id, other.id), /row-level security/);

// ---- jar settings
eq('members cannot rename the jar', (await as(B, "update public.groups set name='Mine' where id=$1", [g.id])).hit, 0);
eq('the owner can', (await as(A, "update public.groups set name='Ours', reveal_at='2027-12-31T21:00:00-06:00' where id=$1", [g.id])).hit, 1);
eq('predictions follow the new reveal time', (await root("select (opens_at = (select reveal_at from public.groups where id=$1)) as ok from public.capsules where kind='prediction'", [g.id]))[0].ok, true);
await no('invite codes only change through the button', as(A, "update public.groups set invite_code='AAAAAAAA' where id=$1", [g.id]), /permission denied/);
await no('members cannot make new codes', as(B, 'select public.new_invite_code($1)', [g.id]), /owner/);
eq('you can rename yourself', (await as(A, "update public.people set name='Anna' where id=$1", [who[A]])).hit, 1);
eq('but not a friend', (await as(A, "update public.people set name='Bad' where id=$1", [who[B]])).hit, 0);

// ---- photos
const put = (k, name) => as(k, "insert into storage.objects (bucket_id, name) values ('moments',$1)", [name]);
await put(A, `${g.id}/${who[A]}/a.jpg`);
await put(B, `${g.id}/${who[B]}/b.jpg`);
await no('no uploading into a friend\'s folder', put(B, `${g.id}/${who[A]}/evil.jpg`), /row-level security/);
await no('outsiders cannot upload', put(C, `${g.id}/${who[C]}/c.jpg`), /row-level security/);
await no('odd paths are refused, not crashed', put(A, 'loose.jpg'), /row-level security/);
eq('crew can view crew photos', (await as(B, 'select name from storage.objects')).length, 2);
eq('outsiders cannot', (await as(C, 'select name from storage.objects')).length, 0);
eq('members cannot delete a friend\'s photo', (await as(B, 'delete from storage.objects where name like $1', [`%/${who[A]}/%`])).hit, 0);
eq('the bucket is private', (await root("select public from storage.buckets where id='moments'"))[0].public, false);

// ---- signed-out visitors and internal functions
await no('signed out: no tables', as(null, 'select * from public.groups', [], 'anon'), /permission denied/);
await no('signed out: no invite previews', as(null, 'select public.peek_group($1)', [g.invite_code], 'anon'), /permission denied/);
for (const f of [`public.purge_member('${g.id}','${who[A]}')`, 'public.gen_code(4)', "public.hash_key('x')"]) await no(`internal: ${f.slice(7, 20)}`, as(B, `select ${f}`), /permission denied/);

// ---- new phone, lost key
await no('wrong key', as(E, "select public.restore_person('WRNG-WRNG-WRNG-WRNG')"), /doesn't match/);
eq('key works lowercase with spaces', (await as(E, "select public.restore_person('aaaa 2222 bbbb 3333') as p"))[0].p.name, 'Anna');
eq('new phone sees the old jar', (await as(E, 'select name from public.groups')).map(r => r.name), ['Ours']);
await as(E, "select public.rotate_key('GGGG-8888-HHHH-9999')");
eq('a new key signs the old phone out', (await as(A, 'select public.whoami() as p'))[0].p, null);
eq('and the old phone sees nothing', (await as(A, 'select * from public.moments')).length, 0);
await no('the old key is dead', as(F, "select public.restore_person('AAAA-2222-BBBB-3333')"), /doesn't match/);

// ---- one-time passes (Safari to Home Screen)
const pass = (await as(E, 'select public.make_link() as t'))[0].t;
yes('a pass is long and random', /^[2-9A-HJKMNP-Z]{24}$/.test(pass));
eq('a pass signs the Home Screen app in', (await as(F, 'select public.use_link($1) as p', [pass]))[0].p.name, 'Anna');
eq('both copies stay signed in', (await as(E, 'select public.whoami() as p'))[0].p.name, 'Anna');
await no('a pass works once', as(F, 'select public.use_link($1)', [pass]), /already used/);
const pass2 = (await as(E, 'select public.make_link() as t'))[0].t;
await as(E, 'select public.make_link()');
await no('a newer pass replaces the old one', as(F, 'select public.use_link($1)', [pass2]), /already used/);
const pass3 = (await as(E, 'select public.make_link() as t'))[0].t;
await root("update public.links set expires_at = now() - interval '1 minute'");
await no('passes run out', as(F, 'select public.use_link($1)', [pass3]), /ran out/);
await no('passes are unreadable', as(E, 'select * from public.links'), /permission denied/);
await root('insert into auth.users values ($1)', [uid(7)]);
await no('no profile, no pass', as(7, 'select public.make_link()'), /Make a profile/);

// ---- removing and leaving (Ana is on phone E now)
await no('members cannot remove people', as(B, 'select public.remove_member($1,$2)', [g.id, who[A]]), /owner/);
const oldCode = (await root('select invite_code from public.groups where id=$1', [g.id]))[0].invite_code;
await as(E, 'select public.remove_member($1,$2)', [g.id, who[B]]);
eq('removed: sees nothing', (await as(B, 'select * from public.groups')).length + (await as(B, 'select * from public.moments')).length, 0);
eq('removed: their things are gone', (await root('select (select count(*) from public.moments where person_id=$1)::int m, (select count(*) from public.comments where person_id=$1)::int c, (select count(*) from public.capsules where person_id=$1)::int k', [who[B]]))[0], { m: 0, c: 0, k: 0 });
await no('removed: old invite is dead', as(B, 'select * from public.join_group($1)', [oldCode]), /didn't work/);
const code2 = (await root('select invite_code from public.groups where id=$1', [g.id]))[0].invite_code;
await as(B, 'select * from public.join_group($1)', [code2]);
await as(E, 'select public.leave_group($1)', [g.id]);
eq('when the owner leaves, the next person takes over', (await root('select person_id, role from public.members where group_id=$1', [g.id])), [{ person_id: who[B], role: 'owner' }]);
await as(B, 'select public.leave_group($1)', [g.id]);
eq('the last person out deletes the jar', (await root('select * from public.groups where id=$1', [g.id])).length, 0);
eq('other jars are untouched', (await as(C, 'select name from public.groups')).map(r => r.name), ['Other jar']);

console.log(`${n} database checks passed`);
