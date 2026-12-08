"""Exercise installed hooks through real commits and pushes to a local bare repo."""

import os
from pathlib import Path
import subprocess
import sys


def test_installed_hooks_check_index_and_intermediate_commits(tmp_path):
    env = dict(os.environ, GIT_CONFIG_NOSYSTEM="1", GIT_CONFIG_GLOBAL=os.devnull)

    def git(*args, check=True):
        return subprocess.run(["git", *args], cwd=tmp_path, env=env, capture_output=True,
                              text=True, check=check)

    git("init", "--bare", "remote.git")
    git("init", "-b", "main", "work")
    git("-C", "work", "config", "user.email", "test@example.org")
    git("-C", "work", "config", "user.name", "Hook test")
    git("-C", "work", "remote", "add", "origin", str(tmp_path / "remote.git"))
    note = tmp_path / "work" / "note.txt"
    note.write_text("public\n")
    git("-C", "work", "add", ".")
    git("-C", "work", "commit", "-m", "base")
    git("-C", "work", "push", "origin", "main")
    marker = "sk-" + "A" * 48
    note.write_text(marker)
    git("-C", "work", "commit", "-am", "intermediate")
    note.write_text("public again\n")
    git("-C", "work", "commit", "-am", "tip")

    install = Path(__file__).resolve().parents[1] / "scripts/install_disclosure_hooks.py"
    subprocess.run([sys.executable, str(install), str(note.parent)], env=env, check=True)
    for dest in ("main", "new-branch"):
        result = git("-C", "work", "push", "origin", "HEAD:" + dest, check=False)
        assert result.returncode and "openai-api-key" in result.stderr
        assert marker not in result.stderr

    git("-C", "work", "switch", "-c", "clean", "origin/main")
    note.write_text("++" + marker)
    git("-C", "work", "add", "note.txt")
    result = git("-C", "work", "commit", "-m", "blocked", check=False)
    assert result.returncode and "openai-api-key" in result.stderr
    assert marker not in result.stderr
    note.write_text("clean change\n")
    git("-C", "work", "commit", "-am", "clean")
    git("-C", "work", "push", "origin", "clean")
