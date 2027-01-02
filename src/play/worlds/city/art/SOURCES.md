# Art sources: the clockwork city

Each file here is listed with how it was made, the tool, and its label from `LICENSE-CONTENT.md`.

| File | Made by | Tool | Label |
|---|---|---|---|
| `sky-01.webp` | Painted by code in `paint.ts` | `bake.mjs`, Chromium canvas | Open media |
| `far-01.webp` | Painted by code in `paint.ts` | `bake.mjs`, Chromium canvas | Open media |
| `far-02.webp` | Painted by code in `paint.ts` | `bake.mjs`, Chromium canvas | Open media |
| `near-01.webp` | Painted by code in `paint.ts` | `bake.mjs`, Chromium canvas | Open media |
| `near-02.webp` | Painted by code in `paint.ts` | `bake.mjs`, Chromium canvas | Open media |
| `street-01.webp` | Painted by code in `paint.ts` | `bake.mjs`, Chromium canvas | Open media |
| `street-02.webp` | Painted by code in `paint.ts` | `bake.mjs`, Chromium canvas | Open media |
| `clock-dial.webp` | Porcelain clock, chapter ring and silver bezel | `scripts/play/blender/city.py` | Open media |
| `clock-escapement.webp` | Forty-tooth outer crown | `scripts/play/blender/city.py` | Open media |
| `clock-pinion.webp` | Fluted six-spoke wheel with sixteen teeth | `scripts/play/blender/city.py` | Open media |

The City loads these WebPs. Its hands, shaft angles and piston positions are computed in the browser on each frame.

Rebuild from the site root after installing the locked npm dependencies and Playwright Chromium.
Run `uv run --project scripts/play/extra-50 --frozen python -B scripts/play/blender/build.py`.
The [district register](../../../../../scripts/play/blender/manifest.json) records every source and plate.
All eight Blender cutouts use the harbour's light rig and materials.
The nineteen painter layers use their original brushwork as value masks.
Both pass through [the same palette, line and grain pass](../../../../../scripts/play/extra-50/look.py).
Run `node scripts/play/blender/media.mjs` to verify the register and notices.
