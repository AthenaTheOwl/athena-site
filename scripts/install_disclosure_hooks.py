"""Install this portfolio's disclosure checks in one checkout's local Git config."""

import argparse
import shutil
import subprocess
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]


def install(repo: Path) -> None:
    git = ["git", "-C", str(repo)]
    common = Path(subprocess.check_output(
        [*git, "rev-parse", "--path-format=absolute", "--git-common-dir"], text=True
    ).strip())
    target = common / "portfolio-disclosure-hooks"
    target.mkdir(exist_ok=True)
    for source in [*(ROOT / "ops/git-hooks").glob("*"), ROOT / "scripts/validate_sensitive_disclosures.py"]:
        if source.is_file():
            dest = target / source.name
            shutil.copyfile(source, dest.with_suffix(".installing"))
            dest.with_suffix(".installing").replace(dest)
            if source.name in {"pre-commit", "pre-push"}:
                dest.chmod(0o755)
    subprocess.run([*git, "config", "--local", "core.hooksPath", target.as_posix()], check=True)


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("repo", type=Path, help="Checkout to configure")
    install(parser.parse_args().repo)
