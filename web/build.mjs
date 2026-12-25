// Makes the site and its one server function in Vercel's Build Output format, plus dist/ for local use.
import { build } from "esbuild"; import fs from "node:fs";
// The current Android build. Later versions arrive over the air.
const APK = "https://expo.dev/artifacts/eas/RI1_q6xO_yt0ftsmCejcx5mNRRPZ1gFQYi8BuUL82Ak.apk";
const out = ".vercel/output", fn = `${out}/functions/api.func`;
fs.rmSync(out, { recursive: true, force: true }); fs.rmSync("dist", { recursive: true, force: true });
fs.mkdirSync(fn, { recursive: true });
fs.cpSync("static", `${out}/static`, { recursive: true });
const common = { bundle: true, minify: true, nodePaths: ["node_modules"], legalComments: "none" }; // core's packages come from here
await build({ ...common, entryPoints: ["server/claim-page.ts"], outfile: `${out}/static/claim.js`, format: "esm", target: "es2022" });
await build({ ...common, entryPoints: ["server/node.ts"], outfile: `${fn}/index.mjs`, format: "esm", platform: "node", target: "node22" });
fs.cpSync(`${out}/static`, "dist", { recursive: true });
fs.writeFileSync(`${fn}/.vc-config.json`, JSON.stringify({ runtime: "nodejs22.x", handler: "index.mjs", launcherType: "Nodejs", shouldAddHelpers: false, maxDuration: 30 }));
const csp = "default-src 'self'; connect-src 'self' https://sepolia.base.org; img-src 'self'; style-src 'self'; script-src 'self'; base-uri 'none'; form-action 'none'; frame-ancestors 'none'; object-src 'none'";
fs.writeFileSync(`${out}/config.json`, JSON.stringify({
  version: 3,
  routes: [
    { src: "/(.*)", headers: { "content-security-policy": csp, "x-content-type-options": "nosniff", "referrer-policy": "no-referrer", "strict-transport-security": "max-age=63072000; includeSubDomains", "permissions-policy": "camera=(), microphone=(), geolocation=()" }, continue: true },
    { src: "/download", status: 302, headers: { location: APK, "cache-control": "no-store" } },
    { src: "/(fonts|img|shots|film)/(.*)", headers: { "cache-control": "public, max-age=86400" }, continue: true },
    { src: "/claim/?", dest: "/claim.html" },
    { src: "/api/(.*)", dest: "/api" },
    { handle: "filesystem" },
    { src: "/(.*)", status: 404, dest: "/404.html" },
  ],
}));
console.log("built");
