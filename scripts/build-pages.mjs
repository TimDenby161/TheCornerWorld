// Writes the privacy notice and the terms, the footers of the planning and sample pages, and the
// sitemap, from docs/data/site.json. Run with `npm run build:pages` after changing site.json.
// Needs no `npm install`.
import { readFileSync, writeFileSync, mkdirSync, rmSync } from "node:fs";

const out = new URL("../docs/", import.meta.url);
const read = (name) => JSON.parse(readFileSync(new URL(`data/${name}.json`, out), "utf8"));
const site = read("site");
const counter = Boolean(site.analyticsToken); // Cloudflare's visit counter is on (scripts/beacon.mjs)

const NAME = "The Corner World";
// Who runs the site. The law on selling online (the E-Commerce Regulations 2002) asks for the trader's
// name, a postal address and an email address on the site: they are `trader` and `contactEmail` in site.json.
const trader = { name: "", address: "", ...site.trader };
const UPDATED = "23 December 2026"; // when the privacy notice or the terms last changed: change it with them
const ODBL = `<a href="https://opendatacommons.org/licenses/odbl/1-0/">ODbL</a>`;
// The same policy as the map page
const CSP = "default-src 'self'; script-src 'self'; style-src 'self'; img-src 'self'; connect-src 'self'; object-src 'none'; base-uri 'none'; form-action 'none'";

const base = /^https:\/\//.test(site.url || "") ? site.url.replace(/\/*$/, "/") : "";
const esc = (s) => String(s).replace(/[&<>"]/g, (ch) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[ch]);
// `up` is the way back to docs/ from the page; `path` is the page's place under it
function page({ up, path, title, description, index, body, footer, script }) {
  return `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover">
<meta http-equiv="Content-Security-Policy" content="${CSP}">
<meta name="referrer" content="strict-origin-when-cross-origin">
<title>${esc(title)}</title>
<meta name="description" content="${esc(description)}">
${index ? "" : `<meta name="robots" content="noindex">\n`}${base ? `<link rel="canonical" href="${esc(base + path)}">\n<meta property="og:url" content="${esc(base + path)}">\n` : ""}<meta property="og:title" content="${esc(title)}">
<meta property="og:description" content="${esc(description)}">
<meta property="og:type" content="article">
${base ? `<meta property="og:image" content="${esc(base)}assets/share.png">\n<meta property="og:image:width" content="1200">\n<meta property="og:image:height" content="630">\n<meta name="twitter:card" content="summary_large_image">\n` : ""}<link rel="icon" type="image/svg+xml" href="${up}favicon.svg">
<link rel="apple-touch-icon" href="${up}apple-touch-icon.png">
<link rel="manifest" href="${up}manifest.webmanifest">
<meta name="apple-mobile-web-app-title" content="Corner World">
<meta name="theme-color" content="#2a78d6">
<script src="${up}assets/theme.js"></script>
<link rel="stylesheet" href="${up}assets/styles.css">
<link rel="stylesheet" href="${up}assets/menu.css">
</head>
<body class="page">
<header class="app-bar">
  <button type="button" class="menu-btn" id="menu-btn" aria-label="Menu" aria-haspopup="dialog" aria-expanded="false"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 7h16M4 12h16M4 17h16"/></svg></button>
  <a class="brand" href="${up}"><span class="brand-mark" aria-hidden="true"></span><span>${NAME}</span></a>
  <a class="to-globe" href="${up}"><span class="long">Back to the </span>globe</a>
</header>
<main>
${body}
<p class="credits">Country facts: mledoze/countries (${ODBL}). Airports: OurAirports.</p>
${footer === "short" ? `<p class="credits"><a href="${up}places/">All places</a> · <a href="${up}where-to-go/">Where to go by month</a> · <a href="${up}privacy/">Privacy</a> · <a href="${up}terms/">Terms</a>${emailFoot}</p>` : legal(up)}
<p class="credits">Also from The Corner: <a href="https://thecornerfc.com/">The Corner FC</a> (football ranks and predictions) · <a href="https://thecornertt.pages.dev/">The Corner TT</a> (table tennis ranking points)</p>
</main>
<script src="${up}assets/menu.js"></script>${script ? `\n<script src="${up}assets/${script}"></script>` : ""}
</body>
</html>
`;
}

// The monthly email (`emails` in site.json): a link out to its sign-up page on Kit. Empty if it isn't set.
const emails = /^https:\/\//.test(site.emails?.url || "") ? site.emails : null;
const emailFoot = emails ? ` · <a href="${esc(emails.url)}" target="_blank" rel="noopener">Monthly email</a>` : "";
const emailLine = emails ? `<p class="note"><a href="${esc(emails.url)}" target="_blank" rel="noopener">${esc(emails.label)}</a>: ${esc(emails.text)}</p>` : "";

// The line at the foot of every page: who runs the site, and the privacy notice and terms
function legal(up) {
  const who = trader.name ? `${NAME} is run by ${esc(trader.name)}, a sole trader${trader.address ? `, at ${esc(trader.address)}` : ""}. ` : "";
  return `<p class="credits">${who}<a href="${up}privacy/">Privacy</a> · <a href="${up}terms/">Terms</a>${emailFoot}</p>`;
}

// The privacy notice: what the site and the planning service keep about people, why, and for how long.
// If what is collected changes (the brief form, payments, the mailing list), change this page with it,
// and UPDATED above.
const mail = site.contactEmail ? `<a href="mailto:${esc(site.contactEmail)}">${esc(site.contactEmail)}</a>` : "";
const contactLine = [mail && `email ${mail}`, trader.address && `write to ${esc(trader.name)}, ${esc(trader.address)}`].filter(Boolean).join(", or ");

mkdirSync(new URL("privacy/", out), { recursive: true });
writeFileSync(new URL("privacy/index.html", out), page({
  up: "../", path: "privacy/",
  title: `Privacy | ${NAME}`,
  description: "What The Corner World keeps about you, why, and how to have it deleted.",
  index: true,
  body: `<h1>Privacy</h1>
<p class="lede">You can use the map without telling us anything. This page is about what happens if you ask us to plan a trip, pay us, join our emails, or sign in.</p>
<p class="muted">Last updated ${UPDATED}.</p>
<h2 class="section">Who we are</h2>
<p class="note">${NAME} is run by ${esc(trader.name || "its owner")}, a sole trader in the UK, who decides how your information is used (the "controller", in the words of UK data protection law).${contactLine ? ` To ask anything about your information, ${contactLine}.` : ""}</p>

<h2 class="section">If you ask us to plan a trip</h2>
<ul class="tips">
<li><b>Your brief:</b> the form on our planning page opens your own email app, so what you send reaches us as an email: your name, your email address and the details of your trip, which may include who is travelling (and children's ages) and anything you tell us about mobility or health. We keep it, and our emails with you, in our Gmail account, to plan your trip and make the changes you ask for. Please only tell us about health or mobility what we need to plan around.</li>
<li><b>Your trip page:</b> we publish it on this site locked with a password that only you are sent. Without the password it can't be read, even by someone who finds the file. Its address doesn't include your name.</li>
<li><b>Paying:</b> payments are handled by Stripe. We see your name, email address and what you paid, never your card details.</li>
</ul>
<p class="note"><b>Why we may use it:</b> to agree and carry out our contract with you (UK GDPR Article 6(1)(b)). Anything you tell us about health or mobility is used only with your consent, which you give by sending it and can withdraw at any time. Payment records we keep because tax law requires it (Article 6(1)(c)).</p>
<p class="note"><b>How long:</b> your brief, our emails and your trip page until two years after we deliver the page, so we can answer questions about the trip, unless you ask us to delete them sooner. Payment records for six years, as UK tax law requires.</p>

<h2 class="section">If you join our emails</h2>
<p class="note">Our mailing list is kept by Kit (kit.com). We hold your email address (and your name, if you give it) and use it only to send you our emails: one a month on where to go next, and the launch offer code if you asked for it. We do this because you agreed to it (Article 6(1)(a)). Every email has a link to unsubscribe, which removes you at once, and we keep your address until you do.</p>

<h2 class="section">If you sign in</h2>
<p class="note">An account is optional: the map, the mystery country and Where I've been all work without one. If you press Sign in with Google, Google tells us its ID number for you and your email address. We keep the ID number, so we know it's you next time, and don't keep the email address or your name. With it we keep the places you tick as been to, your guesses, scores and run of days in the mystery country, and when you last used the account.</p>
<p class="note"><b>Why we may use it:</b> to give you the account you asked for (UK GDPR Article 6(1)(b)), and for nothing else.</p>
<p class="note"><b>Cookies:</b> signing in sets one cookie that keeps you signed in, for a year from when you last used it, and one that lasts ten minutes while you sign in. Both are needed for signing in to work, and neither is used to follow you.</p>
<p class="note"><b>How long:</b> until you press Delete my account on the account page, which deletes it all at once, or until you haven't used it for two years. Our database's safety copies are gone within 30 days after that. Signing out clears your places and scores from that browser and keeps them in your account.</p>

<h2 class="section">When you visit the site</h2>
<ul class="tips">
<li><b>Affiliate links:</b> the home page (and only the home page) loads a script from Travelpayouts, an affiliate network. It turns some links to booking sites into affiliate links, so if you book through one we may earn a small commission at no cost to you. Travelpayouts may record that you clicked such a link and use cookies to credit the booking; their own privacy notice covers this.${counter ? "" : " Every other page loads nothing from other websites."}</li>
${counter ? `<li><b>Visit counter:</b> every page except a client's own trip page loads Cloudflare Web Analytics, a small script from Cloudflare that counts the visit: which page, the site that sent you (if your browser says), your country, and the kind of browser and device. It sets no cookies, keeps nothing in your browser, and doesn't follow you across sites; we see totals only, never who you are. We use these totals to see how the site is used and which links bring people, which is our legitimate interest (UK GDPR Article 6(1)(f)). There is no advertising, and we set no cookies of our own unless you sign in.</li>` : `<li><b>No analytics:</b> the site has no analytics scripts, no advertising and no cookies of its own. We never see what you click or which places you look at.</li>`}
<li><b>Hosting:</b> the site is stored on GitHub Pages and reaches you through Cloudflare, which speeds it up and protects it from attacks. Like any web host, both record the internet (IP) address of each visit in their logs, to keep the service running and secure.</li>
<li><b>Visit counts:</b> Cloudflare gives us totals only: how many visits and page views each day, which pages were opened, and the country visits came from. We never see your IP address or anything else that identifies you. We use these totals to see how the site is used, which is our legitimate interest (UK GDPR Article 6(1)(f)).</li>
<li><b>Your browser:</b> your choice of light or dark, where you fly from, the places you tick as been to, your answers to the For you questions, your guesses and run of days in the mystery country game, whether you hid the monthly email card, and, on a trip page, the changes you make and the page's password (so you aren't asked again) are kept in your own browser's storage (localStorage). They are never sent to us or anyone else, except that the places you tick and your mystery country record go into your account if you sign in. Clearing your browser's site data removes them. If you share your Where I've been map, the link itself lists the places you ticked, so anyone you give it to can see them.</li>
<li><b>Links:</b> links to other sites, such as GOV.UK or booking sites, take you to sites with their own privacy notices.</li>
</ul>

<h2 class="section">Who else handles it</h2>
<p class="note">Only the companies that run the services above for us: Google (Gmail, and signing in), Stripe (payments), Kit (our emails), GitHub (hosting) and Cloudflare (delivering the site, counting visits and keeping accounts, in the European Union). Each may only use it to provide that service. Some of them hold it in the United States; where they do, it is protected by the UK's data bridge with the US (the UK Extension to the EU-US Data Privacy Framework) or by the standard data protection contracts approved for the UK. We never sell your information or share it for advertising.</p>

<h2 class="section">Your rights</h2>
<p class="note">You can ask for a copy of what we hold about you, or for it to be corrected or deleted, ask us to stop or limit using it, or object to how we use it, and you can withdraw any consent you have given${mail ? `, by emailing ${mail}` : ""}. We will reply within a month. If you are unhappy with how we have handled it, you can complain to the Information Commissioner's Office (<a href="https://ico.org.uk/make-a-complaint/">ico.org.uk</a>).</p>

<h2 class="section">Changes</h2>
<p class="note">If we change what we collect or how we use it, we will update this page and the date at the top. If you are a client, we'll tell you about a change that affects you by email.</p>`,
}));

// The terms for the paid trip-planning service (docs/plan/), and for using the free site. The Consumer
// Contracts Regulations 2013 decide much of what's here: who we are, the price, the 14-day right to cancel
// and the model cancellation form. The plans and their prices also appear in docs/plan/index.html,
// docs/assets/plan.js and the travel-plan-client skill: keep them in step.
mkdirSync(new URL("terms/", out), { recursive: true });
writeFileSync(new URL("terms/index.html", out), page({
  up: "../", path: "terms/",
  title: `Terms | ${NAME}`,
  description: "The terms for The Corner World's trip planning service and for using the site.",
  index: true,
  body: `<h1>Terms</h1>
<p class="lede">The terms for our trip planning service, and for using the map. They're written to be read, so please do: when you pay for a trip page, you're agreeing to them.</p>
<p class="muted">Last updated ${UPDATED}.</p>

<h2 class="section">Who we are</h2>
<p class="note">${NAME} is run by ${esc(trader.name || "its owner")}, a sole trader in the UK${trader.address ? `, at ${esc(trader.address)}` : ""}. We are not registered for VAT, so no VAT is added to our prices.${mail ? ` You can reach us at ${mail}.` : ""}</p>

<h2 class="section">What you're buying</h2>
<p class="note">A trip page: a web page made for your trip, with the route, every day hour by hour, an estimate of every cost in pounds for your group, and a list of what to book. It's a plan only. We don't book or sell any travel (see "What we don't do" below).</p>
<ul class="tips">
<li><b>Short trip, £79:</b> up to 7 days and up to 3 stops, with 1 round of changes.</li>
<li><b>Standard, £149:</b> 8 to 16 days and up to 7 stops in one or two countries, with flights and the order of stops worked out, entry and visa notes for UK passports, and 2 rounds of changes.</li>
<li><b>Big trip, £229:</b> 17 days or more, or 3 or more countries, with as many stops as the trip needs, another way to do the route with the cost of each, and 3 rounds of changes.</li>
</ul>
<p class="note">Prices are in pounds and are for the whole page, whatever the size of your group.</p>

<h2 class="section">How it works</h2>
<ul class="tips">
<li><b>Your brief:</b> you send us the form on our planning page. We reply within one working day with any questions, the plan that fits and a link to pay.</li>
<li><b>Our contract:</b> it starts when you pay. Nothing is charged before then.</li>
<li><b>Delivery:</b> we send you your trip page within 5 working days of your payment, or of your answers to our questions if those come later. If we can't, we'll tell you why and when it will be ready, and you can cancel for a full refund.</li>
<li><b>Changes:</b> a round of changes is one list of changes sent in one email, such as "more beach, one stop fewer". We make each round within 3 working days. Ask for them within 6 months of delivery and before your trip starts. Changes that turn it into a different trip (a new country, or many more days) may need a different plan: we'll agree that with you before doing anything.</li>
<li><b>Places we won't plan:</b> if the UK government advises against all travel, or all but essential travel, to somewhere in your brief, we'll tell you before you pay, and won't plan travel there.</li>
</ul>

<h2 class="section" id="cancel">Your right to cancel</h2>
<p class="note">You have 14 days from the day you pay to cancel, without giving a reason. To cancel, tell us clearly by email; you can use the form at the end of these terms, but you don't have to.</p>
<ul class="tips">
<li><b>If we haven't started:</b> we refund you in full.</li>
<li><b>If you asked us to start straight away</b> and cancel before your page is delivered, we refund what you paid less a fair amount for the work we've done by the time you tell us.</li>
<li><b>Once your page is delivered</b>, if you asked us to start within the 14 days and agreed that you'd lose the right to cancel once it was delivered, you can no longer cancel. We ask you to confirm both when we send the payment link, because we can only start work early if you want us to.</li>
</ul>
<p class="note">We refund you within 14 days of your cancelling, to the card you paid with.</p>

<h2 class="section">If you're not happy</h2>
<p class="note">The rounds of changes are there to get it right. If, after you've used them, your page still doesn't give you what we agreed, tell us and we'll refund you in full. We must plan your trip with reasonable care and skill: nothing here takes away your rights under the Consumer Rights Act 2015.</p>

<h2 class="section">What we don't do</h2>
<ul class="tips">
<li><b>We don't book or sell travel.</b> You book flights, hotels, transport and tours directly, and your contract for each is with that company. Your trip isn't a package holiday and isn't ATOL protected: you keep the protection of the company and the card you pay with.</li>
<li><b>We don't promise prices or timetables.</b> We research each one when we plan, and mark anything we couldn't confirm. Prices, timetables, opening hours and entry rules change: check them, especially visas and passport rules, before you book or travel.</li>
<li><b>We don't replace official advice or insurance.</b> Read the UK government's travel advice for every country you visit, get travel insurance, and check health advice and vaccinations (<a href="https://www.travelhealthpro.org.uk/">travelhealthpro.org.uk</a>).</li>
</ul>

<h2 class="section">Our responsibility to you</h2>
<p class="note">If we break these terms or don't plan with reasonable care and skill, we are responsible for loss you suffer that was a foreseeable result. We aren't responsible for what the companies you book with do or fail to do, for changes to prices, timetables or entry rules after we planned, or for events outside our control such as strikes, weather or closures. Apart from that, our total responsibility to you is limited to what you paid us. None of this limits our responsibility where the law doesn't allow it to be limited, such as for death or injury caused by our negligence, or for fraud.</p>

<h2 class="section">Your trip page</h2>
<p class="note">Your page is for you and the people travelling with you. Please don't sell it or publish it. We keep it online until two years after delivery, or until you ask us to take it down; save a copy if you want it for longer. Changes you make on the page are kept on your device.</p>

<h2 class="section" id="launch-offer">The launch offer</h2>
<p class="note">Half price on any one plan for our first five clients. The code comes from joining our emails, and is entered when you pay. One use per client, and only on your first order. It ends when five clients have used it, and we'll take the offer off the planning page then. We'd love an honest review afterwards, but you don't have to give one to get the offer.</p>

<h2 class="section">Reviews</h2>
<p class="note">We may ask what you thought. Say whatever you think, or nothing at all: we never pay for, reward or edit reviews. If you had the launch offer and leave a review, please mention that you had a discount.</p>

<h2 class="section">The free map</h2>
<p class="note">The map is free to use, for ideas and planning. The scores we give countries are our own opinion, not a safety assessment: for safety, read the UK government's travel advice. We try to keep them accurate but can't promise they are complete or up to date, so check anything important before you rely on it. Some booking links may earn us a commission, at no cost to you; we say so where they appear. Linked sites aren't ours and we aren't responsible for them.</p>

<h2 class="section">Complaints, and the law</h2>
<p class="note">If something's wrong, email us${mail ? ` at ${mail}` : ""} and we'll reply within 5 working days. These terms are governed by the law of England and Wales. If you live in Scotland or Northern Ireland, you can also bring a claim in your own courts. We may update these terms; the version on the day you paid applies to your trip page.</p>

<h2 class="section">Cancellation form</h2>
<p class="note">If you'd like to use it, copy this into an email to us:</p>
<blockquote class="note">To ${esc(trader.name || NAME)}, ${NAME}${trader.address ? `, ${esc(trader.address)}` : ""}${site.contactEmail ? `, ${esc(site.contactEmail)}` : ""}:<br>
I hereby give notice that I cancel my contract for the supply of the following service: [your plan and trip].<br>
Paid on: [date].<br>
Name: [your name].<br>
Address: [your address].<br>
Date: [today's date].</blockquote>`,
}));

// The planning and sample-trip pages are written by hand, but their footers say who runs the site, from site.json
for (const page of ["plan/index.html", "samples/index.html"]) {
  const planPage = new URL(page, out);
  writeFileSync(planPage, readFileSync(planPage, "utf8").replace(/(<!-- trader: [^>]*-->)[\s\S]*?(<!-- \/trader -->)/,
  (all, open, close) => `${open}© ${NAME}${trader.name ? `, run by ${esc(trader.name)}, a sole trader${trader.address ? `, ${esc(trader.address)}` : ""}` : ""}${close}`));
}

// ---------- A page for every place with its own scores (docs/places/<slug>/) ----------
// So search engines and shared links reach each place: "Best time to visit Japan", its scores, top three things
// to do, the weather month by month and the travel advice, with a link that opens it on the globe (#c=JPN).
// Written from the same data files as the map. The overall score here leaves out flights (the map adds them from
// the visitor's home, which a fixed page can't know), and says so. The trader's address stays on the privacy and
// terms pages, not repeated on hundreds of these.
const countries = read("countries"), ratings = read("ratings"), activities = read("activities"), weather = read("weather");
// Warnings (a war, say): Safety is held down while one is on; ratings.json keeps the normal-times score. As in app.js.
let warnings = {};
try { warnings = read("warnings"); } catch { /* none */ }
const SAFETY = ratings.categories.indexOf("Safety");
const byId = new Map(countries.map((c) => [c.id, c]));
const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
const MONTH_NAMES = ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"];
const RATING = { G: "Great", O: "Okay", B: "Bad" };
const GREAT = 8, SKI_NORTH = [12, 1, 2, 3], SKI_SOUTH = [6, 7, 8, 9]; // as in assets/app.js
const LETTERS = { ø: "o", æ: "ae", œ: "oe", ß: "ss", ł: "l", đ: "d", ð: "d", þ: "th", ı: "i", ħ: "h" };
const slugify = (s) => s.toLowerCase().replace(/[øæœßłđðþıħ]/g, (ch) => LETTERS[ch]).normalize("NFKD").replace(/[̀-ͯ]/g, "").toLowerCase().replace(/&/g, " and ")
  .replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "");

function monthRanges(months) { // as in assets/app.js
  const on = MONTHS.map((_, i) => months.includes(i + 1));
  if (on.every(Boolean)) return "All year";
  const runs = [];
  for (let i = 0; i < 12; i++) {
    if (!on[i] || on[(i + 11) % 12]) continue;
    let j = i;
    while (on[(j + 1) % 12]) j = (j + 1) % 12;
    runs.push(i === j ? MONTHS[i] : `${MONTHS[i]}–${MONTHS[j]}`);
  }
  return runs.join(", ");
}

const places = countries.filter((c) => ratings.scores[c.id]);
// Whether the owner has checked a place's scores (`checked` in ratings.json, through npm run rate). A state or
// region with no scores of its own is checked when its country is. As isChecked in assets/app.js.
const checkedSet = new Set(ratings.checked || []);
const warningOf = (c) => warnings[c.id] || (c.within && !ratings.scores[c.id] && warnings[c.within]) || null;
const isChecked = (c) => checkedSet.has(c.id) || Boolean(c.within && !ratings.scores[c.id] && checkedSet.has(c.within));
const slugOf = new Map();
for (const c of places) { // a region carries its country's name unless it already has it: "spain-andalusia"
  const parent = c.within && byId.get(c.within);
  let slug = slugify(parent && !c.name.includes(parent.name) ? `${parent.name} ${c.name}` : c.name);
  while ([...slugOf.values()].includes(slug)) slug += `-${c.id.toLowerCase()}`;
  slugOf.set(c.id, slug);
}

function placeFacts(c) {
  const all = ratings.scores[c.id], n = ratings.categories.length;
  const parts = all.slice(0, n), likes = all.slice(n);
  const warning = warningOf(c);
  let normalSafety = null;
  if (warning?.safety != null && SAFETY >= 0 && parts[SAFETY] > warning.safety) { normalSafety = parts[SAFETY]; parts[SAFETY] = warning.safety; }
  const six = [...parts, ...(likes.length ? [Math.max(...likes)] : [])];
  const overall = Math.round(six.reduce((a, b) => a + b, 0) / six.length * 10) / 10;
  const w = weather[c.id] || weather[c.within];
  const great = w?.m?.flatMap((m, i) => (m[3] === "G" ? [i + 1] : [])) || [];
  const seasons = { ...(w?.s || {}) };
  const ski = ratings.interests.indexOf("Skiing");
  if (ski >= 0 && likes[ski] >= GREAT) seasons.Skiing = c.lat < 0 ? SKI_SOUTH : SKI_NORTH;
  const when = [great.length && `Great weather ${monthRanges(great)}`,
    ...Object.entries(seasons).map(([what, months]) => `${what} ${monthRanges(months)}`)].filter(Boolean);
  return { parts, likes, overall, w, great, when, warning, normalSafety, todo: activities[c.id] || [] };
}

function placePage(c) {
  const f = placeFacts(c), parent = c.within && byId.get(c.within), slug = slugOf.get(c.id);
  const full = parent ? `${c.name}, ${parent.name}` : c.name;
  const scoreRows = [...ratings.categories.map((name, i) => [name, f.parts[i]]), ...ratings.interests.map((name, i) => [name, f.likes[i]])]
    .filter(([, v]) => v != null)
    .map(([name, v]) => `<tr><th scope="row">${esc(name)}</th><td>${v}</td><td>${name === "Safety" && f.normalSafety != null ? `${f.normalSafety} normally` : v >= GREAT ? "Great" : ""}</td></tr>`).join("\n");
  const advice = c.advice ?? parent?.advice;
  const warningBox = f.warning ? `<div class="warning" role="note"><p class="warning-title">⚠ ${esc(f.warning.title)}</p><p>${esc(f.warning.text)}${f.normalSafety != null ? ` Safety is scored ${f.parts[SAFETY]} while it lasts (${f.normalSafety} normally).` : ""}</p>${advice != null ? `<p><a href="https://www.gov.uk/foreign-travel-advice/${esc(advice)}" target="_blank" rel="noopener">Read the UK government's travel advice</a> before you book.</p>` : ""}</div>` : "";
  const weatherRows = (f.w?.m || []).map((m, i) =>
    `<tr${m[3] === "G" ? ' class="on"' : ""}><th scope="row"><a href="../../where-to-go/${MONTH_NAMES[i].toLowerCase()}/">${MONTH_NAMES[i]}</a></th><td>${m[0]}°</td><td>${m[1]}°</td><td>${m[2]} mm</td><td>${RATING[m[3]] || ""}</td></tr>`).join("\n");
  const areas = places.filter((p) => p.within === c.id);
  const greatFor = ratings.categories.filter((_, i) => f.parts[i] >= GREAT).concat(ratings.interests.filter((_, i) => f.likes[i] >= GREAT));
  const where = c.town || c.capital;
  const facts = [
    parent && ["Part of", `<a href="../${esc(slugOf.get(parent.id))}/">${esc(parent.flag || "")} ${esc(parent.name)}</a>`],
    where && [c.town ? "Main town" : "Capital", esc(where)],
    c.subregion && ["Region", esc(c.subregion)],
    c.currencies?.length && ["Currency", esc(c.currencies.join(", "))],
    c.languages?.length && ["Languages", esc(c.languages.slice(0, 4).join(", "))],
  ].filter(Boolean);
  const description = [`${full} scores ${f.overall.toFixed(1)} out of 10 on The Corner World.`,
    f.when.length ? `Best time to visit: ${f.when.join("; ")}.` : "",
    f.todo.length ? `Top things to do: ${f.todo.slice(0, 2).join("; ")}.` : ""].filter(Boolean).join(" ");
  const body = `
<p class="back-link"><a href="../">All places</a>${parent ? ` · <a href="../${esc(slugOf.get(parent.id))}/">${esc(parent.name)}</a>` : ""}</p>
<div class="dest-head"><p class="flag big" aria-hidden="true">${esc(c.flag || "")}</p><div><h1>${esc(c.name)}</h1><p class="lede">${parent ? `${esc(parent.name)} · ` : ""}${esc(c.subregion || c.region || "")}</p></div></div>
${warningBox}
<div class="stats">
  <p class="stat"><span class="stat-v">${f.overall.toFixed(1)}</span><span class="stat-l">out of 10, before flights</span></p>
  <p class="stat"><span class="stat-v">${esc(f.great.length ? monthRanges(f.great) : "None")}</span><span class="stat-l">great weather</span></p>
</div>
${greatFor.length ? `<p class="great-for">Great for</p>\n<ul class="tags">${greatFor.map((g) => `<li class="tag">${esc(g)}</li>`).join("")}</ul>` : ""}
<p><a class="primary cta" href="../../#c=${encodeURIComponent(c.id)}">See ${esc(c.name)} on the globe</a></p>
${f.todo.length ? `<h2 class="section">Top 3 things to do</h2>\n<ol class="top3">${f.todo.map((t) => `<li>${esc(t)}</li>`).join("")}</ol>` : ""}
<h2 class="section">Best time to visit ${esc(c.name)}</h2>
<p>${f.when.length ? esc(f.when.join(" · ")) : "No month has great weather; okay months are marked below."}</p>
${weatherRows ? `<table class="place-table"><caption>Average weather${f.w?.at ? ` at ${esc(f.w.at)}` : where ? ` around ${esc(where)}` : ""}, 2015 to 2024</caption>
<thead><tr><th scope="col">Month</th><th scope="col">High</th><th scope="col">Low</th><th scope="col">Rain</th><th scope="col">Weather</th></tr></thead>
<tbody>
${weatherRows}
</tbody></table>` : ""}
${emailLine}
<h2 class="section">Scores out of 10</h2>
${isChecked(c) ? `<p class="checked-line"><span class="checked">✓ Checked</span> These scores have been checked by hand.</p>\n` : ""}<table class="place-table"><tbody>
${scoreRows}
</tbody></table>
<p class="note">Our own judgement of each category. The overall score is the average of the five categories and the best interest. On the globe, Budget also counts the flights from where you live. <a href="../../scores/">How the scores work</a>.</p>
${facts.length ? `<h2 class="section">Facts</h2>\n<dl class="facts">${facts.map(([k, v]) => `<dt>${k}</dt><dd>${v}</dd>`).join("")}</dl>` : ""}
${areas.length ? `<h2 class="section">Explore by area</h2>\n<ul class="tags">${areas.map((a) => `<li><a class="tag" href="../${esc(slugOf.get(a.id))}/">${esc(a.name)}</a></li>`).join("")}</ul>` : ""}
${c.advice != null ? `<h2 class="section">Before you go</h2>\n<p class="note">Read the <a href="https://www.gov.uk/foreign-travel-advice/${esc(c.advice)}" target="_blank" rel="noopener">UK government's travel advice for ${esc(parent ? parent.name : c.name)}</a>.</p>` : ""}
<h2 class="section">Want it planned for you?</h2>
<p class="note">A trip page for ${esc(c.name)}: every day hour by hour, every journey timed and every cost added up. <a href="../../plan/">See what you get</a>.</p>
<p class="credits">Weather: NASA POWER daily readings, 2015 to 2024. Scores and things to do: The Corner World.</p>`;
  return page({
    up: "../../", path: `places/${slug}/`, index: true, body, footer: "short",
    title: `Best time to visit ${full}: weather, things to do and scores | ${NAME}`, description,
  });
}

function placesIndex() {
  const byRegion = new Map();
  for (const c of [...places].sort((a, b) => a.name.localeCompare(b.name))) {
    const region = (c.within ? byId.get(c.within)?.region : c.region) || "Other";
    if (!byRegion.has(region)) byRegion.set(region, []);
    byRegion.get(region).push(c);
  }
  const body = `
<h1>Every place we score</h1>
<p class="lede">${places.length} countries, regions and islands, each with its best time to visit, top three things to do and scores out of 10.</p>
${[...byRegion.keys()].sort().map((region) => `<h2 class="section">${esc(region)}</h2>
<ul class="tags">${byRegion.get(region).map((c) => `<li><a class="tag" href="${esc(slugOf.get(c.id))}/">${esc(c.flag || "")} ${esc(c.name)}${c.within ? `, ${esc(byId.get(c.within)?.name || "")}` : ""}</a></li>`).join("")}</ul>`).join("\n")}`;
  return page({ up: "../", path: "places/", index: true, body, footer: "short",
    title: `Every place: best time to visit, things to do and scores | ${NAME}`,
    description: `The best time to visit, top things to do and scores out of 10 for ${places.length} countries, regions and islands.` });
}

rmSync(new URL("places/", out), { recursive: true, force: true }); // places that left the data leave the site
mkdirSync(new URL("places/", out), { recursive: true });
writeFileSync(new URL("places/index.html", out), placesIndex());

// ---------- How the scores work (docs/scores/) ----------
// What the scores are, where they come from and what they aren't. Every line has to stay true: the checked
// count comes from ratings.json, and nothing here may claim more checking than has been done.
const countriesScored = places.filter((c) => !c.within), countriesChecked = countriesScored.filter(isChecked).length;
mkdirSync(new URL("scores/", out), { recursive: true });
writeFileSync(new URL("scores/index.html", out), page({
  up: "../", path: "scores/", index: true, footer: "short",
  title: `How the scores work | ${NAME}`,
  description: "How The Corner World scores every country out of 10: the categories, where the scores come from, and what they aren't.",
  body: `<h1>How the scores work</h1>
<p class="lede">Every place on the map is scored out of 10 by The Corner World. The scores are judgements, not an average of reviews or the output of a formula. Here is what goes into them.</p>

<h2 class="section">What's scored</h2>
<p class="note">Each place gets a score from 1 to 10 for five things: ${ratings.categories.map(esc).join(", ")}. It's also scored for ${ratings.interests.length} interests: ${ratings.interests.map((i) => esc(i.toLowerCase())).join(", ")}. A score of ${GREAT} or more makes a place "Great for" that.</p>
<p class="note">The overall score is the average of six numbers: the five categories and the place's best interest. A country is judged by what it does best, not marked down for having no coast or no mountains.</p>

<h2 class="section">Where the scores come from</h2>
<p class="note">Each score is a judgement drawn from research into the place: travel writing and guides, what things cost there, and, for Safety, the Global Peace Index and the UK government's travel advice. Countries whose regions differ, such as Norway's Lofoten and Oslo, are split and scored region by region.</p>
<p class="note">The first scores were drafts. Each is being checked by hand, one region at a time, and a place shows <span class="checked">✓ Checked</span> once it has been.${countriesChecked ? ` So far ${countriesChecked} of ${countriesScored.length} countries are checked.` : ""}</p>

<h2 class="section">When something changes for a while</h2>
<p class="note">A war or an emergency can make a place less safe for a time. Then the place carries a warning, and its Safety score is held down while the warning lasts; the normal score comes back when it ends. ${(() => {
  const on = places.filter((c) => warnings[c.id]);
  return on.length ? `Warnings now: ${[...new Set(on.map((c) => warnings[c.id].title))].map((t) => `<b>${esc(t)}</b> (${on.filter((c) => warnings[c.id].title === t).map((c) => esc(c.name)).join(", ")})`).join("; ")}.` : "No place has a warning now.";
})()}</p>

<h2 class="section">Budget and your flights</h2>
<p class="note">The Budget score on a place's page is the cost once you're there. On the map, Budget also counts the flights: it's the average of the cost there and a score for the distance from where you fly from, so the same place can score differently for someone in London and someone in Sydney. You can change where you fly from on the map.</p>

<h2 class="section">The weather</h2>
<p class="note">The weather isn't a score. Each month is rated Great, Okay or Bad from NASA POWER's daily readings for 2015 to 2024, at the town visitors stay in. The When filter also counts a place's seasons, such as the northern lights or snow for skiing, as good months.</p>

<h2 class="section">What the scores aren't</h2>
<p class="note">They're our opinion, to help you choose where to go. The Safety score isn't a safety assessment: before you travel, read the <a href="https://www.gov.uk/foreign-travel-advice" target="_blank" rel="noopener">UK government's travel advice</a> for the country.</p>

<h2 class="section">Think one is wrong?</h2>
<p class="note">Tell us, with the contact details on the <a href="../privacy/">privacy page</a>. Scores change when we learn something new.</p>
<p><a class="primary cta" href="../">Back to the map</a></p>`,
}));
for (const c of places) {
  mkdirSync(new URL(`places/${slugOf.get(c.id)}/`, out), { recursive: true });
  writeFileSync(new URL(`places/${slugOf.get(c.id)}/index.html`, out), placePage(c));
}
console.log(`${places.length} place pages written`);

// ---------- Where to go in each month (docs/where-to-go/<month>/) ----------
// One page a month for searches like "where to go in January for sun": the best-scoring places whose weather
// that month is Great (as the When filter on the globe), then groups (hot beaches, short- and long-haul from
// the UK, cheap, culture, seasons), each linking to the place's page and to the globe filtered for that month.
// Every figure comes from the data files: the weather month (high, rain), Budget friendly (cost once there) and
// the overall score before flights, as on the place pages. Places under a warning are left out.
const HOT = 27; // as in assets/app.js: "Hot" means an average high of 27 °C or more
const WARM = 24; // a "winter sun" page leads with places this warm or warmer
const SHORT_HAUL = 4000; // km from London: short-haul from the UK
// Where flights go in big countries (as HUBS in assets/app.js); other places use their middle
const HUBS = { RUS: [55.8, 37.6], CAN: [43.7, -79.4], AUS: [-33.9, 151.2], CHN: [31.2, 121.5], BRA: [-23.5, -46.6], USA: [40.7, -74],
  CHL: [-33.4, -70.7], ARG: [-34.6, -58.4], NOR: [59.9, 10.8], SWE: [59.3, 18.1], FIN: [60.2, 24.9], IDN: [-8.4, 115.2], KAZ: [43.2, 76.9],
  EGY: [30, 31.2], ZAF: [-33.9, 18.4], NZL: [-36.8, 174.8] };
const LONDON = [51.5, -0.1];
function kmFromLondon(c) {
  const [lat, lng] = !c.within && HUBS[c.id] ? HUBS[c.id] : [c.lat, c.lng], r = Math.PI / 180;
  const a = Math.sin((lat - LONDON[0]) * r / 2) ** 2 + Math.cos(lat * r) * Math.cos(LONDON[0] * r) * Math.sin((lng - LONDON[1]) * r / 2) ** 2;
  return Math.round(2 * 6371 * Math.asin(Math.sqrt(a)));
}
const BUDGET = ratings.categories.indexOf("Budget friendly");
const interest = (name) => ratings.interests.indexOf(name);
const monthSlug = (i) => MONTH_NAMES[i].toLowerCase();
const monthWord = (i) => MONTHS[i].toLowerCase(); // the globe's #when=jan
const fullName = (c) => { const parent = c.within && byId.get(c.within)?.name; return parent && !c.name.includes(parent) ? `${c.name}, ${parent}` : c.name; };
const placeFacts1 = new Map(places.map((c) => [c.id, placeFacts(c)]));
const km = new Map(places.map((c) => [c.id, kmFromLondon(c)]));
const byScore = (a, b) => placeFacts1.get(b.id).overall - placeFacts1.get(a.id).overall || a.name.localeCompare(b.name);

function monthData(i) {
  const m = i + 1;
  const ok = places.filter((c) => !placeFacts1.get(c.id).warning && placeFacts1.get(c.id).w?.m);
  const great = ok.filter((c) => placeFacts1.get(c.id).w.m[i][3] === "G").sort(byScore);
  const like = (name) => (c) => placeFacts1.get(c.id).likes[interest(name)] >= GREAT;
  const high = (c) => placeFacts1.get(c.id).w.m[i][0];
  const seasonal = ok.map((c) => {
    const f = placeFacts1.get(c.id), on = [];
    for (const [what, months] of Object.entries(f.w.s || {})) if (months.includes(m)) on.push(what);
    if (interest("Skiing") >= 0 && f.likes[interest("Skiing")] >= GREAT && (c.lat < 0 ? SKI_SOUTH : SKI_NORTH).includes(m)) on.push("Skiing");
    return [c, on];
  }).filter(([, on]) => on.length).sort(([a], [b]) => byScore(a, b));
  const w = monthWord(i);
  return {
    great,
    groups: [
      { key: "beach", title: `Hot beaches in ${MONTH_NAMES[i]}`, intro: `Beaches scored ${GREAT} or more, great weather and average highs of ${HOT}° or more.`,
        list: great.filter((c) => like("Beaches")(c) && high(c) >= HOT), globe: `when=${w}&for=beaches,hot`, globeText: "hot beaches" },
      { key: "short", title: "Short-haul from the UK", intro: `Great weather in ${MONTH_NAMES[i]}, within ${SHORT_HAUL.toLocaleString("en-GB")} km of London.`,
        list: great.filter((c) => km.get(c.id) <= SHORT_HAUL), globe: `when=${w}&where=europe`, globeText: "Europe" },
      { key: "long", title: "Long-haul", intro: `Great weather in ${MONTH_NAMES[i]}, more than ${SHORT_HAUL.toLocaleString("en-GB")} km from London.`,
        list: great.filter((c) => km.get(c.id) > SHORT_HAUL), globe: `when=${w}`, globeText: "everywhere" },
      { key: "cheap", title: `Cheap places to go in ${MONTH_NAMES[i]}`, intro: `Budget friendly scored ${GREAT} or more (the cost once you're there), with great weather.`,
        list: great.filter((c) => placeFacts1.get(c.id).parts[BUDGET] >= GREAT), globe: `when=${w}&for=budget`, globeText: "budget places" },
      { key: "culture", title: "Culture and cities", intro: `Culture scored ${GREAT} or more, with great weather.`,
        list: great.filter(like("Culture")), globe: `when=${w}&for=culture`, globeText: "culture" },
    ],
    seasonal,
  };
}

// The things a visitor can narrow a month by (assets/months.js), as [word in the address, label]. The words beach,
// short, long, cheap, culture and seasons were section names on the old pages, so old links still land right.
const PICKS = [["beach", "🏖️ Hot beaches"], ["hot", `☀️ Hot, ${HOT}°+`], ["short", "✈️ Short-haul"], ["long", "🌏 Long-haul"], ["cheap", "💷 Cheap"],
  ["culture", "🏛️ Culture"], ["food", "🍜 Food"], ["family", "🧸 Family"], ["hiking", "🥾 Hiking"], ["wildlife", "🐾 Wildlife"], ["nightlife", "🎶 Nightlife"], ["seasons", "❄️ Snow & northern lights"]];
// Rough hours in the air from London: a jet's average speed over the distance, plus getting up and down. To the
// nearest half hour under 5 hours, and the nearest hour beyond
function flightTime(c) {
  const h = km.get(c.id) / 850 + 0.6;
  return h < 5 ? Math.max(1, Math.round(h * 2) / 2) : Math.round(h);
}

// The first few of a list, one from each country, so Vietnam doesn't take every place
function mixed(list, n) {
  const seen = new Set();
  return list.filter((c) => { const of = c.within || c.id; return !seen.has(of) && seen.add(of); }).slice(0, n);
}

function monthPage(i) {
  const name = MONTH_NAMES[i], w = monthWord(i), d = monthData(i), up = "../../";
  const weatherOf1 = (c) => placeFacts1.get(c.id).w.m[i];
  const link = (c) => `<a href="${up}places/${esc(slugOf.get(c.id))}/">${esc(fullName(c))}</a>`;
  // A "winter sun" page (Dec to Mar) leads with warm places only: highs of WARM° or more, best score first
  const winter = [11, 0, 1, 2].includes(i);
  const warm = d.great.filter((c) => weatherOf1(c)[0] >= WARM);
  const top = mixed(winter && warm.length >= 3 ? warm : d.great, 3);
  const isGreat = new Set(d.great.map((c) => c.id)), season = new Map(d.seasonal.map(([c, on]) => [c.id, on]));
  const inGroup = new Map(d.groups.map((g) => [g.key, new Set(g.list.map((c) => c.id))]));
  const scoreIn = (c, what) => { const f = placeFacts1.get(c.id), at = ratings.categories.indexOf(what); return at >= 0 ? f.parts[at] : f.likes[interest(what)]; };
  const wordsFor = (c) => [
    isGreat.has(c.id) && "great", weatherOf1(c)[0] >= HOT && "hot", km.get(c.id) <= SHORT_HAUL ? "short" : "long",
    ...["beach", "cheap", "culture"].map((key) => inGroup.get(key).has(c.id) && key),
    ...[["food", "Food"], ["family", "Family friendly"], ["hiking", "Hiking"], ["wildlife", "Wildlife"], ["nightlife", "Nightlife"]].map(([key, what]) => scoreIn(c, what) >= GREAT && key),
    season.has(c.id) && "seasons",
  ].filter(Boolean);
  const all = [...d.great, ...d.seasonal.map(([c]) => c).filter((c) => !isGreat.has(c.id))];
  const words = new Map(all.map((c) => [c.id, wordsFor(c)]));
  const row = (c) => {
    const f = placeFacts1.get(c.id), [hi, , rain] = weatherOf1(c), hours = flightTime(c);
    // What it's best at: its three highest scores of 8 or more, and what's in season first
    const best = [...ratings.categories.map((what, j) => [what, f.parts[j]]), ...ratings.interests.map((what, j) => [what, f.likes[j]])]
      .filter(([what, v]) => v >= GREAT && what !== "Safety" && what !== "Skiing").sort((a, b) => b[1] - a[1]).map(([what]) => what);
    const good = [...(season.get(c.id) || []), ...best].slice(0, 3);
    return `<li data-for="${words.get(c.id).join(" ")}" data-score="${f.overall}" data-high="${hi}" data-km="${km.get(c.id)}" data-budget="${f.parts[BUDGET]}"><a class="month-place" href="${up}places/${esc(slugOf.get(c.id))}/"><span class="flag" aria-hidden="true">${esc(c.flag || "")}</span><span><b>${esc(fullName(c))}</b><small>${hi}° · ${rain} mm rain · ${hours} h flight</small>${good.length ? `<small>${esc(good.join(", "))}</small>` : ""}</span><span class="month-score"><span class="sr-only">Score </span>${f.overall.toFixed(1)}</span></a></li>`;
  };
  const picks = PICKS.filter(([key]) => all.some((c) => words.get(c.id).includes(key) && (key === "seasons" || isGreat.has(c.id))));
  const strip = `<nav class="month-strip" aria-label="Months">${MONTH_NAMES.map((n, j) => `<a href="../${monthSlug(j)}/"${j === i ? ' aria-current="page"' : ""} aria-label="${n}">${MONTHS[j]}</a>`).join("")}</nav>`;
  const answer = top.length
    ? `${d.great.length} places have great weather. ${winter && warm.length >= 3 ? "For sun" : "The top"}: ${top.slice(0, 3).map((c) => `${link(c)} (${weatherOf1(c)[0]}°)`).join(", ")}.`
    : `No place has great weather in ${esc(name)}.`;
  const short = d.groups.filter((g) => g.list.length >= 3);
  const PHRASE = { beach: "hot beaches", short: "short-haul", long: "long-haul", cheap: "cheap places", culture: "culture" };
  const body = `
${strip}
<h1>Where to go in ${esc(name)}</h1>
<p class="lede">${answer}</p>
<div id="month-tools" hidden>
<div class="month-picks" role="group" aria-label="What are you after?">
<button type="button" class="chip" data-pick="all" aria-pressed="true">All</button>
${picks.map(([key, label]) => `<button type="button" class="chip" data-pick="${key}" aria-pressed="false">${esc(label)}</button>`).join("\n")}
</div>
<div class="month-line"><p id="month-count" role="status"></p>
<select id="month-sort" aria-label="Sort by"><option value="score">Best score</option><option value="warm">Warmest</option><option value="near">Shortest flight</option><option value="cheap">Cheapest once there</option></select></div>
</div>
<ol class="month-list" id="month-list">
${all.map(row).join("\n")}
</ol>
<button type="button" class="small month-more" id="month-more" hidden>Show all</button>
<p><a class="primary cta" href="${up}#when=${w}">See ${esc(name)} on the globe</a></p>
${short.map((g) => `<h2 class="section">${esc(g.title.includes(name) ? g.title : `${g.title} in ${name}`)}</h2>
<p class="note">${mixed(g.list, 5).map((c) => `${link(c)} (${weatherOf1(c)[0]}°)`).join(", ")}</p>`).join("\n")}
${emailLine}
<h2 class="section">Want it planned for you?</h2>
<p class="note">Found somewhere for ${esc(name)}? A trip page has every day hour by hour, every journey timed and every cost added up. <a href="${up}plan/">See what you get</a>.</p>
<h2 class="section">How these are picked</h2>
<p class="note">Weather is the average for ${esc(name)} from NASA POWER's daily readings, 2015 to 2024, at the town visitors stay in; great means highs of 17 to 33° and not too wet. The temperature is the average daily high and the rain is the month's total. Flight times are rough: a straight flight from London with no stops. Short-haul means within ${SHORT_HAUL.toLocaleString("en-GB")} km of London. The other filters use our scores of ${GREAT} or more. Cheap means cheap once you're there: it leaves out the flights, and so does the score out of 10. Snow &amp; northern lights shows places where that season is on, whatever the weather. Places under a travel warning are left out. <a href="${up}scores/">How the scores work</a>.</p>
<p class="credits">Weather: NASA POWER daily readings, 2015 to 2024. Scores: The Corner World.</p>`;
  const title = `Where to go in ${name} for ${winter ? "winter sun" : "sun"}: best places, weather and costs | ${NAME}`;
  const kinds = short.map((g) => PHRASE[g.key]);
  const description = top.length
    ? `Where to go in ${name} from the UK: ${top.slice(0, 3).map((c) => `${fullName(c)} (${weatherOf1(c)[0]}°)`).join(", ")} top our scores with great weather. ${kinds.length ? `${kinds.slice(0, -1).join(", ")}${kinds.length > 1 ? " and " : ""}${kinds[kinds.length - 1]}`.replace(/^./, (ch) => ch.toUpperCase()) + ", with real figures." : ""}`
    : `Where to go in ${name}: the weather and scores for every place we cover.`;
  return page({ up, path: `where-to-go/${monthSlug(i)}/`, index: true, body, footer: "short", title, description, script: "months.js" });
}

function monthsIndex() {
  const body = `
<h1>Where to go, month by month</h1>
<p class="lede">Pick a month to see the best places, then narrow it by beaches, flight time, cost and more.</p>
<ul class="month-grid">${MONTH_NAMES.map((n, i) => {
    // The same lead as the month's own page: warm places in winter
    const { great } = monthData(i), warm = great.filter((c) => placeFacts1.get(c.id).w.m[i][0] >= WARM);
    const top = mixed([11, 0, 1, 2].includes(i) && warm.length >= 3 ? warm : great, 3);
    return `<li><a class="month-card" href="${monthSlug(i)}/" data-month="${i}"><h2>${n}</h2>${top.map((c) => `<p><span>${esc(c.flag || "")} ${esc(c.name)}</span>${placeFacts1.get(c.id).w.m[i][0]}°</p>`).join("")}</a></li>`;
  }).join("\n")}</ul>
${emailLine}
<p class="note">Want it planned for you? <a href="../plan/">See what a trip page gives you</a>.</p>`;
  return page({ up: "../", path: "where-to-go/", index: true, body, footer: "short", script: "months.js",
    title: `Where to go in each month: best places, weather and costs | ${NAME}`,
    description: "Where to go in every month of the year from the UK: the best-scoring places with great weather, hot beaches, short-haul sun and cheap trips, from 10 years of weather." });
}

rmSync(new URL("where-to-go/", out), { recursive: true, force: true });
mkdirSync(new URL("where-to-go/", out), { recursive: true });
writeFileSync(new URL("where-to-go/index.html", out), monthsIndex());
for (let i = 0; i < 12; i++) {
  mkdirSync(new URL(`where-to-go/${monthSlug(i)}/`, out), { recursive: true });
  writeFileSync(new URL(`where-to-go/${monthSlug(i)}/index.html`, out), monthPage(i));
}
console.log("12 month pages written");

// The sitemap needs full addresses, so it waits for `url` in site.json
if (base) {
  const urls = ["", "samples/", "plan/", "privacy/", "terms/", "scores/", "places/", ...places.map((c) => `places/${slugOf.get(c.id)}/`),
    "where-to-go/", ...MONTH_NAMES.map((_, i) => `where-to-go/${monthSlug(i)}/`)];
  writeFileSync(new URL("sitemap.xml", out), `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">
${urls.map((u) => `<url><loc>${esc(base + u)}</loc></url>`).join("\n")}
</urlset>
`);
  // Tells every search engine where the sitemap is. Nothing is closed off: client pages say noindex themselves,
  // which a crawler only sees if it may fetch them.
  writeFileSync(new URL("robots.txt", out), `User-agent: *\nAllow: /\n\nSitemap: ${base}sitemap.xml\n`);
}

console.log("Privacy notice, terms and footers written");
console.log(base ? `Sitemap written for ${base}` : "No sitemap: set \"url\" in docs/data/site.json to the site's address");
