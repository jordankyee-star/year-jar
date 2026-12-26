// Year Jar: talking to Supabase. Every phone signs in anonymously; the
// database's policies decide what each one may see.
import { SUPABASE_KEY, SUPABASE_URL } from './config.js';

const COLS = 'id,group_id,person_id,day,caption,prompt,vibe,photo_path,thumb_path,photo_w,photo_h,bg,created_at,updated_at,reactions(person_id,emoji),comments(count)';
const BUCKET = 'moments';

export const liveReady = () => Boolean(SUPABASE_URL && SUPABASE_KEY && window.supabase);

function friendly(e) {
  const msg = (e && (e.message || e.error_description || e.msg)) || String(e);
  let text = msg;
  if (/failed to fetch|networkerror|load failed|network request failed|fetch failed/i.test(msg)) text = "Can't reach the jar right now. Check your connection and try again.";
  else if (/jwt|refresh token|session/i.test(msg) && !/profile/i.test(msg)) text = 'Your sign-in ran out. Reload the app.';
  else if (/anonymous sign-ins are disabled/i.test(msg)) text = 'New sign-ins are switched off for now.';
  else if (/rate limit|too many/i.test(msg)) text = 'Too many tries. Wait a minute and try again.';
  else if (/duplicate key/i.test(msg)) text = 'That already exists.';
  else if (/row-level security|permission denied/i.test(msg)) text = "You can't do that in this jar.";
  else if (/payload too large|exceeded the maximum/i.test(msg)) text = 'That photo is too big.';
  const err = new Error(text);
  err.raw = e;
  return err;
}

const ok = ({ data, error }) => { if (error) throw friendly(error); return data; };
const rand = () => Math.random().toString(36).slice(2, 8);

export function liveApi(profile = '') {
  const sb = window.supabase.createClient(SUPABASE_URL, SUPABASE_KEY, {
    auth: { storageKey: `yj-auth${profile ? '-' + profile : ''}`, persistSession: true, autoRefreshToken: true, detectSessionInUrl: false },
  });
  let myId = null;

  async function session(create) {
    const { data } = await sb.auth.getSession();
    if (data.session) return data.session;
    if (!create) return null;
    const r = await sb.auth.signInAnonymously();
    if (r.error) throw friendly(r.error);
    return r.data.session;
  }

  async function upload(path, blob) {
    const { error } = await sb.storage.from(BUCKET).upload(path, blob, { contentType: 'image/jpeg', cacheControl: '31536000', upsert: false });
    if (error) throw friendly(error);
  }

  async function removeFolder(prefix) {
    for (let round = 0; round < 20; round++) {
      const { data, error } = await sb.storage.from(BUCKET).list(prefix, { limit: 1000 });
      if (error || !data || !data.length) return;
      const paths = data.filter(f => f.id || f.metadata).map(f => `${prefix}/${f.name}`);
      if (!paths.length) return;
      await sb.storage.from(BUCKET).remove(paths);
      if (data.length < 1000) return;
    }
  }

  async function allMoments(gid) {
    const out = [];
    const page = 1000;
    for (let from = 0; ; from += page) {
      const rows = ok(await sb.from('moments').select(COLS).eq('group_id', gid)
        .order('day').order('created_at').range(from, from + page - 1));
      out.push(...rows);
      if (rows.length < page) break;
    }
    return out;
  }

  return {
    kind: 'live',
    get myId() { return myId; },
    // lets the saved copy of the app act as you before the server has answered
    assume(id) { myId = id; },

    async me() {
      if (!(await session(false))) return null;
      const p = ok(await sb.rpc('whoami'));
      myId = p ? p.id : null;
      return p;
    },
    async createMe(p, key) {
      await session(true);
      const me = ok(await sb.rpc('create_person', { p_name: p.name, p_color: p.color, p_emoji: p.emoji, p_key: key }));
      myId = me.id;
      return me;
    },
    async restore(key) {
      await session(true);
      const me = ok(await sb.rpc('restore_person', { p_key: key }));
      myId = me.id;
      return me;
    },
    async rotateKey(key) { ok(await sb.rpc('rotate_key', { p_new_key: key })); },
    // a one-time pass that signs a Home Screen copy of the app in as you
    async makeLink() { return ok(await sb.rpc('make_link')); },
    async useLink(token) {
      await session(true);
      const me = ok(await sb.rpc('use_link', { p_token: token }));
      myId = me.id;
      return me;
    },
    async updateMe(patch) { ok(await sb.from('people').update(patch).eq('id', myId)); },
    async signOut() { await sb.auth.signOut({ scope: 'local' }); myId = null; },

    async groups() { return ok(await sb.from('groups').select('*').order('created_at')); },
    async createGroup(name, year, revealAt) {
      return ok(await sb.rpc('create_group', { p_name: name, p_year: year, p_reveal_at: revealAt.toISOString() }));
    },
    async peek(code) { await session(true); return ok(await sb.rpc('peek_group', { p_code: code })); },
    async join(code) { return ok(await sb.rpc('join_group', { p_code: code })); },
    async leave(gid) { await removeFolder(`${gid}/${myId}`); ok(await sb.rpc('leave_group', { p_group: gid })); },
    async removeMember(gid, pid) { await removeFolder(`${gid}/${pid}`); ok(await sb.rpc('remove_member', { p_group: gid, p_person: pid })); },
    async newCode(gid) { return ok(await sb.rpc('new_invite_code', { p_group: gid })); },
    async updateGroup(gid, patch) { ok(await sb.from('groups').update(patch).eq('id', gid)); },

    async load(gid) {
      const [group, members, moments, capsules, sealed, bucket, votes] = await Promise.all([
        sb.from('groups').select('*').eq('id', gid).maybeSingle().then(ok),
        sb.from('members').select('person_id,role,joined_at,person:people(id,name,color,emoji)').eq('group_id', gid).order('joined_at').then(ok),
        allMoments(gid),
        sb.from('capsules').select('id,person_id,kind,to_self,question,body,opens_at,created_at').eq('group_id', gid).order('created_at').then(ok),
        sb.rpc('sealed_capsules', { p_group: gid }).then(ok),
        sb.from('bucket').select('id,title,added_by,done_at,done_by,moment_id,created_at').eq('group_id', gid).order('created_at').then(ok),
        sb.from('votes').select('period,voter,moment_id').eq('group_id', gid).then(ok),
      ]);
      return { group, members, moments, capsules, sealed: sealed || [], bucket, votes };
    },

    // d: { day, caption, prompt, vibe, bg, photo: undefined (keep) | null (remove) | {full, thumb, w, h}, old }
    async saveMoment(gid, d) {
      const old = d.old || null;
      let photo_path = old ? old.photo_path : null, thumb_path = old ? old.thumb_path : null;
      let photo_w = old ? old.photo_w : null, photo_h = old ? old.photo_h : null;
      const stale = [];
      if (d.photo === null && photo_path) {
        stale.push(photo_path, thumb_path);
        photo_path = thumb_path = photo_w = photo_h = null;
      }
      if (d.photo) {
        const base = `${gid}/${myId}/${d.day}-${rand()}`;
        await upload(`${base}.jpg`, d.photo.full);
        await upload(`${base}_t.jpg`, d.photo.thumb);
        if (photo_path) stale.push(photo_path, thumb_path);
        photo_path = `${base}.jpg`; thumb_path = `${base}_t.jpg`;
        photo_w = d.photo.w; photo_h = d.photo.h;
      }
      const row = {
        group_id: gid, person_id: myId, day: d.day, caption: d.caption || '', prompt: d.prompt || null,
        vibe: d.vibe || null, bg: photo_path ? null : (d.bg ?? 0), photo_path, thumb_path, photo_w, photo_h,
      };
      const saved = ok(await sb.from('moments').upsert(row, { onConflict: 'group_id,person_id,day' }).select(COLS).single());
      const gone = stale.filter(Boolean);
      if (gone.length) sb.storage.from(BUCKET).remove(gone).catch(() => {});
      return saved;
    },
    async deleteMoment(m) {
      ok(await sb.from('moments').delete().eq('id', m.id));
      const files = [m.photo_path, m.thumb_path].filter(Boolean);
      if (files.length) sb.storage.from(BUCKET).remove(files).catch(() => {});
    },
    async react(m, emoji) {
      if (!emoji) return ok(await sb.from('reactions').delete().eq('moment_id', m.id).eq('person_id', myId));
      return ok(await sb.from('reactions').upsert({ moment_id: m.id, person_id: myId, emoji }, { onConflict: 'moment_id,person_id' }));
    },
    async comments(mid) {
      return ok(await sb.from('comments').select('id,person_id,body,created_at').eq('moment_id', mid).order('created_at'));
    },
    async addComment(mid, body) {
      return ok(await sb.from('comments').insert({ moment_id: mid, person_id: myId, body }).select('id,person_id,body,created_at').single());
    },
    async deleteComment(id) { ok(await sb.from('comments').delete().eq('id', id)); },

    async addCapsules(gid, list) {
      const rows = list.map(c => ({ group_id: gid, person_id: myId, kind: c.kind, to_self: !!c.to_self, question: c.question || null, body: c.body, opens_at: c.opens_at }));
      return ok(await sb.from('capsules').insert(rows).select('id,person_id,kind,to_self,question,body,opens_at,created_at'));
    },
    async deleteCapsule(id) { ok(await sb.from('capsules').delete().eq('id', id)); },

    async addBucket(gid, title) {
      return ok(await sb.from('bucket').insert({ group_id: gid, title, added_by: myId }).select('id,title,added_by,done_at,done_by,moment_id,created_at').single());
    },
    async setBucket(id, patch) {
      return ok(await sb.from('bucket').update(patch).eq('id', id).select('id,title,added_by,done_at,done_by,moment_id,created_at').single());
    },
    async deleteBucket(id) { ok(await sb.from('bucket').delete().eq('id', id)); },

    async vote(gid, period, momentId) {
      ok(await sb.from('votes').upsert({ group_id: gid, period, voter: myId, moment_id: momentId }, { onConflict: 'group_id,period,voter' }));
    },
    async unvote(gid, period) { ok(await sb.from('votes').delete().eq('group_id', gid).eq('period', period).eq('voter', myId)); },

    async photo(path) {
      const { data, error } = await sb.storage.from(BUCKET).download(path);
      if (error) throw friendly(error);
      return data;
    },
  };
}
