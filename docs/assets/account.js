// The Corner World: the optional account. Signing in with Google keeps the places ticked and the mystery country
// record, and brings them to any device. Without it everything works as before, kept in this browser. The other end
// is account/src/index.js, on this same address under /api/. Nothing is sent until someone signs in.
(() => {
"use strict";

const LINK_KEY = "tcw.account"; // { on: whether this browser belongs to an account, been: { id: 1 or 0 } and play: changes not saved yet }

window.createAccount = (app) => {
  const { h, icon, state, panel, keep, kept } = app;
  let me = { live: false, ready: false, signedIn: false }, said = "", asking = false, timer = 0, busy = false, checked = 0;
  const was = kept(LINK_KEY);
  let link = was && typeof was === "object" ? { on: Boolean(was.on), been: { ...was.been }, play: Boolean(was.play) } : { on: false, been: {}, play: false };
  const save = () => keep(LINK_KEY, link);
  const waiting = () => link.play || Object.keys(link.been).length > 0;

  const send = (path, body, more) => fetch(`api/${path}`, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify(body || {}), ...more });

  // What the account has, with anything not saved yet kept on top
  function adopt(theirs) {
    const before = JSON.stringify([[...app.been].sort(), app.play.record()]);
    const been = new Set(theirs.been);
    for (const [id, yes] of Object.entries(link.been)) if (yes) been.add(id); else been.delete(id);
    app.replaceBeen(been);
    if (!link.play) app.play.replace(theirs.play);
    return before !== JSON.stringify([[...app.been].sort(), app.play.record()]);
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
    const sent = { ...link.been }, record = link.play ? app.play.record() : undefined;
    const ids = (yes) => Object.keys(sent).filter((id) => Boolean(sent[id]) === yes);
    try {
      const res = await send("sync", { add: ids(true), remove: ids(false), play: record }, more);
      if (res.status === 401) { me.signedIn = false; redraw(false); return false; }
      if (!res.ok) return false;
      const theirs = await res.json();
      // Anything changed again while that was on its way still has to go
      for (const id of Object.keys(sent)) if (link.been[id] === sent[id]) delete link.been[id];
      if (record && JSON.stringify(record) === JSON.stringify(app.play.record())) link.play = false;
      save();
      if (adopt(theirs)) redraw(true);
      return !waiting();
    } catch { return false; } finally { busy = false; }
  }
  function later() { save(); clearTimeout(timer); timer = setTimeout(flush, 800); }

  async function leave(path) {
    if (path === "signout" && !(await flush())) { said = "Your last changes haven't been saved yet, so you're still signed in. Check your connection and try again."; return app.render(); }
    let ok = false;
    try { ok = (await send(path)).ok; } catch { /* offline */ }
    if (!ok) { said = "That didn't work. Check your connection and try again."; return app.render(); }
    me.signedIn = false; asking = false;
    link = { on: false, been: {}, play: false };
    save();
    // Signed out, this browser is cleared, so the next person to use it starts afresh
    if (path === "signout") { app.replaceBeen(new Set()); app.play.replace({}); }
    said = path === "signout" ? "Signed out. Your places and scores are safe in your account." : "Your account and everything in it are deleted. What you ticked and played is still in this browser.";
    showButton(); app.paint(); app.play.dot(); app.render();
  }

  const googleButton = (to) => h("a", { class: "google", href: `api/auth/google?to=${to}` }, h("img", { src: "assets/google-g.svg", alt: "", width: "18", height: "18" }), "Sign in with Google");
  const offered = () => me.live && !me.signedIn;

  function render() {
    const n = app.play.countBeen();
    panel.replaceChildren(...[
      h("div", { class: "panel-top" }, h("button", { type: "button", class: "back", onclick: () => app.open(null) }, icon("back"), "All countries")),
      h("h1", { class: "hero", text: me.signedIn ? "Your account" : "Sign in" }),
      said && h("p", { class: "offer", role: "status", text: said }),
      ...(me.signedIn ? [
        h("p", { class: "note", text: `Signed in with Google. ${waiting() ? "Saving your latest changes…" : `Saved: ${n === 1 ? "1 country or territory" : `${n} countries and territories`}, and your mystery country scores.`}` }),
        h("p", { class: "note", text: "Sign in on another phone or computer and they'll be there too." }),
        asking ? h("div", { class: "offer" },
          h("p", { text: "Delete your account and everything saved in it? This can't be undone." }),
          h("div", { class: "play-actions" },
            h("button", { type: "button", class: "primary danger", text: "Delete it", onclick: () => leave("delete") }),
            h("button", { type: "button", class: "small", text: "Keep it", onclick: () => { asking = false; app.render(); } })))
          : h("div", { class: "play-actions account-actions" },
            h("button", { type: "button", class: "small", text: "Sign out", onclick: () => leave("signout") }),
            h("button", { type: "button", class: "small danger", text: "Delete my account", onclick: () => { asking = true; said = ""; app.render(); } })),
      ] : me.ready ? [
        h("p", { class: "note", text: link.on ? "You've been signed out. Sign in again to keep saving." : "Keep the places you've been, your scores and your run of days, on every phone and computer you use." }),
        h("p", null, googleButton("account")),
        h("p", { class: "note", text: "You don't need an account to use anything here. We keep Google's ID number for you, not your name or email address." }),
      ] : [h("p", { class: "note", text: "Accounts aren't open yet. Everything you tick and play is kept in this browser." })]),
      h("p", { class: "note" }, h("a", { class: "link", href: "privacy/", text: "Privacy" })),
    ].filter(Boolean));
    app.fit(panel.lastElementChild);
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
    notePlay() { if (link.on) { link.play = true; later(); } },
    get signedIn() { return me.signedIn; },
    // The line at the foot of the game and Where I've been
    footnote(to) {
      if (me.signedIn) return h("p", { class: "note", text: "Saved in your account." });
      if (!offered()) return null;
      return h("div", { class: "keep" }, h("p", { class: "note", text: link.on ? "You've been signed out. Sign in to keep saving." : "Keep this on all your devices:" }), googleButton(to));
    },
    menu: () => (me.signedIn ? ["👤", "Your account", "Signed in"] : offered() ? ["👤", "Sign in", "Keep your places and scores"] : null),
  };
};
})();
