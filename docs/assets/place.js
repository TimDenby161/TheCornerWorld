// A place's page (docs/places/<name>/) is written for a visitor from the UK. For anyone else this puts in their own
// passport and journey, worked out as the globe does it (assets/visitor.js). Nothing is sent anywhere.
(async () => {
"use strict";
const box = document.querySelector("#glance");
let home = "";
try { home = localStorage.getItem("tcw.home") || ""; } catch { /* storage blocked */ }
try { home ||= visitor.ZONES[Intl.DateTimeFormat().resolvedOptions().timeZone] || ""; } catch { /* no time zone */ }
if (!box || !home || home === "GBR") return;
const load = async (name) => { const r = await fetch(`../../data/${name}.json`); if (!r.ok) throw new Error(name); return r.json(); };
const byId = new Map((await load("countries")).map((c) => [c.id, c])), from = byId.get(home), c = byId.get(box.dataset.place);
if (!from || !c) return;
const id = visitor.passportOf(from), uk = id === "GBR";
const file = uk ? null : await load(`visa/${id}`).catch(() => ({ to: {} }));
const [name, mark] = box.dataset.best.split("|"), had = box.querySelector('[data-tile="visa"]');
const trip = "noTrip" in box.dataset ? null : visitor.journey(from, c, (byId.get(from.within) || from).region);
const list = visitor.tiles({ c, rule: uk ? null : visitor.rule(file, id, c), who: uk ? "UK" : file.who, from: visitor.homeName(from), trip, best: [name, mark] });
const el = (tag, text, ...kids) => { const x = document.createElement(tag); if (text) x.textContent = text; x.append(...kids.filter(Boolean)); return x; };
const tiles = list.map(([key, label, value, more, cls]) => {
  const x = el("div", "", el("dt", label), el("dd", "", el("b", value), more && el("span", more)));
  x.className = `gl ${cls}`; x.dataset.tile = key;
  return x;
});
if (uk && had) tiles.unshift(had); // someone in the UK who flies from Scotland, say: the same passport
const bucket = box.querySelector(".bucket"), first = tiles.filter((x) => ["visa", "trip"].includes(x.dataset.tile)).length;
if (bucket) tiles.splice(first === 1 ? 2 : first, 0, bucket);
box.replaceChildren(...tiles);
const note = document.querySelector("#entry-note");
if (note && !uk) {
  const link = (href, text) => { const a = el("a", text); a.href = href; a.target = "_blank"; a.rel = "noopener"; return a; };
  note.replaceChildren(`Entry rules are for ${file.who ? `${/^[AEIO]/.test(file.who) ? "an" : "a"} ${file.who} passport` : "your passport"}, from `, link("https://travelrequirements.info/data/", "TravelRequirements.info"), " (AXG Sp. z o.o., ", link("https://creativecommons.org/licenses/by/4.0/", "CC BY 4.0"), "), simplified by us.");
}
})().catch(() => { /* the page stays as written, for the UK */ });
