"""Schedule @TheCorner_World's X posts through Buffer (free plan), so they go out without anyone's Mac.

Run by the cloud routine "TheCorner World: X posts" (instructions: routine.md beside this file).
Needs BUFFER_API_KEY in the environment. Standard library only. The same Buffer account holds
@TheCorner_FC's channels, so the channel is always picked by its handle (BUFFER_X_HANDLE overrides).

  python3 buffer_post.py channels               # list every channel Buffer holds
  python3 buffer_post.py room                   # posts queued for World's X, room left (free plan: 10)
  python3 buffer_post.py scheduled              # what Buffer holds for World's X now
  python3 buffer_post.py recent [days]          # what went out or is queued, newest first (default 14 days)
  python3 buffer_post.py post set.json [--dry-run]
  python3 buffer_post.py delete <post id>
  python3 buffer_post.py audit [days]           # each kind of post's views and likes

set.json: [{"at": "2026-12-11 08:00", "words": "...", "card": "cards/1.png", "spec": {...}}, ...]
"at" is UK time. A post less than 10 minutes away is skipped, and so is one at a time Buffer
already holds (a re-run never posts twice). "spec" is for render.py and ignored here.
"""
import base64
import re
import json
import os
import sys
import urllib.error
import urllib.request
from datetime import datetime, timedelta, timezone
from zoneinfo import ZoneInfo

API = "https://api.buffer.com"
UPLOADS = "https://uploads.buffer.com/uploads"
UK = ZoneInfo("Europe/London")
ROOM = 10   # Buffer's free plan: 10 scheduled posts per channel at a time, refilled as they go out


def key():
    k = os.environ.get("BUFFER_API_KEY")
    if not k:
        sys.exit("BUFFER_API_KEY is not set")
    return k


def gql(query, variables=None):
    body = json.dumps({"query": query, "variables": variables or {}}).encode()
    req = urllib.request.Request(API, body, {"Content-Type": "application/json",
                                             "Authorization": f"Bearer {key()}"})
    try:
        with urllib.request.urlopen(req, timeout=60) as r:
            out = json.load(r)
    except urllib.error.HTTPError as e:
        sys.exit(f"Buffer API {e.code}: {e.read().decode()[:500]}")
    if out.get("errors"):
        sys.exit(f"Buffer API error: {json.dumps(out['errors'])[:500]}")
    return out["data"]


def gql_try(query, variables=None):
    """As gql, but a refusal comes back as (None, message) instead of stopping the run."""
    body = json.dumps({"query": query, "variables": variables or {}}).encode()
    req = urllib.request.Request(API, body, {"Content-Type": "application/json",
                                             "Authorization": f"Bearer {key()}"})
    try:
        with urllib.request.urlopen(req, timeout=60) as r:
            out = json.load(r)
    except urllib.error.HTTPError as e:
        return None, f"HTTP {e.code}"
    if out.get("errors"):
        return None, out["errors"][0].get("message", "error")[:200]
    return out["data"], None


def org_id():
    orgs = gql("{ account { organizations { id } } }")["account"]["organizations"]
    if not orgs:
        sys.exit("no Buffer organization")
    return orgs[0]["id"]


def channels(org):
    q = "query($o: OrganizationId!) { channels(input: {organizationId: $o}) { id name displayName service isDisconnected isQueuePaused } }"
    return gql(q, {"o": org})["channels"]


# Buffer holds @TheCorner_FC's channels too, so the channel is picked by its handle, never by being the
# only one of its kind.
HANDLES = {"twitter": os.environ.get("BUFFER_X_HANDLE", "TheCorner_World")}


def plain(text):
    return re.sub(r"[^a-z0-9]", "", str(text or "").lower())


def handle_of(c):
    return str(c.get("name") or c.get("displayName") or "")


def is_ours(c, want):
    # Buffer's name is the handle and displayName the profile name; either may drop the underscore
    return plain(want) in (plain(c.get("name")), plain(c.get("displayName")))


def x_channel(org, service="twitter"):
    names = ("twitter", "x") if service == "twitter" else (service,)
    want = HANDLES.get(service, "")
    every = [c for c in channels(org) if str(c["service"]).lower() in names]
    xs = [c for c in every if is_ours(c, want)]
    if len(xs) != 1:
        sys.exit(f"expected one {service} channel named {want}, found {len(xs)} "
                 f"(Buffer has: {', '.join(handle_of(c) for c in every) or 'none'}): run 'channels'")
    c = xs[0]
    if c.get("isDisconnected") or c.get("isQueuePaused"):
        sys.exit(f"X channel {c['name']} is disconnected or paused in Buffer")
    return c["id"]


def scheduled(org, channel):
    q = """query($o: OrganizationId!, $c: [ChannelId!]) { posts(input: {organizationId: $o,
      filter: {status: [scheduled], channelIds: $c}, sort: [{field: dueAt, direction: asc}]}, first: 50)
      { edges { node { id text dueAt } } } }"""
    return [e["node"] for e in gql(q, {"o": org, "c": [channel]})["posts"]["edges"]]


def upload(org, path):
    data = open(path, "rb").read()
    b64 = lambda s: base64.b64encode(s.encode()).decode()
    req = urllib.request.Request(UPLOADS, data, {
        "Authorization": f"Bearer {key()}", "Tus-Resumable": "1.0.0",
        "Content-Type": "application/offset+octet-stream", "Upload-Length": str(len(data)),
        "Upload-Metadata": f"filename {b64(os.path.basename(path))},organizationId {b64(org)}"})
    try:
        with urllib.request.urlopen(req, timeout=120) as r:
            out = json.load(r)
    except urllib.error.HTTPError as e:
        sys.exit(f"upload {path} failed {e.code}: {e.read().decode()[:300]}")
    return out["id"]


def create(channel, words, due, asset):
    q = """mutation($i: CreatePostInput!) { createPost(input: $i) {
      ... on PostActionSuccess { post { id dueAt } } ... on MutationError { message } } }"""
    i = {"text": words, "channelId": channel, "schedulingType": "automatic", "mode": "customScheduled",
         "dueAt": due, "assets": [{"image": {"id": asset}}] if asset else []}
    r = gql(q, {"i": i})["createPost"]
    if "post" not in r:
        sys.exit(f"createPost failed: {r.get('message')}")
    return r["post"]


def utc(at):
    t = datetime.strptime(at, "%Y-%m-%d %H:%M").replace(tzinfo=UK).astimezone(timezone.utc)
    return t, t.strftime("%Y-%m-%dT%H:%M:%S.000Z")


def post(path, dry):
    posts = json.load(open(path))
    base = os.path.dirname(os.path.abspath(path))
    org = org_id()
    ch = x_channel(org)
    held = {q["dueAt"][:16] for q in scheduled(org, ch)}
    now = datetime.now(timezone.utc)
    for p in posts:
        t, due = utc(p["at"])
        card = p.get("card")
        if card and not os.path.isabs(card):
            card = os.path.join(base, card)
        head = p["words"].splitlines()[0][:70]
        if len(p["words"]) > 280:
            print(f"SKIP {p['at']} {head}: over 280 characters")
            continue
        if t - now < timedelta(minutes=10):
            print(f"SKIP {p['at']} {head}: under 10 minutes away")
            continue
        if due[:16] in held:
            print(f"SKIP {p['at']} {head}: Buffer already holds a post at this time")
            continue
        if card and not os.path.exists(card):
            sys.exit(f"card missing: {card}")
        if dry:
            print(f"DRY {p['at']} UK {head} + {os.path.basename(card) if card else 'no card'}")
            continue
        if len(held) >= ROOM:
            print(f"SKIP {p['at']} {head}: Buffer's free queue is full ({ROOM})")
            continue
        made = create(ch, p["words"], due, upload(org, card) if card else None)
        held.add(due[:16])
        print(f"SCHEDULED {p['at']} UK {head} (Buffer post {made['id']})")


# The audit: Buffer pulls each sent post's numbers from X once a day (up to a day late), so only posts
# sent through Buffer are seen. Each measured post is printed with its views; the routine sorts them into kinds.
VIEWS = ("views", "impressions", "reach")
ENGAGE = ("reactions", "comments", "reposts", "shares", "saves", "quotes")


def audit(days):
    import statistics
    org = org_id()
    q = """query($o: OrganizationId!, $c: [ChannelId!], $after: String) { posts(after: $after, first: 50,
      input: {organizationId: $o, filter: {status: [sent], channelIds: $c}, sort: [{field: dueAt, direction: desc}]})
      { edges { node { text dueAt metrics { type value } } } pageInfo { hasNextPage endCursor } } }"""
    since = datetime.now(timezone.utc) - timedelta(days=days)
    rows, after, ch = [], None, x_channel(org)
    for _ in range(4):   # at most 200 posts
        data, err = gql_try(q, {"o": org, "c": [ch], "after": after})
        if err:
            print(f"Buffer gave no numbers ({err}). Carry on without the audit.")
            return
        page, old = data["posts"], False
        for e in page["edges"]:
            n = e["node"]
            if datetime.fromisoformat(n["dueAt"].replace("Z", "+00:00")) < since:
                old = True
                break
            m = {x["type"]: x["value"] for x in (n.get("metrics") or [])}
            if m:
                rows.append((next((m[k] for k in VIEWS if m.get(k)), 0), sum(m.get(k, 0) for k in ENGAGE),
                             datetime.fromisoformat(n["dueAt"].replace("Z", "+00:00")).astimezone(UK),
                             " / ".join(l for l in (n["text"] or "").splitlines() if l.strip())[:110]))
        if old or not page["pageInfo"]["hasNextPage"]:
            break
        after = page["pageInfo"]["endCursor"]
    print(f"{len(rows)} measured posts in the last {days} days")
    if rows:
        print(f"typical post: {statistics.median(r[0] for r in rows):.0f} views")
        for v, e, t, words in sorted(rows, key=lambda r: -r[0]):
            print(f"{v:>6.0f} views {e:>3.0f} engaged  {t:%a %d %b %H:%M}  {words}")


def main():
    a = sys.argv[1:]
    if not a:
        sys.exit(__doc__)
    if a[0] == "channels":
        for c in channels(org_id()):
            print(c)
    elif a[0] == "scheduled":
        org = org_id()
        for p in scheduled(org, x_channel(org)):
            print(p["dueAt"], p["id"], p["text"].splitlines()[0])
    elif a[0] == "post" and len(a) >= 2:
        post(a[1], "--dry-run" in a)
    elif a[0] == "recent":
        org = org_id()
        q = """query($o: OrganizationId!, $c: [ChannelId!]) { posts(first: 100, input: {organizationId: $o,
          filter: {status: [scheduled, sent], channelIds: $c}, sort: [{field: dueAt, direction: desc}]})
          { edges { node { dueAt status text } } } }"""
        since = datetime.now(timezone.utc) - timedelta(days=int(a[1]) if len(a) > 1 else 14)
        for e in gql(q, {"o": org, "c": [x_channel(org)]})["posts"]["edges"]:
            n = e["node"]
            if n.get("dueAt") and datetime.fromisoformat(n["dueAt"].replace("Z", "+00:00")) < since:
                break
            when = datetime.fromisoformat(n["dueAt"].replace("Z", "+00:00")).astimezone(UK).strftime("%a %d %b %H:%M")
            print(f"{when} [{n.get('status')}] " + " / ".join(l for l in (n["text"] or "").splitlines() if l.strip())[:160])
    elif a[0] == "room":
        org = org_id()
        q = scheduled(org, x_channel(org))
        last = max((p["dueAt"] for p in q), default="")
        when = datetime.fromisoformat(last.replace("Z", "+00:00")).astimezone(UK).strftime("%Y-%m-%d %H:%M") if last else "-"
        print(f"X: {len(q)} queued, room {max(ROOM - len(q), 0)}, last {when} UK")
    elif a[0] == "audit":
        audit(int(a[1]) if len(a) > 1 else 28)
    elif a[0] == "delete" and len(a) == 2:
        q = "mutation($i: DeletePostInput!) { deletePost(input: $i) { ... on DeletePostSuccess { id } ... on MutationError { message } } }"
        print(gql(q, {"i": {"id": a[1]}})["deletePost"])
    else:
        sys.exit(__doc__)


if __name__ == "__main__":
    main()
