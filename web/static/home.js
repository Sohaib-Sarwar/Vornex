// The converter and the globe on the first screen. No tracking, no outside requests.
const $ = (id) => document.getElementById(id);

const send = $('send'), money = $('money');
let rates = null;
const show = () => {
  const n = Number(send.value.replace(/,/g, '')), r = rates?.[money.value], ok = r && n > 0 && n < 1e7;
  $('get').textContent = ok ? (n * r).toLocaleString('en', { maximumFractionDigits: 0 }) : '…';
  $('rate').textContent = r ? `1 USDC = ${r.toLocaleString('en', { maximumFractionDigits: 2 })} ${money.value}` : 'Rate not available';
};
send.addEventListener('input', () => { send.value = send.value.replace(/[^\d.,]/g, '').slice(0, 9); show(); });
money.addEventListener('change', show);
fetch('/api/rates').then((r) => (r.ok ? r.json() : null)).then((j) => { rates = j?.rates ?? null; show(); }, show);

// On a phone the three screens become one, with tabs.
const list = document.querySelector('.wallet ul'), tabs = [...document.querySelectorAll('.tabs button')];
const mark = () => { const n = Math.round(list.scrollLeft / list.clientWidth); tabs.forEach((b, i) => b.setAttribute('aria-pressed', String(i === n))); };
const go = (n, behavior) => list.scrollTo({ left: n * list.clientWidth, behavior });
tabs.forEach((b, i) => b.addEventListener('click', () => go(i, 'smooth')));
list.addEventListener('scroll', mark, { passive: true }); new ResizeObserver(() => go(Math.max(tabs.findIndex((b) => b.getAttribute('aria-pressed') === 'true'), 0), 'instant')).observe(list);

// The menu follows the page.
const menu = [...document.querySelectorAll('.menu a')], parts = menu.map((a) => document.querySelector(a.hash || '.hero'));
addEventListener('scroll', () => { const n = parts.findLastIndex((p) => p.getBoundingClientRect().top < innerHeight * 0.45); menu.forEach((a, i) => a.classList.toggle('on', i === Math.max(n, 0))); }, { passive: true });

const bar = document.querySelector('.bar'), burger = document.querySelector('.burger');
const open = (yes) => { bar.classList.toggle('open', yes); burger.setAttribute('aria-expanded', String(yes)); };
burger.addEventListener('click', () => open(!bar.classList.contains('open')));
document.addEventListener('click', (e) => { if (!e.target.closest('.burger')) open(false); });
addEventListener('keydown', (e) => { if (e.key === 'Escape') { open(false); } });

const cv = $('globe'), g = cv.getContext('2d'), still = matchMedia('(prefers-reduced-motion: reduce)');
const HOME = [31.5, 74.3], FROM = [[51.5, -0.1], [40.7, -74], [43.7, -79.4], [24.7, 46.7], [25.2, 55.3], [45.5, 9.2], [3.1, 101.7], [-33.9, 151.2], [37.8, -122.4]];
let land = [], base = null, W = 0, H = 0, D = 1, seen = true, raf = 0;
// A flat map laid just below a curved horizon.
const size = () => { const R = Math.max(W * 0.74, 520), top = 22; const half = Math.min(W * (W < 700 ? 0.47 : 0.36), 640); return { R, top, cy: top + R, half, tall: Math.max(H - (innerWidth > 1180 ? 96 : 26) - top, half * 0.52) }; };
const at = (lat, lon) => {
  const { R, cy, half, tall } = size(), u = (lon - 14) / 142, x = half * Math.sin(u * 1.1) / Math.sin(1.1);
  return [W / 2 + x, cy - Math.sqrt(R * R - x * x) + 20 + ((76 - lat) / 118) * tall, u];
};
const line = (a, b) => { const lift = Math.hypot(b[0] - a[0], b[1] - a[1]) * 0.3; return [a, [(a[0] + b[0]) / 2, Math.min(a[1], b[1]) - lift * 0.55], b]; };
const along = ([a, c, b], t) => [0, 1].map((i) => (1 - t) ** 2 * a[i] + 2 * t * (1 - t) * c[i] + t * t * b[i]);
const glow = (c, x, y, r, a) => { const q = c.createRadialGradient(x, y, 0, x, y, r); q.addColorStop(0, `rgba(235,243,255,${a})`); q.addColorStop(0.18, `rgba(160,188,240,${a * 0.75})`); q.addColorStop(1, 'rgba(90,125,200,0)'); c.fillStyle = q; c.fillRect(x - r, y - r, 2 * r, 2 * r); };
let lines = [];
const paint = () => {
  D = Math.min(devicePixelRatio || 1, 2); W = cv.clientWidth; H = cv.clientHeight; cv.width = W * D; cv.height = H * D;
  base = document.createElement('canvas'); base.width = cv.width; base.height = cv.height;
  const c = base.getContext('2d'); c.scale(D, D);
  const { R, cy, half } = size();
  // the lit edge and the light that falls below it
  const body = c.createRadialGradient(W / 2, cy, R * 0.7, W / 2, cy, R); body.addColorStop(0, 'rgba(30,50,95,0)'); body.addColorStop(0.8, 'rgba(43,74,140,.2)'); body.addColorStop(1, 'rgba(104,140,210,.5)');
  c.fillStyle = body; c.beginPath(); c.arc(W / 2, cy, R, 0, 7); c.fill();
  const edge = c.createLinearGradient(W / 2 - R * 0.72, 0, W / 2 + R * 0.72, 0); edge.addColorStop(0, 'rgba(150,178,230,0)'); edge.addColorStop(0.5, 'rgba(236,242,255,1)'); edge.addColorStop(1, 'rgba(150,178,230,0)');
  for (const [w, b, a] of [[16, 34, 0.35], [5, 14, 0.6], [1.8, 0, 1]]) { c.globalAlpha = a; c.lineWidth = w; c.strokeStyle = edge; c.shadowColor = '#6f93d1'; c.shadowBlur = b * D; c.beginPath(); c.arc(W / 2, cy, R, Math.PI * 1.02, Math.PI * 1.98); c.stroke(); }
  c.shadowBlur = 0; c.globalAlpha = 1;
  const dot = Math.max(0.65, half / 640 * 1.2);
  for (let i = 0; i < land.length; i += 2) { const [x, y, u] = at(land[i] / 10, land[i + 1] / 10); c.fillStyle = `rgba(172,194,236,${0.82 - Math.abs(u) * 0.4})`; c.beginPath(); c.arc(x, y, dot, 0, 7); c.fill(); }
  const home = at(...HOME); lines = FROM.map((f) => line(at(...f), home));
  for (const [a, m, b] of lines) { const q = c.createLinearGradient(a[0], a[1], b[0], b[1]); q.addColorStop(0, 'rgba(150,178,230,.4)'); q.addColorStop(1, 'rgba(236,242,255,.95)'); c.strokeStyle = q; c.lineWidth = 1.3; c.shadowColor = '#6f93d1'; c.shadowBlur = 9 * D; c.beginPath(); c.moveTo(a[0], a[1]); c.quadraticCurveTo(m[0], m[1], b[0], b[1]); c.stroke(); c.shadowBlur = 0; glow(c, a[0], a[1], 15, 0.9); }
  glow(c, home[0], home[1], 40, 1); draw(1400);
};
const draw = (t) => {
  g.setTransform(1, 0, 0, 1, 0, 0); g.clearRect(0, 0, cv.width, cv.height); g.drawImage(base, 0, 0); g.scale(D, D);
  lines.forEach((l, i) => { const k = (t / 3200 + i * 0.37) % 1.35; if (k < 1) { const e = k * k * (3 - 2 * k), [x, y] = along(l, e); glow(g, x, y, 13, Math.min(1, 6 * k, 6 * (1 - k))); } });
};
const run = (t) => { draw(t); raf = seen && !still.matches ? requestAnimationFrame(run) : 0; };
fetch('/land.json').then((r) => r.json()).then((j) => {
  land = j; paint(); new ResizeObserver(() => { if (cv.clientWidth !== W || cv.clientHeight !== H) paint(); }).observe(cv);
  new IntersectionObserver(([e]) => { seen = e.isIntersecting; if (seen && !raf) raf = requestAnimationFrame(run); }).observe(cv);
});
