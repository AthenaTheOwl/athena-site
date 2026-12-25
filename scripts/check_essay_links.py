"""Check that every external link in the essays still opens the thing it cites.

A status code is not enough. Some publishers answer a missing document with a
"page not found" web page and a success status, so a citation can die while
every status check stays green. This script also looks at what came back: a
link that ends in .pdf must return a PDF, and the page it lands on must not
call itself an error page.

Exit status is 1 when any link is broken. Links that refuse automated readers
(401, 403, 429) or whose server is failing (5xx) are listed as unchecked and
do not fail the run.
"""

from __future__ import annotations

import argparse
import re
import sys
import urllib.error
import urllib.request
from concurrent.futures import ThreadPoolExecutor
from pathlib import Path
from urllib.parse import urlsplit

ROOT = Path(__file__).resolve().parents[1]
ESSAYS = ROOT / "src" / "pages" / "essays"
USER_AGENT = "Mozilla/5.0 (compatible; link-check)"
LINK = re.compile(r"""(?:\]\(|href=["'])(https?://[^\s)"'>]+)""")
TITLE = re.compile(r"<title[^>]*>([^<]*)", re.IGNORECASE)
ERROR_TITLE = re.compile(r"\b(page not found|not found|404|page unavailable)\b", re.IGNORECASE)
ERROR_PATH = re.compile(r"/(not-?found|404|error)(/|\.html?)?$", re.IGNORECASE)
REFUSED = {401, 403, 429}


def essay_links(folder: Path = ESSAYS) -> dict[str, list[str]]:
    """Map each external URL to the essay files that cite it."""
    found: dict[str, list[str]] = {}
    for path in sorted(folder.glob("*.mdx")):
        for url in LINK.findall(path.read_text(encoding="utf-8")):
            url = url.split("#", 1)[0].rstrip(".,")
            found.setdefault(url, [])
            if path.name not in found[url]:
                found[url].append(path.name)
    return found


def classify(url: str, status: int, content_type: str, final_url: str, head: str) -> tuple[str, str]:
    """Return (verdict, reason). Verdict is "ok", "unchecked" or "broken"."""
    if status == 0:
        return "broken", "no response"
    if status in REFUSED:
        return "unchecked", f"refused automated readers ({status})"
    if status >= 500:
        return "unchecked", f"publisher's server failed ({status})"
    if status >= 400:
        return "broken", f"status {status}"
    wants_pdf = urlsplit(url).path.lower().endswith(".pdf")
    if wants_pdf and "html" in content_type.lower():
        return "broken", "link ends in .pdf but a web page came back"
    if ERROR_PATH.search(urlsplit(final_url).path):
        return "broken", f"redirected to {urlsplit(final_url).path}"
    title = TITLE.search(head)
    if title and ERROR_TITLE.search(title.group(1)):
        return "broken", f'page title is "{title.group(1).strip()}"'
    return "ok", ""


def fetch(url: str, timeout: float = 30.0) -> tuple[int, str, str, str]:
    """Fetch once, and once more if the publisher did not answer at all."""
    result = _fetch_once(url, timeout)
    return result if result[0] else _fetch_once(url, timeout)


def _fetch_once(url: str, timeout: float) -> tuple[int, str, str, str]:
    request = urllib.request.Request(url, headers={"User-Agent": USER_AGENT, "Accept": "*/*"})
    try:
        with urllib.request.urlopen(request, timeout=timeout) as response:
            head = response.read(20000).decode("utf-8", errors="replace")
            return response.status, response.headers.get("Content-Type", ""), response.url, head
    except urllib.error.HTTPError as error:
        return error.code, error.headers.get("Content-Type", ""), url, ""
    except (urllib.error.URLError, TimeoutError, ConnectionError, OSError):
        return 0, "", url, ""


def main() -> int:
    parser = argparse.ArgumentParser(description=__doc__.split("\n", 1)[0])
    parser.add_argument("--essay", help="Check one essay file name instead of all of them")
    args = parser.parse_args()

    links = essay_links()
    if args.essay:
        links = {url: files for url, files in links.items() if args.essay in files}
    with ThreadPoolExecutor(max_workers=6) as pool:
        results = dict(zip(links, pool.map(fetch, links)))

    broken, unchecked = [], []
    for url, files in links.items():
        verdict, reason = classify(url, *results[url])
        if verdict == "broken":
            broken.append((url, reason, files))
        elif verdict == "unchecked":
            unchecked.append((url, reason, files))

    print(f"{len(links)} links: {len(links) - len(broken) - len(unchecked)} ok, "
          f"{len(unchecked)} unchecked, {len(broken)} broken")
    for label, rows in (("UNCHECKED", unchecked), ("BROKEN", broken)):
        for url, reason, files in rows:
            print(f"{label}  {url}\n    {reason}; cited in {', '.join(files)}")
    return 1 if broken else 0


if __name__ == "__main__":
    sys.exit(main())
