# The Corner World

An interactive globe that scores every country out of 10, at https://thecornerworld.com/. A static site in `docs/`, served by GitHub Pages from the `main` branch: no outside requests, apart from Travelpayouts' affiliate script on the home page and Cloudflare Web Analytics, a cookieless visit counter, on every page but a client's (`scripts/beacon.mjs`; it's on when `analyticsToken` in `docs/data/site.json` holds the site's token from Cloudflare → Web Analytics, then `npm run build:version`). The domain is registered with GoDaddy, whose DNS points it at GitHub (four A records for `@` to 185.199.108–111.153, and `www` as a CNAME to `timdenby161.github.io`); `docs/CNAME` names it, and the repository's Pages settings enforce HTTPS. The site's address is `url` in `docs/data/site.json`. The usual build step is `npm run build:pages` after editing a guide.

## The .NET site (being moved to)

`site/` is The Corner World as an ASP.NET Core app, the first step of moving the family's sites onto one stack: it serves `docs/` exactly as it is, behind the shared security core in `site/lib/Core` (a git submodule: clone with `--recurse-submodules`, or run `git submodule update --init`). Over GitHub Pages it adds real security headers (the page policy as a header, so no other site can frame a page; HSTS), refuses posts from other sites, and has a staging copy that search engines never index. The sample and client trip pages get their own looser policy for their inline styles, and nothing else does.

```bash
cd site/TheCornerWorld.Web && SITE_ENV=production dotnet run --urls http://127.0.0.1:5290
dotnet test site/TheCornerWorld.slnx
```

It isn't live yet: GitHub Pages still serves thecornerworld.com until the move's hosting step.

## Run it

```bash
npm run serve        # then open http://localhost:8000
```

`npm run serve` can only be reached from this computer. To try the site on a phone on the same Wi-Fi, use `npm run serve:phone` and open `http://<this computer's address>:8000` on the phone. While that runs, anyone on the network can read everything in `docs/`, so use it at home and stop it afterwards.

## Before you publish

```bash
npm run build:version   # after changing anything in docs/assets/ or a trip page's files
npm run check           # looks for mistakes; changes nothing
```

`build:version` puts a version on every script and stylesheet address in every page (`app.js?v=3f9c2a1b`). The version is a fingerprint of the file, so a visitor's browser fetches a file again exactly when it has changed, and a page never runs with an old copy of its own code. `npm run build:pages` does this too.

`check` fails, and says why, if a page is missing the security policy or has script written into it, if anything loads from another site or a page may talk to anywhere it shouldn't, if an email address has got into `docs/`, if the copies of D3 and topojson differ from the ones npm installed, if a data file or script doesn't parse, or if a page's versions are out of date. It then tests the globe without a browser (`scripts/test-globe.mjs`): that a flick or a zoom redraws the map once per screen refresh, and that countries are drawn where D3 puts them.

## The map page

`docs/index.html` is a globe that fills the window, with the countries and their scores in a panel over it. On a phone the panel is a sheet that pulls up from the bottom.

- `docs/assets/globe.js` draws the map and handles dragging, zooming and flying from place to place. It knows nothing about scores or trips.
- `docs/assets/app.js` is the country list, the filters and the country panels. It tells the globe what to colour and hears what was clicked.
- `docs/assets/home.css` is the page's look. The map's colours are the `--g-*` values at the top, one set for light and one for dark. The dark set is written out twice, as in `styles.css`.

On the map a visitor can drag to spin, scroll or pinch to zoom, click a country, and switch between the globe and a flat map. "Surprise me" spins to a country at random (one that matches the filters, if any are on). Pointing at a country in the list turns the globe to it.

The map is drawn at four levels of detail so that it moves smoothly: full detail close in, and three thinned copies of the shapes from further out (the coarsest is what a phone shows of the whole globe). The copies are made in the browser from `world.json` as the page loads, so nothing needs rebuilding when the map data changes.

The whole map is redrawn on every frame while it moves, so how long one redraw takes decides how smooth it is. D3 can draw any shape in any view but is too slow for that, so `globe.js` does its own drawing for the globe and for the flat map (`trace` and the functions after it) and leaves D3 the second in which one turns into the other. `npm run check` compares the two.

## Scores, filters and the country list

The map colours every country by its score out of 10, red for the lowest to green for the highest. Each country is scored 1 to 10 for Food, Activities, Budget friendly, Family friendly and Safety, and for eight interests, Beaches, History, Wildlife, Hiking, Relax, Skiing, Culture and Nightlife. Its overall score is the average of six numbers: the five categories and its best interest, so a country is judged by what it does best rather than marked down for having no coast. The scores are in `docs/data/ratings.json`, one country to a line: its five category scores, then its five interest scores. A state or island with none of its own takes its country's. To change them, run `npm run rate`: a page on your computer only (not published) where you pick a country, click a number for each, and it saves straight into the file. The first scores were drafts written by Claude; the page lists which ones you have checked. Visitors see it too: a place in `checked` gets "✓ Checked" beside its scores on the map and on its place page, and a tick on its card; `docs/scores/` (How the scores work, linked from every score) says what the scores are, where they come from and how many countries are checked. The map reads `checked` straight from `ratings.json`; the place pages and the count need `npm run build:pages` after a rating session. Nothing on the site may claim more checking than `checked` records.

**Warnings hold Safety down for a while.** `ratings.json` keeps each place's normal-times scores. When something makes a place less safe for a time (a war, an emergency), it gets an entry in `docs/data/warnings.json`: a title, a line saying what's happening, and the Safety score to use while it lasts, e.g. `"QAT": { "title": "Gulf conflict", "text": "…", "safety": 6 }`. While it's there, that Safety (never higher than the normal one) is used for the overall score, the map colours and the filters; the place's panel, card and place page show the warning with "6 while it lasts (10 normally)" and a link to the UK travel advice; the rating page shows it too; and How the scores work lists the warnings on now. A state or region with no scores of its own takes its country's warning. When it ends, delete the entry, run `npm run build:pages` and publish: everything returns to the normal score. Where the colours change is `SCORE_STOPS` in `docs/assets/globe.js` and `--g-s1` to `--g-s4` in `docs/assets/home.css`.

**A good month is more than the weather.** The When filter counts a month as good for a place if its weather is Great, or if it is that place's season for something: the northern lights or the midnight sun (`also` in `scripts/weather-points.json`, e.g. Lofoten), or snow for a place with a Skiing score of 8 or more (December to March in the north, June to September in the south; with Skiing and a month both picked, the month must be in the ski season). Cards and the Weather tab say why. **Temperature** is a slider with two ends, 0 to 40 °C, on the average daily high (`TEMP` in `app.js`; at either end there is no limit). It keeps places in that range in the month picked or, with none picked, in any month, and the cards say how warm or when. With a temperature picked a month needn't be rated Great, which stops at 34 °C: it only has to have 160 mm of rain or less (`DRY`), so Cambodia in April shows for someone who wants 35 °C. The Heat answer in About you gets the same rule. The interests include Skiing, Culture and Nightlife.

**Regions are judged on their own.** Every state, island and travel region has its own scores, weather and card, and the When filter and the map judge each on its own months. Countries whose parts are good to visit at different times are split into travel regions (Lofoten and Oslo, Goa and Ladakh, Hokkaido and Okinawa); countries that are the same all over stay whole. The regions, and how the split was decided, are at the top of `scripts/fetch-regions.mjs`: run it, then `npm run build:data`, `npm run build:weather` and score the new regions with `npm run rate`. A region shows its main town rather than a capital.

**Budget includes the flights.** The Budget score in `ratings.json` is the cost once you're there. The Budget score shown is the average of that and a flight score worked out from the distance between the visitor's home and the place (`FLIGHT_STEPS` in `app.js`: 10 for a short hop, 2 for the other side of the world), so it changes the overall score, the map colours and the Budget filter too. Home is guessed from the browser's time zone (`ZONES`), because looking up an IP address would mean contacting another site, and the site makes no outside requests. Visitors change it with "Flying from" at the top of Discover, and the browser remembers their choice. Big countries are measured from their main airport city (`HUBS`), not their middle. A country's panel shows the breakdown under its scores.

Below the heading on the map page are the filters, then every scored country (not states and islands) as a card with its score, sorted Top rated or A to Z. The filters on show are Where (continent), When (months the weather data rates Great) and the five people pick most: Beaches, Temperature, Budget, Families and Food. **More** opens the rest, with the sort. The Great for and Interests filters keep places scoring 8 or more in that category or interest (`GREAT` in `app.js`; choosing several keeps countries that have them all). There is also a box that narrows the list by name: a place's, its country's, its island group's ("Canary Islands", "Canaries") or a part of the world ("Europe", "South America"). With a filter on, countries that don't match go grey on the map. A place's panel opens on the things to know first (the visitor's passport, the journey from home, the bucket list, what the place is best for, the language) and the temperature chart; Scores, Weather and Advice are its other tabs.

**Entry rules for a UK passport** are in `docs/data/entry.json`, written by hand from GOV.UK's travel advice: `rules` by advice page, `only` for places whose rule differs from the page they share, and `against` for places the UK advises against. `npm run check:entry` reads GOV.UK again and names every page whose rules have changed since. Read each one, correct `entry.json`, set `checked` to that day, then run `npm run check:entry -- --keep`.

**Any other passport's rules** are in `docs/data/visa/`, one small file per passport, written by `npm run build:visas` from TravelRequirements.info's dataset (CC BY 4.0; the credit on the pages has to stay). Each rule is compared with a copy of Passport Index, and where the two differ the site says so or says "Check before you go". Run it every month or two, since rules change. The visitor's passport is taken to be that of the country they fly from, and the tile names it, so a wrong guess shows.

**The tiles at the top of a place** come from `docs/assets/visitor.js`, shared by the globe, the place pages and `build-pages.mjs`. The journey is an estimate from the distance (flights from Europe to the east go round Russia; stops aren't counted), or the train where that's the way to go (`TRAINS`). "Best for" is the place's highest mark, or one of them if several tie. Place pages are written for the UK, and `place.js` changes the tiles for anyone else.

**Place pages** (`docs/places/<name>/`) put the tiles, a map and the year's temperatures on the first screen, then the scores and monthly weather. `scripts/place-map.mjs` draws the map from the globe's own shapes and `docs/assets/climate.js` draws the chart here and on the globe. `docs/places/` is **Best places**: countries in order of score, with islands and regions found by typing, as a line under the buttons says (`places.js`; it matches as the map's box does).

**Links open the map as it was.** The page's address carries the filters and the place on show, in words, and changes as a visitor clicks, so copying it shares the view: `#when=feb&for=beaches,budget&where=europe`, `#c=JPN`, or both together. `when` takes a month (`feb` or `february`), `now` or `next` (this month and next, for links in posts and emails that stay right all year); `for` takes the Great for and interest names (`food`, `activities`, `budget`, `families`, `safety`, `beaches` … `nightlife`), joined by commas; `temp` takes a range in °C (`temp=20-25`; `temp=27-40` is 27 or more, and the older `for=hot` still means that); `where` takes `africa`, `americas`, `asia`, `europe` or `oceania`; `sort=az` sorts A to Z. A link with `where` opens the globe over that part of the world. The country box isn't kept. It is `addressFor` and `readFilters` in `app.js`. Each place and city panel also has a **Share** button (`shareButton`), since the site installed as a phone app has no address bar: it opens the phone's share sheet with that link, or copies it where there is no share sheet. `npm run build:pages` also writes `robots.txt`, which points search engines at the sitemap.

**About you, no account needed.** Everything personal stays in the visitor's browser (localStorage) unless they sign in, which saves their ticks and game record (`account/README.md`); the privacy notice says so. "I've been here" on a place's panel puts a tick on the map at that place and a "Been" tag on its card (`tcw.been`; ticking a country counts for its states). **About you** is in Your account (`#account`, drawn by `account.js`; the logic is `about`, `QUIZ` and `quizScore` in `app.js`, answers in `tcw.quiz`), and a "Suits you" line above the list says what the answers are doing. It asks: flying from (`tcw.home`), temperature (a range of daily highs, in the month picked under When, or in at least four months with none), budget (a range from 0, tight, to 10, splash out: a place's spot on it is 10 minus its Budget score), pace (a range; its middle decides whether slow or packed places move up), and two switches, somewhere new and taking kids (keeps Family friendly 6 or more), and what you like (`likes`, counted twice). The ranges use the same two-ended slider as the Temperature filter (`twoEnds`), the full width means any, and answers kept from before the ranges are turned into them (`OLD`). Adding a question means adding it to `account/src/about.js` too; a test compares them. With any answer given, places under a travel warning are left out, a place must suit the answers 6.5 or more (`SUITS`), and the map is coloured by that figure. The answers filter the list and the map like the other filters, and Top rated orders by how well a place suits them (`quizScore`: the overall score counted twice with Family friendly, Budget, Food, Relax or Beaches, or Activities and Culture or History as the answers ask). "Turn off" there stops them without losing them. They aren't put in the address, so a shared link doesn't carry them.

**The menu** (`docs/assets/menu.js` and `menu.css`) is on every page but a client's, top left, and stays there as the page scrolls. It is the site's only navigation, and its items are one list (`ITEMS`), so a new page is added there once. The map page opens the game, Where I've been and the account in place (`cornerMenu.use` in `play.js`). Every other page also has "Back to the globe" at the top right. An orange dot on the button means today's mystery country hasn't been played. The sample trips load `menu.css` without `styles.css`, so it brings its own colours.

**What's new** was taken off the site on 2026-12-23 too. `docs/new/` goes on to the globe.

**Where to go by month** was taken off the site on 2026-12-23. Its old addresses (`docs/where-to-go/`) go on to the globe with that month picked, and the pages are in git history at f328f65.

**The mystery country and Where I've been** (`docs/assets/play.js`):

- **Mystery country** (`#play`): one a day, the same for everyone, changing at the visitor's midnight. Six guesses, typed or tapped on the globe; each colours the map from red (far) to green (near) and says how far and which way. A new clue comes with each wrong guess, taken from the scores, weather and things to do. The answers come from `POOL`, in an order every browser works out the same way, so **changing `POOL` changes today's country**. The answer can be read in the code; it is only a game. Today's guesses, the run of days and the totals are in `tcw.play`. Practice rounds don't count.
- **Where I've been** (`#been`): the places ticked, by continent. Tapping a country on the globe ticks or unticks it, and unticking a country unticks its states. A country counts when it or any of its states is ticked. "Share my map" makes a picture (below). Its "Copy my list" button copies a link with the ticks in it (`#been=FRA,JPN`): opening it offers to add them, which is the way to move them to another device, or keep a copy.
- **Share pictures** (`docs/assets/picture.js`): the result and the map are each drawn on a 1080 × 1350 canvas in the visitor's browser, and nothing is uploaded. Phones that can share files get "Share picture", which opens the share sheet; everything else gets "Copy picture". Both can save it or copy the text. The result picture never shows the guesses or the answer.

**LGBT+ friendly** (`for=lgbt`) keeps places where same-sex couples can marry or register a partnership and no law punishes LGBT+ people (no criminal law, death penalty, "propaganda" law or restrictions on LGBT+ groups), and a place's Travel advice tab has an "LGBT+ travellers" section. The laws are in `docs/data/lgbt.json`, from Kristopher Velasco's LGBTI National Policy Dataset (doi.org/10.17605/OSF.IO/WTA9P, CC BY 4.0, which allows commercial reuse with credit; the credit is in the map's footer and on each section). Download `LGBTI_Policy_Data_Long.csv` from the project's files and run `npm run build:lgbt -- path/to/LGBTI_Policy_Data_Long.csv` when a new version comes out. Places the dataset doesn't cover (most territories, Hong Kong, Palestine) are never called friendly.

Every country, state and island that opens on the map shows a "Top 3 things to do" list near the top of its panel, and the first three show on its card. The lists are in `docs/data/activities.json`, keyed by the country codes in `countries.json`: three short lines each, written by hand. A code with no entry shows no list.

A country's panel has three tabs: Things to do, Weather and Travel advice. The Weather tab rates every month Great, Okay or Bad, with the average high and low and the rain. The figures are in `docs/data/weather.json`, built by `npm run build:weather` from weather stations' long-term averages (`scripts/weather-stations.json`). Anything no station covers (now only Bouvet Island's rain) uses NASA POWER's daily readings for 2015–2024, with temperatures corrected for height. The rules for each rating are at the top of `scripts/build-weather.mjs`.

There used to be destination guides and a trip planner (removed in November 2026; they are in the git history). The weather for 109 countries is taken at a place they named, with their best months: those are kept in `scripts/weather-points.json` for `npm run build:weather`.

## Place pages and the share card

`npm run build:pages` also writes a page for every place with its own scores, at `docs/places/<slug>/` (and an index at `docs/places/`): the best time to visit with the weather month by month, the top three things to do, the scores (before flights, which only the map can add), facts, areas and the UK travel advice, with a link that opens the place on the globe (`#c=JPN`). They are in the sitemap, so search engines find them. A region's address carries its country's name (`spain-andalusia`). The trader's address stays on the privacy and terms pages only.

Every page shares as `docs/assets/share.png`: the real globe coloured by score. Redraw it after big score changes with `npm run build:card` (needs Google Chrome).

## Settings

`docs/data/site.json`:

| Setting | What it does |
|---|---|
| `contactEmail` | Where the planning page's brief form sends to, and the contact address in the privacy notice. |
| `url` | The site's full address, e.g. `https://example.com/`. Needed for the sitemap. |
| `partners` | Booking links added to every country automatically (see Earning from the site). |

## Earning from the site

**Booking links.** Join an affiliate programme (places to stay, tours, car hire, insurance), then add its link:

As a partner in `site.json`. The address is a search link from the programme with gaps the site fills in with the country's name: `{place}` or `{country}`. For example `{ "label": "Places to stay", "url": "https://partner.example/search?q={country}&ref=YOUR-ID" }`. Take the real address format from the programme: each has its own.

The links appear under "Book it" on a country's Travel advice tab. Only `https://` links are shown. Wherever one appears, the page adds a line saying that some links earn a commission.

**Paid planning.** `docs/plan/` is the page that sells it: what's on a trip page, a live sample in a phone frame, prices, and a brief form. The form emails the brief to `contactEmail`; until that's set, it copies the answers and says bookings open soon. Prices are in `docs/plan/index.html` and `PRICES` in `docs/assets/plan.js`.

Trip pages are made with the `/travel-plan-client` skill, and the rest (questions, payment, delivery, changes) is done by email. A client's page is published **locked with a password**: `npm run lock -- <slug>` turns `business/clients/<slug>/trip.html` into `docs/c/<slug>/`, which holds only a password box (`index.html`) and the trip scrambled (`trip.lock`, AES-256-GCM with a key made from the password by PBKDF2-SHA256, 600,000 rounds). It prints the link and the password to email to the client; the password is kept in `business/clients/<slug>/password.txt`, so rebuilding after changes keeps it (delete that file for a new one). The client types it once and their browser remembers it. The repository is public, so this is what keeps a client's trip private: without the password, `trip.lock` is noise. `npm run check` fails if anything readable is in `docs/c/`. Samples are in `docs/plan/samples/`. Client briefs and the log are in `business/clients/`, which git ignores: keep it that way, since it holds names and email addresses. Marketplace copy is in `business/listings.md`.

## Privacy, terms and sitemap

`npm run build:pages` writes the privacy notice and terms (`docs/privacy/`, `docs/terms/`), the footers of the planning and sample pages, and, with `url` set in `site.json`, `docs/sitemap.xml`. Run it after changing `site.json`.

## Map and country data

`npm install && npm run build:data` regenerates `docs/data/world.json`, `docs/data/countries.json` and the two libraries in `docs/assets/lib/`. You only need this to update the underlying data.

Some shapes are changed from the source map, all at the top of `scripts/build-data.mjs`:

- Gaza (`XGZ`) and the West Bank (`XWB`) are listed separately in place of Palestine. Their facts are written there too.
- Territories the source draws as part of another country get a shape of their own: French Guiana, Guadeloupe, Martinique, Réunion, Mayotte, Caribbean Netherlands, Svalbard and Jan Mayen, Tokelau, Christmas Island and the Cocos (Keeling) Islands.
- Western Sahara is drawn as the whole territory up to 27°40'N rather than only the strip east of the Moroccan wall.

Weather figures are from the [WMO's 1991–2020 normals](https://doi.org/10.25921/800j-vn07), NOAA's GHCN-Daily, the [World Weather Information Service](https://worldweather.wmo.int), climate tables on Wikipedia (CC BY-SA), [CRU CL 2.0](https://crudata.uea.ac.uk/cru/data/hrg/) (ODbL) and [NASA POWER](https://power.larc.nasa.gov). Map shapes are from Natural Earth via [world-atlas](https://github.com/topojson/world-atlas). Country facts are from [mledoze/countries](https://github.com/mledoze/countries) (ODbL). The libraries are [D3](https://d3js.org) and topojson-client (both ISC).

## Countries split into states

Australia, Canada, the United Kingdom and the United States are drawn state by state (for the UK: England, Scotland, Wales and Northern Ireland). Each state has its own entry and can have its own scores; one without takes its country's. The country keeps its entry and lists its states under "Explore by area".

Two countries are split more loosely. Indonesia is drawn as Java, Sumatra, Bali, Nusa Tenggara, Sulawesi and Indonesian Borneo (`ID-JW`, `ID-SM`, `ID-BA`, `ID-NU`, `ID-SL`, `ID-KA`), each made of several provinces joined together; Maluku and Papua stay as Indonesia. Malaysia has Malaysian Borneo (`MY-EM`) split off, and the peninsula stays as Malaysia.

Some islands are split off their country the same way, and are listed on the country's page: Mallorca (`ES-MLL`), Ibiza (`ES-IBZ`), each of the seven Canary Islands (such as `ES-TEN` for Tenerife), the Azores (`PT-20`), Madeira (`PT-30`), Sardinia (`IT-88`), Sicily (`IT-82`) and Corsica (`FR-20R`). These are set up in `extras` and `splits` in `scripts/build-data.mjs`.

To split up another country:

1. `node scripts/fetch-states.mjs BRA` saves its state outlines to `scripts/states/`. Natural Earth has states at the map's level of detail for Australia, Brazil, Canada, China, India, Indonesia, Russia, South Africa and the USA, and larger parts for a few others, such as the UK.
2. Add the country to `states` in `scripts/build-data.mjs`, with each state's code and capital. States can also be joined into larger areas there, as Indonesia's are.
3. `npm run build:data`.
