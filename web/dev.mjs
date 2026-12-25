// Local server: the static site from dist/ and the API, on one port.
import fs from "node:fs"; import http from "node:http"; import path from "node:path"; import { registerHooks } from "node:module";
registerHooks({ resolve: (s, c, next) => { try { return next(s, c); } catch (e) { return next(s, { ...c, parentURL: import.meta.url }); } } }); // core's packages come from here
const { default: api } = await import("./server/node.ts");
const root = path.resolve("dist"), types = { ".html": "text/html", ".css": "text/css", ".js": "text/javascript", ".webp": "image/webp", ".svg": "image/svg+xml", ".png": "image/png", ".woff2": "font/woff2", ".mp4": "video/mp4", ".pdf": "application/pdf", ".vtt": "text/vtt", ".json": "application/json" };
http.createServer((req, res) => {
  const p = decodeURIComponent(new URL(req.url, "http://x").pathname);
  if (p.startsWith("/api/")) return void api(req, res);
  let f = path.join(root, p === "/" ? "index.html" : p); if (!path.extname(f)) f += ".html";
  if (!f.startsWith(root) || !fs.existsSync(f)) return void res.writeHead(404).end("Not found");
  res.writeHead(200, { "content-type": types[path.extname(f)] ?? "application/octet-stream" }); fs.createReadStream(f).pipe(res);
}).listen(Number(process.env.PORT ?? 3000), "127.0.0.1", () => console.log("http://127.0.0.1:" + (process.env.PORT ?? 3000)));
