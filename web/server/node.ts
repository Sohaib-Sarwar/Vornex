import type { IncomingMessage, ServerResponse } from "node:http";
import { handle } from "./api.ts";

/** Lets the same handler run on Vercel and on a laptop. */
export default async function node(req: IncomingMessage, res: ServerResponse) {
  const chunks: Buffer[] = [];
  let size = 0;
  for await (const c of req) { size += (c as Buffer).length; if (size > 8192) { res.writeHead(413).end(); return; } chunks.push(c as Buffer); }
  const headers = new Headers();
  for (const [k, v] of Object.entries(req.headers)) if (typeof v === "string") headers.set(k, v);
  const body = chunks.length ? Buffer.concat(chunks) : undefined;
  const out = await handle(new Request(`http://${req.headers.host ?? "localhost"}${req.url}`, { method: req.method, headers, body }), process.env);
  res.writeHead(out.status, Object.fromEntries(out.headers));
  res.end(await out.text());
}
