// The Corner World: reasons to come back. The menu behind the name (top left), the daily mystery country and the
// "Where I've been" page. app.js makes these once its data has loaded and hands over what they need; both pages
// show in the panel and use the globe as their board. Everything is kept in the visitor's browser, and in their account if
// they sign in (assets/account.js).
(() => {
"use strict";

const PLAY_KEY = "tcw.play";
const TRIES = 6;
// Puzzle 1 was 23 December 2026. Days are the visitor's own, so a new country comes at their midnight
const dayOf = (d = new Date()) => Math.floor(Date.UTC(d.getFullYear(), d.getMonth(), d.getDate()) / 864e5);
const FIRST_DAY = Date.UTC(2026, 11, 23) / 864e5;

// The countries that can be the answer: ones people have heard of and could visit. No territories, and none at war.
// Changing this list changes which country comes on which day, today's included.
const POOL = ("ALB DZA AND AGO ARG ARM AUS AUT AZE BHS BGD BRB BLR BEL BLZ BEN BTN BOL BIH BWA BRA BRN BGR KHM CMR CAN CPV CHL CHN COL CRI HRV CUB CYP CZE "
  + "DNK DJI DMA DOM ECU EGY SLV EST SWZ ETH FJI FIN FRA GAB GMB GEO DEU GHA GRC GRD GTM GUY HND HUN ISL IND IDN IRL ITA CIV JAM JPN JOR KAZ KEN KWT KGZ LAO LVA "
  + "LSO LTU LUX MDG MWI MYS MDV MLT MRT MUS MEX MDA MCO MNG MNE MAR MOZ NAM NPL NLD NZL NIC NGA MKD NOR OMN PAN PNG PRY PER PHL POL PRT QAT ROU RWA LCA WSM "
  + "SAU SEN SRB SYC SLE SGP SVK SVN ZAF KOR ESP LKA SUR SWE CHE TWN TJK TZA THA TGO TON TTO TUN TUR TKM UGA ARE GBR USA URY UZB VUT VNM ZMB ZWE").split(" ");

// Other names people type
const ALIASES = { TUR: "turkey", GBR: "uk great britain england scotland wales", USA: "us usa america", NLD: "holland", MMR: "burma", CZE: "czech republic", SWZ: "swaziland",
  ARE: "uae dubai", CIV: "cote d'ivoire", COD: "congo drc zaire", TLS: "east timor", CPV: "cabo verde", MKD: "macedonia", KOR: "korea", XWB: "palestine", XGZ: "palestine", VAT: "holy see" };

const ARROWS = [["↑", "north"], ["↗", "north-east"], ["→", "east"], ["↘", "south-east"], ["↓", "south"], ["↙", "south-west"], ["←", "west"], ["↖", "north-west"]];
const plain = (s) => s.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase();
const hash = (s) => { let n = 2166136261; for (const ch of s) n = Math.imul(n ^ ch.charCodeAt(0), 16777619); n ^= n >>> 15; n = Math.imul(n, 2246822507); return (n ^ (n >>> 13)) >>> 0; };

// The answer for a day: the pool in a shuffled order that every browser works out the same way, reshuffled each time round
function answerFor(day, pool) {
  const n = day - FIRST_DAY, round = Math.floor(n / pool.length), at = ((n % pool.length) + pool.length) % pool.length;
  return [...pool].sort((a, b) => hash(`${a}${round}`) - hash(`${b}${round}`) || (a < b ? -1 : 1))[at];
}

// The picture on a clue's card
const PICTURES = { food: "🍜", activities: "🎟️", "low costs": "💷", families: "👨‍👩‍👧", safety: "🛟", beaches: "🏖️", history: "🏛️", wildlife: "🦁", hiking: "🥾", relax: "🧘", skiing: "⛷️", culture: "🎭", nightlife: "🍸" };
const DOING = [[/\b(hike|trek|walk|climb|volcano|mountain)/i, "🥾"], [/\b(dive|diving|snorkel|reef)/i, "🤿"], [/\b(beach|swim|surf|island|lagoon)/i, "🏖️"], [/\b(boat|sail|cruise|kayak|raft|canoe|ferry|river|lake)/i, "🛶"], [/\b(train|railway)/i, "🚆"], [/\b(drive|road|ruta|route)/i, "🚗"],
  [/\b(safari|wildlife|gorilla|lion|elephant|whale|penguin|bird|turtle|lemur)/i, "🦁"], [/\b(ski|snow|ice|glacier)/i, "❄️"], [/\b(eat|food|wine|taste|drink|coffee|market)/i, "🍽️"], [/\b(temple|ruin|fort|castle|church|mosque|monaster|cathedral|palace|pyramid|old town|museum|tomb)/i, "🏛️"]];
const pictureOf = (key, text) => (key === "Best for" ? PICTURES[text.split(", ").find((w) => !["food", "activities", "low costs", "families", "safety"].includes(w)) || text.split(", ")[0]] || "⭐"
  : key === "To do" ? DOING.find(([is]) => is.test(text))?.[1] || "🎒" : { Weather: "☀️", "Starts with": "🔤", Capital: "🏙️", Languages: "💬" }[key]);
const upper = (s) => s.charAt(0).toUpperCase() + s.slice(1);

// One clue to start and one more after each wrong guess, from the site's own data, vague to plain
function cluesFor(c, app) {
  const out = [];
  const all = app.ratings.scores[c.id] || [], names = [...["Food", "Activities", "Low costs", "Families", "Safety"], ...app.ratings.interests];
  const best = all.map((n, i) => [n, names[i]]).filter(([n]) => n != null).sort((x, y) => y[0] - x[0]).slice(0, 3).map(([, n]) => n.toLowerCase());
  out.push(["Best for", best.join(", ")]);
  const wx = app.weatherOf(c.id)?.m;
  if (wx) {
    const highs = wx.map((m) => m[0]), good = app.greatMonths(c.id);
    out.push(["Weather", `highs of ${Math.min(...highs)}° to ${Math.max(...highs)}° through the year${good.length ? `, best ${good.length === 12 ? "all year" : app.monthRanges(good)}` : ""}`,
      { title: `${Math.min(...highs)}° to ${Math.max(...highs)}° highs`, text: good.length ? `Best ${good.length === 12 ? "all year" : app.monthRanges(good)}` : "No best months" }]);
  }
  // Things to do, least famous first, with the country's own name (or the start of it: Zambezi) blanked out
  const stems = c.name.split(/[\s-]+/).filter((w) => w.length > 3).map((w) => plain(w).slice(0, 4));
  const veil = (t) => t.split(" ").map((w) => (stems.some((s) => plain(w).includes(s)) ? "…" : w)).join(" ");
  const todo = (app.activities[c.id] || []).slice(0, 3).reverse().map(veil);
  for (const t of todo.slice(0, 2)) out.push(["To do", t]);
  out.push(["Starts with", `${c.name[0]}, ${c.name.replace(/[^\p{L}]/gu, "").length} letters`]);
  const capital = c.capital && !plain(c.capital).includes(plain(c.name).slice(0, 4)) && c.capital;
  out.push(capital ? ["Capital", capital] : ["Languages", c.languages.join(", ")]);
  return out;
}

window.createPlay = (app) => {
  const { h, icon, state, byId, countries, panel, keep, kept, monthRanges } = app;
  const wholes = countries.filter((c) => !c.within).sort((a, b) => a.name.localeCompare(b.name));
  const pool = POOL.filter((id) => byId.has(id));
  const count = (n, one, many = `${one}s`) => `${n} ${n === 1 ? one : many}`;

  const pictures = window.createPictures(app); // assets/picture.js
  const site = () => location.origin + location.pathname;

  // The rows both pages share: a way back, and the title
  const head = (title, side, more) => [
    h("div", { class: "panel-top" }, h("button", { type: "button", class: "back", onclick: () => app.open(null) }, icon("back"), "All countries"), side),
    h("div", { class: "play-head" }, h("h1", { class: "hero", text: title }), more),
  ];
  // Colours and sizes worked out here go on through the DOM: the security policy blocks style="" attributes
  const styled = (el, vars) => { for (const [k, v] of Object.entries(vars)) el.style.setProperty(k, v); return el; };
  const tile = (value, label) => h("div", { class: "figure" }, h("dt", { text: label }), h("dd", { text: value }));

  // Countries whose name, or a word in it, starts with what was typed; the closest first
  function find(text) {
    const q = plain(text.trim());
    if (!q) return [];
    const rank = (c) => {
      const name = plain(c.name), also = ALIASES[c.id] || "";
      if (name === q || also.split(" ").includes(q)) return 0;
      if (name.startsWith(q)) return 1;
      return name.split(/[\s-]+/).some((w) => w.startsWith(q)) || ` ${also}`.includes(` ${q}`) ? 2 : 9;
    };
    return wholes.map((c) => [rank(c), c]).filter(([r]) => r < 9).sort((a, b) => a[0] - b[0]).map(([, c]) => c);
  }

  // ---------- the mystery country ----------

  // What is kept: today's guesses, and the record. `last` is the last day won, for the run of days
  const blank = { day: 0, guesses: [], last: 0, streak: 0, best: 0, played: 0, won: 0 };
  const saved = { ...blank };
  function take(read) {
    Object.assign(saved, blank, { guesses: [] });
    if (!read || typeof read !== "object") return;
    for (const k of Object.keys(blank)) if (k !== "guesses" && Number.isInteger(read[k]) && read[k] >= 0) saved[k] = read[k];
    if (Array.isArray(read.guesses)) saved.guesses = read.guesses.filter((id) => byId.has(id)).slice(0, TRIES);
  }
  take(kept(PLAY_KEY));
  let game = null; // { day (0 for a practice round), answer, guesses }
  let pending = null; // the country tapped on the globe, waiting for "Guess"
  const solved = () => game.guesses.includes(game.answer);
  const over = () => solved() || game.guesses.length >= TRIES;
  const streak = () => (saved.last >= dayOf() - 1 ? saved.streak : 0);
  const playedToday = () => saved.day === dayOf() && (saved.guesses.includes(answerFor(saved.day, pool)) || saved.guesses.length >= TRIES);

  function daily() {
    const day = dayOf();
    if (saved.day !== day) { saved.day = day; saved.guesses = []; }
    game = { day, answer: answerFor(day, pool), guesses: saved.guesses };
    pending = null;
  }
  function practice() {
    const others = pool.filter((id) => id !== game?.answer && id !== answerFor(dayOf(), pool));
    game = { day: 0, answer: others[Math.floor(Math.random() * others.length)], guesses: [] };
    pending = null;
    app.globe.home();
    app.paint();
    show();
  }

  function hint(id) {
    const a = byId.get(id), b = byId.get(game.answer), rad = Math.PI / 180;
    const km = Math.round(d3.geoDistance([a.lng, a.lat], [b.lng, b.lat]) * 6371);
    const dl = (b.lng - a.lng) * rad, p1 = a.lat * rad, p2 = b.lat * rad;
    const bearing = Math.atan2(Math.sin(dl) * Math.cos(p2), Math.cos(p1) * Math.sin(p2) - Math.sin(p1) * Math.cos(p2) * Math.cos(dl)) / rad;
    return { km, arrow: ARROWS[Math.round((bearing + 360) / 45) % 8] };
  }
  // How warm a guess is, on the map's own scale: red far away, green next door
  const WARMTH = d3.scaleLinear().domain([500, 2000, 5000, 9000]).range([85, 65, 50, 25]).clamp(true);
  const warmth = (id) => Math.round(WARMTH(hint(id).km));

  function guess(id) {
    if (over() || game.guesses.includes(id)) return;
    game.guesses.push(id);
    pending = null;
    if (game.day) {
      if (over()) {
        saved.played++;
        if (solved()) {
          saved.won++;
          saved.streak = saved.last === game.day - 1 ? saved.streak + 1 : 1;
          saved.last = game.day;
          saved.best = Math.max(saved.best, saved.streak);
        }
      }
      keep(PLAY_KEY, saved);
      app.account.notePlay();
      dot();
    }
    app.paint();
    app.fly(byId.get(over() ? game.answer : id), over() ? 1.6 : 4);
    show();
    if (!over() && matchMedia("(pointer: fine)").matches) panel.querySelector("#guess")?.focus();
  }

  // A field that suggests countries as you type; Enter or a tap chooses
  function picker(id, label, choose, skip) {
    const list = h("div", { class: "picks", role: "group", "aria-label": "Matching countries" });
    const field = h("input", { type: "search", id, placeholder: label, "aria-label": label, autocomplete: "off", autocapitalize: "words", spellcheck: "false",
      oninput: () => { pending = null; fill(); },
      onfocus: () => app.raise(),
      onkeydown: (e) => {
        if (e.key === "Enter") { e.preventDefault(); list.querySelector("button")?.click(); }
        else if (e.key === "Escape" && field.value) { e.preventDefault(); e.stopPropagation(); field.value = ""; fill(); }
      } });
    const fill = () => list.replaceChildren(...find(field.value).filter((c) => !skip(c)).slice(0, 4).map((c) =>
      h("button", { type: "button", class: "pick", onclick: () => choose(c.id) }, h("span", { text: c.flag, "aria-hidden": "true" }), ` ${c.name}`)));
    return [h("div", { class: "search find" }, icon("search"), field), list];
  }

  // Each guess is a bar that fills the closer it is, with the way to go; the colours are the globe's
  const colourOf = (id) => app.scoreScale()(id === game.answer ? 10 : warmth(id) / 10);
  function guessRows() {
    return h("ol", { class: "guesses", "aria-label": "Your guesses" }, game.guesses.map((id) => {
      const c = byId.get(id), right = id === game.answer, { km, arrow } = hint(id), far = `${km.toLocaleString("en-GB")} km`;
      const go = h("span", { class: "guess-go", "aria-hidden": "true", text: right ? "✓" : "" });
      if (!right) go.append(icon("up"));
      return styled(h("li", { class: "guess", title: right ? c.name : `${c.name}: ${far} away, go ${arrow[1]}` },
        h("span", { class: "guess-flag", text: c.flag, "aria-hidden": "true" }), h("span", { class: "guess-name", text: c.name }),
        h("b", null, right ? "Got it" : far, !right && h("span", { class: "sr-only", text: ` away, go ${arrow[1]}` })), go),
      { "--warm": colourOf(id), "--near": `${right ? 100 : Math.max(12, Math.round(100 - km / 125))}%`, "--turn": `${ARROWS.indexOf(arrow) * 45}deg` });
    }));
  }
  const tries = () => h("span", { class: "tries" }, !over() && `Guess ${game.guesses.length + 1} of ${TRIES}`,
    h("span", { class: "dots", "aria-hidden": "true" }, Array.from({ length: TRIES }, (_, i) => (game.guesses[i] ? styled(h("i", { class: "on" }), { "--warm": colourOf(game.guesses[i]) }) : h("i")))));
  const clueCard = ([key, text, card], i, all) => {
    const fresh = i === all.length - 1 && i > 0;
    return h("div", { class: fresh ? "clue new" : "clue" }, h("span", { class: "clue-pic", "aria-hidden": "true", text: pictureOf(key, text) }),
      h("dt", { text: card?.title || key }), h("dd", { text: upper(card?.text || text) }), fresh && h("span", { class: "clue-new", text: "New clue" }));
  };

  function shareResult() {
    const squares = game.guesses.map((id) => { const w = warmth(id); return id === game.answer ? "📍" : w >= 65 ? "🟩" : w >= 50 ? "🟨" : w >= 35 ? "🟧" : "🟥"; }).join("");
    return `Mystery country ${game.day - FIRST_DAY + 1}: ${solved() ? game.guesses.length : "X"}/${TRIES}\n${squares}`;
  }
  function untilNext() {
    const now = new Date(), next = new Date(now.getFullYear(), now.getMonth(), now.getDate() + 1), min = Math.ceil((next - now) / 6e4);
    return min >= 60 ? `${Math.floor(min / 60)} h ${min % 60} min` : `${min} min`;
  }

  function renderPlay() {
    const today = game.day > 0, run = streak();
    const kids = head(today ? "Mystery country" : "Practice round",
      today && h("span", { class: run ? "run hot" : "run", title: `Best run: ${count(saved.best, "day")}` }, run ? `🔥 ${count(run, "day")}` : `No. ${game.day - FIRST_DAY + 1}`), tries());
    if (over()) {
      const c = byId.get(game.answer);
      const share = h("button", { type: "button", class: "primary", text: "Share result" });
      if (today) share.addEventListener("click", () => {
        const number = game.day - FIRST_DAY + 1, score = `${solved() ? game.guesses.length : "X"}/${TRIES}`, colour = app.scoreScale();
        const rows = game.guesses.map((id) => { const right = id === game.answer, { km, arrow } = hint(id); return { right, km, arrow: arrow[0], warm: warmth(id), colour: right ? "#4fd39b" : colour(warmth(id) / 10) }; });
        pictures.open("game", { number, score, solved: solved(), rows, tries: TRIES, run },
          { name: `mystery-country-${number}`, alt: `Mystery country number ${number}: ${score}`, words: shareResult(), url: `${site()}#play` });
      });
      kids.push(h("div", { class: solved() ? "answer won" : "answer", role: "status" },
        h("span", { class: "flag big", text: c.flag, "aria-hidden": "true" }),
        h("div", null,
          h("p", { class: "muted", text: solved() ? `Got it in ${game.guesses.length}. It was` : "Not this time. It was" }),
          h("h2", { class: "answer-name", text: c.name }),
          app.beenButton(c))),
        h("div", { class: "play-actions evenly" },
          today && share,
          h("button", { type: "button", class: today ? "small" : "primary", text: "See scores", title: `Open ${c.name}`, onclick: () => app.select(c.id) }),
          h("button", { type: "button", class: "small", text: today ? "Practice" : "Play another", onclick: practice })),
        guessRows());
      if (today) kids.push(
        h("dl", { class: "record" }, [["Played", saved.played], ["Found", saved.won], ["Run", run ? `🔥 ${run}` : 0], ["Best run", saved.best]].map(([k, v]) => tile(String(v), k))),
        h("p", { class: "note next-one", text: `Next country in ${untilNext()}` }),
        !app.account.signedIn && app.account.footnote("play"));
      else kids.push(h("p", { class: "note", text: "Practice rounds don't count towards your run." }));
    } else {
      const shown = cluesFor(byId.get(game.answer), app).slice(0, game.guesses.length + 1);
      kids.push(
        h("dl", { class: "clues", "aria-live": "polite" }, shown.map(clueCard)));
      if (pending) {
        const c = byId.get(pending);
        kids.push(h("div", { class: "pending" },
          h("button", { type: "button", class: "primary", id: "guess-go", text: `Guess ${c.flag} ${c.name}`, onclick: () => guess(c.id) }),
          h("button", { type: "button", class: "small", text: "Cancel", onclick: () => { pending = null; app.paint(); show(); } })));
      } else kids.push(...picker("guess", "Type a country or tap the map", guess, (c) => game.guesses.includes(c.id)));
      kids.push(guessRows());
    }
    panel.replaceChildren(...kids.filter(Boolean));
  }

  // ---------- where I've been ----------

  // A country counts when it is ticked, or any state or region of it is
  const visited = (c) => app.been.has(c.id) || c.parts.some((p) => app.been.has(p.id));
  const beenList = () => wholes.filter(visited);
  function flip(c) {
    if (visited(c)) { for (const p of c.parts) app.setBeen(p.id, false); app.setBeen(c.id, false); } else app.setBeen(c.id, true);
    app.paint();
    show();
  }
  // How far round the world the places ticked reach, all from data/countries.json
  const AIMS = [5, 10, 25, 50, 75, 100, 150, 200];
  function beenStats(list) {
    // A country with only some of its states ticked counts for those states' land. Antarctica isn't anyone's land
    const landOf = (c) => (app.been.has(c.id) ? c.area : Math.min(c.area, c.parts.reduce((sum, p) => sum + (app.been.has(p.id) ? p.area : 0), 0)));
    const inhabited = (c) => c.id !== "ATA", total = (cs, of) => cs.filter(inhabited).reduce((sum, c) => sum + of(c), 0);
    const home = byId.get(state.home), km = (c) => Math.round(d3.geoDistance([home.lng, home.lat], [c.lng, c.lat]) * 6371);
    const most = (of) => list.reduce((a, b) => (of(b) > of(a) ? b : a));
    const land = total(list, landOf) / total(wholes, (c) => c.area) * 100, far = most(km);
    return { land: land >= 1 ? `${Math.round(land)}%` : "Under 1%", languages: new Set(list.flatMap((c) => c.languages)).size, currencies: new Set(list.flatMap((c) => c.currencies)).size,
      far, km: km(far), north: most((c) => c.lat), south: most((c) => -c.lat) };
  }
  const ring = (cls, share, ...kids) => styled(h("span", { class: `ring ${cls}` }, h("span", null, kids)), { "--share": `${share * 100}%` });
  const bestLeft = () => wholes.filter((c) => !visited(c) && app.ratings.scores[c.id] && !app.warningOf(c)).sort((a, b) => app.scoreOf(b).overall - app.scoreOf(a).overall || a.name.localeCompare(b.name)).slice(0, 3);
  let offered = []; // places in a link that aren't ticked here yet

  function renderBeen() {
    const list = beenList(), share = h("button", { type: "button", class: "primary", text: "Share my map" });
    // The link carries the ticks after the #, which browsers don't send to any server
    const url = `${site()}#been=${[...app.been].join(",")}`;
    
    const parts = Object.keys(app.REGIONS).map((r) => { const all = wholes.filter((c) => c.region === r); return [r, all.filter(visited).length, all.length]; });
    share.addEventListener("click", () => pictures.open("map", { list, all: wholes.length, regions: parts, visited: (c) => app.been.has(c.id) || app.been.has(c.within) || (!c.within && !c.parts.length && visited(c)) }, {
      name: "where-ive-been", alt: `A map of the world with ${count(list.length, "place")} lit up`,
      words: `I've been to ${count(list.length, "country or territory", "countries and territories")}. Where have you been?`, url: `${site()}#been`,
      more: { label: "Copy my list", text: url, said: "Link copied. Opening it on another phone or computer offers to add these places." } }));
    const some = list.length > 0, stats = some && beenStats(list), aim = AIMS.find((n) => n > list.length) || wholes.length, reached = parts.filter(([, done]) => done).length;
    const find = picker("been-find", "Add a country or tap the map", (id) => { const c = byId.get(id); app.fly(c, 4); flip(c); panel.scrollTop = 0; if (matchMedia("(pointer: fine)").matches) panel.querySelector("#been-find")?.focus({ preventScroll: true }); }, visited);
    const add = h("button", { type: "button", class: "add-place", text: "+ Add a place", onclick: () => { const box = panel.querySelector("#been-find"); box.focus({ preventScroll: true }); box.closest(".search").previousElementSibling.scrollIntoView({ block: "start" }); } });
    const place = (label, c, text = c.name) => h("button", { type: "button", title: `Open ${c.name}`, onclick: () => app.select(c.id) }, h("span", { text: label }), `${c.flag} ${text}`);
    const shareRow = some && h("div", { class: "play-actions evenly" }, share);
    panel.replaceChildren(...[
      ...head("Where I've been", some && h("span", { class: "run", text: `${Math.max(1, Math.round(list.length / wholes.length * 100))}% of the world` }), some && add),
      offered.length > 0 && h("div", { class: "offer" },
        h("p", { text: `This link has ${count(offered.length, "place")} you haven't ticked. Add ${offered.length === 1 ? "it" : "them"} to your map?` }),
        h("div", { class: "play-actions" },
          h("button", { type: "button", class: "primary", text: "Add to my map", onclick: () => { for (const id of offered) app.setBeen(id, true); offered = []; app.paint(); show(); } }),
          h("button", { type: "button", class: "small", text: "No thanks", onclick: () => { offered = []; show(); } }))),
      h("div", { class: "been-top" }, ring("big", list.length / wholes.length, h("b", { text: String(list.length) }), h("small", { text: `of ${wholes.length}` })),
        h("div", { class: "been-aim" }, h("strong", { text: some ? `${aim - list.length} to go until ${aim}` : "Tick your first place" }), h("p", { text: "Countries and territories" }),
          h("span", { class: "bar" }, styled(h("i"), { width: `${list.length / aim * 100}%` })),
          some && h("p", { text: reached === parts.length ? `All ${reached} parts of the world` : `${reached} of ${parts.length} parts of the world` }))),
      ...(some ? [] : find),
      h("ul", { class: "parts" }, [...parts].sort((a, b) => b[1] - a[1]).map(([r, done, all]) => h("li", null,
        h("button", { type: "button", title: `Turn the globe to ${r}`, onclick: () => app.globe.flyTo(app.REGIONS[r]) }, ring("", done / all, String(done)), r, h("small", { text: `of ${all}` }))))),
      some && h("dl", { class: "record been-stats" }, tile(stats.land, "of the world's land"), tile(String(stats.languages), stats.languages === 1 ? "official language" : "official languages"), tile(String(stats.currencies), stats.currencies === 1 ? "currency" : "currencies")),
      list.length > 1 && h("div", { class: "been-far" }, place("Furthest", stats.far, `${stats.km.toLocaleString("en-GB")} km`), place("Furthest north", stats.north), place("Furthest south", stats.south)),
      shareRow,
      !app.account.signedIn && app.account.footnote("been"),
      h("h2", { class: "been-title", text: some ? "Best places you haven't been" : "Good places to start" }),
      h("div", { class: "been-next" }, bestLeft().map((c) => h("button", { type: "button", onclick: () => app.select(c.id) }, h("span", { text: c.flag, "aria-hidden": "true" }), h("span", { text: c.name }), app.scoreBadge(app.scoreOf(c), app.scoreScale()(app.scoreOf(c).overall))))),
      ...(some ? [h("h2", { class: "been-title", text: `Your ${count(list.length, "place")}` }), ...find] : []),
      some && h("p", { class: "tags been-tags" }, list.map((c) => h("button", { type: "button", class: "tag", title: `Open ${c.name}`, onclick: () => app.select(c.id) }, `${c.flag} ${c.name}`))),
      h("p", { class: "note", text: app.account.signedIn ? "Saved in your account." : `Kept in this browser only.${some ? " To move it to another phone or computer, press Share my map, then Copy my list, and open the link there." : ""}` }),
    ].filter(Boolean));
  }

  // ---------- the two pages, as app.js sees them ----------

  function show() {
    if (state.view === "account") return app.account.render();
    if (state.view === "play") { if (!game || (game.day && game.day !== dayOf())) daily(); renderPlay(); }
    else renderBeen();
    // On a phone the sheet rests just tall enough for what is on it
    app.fit(state.view === "been" && panel.querySelector(".play-actions.evenly") || [...panel.children].at(-1));
  }
  function pick(c) {
    if (state.view === "account") return app.select(c.id);
    if (state.view === "been") return flip(c);
    if (over() || game.guesses.includes(c.id)) return;
    pending = c.id;
    app.paint();
    show();
  }
  function fill(c) {
    const whole = byId.get(c.within) || c;
    if (state.view !== "play") return app.been.has(c.id) || app.been.has(c.within) || (whole === c && visited(c) && !c.parts.length) ? "selected" : "land";
    if (over() && whole.id === game.answer) return "s100";
    if (whole.id === pending) return "selected";
    return game.guesses.includes(whole.id) ? `s${warmth(whole.id)}` : "land";
  }
  const tipGo = (c) => (state.view === "account" ? "See the scores" : state.view === "been" ? (visited(c) ? "Untick" : "I've been here") : over() ? "" : game.guesses.includes(c.id) ? "Already guessed" : "Guess this");

  // ---------- the menu ----------

  // Drawn by assets/menu.js on every page. Here these open in the panel, with no page to load
  const dot = () => window.cornerMenu.dot();
  window.cornerMenu.use(() => {
    const been = beenList().length, mine = app.account.menu();
    return {
      globe: { go: () => app.open(null), on: !state.view && !state.selected },
      play: { go: () => { game = null; app.open("play"); }, on: state.view === "play" },
      been: { go: () => app.open("been"), on: state.view === "been", ...(been ? { text: count(been, "country or territory", "countries and territories") } : {}) },
      account: { go: () => app.open("account"), on: state.view === "account", title: mine[1], text: mine[2] },
    };
  });
  dot();
  // Left open overnight: the new day's country when the visitor comes back to it
  document.addEventListener("visibilitychange", () => { if (document.hidden) return; dot(); if (state.view === "play" && game?.day && game.day !== dayOf()) { daily(); app.paint(); show(); } });

  return {
    render: show, pick, fill, tipGo, dot,
    // For the account: the record as kept, a newer one from it, and how many countries are ticked
    record: () => ({ ...saved, guesses: [...saved.guesses] }),
    replace(theirs) { take(theirs); keep(PLAY_KEY, saved); if (game?.day) { const was = pending; daily(); pending = was; } },
    countBeen: () => beenList().length,
    // Called before a page is painted, so today's game is there to colour the map
    ready() { if (state.view === "play" && (!game || (game.day && game.day !== dayOf()))) daily(); pending = null; },
    offer(ids) { offered = ids.filter((id) => byId.has(id) && !app.hasBeen(id)); },
  };
};
// For business/social/twitter/cloud/mystery.mjs, which writes the daily X post
window.createPlay.rules = { POOL, FIRST_DAY, answerFor, cluesFor };
})();
