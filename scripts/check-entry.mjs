// UK passport entry rules: docs/data/entry.json, one short line for each GOV.UK travel advice page (the `advice`
// in countries.json), written by hand from the page's "Visa requirements". This script reads GOV.UK again and says
// which pages have changed since, so those lines can be read again and corrected.
//
//   npm run check:entry             which visa rules or "advises against" lists have changed
//   npm run check:entry -- --keep   the same, then remember GOV.UK as it is now (after correcting entry.json)
//
// GOV.UK's text is under the Open Government Licence v3.0. The fingerprints are in scripts/entry-source.json.
import { readFileSync, writeFileSync } from "node:fs";
import { createHash } from "node:crypto";

const at = (path) => new URL(`../${path}`, import.meta.url);
const read = (path, otherwise) => { try { return JSON.parse(readFileSync(at(path), "utf8")); } catch { return otherwise; } };
const entry = read("docs/data/entry.json"), was = read("scripts/entry-source.json", {}), now = {};
const slugs = [...new Set(read("docs/data/countries.json").map((c) => c.advice).filter(Boolean))].sort();
const text = (html) => html.replace(/<[^>]+>/g, " ").replace(/&nbsp;/g, " ").replace(/\s+/g, " ").trim();
const failed = [], against = {};

async function page(slug, hops = 0) {
  const r = await fetch(`https://www.gov.uk/api/content/foreign-travel-advice/${slug}`);
  if (!r.ok) throw new Error(String(r.status));
  const j = await r.json(), moved = j.redirects?.find((x) => x.path.endsWith(`/${slug}`));
  return moved && hops < 3 ? page(moved.destination.split("/").pop(), hops + 1) : j;
}

const queue = [...slugs];
await Promise.all(Array.from({ length: 6 }, async () => {
  while (queue.length) {
    const slug = queue.shift();
    try {
      const { details } = await page(slug);
      const body = details.parts.find((p) => /entry/.test(p.slug)).body;
      const visa = body.split(/(?=<h2)/).filter((s) => /visa|permit|travel authori/i.test(s.slice(0, 140))).map(text).join(" ") || text(body);
      now[slug] = createHash("sha256").update(visa).digest("hex").slice(0, 16);
      const whole = (details.alert_status || []).find((a) => /whole_country/.test(a));
      if (whole) against[slug] = /but_essential/.test(whole) ? "essential" : "all";
    } catch (err) { failed.push(`${slug} (${err.message})`); }
  }
}));

const missing = slugs.filter((s) => !entry.rules[s]);
const changed = slugs.filter((s) => now[s] && was[s] && now[s] !== was[s]);
const moved = [...new Set([...Object.keys(against), ...Object.keys(entry.against)])].filter((s) => !failed.some((f) => f.startsWith(`${s} `)) && against[s] !== entry.against[s]);
if (missing.length) console.log(`No line in entry.json: ${missing.join(", ")}`);
if (failed.length) console.log(`Couldn't read: ${failed.join(", ")}`);
for (const s of changed) console.log(`CHANGED  https://www.gov.uk/foreign-travel-advice/${s}/entry-requirements   now says: ${JSON.stringify(entry.rules[s])}`);
for (const s of moved) console.log(`ADVICE   ${s}: entry.json has "${entry.against[s] || "nothing"}", GOV.UK has "${against[s] || "nothing"}"`);
if (!changed.length && !moved.length && !missing.length) console.log(`Entry rules match GOV.UK as last read (${slugs.length - failed.length} pages).`);
if (process.argv.includes("--keep")) {
  writeFileSync(at("scripts/entry-source.json"), `${JSON.stringify(Object.fromEntries(slugs.filter((s) => now[s] || was[s]).map((s) => [s, now[s] || was[s]])), null, 1)}\n`);
  console.log("Remembered. Set `checked` in docs/data/entry.json to today.");
}
