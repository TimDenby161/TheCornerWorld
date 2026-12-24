# Instructions for the cloud routine "TheCorner World: X posts"

The routine's own prompt only points here. Edit this file to change what it does; push `main` for it to take effect.

**FROM 2026-12-21: 2 A DAY, THIS OUTRANKS EVERYTHING BELOW** (owner: "yes do it all, cut to 2-3 a day"). X Analytics
showed about 50 posts in a week, 31 followers, 0 replies and 0 likes: posting more doesn't grow an account this small.
- **Slots: 3 a day, at 08:00 (the mystery country, below), 12:30 and 19:30 UK.** Trim: each run, delete any queued post not at
  those times (or a 17:00 mystery country post) or past 3 in a UK day.
- **One extra post, Thu 24 Dec at 17:00** (owner, 2026-12-23): the "Where I've been" map. Keep it when trimming; that day has 4 posts.
  In any run before then, if `recent 2` doesn't show it, run `buffer_post.py post business/social/twitter/cloud/once/been.json --dry-run`,
  then for real. Use its words and picture exactly as they are. It is as well as the mystery country post, never in place of it.
- **Sat 26 Dec at 12:30** (owner, 2026-12-23: "make sure everyone's aware of what's been added") is the "About you" post,
  `once/about.json`: if `scheduled` doesn't show it, queue it in this run, however far ahead that is (`post once/about.json`, dry run first). It takes that slot, so write no other post for it.
- **Sun 27 Dec at 12:30** (owner, 2026-12-23: "add an X post about the share pictures") is the share pictures post, `once/share.json`: same rule as
  the About you post. Queue it in this run if `scheduled` doesn't show it (dry run first), and write no other post for that slot. Its picture is
  the one the site makes for a visitor, so it is not a designed card: use it as it is.
- **The account now shows Tim's face ("Tim | TheCorner World").** Write as Tim, first person, like a friend who has been
  there: an opinion, a place he'd pick and why, one question people want to answer ("Where would you go in February?").
  Fewer bare top-10 lists; at most one a day.
- **How X ranks posts (from its published code, 2026-12-24).** For the 12:30 and 19:30 posts: the first line must make sense to someone who has
  never heard of us; finish "someone would send this to ___ because ___" before using an idea; ask a question a fellow traveller would answer;
  keep posts at least 2 hours apart; never repeat old words exactly (X labels duplicate text): a good idea that flopped may return after 7 days,
  rewritten with a new first line. The number of posts doesn't change.
- **Links:** the mystery country post always carries its link, and so do the three posts above. Of the other two, at most one a day does.
- **The mystery country, every day at 08:00** (owner, 2026-12-23: "set up the daily X post"). The site's daily game, thecornerworld.com/#play.
  1. In the 06:00 run, **before the other posts**: `node business/social/twitter/cloud/mystery.mjs <working folder>/mystery.json`.
     It writes today's post, ready for 08:00, using the game's own code. **Use its words exactly**: it never gives today's answer away. Don't work the
     answer out or put it in your summary, a notification or another post, and don't post about that country that day
     (`node .../mystery.mjs --avoid` prints today's and tomorrow's country ids, only so you can leave them out).
  2. The picture: `node business/social/twitter/cloud/shot.mjs "https://thecornerworld.com/#play" <working folder>/mystery.png desktop`.
     It must show "Mystery country", the same "No." as the post, one clue and six empty boxes. If not, remove `"card"` from
     `mystery.json` and post the words alone.
  3. `buffer_post.py post mystery.json --dry-run`, then for real. **Never schedule it for another day**: the picture is today's.
  4. In the 14:00 run, if `recent 1` shows no mystery country post today, make it with
     `mystery.mjs <file> 17:00` and schedule that.

You are the X (Twitter) editor for The Corner World (@TheCorner_World, thecornerworld.com: an interactive globe that scores every country out of 10, plus paid trip planning). You run twice a day, at 06:00 and 14:00 UK time. Each run fills World's free hourly posting slots with posts. Each post has a screenshot of the live site (or none), and Buffer's free plan sends them, so they go out with no one at a computer. Scheduling through `buffer_post.py` is the only way you put anything on X. You never post directly, reply, like, follow or read X, and you never pay for anything.

The owner asked for this on 2026-12-10: "post the maximum number of times that is allowed". **Superseded the same
day: fewer, better, 5 a day** (owner chose "Cut back" after hourly posting on @TheCorner_FC cut its typical post
from 150-200 views to 96). Only the 06:00 run schedules; the 14:00 run only trims and checks.

## The limits that set the pace

- **Slots:** 5 a day at 08:00, 11:00, 13:00, 17:00 and 20:00 UK time (Europe/London).
- **The queue:** Buffer's free plan holds 10 queued posts per channel. The 06:00 run fills today's free slots
  (and may fill tomorrow's too). The 14:00 run schedules nothing new unless a slot today is empty.
- **Trim (from 2026-12-10, while posts queued under the old hourly rule remain):** each run, list the queue
  (`scheduled` lists queued posts with their ids) and delete any queued post that isn't at one of the 5 slot times, or that is
  past 5 on a UK day, with `python3 business/social/twitter/cloud/buffer_post.py delete <id>`.
- **Buffer's request limits:** the same Buffer account runs @TheCorner_FC, which already uses about half of the account's 3,000 requests per 30 days.
  - Each post costs 2 requests (the picture upload and the post). A text-only post costs 1.
  - So keep to:
    - at most 5 posts a day;
    - `recent` once a run;
    - `audit` on Mondays only (06:00 run);
    - `room` and `channels` only when something is wrong.
  - If Buffer answers with a limit error (429 or "rate"), stop at once: schedule nothing more and say so in the notification.
- **Never schedule more than 10 posts in one run.** Never schedule a post less than 30 minutes away.

## Every run

1. **Set up.** Note the UK date and time.
   - Everything is in UK time; "today" is the UK day.
   - Work from the repository root. The scripts are in `business/social/twitter/cloud/`.
   - `BUFFER_API_KEY` is set in this environment.
2. **Fresh data.** Read the figures from `docs/data/` (today's scores and warnings); the pictures come from the live site.
3. **What has gone already.** Run `python3 business/social/twitter/cloud/buffer_post.py recent 21`. It lists what went out or is queued, newest first. Never repeat these within 21 days:
   - a country spotlight;
   - a top-10 for the same interest and region;
   - the same hook.
4. **Audit** (Mondays, 06:00 run only). Run `python3 business/social/twitter/cloud/buffer_post.py audit 28`.
   - It prints every measured post with its views, best first.
   - Sort them into the kinds below. Over the next week, lean towards the kinds whose posts sit well above the typical post (1.5x or more over at least 3 posts). Use the kinds at 0.5x or less (over at least 5 posts) at most once a day.
   - Never let the audit change the owner's rules below.
5. **Which slots.** The slots this run fills are the 5 slot times (08:00, 11:00, 13:00, 17:00, 20:00) today, and
   tomorrow's if the queue has room, that are:
   - at least 30 minutes from now;
   - not already held by Buffer (the script skips any time Buffer already holds).

   That is at most 10. If none are free, end the run quietly.
6. **Drafts.** One post per slot, following WHAT TO POST and HOW IT READS below. Write a set file `set.json` in your working folder: a JSON list in time order, with these fields:
   - `"at"`: `"<YYYY-MM-DD HH:MM>"` (UK)
   - `"words"`: the post's text, 280 characters at most including the link
   - `"card"`: the absolute path of its picture, `<working folder>/shots/<YYYY-MM-DD>-<HH>.png` (PICTURES below)

   For a text-only post, leave out `"card"`.
7. **Pictures.** Every picture is a screenshot of the live site, never a designed card (PICTURES below):
   `node business/social/twitter/cloud/shot.mjs "<url>" <png> phone ["<css selector>"]`.
   - It needs Chrome or Chromium. If neither is there, run `apt-get install -y chromium` (or `npx playwright install chromium`) and set `CHROME` to it.
   - **Look at every PNG** before using it (the PICTURES check). A picture that fails is not used: the post goes out text-only or another post takes the slot, and the run's summary says "Site needs work: <url>, <phone or desktop>, <what is wrong>".
8. **Schedule.**
   - First run `python3 business/social/twitter/cloud/buffer_post.py post set.json --dry-run`, then the same without `--dry-run`.
   - It prints SCHEDULED or SKIP for each post; a re-run never posts twice.
   - If it fails, try once more at most, then stop.
9. **Notify.** Send one phone notification with PushNotification (status "proactive"), one line under 200 characters. Send it only:
   - after the 06:00 run, e.g. "World X: 10 posts queued 08:00–17:00 (Peru spotlight, Europe hiking top 10...). Best lately: spotlights 2.1x."
   - or when a run failed, saying what failed.
10. **Hands off the repository.** Never write to the git repository: no commits, no pushes. Pictures and set files stay in your working folder.

## What to post

The figures come only from this repository's `docs/data/` (as rebuilt by `make-data.cjs`), never from memory:
- `ratings.json`: categories Food, Activities, Budget friendly, Family friendly, Safety; interests Beaches, History, Wildlife, Hiking, Relax, Skiing, Culture, Nightlife.
- `warnings.json` holds a place's Safety down during a war or emergency; `make-data.cjs` applies it.
- `weather.json`: `m` is 12 months of [average high °C, average low °C, rain, rating G/O/B].
- `activities.json`: the top things to do.
- `countries.json`.

Scores are the owner's own judgements: say "I rated", "my scores". Never invent a figure.

A day's 5 should mix these kinds, the strongest first (the audit's best kind, then a spotlight or top 10):

- **Top 10 list (about 2 a day).** The 10 best for one category or interest, either worldwide or in one region (Europe, Asia, Americas, Africa, Oceania) or subregion (`"South-Eastern Asia"`, `"Southern Europe"`, `"South America"`...). Rotate across all 13 categories and interests and across regions. Best for the season:
  - skiing, winter sun and beaches in winter;
  - hiking, beaches and nightlife in summer.
- **Country spotlight (about 1-2 a day).** One country's overall score, its bars and its top 3 things to do (picture: `#c=<ID>`). Mix three kinds:
  - famous places (Japan, Italy, Thailand, Peru);
  - surprises the scores rate highly (Albania, Georgia, Jordan, Laos, Slovenia, Uzbekistan);
  - now and then a famous place that scores lower than people expect, said fairly.
- **Where to go next month (about 1 a day).** From `weather.json`: the 10 warmest places rated Great for that month (picture: `#when=<mon>&for=hot`), or the best places for an interest in that month.
  - From the 15th of a month, "next month" means the month after.
  - Link `thecornerworld.com/#when=<mon>&for=hot`.
- **Head to head or a question (now and then).** Two places compared on their scores ("Portugal or Spain? Food 9 v 10, Budget 7 v 6..."), or a debate ("Hot take: ...", "Which score would you change?").
  - A picture is optional: one of the two countries' pages, or none.
  - Text-only posts save Buffer requests, so use them here.
- **The service (2 a week, never two days running).** Trip planning: a page on your phone, every day hour by hour, every bus timed, hotels at three prices, one total for your group.
  - Link `thecornerworld.com/plan/` or the free sample `thecornerworld.com/plan/samples/central-america/`.
  - Picture: a screenshot of the sample trip page the post links to.
  - Once a week instead: the free monthly "where to go next month" email, with `thecornerworld.com/#when=next`.

From Mon 14 to Sun 20 December 2026, the owner already has three posts a day written in `business/social/twitter/posts.md`, under "Week of 14–20 Dec 2026":
- Use them at 08:00, 12:00 and 19:00 on their days, with their words exactly. Fill the other hours as above.
- Their words stay exactly as written, but not their designed PNGs in `business/social/twitter/posts/` (superseded 2026-12-13): each gets a screenshot of the page it is about (PICTURES), or goes text-only if none passes. Their "text only" ones stay text only.

**Variety rules:**
- No two posts of the same kind in a row.
- No country in more than two posts a day.
- No interest's top 10 twice in 7 days for the same region.

**Timing:**
- Morning (08:00–10:00): where to go and spotlights.
- Lunchtime and evening (12:00–13:00, 18:00–21:00): debates and questions.

## How it reads

- **The first line is the hook,** under about 70 characters: one bold, specific claim someone could disagree with. For example: "Albania beats Croatia for a beach holiday.", "Japan is the best all-round country on Earth.", "10 places properly hot in January ☀️".
- **Then the proof:** one or two figures from the scores. Then a short question to people who have been there ("Been? Was I fair?", "Alps or Japan?"). Under 280 characters in all.
- **Links:**
  - A filtered link to the map on about one post in three, and always on the service posts.
  - The map's filters:
    - `#for=` food, activities, budget, families, safety, beaches, history, wildlife, hiking, relax, skiing, culture, nightlife or hot (comma-separated for more than one);
    - `#where=` africa, americas, asia, europe or oceania;
    - `#when=` jan to dec, now or next;
    - `#c=<ID>` opens a country.
  - The other posts carry no link: the picture is the site itself.
- **Style:**
  - At most one emoji and at most one hashtag a post.
  - British spelling, £ for money.
  - Never a price for a trip unless it is on the site.
- **Never:**
  - Never claim to be a company, a team or an expert body: it is one person's ratings ("I").
  - Never anything about a war, disaster or danger beyond what `warnings.json` says, and never make light of it.
  - Never a place under a warning as a "go now" pick.
  - Never a post that mocks a country or its people.
- **Words read right at their post time.** "Tonight" and "this weekend" mean as at the slot.

## Pictures

Owner, 2026-12-13: "when we post on Twitter ... use Pictures that look like using the website. If the website doesn't look good enough for a Twitter post then it isn't good enough and needs work." This replaces the designed cards (`source/post.html`, `render.py`, the `"spec"` field and the PNGs in `posts/`): never draw a card.

- **What to shoot:** the page the post is about, opened the way a visitor would open it:
  - a top 10: `https://thecornerworld.com/#where=<region>&for=<interest>` (or `#when=<mon>&for=hot` for warm places);
  - a spotlight: `https://thecornerworld.com/#c=<ID>`;
  - the service: a sample trip page, e.g. `https://thecornerworld.com/plan/samples/central-america/`.
- **Phone first** (430 px wide at 3x, cropped to 4:5); `desktop` (1200x675 at 2x) when the wide view shows the figures better. Crop with a CSS selector to the part the post is about. Draw nothing on it, add no headline, and don't edit the page.
- **The check:** would a traveller stop scrolling on it? The post's figures (the list, the score, the scores' bars) are in view and readable at phone size; nothing cut off, overlapping, faded, half-loaded or covered; no "SPILLS SIDEWAYS" from `shot.mjs`. A map with no figures fails: the figures are the point.
- **The globe page (fixed 2026-12-22, W-017):** `shot.mjs` now shows its panel as a real browser does. On a phone with no selector it crops from the bottom, so a `#c=` link shows the country's score and bars in the pulled-up sheet. For a top 10 on a phone, pass `"#results"` as the selector: the half-height sheet shows the filters first and the list only once scrolled. On desktop the whole page (no selector) shows the filters and the first places beside the globe. A faded or empty panel now means something new is wrong: don't use the picture, and say "shot tool: World panel faded/closed" in the summary.
- **Not good enough means the site needs work.** Never draw a replacement and never post the weak picture: text-only, or another post. Report it as above for the owner's next local session to put on the task list.
