// The Corner World: the menu, the same on every page. The button with the id "menu-btn" opens it from the left.
// This file knows every item and where it lives. The map page (assets/play.js) can open three of them without
// leaving the page, so it hands over what to do instead with cornerMenu.use(). Look: assets/menu.css.
(() => {
"use strict";
const root = new URL("../", document.currentScript.src).href; // the site's front page, wherever this page is
const button = document.querySelector("#menu-btn");
if (!button) return;

const kept = (key) => { try { return JSON.parse(localStorage.getItem(key)); } catch { return null; } };
const today = () => { const d = new Date(); return Math.floor(Date.UTC(d.getFullYear(), d.getMonth(), d.getDate()) / 864e5); };
const count = (n, one, many = `${one}s`) => `${n} ${n === 1 ? one : many}`;

// What this browser remembers of the daily game (written by assets/play.js), for the line under its name
function game() {
  const was = kept("tcw.play") || {}, day = today();
  return { done: was.day === day && (was.last === day || (was.guesses || []).length >= 6), run: was.last >= day - 1 ? was.streak || 0 : 0 };
}
function gameText() {
  const { done, run } = game();
  if (done) return `Played today${run ? ` · 🔥 ${count(run, "day")}` : ""}`;
  return run ? `🔥 ${count(run, "day")}. Keep it going` : "A new one every day";
}
function beenText() {
  const n = (kept("tcw.been") || []).length;
  return n ? count(n, "place", "places") : "Tick them off on the map";
}

const ITEMS = [
  { id: "globe", mark: "🌍", title: "The globe", text: () => "Every place, scored", to: "" },
  { id: "play", mark: "📍", title: "Mystery country", text: gameText, to: "#play" },
  { id: "been", mark: "✅", title: "Where I've been", text: beenText, to: "#been" },
  { id: "samples", mark: "🗓️", title: "Sample trips", text: () => "Open one and try it", to: "samples/" },
  { id: "plan", mark: "🧳", title: "Plan my trip", text: () => "We plan it, day by day", to: "plan/" },
  { id: "account", mark: "👤", title: "Your account", text: () => "Tell us what suits you", to: "#account" },
  { id: "new", mark: "✨", title: "What's new", text: () => "The latest on the site", to: "new/" },
];

function el(tag, props, ...children) {
  const e = document.createElement(tag);
  for (const [key, value] of Object.entries(props || {})) {
    if (key === "text") e.textContent = value;
    else if (key === "onclick") e.addEventListener("click", value);
    else e.setAttribute(key, value);
  }
  e.append(...children);
  return e;
}
function cross() {
  const ns = "http://www.w3.org/2000/svg", svg = document.createElementNS(ns, "svg"), path = document.createElementNS(ns, "path");
  svg.setAttribute("viewBox", "0 0 24 24"); svg.setAttribute("aria-hidden", "true");
  path.setAttribute("d", "M6 6l12 12M18 6L6 18");
  svg.append(path);
  return svg;
}

// "New" beside What's new until this browser has opened the page. The page (scripts/build-pages.mjs, NEWS) says its latest date
const LATEST = "2026-12-23", unread = () => kept("tcw.news") !== LATEST;

let own = () => ({}); // the map page's version of its items: { id: { go, on, title, text, hide } }
const here = location.href.replace(/[?#].*$/, "").replace("/plan/samples/", "/samples/"); // a sample trip counts as Sample trips
const list = el("nav", { class: "cw-list", "aria-label": "Site" });
const menu = el("dialog", { class: "cw-menu", id: "menu", "aria-label": "Menu" },
  el("div", { class: "cw-in" },
    el("div", { class: "cw-head" },
      el("a", { class: "cw-brand", href: root }, el("img", { src: `${root}favicon.svg`, alt: "", width: "26", height: "26" }), "The Corner World"),
      el("button", { type: "button", class: "cw-close", "aria-label": "Close the menu", onclick: () => menu.close() }, cross())),
    list,
    el("div", { class: "cw-foot" },
      // A sample trip has its own colours, so there is nothing there to switch
      ...(document.body.matches(".page, .home") ? [el("button", { type: "button", class: "cw-theme", text: "Light or dark", onclick: () => theme() })] : []),
      el("a", { href: `${root}privacy/`, text: "Privacy" }), el("a", { href: `${root}terms/`, text: "Terms" }))));
document.body.append(menu);
if (here === `${root}new/`) { try { localStorage.setItem("tcw.news", JSON.stringify(LATEST)); } catch { /* storage blocked */ } }

function fill() {
  const mine = own();
  list.replaceChildren(...ITEMS.filter((item) => !mine[item.id]?.hide).map((item) => {
    const { go, on, title = item.title, text = item.text() } = mine[item.id] || {};
    const at = root + item.to;
    const current = on ?? (Boolean(item.to) && !item.to.startsWith("#") && here.startsWith(at));
    return el("a", { class: "cw-item", href: at, ...(current ? { "aria-current": "page" } : {}),
      onclick: (e) => { if (!go || e.metaKey || e.ctrlKey || e.shiftKey) return; e.preventDefault(); menu.close(); go(); } },
      el("span", { class: "cw-mark", text: item.mark, "aria-hidden": "true" }), el("span", null, el("b", null, title, ...(item.id === "new" && unread() ? [el("i", { class: "cw-new", text: "New" })] : [])), el("small", { text })));
  }));
}

// Light or dark, kept for next time (assets/theme.js puts it back). The map listens for "themechange" to redraw
function theme() {
  const now = document.documentElement.dataset.theme || (matchMedia("(prefers-color-scheme: dark)").matches ? "dark" : "light");
  const next = now === "dark" ? "light" : "dark";
  document.documentElement.dataset.theme = next;
  try { localStorage.setItem("tcw.theme", next); } catch { /* storage blocked: lasts for this visit */ }
  dispatchEvent(new Event("themechange"));
}

// A dot on the button until today's mystery country has been played
const dot = () => button.classList.toggle("has-news", !game().done);

button.addEventListener("click", () => { fill(); menu.showModal(); button.setAttribute("aria-expanded", "true"); });
menu.addEventListener("close", () => button.setAttribute("aria-expanded", "false"));
menu.addEventListener("click", (e) => { if (e.target === menu) menu.close(); }); // a tap outside the drawer
addEventListener("pagehide", () => menu.close()); // so it isn't still open when the Back button returns here
addEventListener("pageshow", dot);
document.addEventListener("visibilitychange", () => { if (!document.hidden) dot(); });
dot();

window.cornerMenu = { use(items) { own = items; }, theme, dot };
})();
