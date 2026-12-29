// The Corner World: every country on the map, scored out of 10, with filters and a panel for each.
// The globe itself (drawing, dragging, zooming) is assets/globe.js.
// Data: data/world.json (map shapes), data/countries.json (basic facts, both built by
// scripts/build-data.mjs) and data/site.json (settings).
// The bucket list for each country: three things to do: data/activities.json (hand-written).
// The main cities for visitors in each country, each with its top 3: data/cities.json (hand-written).
// The weather month by month: data/weather.json (built by scripts/build-weather.mjs).
// Scores out of 10 for each country: data/ratings.json (hand-written, or with npm run rate).
(function () {
"use strict";

const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
const MONTHS_LONG = ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"];
// Where the globe turns to when a part of the world is chosen: the middle, and the angle across it (radians)
const REGIONS = {
  Africa: { lng: 18, lat: 3, r: 0.78 }, Americas: { lng: -82, lat: 8, r: 1.25 }, Asia: { lng: 95, lat: 30, r: 0.85 },
  Europe: { lng: 14, lat: 51, r: 0.42 }, Oceania: { lng: 150, lat: -24, r: 0.62 },
};
// Line icons, drawn on a 24 by 24 grid
const ICONS = {
  search: "M11 4a7 7 0 1 0 0 14a7 7 0 0 0 0-14zM21 21l-4.3-4.3",
  back: "M19 12H5M11 18l-6-6 6-6",
  up: "M12 20V4M5 11l7-7 7 7",
  close: "M6 6l12 12M18 6L6 18",
  share: "M12 15V3M7 8l5-5 5 5M5 12v7a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2v-7",
};

const $ = (sel) => document.querySelector(sel);
const panel = $("#panel"), stage = $("#globe"), sheet = $("#sheet"), tip = $("#tip");
const reducedMotion = matchMedia("(prefers-reduced-motion: reduce)").matches;
const phone = matchMedia("(max-width: 820px)");

let countries = [], byId = new Map(), ratings = { categories: [], interests: [], scores: {} }, activities = {}, weather = {}, site = { partners: [] }, warnings = {}, lgbt = { laws: {} }, entry = { rules: {}, only: {}, against: {} };
// Cities by country id: [{ id, name, lat, lng, todo, country }], in order of importance, and every city by id
let cities = {};
const cityById = new Map();

// ---------- getting there ----------

// The Budget score in ratings.json is what a country costs once you're there. What it costs a visitor also
// depends on the flights from home, so the Budget score shown is the average of the two: the cost there and
// a score for the flights, worked out from how far the place is from the visitor's home. Home is guessed
// from the browser's time zone (nothing is sent anywhere: the site makes no outside requests, so it can't
// look up an IP address) and the visitor can change it under "Flying from" in Your account; their choice is kept in the browser.
const BUDGET = 2; // where Budget friendly is among the categories
const HOME_KEY = "tcw.home";
// Flight score by distance (km): short hops score 10, the other side of the world 2
const FLIGHT_STEPS = [[0, 10], [1000, 9.5], [2500, 8], [5000, 6.5], [8000, 5], [11000, 3.5], [14000, 2.5], [17000, 2]];

const { ZONES, where, homeName } = visitor; // assets/visitor.js

function guessHome() {
  try { const kept = localStorage.getItem(HOME_KEY); if (byId.has(kept)) return kept; } catch { /* storage blocked */ }
  let zone = "";
  try { zone = Intl.DateTimeFormat().resolvedOptions().timeZone || ""; } catch { /* no time zone */ }
  return byId.has(ZONES[zone]) ? ZONES[zone] : "GBR";
}
function setHome(id) {
  state.home = id;
  loadPassport();
  scoreCache.clear();
  try { localStorage.setItem(HOME_KEY, id); } catch { /* storage blocked: lasts for this visit */ }
}
function forgetHome() {
  try { localStorage.removeItem(HOME_KEY); } catch { /* storage blocked */ }
  state.home = guessHome();
  loadPassport();
  scoreCache.clear();
}

// How far a place is from home, in km, and the flight score for that
function getThere(c) {
  const home = byId.get(state.home);
  if (!home || !c) return null;
  const a = where(home), b = c.within ? { lat: c.lat, lng: c.lng } : where(c);
  const km = Math.round(d3.geoDistance([a.lng, a.lat], [b.lng, b.lat]) * 6371);
  let i = 1;
  while (i < FLIGHT_STEPS.length - 1 && km > FLIGHT_STEPS[i][0]) i++;
  const [[k0, s0], [k1, s1]] = [FLIGHT_STEPS[i - 1], FLIGHT_STEPS[i]];
  return { km, score: clamp(s0 + (s1 - s0) * (km - k0) / (k1 - k0), s1, s0), from: homeName(home) };
}

// A country's scores: { parts: [food, activities, budget, family, safety], likes: [beaches, history, wildlife,
// hiking, relax], overall, there, flight } with overall the average of six numbers, to one decimal place: the
// five parts and the best of the likes (a country is judged by what it does best, not by what it lacks). The
// budget part includes the flights from home (see "getting there"); `there` is the cost there alone and
// `flight` the distance and its score. A state or island without its own scores takes its country's. Null if unscored.
const scoreCache = new Map();
function scoreOf(c) {
  if (!c) return null;
  if (scoreCache.has(c.id)) return scoreCache.get(c.id);
  const all = ratings.scores[c.id] || ratings.scores[c.within];
  let score = null;
  if (all?.length) {
    const n = ratings.categories.length, parts = all.slice(0, n);
    const there = parts[BUDGET], flight = getThere(c);
    if (flight && there != null) parts[BUDGET] = clamp(Math.round((there + flight.score) / 2), 1, 10);
    // A warning (data/warnings.json, e.g. a war) holds Safety down while it lasts; ratings.json keeps the
    // normal-times score, which comes back when the warning is removed
    const warning = warningOf(c), safety = ratings.categories.indexOf("Safety");
    let normalSafety = null;
    if (warning?.safety != null && safety >= 0 && parts[safety] > warning.safety) { normalSafety = parts[safety]; parts[safety] = warning.safety; }
    const likes = all.slice(n), six = [...parts, ...(likes.length ? [Math.max(...likes)] : [])];
    score = { parts, likes, there, flight, warning, normalSafety, overall: Math.round(six.reduce((a, b) => a + b, 0) / six.length * 10) / 10 };
  }
  scoreCache.set(c.id, score);
  return score;
}
// A place's warning, if any: its own, or its country's when it has no scores of its own. As in build-pages.mjs.
const warningOf = (c) => (c && (warnings[c.id] || (c.within && !ratings.scores[c.id] && warnings[c.within]))) || null;
// The warning at the top of a place's panel: what it is, what it does to Safety, and the UK's advice
function warningBox(c) {
  const w = warningOf(c), score = scoreOf(c);
  if (!w) return null;
  const advice = c.advice ?? byId.get(c.within)?.advice;
  return h("div", { class: "warning", role: "note" },
    h("p", { class: "warning-title", text: `⚠ ${w.title}` }),
    h("p", null, w.text, score?.normalSafety != null ? ` Safety is scored ${score.parts[ratings.categories.indexOf("Safety")]} while it lasts (${score.normalSafety} normally).` : ""),
    advice != null && h("p", null, h("a", { href: `https://www.gov.uk/foreign-travel-advice/${advice}`, target: "_blank", rel: "noopener", text: "Read the UK government's travel advice" }), " before you book."));
}

// A score out of 10 for each name, as bars in the colour of the score
function bars(names, scores, colour) {
  return h("ul", { class: "rating-bars" }, names.map((name, i) => h("li", null,
    h("span", { text: name }),
    h("span", { class: "bar", "aria-hidden": "true" }, Object.assign(h("i"), { style: `width: ${scores[i] * 10}%; background: ${colour(scores[i])}` })),
    h("b", { text: String(scores[i]) }))));
}
// Score to colour, as on the map (SCORE_STOPS in assets/globe.js): red for the lowest to green for the highest.
// Read from the theme each time, so it follows light and dark.
function scoreScale() {
  const css = getComputedStyle($("#globe") || document.body);
  return d3.scaleLinear().domain([2.5, 5, 6.5, 8.5]).range(["--g-s1", "--g-s2", "--g-s3", "--g-s4"].map((v) => css.getPropertyValue(v).trim())).interpolate(d3.interpolateRgb).clamp(true);
}
const scoreText = (n) => n.toFixed(1);
// Whether the owner has checked a place's scores (`checked` in ratings.json, through npm run rate). A state or
// region with no scores of its own is checked when its country is. As isChecked in scripts/build-pages.mjs.
function isChecked(id) {
  const c = byId.get(id), list = ratings.checked || [];
  return list.includes(id) || Boolean(c?.within && !ratings.scores[id] && list.includes(c.within));
}
// A place's months with great weather (data/weather.json), 1 to 12. Every state, island and region has its own
// (Lofoten and Oslo are good at different times); only one without falls back on its country's.
const weatherOf = (id) => weather[id] || weather[byId.get(id)?.within];
const greatMonths = (id) => weatherOf(id)?.m?.flatMap((m, i) => (m[3] === "G" ? [i + 1] : [])) || [];
// What a score of 8 or more in a category earns a country, as "Great for" filters and on its card
const GREAT = 8;
// A place is worth going at a time its weather isn't Great when that time has something only it has: the northern
// lights, the midnight sun (`s` in weather.json, from scripts/weather-points.json), or snow for one with a Skiing score
// of 8 or more: December to March north of the equator, June to September south of it.
const SKI_NORTH = [12, 1, 2, 3], SKI_SOUTH = [6, 7, 8, 9];
function seasons(id) {
  const c = byId.get(id), all = { ...(weatherOf(id)?.s || {}) };
  const ski = ratings.interests.indexOf("Skiing"), score = scoreOf(c);
  if (ski >= 0 && score?.likes[ski] >= GREAT) all.Skiing = c.lat < 0 ? SKI_SOUTH : SKI_NORTH;
  return all;
}
// The months a place is good to go: great weather, or one of its seasons
const goodMonths = (id) => [...new Set([...greatMonths(id), ...Object.values(seasons(id)).flat()])];
// Why: "Great weather Jun–Aug · Northern lights Sep–Mar · Midnight sun May–Jul"
function whenText(id) {
  const best = greatMonths(id);
  return [best.length && `Great weather ${monthRanges(best)}`, ...Object.entries(seasons(id)).map(([what, months]) => `${what} ${monthRanges(months)}`)].filter(Boolean).join(" · ");
}
// Temperature: the visitor's own range of average daily highs (state.temp, [from, to] in °C, or null for any). The
// slider's two ends are open: 0 takes everywhere colder too, and 40 everywhere hotter.
const TEMP = [0, 40], HOT = 27, HOT_MONTHS = 4;
const inTemp = (high, [from, to]) => (from <= TEMP[0] || high >= from) && (to >= TEMP[1] || high <= to);
const tempRange = (from, to) => (from <= TEMP[0] && to >= TEMP[1] ? null : [from, to]);
const tempSays = (v, end) => ((end ? v >= TEMP[1] : v <= TEMP[0]) ? "No limit" : `${v}°C`);
const tempText = ([from, to]) => (to >= TEMP[1] ? `${from}°C or more` : from <= TEMP[0] ? `${to}°C or less` : `${from}–${to}°C`);
// Whoever asks for a temperature has said what is too hot or too cold for them, so a month needn't be rated Great
// (which stops at 34 °C, and so hid Cambodia in April from anyone looking for heat): it only has to be dry enough.
const DRY = 160; // mm of rain in the month, the same limit as Great's (scripts/build-weather.mjs)
const monthSuits = (id, month, anyTemp) => goodMonths(id).includes(month) || Boolean(anyTemp && weatherOf(id)?.m?.[month - 1][2] <= DRY);
// The months a place is in the range picked and good to go
const tempMonths = (id) => (weatherOf(id)?.m || []).flatMap((m, i) => (inTemp(m[0], state.temp) && monthSuits(id, i + 1, true) ? [i + 1] : []));
const GREAT_LABELS = ["Food", "Activities", "Budget", "Families", "Safety"];
// The destinations the list and "Surprise me" choose from: every country, state, island and region with scores of
// its own. Each is judged on its own scores and weather, not its country's.
const listed = () => countries.filter((c) => ratings.scores[c.id]).map((c) => c.id);

function scoreBadge(score, colour, value = score.overall, title = `Scores ${scoreText(value)} out of 10`) {
  // Styles go on through the DOM: the security policy blocks style="" attributes
  const badge = h("span", { class: "score", title, text: scoreText(value) });
  badge.style.setProperty("--score", colour);
  return badge;
}
let globe = null, play = null, account = null; // the mystery country and Where I've been (assets/play.js); signing in (assets/account.js)
const state = { home: "GBR", info: "overview", more: false, view: null, cameFrom: null, selected: null, city: null, query: "", sort: "score", month: 0, temp: null, tempOpen: false, lgbt: false, region: "", great: new Set(), likes: new Set(), scroll: 0 };

// ---------- just for you, kept in this browser ----------

// Nothing here is sent anywhere: the places a visitor has been and their quiz answers stay in localStorage,
// like the light/dark choice and "Flying from", unless they sign in (assets/account.js).
const BEEN_KEY = "tcw.been", QUIZ_KEY = "tcw.quiz";
const keep = (key, value) => { try { localStorage.setItem(key, JSON.stringify(value)); } catch { /* storage blocked: lasts for this visit */ } };
const kept = (key) => { try { return JSON.parse(localStorage.getItem(key)); } catch { return null; } };

// "Where I've been": ticks on the map and the cards. A state counts as been when its country is ticked.
let been = new Set();
const hasBeen = (id) => been.has(id) || Boolean(byId.get(id)?.within && been.has(byId.get(id).within));
function setBeen(id, yes) {
  if (yes) been.add(id); else been.delete(id);
  keep(BEEN_KEY, [...been]);
  account.noteBeen(id, yes);
}

// About you: the answers given in Your account (assets/account.js draws the page), which filter and re-rank the list
// and the map. Each question's first choice is "no preference". A place must also
// suit the answers as a whole (SUITS).
// `on` turns it all off without losing the answers. account/src/about.js keeps the same lists.
// A range is [from, to], and "" is any; `words` name its fifths. The rest are switches, on when `yes`.
const QUIZ = [
  { key: "heat", label: "Temperature", range: [0, 40] },
  { key: "budget", label: "Budget", range: [0, 10], words: ["Tight", "Low", "Middle", "High", "Splash out"] },
  { key: "pace", label: "Pace", range: [0, 10], words: ["Slow", "Easy", "Balanced", "Busy", "Packed"] },
  { key: "places", label: "Somewhere new", yes: "new" },
  { key: "kids", label: "Taking kids", yes: "yes" },
];
// What the answers were before the ranges (29 December 2026), in browsers and accounts since then
const OLD = {
  heat: { hot: [27, 40], warm: [18, 28], cool: [0, 18] },
  budget: { low: [0, 4], mid: [0, 6], high: [5, 10] },
  pace: { slow: [0, 4], packed: [6, 10] },
};
const rangeWord = (q, v) => q.words[Math.min(4, Math.floor(v / 2.01))];
function rangeText(q, value) {
  if (!value) return "Any";
  if (!q.words) return tempText(value);
  const [from, to] = value.map((v) => rangeWord(q, v));
  return from === to ? from : `${from} to ${to.toLowerCase()}`;
}
// A range as it can be kept: whole numbers inside its limits, and "" for the whole width
function cleanRange(q, value) {
  const range = Array.isArray(value) ? value : OLD[q.key][value], [lo, hi] = q.range;
  if (!range || range.length !== 2 || !range.every(Number.isInteger) || range[0] < lo || range[1] > hi || range[0] >= range[1]) return "";
  return range[0] === lo && range[1] === hi ? "" : [...range];
}
let quiz = { on: false, likes: [] };
const likesToAsk = () => ["Food", ...ratings.interests];
const answered = () => QUIZ.some((q) => quiz[q.key]) || quiz.likes.length > 0;
const quizOn = () => quiz.on && answered();
const quizWords = () => [...quiz.likes.map((l) => l.toLowerCase()), ...QUIZ.flatMap((q) => (!quiz[q.key] ? [] : q.key === "kids" ? ["with kids"] : q.key === "places" ? ["somewhere new"] : q.words ? [`${rangeText(q, quiz[q.key]).toLowerCase()} ${q.key}`] : [tempText(quiz[q.key])]))];
// Answers from storage or the account: only ones this page asks are taken
function takeQuiz(from) {
  quiz = { on: Boolean(from?.on), likes: Array.isArray(from?.likes) ? likesToAsk().filter((l) => from.likes.includes(l)) : [] };
  for (const q of QUIZ) {
    if (q.range) { const range = cleanRange(q, from?.[q.key]); if (range) quiz[q.key] = range; }
    else if (from?.[q.key] === q.yes) quiz[q.key] = q.yes;
  }
}
// What Your account and assets/account.js work with: the answers, and the country flown from once someone has picked it
const about = {
  QUIZ, rangeText, cleanRange, get likes() { return likesToAsk(); },
  get: (key) => (key === "home" ? state.home : key === "likes" ? quiz.likes : quiz[key] || ""),
  get answered() { return answered(); },
  set(key, value) {
    if (key === "home") setHome(value);
    else { quiz[key] = value; quiz.on = key === "on" ? value : true; keep(QUIZ_KEY, quiz); }
    account.noteAbout(key, value);
    if (key !== "home" && key !== "on") account.noteAbout("on", true);
    paint();
  },
  record() {
    const out = {}, home = (() => { try { return localStorage.getItem(HOME_KEY); } catch { return null; } })();
    if (byId.has(home)) out.home = home;
    for (const q of QUIZ) if (quiz[q.key]) out[q.key] = quiz[q.key];
    if (quiz.likes.length) out.likes = [...quiz.likes];
    if (answered()) out.on = quiz.on;
    return out;
  },
  replace(from) {
    takeQuiz(from);
    keep(QUIZ_KEY, quiz);
    if (byId.has(from.home)) { if (from.home !== about.record().home) setHome(from.home); } else forgetHome();
  },
  clear() {
    for (const key of [...QUIZ.map((q) => q.key), "likes"]) if (quiz[key]?.length) account.noteAbout(key, "");
    takeQuiz(null); keep(QUIZ_KEY, quiz); account.noteAbout("on", null); paint();
  },
  count: () => listed().filter(matches).length,
  homes: () => countries.filter((c) => !c.within || byId.has(c.within)).map((c) => [c.id, c.within ? `${c.name} (${byId.get(c.within).name})` : c.name]).sort((a, b) => a[1].localeCompare(b[1])),
};
// Temperature is judged in the month picked under When, or, with none, in at least HOT_MONTHS months of the year
// What a place costs on the Budget slider's scale: 0 the cheapest, 10 the dearest
const spend = (score) => 10 - score.parts[BUDGET];
const middle = ([from, to]) => (from + to) / 2;
const SUITS = 6.5; // how well a place must suit the answers, out of 10 (quizScore), to be shown
function quizFits(id, score) {
  if (!quizOn()) return true;
  // Never somewhere under a travel warning, and only places that score well on the answers themselves
  if (warningOf(byId.get(id)) || quizScore(score) < SUITS) return false;
  if (quiz.places === "new" && hasBeen(id)) return false;
  if (quiz.budget && (spend(score) < quiz.budget[0] || spend(score) > quiz.budget[1])) return false;
  if (quiz.kids && score.parts[ratings.categories.indexOf("Family friendly")] < 6) return false;
  if (quiz.heat) {
    const m = weatherOf(id)?.m;
    if (!m) return false;
    const fit = (high) => inTemp(high, quiz.heat);
    if (state.month ? !fit(m[state.month - 1][0]) : m.filter((x) => fit(x[0])).length < HOT_MONTHS) return false;
  }
  return true;
}
// How well a place suits the answers, out of 10: its overall score counted twice, with what the answers care
// about: the things picked under What you like (counted twice), Family friendly with kids, Budget for a tight one, Food for splashing out, Relax or Beaches for slow, Activities and Culture or
// History for packed
function quizScore(score) {
  const like = (name) => score.likes[ratings.interests.indexOf(name)];
  const liked = quiz.likes.map((name) => (name === "Food" ? score.parts[0] : like(name))).filter((n) => typeof n === "number");
  const suits = liked.length > 0 && liked.reduce((a, b) => a + b, 0) / liked.length;
  const slow = quiz.pace && middle(quiz.pace) < 4.5, packed = quiz.pace && middle(quiz.pace) > 5.5; // a range round the middle asks for neither
  const more = [
    suits, suits,
    quiz.kids && score.parts[ratings.categories.indexOf("Family friendly")],
    quiz.budget && quiz.budget[1] <= 4 && score.parts[BUDGET],
    quiz.budget && quiz.budget[0] >= 5 && score.parts[0],
    slow && Math.max(like("Relax") ?? 0, like("Beaches") ?? 0),
    packed && score.parts[1],
    packed && Math.max(like("Culture") ?? 0, like("History") ?? 0),
  ].filter((n) => typeof n === "number");
  return Math.round((score.overall * 2 + more.reduce((a, b) => a + b, 0)) / (2 + more.length) * 10) / 10;
}

// LGBT+ laws (data/lgbt.json, from Velasco's LGBTI National Policy Dataset, CC BY 4.0; scripts/build-lgbt.mjs).
// "LGBT+ friendly": same-sex couples can marry or register a partnership, and no law punishes LGBT+ people.
// A state or region takes its country's laws. Places the dataset doesn't cover are never called friendly.
const lawsOf = (c) => (c ? lgbt.laws[c.id] ?? lgbt.laws[c.within] : undefined);
const lgbtFriendly = (c) => { const l = lawsOf(c); return l != null && /[mc]/.test(l) && !/[xdps]/.test(l); };
function lgbtLines(c) {
  const l = lawsOf(c);
  if (l == null) return null;
  const said = [
    l.includes("m") ? "Same-sex couples can marry." : l.includes("c") ? "Same-sex couples can register a civil union or partnership, but not marry." : !l.includes("x") && "Same-sex relationships are legal but not recognised.",
    l.includes("x") && (l.includes("d") ? "Same-sex sexual acts are a crime, and can carry the death penalty." : "Same-sex sexual acts are a crime."),
    l.includes("p") && "A \"propaganda\" or public-morality law restricts speaking about LGBT+ lives.",
    l.includes("s") && "The law restricts LGBT+ groups.",
  ].filter(Boolean);
  return [
    h("p", { class: `note lgbt-line${lgbtFriendly(c) ? " good" : ""}`, text: `${lgbtFriendly(c) ? "LGBT+ friendly by law. " : ""}${said.join(" ")}` }),
    h("p", { class: "note" }, `Laws in force in ${lgbt.year}, from `, h("a", { href: lgbt.url, target: "_blank", rel: "noopener", text: "Velasco's LGBTI National Policy Dataset" }), " (",
      h("a", { href: lgbt.licenceUrl, target: "_blank", rel: "noopener", text: lgbt.licence }), "), simplified by us. Laws aren't attitudes: the UK's travel advice has a section for LGBT+ travellers."),
  ];
}

// ---------- small helpers ----------

// Builds an element. Text always goes in as text, never as HTML.
function h(tag, attrs, ...kids) {
  const el = document.createElement(tag);
  for (const [k, v] of Object.entries(attrs || {})) {
    if (v == null || v === false) continue;
    if (k === "class") el.className = v;
    else if (k === "text") el.textContent = v;
    else if (k.startsWith("on")) el.addEventListener(k.slice(2), v);
    else el.setAttribute(k, v === true ? "" : v);
  }
  for (const kid of kids.flat()) if (kid != null && kid !== false) el.append(kid);
  return el;
}

function icon(name) {
  const NS = "http://www.w3.org/2000/svg";
  const svg = document.createElementNS(NS, "svg"), path = document.createElementNS(NS, "path");
  svg.setAttribute("class", `ic ic-${name}`); svg.setAttribute("viewBox", "0 0 24 24"); svg.setAttribute("aria-hidden", "true");
  path.setAttribute("d", ICONS[name]);
  svg.append(path);
  return svg;
}

const clamp = (n, lo, hi) => Math.min(hi, Math.max(lo, n));
const wait = (ms) => new Promise((done) => setTimeout(done, ms));

// [3,4,5,9,10,11] -> "Mar–May, Sep–Nov"; runs that cross the new year stay joined ("Oct–Mar")
function monthRanges(months) {
  const on = MONTHS.map((_, i) => months.includes(i + 1));
  if (on.every(Boolean)) return "All year";
  const runs = [];
  for (let i = 0; i < 12; i++) {
    if (!on[i] || on[(i + 11) % 12]) continue;
    let j = i;
    while (on[(j + 1) % 12]) j = (j + 1) % 12;
    runs.push(i === j ? MONTHS[i] : `${MONTHS[i]}–${MONTHS[j]}`);
  }
  return runs.join(", ");
}

// A slider with two ends, [from, to] between lo and hi: `change` is told each move, `done` when a drag ends, and
// `says(value, end)` is what a screen reader hears. set() shows a range. Used by Temperature and by Your account.
function twoEnds({ lo, hi, names, says, change, done }) {
  let range = [lo, hi];
  const show = () => {
    range.forEach((v, end) => { ends[end].value = v; ends[end].setAttribute("aria-valuetext", says(v, end)); });
    track.style.setProperty("--from", (range[0] - lo) / (hi - lo));
    track.style.setProperty("--to", (range[1] - lo) / (hi - lo));
  };
  const move = (end, v) => {
    range[end] = end ? clamp(v, range[0] + 1, hi) : clamp(v, lo, range[1] - 1); // the ends can't cross
    show();
    change([...range]);
  };
  const ends = names.map((name, end) => h("input", { type: "range", min: lo, max: hi, step: 1, "aria-label": name, oninput: () => move(end, Number(ends[end].value)), onchange: () => done?.() }));
  // A finger or mouse anywhere on the track takes the nearer end, so two ends side by side never hide each other; at
  // the same distance, the way it moves decides. The inputs themselves are for the keyboard and screen readers.
  const track = h("div", { class: "temp-track" }, ends);
  const THUMB = 26; // as --thumb-w in home.css
  let held = null;
  const slideTo = (e) => {
    const box = track.getBoundingClientRect(), [from, to] = range;
    const at = lo + clamp((e.clientX - box.left - THUMB / 2) / (box.width - THUMB), 0, 1) * (hi - lo);
    held.end ??= Math.abs(at - from) === Math.abs(at - to) ? null : Math.abs(at - from) < Math.abs(at - to) ? 0 : 1;
    if (held.end === null) return;
    if (!held.focused) { held.focused = true; ends[held.end].focus({ preventScroll: true, focusVisible: false }); }
    move(held.end, Math.round(at));
  };
  track.addEventListener("pointerdown", (e) => { if (e.button || held) return; e.preventDefault(); held = { id: e.pointerId, end: null }; track.setPointerCapture(e.pointerId); slideTo(e); });
  track.addEventListener("pointermove", (e) => { if (held?.id === e.pointerId) slideTo(e); });
  for (const type of ["pointerup", "pointercancel"]) track.addEventListener(type, (e) => { if (held?.id === e.pointerId) { held = null; done?.(); } });
  show();
  return { track, set(to) { range = [...to]; show(); } };
}

// ---------- booking links ----------

const DISCLOSURE = "Some links earn The Corner World a commission if you book, at no extra cost to you.";

// The partners in site.json as links for a country, with the {gaps} in their addresses filled in. There are
// no dates or travellers to give them.
function partnerLinks(country, place = country.name) {
  const fill = { place, country: country.name, checkin: "", checkout: "", travellers: "" };
  return (site.partners || []).map((p) => ({
    label: p.label,
    url: String(p.url || "").replace(/\{(\w+)\}/g, (gap, key) => (key in fill ? encodeURIComponent(fill[key]) : gap)),
  }));
}

// A row of booking links. Nothing if there are none.
function bookRow(...links) {
  const good = links.flat().filter((l) => l && l.label && /^https:\/\//.test(l.url));
  return good.length ? h("p", { class: "book-links" }, good.map((l) =>
    h("a", { class: "book", href: l.url, target: "_blank", rel: "sponsored noopener", text: l.label }))) : null;
}

// Wherever booking links are on show, the page says they pay
function disclose(box, before) {
  if (box.querySelector(".book")) before.before(h("p", { class: "disclosure", text: DISCLOSURE }));
}

// ---------- the map ----------

// Where to point the map to take in a country: the middle of its land and the angle across it (in radians).
// A country is framed to fill about 80% of the free map: its outline's circle is padded by a tenth, so near 1 (the circle overstates most shapes)
// Malaysia is two halves with the sea between, so its size alone frames only one of them. The USA is framed on
// the lower 48: its land reaches Alaska, which would pull the view out over the North Pacific
const FRAMES = { MYS: { lng: 109.6, lat: 3.6, r: 0.16, fill: 1 }, USA: { lng: -97, lat: 38, r: 0.49, fill: 1 } };
function frameOf(country) {
  if (country.frame) return country.frame;
  if (FRAMES[country.id]) return (country.frame = FRAMES[country.id]);
  // A country drawn mostly as its states is framed by the land of all its states, so a long or scattered one
  // (Indonesia, Norway, the Philippines) is seen end to end. One too small for a shape is framed by its size
  const land = drawnAsStates(country) ? [...country.features, ...country.parts.flatMap((part) => part.features)] : country.features;
  const bySize = { lng: country.lng, lat: country.lat, r: clamp(Math.sqrt(country.area / Math.PI) / 6371 * 1.8, 0.004, 1.3), fill: 1 };
  if (!land.length) return (country.frame = bySize);
  const polygons = land.flatMap((f) => f.geometry.type === "MultiPolygon"
    ? f.geometry.coordinates.map((coordinates) => ({ type: "Polygon", coordinates }))
    : [f.geometry]);
  // A ring squashed flat by the map's simplification can read as "everything but this island": skip those
  const sized = polygons.map((p) => [p, d3.geoArea(p)]).filter(([, area]) => area < Math.PI);
  if (!sized.length) return (country.frame = bySize);
  // The largest piece of land, and every island near it worth seeing, so a click on Hawaii or the Bahamas shows the
  // whole group, not one island of it. An island counts if it is at least 1% the size of the largest piece and lies
  // within 800 km of the group (or one and a half times the largest piece's reach, for a big one), so far-off
  // territories (France's in South America, New Zealand's Chatham Islands) don't pull the view out to sea.
  const pieces = sized.map(([p, area]) => {
    const middle = d3.geoCentroid(p);
    return { p, area, middle, r: Math.max(...p.coordinates[0].map((point) => d3.geoDistance(middle, point))) };
  });
  const main = pieces.reduce((a, b) => (b.area > a.area ? b : a));
  const reach = Math.max(800 / 6371, main.r * 1.5), least = main.area * 0.01;
  const group = [main];
  for (let grew = true; grew;) {
    grew = false;
    for (const x of pieces) {
      if (group.includes(x) || x.area < least) continue;
      if (group.some((g) => d3.geoDistance(g.middle, x.middle) - g.r - x.r < reach)) { group.push(x); grew = true; }
    }
  }
  const middle = d3.geoCentroid({ type: "MultiPolygon", coordinates: group.map((g) => g.p.coordinates) });
  const r = Math.max(...group.flatMap((g) => g.p.coordinates[0].map((point) => d3.geoDistance(middle, point))));
  return (country.frame = { lng: middle[0], lat: middle[1], r: Math.max(r * 1.1, 0.004), fill: 1 });
}

// A country drawn mostly as its states (Australia, the USA, Canada...): a click on one of its states opens the
// country first, and only once inside it does a click open the state
const drawnAsStates = (c) => Boolean(c) && c.parts.reduce((sum, part) => sum + part.area, 0) > c.area / 2;
const inside = (whole) => state.selected === whole.id || byId.get(state.selected)?.within === whole.id;
function wholeFirst(target) {
  // The game and "Where I've been" deal in whole countries
  if (state.view) return target?.type === "country" && byId.has(target.country.within) ? { type: "country", country: byId.get(target.country.within) } : target;
  const whole = target?.type === "country" && byId.get(target.country.within);
  return whole && drawnAsStates(whole) && !inside(whole) ? { type: "country", country: whole } : target;
}

function buildMap(world) {
  const features = topojson.feature(world, world.objects.countries).features;
  const byKey = new Map(countries.filter((c) => c.key).map((c) => [c.key, c]));
  for (const f of features) {
    f.country = byKey.get(f.id ?? f.properties.name) || null;
    if (f.country) f.country.features.push(f);
  }

  // Countries too small to click (or missing from the map at this detail) get a dot
  const dots = countries.filter((c) => (c.capital || c.town) && !c.parts.length && (!c.features.length || c.area < 2500)).map((c) => ({ country: c, lng: c.lng, lat: c.lat }));

  // A name for every country and state with a shape. A country drawn as its states gives way to their
  // names once there is room for them. Where a name goes is the middle of the country's shape, which
  // takes a while to work out, so the globe asks (`at`) the first time it has room to write the name.
  const names = new Map();
  state.features = features;
  for (const c of countries) {
    if (!c.features.length && !c.parts.length) continue;
    names.set(c.id, { text: c.name.toUpperCase(), at: () => frameOf(c), r: Math.sqrt(c.area / Math.PI) / 6371 });
  }
  for (const c of countries) {
    if (!names.has(c.id) || c.parts.reduce((sum, part) => sum + part.area, 0) <= c.area / 2) continue;
    const name = names.get(c.id);
    name.kids = c.parts.map((part) => names.get(part.id)).filter(Boolean);
    for (const kid of name.kids) kid.parent = name;
  }

  globe = createGlobe({
    wrap: stage, base: $("#map-base"), over: $("#map-over"), topology: world, object: "countries", features, dots, labels: [...names.values()], reducedMotion,
    on: {
      target: wholeFirst,
      pick(target) {
        if (state.view) { if (target?.type === "country") play.pick(target.country); return; }
        if (target?.type === "city") selectCity(target.city.id);
        else if (target?.type === "country") select(target.country.id);
      },
      hover: showTip,
      interact: hideHint,
    },
  });

  $("#zoom-in").addEventListener("click", () => globe.zoomBy(1.8));
  $("#zoom-out").addEventListener("click", () => globe.zoomBy(1 / 1.8));
  $("#zoom-reset").addEventListener("click", () => { hideHint(); globe.home(); });
  const views = $("#view-seg");
  for (const btn of views.querySelectorAll("button")) btn.addEventListener("click", () => {
    globe.setMode(btn.dataset.view);
    views.dataset.on = globe.mode === "flat" ? 1 : 0;
    for (const b of views.querySelectorAll("button")) b.setAttribute("aria-pressed", String(b.dataset.view === globe.mode));
    hideHint();
  });
  $("#surprise").addEventListener("click", surprise);
}

// The card that follows the pointer over the map: the country, its score, and what a click will do
let tipKey = "";
function showTip(target, x, y) {
  const key = !target ? "" : target.type === "city" ? `t${target.city.id}` : `c${target.country.id}`;
  if (key !== tipKey) {
    tipKey = key;
    for (const el of panel.querySelectorAll(".lit")) el.classList.remove("lit");
    if (!target) { tip.hidden = true; return; }
    tip.replaceChildren(...(target.type === "city" ? cityTipLines(target.city) : tipLines(target)));
    tip.hidden = false;
    panel.querySelector(target.type === "city" ? `[data-city="${target.city.id}"]` : `[data-id="${target.country.id}"]`)?.classList.add("lit");
  }
  if (!target) return;
  const box = stage.getBoundingClientRect(), right = phone.matches ? box.width : sheet.getBoundingClientRect().left - box.left;
  const w = tip.offsetWidth, tall = tip.offsetHeight;
  const left = x + 18 + w > right - 8 ? x - w - 14 : x + 18, top = y + 18 + tall > box.height - 8 ? y - tall - 12 : y + 18;
  tip.style.transform = `translate(${Math.max(8, left)}px, ${Math.max(8, top)}px)`;
}

function tipLines(target) {
  const line = (cls, text) => text && h("p", { class: cls, text });
  const c = target.country, whole = byId.get(c.within), when = whenText(c.id);
  // No scores while playing: they would give the answer away
  if (state.view) return [h("p", { class: "tip-title" }, h("span", { class: "flag", text: c.flag, "aria-hidden": "true" }), c.name), line("tip-go", play.tipGo(c))].filter(Boolean);
  return [
    h("p", { class: "tip-title" }, h("span", { class: "flag", text: c.flag, "aria-hidden": "true" }), c.name),
    line("tip-sub", whole ? [c.group, whole.name].filter(Boolean).join(", ") : c.subregion || c.region),
    line("tip-meta", when),
    scoreOf(c) && h("p", { class: "tip-score" }, scoreBadge(scoreOf(c), scoreScale()(scoreOf(c).overall)), " out of 10"),
    h("p", { class: "tip-go", text: "See the scores" }),
  ].filter(Boolean);
}

function cityTipLines(city) {
  const c = city.country;
  return [
    h("p", { class: "tip-title" }, h("span", { class: "flag", text: c.flag, "aria-hidden": "true" }), city.name),
    h("p", { class: "tip-sub", text: c.name }),
    h("p", { class: "tip-go", text: "See the top 3 things to do" }),
  ];
}

let hinted = false;
function hideHint() {
  if (hinted) return;
  hinted = true;
  $("#hint").classList.add("gone");
}

function filtersActive() { return Boolean(state.query.trim() || state.month || state.temp || state.lgbt || state.region || state.great.size || state.likes.size); }
// Whether anything narrows the list: the filters, or the quiz
const narrowed = () => filtersActive() || quizOn();

// What Top rated orders by: with Great for choices on, the average of those scores; with the quiz answered, how
// well a place suits the answers; otherwise the overall score
function chosenScore(score) {
  const picked = [...[...state.great].map((i) => score.parts[i]), ...[...state.likes].map((i) => score.likes[i])].filter((n) => n != null);
  return picked.length ? Math.round(picked.reduce((a, b) => a + b, 0) / picked.length * 10) / 10 : quizOn() ? quizScore(score) : score.overall;
}
const chosenNames = () => [...[...state.great].map((i) => GREAT_LABELS[i]), ...[...state.likes].map((i) => ratings.interests[i])];

// Whether a country passes the filters. A state or island is judged as its country.
function matches(id) {
  const c = byId.get(id), score = scoreOf(c);
  if (!c || !score) return false;
  const q = state.query.trim().toLowerCase();
  if (q) {
    // The country box: a word in the place's name (or its country's, or its island group's) starts with what was
    // typed, or a part of the world was typed: "Europe", "South America". As in places.js.
    const names = [c.name, byId.get(c.within)?.name, c.group, c.group === "Canary Islands" && "Canaries"].filter(Boolean);
    const inWorld = (q.length > 3 && c.region.toLowerCase().startsWith(q)) || c.subregion?.toLowerCase() === q;
    if (!inWorld && !names.some((n) => n.toLowerCase().split(/[\s-]+/).some((w) => w.startsWith(q)) || n.toLowerCase().startsWith(q))) return false;
  }
  if (state.month && !monthSuits(id, state.month, state.temp || (quizOn() && quiz.heat))) return false;
  if (state.temp) { const months = tempMonths(id); if (state.month ? !months.includes(state.month) : !months.length) return false; }
  // Skiing in a month means snow that month, not a sunny July in the Alps
  if (state.month && state.likes.has(ratings.interests.indexOf("Skiing")) && !seasons(id).Skiing?.includes(state.month)) return false;
  if (state.region && c.region !== state.region) return false;
  for (const i of state.great) if (score.parts[i] < GREAT) return false;
  for (const i of state.likes) if (!(score.likes[i] >= GREAT)) return false;
  if (state.lgbt && !lgbtFriendly(c)) return false;
  return quizFits(id, score);
}

// Colours the map: every place by its own score, red to green (with a filter on, only the ones that match on their
// own scores and weather), and the selection
function paint() {
  if (!globe) return;
  // Your account keeps the scores on the map, so each answer shows at once which places suit it
  if (state.view && state.view !== "account") {
    globe.pins([]); globe.ticks([]);
    globe.paint({ fill: (f) => (f.country ? play.fill(f.country) : "none"), selected: () => false, dot: (d) => play.fill(d.country) });
    return;
  }
  const active = narrowed();
  // A state is coloured for its country's selection as well as its own
  const either = (c, test) => test(c.id) || Boolean(c.within && test(c.within));
  const picked = (id) => id === state.selected;
  const fill = (c) => !c ? "none" : either(c, picked) ? "selected"
    : active && !matches(c.id) ? "land" : scoreOf(c) ? `s${Math.round((quizOn() ? quizScore(scoreOf(c)) : scoreOf(c).overall) * 10)}` : "land";
  globe.paint({
    fill: (f) => fill(f.country),
    selected: (f) => Boolean(f.country) && either(f.country, picked),
    dot: (d) => fill(d.country),
  });
  // The cities of the country on show (or of the country a state on show is part of)
  const c = byId.get(state.selected);
  globe.pins(c ? cities[c.within] || cities[c.id] || [] : [], state.city);
  // A tick on every place the visitor has been
  globe.ticks([...been].map((id) => byId.get(id)).filter(Boolean).map((p) => {
    const at = p.features.length ? frameOf(p) : p;
    return { id: p.id, lng: at.lng, lat: at.lat };
  }));
}

// ---------- cities ----------

const slug = (name) => name.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");

// The cities to list for a country or state: all of a country's, or those inside a state's outline
function citiesIn(c) {
  if (!c.within) return cities[c.id] || [];
  return (cities[c.within] || []).filter((city) => c.features.some((f) => d3.geoContains(f, [city.lng, city.lat])));
}

// Opens a city: the map moves in on it, and the panel shows its top 3. The country stays selected
// under it, so going back returns to the country (or to the state the city was opened from).
function selectCity(id) {
  const city = cityById.get(id);
  if (!city) return;
  const on = byId.get(state.selected);
  if (!on || (on.id !== city.country.id && on.within !== city.country.id)) {
    if (!state.selected) state.scroll = panel.scrollTop;
    state.selected = city.country.id;
  }
  state.city = id;
  hideHint();
  globe.flyTo({ lng: city.lng, lat: city.lat, r: 0.08 });
  writeAddress();
  paint();
  render();
  if (phone.matches && snap !== "half") setSnap("half");
}

// A row of buttons, one for each city, that open them
function cityTags(list) {
  return h("p", { class: "tags" }, list.map((city) => h("button", { type: "button", class: "tag", "data-city": city.id, text: city.name, onclick: () => selectCity(city.id) })));
}

// Pointing at a destination in a list lights it up on the map at once. If the pointer rests there, the map
// turns to show it. Scrolling the list past the pointer doesn't count as resting.
let peekTimer = 0, peekQuiet = 0;
function peekAt(c) {
  const light = () => globe.light({ type: "country", id: c.id, lng: c.lng, lat: c.lat });
  return {
    onpointerenter: (e) => {
      if (e.pointerType !== "mouse") return;
      light();
      clearTimeout(peekTimer);
      peekTimer = setTimeout(() => {
        if (performance.now() < peekQuiet) return;
        const at = frameOf(c);
        hideHint();
        globe.flyTo({ lng: at.lng, lat: at.lat, r: clamp(at.r * 2.6, 0.32, 1.3) }, { duration: 900 });
      }, 340);
    },
    onpointerleave: () => { clearTimeout(peekTimer); globe.light(null); },
    onfocus: light,
    onblur: () => globe.light(null),
  };
}
panel.addEventListener("scroll", () => {
  peekQuiet = performance.now() + 500; clearTimeout(peekTimer);
  sheet.classList.toggle("scrolled", panel.scrollTop > 4);
}, { passive: true });

// "Surprise me": the globe spins and lands on a country. With filters on, it is one of the ones that match.
let spinning = false;
async function surprise() {
  if (spinning) return;
  const all = listed().filter((id) => id !== state.selected);
  const fitting = all.filter(matches);
  const pool = fitting.length ? fitting : all;
  const id = pool[Math.floor(Math.random() * pool.length)];
  hideHint();
  if (reducedMotion || globe.mode === "flat") return select(id);

  // While the globe spins, the button runs through names like a departures board
  spinning = true;
  const label = $("#surprise-text"), said = label.textContent, button = $("#surprise");
  button.classList.add("rolling");
  const roll = setInterval(() => { const c = byId.get(pool[Math.floor(Math.random() * pool.length)]); label.textContent = `${c.flag} ${c.name}`; }, 95);
  if (state.selected) { state.selected = state.city = null; paint(); render(); }
  const landed = await globe.flyTo(frameOf(byId.get(id)), { spins: 1 });
  clearInterval(roll);
  spinning = false;
  if (landed) {
    const c = byId.get(id);
    label.textContent = `${c.flag} ${c.name}`;
    select(id, { arrived: true });
    await wait(1400);
  }
  button.classList.remove("rolling");
  label.textContent = said;
}

// ---------- the panel, and the sheet it sits in on a phone ----------

// On a phone the panel is a sheet over the map that rests at three heights
// Half is tall enough for the filters and the search box (measured in renderDiscover), which leaves the globe the rest of the screen, or
// for the facts on a place (renderDestination): up to 62% of the screen
let filtersFit = 0;
const SNAPS = { peek: () => 124, half: () => Math.round(clamp(filtersFit, innerHeight * (state.selected || state.view ? 0.47 : 0.3), innerHeight * (state.view ? 0.77 : 0.62))), full: () => innerHeight - 72 };
let snap = "half";

function setSnap(name, animate = true) {
  snap = name;
  sheet.dataset.snap = name;
  if (phone.matches) document.body.style.setProperty("--sheet-h", `${SNAPS[name]()}px`);
  else document.body.style.removeProperty("--sheet-h");
  setInsets(animate);
}

// Tells the map which part of the window is clear of the panel, so the globe sits in the middle of that
function setInsets(animate) {
  if (!globe) return;
  const box = stage.getBoundingClientRect();
  if (phone.matches) globe.insets({ top: 58, left: 0, right: 0, bottom: Math.min(SNAPS[snap](), box.height * 0.5) + 46 }, animate);
  else globe.insets({ top: 26, left: 8, right: box.right - sheet.getBoundingClientRect().left + 8, bottom: 70 }, animate);
}

function sheetDrag() {
  const head = $("#sheet-head");
  let drag = null, swallow = 0;
  head.addEventListener("pointerdown", (e) => {
    if (phone.matches) drag = { id: e.pointerId, y: e.clientY, h: sheet.getBoundingClientRect().height, moved: false, last: e.clientY, v: 0 };
  });
  // The pointer soon leaves the head it started on, so the rest of the drag is followed on the window
  addEventListener("pointermove", (e) => {
    if (!drag || e.pointerId !== drag.id) return;
    const dy = e.clientY - drag.y;
    if (!drag.moved && Math.abs(dy) < 6) return;
    if (!drag.moved) { drag.moved = true; document.body.classList.add("sheet-drag"); }
    drag.v = e.clientY - drag.last; drag.last = e.clientY;
    document.body.style.setProperty("--sheet-h", `${clamp(drag.h - dy, 88, SNAPS.full())}px`);
  });
  const end = (e) => {
    if (!drag || e.pointerId !== drag.id) return;
    const was = drag; drag = null;
    if (!was.moved) return;
    document.body.classList.remove("sheet-drag");
    // A flick carries the sheet on to the next height
    const at = sheet.getBoundingClientRect().height - was.v * 14;
    setSnap(["peek", "half", "full"].reduce((a, b) => (Math.abs(SNAPS[b]() - at) < Math.abs(SNAPS[a]() - at) ? b : a)));
    swallow = performance.now() + 350;
  };
  addEventListener("pointerup", end);
  addEventListener("pointercancel", end);
  // A drag must not also count as a tap on the grip
  head.addEventListener("click", (e) => { if (performance.now() < swallow) { e.stopPropagation(); e.preventDefault(); } }, true);
  head.querySelector(".grip").addEventListener("click", () => setSnap(snap === "full" ? "half" : snap === "half" ? "full" : "half"));
  phone.addEventListener("change", () => setSnap(snap, false));
  addEventListener("resize", () => setSnap(snap, false));
}

function select(id, opts = {}) {
  if (!state.selected && !state.view) state.scroll = panel.scrollTop;
  if (state.view) { state.cameFrom = state.view; setView(null); }
  state.selected = id;
  state.city = null;
  hideHint();
  if (!opts.arrived) globe.flyTo(frameOf(byId.get(id)));
  writeAddress();
  paint();
  render();
  if (phone.matches) setSnap("half");
}

// Back from a state goes to its country; back from a country goes to them all
function goBack() {
  if (state.city) return select(state.selected);
  const whole = byId.get(byId.get(state.selected)?.within);
  if (whole && drawnAsStates(whole)) select(whole.id);
  else clearSelection();
}

// The mystery country ("play") or Where I've been ("been") in the panel, or null for every country
function setView(view) {
  if (state.view === "account" && view !== "account") account.closed();
  state.view = view;
  document.body.classList.toggle("in-play", Boolean(view));
}
function openView(view) {
  if (view && !state.selected && !state.view) state.scroll = panel.scrollTop;
  state.selected = state.city = state.cameFrom = null;
  setView(view);
  hideHint();
  globe.light(null);
  if (view) play.ready();
  if (view === "account") account.opened();
  if (globe.k > 1.5) globe.home();
  writeAddress();
  paint();
  render();
  if (!view) panel.scrollTop = state.scroll;
  // Your account is a form, so on a phone it gets the whole sheet
  const at = view === "account" ? "full" : "half";
  if (phone.matches && snap !== at) setSnap(at);
}

function clearSelection() {
  if (state.cameFrom) return openView(state.cameFrom);
  state.selected = null;
  state.city = null;
  writeAddress();
  globe.light(null);
  if (globe.k > 2.4) globe.home();
  paint();
  render();
  panel.scrollTop = state.scroll;
}

function render() {
  tipKey = ""; tip.hidden = true;
  if (state.view) play.render();
  else if (state.city) renderCity();
  else if (state.selected) renderDestination();
  else renderDiscover();
  panel.scrollTop = 0;
  panel.classList.remove("swap"); void panel.offsetWidth; panel.classList.add("swap");
}

function renderDiscover() {
  const regions = Object.keys(REGIONS);
  const thisMonth = new Date().getMonth() + 1;

  // Every filter button is a toggle that knows how to show whether it is on
  const syncs = [];
  const refresh = () => { for (const sync of syncs) sync(); renderResults(); paint(); writeAddress(); };
  const toggle = (label, isOn, flip, attrs) => {
    const btn = h("button", { type: "button", text: label, "aria-pressed": String(isOn()), ...attrs, onclick: () => { flip(); refresh(); } });
    syncs.push(() => btn.setAttribute("aria-pressed", String(isOn())));
    return btn;
  };

  // Where and When are the phone's own pickers, so they take one line and open big
  const picker = (label, options, value, pick) => {
    const box = h("select", { class: "pick-one", "aria-label": label, onchange: () => { pick(box.value); refresh(); } }, options.map(([v, text]) => h("option", { value: v, text })));
    syncs.push(() => { box.value = value(); box.classList.toggle("on", Boolean(Number(box.value) || (box.value && box.value !== "0"))); });
    return box;
  };
  const where = picker("Part of the world", [["", "Anywhere"], ...regions.map((r) => [r, r])], () => state.region, (v) => {
    state.region = v;
    if (v) { hideHint(); globe.flyTo(REGIONS[v]); }
  });
  const when = picker("A good month to go", [["0", "Any month"], ...MONTHS_LONG.map((m, i) => [String(i + 1), i + 1 === thisMonth ? `${m} (now)` : m])], () => String(state.month), (v) => { state.month = Number(v); });
  // The five things people most often look for are always there; the rest are behind More
  const flip = (set, i) => { if (set.has(i)) set.delete(i); else set.add(i); };
  const greatChip = (label) => { const i = GREAT_LABELS.indexOf(label); return toggle(label, () => state.great.has(i), () => flip(state.great, i), { class: "chip", title: `${ratings.categories[i] || label}: ${GREAT} or more out of 10` }); };
  const likeChip = (label) => { const i = ratings.interests.indexOf(label); return toggle(label, () => state.likes.has(i), () => flip(state.likes, i), { class: "chip", title: `${label}: ${GREAT} or more out of 10` }); };
  // Temperature: a button that opens a slider with two ends, and says the range picked
  const tempChip = h("button", { type: "button", class: "chip temp-btn", "aria-controls": "temp", onclick: () => { state.tempOpen = !state.tempOpen; for (const sync of syncs) sync(); fit(); } });
  const tempValue = h("output", { class: "temp-value" }), tempWhen = h("span");
  let sliding = 0;
  const slider = twoEnds({ lo: TEMP[0], hi: TEMP[1], names: ["Coldest", "Hottest"], says: tempSays, done: writeAddress, change: (range) => {
    state.temp = tempRange(...range);
    syncTemp();
    // One redraw a frame, however fast the drag; the address waits for the end of it (Safari limits how often it changes)
    sliding ||= requestAnimationFrame(() => { sliding = 0; renderResults(); paint(); });
  } });
  const temp = h("div", { class: "temp", id: "temp", role: "group", "aria-label": "Temperature" }, h("div", { class: "temp-head" }, tempWhen, tempValue), slider.track);
  const syncTemp = () => {
    slider.set(state.temp || TEMP);
    tempWhen.textContent = `Daytime high${state.month ? ` in ${MONTHS_LONG[state.month - 1]}` : ", any month"}`;
    tempValue.textContent = state.temp ? tempText(state.temp) : "Any";
    temp.hidden = !state.tempOpen;
    tempChip.textContent = state.temp ? tempText(state.temp) : "Temperature";
    tempChip.setAttribute("aria-label", state.temp ? `Temperature: ${tempText(state.temp)}` : "Temperature");
    tempChip.setAttribute("aria-expanded", String(state.tempOpen));
    tempChip.classList.toggle("on", Boolean(state.temp));
  };
  syncs.push(syncTemp);
  const lgbtChip = Object.keys(lgbt.laws).length > 0 && toggle("LGBT+", () => state.lgbt, () => { state.lgbt = !state.lgbt; },
    { class: "chip", title: "LGBT+ friendly by law: same-sex couples can marry or register a partnership, and no law punishes LGBT+ people" });
  const FIRST = ["Food", "Budget", "Families"];
  const later = { great: GREAT_LABELS.filter((l) => !FIRST.includes(l)), likes: ratings.interests.filter((l) => l !== "Beaches") };
  const rest = h("div", { class: "chips grid3 more-chips", id: "more-filters", role: "group", "aria-label": "More filters" }, later.great.map(greatChip), later.likes.map(likeChip), lgbtChip,
    h("div", { class: "sort", id: "sort", role: "group", "aria-label": "Order" }, [["score", "Top rated"], ["name", "A to Z"]].map(([key, label]) =>
      h("button", { type: "button", "data-sort": key, "aria-pressed": String(state.sort === key), text: label, onclick: () => { state.sort = key; renderResults(); writeAddress(); } }))));
  const fit = () => {
    if (!phone.matches || !filters.isConnected) return;
    const last = panel.querySelector(".email-first .email-row, .email-first .email-done") || panel.querySelector(".find") || filters; // down to the search box (or the email box in its place), with clear space under it
    filtersFit = last.offsetTop + last.offsetHeight + 24;
    if (snap === "half") setSnap("half");
  };
  const more = h("button", { type: "button", class: "chip more-btn", "aria-controls": "more-filters", onclick: () => { state.more = !state.more; for (const sync of syncs) sync(); fit(); } });
  syncs.push(() => {
    const on = later.great.filter((l) => state.great.has(GREAT_LABELS.indexOf(l))).length + later.likes.filter((l) => state.likes.has(ratings.interests.indexOf(l))).length + (state.lgbt ? 1 : 0);
    rest.hidden = !state.more;
    more.textContent = state.more ? "Less" : on ? `More · ${on}` : "More";
    more.setAttribute("aria-expanded", String(state.more));
    more.classList.toggle("on", !state.more && on > 0);
  });
  // The answers in Your account change what is listed, so a line says so while they do. Nothing shows without any
  const mine = h("p", { class: "mine" });
  syncs.push(() => {
    mine.hidden = !quizOn();
    mine.replaceChildren(h("span", { text: `Suits you: ${quizWords().join(", ")}` }), h("button", { type: "button", class: "link", text: "Turn off", onclick: () => { about.set("on", false); refresh(); } }));
  });
  const filters = h("div", { class: "filters" }, h("div", { class: "pick-row" }, where, when),
    h("div", { class: "chips grid3", role: "group", "aria-label": `Great for: scores ${GREAT} or more` }, likeChip("Beaches"), tempChip, greatChip("Budget"), greatChip("Families"), greatChip("Food"), more),
    temp, rest, mine);
  for (const sync of syncs) sync();
  // The results narrow to a country as you type its name
  const find = h("input", {
    type: "search", id: "search", placeholder: "Find a country", autocomplete: "off", value: state.query,
    oninput: (e) => { state.query = e.target.value; renderResults(); paint(); },
    onfocus: () => { if (phone.matches && snap !== "full") setSnap("full"); },
    onkeydown: (e) => {
      if (e.key === "Enter") panel.querySelector("#results .card")?.click();
      else if (e.key === "Escape" && state.query) { e.preventDefault(); e.stopPropagation(); state.query = e.target.value = ""; renderResults(); paint(); }
    },
  });
  state.clear = () => { state.month = 0; state.temp = null; state.lgbt = false; state.region = ""; state.query = find.value = ""; state.great.clear(); state.likes.clear(); refresh(); };

  panel.replaceChildren(
    // How many destinations are left sits beside the heading, so a phone's first screen is the heading and the filters
    h("div", { class: "hero-row" }, h("h1", { class: "hero" }, "Where to ", h("em", { text: "next?" })),
      h("div", { class: "hero-side" },
        h("p", { class: "left-count", id: "count", "aria-live": "polite" }),
        h("button", { type: "button", class: "link", id: "clear", text: "Clear", "aria-label": "Clear filters", onclick: () => state.clear() }))),
    filters,
    ...(emailFirst() ? [h("div", { class: "email-first" }, emailForm())] : []),
    h("label", { class: "sr-only", for: "search", text: "Find a country" }),
    h("div", { class: "search find" }, icon("search"), find, h("kbd", { text: "/", "aria-hidden": "true" })),
    h("div", { id: "results" }),
    credits());
  renderResults();
  // offsetTop is from the top of the sheet (the nearest positioned box) and ignores the panel's scroll and animation
  fit();
}

// The number in a heading counts up or down to its new value
let lastCount = null;
function countTo(el, to) {
  const from = lastCount ?? to;
  lastCount = to;
  el.textContent = to;
  if (reducedMotion || from === to) return;
  const began = performance.now();
  (function tick(now) {
    const t = clamp((now - began) / 420, 0, 1);
    el.textContent = Math.round(from + (to - from) * d3.easeCubicOut(t));
    if (t < 1 && el.isConnected) requestAnimationFrame(tick);
  })(began);
}

function renderResults() {
  const box = $("#results"), head = $("#count");
  if (!box) return;
  const all = listed().sort((a, b) => byId.get(a).name.localeCompare(byId.get(b).name));
  const shown = all.filter(matches);
  // Top rated: the best for what is chosen first, then the best overall
  const rank = (id) => { const sc = scoreOf(byId.get(id)); return sc ? [chosenScore(sc), sc.overall] : [-1, -1]; };
  if (state.sort === "score") shown.sort((a, b) => { const [a1, a2] = rank(a), [b1, b2] = rank(b); return b1 - a1 || b2 - a2; });
  const named = chosenNames();
  const badgeTitle = (v) => named.length ? `${named.join(", ")}: ${scoreText(v)} out of 10` : quizOn() ? `Suits your answers: ${scoreText(v)} out of 10` : `Scores ${scoreText(v)} out of 10`;
  for (const btn of document.querySelectorAll("#sort button")) btn.setAttribute("aria-pressed", String(btn.dataset.sort === state.sort));
  const active = narrowed();
  const colour = scoreScale();
  const number = h("b");
  // With filters on: "3/243" (all a phone has room for beside the heading); with none: "243 destinations"
  head.replaceChildren(number, active ? `/${all.length}` : shown.length === 1 ? " destination" : " destinations");
  head.title = active ? `${shown.length} of ${all.length} destinations left` : "";
  $("#clear").hidden = !filtersActive();
  const items = shown.map((id) => {
          const c = byId.get(id), score = scoreOf(c), best = greatMonths(id), also = Object.entries(seasons(id))[0];
          const warn = warningOf(c);
          return h("li", null, h("button", { type: "button", class: "card", "data-id": id, onclick: () => select(id), ...peekAt(c) },
            h("span", { class: "card-flag", text: c.flag, "aria-hidden": "true" }),
            h("span", { class: "card-main" },
              h("span", { class: "card-title" }, c.name, isChecked(id) && h("span", { class: "check-mark", title: "Scores checked by hand", "aria-label": "Scores checked by hand", text: " ✓" }),
                hasBeen(id) && h("span", { class: "been-tag", text: "Been" })),
              h("span", { class: "card-sub", text: [c.within ? byId.get(c.within).name : c.subregion || c.region,
                // With a temperature picked: when it is that warm there, or how warm it is in the month picked
                state.temp ? (state.month ? `${weatherOf(id).m[state.month - 1][0]}°C in ${MONTHS[state.month - 1]}` : `${tempText(state.temp)} ${monthRanges(tempMonths(id))}`)
                : best.length ? `best ${monthRanges(best)}` : also && `${also[0].toLowerCase()} ${monthRanges(also[1])}`].filter(Boolean).join(" · ") }),
              warn && h("span", { class: "card-warn", text: `⚠ ${warn.title}` })),
            scoreBadge(score, colour(chosenScore(score)), chosenScore(score), badgeTitle(chosenScore(score)))));
        });
  // The monthly email sits among the first results, where a visitor is already deciding where to go
  const mail = emailCard();
  if (mail && items.length) items.splice(Math.min(3, items.length), 0, mail);
  box.replaceChildren(items.length
      ? h("ul", { class: "cards" }, items)
      : h("p", { class: "empty", text: state.query.trim() ? "No destination by that name." : quizOn() && !filtersActive() ? "Nothing fits all your answers. Change one in Your account, or turn them off." : "No destinations left with those choices. Try removing one." }));
  countTo(number, shown.length);
}

function credits() {
  const odbl = () => h("a", { href: "https://opendatacommons.org/licenses/odbl/1-0/", target: "_blank", rel: "noopener", text: "ODbL" });
  return h("p", { class: "credits" },
    "Map shapes: Natural Earth. Country facts: mledoze/countries (", odbl(), "). Weather: the weather services of WMO members, NOAA, ", h("a", { href: "https://worldweather.wmo.int", target: "_blank", rel: "noopener", text: "World Weather Information Service" }), ", Wikipedia (CC BY-SA), CRU at the University of East Anglia (ODbL) and NASA POWER. ",
    ...(lgbt.url ? ["LGBT+ laws: ", h("a", { href: lgbt.url, target: "_blank", rel: "noopener", text: "Velasco" }), " (", h("a", { href: lgbt.licenceUrl, target: "_blank", rel: "noopener", text: lgbt.licence }), "), simplified. "] : []), h("a", { href: "places/", text: "Best places" }), " · ", h("a", { href: "scores/", text: "How scores work" }), " · ", h("a", { href: "privacy/", text: "Privacy" }), " · ", h("a", { href: "terms/", text: "Terms" }),
    ...(site.emails?.url ? [" · ", h("a", { href: site.emails.url, target: "_blank", rel: "noopener", text: "Monthly email" })] : []),
    h("br"), "Also from The Corner: ", h("a", { href: "https://thecornerfc.com/", text: "The Corner FC" }), " (football ranks and predictions) · ",
    h("a", { href: "https://thecornertt.pages.dev/", text: "The Corner TT" }), " (table tennis ranking points)");
}

// The monthly email (`emails` in site.json): a link out to its sign-up page, which is on another site, so the
// map itself still sends nothing anywhere. Nothing if it isn't set.
function emailNote() {
  const e = site.emails;
  if (!e?.url || !/^https:\/\//.test(e.url)) return null;
  return h("p", { class: "note" }, h("a", { href: e.url, target: "_blank", rel: "noopener", text: e.label }), `: ${e.text}`);
}

// The monthly email as a card in the list, with a box to join on the spot (`here` in site.json; without it, a link
// to the sign-up page) and an × that hides it for good on this browser. Joining hides it too, from the next visit.
// Someone who arrives on a phone by a link with filters in it (an ad, a post) gets the box in one line where the
// search box usually sits, with the search box under it: the sheet stays the same height, so the globe does too.
const EMAIL_KEY = "tcw.email";
let emailHidden = false, emailTyped = "", emailDone = false;
try { emailHidden = Boolean(localStorage.getItem(EMAIL_KEY)); } catch { /* storage blocked */ }
const keepEmail = (how) => { try { localStorage.setItem(EMAIL_KEY, how); } catch { /* lasts for this visit */ } };
const emailOn = () => !emailHidden && /^https:\/\//.test(site.emails?.url || "");
const landed = /(^|[#&])(when|for|where)=/.test(location.hash);
const emailFirst = () => landed && phone.matches && emailOn() && site.emails.here;
// Which links bring sign-ups: X, or anywhere else. Read now, before the address is rewritten
const emailFrom = /[?&]twclid=/.test(location.search) || /^https:\/\/(t\.co|x\.com|twitter\.com)\//.test(document.referrer) ? "x" : "site";

function emailForm() {
  const e = site.emails;
  const says = h("p", { class: "email-says", role: "status" });
  const small = h("p", { class: "email-small" }, "One email a month, free. We'll ask you to confirm it. ", h("a", { class: "link", href: "privacy/", text: "Privacy" }));
  const box = h("input", { type: "email", name: "email", required: true, maxlength: "254", autocomplete: "email", inputmode: "email", "aria-label": "Your email address, for the monthly email", placeholder: emailFirst() ? "Your email: monthly picks" : "Your email", value: emailTyped,
    oninput: () => { emailTyped = box.value; says.textContent = ""; } });
  const button = h("button", { type: "submit", class: "email-join", text: "Sign up" });
  const form = h("form", { class: "email-form", novalidate: true, onsubmit: async (event) => {
    event.preventDefault();
    if (button.disabled) return;
    box.value = box.value.trim();
    if (!box.checkValidity()) { says.textContent = "Check the email address."; box.focus(); return; }
    button.disabled = true;
    says.textContent = "";
    let status = 0;
    try { status = (await fetch("api/email", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ email: box.value, from: emailFrom }) })).status; } catch { /* offline */ }
    button.disabled = false;
    if (status === 200) {
      emailDone = true;
      emailTyped = "";
      keepEmail("joined");
      form.replaceChildren(h("p", { class: "email-done", role: "status", tabindex: "-1", text: "Nearly there: open the email we've sent you and confirm." }));
      form.firstChild.focus();
    } else if (status === 400) { says.textContent = "Check the email address."; box.focus(); }
    else says.replaceChildren("That didn't go through. ", h("a", { class: "link", href: e.url, target: "_blank", rel: "noopener", text: "Sign up here instead" }));
  } }, h("div", { class: "email-row" }, box, button), says, small);
  if (emailDone) form.replaceChildren(h("p", { class: "email-done", text: "Nearly there: open the email we've sent you and confirm." }));
  return form;
}

function emailCard() {
  const e = site.emails;
  if (!emailOn() || emailFirst()) return null;
  const next = MONTHS_LONG[(new Date().getMonth() + 1) % 12];
  const words = [h("span", { class: "card-title", text: `Where to go in ${next}` }), h("span", { class: "card-text", text: "Picked from the map, once a month. Free, and one click to leave." })];
  const flag = h("span", { class: "card-flag", text: "✉️", "aria-hidden": "true" });
  const li = h("li", { class: "email-item" },
    e.here ? h("div", { class: "card email-card" }, flag, h("div", { class: "card-main" }, words, emailForm()))
      : h("a", { class: "card email-card", href: e.url, target: "_blank", rel: "noopener" }, flag,
        h("span", { class: "card-main" }, words, h("span", { class: "card-meta", text: `${e.label || "Get the monthly email"} →` }))),
    h("button", { type: "button", class: "email-hide", "aria-label": "Hide the monthly email", title: "Hide", text: "×",
      onclick: () => { emailHidden = true; keepEmail("hidden"); li.remove(); } }));
  return li;
}

// The UK government's travel advice for a country (`advice` in countries.json, from scripts/advice.mjs).
// Nothing for the UK itself.
function adviceLine(c) {
  if (c.advice == null) return null;
  return h("p", { class: "note" }, "Before you book, read the ",
    h("a", { href: `https://www.gov.uk/foreign-travel-advice/${c.advice}`, target: "_blank", rel: "noopener", text: `UK government's travel advice for ${c.name}` }),
    ": safety, entry rules and health. Our scores are for ideas and planning, and things change, so check anything important before you go.");
}

// The weather tab: every month rated Great, Okay or Bad, with its average high and low and its rain.
const RATING = { G: "Great", O: "Okay", B: "Bad" };
function weatherTab(c) {
  const w = weather[c.id], kids = [];
  if (!w) return [h("p", { class: "empty", text: `There are no weather figures for ${c.name} yet.` })];
  const now = new Date().getMonth();
  kids.push(
    h("h2", { class: "section", text: "Month by month" }),
    h("div", { class: "wx-strip", role: "img", "aria-label": RATING_ORDER.map((r) => `${RATING[r]}: ${monthRanges(w.m.flatMap((m, i) => (m[3] === r ? [i + 1] : []))) || "none"}`).join(". ") },
      w.m.map((m, i) => h("span", { class: `wx-${m[3]}`, text: MONTHS[i].charAt(0), title: `${MONTHS_LONG[i]}: ${RATING[m[3]]}` }))),
    h("p", { class: "wx-key", "aria-hidden": "true" }, RATING_ORDER.map((r) => h("span", null, h("i", { class: `wx-${r}` }), RATING[r]))),
    // What else makes a month worth going, whatever the weather
    Object.keys(seasons(c.id)).length > 0 && h("p", { class: "wx-also", text: `Also worth going for: ${Object.entries(seasons(c.id)).map(([what, months]) => `${what.toLowerCase()} ${monthRanges(months)}`).join(", ")}.` }),
    h("table", { class: "wx" },
      h("thead", null, h("tr", null, ["Month", "", "High / low", "Rain"].map((t) => h("th", { scope: "col", text: t })))),
      h("tbody", null, w.m.map(([high, low, rain, r], i) => h("tr", { class: i === now ? "now" : "" },
        h("th", { scope: "row", text: MONTHS_LONG[i] }),
        h("td", null, h("span", { class: `wx-tag wx-${r}`, text: RATING[r] })),
        h("td", { text: `${high}° / ${low}°` }),
        h("td", { text: `${rain} mm` }))))),
    h("p", { class: "note", text: `Averages for ${w.at || `the middle of ${c.name}`}, ${w.n ? "2015–2024, estimated from NASA POWER" : w.c ? "over many years, estimated from the weather stations around it" : "over many years, from weather station records"}${w.r ? ", with the rain estimated from NASA POWER" : ""}. Great: highs of 17–34 °C and not too wet. Bad: very cold, very hot or very wet. Mountains and coasts can differ a lot, so check the forecast nearer the time.` }));
  return kids;
}
const RATING_ORDER = ["G", "O", "B"];

function renderDestination() {
  const c = byId.get(state.selected), whole = byId.get(c.within);
  const facts = [
    ["Capital", c.capital],
    ["Main town", c.town], // a travel region has no capital, only a main town for visitors
    ["Currency", c.currencies.join(", ")],
    ["Languages", c.languages.join(", ")],
    ["Dialling code", c.dial],
  ].filter(([, value]) => value);

  const kids = [
    h("div", { class: "panel-top" },
      h("button", { type: "button", class: "back", onclick: goBack }, icon("back"), whole && drawnAsStates(whole) ? whole.name : state.cameFrom === "play" ? "Mystery country" : state.cameFrom === "been" ? "Where I've been" : state.cameFrom === "account" ? "Your account" : "All countries"),
      beenButton(c), shareButton(c.name)),
    h("div", { class: "dest-head" },
      h("span", { class: "flag big", text: c.flag, "aria-hidden": "true" }),
      h("div", null,
        h("h1", null, c.name, scoreOf(c) && scoreBadge(scoreOf(c), scoreScale()(scoreOf(c).overall))),
        h("p", { class: "muted", text: [whole ? [c.group, whole.name].filter(Boolean).join(", ") : c.subregion || c.region, c.capital ? `Capital ${c.capital}` : c.town && `Main town ${c.town}`].filter(Boolean).join(" · ") }))),
    warningBox(c),
    againstBox(c),
  ];

  // Four tabs: the main facts at a glance, the scores, the weather month by month, and what to know before going
  const INFO = [["overview", "Overview"], ["scores", "Scores"], ["weather", "Weather"], ["advice", "Advice"]];
  kids.push(h("div", { class: "seg four info-tabs", role: "tablist", "aria-label": `About ${c.name}`, "data-on": INFO.findIndex(([key]) => key === state.info) },
    INFO.map(([key, label]) => h("button", { type: "button", role: "tab", id: `info-${key}`, "aria-selected": String(state.info === key), "aria-controls": "info-body",
      text: label, onclick: () => { if (state.info !== key) { state.info = key; render(); } } }))));
  const body = [];

  const score = scoreOf(c), w = weatherOf(c.id);
  if (state.info === "overview") {
    body.push(glance(c));
    if (w) body.push(climate(w.m, c.name));

    const here = citiesIn(c);
    if (here.length) body.push(h("h2", { class: "section", text: "Cities" }), cityTags(here));

    if (c.parts.length) body.push(
      h("h2", { class: "section", text: "Explore by area" }),
      h("p", { class: "tags" }, c.parts.map((part) => h("button", { type: "button", class: "tag", text: part.name, onclick: () => select(part.id),
        onpointerenter: () => globe.light({ type: "country", id: part.id, lng: part.lng, lat: part.lat }), onpointerleave: () => globe.light(null) }))));
  } else if (state.info === "scores") {
    if (score) {
      const colour = scoreScale();
      body.push(h("div", { class: "rating" },
        h("div", { class: "rating-head" }, h("h2", { class: "section", text: "Our scores" }), scoreBadge(score, colour(score.overall)), h("span", { class: "muted", text: "out of 10" }),
          isChecked(c.id) && h("span", { class: "checked", title: "These scores have been checked by hand", text: "✓ Checked" })),
        bars(ratings.categories, score.parts, colour),
        score.flight && h("p", { class: "note budget-note",
          text: `Budget is the cost there (${score.there}/10) and the flights (${Math.round(score.flight.score)}/10) from ${score.flight.from}. Change where you fly from in Your account.` }),
        h("h2", { class: "section rating-sub", text: "Interests" }),
        bars(ratings.interests, score.likes, colour),
        h("p", { class: "note how-scores" }, h("a", { href: "scores/", text: "How the scores work" }))));
    } else body.push(h("p", { class: "empty", text: `There are no scores for ${c.name} yet.` }));
  } else if (state.info === "weather") {
    body.push(...weatherTab(c));
    const email = emailNote();
    if (email) body.push(email);
  } else {
    const rule = passportRule(c), advice = adviceLine(c), link = (href, text) => h("a", { href, target: "_blank", rel: "noopener", text });
    if (rule) body.push(h("h2", { class: "section", text: passport && !passport.who ? "Visa" : `On a ${passportName()} passport`.replace(/ a (?=[AEIO])/, " an ") }), h("p", { class: "note" }, h("b", { text: rule[1] }), `. ${rule[2]}. `,
      ...(passport ? ["From ", link("https://travelrequirements.info/data/", "TravelRequirements.info"), " (AXG Sp. z o.o., ", link("https://creativecommons.org/licenses/by/4.0/", "CC BY 4.0"), "), simplified by us"] : [`From GOV.UK, read on ${entryDate()}`]),
      ": rules change, so check with the embassy before you book. Not your passport? Change where you fly from in Your account."));
    if (advice) body.push(h("h2", { class: "section", text: "Before you go" }), advice);
    const laws = lgbtLines(c);
    if (laws) body.push(h("h2", { class: "section", text: "LGBT+ travellers" }), ...laws);

    body.push(
      h("h2", { class: "section", text: "Facts" }),
      h("dl", { class: "facts" }, facts.flatMap(([label, value]) => [h("dt", { text: label }), h("dd", { text: value })])));

    const booking = bookRow(partnerLinks(c));
    if (booking) body.push(h("h2", { class: "section", text: "Book it" }), booking);
  }

  kids.push(h("div", { id: "info-body", role: "tabpanel", "aria-labelledby": `info-${state.info}` }, ...body), credits());
  panel.replaceChildren(...kids.filter(Boolean));
  disclose(panel, panel.querySelector(".credits"));
  // A phone's sheet is as tall as the main facts need
  const facts6 = panel.querySelector(".glance");
  if (phone.matches && facts6) { filtersFit = facts6.offsetTop + facts6.offsetHeight + 14; if (snap === "half") setSnap("half"); }
}

// ---------- a place at a glance ----------

// What a UK passport needs (data/entry.json, from GOV.UK; scripts/check-entry.mjs says when a rule changes): [kind, what,
// more]. `only` has the places that share another country's advice page but not its rules. Null for the UK itself.
const adviceOf = (c) => c.advice ?? byId.get(c.within)?.advice;
const entryRule = (c) => entry.only[c.id] || entry.rules[adviceOf(c)] || null;
const entryDate = () => new Date(entry.checked).toLocaleDateString("en-GB", { day: "numeric", month: "long", year: "numeric", timeZone: "UTC" });
function againstBox(c) {
  const how = entry.against[adviceOf(c)];
  return how ? h("div", { class: "warning", role: "note" }, h("p", { class: "warning-title", text: `⚠ The UK advises against ${how === "all" ? "all" : "all but essential"} travel` }),
    h("p", null, h("a", { href: `https://www.gov.uk/foreign-travel-advice/${adviceOf(c)}`, target: "_blank", rel: "noopener", text: "Read why on GOV.UK" }), ". Travel insurance may not cover you.")) : null;
}

// The visitor's passport: its name, and what it needs to enter a place. A UK one's rules are GOV.UK's (data/entry.json);
// any other's come from data/visa/ (scripts/build-visas.mjs), fetched when the visitor's home says it's needed.
let passport = null; // { id, who, checked, to }
async function loadPassport() {
  const id = visitor.passportOf(byId.get(state.home));
  if (id === "GBR") { passport = null; return; }
  if (passport?.id === id) return;
  passport = { id, to: {} };
  try {
    const r = await fetch(`data/visa/${id}.json`);
    if (r.ok && passport?.id === id) { Object.assign(passport, await r.json()); if (state.selected && !state.city) render(); }
  } catch { /* the page says to check */ }
}
const passportRule = (c) => (passport ? visitor.rule(passport, passport.id, c) : entryRule(c));
const passportName = () => (passport ? passport.who : "UK");

// The things to know first, as tiles, with the bucket list among them
function glance(c) {
  const home = byId.get(state.home), score = scoreOf(c), top = activities[c.id] || [];
  const names = [...ratings.categories, ...ratings.interests], marks = score ? [...score.parts, ...(score.likes || [])].map((v, i) => [names[i], v]).filter(([, v], i) => v != null && i !== BUDGET) : [];
  const list = visitor.tiles({ c, rule: passportRule(c), who: passportName(), from: homeName(home), best: marks.length && visitor.bestAt(c.id, marks),
    trip: entry?.against?.[adviceOf(c)] !== "all" && visitor.journey(home, c, (byId.get(home.within) || home).region) });
  const kids = list.map(([, label, value, more, cls]) => h("div", { class: `gl${cls ? ` ${cls}` : ""}` }, h("dt", { text: label }), h("dd", null, h("b", { text: value }), more && h("span", { text: more }))));
  if (top.length) kids.splice(list.filter(([k]) => k === "visa" || k === "trip").length === 1 ? 2 : list.findIndex(([k]) => k !== "visa" && k !== "trip"), 0,
    h("div", { class: "gl bucket" }, h("dt", { text: "Bucket list" }), h("dd", null, h("ol", null, top.slice(0, 3).map((t) => h("li", { text: t }))))));
  return h("dl", { class: "glance" }, kids);
}

// The year's temperatures as lines (assets/climate.js)
function climate(months, name) {
  const NS = "http://www.w3.org/2000/svg", svg = document.createElementNS(NS, "svg");
  svg.setAttribute("viewBox", climateChart.box); svg.setAttribute("class", "climate"); svg.setAttribute("role", "img");
  svg.setAttribute("aria-label", `Average highs and lows in ${name}: ${months.map((m, i) => `${MONTHS[i]} ${m[0]}° and ${m[1]}°`).join(", ")}`);
  for (const [tag, attrs, text] of climateChart(months)) {
    const el = document.createElementNS(NS, tag);
    for (const [k, v] of Object.entries(attrs)) el.setAttribute(k, v);
    if (text) el.textContent = text;
    svg.append(el);
  }
  return h("figure", { class: "climate-box" }, h("figcaption", null, "Temperature, °C", h("span", { class: "cl-key", text: "Great weather" })), svg);
}

// "I've been here": a tick on the map and the place's card, kept in this browser. A state whose country is
// ticked shows as been, and is un-ticked with its country.
function beenButton(c) {
  const byCountry = !been.has(c.id) && hasBeen(c.id);
  const label = () => (hasBeen(c.id) ? "✓ Been here" : "I've been here");
  const btn = h("button", { type: "button", class: "been-btn", "aria-pressed": String(hasBeen(c.id)), text: label(),
    title: byCountry ? `Ticked as part of ${byId.get(c.within).name}` : "Kept in this browser only: a tick on the map for places you've been" });
  btn.addEventListener("click", () => {
    if (hasBeen(c.id)) { setBeen(c.id, false); if (byCountry) setBeen(c.within, false); }
    else setBeen(c.id, true);
    btn.setAttribute("aria-pressed", String(hasBeen(c.id)));
    btn.textContent = label();
    paint();
  });
  return btn;
}

// A city: its bucket list, and the country's other cities to go on to
function renderCity() {
  const city = cityById.get(state.city), c = city.country, on = byId.get(state.selected);
  const others = (cities[c.id] || []).filter((x) => x !== city);
  const body = [
    h("h2", { class: "section", text: "Bucket list" }),
    h("ol", { class: "top3" }, city.todo.slice(0, 3).map((t) => h("li", { text: t }))),
  ];
  if (others.length) body.push(h("h2", { class: "section", text: `More cities in ${c.name}` }), cityTags(others));
  const booking = bookRow(partnerLinks(c, city.name));
  if (booking) body.push(h("h2", { class: "section", text: "Book it" }), booking);
  panel.replaceChildren(
    h("div", { class: "panel-top" },
      h("button", { type: "button", class: "back", onclick: goBack }, icon("back"), on.name),
      shareButton(city.name)),
    h("div", { class: "dest-head" },
      h("span", { class: "flag big", text: c.flag, "aria-hidden": "true" }),
      h("div", null,
        h("h1", null, city.name),
        h("p", { class: "muted", text: on.id === c.id ? c.name : `${on.name}, ${c.name}` }))),
    ...body,
    credits());
  disclose(panel, panel.querySelector(".credits"));
}

// ---------- start ----------

// ---------- the address ----------

// The address carries the view, so a link opens the map as it was shared: the filters in words
// (#when=feb&for=beaches,budget&where=europe&temp=20-25) and the place on show (#c=JPN, &city=…). when=now and
// when=next mean this month and next, for links that stay right all year. Typing in the country box isn't kept.
const word = (s) => (s || "").trim().toLowerCase();
function addressFor() {
  if (state.view) return `#${state.view}`;
  const parts = [];
  if (state.selected) parts.push(`c=${state.selected}`);
  if (state.city) parts.push(`city=${state.city}`);
  if (state.region) parts.push(`where=${word(state.region)}`);
  if (state.month) parts.push(`when=${word(MONTHS[state.month - 1])}`);
  const fors = [...[...state.great].sort().map((i) => word(GREAT_LABELS[i])), ...[...state.likes].sort().map((i) => word(ratings.interests[i])), ...(state.lgbt ? ["lgbt"] : [])];
  if (fors.length) parts.push(`for=${fors.join(",")}`);
  if (state.temp) parts.push(`temp=${state.temp.join("-")}`);
  if (state.sort === "name") parts.push("sort=az");
  return parts.length ? `#${parts.join("&")}` : location.pathname + location.search;
}
function writeAddress() { history.replaceState(null, "", addressFor()); }

// Share: the link to what's on show, with the filters. Installed as an app there is no address bar to copy
// from, so this opens the phone's share sheet; where there is none, it copies the link
function shareButton(name) {
  const label = h("span", { text: "Share" });
  const button = h("button", { type: "button", class: "share", "aria-label": `Share ${name}` }, icon("share"), label);
  button.addEventListener("click", async () => {
    const url = new URL(addressFor(), location.href).href;
    if (navigator.share) {
      try { await navigator.share({ title: `${name} | The Corner World`, url }); } catch { /* closed without sharing */ }
      return;
    }
    try { await navigator.clipboard.writeText(url); label.textContent = "Link copied"; }
    catch { label.textContent = "Couldn't copy"; }
    setTimeout(() => { label.textContent = "Share"; }, 2000);
  });
  return button;
}

// Sets the filters from the address; anything it doesn't name is off
function readFilters(params) {
  state.region = Object.keys(REGIONS).find((r) => word(r) === word(params.get("where"))) || "";
  const when = word(params.get("when")), now = new Date().getMonth();
  state.month = when === "now" ? now + 1 : when === "next" ? (now + 1) % 12 + 1 : MONTHS.findIndex((m) => word(m) === when.slice(0, 3)) + 1;
  state.great.clear(); state.likes.clear(); state.temp = null; state.lgbt = false;
  for (const w of word(params.get("for")).split(",")) {
    const g = GREAT_LABELS.findIndex((x) => word(x) === w), l = ratings.interests.findIndex((x) => word(x) === w);
    if (g >= 0) state.great.add(g);
    if (l >= 0) state.likes.add(l);
    if (w === "hot") state.temp = [HOT, TEMP[1]]; // links from before the slider
    if (w === "lgbt") state.lgbt = true;
  }
  const range = /^(\d+)-(\d+)$/.exec(params.get("temp") || "")?.slice(1).map((n) => clamp(Number(n), ...TEMP));
  if (range && range[0] < range[1]) state.temp = tempRange(...range);
  state.sort = word(params.get("sort")) === "az" ? "name" : "score";
}

// Opens the view the address asks for: its filters, and the place, if any. True if it opened a place.
function openFromHash() {
  const params = new URLSearchParams(location.hash.slice(1));
  readFilters(params);
  const view = ["play", "been", "account"].find((v) => params.has(v));
  if (view) {
    if (params.get("account") === "failed") account.failed();
    if (view === "been") play.offer((params.get("been") || "").split(","));
    openView(view);
    return true;
  }
  if (state.view) setView(null);
  state.cameFrom = null;
  if (byId.has(params.get("c"))) {
    select(params.get("c"));
    if (cityById.has(params.get("city"))) selectCity(params.get("city"));
    return true;
  }
  state.selected = state.city = null;
  paint();
  render();
  return false;
}

function shortcuts() {
  addEventListener("keydown", (e) => {
    if (e.defaultPrevented || e.metaKey || e.ctrlKey || e.altKey || document.querySelector("dialog[open]")) return;
    const typing = /^(INPUT|SELECT|TEXTAREA)$/.test(e.target.tagName);
    if (e.key === "/" && !typing) {
      e.preventDefault();
      if (state.view) openView(null);
      if (state.selected) { state.selected = state.city = state.cameFrom = null; paint(); render(); }
      $("#search")?.focus();
    } else if (e.key === "Escape" && !typing && state.view) openView(null);
    else if (e.key === "Escape" && !typing && state.selected) goBack();
  });
}

async function start() {
  const load = (name) => fetch(`data/${name}.json`).then((r) => { if (!r.ok) throw new Error(`${name}: ${r.status}`); return r.json(); });
  let world;
  try {
    [world, countries, site, activities, cities, weather, ratings, warnings, lgbt, entry] = await Promise.all([load("world"), load("countries"), load("site"),
      load("activities").catch(() => ({})), load("cities").catch(() => ({})), load("weather").catch(() => ({})), load("ratings").catch(() => ratings),
      load("warnings").catch(() => ({})), load("lgbt").catch(() => lgbt), load("entry").catch(() => entry)]);
  } catch (err) {
    console.error(err);
    panel.replaceChildren(h("p", { class: "empty", text: "The map data didn't load. Check your connection and reload the page." }));
    document.body.classList.add("ready");
    return;
  }
  for (const c of countries) { c.features = []; c.parts = []; byId.set(c.id, c); }
  for (const c of countries) byId.get(c.within)?.parts.push(c); // a country's states
  state.home = guessHome();
  loadPassport();
  been = new Set((kept(BEEN_KEY) || []).filter((id) => byId.has(id)));
  takeQuiz(kept(QUIZ_KEY));
  for (const [id, list] of Object.entries(cities)) {
    if (!byId.has(id)) { delete cities[id]; continue; }
    for (const city of list) { city.id = `${id.toLowerCase()}-${slug(city.name)}`; city.country = byId.get(id); cityById.set(city.id, city); }
  }
  buildMap(world);
  const shared = {
    h, icon, state, byId, countries, panel, keep, kept, monthRanges, scoreScale, weatherOf, greatMonths, activities, ratings, REGIONS, globe,
    hasBeen, setBeen, beenButton, select, paint, open: openView,
    get been() { return been; },
    fly: (c, wide) => { const at = frameOf(c); globe.flyTo({ lng: at.lng, lat: at.lat, r: clamp(at.r * wide, 0.3, 1.3) }); },
    // On a phone: the whole sheet while typing, then as tall as the page needs, down to its last element
    raise: () => { if (phone.matches && snap !== "full") setSnap("full"); },
    fit: (last) => { if (phone.matches) { filtersFit = last.offsetTop + last.offsetHeight + 14; setSnap("half"); } },
    render,
    replaceBeen(places) { been = new Set([...places].filter((id) => byId.has(id))); keep(BEEN_KEY, [...been]); },
    about, twoEnds, tempSays, scoreOf, scoreBadge, warningOf,
    get features() { return state.features; },
    get play() { return play; },
    get account() { return account; },
  };
  account = createAccount(shared);
  play = createPlay(shared);
  account.check(); // asks our own server whether this browser is signed in
  paint();
  sheetDrag();
  setSnap("half", false);
  shortcuts();

  $("#theme-btn").addEventListener("click", () => window.cornerMenu.theme());
  addEventListener("themechange", () => globe.theme());
  matchMedia("(prefers-color-scheme: dark)").addEventListener("change", () => globe.theme());

  $("#hint").textContent = matchMedia("(pointer: coarse)").matches ? "Drag to spin · Pinch to zoom · Tap a country" : "Drag to spin · Scroll to zoom · Click a country";
  document.body.classList.add("ready");
  // A link pasted into the same tab changes only the address, so the view follows it
  addEventListener("hashchange", () => { if (location.hash !== addressFor()) openFromHash(); });
  if (openFromHash()) return;
  // No place asked for: the globe arrives (over the part of the world chosen, if any) and turns slowly until touched
  if (state.region) { if (await globe.arrive(REGIONS[state.region])) globe.flyTo(REGIONS[state.region]); }
  else if (await globe.arrive({ lng: 12, lat: 22 })) globe.spin(true);
}

start();
})();
