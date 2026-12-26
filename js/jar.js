// Year Jar: the jar itself, drawn as SVG. Paper slips are moments (in each
// friend's colour); little envelopes are sealed notes.
import { COLORS, mulberry } from './logic.js';
import { esc } from './ui.js';

let uid = 0;
const BODY = 'M58 50C58 60 30 63 30 84V214C30 230 42 240 60 240H140C158 240 170 230 170 214V84C170 63 142 60 142 50Z';

function slip(x, y, r, c) {
  return `<g transform="translate(${x.toFixed(1)} ${y.toFixed(1)}) rotate(${r.toFixed(0)} 8.5 5)"><rect width="17" height="10" rx="2.2" fill="${c}"/><path d="M2.5 2.4h12" stroke="#fff" stroke-opacity=".45" stroke-width="1.3" stroke-linecap="round"/></g>`;
}

function envelope(x, y, r) {
  return `<g transform="translate(${x.toFixed(1)} ${y.toFixed(1)}) rotate(${r.toFixed(0)} 9 6)"><rect width="18" height="12" rx="1.6" fill="#FFFDF6" stroke="#15161A" stroke-opacity=".2" stroke-width=".9"/><path d="M.8 .9L9 7l8.2-6.1" fill="none" stroke="#15161A" stroke-opacity=".22" stroke-width=".9"/><circle cx="9" cy="7" r="2.3" fill="#FF5A47"/></g>`;
}

// slips: colours, oldest first. notes: how many envelopes to mix in.
export function jarSVG({ slips = [], notes = 0, label = '', open = false, falling = 0, title = '', inline = false } = {}) {
  const id = `jar${++uid}`;
  const rnd = mulberry(20270101);
  const total = Math.min(slips.length + notes, 150);
  // scatter the envelopes through the pile, one per even stretch of slips
  const noteCount = Math.min(notes, total);
  const rn = mulberry(99);
  const noteAt = new Set(Array.from({ length: noteCount }, (_, k) => Math.floor(((k + 0.15 + rn() * 0.7) * total) / noteCount)));
  let inside = '';
  let si = 0;
  for (let i = 0; i < total; i++) {
    const row = Math.floor(i / 7), col = i % 7;
    const x = 37 + col * 17.6 + (row % 2) * 8 + (rnd() - 0.5) * 6;
    const y = 224 - row * 8.1 + (rnd() - 0.5) * 4;
    const r = (rnd() - 0.5) * 76;
    if (noteAt.has(i)) inside += envelope(x, y, r);
    else { inside += slip(x, y, r, slips[si++] || COLORS[i % COLORS.length]); }
  }
  let fall = '';
  for (let i = 0; i < falling; i++) {
    const x = 78 + ((i * 23) % 44);
    fall += `<g class="fall" style="animation-delay:${(i * 0.9).toFixed(1)}s">${slip(x, 8, (i % 2 ? 1 : -1) * 20, COLORS[(i * 3 + 1) % COLORS.length])}</g>`;
  }
  const lid = `<g class="lid"${open ? ' transform="translate(62 -16) rotate(26 100 25)"' : ''}>
      <rect x="50" y="10" width="100" height="30" rx="7" fill="url(#${id}m)" stroke="currentColor" stroke-opacity=".55" stroke-width="2.5"/>
      <path d="M55 19h90M55 25h90M55 31h90" stroke="#15161A" stroke-opacity=".16" stroke-width="1.6"/>
      <path d="M59 14h82" stroke="#fff" stroke-opacity=".85" stroke-width="2" stroke-linecap="round"/>
    </g>`;
  const tag = label ? `<g class="tag"><rect x="61" y="122" width="78" height="46" rx="7" fill="#FFFDF6" stroke="#15161A" stroke-opacity=".14" stroke-width="1.2"/><text x="100" y="154" text-anchor="middle" class="tag-text">${esc(label)}</text></g>` : '';
  return `<svg class="jar" viewBox="0 -20 200 272" role="img" aria-label="${esc(title || `A jar holding ${slips.length} moments`)}">
    <defs>
      <linearGradient id="${id}g" x1="0" x2="1">${inline
        ? '<stop offset="0" stop-color="#fff" stop-opacity=".78"/><stop offset="1" stop-color="#c4e9ee" stop-opacity=".6"/>'
        : '<stop offset="0" class="glass-a"/><stop offset="1" class="glass-b"/>'}</linearGradient>
      <linearGradient id="${id}s" x1="0" x2="1"><stop offset="0" stop-color="#fff" stop-opacity=".38"/><stop offset=".45" stop-color="#fff" stop-opacity="0"/></linearGradient>
      <linearGradient id="${id}m" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#E9EBEF"/><stop offset="1" stop-color="#A3A9B4"/></linearGradient>
      <clipPath id="${id}c"><path d="${BODY}"/></clipPath>
    </defs>
    <ellipse cx="100" cy="244" rx="74" ry="5.5" fill="#15161A" fill-opacity=".13"/>
    <path d="${BODY}" fill="url(#${id}g)"/>
    <g clip-path="url(#${id}c)">${inside}</g>
    ${fall}
    <path d="${BODY}" fill="url(#${id}s)"/>
    <path d="M154 92C160 96 162 101 162 109V212C162 224 156 231 146 233C152 226 154 220 154 212Z" fill="#15161A" fill-opacity=".07"/>
    <path d="M42 100V194M42 205v8" stroke="#fff" stroke-opacity=".8" stroke-width="6" stroke-linecap="round"/>
    <path d="${BODY}" fill="none" stroke="currentColor" stroke-opacity=".55" stroke-width="3"/>
    <rect x="57" y="37" width="86" height="15" rx="3.5" fill="url(#${id}g)" stroke="currentColor" stroke-opacity=".55" stroke-width="2.5"/>
    ${tag}
    ${lid}
  </svg>`;
}
