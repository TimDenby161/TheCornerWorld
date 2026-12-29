import test from "node:test";
import assert from "node:assert/strict";
import worker from "../src/index.js";
import { mergePlay, cleanPlay, isPlace, BLANK } from "../src/merge.js";
import { ANSWERS, LIKES, RANGES, cleanAbout } from "../src/about.js";
import { environment, google, kit } from "./fake.mjs";
import { readFileSync } from "node:fs";

const SITE = "https://thecornerworld.com", today = Math.floor(Date.now() / 864e5);
const jar = (res) => res.headers.getSetCookie().map((c) => c.split(";")[0]).filter((c) => !c.endsWith("=")).join("; ");
const get = (env, path, cookie = "") => worker.fetch(new Request(SITE + path, { headers: { cookie } }), env);
const post = (env, path, cookie, body = {}, headers = {}) => worker.fetch(new Request(SITE + path, { method: "POST", body: typeof body === "string" ? body : JSON.stringify(body), headers: { cookie, origin: SITE, "content-type": "application/json", ...headers } }), env);
async function signIn(env, sub = "111", to = "") {
  google.sub = sub; google.change = {};
  const out = await get(env, `/api/auth/google${to}`), at = new URL(out.headers.get("location"));
  google.nonce = at.searchParams.get("nonce");
  const back = await get(env, `/api/auth/callback?code=good&state=${at.searchParams.get("state")}`, jar(out));
  return { cookie: jar(back), back, at, flow: jar(out) };
}

test("signing in, and what the cookies allow", async () => {
  const env = environment(), { cookie, back, at } = await signIn(env, "111", "?to=been");
  assert.equal(at.origin, "https://accounts.google.com");
  assert.equal(at.searchParams.get("redirect_uri"), `${SITE}/api/auth/callback`);
  assert.equal(at.searchParams.get("code_challenge_method"), "S256");
  assert.equal(back.headers.get("location"), `${SITE}/#been`);
  const set = back.headers.getSetCookie().find((c) => c.startsWith("__Host-tcw="));
  for (const need of ["Secure", "HttpOnly", "SameSite=Lax", "Path=/"]) assert.match(set, new RegExp(need));
  const me = await (await get(env, "/api/me", cookie)).json();
  assert.deepEqual([me.signedIn, me.live, me.been], [true, true, []]);
  assert.equal(JSON.stringify(env.DB.raw.prepare("SELECT * FROM sessions").all()).includes(cookie.split("=")[1]), false, "the cookie itself is not stored");
});

test("sign-ins that must fail", async () => {
  const env = environment();
  const bad = async (change, query, keepFlow = true) => {
    const out = await get(env, "/api/auth/google"), at = new URL(out.headers.get("location"));
    google.nonce = at.searchParams.get("nonce"); google.change = change;
    const res = await get(env, `/api/auth/callback?${query ?? `code=good&state=${at.searchParams.get("state")}`}`, keepFlow ? jar(out) : "");
    assert.equal(res.headers.get("location"), `${SITE}/#account=failed`);
    assert.equal(jar(res), "");
  };
  await bad({}, "code=good&state=other");
  await bad({}, undefined, false);
  await bad({}, "error=access_denied");
  await bad({ aud: "someone else" });
  await bad({ iss: "https://evil.example" });
  await bad({ exp: 1 });
  await bad({ nonce: "other" });
  await bad({ sub: "" });
  assert.equal(env.DB.raw.prepare("SELECT COUNT(*) n FROM users").get().n, 0);
  const { back } = await signIn(env, "111", "?to=https://evil.example");
  assert.equal(back.headers.get("location"), `${SITE}/#account`);
});

test("not set up yet: nothing offered, nobody sent to Google", async () => {
  const env = environment({ GOOGLE_CLIENT_SECRET: undefined });
  assert.deepEqual(await (await get(env, "/api/me")).json(), { live: false, ready: false, signedIn: false });
  assert.equal((await get(env, "/api/auth/google")).headers.get("location"), `${SITE}/#account=failed`);
  assert.equal((await (await get(environment({ ACCOUNTS_LIVE: "no" }), "/api/me")).json()).live, false);
});

test("places and the record follow a person between devices, and never reach anyone else", async () => {
  const env = environment(), a = await signIn(env, "111"), b = await signIn(env, "111"), other = await signIn(env, "222");
  await post(env, "/api/sync", a.cookie, { add: ["FRA", "JPN", "US-CA"], play: { ...BLANK, day: today, guesses: ["FRA"], last: today - 1, streak: 2, best: 2, played: 2, won: 2 } });
  await post(env, "/api/sync", b.cookie, { add: ["ISL", "FRA"], remove: ["JPN"] });
  const me = await (await get(env, "/api/me", a.cookie)).json();
  assert.deepEqual(me.been, ["FRA", "ISL", "US-CA"]);
  assert.equal(me.play.streak, 2);
  const theirs = await (await get(env, "/api/me", other.cookie)).json();
  assert.deepEqual([theirs.been, theirs.play.streak], [[], 0]);
});

test("changes need our own page, a sign-in and sense", async () => {
  const env = environment(), { cookie } = await signIn(env);
  assert.equal((await post(env, "/api/sync", cookie, {}, { origin: "https://evil.example" })).status, 403);
  assert.equal((await post(env, "/api/sync", cookie, {}, { "content-type": "text/plain" })).status, 403);
  assert.equal((await post(env, "/api/delete", cookie, {}, { origin: "null" })).status, 403);
  assert.equal((await post(env, "/api/sync", "", {})).status, 401);
  assert.equal((await post(env, "/api/sync", "__Host-tcw=made-up", {})).status, 401);
  for (const body of ["{", { add: ["<b>"] }, { add: "FRA" }, { add: Array(601).fill("FRA") }, { play: null }, { play: { streak: -1 } }, { play: { day: today + 9 } }, { play: { streak: 50 } }, { about: null }, { about: { name: "Ann" } }, { about: { budget: "lots" } }, { about: { heat: [28, 18] } }, { about: { heat: [0, 41] } }, { about: { pace: [1.5, 4] } }, { about: { budget: [3] } }, { about: { places: [0, 1] } }, { about: { home: "<b>" } }, { about: { likes: ["Food", "Food"] } }, { about: { likes: ["Golf"] } }, { about: { on: 1 } }, { about: { toString: "" } }])
    assert.equal((await post(env, "/api/sync", cookie, body)).status, 400, JSON.stringify(body).slice(0, 40));
  assert.equal((await post(env, "/api/sync", cookie, "x".repeat(20001))).status, 413);
  assert.equal((await get(env, "/api/nothing")).status, 404);
});

test("About you follows a person, one answer at a time", async () => {
  const env = environment(), a = await signIn(env, "111"), b = await signIn(env, "111"), other = await signIn(env, "222");
  const about = async (who) => (await (await get(env, "/api/me", who.cookie)).json()).about;
  assert.deepEqual(await about(a), {});
  await post(env, "/api/sync", a.cookie, { about: { home: "GBR", budget: "low", likes: ["Food", "Hiking"], on: true } });
  const sent = await (await post(env, "/api/sync", b.cookie, { about: { heat: "hot", budget: "" } })).json();
  assert.deepEqual(sent.about, { home: "GBR", likes: ["Food", "Hiking"], on: true, heat: "hot" });
  await post(env, "/api/sync", b.cookie, { about: { likes: [], on: false } });
  assert.deepEqual(await about(a), { home: "GBR", on: false, heat: "hot" });
  assert.deepEqual(await about(other), {});
  await post(env, "/api/sync", a.cookie, { about: { heat: [18, 28], budget: [3, 7] } });
  assert.deepEqual(await about(b), { home: "GBR", on: false, heat: [18, 28], budget: [3, 7] });
});

test("the page asks only what the account can keep", () => {
  const app = readFileSync(new URL("../../docs/assets/app.js", import.meta.url), "utf8");
  const quiz = new Function(`return ${app.match(/const QUIZ = (\[[\s\S]*?\n\]);/)[1]}`)();
  assert.deepEqual(quiz.map((q) => q.key).sort(), Object.keys(ANSWERS).sort());
  for (const q of quiz) if (q.range) assert.deepEqual(q.range, RANGES[q.key]); else assert.ok(ANSWERS[q.key].includes(q.yes), q.key);
  // The words kept before the ranges are all still understood, as ranges the account can keep
  const old = new Function(`return ${app.match(/const OLD = (\{[\s\S]*?\n\});/)[1]}`)();
  for (const key of Object.keys(RANGES)) for (const word of ANSWERS[key]) assert.deepEqual(cleanAbout({ [key]: old[key][word] }), { [key]: old[key][word] }, `${key} ${word}`);
  assert.deepEqual(["Food", ...JSON.parse(readFileSync(new URL("../../docs/data/ratings.json", import.meta.url), "utf8")).interests].sort(), [...LIKES].sort());
  assert.deepEqual(cleanAbout({}), {});
});

test("signing out ends that device only; deleting removes everything", async () => {
  const env = environment(), a = await signIn(env), b = await signIn(env);
  await post(env, "/api/sync", a.cookie, { add: ["FRA"] });
  await post(env, "/api/signout", a.cookie);
  assert.equal((await (await get(env, "/api/me", a.cookie)).json()).signedIn, false);
  assert.equal((await (await get(env, "/api/me", b.cookie)).json()).signedIn, true);
  await post(env, "/api/delete", b.cookie);
  for (const t of ["users", "sessions", "been"]) assert.equal(env.DB.raw.prepare(`SELECT COUNT(*) n FROM ${t}`).get().n, 0, t);
});

test("a sign-in is renewed as it is used, and runs out when it isn't", async () => {
  const env = environment(), { cookie } = await signIn(env), old = Math.floor(Date.now() / 1000) - 8 * 86400;
  env.DB.raw.exec(`UPDATE sessions SET renewed = ${old}`);
  assert.match(jar(await get(env, "/api/me", cookie)), /^__Host-tcw=/);
  assert.equal(jar(await get(env, "/api/me", cookie)), "");
  env.DB.raw.exec("UPDATE sessions SET expires = 5");
  assert.equal((await (await get(env, "/api/me", cookie)).json()).signedIn, false);
});

test("merging two records", () => {
  const r = (o) => ({ ...BLANK, ...o });
  const both = (a, b) => { const x = mergePlay(a, b); assert.deepEqual(x, mergePlay(b, a), "either way round"); assert.deepEqual(mergePlay(x, b), x, "again changes nothing"); return x; };
  const five = r({ day: 99, guesses: ["FRA"], last: 99, streak: 5, best: 6, played: 9, won: 8 });
  assert.equal(both(five, r({ day: 100, guesses: ["ITA"], last: 100, streak: 1, best: 1, played: 1, won: 1 })).streak, 6);
  assert.equal(both(five, r({ last: 102, streak: 1, best: 1, played: 1, won: 1 })).streak, 1);
  assert.deepEqual(both(five, r({ day: 99, guesses: ["FRA", "ITA"] })).guesses, ["FRA", "ITA"]);
  assert.deepEqual(both(five, BLANK), five);
  assert.ok(cleanPlay(both(five, r({ last: 100, streak: 1, best: 1, played: 1, won: 1 })), 200), "a merged record passes our own check");
});

test("every place on the map is one the account can keep", () => {
  for (const { id } of JSON.parse(readFileSync(new URL("../../docs/data/countries.json", import.meta.url), "utf8"))) assert.ok(isPlace(id), id);
});

test("the monthly email: an address goes to Kit, unconfirmed, and is kept nowhere here", async () => {
  const env = environment(); kit.calls = [];
  const res = await post(env, "/api/email", "", { email: " someone@example.com ", from: "x" });
  assert.equal(res.status, 200);
  const [, made, added] = kit.calls;
  assert.deepEqual(made, { path: "/subscribers", body: { email_address: "someone@example.com", state: "inactive" }, key: "key" });
  assert.deepEqual(added, { path: "/forms/42/subscribers", body: { email_address: "someone@example.com", referrer: `${SITE}/?utm_source=x` }, key: "key" });
  assert.equal(res.headers.getSetCookie().length, 0);
  await post(env, "/api/email", "", { email: "someone@example.com", from: "https://evil.example" });
  assert.equal(kit.calls.at(-1).body.referrer, `${SITE}/?utm_source=site`);
});

test("the monthly email: what must be refused", async () => {
  const env = environment(); kit.calls = [];
  for (const email of ["", "nobody", "a@b", "a b@example.com", "a@example.com, b@example.com", 7, null, `${"a".repeat(250)}@example.com`]) assert.equal((await post(env, "/api/email", "", { email })).status, 400);
  assert.equal((await post(env, "/api/email", "", "x".repeat(2000))).status, 400);
  assert.equal((await post(env, "/api/email", "", { email: "a@example.com" }, { origin: "https://evil.example" })).status, 403);
  assert.equal((await post(environment({ KIT_API_KEY: undefined }), "/api/email", "", { email: "a@example.com" })).status, 503);
  assert.equal((await post(environment({ EMAIL_LIMIT: { limit: async () => ({ success: false }) } }), "/api/email", "", { email: "a@example.com" })).status, 429);
  assert.equal(kit.calls.length, 0);
  kit.bad = true; assert.equal((await post(env, "/api/email", "", { email: "a@example.com" })).status, 400); kit.bad = false;
  kit.fail = 429; assert.equal((await post(env, "/api/email", "", { email: "a@example.com" })).status, 502); kit.fail = 0;
});
