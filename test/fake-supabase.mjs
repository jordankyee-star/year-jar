// A stand-in for Supabase on this computer: node test/fake-supabase.mjs [port]
// Runs the real sql/*.sql (so the real privacy rules) and answers just the kinds
// of request js/api.js makes. Then open the app with ?backend=http://localhost:54321
// Everything lives in memory and is gone when this stops.
import http from 'node:http';
import crypto from 'node:crypto';
import { freshDb } from './pg.mjs';

const port = +process.argv[2] || 54321;
const db = await freshDb();
const files = new Map();
const refresh = new Map();
const b64 = o => Buffer.from(JSON.stringify(o)).toString('base64url');
const ident = s => { if (!/^[a-z_][a-z0-9_]*$/.test(s)) throw Object.assign(new Error(`bad name ${s}`), { code: 'PGRST100' }); return `"${s}"`; };

function sessionFor(id) {
  const exp = Math.floor(Date.now() / 1000) + 3600;
  const user = { id, aud: 'authenticated', role: 'authenticated', is_anonymous: true, app_metadata: {}, user_metadata: {}, created_at: new Date().toISOString() };
  const token = `${b64({ alg: 'none', typ: 'JWT' })}.${b64({ sub: id, role: 'authenticated', exp, is_anonymous: true })}.x`;
  const refresh_token = crypto.randomUUID();
  refresh.set(refresh_token, id);
  return { access_token: token, token_type: 'bearer', expires_in: 3600, expires_at: exp, refresh_token, user };
}

function claims(req) {
  try {
    const c = JSON.parse(Buffer.from((req.headers.authorization || '').split(' ')[1].split('.')[1], 'base64url'));
    return c.sub ? c : null;
  } catch { return null; }
}

const asUser = (req, fn) => db.transaction(async tx => {
  const c = claims(req);
  await tx.query("select set_config('request.jwt.claims', $1, true)", [c ? JSON.stringify(c) : '']);
  await tx.exec(`set local role ${c ? 'authenticated' : 'anon'}`);
  return fn(tx);
});

// "a,b,person:people(id,name),comments(count)" -> [{col}|{alias,table,cols}]
function parseSelect(sel) {
  const out = [];
  let depth = 0, cur = '';
  for (const ch of `${sel || '*'},`) {
    if (ch === ',' && !depth) { if (cur) out.push(cur.trim()); cur = ''; continue; }
    if (ch === '(') depth++;
    if (ch === ')') depth--;
    cur += ch;
  }
  return out.map(x => {
    const m = x.match(/^(?:(\w+):)?(\w+)\((.*)\)$/);
    return m ? { alias: m[1] || m[2], table: m[2], cols: m[3].split(',') } : { col: x };
  });
}

function selectSql(table, sel) {
  return parseSelect(sel).map(p => {
    if (p.col) return p.col === '*' ? 't.*' : `t.${ident(p.col)}`;
    if (p.table === 'people') return `(select row_to_json(x) from (select ${p.cols.map(ident)} from public.people where id = t.person_id) x) as ${ident(p.alias)}`;
    if (p.cols[0] === 'count') return `(select json_build_array(json_build_object('count', count(*))) from public.${ident(p.table)} where moment_id = t.id) as ${ident(p.alias)}`;
    return `(select coalesce(json_agg(x), '[]'::json) from (select ${p.cols.map(ident)} from public.${ident(p.table)} where moment_id = t.id) x) as ${ident(p.alias)}`;
  }).join(', ');
}

function filters(params, args) {
  const w = [];
  for (const [k, v] of params) {
    if (['select', 'order', 'limit', 'offset', 'on_conflict', 'columns'].includes(k)) continue;
    if (!v.startsWith('eq.')) throw new Error(`filter not supported here: ${k}=${v}`);
    args.push(v.slice(3));
    w.push(`t.${ident(k)}::text = $${args.length}`);
  }
  return w.length ? ` where ${w.join(' and ')}` : '';
}

// let Postgres write the JSON, as PostgREST does (dates stay '2027-01-01')
const jsonRows = async (tx, sql, args) => (await tx.query(`select coalesce(json_agg(q), '[]'::json) as v from (${sql}) q`, args)).rows[0].v;

async function rest(req, url, body) {
  const table = url.pathname.split('/')[3];
  const params = url.searchParams;
  const prefer = req.headers.prefer || '';
  const single = (req.headers.accept || '').includes('vnd.pgrst.object');
  if (table === 'rpc') {
    const fn = ident(url.pathname.split('/')[4]);
    const keys = Object.keys(body || {});
    const call = `public.${fn}(${keys.map((k, i) => `${ident(k)} := $${i + 1}`).join(', ')})`;
    return asUser(req, async tx => {
      const meta = (await tx.query('select proretset, prorettype::regtype::text as t from pg_proc p join pg_namespace n on n.oid = p.pronamespace where nspname = $1 and proname = $2', ['public', fn.slice(1, -1)])).rows[0];
      if (!meta) throw Object.assign(new Error('Could not find the function'), { status: 404 });
      const vals = keys.map(k => body[k]);
      if (meta.proretset) return jsonRows(tx, `select * from ${call}`, vals);
      if (meta.t === 'void') { await tx.query(`select ${call}`, vals); return undefined; }
      if (!['json', 'text', 'boolean', 'uuid'].includes(meta.t)) return (await tx.query(`select row_to_json(r) as v from ${call} r`, vals)).rows[0].v;
      return (await tx.query(`select ${call} as v`, vals)).rows[0].v;
    });
  }
  const t = `public.${ident(table)}`;
  return asUser(req, async tx => {
    const args = [];
    let rows;
    if (req.method === 'GET') {
      let sql = `select ${selectSql(table, params.get('select'))} from ${t} t${filters(params, args)}`;
      if (params.get('order')) sql += ` order by ${params.get('order').split(',').map(o => { const [c, d] = o.split('.'); return `t.${ident(c)} ${d === 'desc' ? 'desc' : 'asc'}`; })}`;
      sql += ` limit ${Math.min(1000, +(params.get('limit') || 1000))} offset ${+(params.get('offset') || 0)}`;
      rows = await jsonRows(tx, sql, args);
    } else if (req.method === 'POST') {
      const list = Array.isArray(body) ? body : [body];
      const ids = [];
      for (const row of list) {
        const keys = Object.keys(row);
        let sql = `insert into ${t} (${keys.map(ident)}) values (${keys.map((_, i) => `$${i + 1}`)})`;
        if (params.get('on_conflict') && prefer.includes('merge-duplicates')) sql += ` on conflict (${params.get('on_conflict').split(',').map(ident)}) do update set ${keys.map(k => `${ident(k)} = excluded.${ident(k)}`)}`;
        const r = await tx.query(`${sql}${prefer.includes('return=representation') ? ' returning id' : ''}`, keys.map(k => row[k]));
        ids.push(...r.rows.map(x => x.id));
      }
      if (!prefer.includes('return=representation')) return undefined;
      rows = await jsonRows(tx, `select ${selectSql(table, params.get('select'))} from ${t} t where t.id = any($1)`, [ids]);
    } else if (req.method === 'PATCH') {
      const keys = Object.keys(body);
      const set = keys.map(k => { args.push(body[k]); return `${ident(k)} = $${args.length}`; });
      const rep = prefer.includes('return=representation');
      const r = await tx.query(`update ${t} t set ${set}${filters(params, args)}${rep ? ' returning t.id' : ''}`, args);
      if (!rep) return undefined;
      rows = await jsonRows(tx, `select ${selectSql(table, params.get('select'))} from ${t} t where t.id = any($1)`, [r.rows.map(x => x.id)]);
    } else if (req.method === 'DELETE') {
      await tx.query(`delete from ${t} t${filters(params, args)}`, args);
      return undefined;
    }
    if (single) {
      if (rows.length !== 1) throw Object.assign(new Error('JSON object requested, multiple (or no) rows returned'), { status: 406, code: 'PGRST116' });
      return rows[0];
    }
    return rows;
  });
}

async function storage(req, res, url, raw) {
  const p = decodeURIComponent(url.pathname.replace('/storage/v1/object/', '').replace(/^authenticated\//, ''));
  if (p.startsWith('list/')) {
    const { prefix } = JSON.parse(raw.toString());
    const rows = await asUser(req, async tx => (await tx.query("select id, name from storage.objects where bucket_id = 'moments' and left(name, length($1)) = $1 order by name", [`${prefix}/`])).rows);
    return rows.map(r => ({ id: r.id, name: r.name.slice(prefix.length + 1), metadata: {} }));
  }
  const name = p.replace(/^moments\/?/, '');
  if (req.method === 'POST') {
    const form = await new Response(raw, { headers: { 'content-type': req.headers['content-type'] } }).formData();
    const file = [...form.values()].find(v => typeof v !== 'string');
    await asUser(req, tx => tx.query("insert into storage.objects (bucket_id, name) values ('moments', $1)", [name]));
    files.set(name, { type: file.type, data: Buffer.from(await file.arrayBuffer()) });
    return { Key: `moments/${name}`, Id: crypto.randomUUID() };
  }
  if (req.method === 'DELETE') {
    const { prefixes } = JSON.parse(raw.toString());
    return asUser(req, async tx => {
      const r = (await tx.query("delete from storage.objects where bucket_id = 'moments' and name = any($1) returning name", [prefixes])).rows;
      r.forEach(x => files.delete(x.name));
      return r;
    });
  }
  const ok = await asUser(req, async tx => (await tx.query("select 1 from storage.objects where bucket_id = 'moments' and name = $1", [name])).rows.length);
  if (!ok || !files.has(name)) throw Object.assign(new Error('Object not found'), { status: 400 });
  const f = files.get(name);
  res.writeHead(200, { ...cors, 'Content-Type': f.type }).end(f.data);
  return null;
}

const cors = {
  'Access-Control-Allow-Origin': '*', 'Access-Control-Allow-Methods': 'GET,POST,PATCH,DELETE,OPTIONS', 'Access-Control-Expose-Headers': '*',
  'Access-Control-Allow-Headers': 'authorization,apikey,content-type,prefer,x-client-info,accept-profile,content-profile,x-upsert,cache-control,x-supabase-api-version,x-retry-count',
};

http.createServer(async (req, res) => {
  if (req.method === 'OPTIONS') return res.writeHead(204, cors).end();
  const url = new URL(req.url, 'http://x');
  const chunks = [];
  for await (const c of req) chunks.push(c);
  const raw = Buffer.concat(chunks);
  const send = (status, v) => res.writeHead(status, { ...cors, 'Content-Type': 'application/json' }).end(v === undefined ? '' : JSON.stringify(v));
  try {
    if (url.pathname === '/auth/v1/signup') {
      const id = crypto.randomUUID();
      await db.query('insert into auth.users values ($1)', [id]);
      return send(200, sessionFor(id));
    }
    if (url.pathname === '/auth/v1/token') {
      const id = refresh.get(JSON.parse(raw.toString()).refresh_token);
      return id ? send(200, sessionFor(id)) : send(400, { msg: 'Invalid Refresh Token' });
    }
    if (url.pathname.startsWith('/auth/v1/')) return send(200, {});
    if (url.pathname.startsWith('/storage/v1/')) {
      const out = await storage(req, res, url, raw);
      return out === null ? undefined : send(200, out);
    }
    if (url.pathname.startsWith('/rest/v1/')) {
      const out = await rest(req, url, raw.length ? JSON.parse(raw.toString()) : null);
      return out === undefined ? send(204) : send(200, out);
    }
    // test helper: run SQL as the database owner (time travel for sealed notes, and so on)
    if (url.pathname === '/__sql') return send(200, (await db.query(raw.toString())).rows);
    return send(404, { message: 'not found' });
  } catch (e) {
    const status = e.status || (e.code === '42501' ? 403 : 400);
    console.log(`${req.method} ${url.pathname} -> ${status} ${e.message}`);
    return send(status, { message: e.message, code: e.code || 'XX000', details: null, hint: null });
  }
}).listen(port, () => console.log(`Fake Supabase on http://localhost:${port}`));
