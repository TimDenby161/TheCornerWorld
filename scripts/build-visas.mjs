// What each passport needs to enter each country: docs/data/visa/<country>.json, one small file per passport, which the
// site loads for a visitor who isn't from the UK. (A UK passport's rules are in docs/data/entry.json, from GOV.UK.)
// The rules come from TravelRequirements.info's Entry Requirements Dataset (CC BY 4.0, credited on the site). Each is
// checked against a second list, a copy of Passport Index, and a rule the two don't share is written as "check": the site
// then tells the visitor to look it up. Nothing is published from the second list. Run with `npm run build:visas`.
import { readFileSync, writeFileSync, rmSync, mkdirSync } from "node:fs";

const SOURCE = "https://travelrequirements.info/data/", SECOND = "https://raw.githubusercontent.com/imorte/passport-index-data/main/passport-index-tidy-iso";
const get = async (url) => { const r = await fetch(url); if (!r.ok) throw new Error(`${url}: ${r.status}`); return r.text(); };
function rows(text) { // CSV, with quoted fields
  const out = [[""]];
  let quoted = false;
  for (let i = 0; i < text.length; i++) {
    const ch = text[i], row = out.at(-1);
    if (quoted) { if (ch !== '"') row[row.length - 1] += ch; else if (text[i + 1] === '"') { row[row.length - 1] += '"'; i++; } else quoted = false; }
    else if (ch === '"') quoted = true;
    else if (ch === ",") row.push("");
    else if (ch === "\n") out.push([""]);
    else if (ch !== "\r") row[row.length - 1] += ch;
  }
  const [head, ...rest] = out.filter((r) => r.length > 1);
  return rest.map((r) => Object.fromEntries(head.map((k, i) => [k, r[i]])));
}

const [matrix, passports, two, three] = await Promise.all([get(`${SOURCE}visa-matrix.csv`), get(`${SOURCE}passports.json`), get(`${SECOND}2.csv`), get(`${SECOND}3.csv`)]);
const site = { XKX: "UNK" }; // the site's own code for Kosovo
const code = new Map(), other = new Map(), a = rows(two), b = rows(three);
if (a.length !== b.length) throw new Error("The second list's two files don't match");
a.forEach((r, i) => { for (const k of ["Passport", "Destination"]) code.set(r[k], site[b[i][k]] || b[i][k]); other.set(`${r.Passport} ${r.Destination}`, r.Requirement); });

const FIRST_KIND = { "freedom-of-movement": "move", "visa-free": "free", "visa-on-arrival": "arrival", eta: "eta", evisa: "evisa", "embassy-visa": "visa", "visa-required": "visa", "travel-permit": "visa", banned: "no" };
const secondKind = (v) => (/^\d+$/.test(v) || v === "visa free" ? "free" : { "visa on arrival": "arrival", eta: "eta", "e-visa": "evisa", "visa required": "visa", "no admission": "no" }[v]);
// The rule both lists support, as a word visitor.js puts into a sentence
function agreed(p, q) {
  if (!p || !q) return "check";
  if (p === q || (p === "move" && q === "free")) return p;
  const pair = [p, q].sort().join(" ");
  return { "arrival free": "either", "arrival move": "either", "eta evisa": "online", "evisa visa": "visa", "arrival evisa": "needed" }[pair] || "check";
}

const files = new Map();
let latest = "";
for (const r of rows(matrix)) {
  const from = code.get(r.passport_code), to = code.get(r.destination_iso2);
  if (!from || !to || from === to || from === "GBR") continue;
  const kind = agreed(FIRST_KIND[r.requirement], secondKind(other.get(`${r.passport_code} ${r.destination_iso2}`) || ""));
  if (r.source_last_verified > latest) latest = r.source_last_verified;
  if (!files.has(from)) files.set(from, { code: r.passport_code, to: {} });
  const days = ["free", "arrival", "either"].includes(kind) && r.max_stay_days ? ` ${r.max_stay_days}${r.stay_window_basis === "rolling" ? ` ${r.stay_window_days}` : ""}` : "";
  files.get(from).to[to] = kind + days;
}
if (files.size < 190) throw new Error(`Only ${files.size} passports: the source has changed`);
const who = new Map(JSON.parse(passports).passports.map((p) => [p.code, p.demonym.replace(/ citizens$/, "")]));

const out = new URL("../docs/data/visa/", import.meta.url);
rmSync(out, { recursive: true, force: true });
mkdirSync(out, { recursive: true });
for (const [id, { code: c, to }] of files) writeFileSync(new URL(`${id}.json`, out), `${JSON.stringify({ who: who.get(c), checked: latest, to: Object.fromEntries(Object.entries(to).sort()) })}\n`);

const all = [...files.values()].flatMap((f) => Object.values(f.to)), unsure = all.filter((v) => v === "check").length;
console.log(`${files.size} passports, ${all.length} rules, ${unsure} (${Math.round(unsure / all.length * 100)}%) left as "check". Newest check: ${latest}.`);
