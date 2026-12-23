// A small map of a place, as SVG text, for its page (scripts/build-pages.mjs): the place in colour, its neighbours in
// grey and its main cities named. Drawn from the same shapes as the globe (docs/data/world.json) with the site's own
// copies of D3 and topojson, so it needs no `npm install`. The colours are the pm- classes in docs/assets/styles.css.
import { readFileSync } from "node:fs";
import { runInThisContext } from "node:vm";

const docs = new URL("../docs/", import.meta.url);
for (const lib of ["d3.min.js", "topojson-client.min.js"]) runInThisContext(readFileSync(new URL(`assets/lib/${lib}`, docs), "utf8"));
const { d3, topojson } = globalThis;
const world = JSON.parse(readFileSync(new URL("data/world.json", docs), "utf8"));
const features = topojson.feature(world, world.objects.countries).features;
const keyOf = (f) => f.id ?? f.properties.name;
const pieces = features.flatMap((f) => (f.geometry.type === "MultiPolygon" ? f.geometry.coordinates : [f.geometry.coordinates]).map((coordinates) => {
  const shape = { type: "Polygon", coordinates }, area = d3.geoArea(shape), middle = d3.geoCentroid(shape);
  return { key: keyOf(f), shape, area, middle, r: Math.max(...coordinates[0].map((p) => d3.geoDistance(middle, p))) };
})).filter((p) => p.area < Math.PI);
const byKey = d3.group(pieces, (p) => p.key);

// The land to frame: the largest piece and the islands near it, as frameOf in docs/assets/app.js
function groupOf(own) {
  const main = own.reduce((a, b) => (b.area > a.area ? b : a)), reach = Math.max(800 / 6371, main.r * 1.5), group = [main];
  for (let grew = true; grew;) {
    grew = false;
    for (const x of own) {
      if (group.includes(x) || x.area < main.area * 0.01) continue;
      if (group.some((g) => d3.geoDistance(g.middle, x.middle) - g.r - x.r < reach)) { group.push(x); grew = true; }
    }
  }
  return group;
}

const W = 560, H = 340, PAD = 18; // the shape of .place-pic in styles.css, or the edges are cut off
// Writes a path in whole pixels, leaving out points too close together to see and islands too small to draw
function pen(near, least) {
  let out = "", ring = [];
  const flush = () => {
    const xs = ring.map((p) => p[0]), ys = ring.map((p) => p[1]);
    if (ring.length > 2 && Math.max(Math.max(...xs) - Math.min(...xs), Math.max(...ys) - Math.min(...ys)) >= least) out += `M${ring.map((p) => p.join(" ")).join("L")}Z`;
    ring = [];
  };
  const add = (x, y) => { const p = [Math.round(x * 2) / 2, Math.round(y * 2) / 2], q = ring.at(-1); if (!q || Math.hypot(p[0] - q[0], p[1] - q[1]) >= near) ring.push(p); };
  return { moveTo(x, y) { flush(); add(x, y); }, lineTo: add, closePath: flush, arc() {}, beginPath() {}, result: () => { flush(); return out; } };
}

const esc = (s) => String(s).replace(/[&<>"]/g, (ch) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[ch]);

export function placeMap(c, countries, cities) {
  const keys = new Set([c.key, ...countries.filter((p) => p.within === c.id).map((p) => p.key)].filter(Boolean));
  const own = [...keys].flatMap((k) => byKey.get(k) || []);
  const group = own.length ? groupOf(own) : [];
  // The USA is framed on the lower 48, or Alaska would pull the view over the North Pacific
  const frame = c.id === "USA" ? { type: "MultiPoint", coordinates: [[-124, 48], [-67, 45], [-117, 32.5], [-81, 25], [-97, 26], [-95, 49]] }
    : c.id === "KIR" ? null // its atolls are spread across the Pacific: show the capital
    : group.length ? { type: "MultiPolygon", coordinates: group.map((g) => g.shape.coordinates) } : null;
  const middle = frame ? d3.geoCentroid(frame) : [c.lng, c.lat];
  const projection = d3.geoAzimuthalEqualArea().rotate([-middle[0], -middle[1]]).translate([W / 2, H / 2]);
  const closest = 2600; // the furthest it zooms in, so a tiny island still has some sea or a neighbour round it
  if (frame) {
    projection.fitExtent([[PAD, PAD], [W - PAD, H - PAD]], frame);
    if (projection.scale() > closest * 3) projection.scale(closest * 3).translate([W / 2, H / 2]);
  } else projection.scale(closest);
  projection.clipExtent([[-6, -6], [W + 6, H + 6]]);
  const reach = Math.hypot(W, H) / 2 / projection.scale() * 1.25;
  const draw = (list, near, least) => { const context = pen(near, least), path = d3.geoPath(projection, context); for (const p of list) path(p.shape); return context.result(); };
  const others = pieces.filter((p) => !keys.has(p.key) && d3.geoDistance(p.middle, middle) - p.r < reach);
  const mine = own.filter((p) => d3.geoDistance(p.middle, middle) - p.r < reach);
  const land = draw(others, 2.2, 3), here = draw(mine, 1.3, 1.2);

  // Cities, the first ones listed getting their names first; a name goes where it has room, or not at all
  const taken = [], out = [];
  const inside = (city) => !c.within || own.some((p) => d3.geoContains(p.shape, [city.lng, city.lat]));
  const clear = (b) => b[0] > 4 && b[2] < W - 4 && b[1] > 4 && b[3] < H - 4 && !taken.some((t) => b[0] < t[2] && b[2] > t[0] && b[1] < t[3] && b[3] > t[1]);
  const spots = (cities[c.id] || cities[c.within] || []).filter(inside).map((city) => ({ name: city.name, at: projection([city.lng, city.lat]) }))
    .filter(({ at }) => at && at[0] > 0 && at[0] < W && at[1] > 0 && at[1] < H);
  if (!spots.length && here.length < 260) spots.push({ name: c.capital || c.town || c.name, at: projection([c.lng, c.lat]) });
  // No city to name: the place's own name, across its middle if it fits there and under it if not
  if (!spots.length) {
    const [[x0, y0], [x1, y1]] = frame ? d3.geoPath(projection).bounds(frame) : [[W / 2, H / 2], [W / 2, H / 2]], w = c.name.length * 7.4 + 8;
    const [x, y] = frame ? d3.geoPath(projection).centroid(frame) : [W / 2, H / 2], fits = x1 - x0 > w * 1.15 && y1 - y0 > 40;
    out.push(`<text x="${Math.round(Math.max(w / 2, Math.min(W - w / 2, x)))}" y="${Math.round(fits ? y + 5 : Math.min(H - 12, y1 + 18))}" text-anchor="middle">${esc(c.name)}</text>`);
  }
  for (const { at } of spots) taken.push([at[0] - 5, at[1] - 5, at[0] + 5, at[1] + 5]);
  for (const { name, at: [x, y] } of spots) {
    const w = name.length * 7.4 + 4;
    const choice = [[x + 9, y + 5, "start", [x + 8, y - 8, x + 8 + w, y + 9]], [x - 9, y + 5, "end", [x - 8 - w, y - 8, x - 8, y + 9]],
      [x, y - 10, "middle", [x - w / 2, y - 23, x + w / 2, y - 7]], [x, y + 20, "middle", [x - w / 2, y + 7, x + w / 2, y + 24]]].find(([, , , b]) => clear(b));
    out.push(`<circle cx="${Math.round(x)}" cy="${Math.round(y)}" r="4"/>`);
    if (choice) { taken.push(choice[3]); out.push(`<text x="${Math.round(choice[0])}" y="${Math.round(choice[1])}" text-anchor="${choice[2]}">${esc(name)}</text>`); }
  }
  return `<svg class="place-map" viewBox="0 0 ${W} ${H}" preserveAspectRatio="xMidYMid slice" role="img" aria-label="Map of ${esc(c.name)}"><path class="pm-land" d="${land}"/><path class="pm-here" d="${here}"/>${out.join("")}</svg>`;
}
