"""The vendored copy check must report drift and stay quiet on an outage."""

import io
import json
import sys
import urllib.error
from pathlib import Path

import pytest

sys.path.insert(0, str(Path(__file__).resolve().parents[1] / "scripts"))

import check_vendored_copies as checker  # noqa: E402

CANONICAL = b"first\nsecond\nthird\n"


@pytest.fixture(autouse=True)
def no_network(monkeypatch):
    def refuse(*args, **kwargs):
        raise urllib.error.URLError("network disabled in tests")

    monkeypatch.setattr(checker.urllib.request, "urlopen", refuse)
    monkeypatch.setattr(checker.time, "sleep", lambda seconds: None)
    for name in ("VENDORED_REMOTE", "VENDORED_STRICT", "GITHUB_ACTIONS"):
        monkeypatch.delenv(name, raising=False)


def layout(tmp_path, copies):
    """Build a canonical repo and sibling checkouts; None means no file."""
    root = tmp_path / "home"
    (root / "ops" / "vendored").mkdir(parents=True)
    (root / "ops" / "vendored" / "tool.py").write_bytes(CANONICAL)
    consumers = []
    for repo, data in copies.items():
        consumers.append({"repo": repo, "path": "scripts/tool.py"})
        if data is not None:
            (tmp_path / repo / "scripts").mkdir(parents=True)
            (tmp_path / repo / "scripts" / "tool.py").write_bytes(data)
    manifest = {
        "owner": "owner",
        "branch": "main",
        "files": [{"canonical": "ops/vendored/tool.py", "consumers": consumers}],
    }
    (root / "ops" / "vendored" / "manifest.json").write_text(
        json.dumps(manifest), encoding="utf-8"
    )
    return root


def answer(status):
    def urlopen(req, timeout):
        raise urllib.error.HTTPError(req.full_url, status, "error", {}, None)

    return urlopen


def test_identical_copies_pass(tmp_path, capsys):
    root = layout(tmp_path, {"one": CANONICAL, "two": CANONICAL})
    assert checker.main(root) == 0
    assert "2 identical, 0 drifted, 0 unreachable" in capsys.readouterr().out


def test_one_changed_byte_fails_and_names_repo_and_line(tmp_path, capsys):
    root = layout(tmp_path, {"one": CANONICAL, "two": b"first\nsecond\nthirD\n"})
    assert checker.main(root) == 1
    captured = capsys.readouterr()
    assert "two scripts/tool.py" in captured.err
    assert "at line 3" in captured.err
    assert "1 identical, 1 drifted" in captured.out


@pytest.mark.parametrize("data, line", [
    (b"first\nsecond\nthird", 4),
    (CANONICAL + b"fourth\n", 4),
    (b"first\nsecond \nthird\n", 2),
])
def test_length_and_whitespace_changes_are_drift(data, line):
    assert checker.first_difference(CANONICAL, data) == line


def test_crlf_copy_passes(tmp_path):
    root = layout(tmp_path, {"one": CANONICAL.replace(b"\n", b"\r\n")})
    assert checker.main(root) == 0


def test_copy_missing_at_the_source_is_drift(tmp_path, capsys, monkeypatch):
    monkeypatch.setattr(checker.urllib.request, "urlopen", answer(404))
    root = layout(tmp_path, {"one": None})
    assert checker.main(root) == 1
    assert "one scripts/tool.py: missing at the source" in capsys.readouterr().err


def test_unreachable_source_warns_and_passes(tmp_path, capsys, monkeypatch):
    calls = []

    def urlopen(req, timeout):
        calls.append(req.full_url)
        answer(503)(req, timeout)

    monkeypatch.setattr(checker.urllib.request, "urlopen", urlopen)
    root = layout(tmp_path, {"one": None, "two": None})
    assert checker.main(root) == 0
    captured = capsys.readouterr()
    assert "warning: one scripts/tool.py: source unreachable (HTTP 503)" in captured.err
    assert "0 identical, 0 drifted, 2 unreachable" in captured.out
    # Three tries for the first copy; the second does not wait through them again.
    assert calls == ["https://raw.githubusercontent.com/owner/one/main/scripts/tool.py"] * 3


def test_strict_mode_fails_on_unreachable_source(tmp_path, monkeypatch):
    monkeypatch.setenv("VENDORED_STRICT", "1")
    assert checker.main(layout(tmp_path, {"one": None})) == 1


def test_remote_mode_ignores_sibling_checkout(tmp_path, monkeypatch):
    monkeypatch.setenv("VENDORED_REMOTE", "1")
    monkeypatch.setattr(
        checker.urllib.request, "urlopen",
        lambda req, timeout: io.BytesIO(CANONICAL),
    )
    assert checker.main(layout(tmp_path, {"one": b"stale local copy\n"})) == 0


def test_missing_canonical_is_a_configuration_error(tmp_path, capsys):
    root = layout(tmp_path, {"one": CANONICAL})
    (root / "ops" / "vendored" / "tool.py").unlink()
    assert checker.main(root) == 3
    assert "canonical file missing" in capsys.readouterr().err


def test_unreadable_manifest_is_a_configuration_error(tmp_path):
    root = layout(tmp_path, {"one": CANONICAL})
    (root / "ops" / "vendored" / "manifest.json").write_text("{", encoding="utf-8")
    assert checker.main(root) == 3


def test_checked_in_manifest_loads():
    owner, branch, rows = checker.load_manifest(checker.ROOT)
    assert (owner, branch) == ("AthenaTheOwl", "main")
    assert len(rows) == 7
