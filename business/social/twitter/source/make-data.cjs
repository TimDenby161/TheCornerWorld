// Rebuilds scores.js and world.js for the post graphics from the site's current data.
// Run: node business/social/twitter/source/make-data.cjs
const fs = require("fs"), path = require("path");
const D = path.join(__dirname, "../../../../docs/data/");
const read = (n) => JSON.parse(fs.readFileSync(D + n + ".json", "utf8"));
const countries = read("countries"), ratings = read("ratings"), todo = read("activities");
let warnings = {}; try { warnings = read("warnings"); } catch {}
const SAFETY = ratings.categories.indexOf("Safety");
const S = {};
for (const c of countries) {
  const s = ratings.scores[c.id] || (c.within && ratings.scores[c.within]);
  if (!s) continue;   // a country drawn as its regions has no key of its own: listed under its id
  const w = warnings[c.id] || (c.within && !ratings.scores[c.id] && warnings[c.within]);
  const scores = [...s]; if (w && w.safety < scores[SAFETY]) scores[SAFETY] = w.safety;
  S[c.key || c.id] = { id: c.id, n: c.name, f: c.flag, a: c.area, s: scores, lat: c.lat, lng: c.lng, r: c.region, sr: c.subregion, todo: (todo[c.id] || todo[c.within] || []).slice(0, 3), ...(c.within ? { alias: 1, w: c.within } : {}) };
}
fs.writeFileSync(path.join(__dirname, "scores.js"), "const SCORES=" + JSON.stringify(S) + ";\n");
fs.writeFileSync(path.join(__dirname, "world.js"), "const WORLD=" + fs.readFileSync(D + "world.json", "utf8") + ";\n");
console.log(Object.keys(S).length, "places");
