// Speaks the script with the open Kokoro voice. usage: KOKORO=<folder with node_modules> node voice.mjs [line ...]   (no names: every line)
import fs from 'node:fs'; import { createRequire } from 'node:module'; import { pathToFileURL } from 'node:url'; import { LINES } from './script.mjs';
const need = createRequire(`${process.env.KOKORO}/package.json`), load = async (n) => import(pathToFileURL(need.resolve(n)));
const { KokoroTTS } = await load('kokoro-js');
const tts = await KokoroTTS.from_pretrained('onnx-community/Kokoro-82M-v1.0-ONNX', { dtype: 'q8', device: 'cpu' });
const only = process.argv.slice(2), times = only.length ? JSON.parse(fs.readFileSync('work/voice/times.json', 'utf8')).times : {};
for (const [name, text] of Object.entries(LINES).filter(([n]) => !only.length || only.includes(n))) {
  const a = await tts.generate(text, { voice: 'am_michael', speed: 0.98 });
  let x = a.audio, i = 0, j = x.length - 1; while (Math.abs(x[i]) < 0.008) i++; while (Math.abs(x[j]) < 0.008) j--;
  x = x.slice(Math.max(0, i - 480), Math.min(x.length, j + 1900));
  let s = 0, n = 0; for (const v of x) if (Math.abs(v) > 0.01) { s += v * v; n++; }
  const g = 0.13 / Math.sqrt(s / n), b = Buffer.alloc(x.length * 4); x.forEach((v, k) => b.writeFloatLE(Math.max(-0.95, Math.min(0.95, v * g)), k * 4));
  fs.writeFileSync(`work/voice/${name}.f32`, b); times[name] = +(x.length / a.sampling_rate).toFixed(3); console.log(name, times[name]);
}
fs.writeFileSync('work/voice/times.json', JSON.stringify({ rate: 24000, times }));
console.log('total', Object.values(times).reduce((p, q) => p + q, 0).toFixed(1));
