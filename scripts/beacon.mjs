// Cloudflare Web Analytics: one small script from Cloudflare on every page except a client's locked
// trip page (docs/c/), so we can count real visits and see where they came from (an X ad, Google…).
// It sets no cookies and keeps nothing that identifies a visitor. The owner chose it, 2026-12-22.
// The site's token is `analyticsToken` in docs/data/site.json; empty turns the script off everywhere.
// `npm run build:version` (and so `build:pages`) writes it into the pages; `npm run check` tests it.
import { relative } from "node:path";

export const SCRIPT_HOST = "https://static.cloudflareinsights.com";
export const CONNECT_HOST = "https://cloudflareinsights.com";

export const tag = (token) => `<script defer src="${SCRIPT_HOST}/beacon.min.js" data-cf-beacon='{"token": "${token}"}'></script>`;

// A client's locked trip page never counts: its address is private
export const counted = (docs, page) => !/^c[\\/]/.test(relative(docs, page));

const ANY_TAG = /\n?<script defer src="https:\/\/static\.cloudflareinsights\.com\/beacon\.min\.js"[^>]*><\/script>/g;

// The page with the script and its two hosts in the policy when `on`, and with neither when not.
// Running it twice changes nothing.
export function withBeacon(html, token, on = true) {
  const policy = (content) => content.split(";").map((part) => {
    const words = part.trim().split(/\s+/).filter((w) => w !== SCRIPT_HOST && w !== CONNECT_HOST);
    if (on && token && words[0] === "script-src") words.push(SCRIPT_HOST);
    if (on && token && words[0] === "connect-src") words.push(CONNECT_HOST);
    return words.join(" ");
  }).join("; ");
  let out = html
    .replace(ANY_TAG, "")
    .replace(/(<meta http-equiv="Content-Security-Policy" content=")([^"]*)(")/, (_, a, content, b) => a + policy(content) + b);
  if (on && token) out = out.replace("</head>", `${tag(token)}\n</head>`);
  return out;
}
