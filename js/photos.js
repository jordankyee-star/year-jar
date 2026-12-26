// Year Jar: getting photos small enough to keep a whole year, and showing them fast.
const CACHE = 'yj-photos-1';
const mem = new Map();      // path -> object URL
const inflight = new Map(); // path -> Promise<object URL>
let fetcher = null;

export function setPhotoFetcher(fn) { fetcher = fn; }

const cacheKey = path => new Request(`${location.origin}/__photo/${encodeURIComponent(path)}`);
const persistent = path => !path.startsWith('demo:') && 'caches' in window;

export function photoUrl(path) {
  if (mem.has(path)) return Promise.resolve(mem.get(path));
  if (inflight.has(path)) return inflight.get(path);
  const job = (async () => {
    let blob = null;
    let cache = null;
    if (persistent(path)) {
      try {
        cache = await caches.open(CACHE);
        const hit = await cache.match(cacheKey(path));
        if (hit) blob = await hit.blob();
      } catch { cache = null; }
    }
    if (!blob) {
      blob = await fetcher(path);
      if (cache) cache.put(cacheKey(path), new Response(blob, { headers: { 'Content-Type': blob.type || 'image/jpeg' } })).catch(() => {});
    }
    const url = URL.createObjectURL(blob);
    mem.set(path, url);
    return url;
  })().finally(() => inflight.delete(path));
  inflight.set(path, job);
  return job;
}

// A photo this phone just uploaded: show it without downloading it again.
export async function rememberPhoto(path, blob) {
  mem.set(path, URL.createObjectURL(blob));
  if (!persistent(path)) return;
  try { (await caches.open(CACHE)).put(cacheKey(path), new Response(blob, { headers: { 'Content-Type': 'image/jpeg' } })); } catch { /* fine */ }
}

// Drops saved photos from this phone: one jar's (paths start with its id) or all.
export async function forgetPhotos(prefix = '') {
  for (const [path, url] of mem) if (path.startsWith(prefix)) { URL.revokeObjectURL(url); mem.delete(path); }
  try {
    const cache = await caches.open(CACHE);
    for (const req of await cache.keys()) {
      const path = decodeURIComponent(new URL(req.url).pathname.split('/__photo/')[1] || '');
      if (path.startsWith(prefix)) await cache.delete(req);
    }
  } catch { /* no saved photos */ }
}

let io = null;
export function hydrate(root = document) {
  if (!io) {
    io = new IntersectionObserver(entries => {
      for (const e of entries) {
        if (!e.isIntersecting) continue;
        io.unobserve(e.target);
        show(e.target);
      }
    }, { rootMargin: '700px 0px' });
  }
  for (const img of root.querySelectorAll('img[data-photo]:not([data-on])')) {
    img.dataset.on = '1';
    const ready = mem.get(img.dataset.photo);
    if (ready) { img.src = ready; img.classList.add('in'); } else io.observe(img);
  }
}

async function show(img) {
  try {
    img.src = await photoUrl(img.dataset.photo);
    img.decode?.().catch(() => {}).finally(() => img.classList.add('in'));
  } catch {
    img.closest('.ph, .cell, .tile')?.classList.add('broken');
  }
}

// ---------------------------------------------------------------- processing
function loadImage(file) {
  return new Promise((resolve, reject) => {
    const url = URL.createObjectURL(file);
    const img = new Image();
    img.onload = () => resolve({ img, url });
    img.onerror = () => { URL.revokeObjectURL(url); reject(new Error("Couldn't open that photo. Try a different one.")); };
    img.src = url;
  });
}

function encode(img, W, H, max, quality, square) {
  let sx = 0, sy = 0, sw = W, sh = H;
  if (square) {
    const s = Math.min(W, H);
    sx = (W - s) / 2; sy = (H - s) / 2; sw = sh = s;
  }
  const scale = Math.min(1, max / Math.max(sw, sh));
  const w = Math.max(1, Math.round(sw * scale)), h = Math.max(1, Math.round(sh * scale));
  const c = document.createElement('canvas');
  c.width = w; c.height = h;
  const ctx = c.getContext('2d');
  ctx.imageSmoothingEnabled = true;
  ctx.imageSmoothingQuality = 'high';
  ctx.drawImage(img, sx, sy, sw, sh, 0, 0, w, h);
  return new Promise((resolve, reject) => c.toBlob(b => (b ? resolve({ blob: b, w, h }) : reject(new Error("Couldn't shrink that photo."))), 'image/jpeg', quality));
}

// Re-drawing the photo also drops its hidden data (location, camera details).
export async function processPhoto(file) {
  const { img, url } = await loadImage(file);
  try {
    const W = img.naturalWidth, H = img.naturalHeight;
    if (!W || !H) throw new Error("Couldn't open that photo. Try a different one.");
    const full = await encode(img, W, H, 1440, 0.82, false);
    const thumb = await encode(img, W, H, 360, 0.74, true);
    return { full: full.blob, thumb: thumb.blob, w: full.w, h: full.h, preview: URL.createObjectURL(full.blob) };
  } finally {
    URL.revokeObjectURL(url);
  }
}

// ---------------------------------------------------------------- demo pictures
// The demo jar has no real photos, so it paints simple scenes instead.
const SCENES = {
  snow: ['#BFD9F2', '#F4F8FC', '❄️'], coffee: ['#E8C9A6', '#7A4E2D', '☕'], sunset: ['#FF9A62', '#7B4FBF', '🌇'],
  beach: ['#7FD3F2', '#F7E3B5', '🏖️'], pizza: ['#FFB36B', '#D9442B', '🍕'], dog: ['#F6E2B8', '#C98F5A', '🐶'],
  cat: ['#E7DDF4', '#9C88C9', '🐱'], concert: ['#3A2A6B', '#E04FA0', '🎸'], hike: ['#9FD8B0', '#3C7D5A', '⛰️'],
  books: ['#F4E7D0', '#B5784A', '📚'], flowers: ['#FFD1E0', '#7FC47A', '🌷'], game: ['#4B4FD8', '#1D1F3A', '🎮'],
  cake: ['#FFE3EC', '#F59BB8', '🎂'], city: ['#FFB27A', '#2E3A66', '🌆'], rain: ['#9AA8B8', '#4D5B6E', '🌧️'],
  pool: ['#5ED1E6', '#2B86C9', '🏊'], bike: ['#C7EBA1', '#5FA34B', '🚲'], plant: ['#DDEFD8', '#6BA36A', '🪴'],
  ramen: ['#FFD8A8', '#C4602E', '🍜'], movie: ['#3B2B2B', '#B23A3A', '🍿'], stars: ['#1B2147', '#4B3E8C', '✨'],
  soccer: ['#A8E07A', '#3D8B3D', '⚽'], leaves: ['#FFB25B', '#B2502A', '🍂'], tacos: ['#FFE08A', '#E07B2E', '🌮'],
  icecream: ['#FFE6F1', '#8FD3E8', '🍦'], fireworks: ['#121633', '#5B2C83', '🎆'], pumpkin: ['#FFC27A', '#7A3F1F', '🎃'],
  tree: ['#D8F0DF', '#2F6B4A', '🎄'], train: ['#D9E2EC', '#5E6E85', '🚆'], cookie: ['#F7DDBA', '#B07A45', '🍪'],
};

export function demoScene(name) { return SCENES[name] || SCENES.coffee; }

export function paintDemo(path, size = 720) {
  // path looks like demo:<scene>:<seed>[:t]
  const [, scene, seedStr, kind] = path.split(':');
  const [a, b, emoji] = demoScene(scene);
  const square = kind === 't';
  const w = square ? 240 : size, h = square ? 240 : Math.round(size * 1.25);
  const c = document.createElement('canvas');
  c.width = w; c.height = h;
  const ctx = c.getContext('2d');
  const g = ctx.createLinearGradient(0, 0, w * 0.3, h);
  g.addColorStop(0, a); g.addColorStop(1, b);
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, w, h);
  let seed = Number(seedStr) || 1;
  const rnd = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
  for (let i = 0; i < 7; i++) {
    ctx.globalAlpha = 0.1 + rnd() * 0.14;
    ctx.fillStyle = '#fff';
    ctx.beginPath();
    ctx.arc(rnd() * w, rnd() * h * 0.7, (0.05 + rnd() * 0.16) * w, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.globalAlpha = 0.16;
  ctx.fillStyle = '#000';
  ctx.beginPath();
  ctx.ellipse(w / 2, h * 0.8, w * 0.28, h * 0.035, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.globalAlpha = 1;
  ctx.font = `${Math.round(w * 0.42)}px "Apple Color Emoji","Segoe UI Emoji","Noto Color Emoji",sans-serif`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(emoji, w / 2 + (rnd() - 0.5) * w * 0.12, h * 0.52);
  return new Promise(resolve => c.toBlob(resolve, 'image/jpeg', 0.8));
}
