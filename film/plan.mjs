// One timeline for picture and sound, from the recorded scenes and the spoken lines. usage: node film/plan.mjs
import fs from 'node:fs'; import { LINES } from './script.mjs';
const W = new URL('./work/', import.meta.url), json = (f) => JSON.parse(fs.readFileSync(new URL(f, W), 'utf8')), secs = json('voice/times.json').times;
const scenes = [], audio = [], clips = [], cams = [], taps = {}; let t = 0;
const cam = (at, x, s = 1, ry = 0, y = 0, d = 1) => cams.push({ at: +at.toFixed(3), x, s, ry, y, d });
const say = (name, at) => { audio.push({ name, at, end: at + secs[name], text: LINES[name] }); return at + secs[name]; };
/** A scene with its big words. `run` speaks and shows, and returns when the scene is over. */
const scene = (id, big, run) => { const s = { id, big, start: t }; scenes.push(s); t = run(s); s.end = t; };
/** Shows a recorded take from `from` seconds on, slowed or sped up to fill the time. */
const clip = (take, from, start, end, rate = 1) => { taps[take] ??= json(`raw/${take}.json`); clips.push({ take, from, start, end, rate }); };
const tap = (take, i) => (taps[take] ??= json(`raw/${take}.json`))[i][0];
const L = 1370;
scene('cover', null, (s) => s.start + 1.6);
scene('cost', null, (s) => { s.cost = s.start + 0.5; return say('cost', s.start + 0.5) + 0.5; });
scene('title', null, (s) => { cam(s.start, L, 1, -14, 0, 0); clip('home', tap('home', 0) - 1.85, s.start, s.start + secs.title + 1, 0.17); return say('title', s.start + 0.6) + 0.4; });
scene('home', ['Your balance,', 'at the live rate'], (s) => { cam(s.start, L, 1.42, -7, 250, 1.1); clip('home', tap('home', 0) - 0.95, s.start, s.start + 4.3, 0.15); return say('home', s.start + 0.3) + 0.35; });
scene('assets', ['Eight coins,', 'six networks'], (s) => { cam(s.start, L, 1.05, -8, 0, 0.9); const a = tap('home', 0) - 0.35, e = say('assets', s.start + 0.25) + 0.6; clip('home', a, s.start, e); cam(s.start + 1.7, L, 1.4, -5, 240, 1); return e; });
scene('send', ['Check it,', 'and send'], (s) => { cam(s.start, L, 1.02, -8, 0, 0.9); const a = tap('send', 0) - 0.5, b = tap('send', 4) - 0.8, e = s.start + b - a; clip('send', a, s.start, e); say('send', s.start + 0.5); return e; });
scene('wait', ['Straight to', 'their wallet'], (s) => { cam(s.start, L, 1.32, -6, 200, 1); const e = say('wait', s.start + 0.2) + 0.4; clip('send', tap('send', 4) - 0.8, s.start, e, 0.01); return e; });
scene('how', null, (s) => { s.m = {}; let e = s.start + 0.5; for (const n of ['how1', 'how2', 'how3']) { s.m[n] = e; e = say(n, e) + 0.35; } s.m.back = e; return say('back', e) + 0.8; });
scene('scam', ['Fake address,', 'stopped'], (s) => { cam(s.start, L, 1.02, -8, 0, 0); const a = tap('scam', 2) - 1.1, e = say('scam', s.start + 0.6) + 0.7; clip('scam', a, s.start, e); cam(s.start + 1.3, L, 1.32, -5, 170, 1); return e; });
scene('receive', ['The right code,', 'every time'], (s) => { cam(s.start, L, 1.02, -8, 0, 0.9); const a = tap('receive', 0) - 0.6, e = say('receive', s.start + 0.4) + 0.5; clip('receive', a, s.start, e); return e; });
scene('swap', ['Swap at the', 'live price'], (s) => { cam(s.start, L, 1.02, -8, 0, 0.9); const a = tap('swap', 0) - 0.4, e = s.start + tap('swap', 4) + 2 - a; clip('swap', a, s.start, e); say('swap', s.start + 0.6); return e; });
scene('key', null, (s) => { s.m = { key1: s.start + 0.5 }; const e = say('key1', s.m.key1); s.m.key2 = e + 0.2; return say('key2', s.m.key2) + 1; });
scene('activity', ['In and out,', 'day by day'], (s) => { cam(s.start, L, 1.02, -8, 0, 0); const a = tap('activity', 0) - 0.4, e = s.start + Math.max(secs.activity + 1.2, tap('activity', 2) + 1.2 - a); clip('activity', a, s.start, e); say('activity', s.start + 0.6); return e; });
scene('proof', null, (s) => { s.m = say('proof', s.start + 0.5); return s.m + 0.6; });
scene('end', null, (s) => say('end', s.start + 1) + 3.6);
const need = [...new Set(clips.map((c) => c.take))], frames = Object.fromEntries(need.map((n) => [n, fs.readdirSync(new URL(`frames/${n}`, W)).length]));
fs.writeFileSync(new URL('plan.json', W), JSON.stringify({ duration: t, scenes, audio, clips, cams, taps, frames }));
for (const s of scenes) console.log(s.start.toFixed(1).padStart(6), s.id.padEnd(9), (s.end - s.start).toFixed(1)); console.log('film', t.toFixed(1), 's');
