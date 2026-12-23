// Best places (docs/places/): the first 24 countries, narrowed by part of the world or by typing a name. Regions and
// islands only come up when a name is typed. The list itself is in the page, written by scripts/build-pages.mjs.
(() => {
"use strict";
const list = document.querySelector("#best"), find = document.querySelector("#best-find"), chips = document.querySelector("#best-where"), all = document.querySelector("#best-all"), count = document.querySelector("#best-count");
const plain = (s) => s.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase();
const rows = [...list.children].map((li) => ({ li, where: li.dataset.where, area: "area" in li.dataset, name: plain(li.querySelector("b").textContent) }));
const FIRST = 24;
let where = "", open = false;
function show() {
  const q = plain(find.value.trim());
  const fits = rows.filter((r) => (!where || r.where === where) && (q ? r.name.split(/[\s-]+/).some((w) => w.startsWith(q)) || r.name.startsWith(q) : !r.area));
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
chips.hidden = find.hidden = false;
show();
list.classList.add("live");
})();
