// A throwaway in-process Postgres that imitates Supabase, with sql/*.sql applied.
// Needs @electric-sql/pglite: npm install --no-save @electric-sql/pglite
// (or point PGLITE at a folder that already has it).
import fs from 'node:fs';
import path from 'node:path';
import { createRequire } from 'node:module';
import { fileURLToPath, pathToFileURL } from 'node:url';

const here = path.dirname(fileURLToPath(import.meta.url));
const req = createRequire(process.env.PGLITE ? path.join(process.env.PGLITE, 'x.js') : import.meta.url);
const load = async id => import(pathToFileURL(req.resolve(id)).href);

export async function freshDb() {
  const { PGlite } = await load('@electric-sql/pglite');
  const { pgcrypto } = await load('@electric-sql/pglite/contrib/pgcrypto');
  const db = new PGlite({ extensions: { pgcrypto } });
  await db.exec(`
    create role anon nologin; create role authenticated nologin; create role service_role nologin bypassrls;
    create schema auth; create schema storage; create schema extensions;
    create extension pgcrypto with schema extensions;
    create table auth.users (id uuid primary key);
    create function auth.uid() returns uuid language sql stable as
      $$ select (nullif(current_setting('request.jwt.claims', true), '')::jsonb ->> 'sub')::uuid $$;
    grant usage on schema public, auth, storage, extensions to anon, authenticated, service_role;
    alter default privileges in schema public grant all on tables to anon, authenticated, service_role;
    alter default privileges in schema public grant all on functions to anon, authenticated, service_role;
    create table storage.buckets (id text primary key, name text not null, public boolean default false, file_size_limit bigint, allowed_mime_types text[]);
    create table storage.objects (id uuid primary key default gen_random_uuid(), bucket_id text references storage.buckets(id), name text, created_at timestamptz default now());
    alter table storage.objects enable row level security;
    grant all on storage.objects to anon, authenticated; grant select on storage.buckets to anon, authenticated;
    create function storage.foldername(name text) returns text[] language sql immutable as
      $$ select (string_to_array(name, '/'))[1:array_length(string_to_array(name, '/'), 1) - 1] $$;
  `);
  for (const f of fs.readdirSync(path.join(here, '..', 'sql')).filter(f => f.endsWith('.sql')).sort()) {
    await db.exec(fs.readFileSync(path.join(here, '..', 'sql', f), 'utf8'));
  }
  return db;
}
