// The Corner World: the pictures people share, of their map (Where I've been) and of the day's mystery country. Each is
// drawn on a canvas in the visitor's own browser, shown to them first, then handed to the phone's share sheet, copied or
// saved. Nothing is uploaded. The game's picture must never give the answer away: no names, and no guesses on the map.
(() => {
"use strict";

const W = 1080, H = 1350, EDGE = 72; // 4:5, the tallest most feeds show whole
const FONT = 'system-ui, -apple-system, "Segoe UI", Roboto, sans-serif';
const INK = "#ffffff", SOFT = "#a9c1e0", LAND = "#3a5782", LINE = "#0d2445", LIT = "#ff6b5a", TILE = "rgba(255, 255, 255, .08)";

window.createPictures = (app) => {
  const { h, icon, countries } = app;
  const mark = new Image();
  mark.src = "apple-touch-icon.png";

  function start() {
    const canvas = document.createElement("canvas");
    canvas.width = W; canvas.height = H;
    const c = canvas.getContext("2d");
    const sky = c.createRadialGradient(W / 2, H * 0.42, 0, W / 2, H * 0.42, H * 0.75);
    sky.addColorStop(0, "#17457f"); sky.addColorStop(0.6, "#0d2747"); sky.addColorStop(1, "#081529");
    c.fillStyle = sky; c.fillRect(0, 0, W, H);
    return [canvas, c];
  }
  // Writes a line, made smaller if it has to be to fit, and says how wide it came out
  function text(c, words, x, y, size, { weight = 700, colour = INK, align = "left", room = W - EDGE * 2 } = {}) {
    let s = size;
    do { c.font = `${weight} ${s}px ${FONT}`; s -= 2; } while (c.measureText(words).width > room && s > 12);
    c.fillStyle = colour; c.textAlign = align; c.textBaseline = "alphabetic";
    c.fillText(words, x, y);
    return c.measureText(words).width;
  }
  function box(c, x, y, w, height, r, fill) { c.beginPath(); c.roundRect(x, y, w, height, r); c.fillStyle = fill; c.fill(); }
  // The logo and name at the top, the invitation and address at the foot
  function frame(c, invite, address) {
    c.save(); c.beginPath(); c.roundRect(EDGE, 60, 64, 64, 16); c.clip();
    if (mark.complete && mark.naturalWidth) c.drawImage(mark, EDGE, 60, 64, 64);
    c.restore();
    text(c, "The Corner World", EDGE + 82, 104, 34);
    box(c, EDGE, H - 160, W - EDGE * 2, 100, 28, INK);
    text(c, invite, EDGE + 36, H - 98, 32, { colour: "#0d2747", room: 400 });
    text(c, address, W - EDGE - 36, H - 98, 32, { colour: "#1d6fd0", align: "right", room: 440 });
  }

  // ---------- where I've been ----------

  function world(c, top, height, visited) {
    const shapes = app.features.filter((f) => f.country?.id !== "ATA");
    const projection = d3.geoNaturalEarth1().rotate([-11, 0]).fitExtent([[24, top], [W - 24, top + height]], { type: "FeatureCollection", features: shapes });
    const path = d3.geoPath(projection, c);
    for (const lit of [false, true]) {
      c.beginPath();
      for (const f of shapes) if (Boolean(f.country && visited(f.country)) === lit) path(f);
      c.fillStyle = lit ? LIT : LAND; c.fill();
      c.strokeStyle = LINE; c.lineWidth = 1; c.stroke();
    }
    // Places too small to see get a dot
    for (const place of countries) if (visited(place) && !place.parts.length && (!place.features.length || place.area < 2500)) {
      const at = projection([place.lng, place.lat]);
      if (!at) continue;
      c.beginPath(); c.arc(at[0], at[1], 6, 0, Math.PI * 2); c.fillStyle = LIT; c.fill(); c.lineWidth = 2; c.strokeStyle = INK; c.stroke();
    }
  }
  function map({ list, all, regions, visited }) {
    const [canvas, c] = start();
    frame(c, "Where have you been?", "thecornerworld.com");
    text(c, "Where I've been", EDGE, 216, 60, { weight: 800 });
    const wide = text(c, String(list.length), EDGE - 4, 372, 160, { weight: 800, colour: LIT });
    text(c, list.length === 1 ? "country or territory" : "countries and territories", EDGE + wide + 24, 322, 38, { room: W - EDGE * 2 - wide - 24 });
    text(c, `${Math.max(1, Math.round(list.length / all * 100))}% of the world`, EDGE + wide + 24, 370, 34, { weight: 500, colour: SOFT });
    world(c, 420, 470, visited);
    // Flags, as many as fit in two rows
    const across = 15, step = (W - EDGE * 2) / across, most = across * 2, flags = list.map((p) => p.flag).filter(Boolean);
    const shown = flags.length > most ? flags.slice(0, most - 1) : flags;
    shown.forEach((flag, i) => text(c, flag, EDGE + step * (i % across) + step / 2, 954 + Math.floor(i / across) * 58, 44, { weight: 400, align: "center" }));
    if (flags.length > most) text(c, `+${flags.length - shown.length}`, EDGE + step * (across - 0.5), 1006, 28, { align: "center", colour: SOFT, room: step });
    const gap = 14, w = (W - EDGE * 2 - gap * (regions.length - 1)) / regions.length;
    regions.forEach(([name, done, of], i) => {
      const x = EDGE + i * (w + gap), y = 1042;
      box(c, x, y, w, 116, 20, TILE);
      text(c, String(done), x + w / 2, y + 56, 46, { weight: 800, align: "center" });
      text(c, name, x + w / 2, y + 86, 23, { weight: 600, colour: SOFT, align: "center", room: w - 12 });
      box(c, x + 20, y + 98, w - 40, 6, 3, "rgba(255, 255, 255, .16)");
      if (done) box(c, x + 20, y + 98, Math.max(6, (w - 40) * done / of), 6, 3, LIT);
    });
    return canvas;
  }

  // ---------- the mystery country ----------

  function game({ number, score, solved, rows, tries, run }) {
    const [canvas, c] = start();
    frame(c, "Can you beat it?", "thecornerworld.com/#play");
    text(c, "Mystery country", EDGE, 216, 60, { weight: 800 });
    text(c, `No. ${number}${run > 1 ? ` · 🔥 ${run} days` : ""}`, EDGE, 266, 34, { weight: 500, colour: SOFT });
    text(c, score, W - EDGE, 262, 110, { weight: 800, align: "right", colour: solved ? "#4fd39b" : LIT, room: 340 });
    // The globe as the game starts: every country blank
    const x = W / 2, y = 500, r = 190, path = d3.geoPath(d3.geoOrthographic().scale(r).translate([x, y]).rotate([-20, -18]).clipAngle(90), c);
    const sea = c.createRadialGradient(x - 60, y - 80, 10, x, y, r);
    sea.addColorStop(0, "#3f83d4"); sea.addColorStop(1, "#174a86");
    c.save(); c.shadowColor = "rgba(106, 169, 238, .55)"; c.shadowBlur = 60;
    c.beginPath(); c.arc(x, y, r, 0, Math.PI * 2); c.fillStyle = sea; c.fill(); c.restore();
    c.beginPath(); for (const f of app.features) path(f);
    c.fillStyle = "rgba(255, 255, 255, .22)"; c.fill();
    text(c, "?", x, y + 98, 280, { weight: 800, align: "center" });
    const top = 730, step = 72;
    for (let i = 0; i < tries; i++) {
      const row = rows[i], at = top + i * step, full = W - EDGE * 2;
      box(c, EDGE, at, full, 58, 18, TILE);
      if (!row) { text(c, String(i + 1), W / 2, at + 39, 28, { weight: 600, colour: "rgba(255, 255, 255, .3)", align: "center" }); continue; }
      box(c, EDGE, at, Math.max(90, full * (row.right ? 1 : row.warm / 100)), 58, 18, row.colour);
      text(c, String(i + 1), EDGE + 26, at + 40, 30, { weight: 800, colour: "#0d2747" });
      text(c, row.right ? "Found it 📍" : `${row.km.toLocaleString("en-GB")} km ${row.arrow}`, W - EDGE - 26, at + 40, 30, { align: "right", colour: row.right ? "#0d2747" : INK });
    }
    return canvas;
  }

  // ---------- showing it, and passing it on ----------

  const dialog = h("dialog", { class: "picture", "aria-label": "Share" });
  document.body.append(dialog);
  dialog.addEventListener("click", (e) => { if (e.target === dialog) dialog.close(); });
  addEventListener("pagehide", () => dialog.close());

  // `words` goes with the picture and `url` is where it leads; `more` adds a button of the page's own
  async function open(kind, data, { name, alt, words, url, more }) {
    try { await mark.decode(); } catch { /* the picture goes without the logo */ }
    const canvas = kind === "map" ? map(data) : game(data);
    canvas.setAttribute("role", "img"); canvas.setAttribute("aria-label", alt);
    const said = h("p", { class: "note", role: "status" });
    const actions = h("div", { class: "picture-actions" });
    dialog.replaceChildren(
      h("button", { type: "button", class: "picture-close", "aria-label": "Close", onclick: () => dialog.close() }, icon("close")),
      canvas, actions, said);
    dialog.showModal();

    // Made before anything is pressed: a browser only opens its share sheet straight after a press
    const blob = await new Promise((done) => canvas.toBlob(done, "image/png"));
    const button = (label, act, main) => h("button", { type: "button", class: main ? "primary" : "small", text: label, onclick: act });
    const file = blob && new File([blob], `${name}.png`, { type: "image/png" }), full = `${words}\n${url}`;
    const save = () => {
      const link = h("a", { href: URL.createObjectURL(blob), download: file.name });
      link.click();
      setTimeout(() => URL.revokeObjectURL(link.href), 10000);
      said.textContent = "Saved.";
    };
    const copyText = async () => { try { await navigator.clipboard.writeText(full); said.textContent = "Text and link copied."; } catch { said.textContent = full; } };
    const canShare = blob && navigator.canShare?.({ files: [file] }) && matchMedia("(pointer: coarse)").matches;
    const canCopy = blob && window.ClipboardItem && navigator.clipboard?.write;
    const copy = async () => { try { await navigator.clipboard.write([new ClipboardItem({ "image/png": blob })]); said.textContent = "Picture copied. Paste it into a post or message."; } catch { said.textContent = "Your browser wouldn't copy it. Save it instead."; } };
    actions.replaceChildren(...[
      canShare && button("Share picture", async () => { try { await navigator.share({ files: [file], text: full }); dialog.close(); } catch (err) { if (err.name !== "AbortError") said.textContent = "Your browser wouldn't share it. Save it instead."; } }, true),
      !canShare && canCopy && button("Copy picture", copy, true),
      blob && button("Save picture", save, !canShare && !canCopy),
      button("Copy text", copyText),
      more && button(more.label, async () => { try { await navigator.clipboard.writeText(more.text); said.textContent = more.said; } catch { said.textContent = more.text; } }),
    ].filter(Boolean));
    actions.querySelector("button")?.focus();
  }
  return { open, map, game };
};
})();
