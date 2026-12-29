// Writes today's mystery country post for X, from the game's own code and data, so its number and clue always match
// the site. It never names today's country; yesterday's is given at the end.
//
//   node mystery.mjs <out.json> [HH:MM]     a set file for buffer_post.py, at 08:00 UK today unless told otherwise
//   node mystery.mjs --avoid                today's and tomorrow's country ids, for keeping other posts off them
//   node mystery.mjs --show 2026-12-25      prints the post for a day
import { readFileSync, writeFileSync } from "node:fs";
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

const [first, second] = process.argv.slice(2);
if (first === "--avoid") console.log([0, 1].map((n) => answerFor(dayOf(ukToday()) + n, pool)).join(" "));
else if (first === "--show") console.log(words(second || ukToday()));
else if (first) {
  const at = second || "08:00";
  if (!/^\d\d:\d\d$/.test(at)) throw new Error("the time is HH:MM");
  writeFileSync(first, JSON.stringify([{ at: `${ukToday()} ${at}`, words: words(ukToday()), card: "mystery.png" }], null, 1));
  console.log(`Written: today's post for ${at} UK`);
}
