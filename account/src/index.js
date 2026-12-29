// The Corner World's accounts: a Cloudflare Worker on thecornerworld.com/api/*, in front of the static site.
// Sign in with Google, then the places someone has been and their mystery country record follow them to any
// device. We keep Google's ID number for a person and not their name or email address. See account/README.md.
import { cleanAbout } from "./about.js";
import { join } from "./email.js";
import { BLANK, cleanPlay, isPlace, mergePlay } from "./merge.js";

const GOOGLE_AUTH = "https://accounts.google.com/o/oauth2/v2/auth", GOOGLE_TOKEN = "https://oauth2.googleapis.com/token";
const SESSION = "__Host-tcw", FLOW = "__Host-tcw-flow";
const DAY = 86400, KEEP = 365 * DAY, RENEW = 7 * DAY, IDLE = 2 * 365 * DAY;
const MAX_BODY = 20000, MAX_PLACES = 600;

const b64 = (bytes) => btoa(String.fromCharCode(...new Uint8Array(bytes))).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
const random = () => b64(crypto.getRandomValues(new Uint8Array(32)));
const sha = async (text) => b64(await crypto.subtle.digest("SHA-256", new TextEncoder().encode(text)));
const seconds = () => Math.floor(Date.now() / 1000);

function cookie(request, name) {
  for (const part of (request.headers.get("cookie") || "").split(/;\s*/)) if (part.startsWith(`${name}=`)) return part.slice(name.length + 1);
  return "";
}
const setCookie = (name, value, age) => `${name}=${value}; Path=/; Secure; HttpOnly; SameSite=Lax; Max-Age=${age}`;

const BASE = { "cache-control": "no-store", "x-content-type-options": "nosniff", "x-robots-tag": "noindex", "referrer-policy": "no-referrer" };
function reply(status, body, cookies = []) {
  const headers = new Headers({ ...BASE, "content-type": "application/json; charset=utf-8" });
  for (const c of cookies) headers.append("set-cookie", c);
  return new Response(JSON.stringify(body), { status, headers });
}
function go(location, cookies = []) {
  const headers = new Headers({ ...BASE, location });
  for (const c of cookies) headers.append("set-cookie", c);
  return new Response(null, { status: 302, headers });
}

const ready = (env) => Boolean(env.GOOGLE_CLIENT_ID && env.GOOGLE_CLIENT_SECRET);

// ---------- signing in ----------

async function toGoogle(url, env) {
  if (!ready(env)) return go(`${env.ORIGIN}/#account=failed`);
  const state = random(), nonce = random(), verifier = random();
  const back = ["been", "play"].includes(url.searchParams.get("to")) ? url.searchParams.get("to") : "account";
  const to = new URL(GOOGLE_AUTH);
  to.search = new URLSearchParams({
    client_id: env.GOOGLE_CLIENT_ID, redirect_uri: `${env.ORIGIN}/api/auth/callback`, response_type: "code", scope: "openid email",
    state, nonce, code_challenge: await sha(verifier), code_challenge_method: "S256", prompt: "select_account",
  });
  return go(to.href, [setCookie(FLOW, [state, nonce, verifier, back].join("."), 600)]);
}

// What Google says about who signed in. It comes straight from Google over HTTPS in answer to our own request, so
// its signature needn't be checked (OpenID Connect Core 3.1.3.7); who it is for, and when, still is
function claims(token) {
  const part = token.split(".")[1].replace(/-/g, "+").replace(/_/g, "/");
  return JSON.parse(new TextDecoder().decode(Uint8Array.from(atob(part), (c) => c.charCodeAt(0))));
}

async function fromGoogle(request, url, env) {
  const failed = () => go(`${env.ORIGIN}/#account=failed`, [setCookie(FLOW, "", 0)]);
  const [state, nonce, verifier, back] = cookie(request, FLOW).split(".");
  const code = url.searchParams.get("code");
  if (!ready(env) || !state || !code || url.searchParams.get("state") !== state) return failed();
  let who;
  try {
    const res = await fetch(GOOGLE_TOKEN, { method: "POST", body: new URLSearchParams({
      code, client_id: env.GOOGLE_CLIENT_ID, client_secret: env.GOOGLE_CLIENT_SECRET, redirect_uri: `${env.ORIGIN}/api/auth/callback`,
      grant_type: "authorization_code", code_verifier: verifier }) });
    if (!res.ok) { console.error("Google refused the code:", res.status); return failed(); }
    who = claims((await res.json()).id_token);
  } catch (err) { console.error("Sign-in failed:", err.message); return failed(); }
  const now = seconds();
  if (!["https://accounts.google.com", "accounts.google.com"].includes(who.iss) || who.aud !== env.GOOGLE_CLIENT_ID || !(who.exp > now) || who.nonce !== nonce
    || typeof who.sub !== "string" || !who.sub || who.sub.length > 255) return failed();

  const user = await env.DB.prepare("INSERT INTO users (google, made, seen) VALUES (?1, ?2, ?2) ON CONFLICT (google) DO UPDATE SET seen = ?2 RETURNING id").bind(who.sub, now).first("id");
  const token = random();
  await env.DB.batch([
    env.DB.prepare("INSERT INTO sessions (hash, user, renewed, expires) VALUES (?1, ?2, ?3, ?4)").bind(await sha(token), user, now, now + KEEP),
    // Tidying up: sign-ins that have run out, and accounts nobody has used for two years
    env.DB.prepare("DELETE FROM sessions WHERE expires < ?1").bind(now),
    env.DB.prepare("DELETE FROM users WHERE seen < ?1").bind(now - IDLE),
  ]);
  return go(`${env.ORIGIN}/#${["been", "play"].includes(back) ? back : "account"}`, [setCookie(FLOW, "", 0), setCookie(SESSION, token, KEEP)]);
}

// ---------- who is signed in, and what is kept for them ----------

async function session(request, env) {
  const token = cookie(request, SESSION);
  if (!token) return null;
  const hash = await sha(token), now = seconds();
  const row = await env.DB.prepare("SELECT s.user, s.renewed, u.play, u.about FROM sessions s JOIN users u ON u.id = s.user WHERE s.hash = ?1 AND s.expires > ?2").bind(hash, now).first();
  if (!row) return null;
  const cookies = [];
  // Each week it is used, a sign-in is good for another year
  if (row.renewed < now - RENEW) {
    await env.DB.batch([
      env.DB.prepare("UPDATE sessions SET renewed = ?1, expires = ?2 WHERE hash = ?3").bind(now, now + KEEP, hash),
      env.DB.prepare("UPDATE users SET seen = ?1 WHERE id = ?2").bind(now, row.user),
    ]);
    cookies.push(setCookie(SESSION, token, KEEP));
  }
  return { user: row.user, hash, play: { ...BLANK, ...JSON.parse(row.play) }, about: JSON.parse(row.about), cookies };
}
const places = async (env, user) => (await env.DB.prepare("SELECT place FROM been WHERE user = ?1 ORDER BY place").bind(user).all()).results.map((r) => r.place);

async function sync(request, env, me) {
  const text = await request.text();
  if (text.length > MAX_BODY) return reply(413, { error: "too much" });
  let body;
  try { body = JSON.parse(text); } catch { return reply(400, { error: "not JSON" }); }
  const add = body?.add ?? [], remove = body?.remove ?? [];
  for (const list of [add, remove]) if (!Array.isArray(list) || list.length > MAX_PLACES || !list.every(isPlace)) return reply(400, { error: "not places" });
  let play = me.play;
  if (body.play !== undefined) {
    const sent = cleanPlay(body.play, Math.floor(Date.now() / 864e5));
    if (!sent) return reply(400, { error: "not a record" });
    play = mergePlay(me.play, sent);
  }
  const answers = body.about === undefined ? {} : cleanAbout(body.about);
  if (!answers) return reply(400, { error: "not answers" });
  const work = [];
  if (remove.length) work.push(env.DB.prepare("DELETE FROM been WHERE user = ?1 AND place IN (SELECT value FROM json_each(?2))").bind(me.user, JSON.stringify(remove)));
  if (add.length) work.push(env.DB.prepare("INSERT OR IGNORE INTO been (user, place) SELECT ?1, value FROM json_each(?2) WHERE (SELECT COUNT(*) FROM been WHERE user = ?1) < ?3").bind(me.user, JSON.stringify(add), MAX_PLACES));
  if (JSON.stringify(play) !== JSON.stringify(me.play)) work.push(env.DB.prepare("UPDATE users SET play = ?1 WHERE id = ?2").bind(JSON.stringify(play), me.user));
  // Only the answers that changed are sent, so one device never undoes another's (json_patch: null takes one away)
  if (Object.keys(answers).length) work.push(env.DB.prepare("UPDATE users SET about = json_patch(about, ?1) WHERE id = ?2").bind(JSON.stringify(answers), me.user));
  if (work.length) await env.DB.batch(work);
  const about = Object.keys(answers).length ? JSON.parse(await env.DB.prepare("SELECT about FROM users WHERE id = ?1").bind(me.user).first("about")) : me.about;
  return reply(200, { been: await places(env, me.user), play, about }, me.cookies);
}

async function route(request, env) {
  const url = new URL(request.url), what = `${request.method} ${url.pathname}`;
  if (what === "GET /api/auth/google") return toGoogle(url, env);
  if (what === "GET /api/auth/callback") return fromGoogle(request, url, env);
  if (what === "GET /api/me") {
    const about = { live: env.ACCOUNTS_LIVE === "yes" && ready(env), ready: ready(env) };
    const me = await session(request, env);
    return me ? reply(200, { ...about, signedIn: true, been: await places(env, me.user), play: me.play, about: me.about }, me.cookies) : reply(200, { ...about, signedIn: false });
  }
  if (request.method === "POST") {
    // Changes come only from our own pages: another site's page can't send this Origin
    if (request.headers.get("origin") !== env.ORIGIN || !(request.headers.get("content-type") || "").startsWith("application/json")) return reply(403, { error: "not from here" });
    if (url.pathname === "/api/email") return reply(...await join(request, env));
    const me = await session(request, env);
    if (url.pathname === "/api/signout") {
      if (me) await env.DB.prepare("DELETE FROM sessions WHERE hash = ?1").bind(me.hash).run();
      return reply(200, { signedIn: false }, [setCookie(SESSION, "", 0)]);
    }
    if (!me) return reply(401, { error: "signed out" });
    if (url.pathname === "/api/sync") return sync(request, env, me);
    if (url.pathname === "/api/delete") {
      await env.DB.batch(["DELETE FROM been WHERE user = ?1", "DELETE FROM sessions WHERE user = ?1", "DELETE FROM users WHERE id = ?1"].map((q) => env.DB.prepare(q).bind(me.user)));
      return reply(200, { signedIn: false }, [setCookie(SESSION, "", 0)]);
    }
  }
  return reply(404, { error: "nothing here" });
}

export default {
  async fetch(request, env) {
    try { return await route(request, env); }
    catch (err) { console.error(err.stack || String(err)); return reply(500, { error: "something went wrong" }); }
  },
};
