"""Render cards for a set file: every post with a "spec" gets its PNG at "card".

  python3 business/social/twitter/cloud/render.py set.json

Each spec is the JSON post.html takes (see the comment above SPEC in source/post.html).
Serves source/ on a local port and screenshots it with headless Chrome or Chromium at 2400x1350.
Run source/make-data.cjs first so the scores are today's.
"""
import functools
import http.server
import json
import os
import shutil
import subprocess
import sys
import threading
import urllib.parse

HERE = os.path.dirname(os.path.abspath(__file__))
SOURCE = os.path.join(HERE, "..", "source")
CHROMES = ("google-chrome", "google-chrome-stable", "chromium", "chromium-browser", "chrome",
           "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome")


def chrome():
    for c in CHROMES:
        if shutil.which(c) or os.path.exists(c):
            return shutil.which(c) or c
    sys.exit("no Chrome or Chromium: install one (apt-get install -y chromium, or npx playwright install chromium)")


def main(path):
    posts = json.load(open(path))
    base = os.path.dirname(os.path.abspath(path))
    class Quiet(http.server.SimpleHTTPRequestHandler):
        def log_message(self, *a):
            pass
    handler = functools.partial(Quiet, directory=SOURCE)
    server = http.server.ThreadingHTTPServer(("127.0.0.1", 0), handler)
    threading.Thread(target=server.serve_forever, daemon=True).start()
    port, exe = server.server_address[1], chrome()
    for p in posts:
        if "spec" not in p:
            continue
        out = p["card"] if os.path.isabs(p["card"]) else os.path.join(base, p["card"])
        os.makedirs(os.path.dirname(out), exist_ok=True)
        url = f"http://127.0.0.1:{port}/post.html?spec=" + urllib.parse.quote(json.dumps(p["spec"]))
        subprocess.run([exe, "--headless=new", "--no-sandbox", "--hide-scrollbars", "--disable-gpu",
                        "--force-device-scale-factor=2", "--window-size=1200,675",
                        "--virtual-time-budget=4000", f"--screenshot={out}", url],
                       check=True, capture_output=True, timeout=90)
        print("card", out)
    server.shutdown()


if __name__ == "__main__":
    if len(sys.argv) != 2:
        sys.exit(__doc__)
    main(sys.argv[1])
