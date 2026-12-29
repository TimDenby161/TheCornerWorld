// Best places (docs/places/): the first 24 countries, narrowed by part of the world or by typing a name. Regions and
// islands only come up when something is typed: their name, their island group ("Canaries") or a part of the world. The list itself is in the page, written by scripts/build-pages.mjs.
(() => {
"use strict";
const list = document.querySelector("#best"), find = document.querySelector("#best-find"), chips = document.querySelector("#best-where"), all = document.querySelector("#best-all"), note = document.querySelector("#best-note"), count = document.querySelector("#best-count");
const plain = (s) => s.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase();
const rows = [...list.children].map((li) => ({ li, where: li.dataset.where, area: "area" in li.dataset, names: [li.querySelector("b").textContent, ...(li.dataset.group || "").split("|")].filter(Boolean).map(plain), world: plain(li.dataset.where), part: plain(li.dataset.part || "") }));
// As in matches() in app.js
const typed = (r, q) => r.names.some((n) => n.split(/[\s-]+/).some((w) => w.startsWith(q)) || n.startsWith(q)) || (q.length > 3 && r.world.startsWith(q)) || r.part === q;
const FIRST = 24;
let where = "", open = false;
function show() {
  const q = plain(find.value.trim());
  const fits = rows.filter((r) => (!where || r.where === where) && (q ? typed(r, q) : !r.area));
  const on = new Set(open || q ? fits : fits.slice(0, FIRST));
  for (const r of rows) r.li.hidden = !on.has(r);
  all.hidden = on.size === fits.length;
  all.textContent = `Show all ${fits.length}`;
  count.textContent = !fits.length ? "No place by that name." : on.size < fits.length ? `The top ${on.size}` : "";
}
for (const chip of chips.children) chip.addEventListener("click", () => {
  where = chip.dataset.where; open = false;
  for (const c of chips.children) c.setAttribute("aria-pressed", String(c === chip));
  show();
});
find.addEventListener("input", show);
all.addEventListener("click", () => { open = true; show(); });
chips.hidden = find.hidden = note.hidden = false;
show();
list.classList.add("live");
})();
