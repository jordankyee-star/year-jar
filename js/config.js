// Year Jar: where the shared jars live. The publishable key is meant to be
// public: every table is protected by row-level security (see sql/001_init.sql).
const LIVE_URL = 'https://iqprbijhovbhyngvlgtg.supabase.co';
const LIVE_KEY = 'sb_publishable_nZMp57YzHAx59W7wThrwJQ_me7ZMl88';

// On this computer only, ?backend=http://localhost:54321 points the app at the
// stand-in from test/fake-supabase.mjs instead.
const here = typeof location === 'undefined' ? null : location;
const local = here && /^(localhost|127\.0\.0\.1)$/.test(here.hostname);
const other = local ? new URLSearchParams(here.search).get('backend') : null;

export const SUPABASE_URL = other || LIVE_URL;
export const SUPABASE_KEY = other ? 'local-test-key' : LIVE_KEY;
