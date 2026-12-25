"""Check added lines in the index or in every commit about to be published."""

import subprocess
import sys
from pathlib import Path

from validate_sensitive_disclosures import ALLOWLIST, PATTERNS


PATCH = ["--no-color", "--no-ext-diff", "--no-textconv", "--no-renames",
         "--src-prefix=a/", "--dst-prefix=b/", "--unified=0"]


def check_patch(args):
    categories = set()
    in_hunk = False
    allowed = False
    with subprocess.Popen(["git", *args], stdout=subprocess.PIPE) as proc:
        for line in proc.stdout:
            if line.startswith(b"diff --git "):
                in_hunk = allowed = False
            elif line.startswith(b"@@ "):
                in_hunk = True
            elif not in_hunk and line.startswith(b"+++ b/"):
                path = line[6:].rstrip(b"\r\n").decode("utf-8", "replace")
                allowed = Path(path) in ALLOWLIST
            elif in_hunk and not allowed and line.startswith(b"+"):
                content = line[1:].decode("utf-8", "replace").rstrip("\r\n")
                categories.update(name for name, regex in PATTERNS if regex.search(content))
        if proc.wait():
            raise RuntimeError("Git could not produce the patch for the disclosure check.")
    return categories


def outgoing(remote_url):
    tips = set()
    bases = set()
    new_ref = False
    for update in sys.stdin:
        _, local, _, remote = update.split()
        if not local.strip("0"):
            continue
        tips.add(local)
        if remote.strip("0"):
            bases.add(remote)
        else:
            new_ref = True
    if not tips:
        return set()
    if new_ref:
        # Exclude history already published at this destination, even if this
        # clone also has tracking refs for a different, private remote.
        refs = subprocess.check_output(["git", "ls-remote", "--refs", "--", remote_url])
        bases.update(line.split()[0].decode("ascii") for line in refs.splitlines())
    revisions = []
    for tip in sorted(tips):
        revisions.append(subprocess.check_output(
            ["git", "rev-parse", "--verify", tip + "^{commit}"], text=True
        ).strip())
    for base in sorted(bases):
        commit = subprocess.run(["git", "rev-parse", "--verify", "--quiet", base + "^{commit}"],
                                capture_output=True, text=True)
        if commit.returncode == 0:
            revisions.append("^" + commit.stdout.strip())
    return check_patch(["log", "--format=", "--root", "--diff-merges=first-parent",
                        "-p", *PATCH, *revisions, "--"])


if __name__ == "__main__":
    findings = (check_patch(["diff", "--cached", *PATCH, "--"]) if sys.argv[1] == "staged"
                else outgoing(sys.argv[3]))
    if findings:
        sys.exit("Disclosure check blocked publication (" + ", ".join(sorted(findings)) + ").")
