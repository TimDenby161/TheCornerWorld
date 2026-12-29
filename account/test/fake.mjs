// The Worker outside Cloudflare: its database in memory, and a pretend Google that signs in whoever the test says.
import { DatabaseSync } from "node:sqlite";
import { readFileSync, readdirSync } from "node:fs";

export function database() {
  const db = new DatabaseSync(":memory:"), dir = new URL("../migrations/", import.meta.url);
  db.exec("PRAGMA foreign_keys = ON");
  for (const f of readdirSync(dir).sort()) db.exec(readFileSync(new URL(f, dir), "utf8"));
  const prepare = (sql, args = []) => {
    const named = Object.fromEntries(args.map((v, i) => [`?${i + 1}`, v]));
    const all = () => db.prepare(sql).all(named).map((r) => ({ ...r }));
    return { bind: (...a) => prepare(sql, a), all: async () => ({ results: all() }), run: async () => { all(); return {}; }, first: async (col) => { const r = all()[0] ?? null; return r && col ? r[col] : r; } };
  };
  return { prepare, batch: async (list) => { db.exec("BEGIN"); try { const out = []; for (const s of list) out.push(await s.all()); db.exec("COMMIT"); return out; } catch (e) { db.exec("ROLLBACK"); throw e; } }, raw: db };
}

const enc = (o) => Buffer.from(JSON.stringify(o)).toString("base64url");
export const google = { sub: "111", change: {}, nonce: "", asked: null };
// A pretend Kit: one form, and whoever has been added to it
export const kit = { calls: [], fail: 0, bad: false };
const realFetch = globalThis.fetch;
globalThis.fetch = async (url, init) => {
  if (String(url).startsWith("https://api.kit.com/v4/")) {
    const path = new URL(url).pathname.slice(3), body = init.body && JSON.parse(init.body);
    kit.calls.push({ path, body, key: init.headers["x-kit-api-key"] });
    if (kit.fail) return new Response("Retry later", { status: kit.fail });
    if (path === "/forms") return Response.json({ forms: [{ id: 7, uid: "other" }, { id: 42, uid: "a7c401f468" }] });
    if (path === "/subscribers") return kit.bad ? Response.json({ errors: ["Email address is invalid"] }, { status: 422 }) : Response.json({ subscriber: {} }, { status: 201 });
    if (path === "/forms/42/subscribers") return Response.json({ subscriber: {} }, { status: 201 });
    return new Response("{}", { status: 404 });
  }
  if (String(url) !== "https://oauth2.googleapis.com/token") return realFetch(url, init);
  google.asked = Object.fromEntries(init.body);
  if (google.asked.code !== "good") return new Response("{}", { status: 400 });
  return Response.json({ id_token: `x.${enc({ iss: "https://accounts.google.com", aud: "client", exp: Date.now() / 1000 + 600, nonce: google.nonce, sub: google.sub, ...google.change })}.x` });
};
export const environment = (more = {}) => ({ DB: database(), ORIGIN: "https://thecornerworld.com", GOOGLE_CLIENT_ID: "client", GOOGLE_CLIENT_SECRET: "secret", ACCOUNTS_LIVE: "yes", KIT_API_KEY: "key", KIT_FORM: "a7c401f468", ...more });
