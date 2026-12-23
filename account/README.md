# Accounts

Optional sign-in with Google, so the places someone has been and their mystery country record follow them between
devices. The site works the same without it. The page side is `docs/assets/account.js`.

- **What is kept:** Google's ID number for the person, their ticks, their game record, their About you answers (`src/about.js`: chosen from lists, nothing typed), and when they last used it.
  Google also sends the email address; it is not stored. Changing any of this means changing the privacy notice too
  (`scripts/build-pages.mjs`).
- **Signing in:** the authorization code flow with PKCE, state and nonce. A session is a random cookie
  (`__Host-tcw`: HttpOnly, Secure, SameSite=Lax) and only its hash is stored. It lasts a year from its last use.
- **Changes** are accepted only from the site's own address (the Origin header).
- **Two devices:** ticks are sent as changes (added, removed), so one device never undoes another's. About you answers are sent one at a time, and the latest wins. Game records are
  merged by `src/merge.js`, which never counts a game twice. Changes made offline are sent later.
- **Signing out** clears that browser. **Delete my account** removes everything at once; Cloudflare's restore copies
  last 7 days on the free plan. Accounts unused for two years are removed.

```bash
npm install
npm test
npm run dev      # the whole site at http://localhost:8138 with a pretend Google and a database in memory
npm run db       # migrations to the real database
npm run deploy   # tests, then live
```

**Setting up Google** (once): a Google Cloud project with an External, published consent screen, and a Web application
client whose redirect address is exactly `https://thecornerworld.com/api/auth/callback`. Its ID and secret go into the
Worker's settings in Cloudflare as the secrets `GOOGLE_CLIENT_ID` and `GOOGLE_CLIENT_SECRET`. Try it at
`thecornerworld.com/#account`, then set `ACCOUNTS_LIVE = "yes"` in `wrangler.toml` and deploy.
