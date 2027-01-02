# SPDX-License-Identifier: MIT
"""Print a social card from a verified, already graded Cycles plate."""
import io
import json
import re
import sys
from hashlib import sha256
from pathlib import Path

import PIL
from PIL import Image, ImageDraw, ImageFont

HERE = Path(__file__).resolve().parent
SITE = HERE.parents[1]
SOURCE = SITE / "scripts/play/extra-50"
MEDIA = SITE / "public/play/extra-50/media"
RECORDS = {row["id"]: row for row in json.loads((SOURCE / "manifest.json").read_text())}
TOKENS = dict(re.findall(r"--(\w+): (#[0-9a-f]{6});", (HERE / "tokens.css").read_text()))
deps = []


def digest(data):
    return sha256(data).hexdigest()


def record(path):
    deps.append({"path": path.relative_to(SITE).as_posix(), "sha256": digest(path.read_bytes())})


def render(card):
    for path in [HERE / "tokens.css", HERE / "social.py", HERE / "cards.mjs"]:
        record(path)
    if card["playable"]:
        record(SITE / "src/play/extra-50/case.ts")
    plate = RECORDS[card["scene"]]
    art = MEDIA / plate["file"]
    record(art)
    if deps[-1]["sha256"] != plate["sha256"]:
        raise ValueError("Rebuild the input plate")
    image = Image.new("RGB", (1280, 640), TOKENS["ink"])
    drawing = ImageDraw.Draw(image)
    face = SOURCE / "faces/BarlowSemiCondensed-Bold.ttf"
    record(face)
    if deps[-1] not in RECORDS[face.stem]["derived_from"]:
        raise ValueError("Rebuild the typeface")
    small = ImageFont.truetype(str(face), 34)
    title = ImageFont.truetype(str(face), 102)
    drawing.text((64, 65), "NIGHT SHIFT    /    " + card["role"].upper(), TOKENS["ice"], small)
    drawing.line((64, 140, 650, 140), TOKENS["rule"], 3)
    for i, line in enumerate(card["lines"]):
        if drawing.textlength(line, title) > 616:
            raise ValueError("Title crosses the illustration")
        drawing.text((60, 248 - 50 * (len(card["lines"]) - 1) + 107*i), line, TOKENS["paper"], title)
    drawing.text((64, 520), card["name"], TOKENS["ice"], small)
    obj = Image.open(art).convert("RGBA")
    obj.thumbnail((560, 534), Image.Resampling.LANCZOS)
    image.paste(obj, (960 - obj.width // 2, 320 - obj.height // 2), obj)
    output = io.BytesIO()
    image.save(output, "PNG", compress_level=9)
    return output.getvalue(), plate


def generate(card, directory, write):
    image, plate = render(card)
    filename = "night-shift.png"
    manifest = {
        "id": card["name"], "kind": "social", "file": filename, "origin": "made",
        "tool": "Blender Cycles / Pillow", "version": plate["version"].split(" / ")[0] + " / " + PIL.__version__,
        "script": "packages/night-shift/social.py", "seed": plate["seed"],
        "upstream_url": None, "licence": "CC BY 4.0", "checked_on": plate["checked_on"],
        "sha256": digest(image), "bytes": len(image), "derived_from": deps, "card": card,
    }
    readme = directory / "README.md"
    title, body = readme.read_text(encoding="utf-8").split("\n", 1)
    marker = "<!-- night-shift -->"
    end = "<!-- /night-shift -->"
    if marker in body:
        if end not in body:
            raise ValueError("Unclosed header")
        body = body.split(end, 1)[1]
    header = f"""
{marker}
[![{card['role']}. {' '.join(card['lines'])}]({filename})]({card['map']})

{card['claim']} [{card['link']}]({card['source']}) · [Project map]({card['map']})

<sub>Night Shift by Vignesh Gopalakrishnan · [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/) · [Barlow Semi Condensed](https://github.com/google/fonts/tree/main/ofl/barlowsemicondensed) (OFL 1.1) · [Credits](night-shift.json)</sub>
{end}
"""
    outputs = {
        directory / filename: image,
        directory / "night-shift.json": (json.dumps(manifest, indent=2) + "\n").encode(),
        readme: (title + "\n" + header + "\n" + body.lstrip("\n")).encode(),
    }
    for path, data in outputs.items():
        if write:
            path.write_bytes(data)
        elif (path.read_bytes() if path.suffix == ".png" else path.read_text(encoding="utf8").encode()) != data:
            raise ValueError(f"Stale {path.name}")
    print(manifest["sha256"], len(image))


if __name__ == "__main__":
    generate(json.load(sys.stdin.buffer), Path(sys.argv[2]), sys.argv[1] == "--write")
