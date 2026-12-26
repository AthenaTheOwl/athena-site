"""Check that vendored copies in product repos match the canonical files here.

`ops/vendored/manifest.json` lists each canonical file and the repos that
carry a copy of it. Each copy is read from a sibling checkout, or from the
GitHub raw URL when there is no sibling file. Set `VENDORED_REMOTE=1` to
always read from GitHub, which is what CI sees. Line endings are compared
as LF; nothing else is normalised. This check only reads.

A download that fails is retried. If a copy still cannot be reached, the
check reports a warning and passes; the next run compares again. A copy
that differs, or a path the source no longer publishes, fails. Set
`VENDORED_STRICT=1` to fail on an unreachable copy too.

Exit codes: 0 OK or source unreachable, 1 drift, 3 configuration error.
"""

from __future__ import annotations

import http.client
import json
import os
import sys
import time
import urllib.error
import urllib.request
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
MANIFEST = Path("ops/vendored/manifest.json")
RAW_BASE_URL = "https://raw.githubusercontent.com"
FETCH_TIMEOUT_SECONDS = 10
RETRY_WAIT_SECONDS = (2, 5)


class SourceUnreachable(Exception):
    """The source could not be reached, so nothing was compared."""


class ConfigError(Exception):
    """The manifest or a canonical file cannot be used."""


def fetch(url: str) -> bytes:
    req = urllib.request.Request(  # noqa: S310
        url, headers={"User-Agent": "cdcp/check_vendored_copies"}
    )
    reason = "no attempt made"
    for wait in (*RETRY_WAIT_SECONDS, None):
        try:
            with urllib.request.urlopen(  # noqa: S310
                req, timeout=FETCH_TIMEOUT_SECONDS
            ) as resp:
                return resp.read()
        except urllib.error.HTTPError as exc:
            if exc.code == 404:
                raise FileNotFoundError(url) from exc
            reason = f"HTTP {exc.code}"
        except (OSError, http.client.HTTPException) as exc:
            reason = exc.__class__.__name__
        if wait is not None:
            time.sleep(wait)
    raise SourceUnreachable(reason)


def lines(data: bytes) -> list[bytes]:
    return data.replace(b"\r\n", b"\n").split(b"\n")


def first_difference(expected: bytes, actual: bytes) -> int | None:
    """Return the 1-based number of the first differing line, or None."""
    want, got = lines(expected), lines(actual)
    if want == got:
        return None
    for number, (a, b) in enumerate(zip(want, got), start=1):
        if a != b:
            return number
    return min(len(want), len(got)) + 1


def load_manifest(root: Path) -> tuple[str, str, list[tuple[str, bytes, str, str]]]:
    """Return owner, branch and (canonical, its bytes, repo, path) rows."""
    try:
        manifest = json.loads((root / MANIFEST).read_text(encoding="utf-8"))
        rows = []
        for entry in manifest["files"]:
            canonical = entry["canonical"]
            source = root / canonical
            if not source.is_file():
                raise ConfigError(f"canonical file missing: {canonical}")
            expected = source.read_bytes()
            for consumer in entry["consumers"]:
                rows.append((canonical, expected, consumer["repo"], consumer["path"]))
        if not rows:
            raise ConfigError(f"{MANIFEST.as_posix()} lists no consumers")
        return manifest["owner"], manifest["branch"], rows
    except (OSError, ValueError, KeyError, TypeError) as exc:
        raise ConfigError(
            f"cannot read {MANIFEST.as_posix()} ({exc.__class__.__name__}: {exc})"
        ) from exc


def main(root: Path = ROOT, checkouts: Path | None = None) -> int:
    checkouts = checkouts or root.parent
    remote_only = os.environ.get("VENDORED_REMOTE") == "1"
    try:
        owner, branch, rows = load_manifest(root)
    except ConfigError as exc:
        print(f"check_vendored_copies: {exc}", file=sys.stderr)
        return 3

    identical = 0
    drifted: list[str] = []
    unreachable: list[str] = []
    source_down = False
    for canonical, expected, repo, path in rows:
        local = checkouts / repo / path
        try:
            if not remote_only and local.is_file():
                actual = local.read_bytes()
            elif source_down:
                # Do not wait through the retries again.
                unreachable.append(f"{repo} {path}: not compared")
                continue
            else:
                actual = fetch(f"{RAW_BASE_URL}/{owner}/{repo}/{branch}/{path}")
        except FileNotFoundError:
            drifted.append(f"{repo} {path}: missing at the source (HTTP 404)")
            continue
        except SourceUnreachable as exc:
            source_down = True
            unreachable.append(f"{repo} {path}: source unreachable ({exc})")
            continue
        except OSError as exc:
            unreachable.append(f"{repo} {path}: unreadable ({exc.__class__.__name__})")
            continue

        line = first_difference(expected, actual)
        if line is None:
            identical += 1
        else:
            drifted.append(f"{repo} {path}: differs from {canonical} at line {line}")

    for note in drifted:
        print(f"check_vendored_copies: drift: {note}", file=sys.stderr)
    for note in unreachable:
        print(f"check_vendored_copies: warning: {note}", file=sys.stderr)
    if unreachable and os.environ.get("GITHUB_ACTIONS") == "true":
        print(f"::warning::check_vendored_copies: {len(unreachable)} copy(ies) not compared")

    print(
        f"check_vendored_copies: {identical} identical, {len(drifted)} drifted, "
        f"{len(unreachable)} unreachable"
    )
    strict = os.environ.get("VENDORED_STRICT") == "1"
    return 1 if drifted or (strict and unreachable) else 0


if __name__ == "__main__":
    sys.exit(main())
