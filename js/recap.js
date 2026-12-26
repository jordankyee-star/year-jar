// Year Jar: month and year recaps, played like stories (tap to go on).
import * as L from './logic.js';
import { S, group, locked, person, today } from './state.js';
import { avatar, esc, face, icon } from './ui.js';
import { jarSVG } from './jar.js';
import { hydrate } from './photos.js';
import { bgStyle } from './views.js';
import { voteOptions } from './sheets.js';

let R = null;
const reduced = () => window.matchMedia('(prefers-reduced-motion: reduce)').matches;

function photo(m, cls = 's-photo') {
  if (m.photo_path) return `<div class="${cls}"><img data-photo="${esc(m.photo_path)}" alt="${esc(m.caption || 'Photo')}"></div>`;
  return `<div class="${cls} txt" style="${bgStyle(m.bg)}"><span>${esc(m.caption)}</span></div>`;
}

function tile(m, label = '') {
  const inner = m.thumb_path ? `<img data-photo="${esc(m.thumb_path)}" alt="">` : `<span class="tile-txt" style="${bgStyle(m.bg)}">Aa</span>`;
  return `<span class="s-tile">${inner}${label ? `<em>${esc(label)}</em>` : ''}</span>`;
}

function sparkline(values) {
  const pts = values.map((v, i) => (v == null ? null : [i, v])).filter(Boolean);
  if (pts.length < 2) return '';
  const w = 300, h = 120, n = Math.max(1, values.length - 1);
  const x = i => (i / n) * (w - 16) + 8;
  const y = v => h - 10 - ((v - 1) / 4) * (h - 20);
  const d = pts.map(([i, v], k) => `${k ? 'L' : 'M'}${x(i).toFixed(1)} ${y(v).toFixed(1)}`).join(' ');
  const dots = pts.map(([i, v]) => `<circle cx="${x(i).toFixed(1)}" cy="${y(v).toFixed(1)}" r="3.2" fill="${L.vibeFor(v).color}"/>`).join('');
  return `<svg class="s-spark" viewBox="0 0 ${w} ${h}" role="img" aria-label="How the days felt over time"><path d="M8 ${y(3).toFixed(1)}H${w - 8}" stroke="currentColor" stroke-opacity=".2" stroke-dasharray="3 5"/><path d="${d}" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linejoin="round" stroke-linecap="round"/>${dots}</svg>`;
}

function slides(data) {
  const g = group();
  const out = [];
  const monthName = data.isYear ? '' : L.MONTHS[+data.period.slice(5) - 1];
  const done = L.periodEnd(data.period) < today() || (data.isYear && data.elapsed >= data.totalDays);
  const active = data.people.filter(p => p.count).length;
  const colors = S.g.moments.filter(m => (data.isYear ? L.yearOf(m.day) === data.year : m.day.startsWith(data.period))).slice(-60).map(m => person(m.person_id).color);

  out.push({ cls: 'sun', html: `<p class="kicker">${data.isYear ? `${esc(g.name)} opens the jar` : `${esc(g.name)} · ${done ? 'month in the jar' : 'the month so far'}`}</p>
    <h1 class="s-title">${data.isYear ? data.year : monthName}</h1>
    <div class="s-jar">${jarSVG({ slips: colors, open: data.isYear, label: String(data.year) })}</div>
    <p class="s-big">${L.plural(data.count, 'moment')}</p><p>from ${L.plural(active, 'person', 'people')}${done ? '' : ' so far'}</p>` });

  if (data.count) {
    const max = Math.max(1, data.elapsed);
    out.push({ cls: 'ink', html: `<p class="kicker">Days captured</p>
      <h2 class="s-h">${data.daysWithAny} of ${data.elapsed} days made it into the jar</h2>
      <ul class="s-bars">${data.people.map(p => { const who = person(p.person_id); return `<li>${avatar(who, 30)}<span class="s-name">${esc(who.name)}</span>
        <span class="s-bar"><b style="width:${Math.round((p.count / max) * 100)}%;background:${esc(who.color)}"></b></span><span class="s-n">${p.count}</span></li>`; }).join('')}</ul>` });

    if (data.isYear) {
      out.push({ cls: 'paper', html: `<p class="kicker">Twelve months</p><h2 class="s-h">The year, a month at a time</h2>
        <div class="s-mosaic y">${data.months.map(x => (x.pick ? tile(x.pick, L.MONTHS[+x.period.slice(5) - 1].slice(0, 3)) : `<span class="s-tile empty"><em>${L.MONTHS[+x.period.slice(5) - 1].slice(0, 3)}</em></span>`)).join('')}</div>` });
    } else if (data.mosaic.length > 1) {
      out.push({ cls: 'paper', html: `<p class="kicker">Every day of ${monthName}</p><h2 class="s-h">${L.plural(data.daysWithAny, 'day')}, one square each</h2>
        <div class="s-mosaic m">${data.mosaic.map(m => tile(m)).join('')}</div>` });
    }

    const loved = data.loved[0];
    if (loved) {
      const who = person(loved.person_id);
      out.push({ cls: 'ink', html: `<p class="kicker">Most loved</p>${photo(loved)}
        <p class="s-cap">${esc(loved.photo_path ? loved.caption : '')}</p>
        <p class="s-by">${avatar(who, 26)}<span>${esc(who.name)} · ${L.fmtShort(loved.day)} · ${L.plural(loved.reactions.length, 'reaction')}</span></p>` });
    }

    const best = [...data.people].sort((a, b) => b.longest - a.longest)[0];
    if (best && best.longest >= 3) {
      const who = person(best.person_id);
      out.push({ cls: 'color', style: `--slide:${esc(who.color)}`, html: `<p class="kicker">Longest streak</p><p class="s-huge">${best.longest}</p>
        <p class="s-h">days in a row for ${esc(who.name)} ${icon('flame')}</p>` });
    }

    if (data.fullHouse.length) {
      out.push({ cls: 'sun', html: `<p class="kicker">Full house</p><h2 class="s-h">On ${L.plural(data.fullHouse.length, 'day')}, every single person added a moment</h2>
        <div class="s-dates">${data.fullHouse.slice(0, 12).map(d => `<span>${L.fmtShort(d)}</span>`).join('')}${data.fullHouse.length > 12 ? `<span>+${data.fullHouse.length - 12}</span>` : ''}</div>` });
    }

    if (data.avgVibe) {
      const v = L.vibeFor(data.avgVibe);
      out.push({ cls: 'paper', html: `<p class="kicker">The vibe</p><div class="s-face">${face(Math.round(data.avgVibe), 92)}</div>
        <h2 class="s-h">Mostly ${v.label.toLowerCase()} ${data.isYear ? 'months' : 'days'}</h2>${sparkline(data.vibeDays)}
        <p class="muted small">${data.isYear ? 'Each dot is a month' : 'Each dot is a day'}, from how everyone said the day went.</p>` });
    }
  }

  if (data.bucketDone.length) {
    out.push({ cls: 'ink', html: `<p class="kicker">Checked off</p><h2 class="s-h">${data.isYear ? `${data.bucketAllDone} of ${data.bucketTotal} things on the list, done` : `Done in ${monthName}`}</h2>
      <ul class="s-list">${data.bucketDone.slice(0, 8).map(b => `<li>${icon('check')}<span>${esc(b.title)}</span></li>`).join('')}</ul>` });
  }

  if (data.isYear && data.predictions.length) {
    const byQ = new Map();
    for (const c of data.predictions) {
      const q = c.question || 'Predictions';
      if (!byQ.has(q)) byQ.set(q, []);
      byQ.get(q).push(c);
    }
    out.push({ cls: 'paper', scroll: true, html: `<p class="kicker">Predictions, unsealed</p><h2 class="s-h">Who called it?</h2>
      <div class="s-preds">${[...byQ].map(([q, list]) => `<section><h3>${esc(q)}</h3>${list.map(c => `<p>${avatar(person(c.person_id), 22)}<span><b>${esc(person(c.person_id).name)}:</b> ${esc(c.body)}</span></p>`).join('')}</section>`).join('')}</div><p class="muted small">Tap to go on</p>` });
  }
  if (data.isYear && data.notes.length) {
    out.push({ cls: 'ink', scroll: true, html: `<p class="kicker">Sealed notes</p><h2 class="s-h">${L.plural(data.notes.length, 'note')} from the jar</h2>
      <div class="s-notes">${data.notes.map(c => `<article>${avatar(person(c.person_id), 24)}<p class="hand">${esc(c.body)}</p><span class="muted small">${esc(person(c.person_id).name)}, sealed ${L.fmtShort(L.dayStr(new Date(c.created_at)))}</span></article>`).join('')}</div><p class="muted small">Tap to go on</p>` });
  }

  if (data.winner) {
    const who = person(data.winner.moment.person_id);
    out.push({ cls: 'sun', html: `<p class="kicker">${data.isYear ? 'Moment of the year' : 'Moment of the month'}</p>${photo(data.winner.moment)}
      <p class="s-by">${avatar(who, 26)}<span>${esc(who.name)} · ${L.plural(data.winner.votes, 'vote')}</span></p>` });
  }

  const canVote = done && voteOptions(data.period).length > 1;
  const voted = S.g.votes.some(v => v.period === data.period && v.voter === S.me.id);
  out.push({ cls: 'ink', final: true, html: `<p class="kicker">${data.isYear ? 'That was the year' : `That was ${monthName}`}</p>
    <h2 class="s-title small">${data.isYear ? `See you in ${data.year + 1}` : done ? 'On to the next one' : 'More to come'}</h2>
    <div class="s-actions">
      ${canVote ? `<button class="btn sun" data-a="recap-vote" data-v="${data.period}">${voted ? 'Change my vote' : `Pick the moment of the ${data.isYear ? 'year' : 'month'}`}</button>` : ''}
      <button class="btn glass" data-a="recap-again">${icon('refresh')} Watch again</button>
      <button class="btn glass" data-a="recap-close">Done</button>
    </div>` });
  return out;
}

function show(i) {
  if (!R) return;
  R.i = Math.max(0, Math.min(R.slides.length - 1, i));
  const s = R.slides[R.i];
  const stage = R.el.querySelector('.story-stage');
  stage.className = `story-stage ${s.cls}${s.scroll ? ' scroll' : ''}`;
  stage.setAttribute('style', s.style || '');
  stage.innerHTML = `<div class="slide">${s.html}</div>`;
  hydrate(stage);
  R.el.querySelectorAll('.story-bars i').forEach((bar, k) => {
    bar.className = k < R.i ? 'done' : k === R.i ? 'on' : '';
    const b = bar.firstElementChild;
    b.style.animation = 'none';
    void b.offsetWidth;
    b.style.animation = '';
  });
  R.el.classList.toggle('auto', !s.final && !s.scroll && !reduced());
}

function next() { if (R && R.i < R.slides.length - 1) show(R.i + 1); }
function prev() { if (R) show(R.i - 1); }

export function closeRecap() {
  if (!R) return;
  R.el.remove();
  document.removeEventListener('keydown', R.keys);
  R = null;
  if (!document.querySelector('.sheet-wrap')) document.documentElement.classList.remove('locked');
}

export function openRecap(period, { preview = false } = {}) {
  closeRecap();
  const g = group();
  let capsules = S.g.capsules;
  if (preview && S.api.sealedPreview) capsules = [...capsules, ...S.api.sealedPreview()];
  const data = L.buildRecap(period, {
    moments: S.g.moments.filter(m => !locked(m)), members: S.g.members, bucket: S.g.bucket, votes: S.g.votes, capsules,
    today: preview ? `${g.year}-12-31` : today(),
  });
  const list = slides(data);
  const el = document.createElement('div');
  el.className = 'story';
  el.setAttribute('role', 'dialog');
  el.setAttribute('aria-modal', 'true');
  el.setAttribute('aria-label', `${data.label} recap`);
  el.innerHTML = `<div class="story-bars">${list.map(() => '<i><b></b></i>').join('')}</div>
    <button class="story-x iconbtn" data-a="recap-close" aria-label="Close recap">${icon('x')}</button>
    <div class="story-stage"></div>
    <button class="story-tap prev" aria-label="Previous"></button><button class="story-tap next" aria-label="Next"></button>`;
  document.body.appendChild(el);
  document.documentElement.classList.add('locked');
  R = { el, slides: list, i: 0 };
  R.keys = e => {
    if (e.key === 'ArrowRight') next();
    else if (e.key === 'ArrowLeft') prev();
    else if (e.key === 'Escape') { e.stopPropagation(); closeRecap(); }
  };
  document.addEventListener('keydown', R.keys);
  el.querySelector('.story-tap.prev').addEventListener('click', prev);
  el.querySelector('.story-tap.next').addEventListener('click', next);
  el.addEventListener('animationend', e => {
    if (e.animationName === 'fill' && e.target.parentElement && e.target.parentElement.classList.contains('on')) next();
  });
  const hold = on => el.classList.toggle('paused', on);
  el.addEventListener('pointerdown', e => { if (e.target.closest('.story-tap')) hold(true); });
  ['pointerup', 'pointercancel', 'pointerleave'].forEach(t => el.addEventListener(t, () => hold(false)));
  el.addEventListener('click', e => {
    const a = e.target.closest('[data-a]');
    if (a) {
      if (a.dataset.a === 'recap-again') { e.stopPropagation(); show(0); }
      return;
    }
    // slides that scroll have no tap zones on top, so a tap anywhere turns the page
    if (R && R.slides[R.i].scroll && e.target.closest('.story-stage')) { if (e.clientX < innerWidth * 0.3) prev(); else next(); }
  });
  show(0);
}

export const recapOpen = () => !!R;
