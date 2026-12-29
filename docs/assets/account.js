// The Corner World: the optional account. Signing in with Google keeps the places ticked and the mystery country
// record, and brings them to any device. Without it everything works as before, kept in this browser. The other end
// is account/src/index.js, on this same address under /api/. Nothing is sent until someone signs in.
(() => {
"use strict";

const LINK_KEY = "tcw.account"; // { on: whether this browser belongs to an account, been: { id: 1 or 0 }, play and about: { answer: value }: changes not saved yet }

window.createAccount = (app) => {
  const { h, icon, state, panel, keep, kept } = app;
  let me = { live: false, ready: false, signedIn: false }, said = "", asking = false, timer = 0, busy = false, checked = 0;
  const was = kept(LINK_KEY);
  let link = was && typeof was === "object" ? { on: Boolean(was.on), been: { ...was.been }, play: Boolean(was.play), about: was.about } : { on: false, been: {}, play: false };
  const save = () => keep(LINK_KEY, link);
  const waiting = () => link.play || Object.keys(link.been).length > 0 || Object.keys(link.about || {}).length > 0;

  const send = (path, body, more) => fetch(`api/${path}`, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify(body || {}), ...more });

  const snapshot = () => JSON.stringify([[...app.been].sort(), app.play.record(), Object.entries(app.about.record()).sort()]);
  // What the account has, with anything not saved yet kept on top
  function adopt(theirs) {
    const before = snapshot();
    const been = new Set(theirs.been);
    for (const [id, yes] of Object.entries(link.been)) if (yes) been.add(id); else been.delete(id);
    app.replaceBeen(been);
    if (!link.play) app.play.replace(theirs.play);
    if (theirs.about) app.about.replace({ ...theirs.about, ...link.about });
    return before !== snapshot();
  }
  // The button in the top bar: "Sign in", or a figure once signed in. Not there where accounts aren't
  const button = document.querySelector("#account-btn");
  button.addEventListener("click", () => app.open("account"));
  function showButton() {
    button.hidden = !me.signedIn && !offered();
    button.classList.toggle("in", me.signedIn);
    button.setAttribute("aria-label", me.signedIn ? "Your account" : "Sign in");
    button.title = me.signedIn ? "Your account" : "";
  }
  function redraw(changed) {
    showButton();
    if (changed) { app.paint(); app.play.dot(); }
    // Not under someone part-way through typing a country
    if (state.view ? !(panel.contains(document.activeElement) && document.activeElement.value) : changed && !state.selected) app.render();
  }

  async function check() {
    checked = Date.now();
    try {
      const res = await fetch("api/me");
      if (!res.ok) return;
      me = await res.json();
    } catch { return; } // offline, or a copy of the site with no accounts behind it
    let changed = false;
    if (me.signedIn) {
      // The first time on this browser, everything already here goes into the account
      if (!link.on) { link = { on: true, been: Object.fromEntries([...app.been].map((id) => [id, 1])), play: app.play.record().played > 0 || app.play.record().guesses.length > 0 }; save(); }
      // And the same for About you: an answer the account already has stays as it is
      if (!link.about && me.about) { link.about = Object.fromEntries(Object.entries(app.about.record()).filter(([key]) => !(key in me.about))); save(); }
      changed = adopt(me);
      if (waiting()) flush();
    }
    redraw(changed);
  }

  async function flush(more) {
    clearTimeout(timer);
    if (!me.signedIn || !waiting()) return true;
    if (busy) { timer = setTimeout(flush, 800); return false; }
    busy = true;
    const sent = { ...link.been }, record = link.play ? app.play.record() : undefined, answers = { ...link.about };
    const ids = (yes) => Object.keys(sent).filter((id) => Boolean(sent[id]) === yes);
    try {
      const res = await send("sync", { add: ids(true), remove: ids(false), play: record, about: Object.keys(answers).length ? answers : undefined }, more);
      if (res.status === 401) { me.signedIn = false; redraw(false); return false; }
      if (!res.ok) return false;
      const theirs = await res.json();
      // Anything changed again while that was on its way still has to go
      for (const id of Object.keys(sent)) if (link.been[id] === sent[id]) delete link.been[id];
      for (const key of Object.keys(answers)) if (JSON.stringify(link.about[key]) === JSON.stringify(answers[key])) delete link.about[key];
      if (record && JSON.stringify(record) === JSON.stringify(app.play.record())) link.play = false;
      save();
      if (adopt(theirs)) redraw(true);
      return !waiting();
    } catch { return false; } finally { busy = false; saySaved(); }
  }
  function later() { save(); saySaved(); clearTimeout(timer); timer = setTimeout(flush, 800); }

  async function leave(path) {
    if (path === "signout" && !(await flush())) { said = "Your last changes haven't been saved yet, so you're still signed in. Check your connection and try again."; return app.render(); }
    let ok = false;
    try { ok = (await send(path)).ok; } catch { /* offline */ }
    if (!ok) { said = "That didn't work. Check your connection and try again."; return app.render(); }
    me.signedIn = false; asking = false;
    link = { on: false, been: {}, play: false };
    save();
    // Signed out, this browser is cleared, so the next person to use it starts afresh
    if (path === "signout") { app.replaceBeen(new Set()); app.play.replace({}); app.about.replace({}); }
    said = path === "signout" ? "Signed out. Your answers, places and scores are safe in your account." : "Your account and everything in it are deleted. What you answered, ticked and played is still in this browser.";
    showButton(); app.paint(); app.play.dot(); app.render();
  }

  const googleButton = (to) => h("a", { class: "google", href: `api/auth/google?to=${to}` }, h("img", { src: "assets/google-g.svg", alt: "", width: "18", height: "18" }), "Sign in with Google");
  const offered = () => me.live && !me.signedIn;

  // About you: what makes the scores fit the person. It works the same signed out, kept in this browser
  function aboutYou() {
    const { about } = app, syncs = [];
    const count = h("p", { class: "about-count", role: "status" });
    const clear = h("button", { type: "button", class: "link", text: "Clear answers", onclick: () => { about.clear(); sync(); } });
    const back = h("button", { type: "button", class: "link", text: "Turn on", onclick: () => { about.set("on", true); sync(); } });
    const sync = () => {
      for (const s of syncs) s();
      back.hidden = !about.answered || about.get("on");
      const n = about.count();
      count.textContent = !about.answered ? "Answer any of these and the globe changes to suit you." : !about.get("on") ? "Your answers are switched off." : n ? `${n} ${n === 1 ? "place suits" : "places suit"} you` : "Nothing fits all of that. Change one.";
      clear.hidden = !about.answered;
    };
    const choice = (label, isOn, flip, attrs) => {
      const b = h("button", { type: "button", text: label, ...attrs, onclick: () => { flip(); sync(); } });
      syncs.push(() => b.setAttribute("aria-pressed", String(isOn())));
      return b;
    };
    // A range: a slider with two ends, and what it says. The whole width is "Any", which is no answer
    const ranged = (q) => {
      const said = h("output", { class: "temp-value" });
      let next = null, frame = 0;
      const slider = app.twoEnds({ lo: q.range[0], hi: q.range[1], names: [`${q.label}, from`, `${q.label}, to`],
        says: (v, end) => (q.words ? about.rangeText(q, [v, v]) : app.tempSays(v, end)),
        change: (range) => {
          next = about.cleanRange(q, range);
          said.textContent = about.rangeText(q, next);
          // One redraw of the map a frame, however fast the drag
          frame ||= requestAnimationFrame(() => { frame = 0; about.set(q.key, next); sync(); });
        } });
      slider.track.classList.add(`of-${q.key}`);
      syncs.push(() => { const value = about.get(q.key); slider.set(value || q.range); said.textContent = about.rangeText(q, value); });
      return h("div", { class: "about-range", role: "group", "aria-label": q.label }, h("div", { class: "temp-head" }, h("span", { class: "about-label", text: q.label }), said), slider.track);
    };
    const switched = (q) => {
      const box = h("input", { type: "checkbox", role: "switch", onchange: () => { about.set(q.key, box.checked ? q.yes : ""); sync(); } });
      syncs.push(() => { box.checked = about.get(q.key) === q.yes; });
      return h("label", null, q.label, box);
    };
    const page = [
      h("div", { class: "about-row" }, h("label", { class: "about-label", for: "home", text: "Flying from" }),
        h("select", { id: "home", class: "home-pick", onchange: (e) => { about.set("home", e.target.value); sync(); } },
          about.homes().map(([id, name]) => h("option", { value: id, selected: id === about.get("home"), text: name })))),
      ...about.QUIZ.filter((q) => q.range).map(ranged),
      h("div", { class: "about-switches" }, about.QUIZ.filter((q) => q.yes).map(switched)),
      h("div", { class: "about-likes" }, h("p", { class: "about-label", text: "What you like" }),
        h("div", { class: "chips", role: "group", "aria-label": "What you like" }, about.likes.map((name) =>
          choice(name, () => about.get("likes").includes(name), () => about.set("likes", about.likes.filter((l) => (l === name) !== about.get("likes").includes(l))), { class: "chip" })))),
      h("div", { class: "about-foot" }, count, back, clear),
      h("button", { type: "button", class: "primary about-go", text: "See my places", onclick: () => app.open(null) }),
    ];
    sync();
    return page;
  }

  // Says when everything is saved, and changes as it happens
  const savedNote = h("p", { class: "note", role: "status" });
  function saySaved() {
    const n = app.play.countBeen();
    savedNote.textContent = `Signed in with Google. ${waiting() ? "Saving your latest changes…" : `Saved: your answers, ${n === 1 ? "1 country or territory" : `${n} countries and territories`} and your mystery country scores.`}`;
  }

  function render() {
    saySaved();
    panel.replaceChildren(...[
      h("div", { class: "panel-top" }, h("button", { type: "button", class: "back", onclick: () => app.open(null) }, icon("back"), "All countries")),
      h("h1", { class: "hero", text: "Your account" }),
      said && h("p", { class: "offer", role: "status", text: said }),
      h("h2", { class: "about-title", text: "About you" }),
      ...aboutYou(),
      ...(me.signedIn ? [
        savedNote,
        asking ? h("div", { class: "offer" },
          h("p", { text: "Delete your account and everything saved in it? This can't be undone." }),
          h("div", { class: "play-actions" },
            h("button", { type: "button", class: "primary danger", text: "Delete it", onclick: () => leave("delete") }),
            h("button", { type: "button", class: "small", text: "Keep it", onclick: () => { asking = false; app.render(); } })))
          : h("div", { class: "play-actions account-actions" },
            h("button", { type: "button", class: "small", text: "Sign out", onclick: () => leave("signout") }),
            h("button", { type: "button", class: "small danger", text: "Delete my account", onclick: () => { asking = true; said = ""; app.render(); } })),
      ] : me.ready ? [
        h("div", { class: "keep" }, h("p", { class: "note", text: link.on ? "You've been signed out. Sign in to keep saving." : "Keep your answers, places and scores on all your devices:" }), googleButton("account")),
        h("p", { class: "note" }, "You don't need to sign in. If you do, we keep Google's ID number for you, not your name or email. ", h("a", { class: "link", href: "privacy/", text: "Privacy" })),
      ] : [h("p", { class: "note" }, "Your answers are kept in this browser. ", h("a", { class: "link", href: "privacy/", text: "Privacy" }))]),
      h("p", { class: "note" }, "Found somewhere? We can plan the trip for you. ", h("a", { class: "link", href: "plan/", text: "Plan my trip" })),
    ].filter(Boolean));
  }

  // Coming back to the page: another device may have added something
  document.addEventListener("visibilitychange", () => {
    if (document.hidden) { if (waiting()) flush({ keepalive: true }); }
    else if (me.signedIn && Date.now() - checked > 30000) check();
  });
  addEventListener("online", () => flush());

  return {
    check, render,
    failed() { said = "Google sign-in didn't finish. Please try again."; },
    opened() { asking = false; },
    closed() { said = ""; },
    noteBeen(id, yes) { if (link.on) { link.been[id] = yes ? 1 : 0; later(); } },
    noteAbout(key, value) { if (link.on) { link.about = { ...link.about, [key]: value }; later(); } },
    notePlay() { if (link.on) { link.play = true; later(); } },
    get signedIn() { return me.signedIn; },
    // The line at the foot of the game and Where I've been
    footnote(to) {
      if (me.signedIn) return h("p", { class: "note", text: "Saved in your account." });
      if (!offered()) return null;
      return h("div", { class: "keep" }, h("p", { class: "note", text: link.on ? "You've been signed out. Sign in to keep saving." : "Keep this on all your devices:" }), googleButton(to));
    },
    menu: () => ["👤", "Your account", app.about.answered ? "About you, and your places" : "Tell us what suits you"],
  };
};
})();
