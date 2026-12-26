// node tools/make-assets.mjs : writes the icon/preview SVGs and the calendar reminder files.
// The PNG icons are then drawn from those SVGs with Edge (see README).
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { jarSVG } from '../js/jar.js';
import { COLORS, mulberry } from '../js/logic.js';

const root = path.join(path.dirname(fileURLToPath(import.meta.url)), '..');
const r = mulberry(27);
const slips = Array.from({ length: 84 }, () => COLORS[Math.floor(r() * COLORS.length)]);
const jar = (w, x, y) => jarSVG({ slips, inline: true, title: 'Year Jar' })
  .replace('<svg class="jar"', `<svg x="${x}" y="${y}" width="${w}" height="${(w * 272) / 200}" style="color:#15161a"`);

const icon = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 512 512" width="512" height="512">
  <rect width="512" height="512" fill="#ffd43b"/>
  <circle cx="256" cy="262" r="196" fill="#ffc83a"/>
  ${jar(256, 128, 58)}
</svg>`;
fs.writeFileSync(path.join(root, 'tools', 'icon.svg'), icon);

const og = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1200 630" width="1200" height="630">
  <style>@import url("https://fonts.googleapis.com/css2?family=Fredoka:wght@600;700&amp;display=block");</style>
  <rect width="1200" height="630" fill="#ffd43b"/>
  <circle cx="975" cy="330" r="240" fill="#ffc83a"/>
  ${jar(290, 830, 100)}
  <text x="90" y="290" font-family="Fredoka, 'Arial Rounded MT Bold', Arial, sans-serif" font-weight="700" font-size="124" fill="#15161a">Year Jar</text>
  <text x="94" y="368" font-family="Fredoka, Segoe UI, Arial, sans-serif" font-weight="600" font-size="35" fill="#15161a">One moment a day, with your friends.</text>
  <text x="94" y="420" font-family="Fredoka, Segoe UI, Arial, sans-serif" font-weight="600" font-size="35" fill="#15161a">Open the jar together on New Year's Eve.</text>
</svg>`;
fs.writeFileSync(path.join(root, 'tools', 'og.svg'), og);

// Daily calendar reminders: floating local time, every day through the end of 2027.
const site = 'https://jordankyee-star.github.io/year-jar/';
for (const t of ['1900', '2000', '2100', '2200']) {
  const end = String(Number(t) + 5).padStart(4, '0');
  const ics = [
    'BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//Year Jar//Daily reminder//EN', 'CALSCALE:GREGORIAN', 'METHOD:PUBLISH',
    'X-WR-CALNAME:Year Jar', 'BEGIN:VEVENT', `UID:year-jar-daily-${t}@year-jar`, 'DTSTAMP:20261218T120000Z',
    `DTSTART:20261219T${t}00`, `DTEND:20261219T${end}00`, 'RRULE:FREQ=DAILY;UNTIL=20271231T235959',
    "SUMMARY:Drop today's moment in the Year Jar", "DESCRIPTION:One photo or a few words. That's it.", `URL:${site}`,
    'TRANSP:TRANSPARENT', 'BEGIN:VALARM', 'ACTION:DISPLAY', "DESCRIPTION:Drop today's moment in the Year Jar", 'TRIGGER:PT0M', 'END:VALARM',
    'END:VEVENT', 'END:VCALENDAR', '',
  ].join('\r\n');
  fs.writeFileSync(path.join(root, 'reminders', `year-jar-${t}.ics`), ics);
}
console.log('wrote tools/icon.svg, tools/og.svg and 4 reminder files');
