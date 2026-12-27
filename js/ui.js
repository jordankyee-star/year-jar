// Year Jar: small UI helpers shared by every screen.
import { VIBES } from './logic.js';

export const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
export const $ = (sel, root = document) => root.querySelector(sel);
export const $$ = (sel, root = document) => [...root.querySelectorAll(sel)];

const P = {
  sun: '<circle cx="12" cy="12" r="4"/><path d="M12 2v2M12 20v2M4.9 4.9l1.4 1.4M17.7 17.7l1.4 1.4M2 12h2M20 12h2M4.9 19.1l1.4-1.4M17.7 6.3l1.4-1.4"/>',
  year: '<rect x="3" y="4" width="18" height="17" rx="3"/><path d="M3 9h18M8 2v4M16 2v4"/><path d="M7.5 13h.01M12 13h.01M16.5 13h.01M7.5 17h.01M12 17h.01"/>',
  jar: '<path d="M8 3h8v3H8z"/><path d="M8.5 6c0 1.5-3.5 2-3.5 4.5V18a3 3 0 0 0 3 3h8a3 3 0 0 0 3-3v-7.5C19 8 15.5 7.5 15.5 6"/><path d="M8.5 13.5l2 1.2M13.5 16.5l2-.8M10 18l1.5-.9"/>',
  crew: '<circle cx="9" cy="8" r="3.2"/><path d="M3 20c.5-3.4 2.9-5.5 6-5.5s5.5 2.1 6 5.5"/><path d="M16 4.6a3.2 3.2 0 0 1 0 6.3M18 14.8c1.7.7 2.8 2.5 3 5.2"/>',
  plus: '<path d="M12 5v14M5 12h14"/>',
  x: '<path d="M6 6l12 12M18 6L6 18"/>',
  down: '<path d="M6 9l6 6 6-6"/>',
  left: '<path d="M15 6l-6 6 6 6"/>',
  right: '<path d="M9 6l6 6-6 6"/>',
  camera: '<path d="M4 8h3l2-3h6l2 3h3a1 1 0 0 1 1 1v9a1 1 0 0 1-1 1H4a1 1 0 0 1-1-1V9a1 1 0 0 1 1-1z"/><circle cx="12" cy="13" r="3.5"/>',
  image: '<rect x="3" y="4" width="18" height="16" rx="3"/><circle cx="9" cy="10" r="1.8"/><path d="M21 16l-5-5-9 9"/>',
  heart: '<path d="M12 20s-7-4.4-7-10a4 4 0 0 1 7-2.6A4 4 0 0 1 19 10c0 5.6-7 10-7 10z"/>',
  chat: '<path d="M5 18.5V6a2 2 0 0 1 2-2h10a2 2 0 0 1 2 2v8a2 2 0 0 1-2 2H8.5z"/>',
  smile: '<circle cx="11" cy="12" r="8"/><path d="M8 14c.8 1 1.8 1.5 3 1.5s2.2-.5 3-1.5M8.5 9.5h.01M13.5 9.5h.01"/><path d="M19 3v4M17 5h4"/>',
  lock: '<rect x="5" y="10.5" width="14" height="10" rx="2.5"/><path d="M8 10.5V8a4 4 0 0 1 8 0v2.5"/>',
  mail: '<rect x="3" y="5.5" width="18" height="13" rx="2.5"/><path d="M4 7l8 6 8-6"/>',
  check: '<path d="M5 12.5l4.5 4.5L19 7.5"/>',
  share: '<path d="M12 15V4M8 8l4-4 4 4"/><path d="M5 12v6a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2v-6"/>',
  copy: '<rect x="8" y="8" width="12" height="12" rx="2.5"/><path d="M16 8V6a2 2 0 0 0-2-2H6a2 2 0 0 0-2 2v8a2 2 0 0 0 2 2h2"/>',
  gear: '<circle cx="12" cy="12" r="3"/><path d="M12 2.5v2.2M12 19.3v2.2M4.6 4.6l1.6 1.6M17.8 17.8l1.6 1.6M2.5 12h2.2M19.3 12h2.2M4.6 19.4l1.6-1.6M17.8 6.2l1.6-1.6"/>',
  trash: '<path d="M4 7h16M9 7V4.5h6V7M6.5 7l1 13h9l1-13"/>',
  edit: '<path d="M4 20h4L19 9l-4-4L4 16z"/><path d="M13.5 6.5l4 4"/>',
  spark: '<path d="M12 3c.6 4.6 2.4 6.4 7 7-4.6.6-6.4 2.4-7 7-.6-4.6-2.4-6.4-7-7 4.6-.6 6.4-2.4 7-7z"/>',
  flame: '<path d="M12 21c-3.9 0-6.5-2.6-6.5-6.2 0-3.4 2.5-5.3 3.6-8.3.4 1.9 1.4 3 2.4 3.5C11.4 7 12.8 4.6 15 3c-.3 3 1.3 4.6 2.4 6.3 1 1.5 1.6 3 1.6 4.7 0 4.2-3 7-7 7z"/>',
  bell: '<path d="M6 16V11a6 6 0 0 1 12 0v5l1.5 2h-15z"/><path d="M10 20.5a2 2 0 0 0 4 0"/>',
  more: '<circle cx="5.5" cy="12" r="1.2"/><circle cx="12" cy="12" r="1.2"/><circle cx="18.5" cy="12" r="1.2"/>',
  lines: '<path d="M4 7h16M4 12h16M4 17h10"/>',
  addhome: '<rect x="4" y="4" width="16" height="16" rx="4.5"/><path d="M12 8.5v7M8.5 12h7"/>',
  key: '<circle cx="8" cy="15" r="4"/><path d="M11 12l8.5-8.5M16.5 6.5l2.5 2.5M14 9l2 2"/>',
  send: '<path d="M4 12l16-8-6 16-2.5-6.5z"/><path d="M11.5 13.5L20 4"/>',
  play: '<path d="M7 5v14l12-7z"/>',
  list: '<path d="M9 6h11M9 12h11M9 18h11"/><path d="M4 6l1 1 2-2M4 12l1 1 2-2M4 18l1 1 2-2"/>',
  trophy: '<path d="M8 4h8v5a4 4 0 0 1-8 0z"/><path d="M8 6H5a3 3 0 0 0 3 4M16 6h3a3 3 0 0 1-3 4M12 13v4M8.5 20h7M10 17h4"/>',
  door: '<path d="M14 4H6v16h8"/><path d="M11 12h10M18 9l3 3-3 3"/>',
  phone: '<rect x="7" y="2.5" width="10" height="19" rx="2.5"/><path d="M11 18.5h2"/>',
  calendar: '<rect x="3" y="5" width="18" height="16" rx="3"/><path d="M3 10h18M8 3v4M16 3v4"/>',
  eye: '<path d="M2.5 12S6 5.5 12 5.5 21.5 12 21.5 12 18 18.5 12 18.5 2.5 12 2.5 12z"/><circle cx="12" cy="12" r="2.8"/>',
  refresh: '<path d="M20 11a8 8 0 0 0-14.3-4.3M4 5v4h4M4 13a8 8 0 0 0 14.3 4.3M20 19v-4h-4"/>',
};

export function icon(name, cls = '') {
  return `<svg class="ic ${cls}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${P[name] || ''}</svg>`;
}

// A drawn face for each vibe, in its own colour.
const MOUTHS = {
  1: '<path d="M8.2 16.6c1.9-2.2 5.7-2.2 7.6 0"/>',
  2: '<path d="M8.6 16c1.7-1 5.1-1 6.8 0"/>',
  3: '<path d="M8.6 15.4h6.8"/>',
  4: '<path d="M8.4 14.4c1.9 2.2 5.3 2.2 7.2 0"/>',
  5: '<path d="M7.8 13.6h8.4c0 3-1.9 4.6-4.2 4.6s-4.2-1.6-4.2-4.6z" fill="#15161A"/>',
};
export function face(v, size = 28) {
  const vb = VIBES[v - 1];
  if (!vb) return '';
  const eyes = v === 1 ? '<path d="M7.6 9.6l2.4 1M16.4 9.6l-2.4 1"/>' : '<circle cx="9" cy="10.2" r="1.15" fill="#15161A" stroke="none"/><circle cx="15" cy="10.2" r="1.15" fill="#15161A" stroke="none"/>';
  return `<svg class="face" width="${size}" height="${size}" viewBox="0 0 24 24" role="img" aria-label="${vb.label}"><circle cx="12" cy="12" r="11" fill="${vb.color}"/><g fill="none" stroke="#15161A" stroke-width="1.7" stroke-linecap="round">${eyes}${MOUTHS[v]}</g></svg>`;
}

export function avatar(p, size = 36, cls = '') {
  if (!p) return '';
  return `<span class="av ${cls}" style="--c:${esc(p.color)};--s:${size}px" title="${esc(p.name)}" aria-hidden="true">${esc(p.emoji)}</span>`;
}

// ---------------------------------------------------------------- toast
let toastTimer;
export function toast(msg, kind = '') {
  const t = $('#toast');
  t.textContent = msg;
  t.className = `toast show ${kind}`;
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => { t.className = 'toast'; }, kind === 'err' ? 4200 : 2600);
}

// ---------------------------------------------------------------- sheets
// Each sheet is rendered once; parts marked data-part can be refreshed alone.
const stack = [];
export function openSheet(name, html, { full = false, onClose } = {}) {
  const host = $('#sheets');
  const wrap = document.createElement('div');
  wrap.className = 'sheet-wrap';
  wrap.dataset.sheet = name;
  wrap.innerHTML = `<div class="sheet-backdrop" data-a="close-sheet"></div><section class="sheet${full ? ' full' : ''}" role="dialog" aria-modal="true">${html}</section>`;
  host.appendChild(wrap);
  stack.push({ name, wrap, onClose });
  document.documentElement.classList.add('locked');
  return wrap;
}

export function topSheet() { return stack[stack.length - 1] || null; }
export function sheetEl(name) { return stack.find(s => s.name === name)?.wrap || null; }

export function closeSheet(name) {
  const i = name ? stack.map(s => s.name).lastIndexOf(name) : stack.length - 1;
  if (i < 0) return;
  const [s] = stack.splice(i, 1);
  s.wrap.classList.add('closing');
  setTimeout(() => s.wrap.remove(), 180);
  if (!stack.length) document.documentElement.classList.remove('locked');
  if (s.onClose) s.onClose();
}

export function closeAllSheets() { while (stack.length) closeSheet(); }

export function sheetHead(title, { back = false, extra = '' } = {}) {
  return `<header class="sheet-head"><h2>${title}</h2><div class="sheet-tools">${extra}<button class="iconbtn" data-a="close-sheet" aria-label="${back ? 'Back' : 'Close'}">${icon(back ? 'left' : 'x')}</button></div></header>`;
}

export function confirmSheet({ title, body = '', ok = 'OK', danger = false, cancel = 'Cancel' }) {
  return new Promise(resolve => {
    let done = false;
    const finish = v => { if (!done) { done = true; resolve(v); } };
    const wrap = openSheet('confirm', `
      ${sheetHead(esc(title))}
      <div class="sheet-body"><p class="muted">${body}</p></div>
      <div class="sheet-foot row2">
        <button class="btn ghost" data-confirm="0">${esc(cancel)}</button>
        <button class="btn ${danger ? 'danger' : ''}" data-confirm="1">${esc(ok)}</button>
      </div>`, { onClose: () => finish(false) });
    wrap.addEventListener('click', e => {
      const b = e.target.closest('[data-confirm]');
      if (!b) return;
      finish(b.dataset.confirm === '1');
      closeSheet('confirm');
    });
  });
}

export async function copyText(text, label = 'Copied') {
  try {
    await navigator.clipboard.writeText(text);
    toast(label);
  } catch {
    const ta = document.createElement('textarea');
    ta.value = text;
    ta.setAttribute('readonly', '');
    ta.style.position = 'fixed';
    ta.style.opacity = '0';
    document.body.appendChild(ta);
    ta.select();
    try { document.execCommand('copy'); toast(label); } catch { toast("Couldn't copy. Select it and copy by hand.", 'err'); }
    ta.remove();
  }
}

export async function shareText({ title, text, url }) {
  if (navigator.share) {
    try { await navigator.share({ title, text, url }); return true; } catch (e) { if (e && e.name === 'AbortError') return false; }
  }
  await copyText(url ? `${text} ${url}` : text, 'Copied, paste it anywhere');
  return true;
}

// ?ios=1 and ?standalone=1 pretend to be an iPhone or a Home Screen app, on this computer only
const pretend = k => /^(localhost|127\.0\.0\.1)$/.test(location.hostname) && new URLSearchParams(location.search).get(k) === '1';
export const isStandalone = () => pretend('standalone') || window.matchMedia('(display-mode: standalone)').matches || navigator.standalone === true;
export const inAppBrowser = () => /FBAN|FBAV|Instagram|Snapchat|TikTok|musical_ly|BytedanceWebview|Line\/|Discord/i.test(navigator.userAgent);
export const isIOS = () => pretend('ios') || /iP(hone|ad|od)/.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
