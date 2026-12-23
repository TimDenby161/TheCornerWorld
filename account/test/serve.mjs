// The whole site on this computer with working accounts: `npm run dev`, then http://localhost:8138. The database is in
// memory and Google is a stand-in that signs you straight in (as ?who=…, or 111), so nothing real is touched.
import { createServer } from "node:http";
import { readFile } from "node:fs/promises";
import { join, extname, normalize } from "node:path";
import { fileURLToPath } from "node:url";
import worker from "../src/index.js";
import { environment, google } from "./fake.mjs";

const PORT = 8138, ORIGIN = `http://localhost:${PORT}`, docs = fileURLToPath(new URL("../../docs/", import.meta.url));
const env = environment({ ORIGIN });
const TYPES = { ".html": "text/html", ".js": "text/javascript", ".css": "text/css", ".json": "application/json", ".svg": "image/svg+xml", ".png": "image/png" };
createServer(async (req, res) => {
  const url = new URL(req.url, ORIGIN);
  if (url.pathname.startsWith("/api/")) {
    const chunks = []; for await (const c of req) chunks.push(c);
    const out = await worker.fetch(new Request(url, { method: req.method, headers: req.headers, body: chunks.length ? Buffer.concat(chunks) : undefined }), env);
    let to = out.headers.get("location");
    if (to?.startsWith("https://accounts.google.com")) { const at = new URL(to).searchParams; google.nonce = at.get("nonce"); google.sub = url.searchParams.get("who") || "111"; to = `${ORIGIN}/api/auth/callback?code=good&state=${at.get("state")}`; }
    const headers = Object.fromEntries(out.headers); delete headers["set-cookie"];
    res.writeHead(out.status, { ...headers, ...(to ? { location: to } : {}), "set-cookie": out.headers.getSetCookie() });
    return res.end(Buffer.from(await out.arrayBuffer()));
  }
  const file = join(docs, normalize(decodeURIComponent(url.pathname)), url.pathname.endsWith("/") ? "index.html" : "");
  try { const body = await readFile(file); res.writeHead(200, { "content-type": TYPES[extname(file)] || "application/octet-stream" }); res.end(body); }
  catch { res.writeHead(404); res.end("Not found"); }
}).listen(PORT, "127.0.0.1", () => console.log(ORIGIN));
