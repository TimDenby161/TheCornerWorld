// Writes docs/data/lgbt.json: the laws for LGBT+ people in each country, for the map's "LGBT+ friendly" filter
// and the "LGBT+ travellers" lines on a place's Travel advice tab.
//
// Source: Velasco, Kristopher. 2026. "LGBTI National Policy Dataset, Version 3.0."
// https://doi.org/10.17605/OSF.IO/WTA9P, under CC BY 4.0 (https://creativecommons.org/licenses/by/4.0/),
// which allows reuse, commercial too, with credit. Changed: only the latest year, and only the laws below,
// each reduced to in force or not (in force for at least half the population).
//
// Download LGBTI_Policy_Data_Long.csv from the project's files (osf.io/wta9p), then:
//   node scripts/build-lgbt.mjs path/to/LGBTI_Policy_Data_Long.csv
//
// Each country gets a few letters:
//   m  same-sex couples can marry          c  they can register a civil union or partnership, not marry
//   x  same-sex acts are a crime           d  they can carry the death penalty
//   p  a "propaganda" or public-morality law aimed at LGBT+ people
//   s  the law restricts LGBT+ groups
// "LGBT+ friendly" (in assets/app.js) is m or c with none of x, d, p, s.
import { readFileSync, writeFileSync } from "node:fs";
import { join, dirname } from "node:path";
import { fileURLToPath } from "node:url";

const root = join(dirname(fileURLToPath(import.meta.url)), "..");
const file = process.argv[2];
if (!file) { console.error("Usage: node scripts/build-lgbt.mjs path/to/LGBTI_Policy_Data_Long.csv"); process.exit(1); }

const LETTERS = {
  "Marriage Equality|Legal": "m", "Civil Unions|Legal": "c", "Same-Sex Acts|Illegal": "x", "Death Penalty|Legal": "d",
  "Morality/Propaganda|Legal": "p", "LGBTQ+ Civil Society Restrictions|Legal": "s",
};
// The dataset's codes that differ from the map's
const IDS = { XKX: "UNK" };

// A CSV reader that copes with commas and line breaks inside quotes (the citations have both)
function* rows(text) {
  let row = [], field = "", quoted = false;
  for (let i = 0; i < text.length; i++) {
    const ch = text[i];
    if (quoted) {
      if (ch === '"') { if (text[i + 1] === '"') { field += '"'; i++; } else quoted = false; }
      else field += ch;
    } else if (ch === '"') quoted = true;
    else if (ch === ",") { row.push(field); field = ""; }
    else if (ch === "\n" || ch === "\r") {
      if (ch === "\r" && text[i + 1] === "\n") i++;
      row.push(field); field = ""; yield row; row = [];
    } else field += ch;
  }
  if (field || row.length) { row.push(field); yield row; }
}

const it = rows(readFileSync(file, "utf8").replace(/^﻿/, ""));
const head = it.next().value, col = Object.fromEntries(head.map((name, i) => [name, i]));
for (const need of ["ISO", "Year", "Law", "Status", "Proportion"]) if (!(need in col)) throw new Error(`${file} has no ${need} column`);

// Only the latest year is kept, so the file (about 370,000 rows) is read once without holding it all
let year = 0, share = new Map(); // "ISO|letter" -> the largest share of the population covered, in `year`
for (const r of it) {
  if (r.length < head.length) continue;
  const y = +r[col.Year] || 0;
  if (y < year) continue;
  if (y > year) { year = y; share = new Map(); }
  const letter = LETTERS[`${r[col.Law]}|${r[col.Status]}`], iso = r[col.ISO];
  if (!letter) { if (!share.has(`${iso}|`)) share.set(`${iso}|`, 0); continue; }
  const key = `${iso}|${letter}`;
  share.set(key, Math.max(share.get(key) || 0, +r[col.Proportion] || 0));
}

const known = new Set(JSON.parse(readFileSync(join(root, "docs/data/countries.json"), "utf8")).map((c) => c.id));
const laws = {}, missing = [];
for (const iso of [...new Set([...share.keys()].map((k) => k.split("|")[0]))].sort()) {
  const id = IDS[iso] || iso;
  if (!known.has(id)) { missing.push(iso); continue; }
  let letters = Object.values(LETTERS).filter((l) => (share.get(`${iso}|${l}`) || 0) >= 0.5).join("");
  if (letters.includes("m")) letters = letters.replace("c", ""); // marriage says it all
  laws[id] = letters;
}

const out = {
  source: "Velasco, Kristopher. 2026. \"LGBTI National Policy Dataset, Version 3.0.\"",
  url: "https://doi.org/10.17605/OSF.IO/WTA9P",
  licence: "CC BY 4.0",
  licenceUrl: "https://creativecommons.org/licenses/by/4.0/",
  changes: "Only the latest year, and only marriage, civil unions, criminal laws, the death penalty, propaganda laws and restrictions on LGBT+ groups, each counted as in force where it covers at least half the population.",
  year,
  laws,
};
writeFileSync(join(root, "docs/data/lgbt.json"), JSON.stringify(out, null, 1) + "\n");
const friendly = Object.values(laws).filter((l) => /[mc]/.test(l) && !/[xdps]/.test(l)).length;
console.log(`docs/data/lgbt.json: ${Object.keys(laws).length} countries, laws in force in ${year}, ${friendly} LGBT+ friendly.${missing.length ? ` Not on the map: ${missing.join(", ")}.` : ""}`);
