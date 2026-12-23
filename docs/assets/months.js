// Where to go by month (docs/where-to-go/, written by scripts/build-pages.mjs). The page comes with every place in
// it, so it reads in full without this file. This narrows the list by what the visitor wants, sorts it, and marks
// this month and the next. What is picked is kept in the address (#beach,cheap), so Back returns to it.
(() => {
"use strict";
const now = new Date().getMonth(), next = (now + 1) % 12;
const mark = (i, text) => {
  const card = document.querySelector(`.month-card[data-month="${i}"]`);
  if (!card) return;
  const tag = document.createElement("span");
  tag.className = "month-now"; tag.textContent = text;
  card.querySelector("h2").append(tag);
};
mark(now, "This month"); mark(next, "Next");

// The strip of months: the one on show in the middle of it
const strip = document.querySelector(".month-strip"), on = strip?.querySelector("[aria-current]");
if (on) strip.scrollLeft = on.offsetLeft - strip.offsetLeft - (strip.clientWidth - on.offsetWidth) / 2;

const list = document.querySelector("#month-list");
if (!list) return;
const rows = [...list.children], chips = [...document.querySelectorAll("[data-pick]")];
const sort = document.querySelector("#month-sort"), said = document.querySelector("#month-count"), more = document.querySelector("#month-more");
const known = new Set(chips.map((c) => c.dataset.pick));
const FIRST = 12;
let picked = new Set(), shown = FIRST;
const has = new Map(rows.map((row) => [row, new Set(row.dataset.for.split(" "))]));
const by = { score: (r) => -r.dataset.score, warm: (r) => -r.dataset.high, near: (r) => +r.dataset.km, cheap: (r) => -r.dataset.budget };

function read() { picked = new Set(location.hash.slice(1).split(",").filter((w) => known.has(w) && w !== "all")); }
function draw() {
  // Snow and northern lights have their own season, whatever the weather; everything else needs great weather
  const fits = rows.filter((row) => (picked.has("seasons") || has.get(row).has("great")) && [...picked].every((p) => has.get(row).has(p)));
  const key = by[sort.value], place = new Map(rows.map((row, i) => [row, i]));
  fits.sort((a, b) => key(a) - key(b) || place.get(a) - place.get(b));
  const seen = new Set(fits.slice(0, shown));
  for (const row of rows) row.hidden = !seen.has(row);
  list.append(...fits, ...rows.filter((row) => !fits.includes(row)));
  for (const chip of chips) chip.setAttribute("aria-pressed", String(chip.dataset.pick === "all" ? !picked.size : picked.has(chip.dataset.pick)));
  said.textContent = fits.length ? `${fits.length} ${fits.length === 1 ? "place" : "places"}` : "Nowhere fits all of those. Take one off.";
  more.hidden = fits.length <= shown;
  more.textContent = `Show all ${fits.length}`;
}
for (const chip of chips) chip.addEventListener("click", () => {
  const pick = chip.dataset.pick;
  if (pick === "all") picked.clear();
  else if (!picked.delete(pick)) {
    if (pick === "short") picked.delete("long");
    if (pick === "long") picked.delete("short");
    picked.add(pick);
  }
  shown = FIRST;
  history.replaceState(null, "", picked.size ? `#${[...picked].join(",")}` : location.pathname);
  draw();
});
sort.addEventListener("change", () => { shown = FIRST; draw(); });
more.addEventListener("click", () => { shown = Infinity; draw(); });
addEventListener("hashchange", () => { read(); shown = FIRST; draw(); });
document.querySelector("#month-tools").hidden = false;
rows.sort((a, b) => b.dataset.score - a.dataset.score);
read(); draw();
})();
