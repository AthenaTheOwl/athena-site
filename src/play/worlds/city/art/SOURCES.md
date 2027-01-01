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
| `clock-dial.webp` | Porcelain clock, chapter ring and brass bezel | `scripts/play/blender/city.py` | Open media |
| `clock-escapement.webp` | Forty-tooth outer crown | `scripts/play/blender/city.py` | Open media |
| `clock-pinion.webp` | Fluted six-spoke wheel with sixteen teeth | `scripts/play/blender/city.py` | Open media |

Run `python scripts/play/blender/city.py ../clock-renders` with Blender's bpy 5.3.1 package and Pillow 13.0.0. The output folder holds the editable scene and transparent PNGs. The City loads the three WebPs here. Its hands, shaft angles and piston positions are computed in the browser on each frame.
