// Writes the coin logos and the site's QR code as SVG files, from the same drawings the app uses. usage: node tools/marks.mjs
import fs from 'node:fs'; import { createRequire } from 'node:module';
const src = fs.readFileSync('app/src/ui/kit.tsx', 'utf8'), out = 'web/static/img/marks'; fs.mkdirSync(out, { recursive: true });
const body = src.slice(src.indexOf('= {', src.indexOf('const COIN: Record')) + 2, src.indexOf('\n};\nexport const CoinMark') + 2), COIN = Function(`return (${body})`)();
for (const [k, { bg, paths }] of Object.entries(COIN)) {
  const sol = k === 'sol', p = paths.map(([d, o]) => `<path d="${d}" fill="${sol ? 'url(#s)' : '#fff'}"${o ? ` fill-opacity="${o}"` : ''}/>`).join('');
  fs.writeFileSync(`${out}/${k}.svg`, sol
    ? `<svg xmlns="http://www.w3.org/2000/svg" viewBox="-5 -5 34 34"><defs><linearGradient id="s" x1="3" y1="20" x2="21" y2="4" gradientUnits="userSpaceOnUse"><stop stop-color="#9945FF"/><stop offset=".5" stop-color="#5C9FE0"/><stop offset="1" stop-color="#14F195"/></linearGradient></defs><circle cx="12" cy="12" r="17" fill="#000"/>${p}</svg>`
    : `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 32 32"><circle cx="16" cy="16" r="16" fill="${bg}"/>${p}</svg>`);
}
const base = src.match(/fill="#0052FF" d="([^"]+)"/)[1];
fs.writeFileSync(`${out}/base.svg`, `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 111 111"><circle cx="55" cy="55" r="54" fill="#fff"/><path fill="#0052FF" d="${base}"/></svg>`);
const qr = createRequire(new URL('../app/package.json', import.meta.url))('qrcode-generator')(0, 'Q'); qr.addData('https://vornex-wallet.vercel.app'); qr.make();
const n = qr.getModuleCount(), eye = (r, c) => (r < 7 && (c < 7 || c >= n - 7)) || (r >= n - 7 && c < 7); let d = '';
for (let r = 0; r < n; r++) for (let c = 0; c < n; c++) if (qr.isDark(r, c) && !eye(r, c)) d += `M${c + 0.06} ${r + 0.5}a.44 .44 0 1 0 .88 0a.44 .44 0 1 0-.88 0`;
const eyes = [[0, 0], [n - 7, 0], [0, n - 7]].map(([x, y]) => `<rect x="${x + 0.5}" y="${y + 0.5}" width="6" height="6" rx="1.9" fill="none" stroke="#07090E"/><rect x="${x + 2}" y="${y + 2}" width="3" height="3" rx=".9" fill="#07090E"/>`).join('');
fs.writeFileSync(`${out}/qr.svg`, `<svg xmlns="http://www.w3.org/2000/svg" viewBox="-3 -3 ${n + 6} ${n + 6}"><rect x="-3" y="-3" width="${n + 6}" height="${n + 6}" rx="3" fill="#fff"/>${eyes}<path d="${d}" fill="#07090E"/></svg>`);
console.log(fs.readdirSync(out).join(' '), 'modules', n);
