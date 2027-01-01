# SPDX-License-Identifier: MIT
"""Rebuild six district scenes and the backgrounds they sit against."""
import os
import subprocess
import sys
from pathlib import Path
from tempfile import TemporaryDirectory

from PIL import Image, ImageOps
from stock import look

HERE = Path(__file__).resolve().parent
ROOT = HERE.parents[2]
PLAY = ROOT / "src/play"


def backgrounds(world, work):
    art = PLAY / "worlds" / world / "art"
    plates = work / world
    plates.mkdir()
    subprocess.run(["node", art / "bake.mjs"], cwd=ROOT, check=True,
                   env={**os.environ, "DISTRICT_PLATES": str(plates)})
    for path in sorted(plates.glob("*.png")):
        # Preserve the painters' silhouettes and brushwork as a value mask.
        # The port's dark blue middle tone keeps the paths and windows legible.
        with Image.open(path) as plate:
            image = ImageOps.colorize(plate.convert("L"), look.INK, look.PAPER,
                                      mid=look.RAW["blue"], midpoint=122)
            image.putalpha(plate.convert("RGBA").getchannel("A"))
            dest = PLAY / "sky" if path.stem == "night" else art
            look.print_plate(image, path.stem, quality=80, folder=dest)


def build():
    if not __debug__ or sys.version_info[:3] != (3, 13, 12):
        raise SystemExit("Use the pinned extra-50 project environment.")
    with TemporaryDirectory() as tmp:
        work = Path(tmp)
        for world, flags in (("city", []), ("deck", ["--out"]), ("road", ["--work"])):
            subprocess.run([sys.executable, "-B", HERE / (world + ".py"), *flags, work], check=True)
        for world in ("city", "road"):
            backgrounds(world, work)


if __name__ == "__main__":
    build()
