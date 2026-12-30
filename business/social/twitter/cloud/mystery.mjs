// Writes today's mystery country post for X, from the game's own code and data, so its number and clue always match
// the site. It never names today's country; yesterday's is given at the end.
//
//   node mystery.mjs <out.json> [HH:MM]     a set file for buffer_post.py, at 08:00 UK today unless told otherwise
//   node mystery.mjs --picture <out.png>    the post's picture: the live game on a phone after one wrong guess (below)
//   node mystery.mjs --avoid                today's and tomorrow's country ids, for keeping other posts off them
//   node mystery.mjs --show 2026-12-25      prints the post for a day
import { spawnSync } from "node:child_process";
import { existsSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { runInNewContext } from "node:vm";

const docs = new URL("../../../../docs/", import.meta.url), read = (f) => readFileSync(new URL(f, docs), "utf8"), json = (n) => JSON.parse(read(`data/${n}.json`));
const window = {};
runInNewContext(read("assets/play.js"), { window });
const { POOL, FIRST_DAY, answerFor, cluesFor } = window.createPlay.rules;
const byId = new Map(json("countries").map((c) => [c.id, c])), pool = POOL.filter((id) => byId.has(id));
const weather = json("weather"), app = { ratings: json("ratings"), activities: json("activities"), weatherOf: (id) => weather[id], greatMonths: () => [], monthRanges: () => "" };

const ukToday = () => new Date().toLocaleDateString("en-CA", { timeZone: "Europe/London" }); // 2026-12-24
const dayOf = (date) => Date.parse(`${date}T00:00:00Z`) / 864e5;

export function words(date) {
  const day = dayOf(date), no = day - FIRST_DAY + 1;
  const clue = Object.fromEntries(cluesFor(byId.get(answerFor(day, pool)), app).slice(0, 2));
  const best = clue["Best for"].replace(/, ([^,]+)$/, " and $1");
  const asks = ["Can you guess today's mystery country?", "Guess the country in six tries.", "One country a day. Can you work it out?", "Can you name this country from its clues?", "Today's mystery country: can you get it in six?"]; // the first line says it is a game (owner, 2026-12-29)
  const was = no > 1 && byId.get(answerFor(day - 1, pool));
  return [
    asks[no % asks.length],
    `Clues: best for ${best}${clue.Weather ? `, ${clue.Weather}` : ""}.`,
    `No. ${no}. Each guess tells you how far off you are. Free to play:\nthecornerworld.com/#play`,
    was && `Yesterday's was ${was.name} ${was.flag}`,
  ].filter(Boolean).join("\n\n");
}

// ---------- the picture ----------

// One real wrong guess, made on the live game, shows what a guess tells you: how far off, and which way. That also narrows
// the answer down, so:
// - one guess, never two: two distances cross at one place, and a second guess brings out a third clue the words don't give
// - far away (5,000 km or more), from a country everyone knows
// - only when at least FITS possible answers lie that way at about that distance (750 km either side, closer than anyone
//   judges by eye). The guess with the most is used. With none that vague, the picture shows the game before any guess
const GUESSES = "BRA AUS JPN USA ZAF IND ARG NZL MEX CAN THA CHN FRA ESP ITA GBR EGY KEN".split(" "), FAR = 5000, FITS = 8;
function between(a, b) { // the same sums as hint() in play.js, without d3
  const rad = Math.PI / 180, dl = (b.lng - a.lng) * rad, p1 = a.lat * rad, p2 = b.lat * rad;
  const km = 2 * 6371 * Math.asin(Math.sqrt(Math.sin((p2 - p1) / 2) ** 2 + Math.cos(p1) * Math.cos(p2) * Math.sin(dl / 2) ** 2));
  const bearing = Math.atan2(Math.sin(dl) * Math.cos(p2), Math.cos(p1) * Math.sin(p2) - Math.sin(p1) * Math.cos(p2) * Math.cos(dl)) / rad;
  return { km, way: Math.round((bearing + 360) / 45) % 8 };
}
export function guessFor(date) {
  const answer = answerFor(dayOf(date), pool);
  if (!weather[answer]?.m) return null; // the second clue would be a thing to do, which the words don't give
  return GUESSES.filter((id) => id !== answer).map((id) => {
    const from = byId.get(id), real = between(from, byId.get(answer));
    const fits = pool.filter((p) => { const x = between(from, byId.get(p)); return p !== id && x.way === real.way && Math.abs(x.km - real.km) <= 750; }).length;
    return { id, km: real.km, fits };
  }).filter((g) => g.km >= FAR && g.fits >= FITS).sort((a, b) => b.fits - a.fits)[0] || null;
}

function picture(out) {
  const date = ukToday(), no = dayOf(date) - FIRST_DAY + 1, answer = byId.get(answerFor(dayOf(date), pool)), guess = guessFor(date), name = guess && byId.get(guess.id).name;
  // The clues the words give, as their cards read. The site carries on without its scores or weather if they don't load, and
  // then shows a later, plainer clue in their place
  const clues = cluesFor(answer, app).slice(0, 2).map(([key, text, card]) => (card ? card.title : `${key}${text}`).toLowerCase());
  const url = process.env.PLAY_URL || "https://thecornerworld.com/#play"; // PLAY_URL: a local copy, for testing
  const shot = (...args) => {
    rmSync(out, { force: true }); // never leave another day's picture behind
    const run = spawnSync(process.execPath, [fileURLToPath(new URL("shot.mjs", import.meta.url)), url, out, ...args], { timeout: 120e3, encoding: "utf8" });
    if (run.status === 0 && existsSync(out)) return true;
    rmSync(out, { force: true });
    console.error(`No picture: ${(run.stderr || run.error?.message || "it took too long").trim().split("\n").slice(-3).join(" ")}`);
    return false;
  };
  // Type the name and tap the suggestion, as a player does, then give the globe time to turn to it
  const play = `(async () => {
    const field = document.querySelector("#guess"); if (!field) return false;
    field.value = ${JSON.stringify(name)}; field.dispatchEvent(new Event("input", { bubbles: true }));
    const pick = [...document.querySelectorAll(".picks .pick")].find((b) => b.textContent.trim().endsWith(${JSON.stringify(` ${name}`)})); if (!pick) return false;
    pick.click(); await new Promise((r) => setTimeout(r, 3500)); return true; })()`;
  // Today's game, still open, nothing cut off, and nothing that names the answer. It never prints the answer
  const check = (guessed) => `(() => {
    const text = document.body.innerText, said = (name) => new RegExp("(?<!\\\\p{L})" + name + "(?!\\\\p{L})", "iu").test(text), all = (q) => [...document.querySelectorAll(q)], rows = all(".guesses .guess");
    if (!/Mystery country/.test(text) || !all(".run").some((e) => e.textContent.trim() === "No. ${no}")) return "not today's game";
    if (document.querySelector(".answer") || ${JSON.stringify([answer.name, answer.capital].filter(Boolean).map((s) => s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")))}.some(said)) return "it gives the answer away";
    if (rows.length !== ${guessed ? 1 : 0} || all(".clues .clue").length !== ${guessed ? 2 : 1}) return "the wrong number of guesses or clues";
    if (!${JSON.stringify(clues.slice(0, guessed ? 2 : 1))}.every((c, i) => all(".clues .clue")[i].textContent.toLowerCase().includes(c))) return "not the clues the words give";
    ${guessed ? `if (!rows[0].textContent.includes(${JSON.stringify(name)}) || !/\\d km/.test(rows[0].textContent)) return "the guess has no distance";` : ""}
    if (all(".play-head, .clue, .search.find, .guess").some((e) => { const b = e.getBoundingClientRect(); return b.top < 0 || b.bottom > innerHeight || b.left < 0 || b.right > innerWidth; })) return "part of the game is off the screen";
    return "ok"; })()`;
  const phone = () => shot("phone", "--size=400x500", ...(guess ? [`--do=${play}`] : []), `--check=${check(Boolean(guess))}`);
  if (phone() || phone()) return console.log(`${out}: the game on a phone, ${guess ? `after one wrong guess (${name}; ${guess.fits} possible answers fit it)` : "before any guess (every guess would say too much today)"}`);
  if (shot("desktop", `--check=${check(false)}`)) return console.log(`${out}: the desktop page, as before, because the phone picture failed`);
  process.exitCode = 1;
}

const [first, second] = process.argv.slice(2);
if (first === "--avoid") console.log([0, 1].map((n) => answerFor(dayOf(ukToday()) + n, pool)).join(" "));
else if (first === "--picture") { if (!second) throw new Error("--picture needs a file to write"); picture(second); }
else if (first === "--show") console.log(words(second || ukToday()));
else if (first) {
  const at = second || "08:00";
  if (!/^\d\d:\d\d$/.test(at)) throw new Error("the time is HH:MM");
  writeFileSync(first, JSON.stringify([{ at: `${ukToday()} ${at}`, words: words(ukToday()), card: "mystery.png" }], null, 1));
  console.log(`Written: today's post for ${at} UK`);
}
