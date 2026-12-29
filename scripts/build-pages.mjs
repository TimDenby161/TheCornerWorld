// Writes the privacy notice and the terms, the footers of the planning and sample pages, and the
// sitemap, from docs/data/site.json. Run with `npm run build:pages` after changing site.json.
// Needs no `npm install`.
import { readFileSync, writeFileSync, mkdirSync, rmSync } from "node:fs";
import { placeMap } from "./place-map.mjs";
import "../docs/assets/visitor.js"; // the journey, the passport and the tiles, as on the map
import "../docs/assets/climate.js"; // climateChart: the temperature lines, drawn the same here and on the map

const out = new URL("../docs/", import.meta.url);
const read = (name) => JSON.parse(readFileSync(new URL(`data/${name}.json`, out), "utf8"));
const site = read("site");
const counter = Boolean(site.analyticsToken); // Cloudflare's visit counter is on (scripts/beacon.mjs)

const NAME = "The Corner World";
// Who runs the site. The law on selling online (the E-Commerce Regulations 2002) asks for the trader's
// name, a postal address and an email address on the site: they are `trader` and `contactEmail` in site.json.
const trader = { name: "", address: "", ...site.trader };
const UPDATED = "29 December 2026"; // when the privacy notice or the terms last changed: change it with them
const ODBL = `<a href="https://opendatacommons.org/licenses/odbl/1-0/">ODbL</a>`;
// The same policy as the map page
const CSP = "default-src 'self'; script-src 'self'; style-src 'self'; img-src 'self'; connect-src 'self'; object-src 'none'; base-uri 'none'; form-action 'none'";

const base = /^https:\/\//.test(site.url || "") ? site.url.replace(/\/*$/, "/") : "";
const esc = (s) => String(s).replace(/[&<>"]/g, (ch) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[ch]);
// `up` is the way back to docs/ from the page; `path` is the page's place under it
function page({ up, path, title, description, index, body, footer, refresh, kind = "", script = "" }) {
  return `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover">
<meta http-equiv="Content-Security-Policy" content="${CSP}">
<meta name="referrer" content="strict-origin-when-cross-origin">
${refresh ? `<meta http-equiv="refresh" content="0; url=${esc(refresh)}">\n` : ""}<title>${esc(title)}</title>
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
<body class="page${kind ? ` ${kind}` : ""}">
<header class="app-bar">
  <button type="button" class="menu-btn" id="menu-btn" aria-label="Menu" aria-haspopup="dialog" aria-expanded="false"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 7h16M4 12h16M4 17h16"/></svg></button>
  <a class="brand" href="${up}"><span class="brand-mark" aria-hidden="true"></span><span>${NAME}</span></a>
  <a class="to-globe" href="${up}"><span class="long">Back to the </span>globe</a>
</header>
<main>
${body}
<p class="credits">Country facts: mledoze/countries (${ODBL}). Airports: OurAirports.</p>
${footer === "short" ? `<p class="credits"><a href="${up}places/">Best places</a> · <a href="${up}scores/">How the scores work</a> · <a href="${up}privacy/">Privacy</a> · <a href="${up}terms/">Terms</a>${emailFoot}</p>` : legal(up)}
<p class="credits">Also from The Corner: <a href="https://thecornerfc.com/">The Corner FC</a> (football ranks and predictions) · <a href="https://thecornertt.pages.dev/">The Corner TT</a> (table tennis ranking points)</p>
</main>
<script src="${up}assets/menu.js"></script>
${[script].flat().filter(Boolean).map((x) => `<script src="${up}assets/${x}"></script>\n`).join("")}</body>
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
  up: "../", path: "privacy/", kind: "legal",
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
<p class="note">Our mailing list is kept by Kit (kit.com). If you use the box on the map, your address passes through our own service on Cloudflare to Kit, which emails you to confirm; we tell Kit only whether you came from X or not. We hold your email address (and your name, if you give it) and use it only to send you our emails: one a month on where to go next, and the launch offer code if you asked for it. We do this because you agreed to it (Article 6(1)(a)). Every email has a link to unsubscribe, which removes you at once, and we keep your address until you do.</p>

<h2 class="section">If you sign in</h2>
<p class="note">An account is optional: the map, the mystery country and Where I've been all work without one. If you press Sign in with Google, Google tells us its ID number for you and your email address. We keep the ID number, so we know it's you next time, and don't keep the email address or your name. With it we keep your About you answers (the country you fly from, what you like, and your choices of temperature, budget and pace, and whether you want somewhere new or are taking kids), the places you tick as been to, your guesses, scores and run of days in the mystery country, and when you last used the account.</p>
<p class="note"><b>Why we may use it:</b> to give you the account you asked for (UK GDPR Article 6(1)(b)), and for nothing else.</p>
<p class="note"><b>Cookies:</b> signing in sets one cookie that keeps you signed in, for a year from when you last used it, and one that lasts ten minutes while you sign in. Both are needed for signing in to work, and neither is used to follow you.</p>
<p class="note"><b>How long:</b> until you press Delete my account on the account page, which deletes it all at once, or until you haven't used it for two years. Our database's safety copies are gone within 30 days after that. Signing out clears your answers, places and scores from that browser and keeps them in your account.</p>

<h2 class="section">When you visit the site</h2>
<ul class="tips">
<li><b>Affiliate links:</b> the home page (and only the home page) loads a script from Travelpayouts, an affiliate network. It turns some links to booking sites into affiliate links, so if you book through one we may earn a small commission at no cost to you. Travelpayouts may record that you clicked such a link and use cookies to credit the booking; their own privacy notice covers this.${counter ? "" : " Every other page loads nothing from other websites."}</li>
${counter ? `<li><b>Visit counter:</b> every page except a client's own trip page loads Cloudflare Web Analytics, a small script from Cloudflare that counts the visit: which page, the site that sent you (if your browser says), your country, and the kind of browser and device. It sets no cookies, keeps nothing in your browser, and doesn't follow you across sites; we see totals only, never who you are. We use these totals to see how the site is used and which links bring people, which is our legitimate interest (UK GDPR Article 6(1)(f)). There is no advertising, and we set no cookies of our own unless you sign in.</li>` : `<li><b>No analytics:</b> the site has no analytics scripts, no advertising and no cookies of its own. We never see what you click or which places you look at.</li>`}
<li><b>Hosting:</b> the site is stored on GitHub Pages and reaches you through Cloudflare, which speeds it up and protects it from attacks. Like any web host, both record the internet (IP) address of each visit in their logs, to keep the service running and secure.</li>
<li><b>Visit counts:</b> Cloudflare gives us totals only: how many visits and page views each day, which pages were opened, and the country visits came from. We never see your IP address or anything else that identifies you. We use these totals to see how the site is used, which is our legitimate interest (UK GDPR Article 6(1)(f)).</li>
<li><b>Your browser:</b> your choice of light or dark, where you fly from, the places you tick as been to, your About you answers, your guesses and run of days in the mystery country game, whether you hid or joined the monthly email, and, on a trip page, the changes you make and the page's password (so you aren't asked again) are kept in your own browser's storage (localStorage). They are never sent to us or anyone else, except that your About you answers, the places you tick and your mystery country record go into your account if you sign in. Clearing your browser's site data removes them. If you share your Where I've been map, the link itself lists the places you ticked, so anyone you give it to can see them.</li>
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
  up: "../", path: "terms/", kind: "legal",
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
const entry = read("entry"), cities = read("cities");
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

// The facts a UK traveller needs first. The visa line is GOV.UK's rule for a British passport (data/entry.json; `npm run
// check:entry` says when one has changed). The flight is the time in the air for the distance from London. As in app.js.
const entryDate = new Date(entry.checked).toLocaleDateString("en-GB", { day: "numeric", month: "long", year: "numeric", timeZone: "UTC" });
const adviceOf = (c) => c.advice ?? byId.get(c.within)?.advice;
const entryRule = (c) => entry.only[c.id] || entry.rules[adviceOf(c)] || null;
const shade = (n) => (n >= 7.5 ? "sc-4" : n >= 6 ? "sc-3" : n >= 4.5 ? "sc-2" : "sc-1"); // a score's colour, red to green
const bestOf = (f) => (f.great.length ? monthRanges(f.great) : f.when.length ? f.when[0].replace(/^(.*?) ((?:[A-Z][a-z]{2}.*|All year))$/, "$2") : "");

// The page is written for a visitor from the UK; assets/place.js changes the first two tiles for anyone else
function glance(c, f) {
  const names = [...ratings.categories, ...ratings.interests], home = byId.get("GBR");
  const best = visitor.bestAt(c.id, [...f.parts, ...f.likes].map((v, i) => [names[i], v]).filter(([, v], i) => v != null && i !== ratings.categories.indexOf("Budget friendly")));
  const list = visitor.tiles({ c, rule: entryRule(c), who: "UK", from: "London", best, trip: entry.against[adviceOf(c)] !== "all" && visitor.journey(home, c) });
  const tiles = list.map(([key, label, value, more, cls]) => `<div class="gl${cls ? ` ${cls}` : ""}" data-tile="${key}"><dt>${esc(label)}</dt><dd><b>${esc(value)}</b>${more ? `<span>${esc(more)}</span>` : ""}</dd></div>`);
  const bucket = f.todo.length ? `<div class="gl bucket"><dt>Bucket list</dt><dd><ol>${f.todo.slice(0, 3).map((t) => `<li>${esc(t)}</li>`).join("")}</ol></dd></div>` : "";
  const first = list.filter(([k]) => k === "visa" || k === "trip").length;
  tiles.splice(first === 1 ? 2 : first, 0, bucket);
  return `<dl class="glance" id="glance" data-place="${esc(c.id)}" data-best="${esc(best.join("|"))}"${entry.against[adviceOf(c)] === "all" ? " data-no-trip" : ""}>${tiles.join("")}</dl>`;
}
function climate(c, months) {
  const parts = climateChart(months).map(([tag, attrs, text]) => `<${tag} ${Object.entries(attrs).map(([k, v]) => `${k}="${v}"`).join(" ")}${text ? `>${text}</${tag}>` : "/>"}`).join("");
  return `<figure class="climate-box"><figcaption>Temperature, °C<span class="cl-key">Great weather</span></figcaption><svg class="climate" viewBox="${climateChart.box}" role="img" aria-label="Average highs and lows in ${esc(c.name)}, month by month. The figures are in the table below.">${parts}</svg></figure>`;
}

function placePage(c) {
  const f = placeFacts(c), parent = c.within && byId.get(c.within), slug = slugOf.get(c.id);
  const full = parent ? `${c.name}, ${parent.name}` : c.name;
  const bar = (name, v) => `<li><span>${esc(name)}</span><span class="bar" aria-hidden="true"><i class="w${v} ${shade(v)}"></i></span><b>${v}</b></li>`;
  const advice = c.advice ?? parent?.advice;
  const warningBox = f.warning ? `<div class="warning" role="note"><p class="warning-title">⚠ ${esc(f.warning.title)}</p><p>${esc(f.warning.text)}${f.normalSafety != null ? ` Safety is scored ${f.parts[SAFETY]} while it lasts (${f.normalSafety} normally).` : ""}</p>${advice != null ? `<p><a href="https://www.gov.uk/foreign-travel-advice/${esc(advice)}" target="_blank" rel="noopener">Read the UK government's travel advice</a> before you book.</p>` : ""}</div>` : "";
  const weatherRows = (f.w?.m || []).map((m, i) =>
    `<tr${m[3] === "G" ? ' class="on"' : ""}><th scope="row">${MONTH_NAMES[i]}</th><td>${m[0]}°</td><td>${m[1]}°</td><td>${m[2]} mm</td><td>${RATING[m[3]] || ""}</td></tr>`).join("\n");
  const areas = places.filter((p) => p.within === c.id);
  const greatFor = ratings.categories.filter((_, i) => f.parts[i] >= GREAT).concat(ratings.interests.filter((_, i) => f.likes[i] >= GREAT));
  const where = c.town || c.capital;
  const description = [`${full} scores ${f.overall.toFixed(1)} out of 10 on The Corner World.`,
    f.when.length ? `Best time to visit: ${f.when.join("; ")}.` : "",
    f.todo.length ? `Bucket list: ${f.todo.slice(0, 2).join("; ")}.` : ""].filter(Boolean).join(" ");
  const against = entry.against[adviceOf(c)];
  const againstBox = against ? `<div class="warning" role="note"><p class="warning-title">⚠ The UK advises against ${against === "all" ? "all" : "all but essential"} travel</p><p><a href="https://www.gov.uk/foreign-travel-advice/${esc(advice)}" target="_blank" rel="noopener">Read why on GOV.UK</a>. Travel insurance may not cover you.</p></div>` : "";
  const body = `
<p class="back-link"><a href="../">Best places</a>${parent ? ` · <a href="../${esc(slugOf.get(parent.id))}/">${esc(parent.name)}</a>` : ""}</p>
<div class="place-top"><div class="place-col">
<div class="dest-head"><p class="flag big" aria-hidden="true">${esc(c.flag || "")}</p><div><h1>${esc(c.name)}</h1><p class="lede">${esc([parent ? parent.name : c.subregion || c.region, where && `${c.town ? "main town" : "capital"} ${where}`].filter(Boolean).join(" · "))}</p></div>
<p class="place-score ${shade(f.overall)}"><b>${f.overall.toFixed(1)}</b><span>out of 10</span></p></div>
<div class="place-facts">${warningBox}${againstBox}${glance(c, f)}</div>
<div class="place-do">
${greatFor.length ? `<h2 class="section">Great for</h2>\n<ul class="tags">${greatFor.map((g) => `<li class="tag">${esc(g)}</li>`).join("")}</ul>` : ""}
${areas.length ? `<h2 class="section">Explore by area</h2>\n<ul class="tags">${areas.map((a) => `<li><a class="tag" href="../${esc(slugOf.get(a.id))}/">${esc(a.name)}</a></li>`).join("")}</ul>` : ""}
</div>
</div><div class="place-col">
<div class="place-pic">${placeMap(c, countries, cities)}<a href="../../#c=${encodeURIComponent(c.id)}">Open on the globe</a></div>
<div class="place-year">${f.w?.m ? climate(c, f.w.m) : ""}</div>
</div></div>
<div class="place-more">
<section><h2 class="section">Scores out of 10</h2>
${isChecked(c) ? `<p class="checked-line"><span class="checked">✓ Checked</span> by hand</p>\n` : ""}<ul class="score-bars">${ratings.categories.map((n, i) => bar(n, f.parts[i])).join("")}</ul>
<ul class="score-bars">${ratings.interests.map((n, i) => (f.likes[i] == null ? "" : bar(n, f.likes[i]))).join("")}</ul>
<p class="note">Before flights. On the globe, Budget also counts the flight from where you live. <a href="../../scores/">How the scores work</a>.</p></section>
<section><h2 class="section">Best time to visit ${esc(c.name)}</h2>
<p>${f.when.length ? esc(f.when.join(" · ")) : "No month has great weather; okay months are marked below."}</p>
${weatherRows ? `<table class="place-table"><caption>Average weather${f.w?.at ? ` at ${esc(f.w.at)}` : where ? ` around ${esc(where)}` : ""}</caption>
<thead><tr><th scope="col">Month</th><th scope="col">High</th><th scope="col">Low</th><th scope="col">Rain</th><th scope="col">Weather</th></tr></thead>
<tbody>
${weatherRows}
</tbody></table>` : ""}</section>
</div>
${advice != null ? `<h2 class="section">Before you go</h2>\n<p class="note"><span id="entry-note">Entry rules are for a British citizen passport, from GOV.UK on ${entryDate}.</span> They change, so read the <a href="https://www.gov.uk/foreign-travel-advice/${esc(advice)}" target="_blank" rel="noopener">UK government's travel advice for ${esc(parent ? parent.name : c.name)}</a> before you book.</p>` : ""}
<div class="place-cta"><p><b>Want ${esc(c.name)} planned for you?</b> Every day hour by hour, every cost added up.</p><a class="primary" href="../../plan/">See what you get</a></div>
${emailLine}
<p class="credits">Weather: long-term averages from the weather services of WMO members, NOAA, <a href="https://worldweather.wmo.int" rel="noopener">World Weather Information Service</a>, Wikipedia (CC BY-SA), CRU at the University of East Anglia (<a href="https://opendatacommons.org/licenses/odbl/1-0/" rel="noopener">ODbL</a>) and NASA POWER. Map: Natural Earth. Entry rules: GOV.UK, Open Government Licence v3.0. Scores and bucket lists: The Corner World.</p>`;
  return page({
    up: "../../", path: `places/${slug}/`, index: true, body, footer: "short", kind: "wide place", script: ["visitor.js", "place.js"],
    title: `Best time to visit ${full}: weather, things to do and scores | ${NAME}`, description,
  });
}

// Best places: the countries in order of score, with a part of the world and a name to narrow them. Regions and islands
// come up when you type (assets/places.js); every link is in the page, so search engines still reach each one.
function placesIndex() {
  const ranked = places.map((c) => ({ c, f: placeFacts(c) })).sort((a, b) => Boolean(a.c.within) - Boolean(b.c.within) || b.f.overall - a.f.overall || a.c.name.localeCompare(b.c.name));
  const regionOf = (c) => (c.within ? byId.get(c.within)?.region : c.region) || "Other";
  const regions = [...new Set(ranked.map(({ c }) => regionOf(c)))].filter((x) => !/^Ant|Other/.test(x)).sort();
  const body = `
<h1>Best places</h1>
<div class="best-tools"><div class="chips" id="best-where" role="group" aria-label="Part of the world" hidden><button type="button" class="chip" aria-pressed="true" data-where="">Everywhere</button>${regions.map((x) => `<button type="button" class="chip" aria-pressed="false" data-where="${esc(x)}">${esc(x)}</button>`).join("")}</div>
<input type="search" id="best-find" placeholder="Find a place" aria-label="Find a place" autocomplete="off" hidden></div>
<p class="muted best-note" id="best-note" hidden>Islands and regions, such as Tenerife, come up when you type their name.</p>
<ol class="best" id="best">${ranked.map(({ c, f }) => `<li data-where="${esc(regionOf(c))}"${c.within ? " data-area" : ""}${c.subregion ? ` data-part="${esc(c.subregion)}"` : ""}${c.group ? ` data-group="${esc(c.group === "Canary Islands" ? `${c.group}|Canaries` : c.group)}"` : ""}><a href="${esc(slugOf.get(c.id))}/"><span class="best-flag" aria-hidden="true">${esc(c.flag || "")}</span><span class="best-name"><b>${esc(c.name)}</b><small>${esc([c.within && byId.get(c.within)?.name, bestOf(f) && `best ${bestOf(f)}`].filter(Boolean).join(" · "))}</small></span><span class="pill-score ${shade(f.overall)}">${f.overall.toFixed(1)}</span></a></li>`).join("\n")}</ol>
<p class="best-foot"><button type="button" class="small" id="best-all" hidden>Show all</button> <span class="muted" id="best-count" role="status"></span></p>`;
  return page({ up: "../", path: "places/", index: true, body, footer: "short", kind: "wide", script: "places.js",
    title: `Best places to visit, ranked by score | ${NAME}`,
    description: `The best places to visit, ranked out of 10: ${places.length} countries, regions and islands with their best months.` });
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
  kind: "scores",
  body: `<h1>How the scores work</h1>
<p class="lede">Six marks out of 10. The score is their average.</p>
${(() => { // Japan, worked through from its own marks, so the sum is always right
  const c = byId.get("JPN"), f = placeFacts(c), top = Math.max(...f.likes), like = ratings.interests[f.likes.indexOf(top)];
  const mark = (name, v, note = "") => `<li><b class="${shade(v)}">${v}</b><span>${esc(name)}</span>${note ? `<small>${esc(note)}</small>` : ""}</li>`;
  const line = [...countriesScored].map((x) => ({ x, v: placeFacts(x).overall })).sort((p, q) => p.v - q.v);
  const near = (v) => line.reduce((p, q) => (Math.abs(q.v - v) < Math.abs(p.v - v) ? q : p));
  return `<div class="sum"><p class="sum-name">${esc(c.flag)} ${esc(c.name)}</p><ul class="marks">${["Food", "Activities", "Budget", "Families", "Safety"].map((n, i) => mark(n, f.parts[i])).join("")}${mark("Best at", top, like)}</ul><p class="sum-is"><span>Average</span><b class="${shade(f.overall)}">${f.overall.toFixed(1)}</b></p></div>
<div class="scale"><div class="scale-line" aria-hidden="true"></div><ul>${[line[0], near(5), near(7), line.at(-1)].map(({ x, v }) => `<li><b>${v.toFixed(1)}</b>${esc(x.flag)} ${esc(x.name)}</li>`).join("")}</ul></div>`;
})()}
<ul class="points"><li>Our opinion, not reviews</li><li>Each place judged on what it does best</li><li>Budget includes your flight</li></ul>
<p><a class="primary cta" href="../">See the globe</a></p>

<details class="full"><summary>Read the full method</summary>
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
<p class="note">The weather isn't a score. Each month is rated Great, Okay or Bad from weather stations' long-term averages at or near a main town (a few remote places are estimates). The When filter also counts a place's seasons, such as the northern lights or snow for skiing, as good months.</p>

<h2 class="section">What the scores aren't</h2>
<p class="note">They're our opinion, to help you choose where to go. The Safety score isn't a safety assessment: before you travel, read the <a href="https://www.gov.uk/foreign-travel-advice" target="_blank" rel="noopener">UK government's travel advice</a> for the country.</p>

<h2 class="section">Think one is wrong?</h2>
<p class="note">Tell us, with the contact details on the <a href="../privacy/">privacy page</a>. Scores change when we learn something new.</p>
</details>`,
}));
for (const c of places) {
  mkdirSync(new URL(`places/${slugOf.get(c.id)}/`, out), { recursive: true });
  writeFileSync(new URL(`places/${slugOf.get(c.id)}/index.html`, out), placePage(c));
}
console.log(`${places.length} place pages written`);

// ---------- The old Where to go by month pages ----------
// Taken off the site 2026-12-23 (owner: not working as it needs to yet). Google and old posts still link to them, so each
// address goes on to the globe with that month picked. The full pages are in git history at f328f65.
// What's new went the same day (owner: not needed); its address goes to the globe too.
rmSync(new URL("where-to-go/", out), { recursive: true, force: true });
rmSync(new URL("new/", out), { recursive: true, force: true });
mkdirSync(new URL("new/", out), { recursive: true });
writeFileSync(new URL("new/index.html", out), page({ up: "../", path: "new/", index: false, footer: "short", refresh: "../",
  title: `The globe | ${NAME}`, description: "This page has moved to the globe.", body: `<h1>This page has gone</h1>\n<p><a class="primary cta" href="../">See the globe</a></p>` }));
for (const [folder, up, to, what] of [["", "../", "", "the globe"], ...MONTH_NAMES.map((n, i) => [`${n.toLowerCase()}/`, "../../", `#when=${MONTHS[i].toLowerCase()}`, `${n} on the globe`])]) {
  mkdirSync(new URL(`where-to-go/${folder}`, out), { recursive: true });
  writeFileSync(new URL(`where-to-go/${folder}index.html`, out), page({ up, path: `where-to-go/${folder}`, index: false, footer: "short", refresh: up + to,
    title: `Where to go | ${NAME}`, description: "See where to go in each month on the globe.",
    body: `<h1>Where to go</h1>\n<p class="lede">This page has moved to the globe.</p>\n<p><a class="primary cta" href="${up}${to}">See ${what}</a></p>` }));
}

// The sitemap needs full addresses, so it waits for `url` in site.json
if (base) {
  const urls = ["", "samples/", "plan/", "privacy/", "terms/", "scores/", "places/", ...places.map((c) => `places/${slugOf.get(c.id)}/`)];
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
