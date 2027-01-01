# Art sources: the road

Each file here is listed with how it was made, the tool, and its label from `LICENSE-CONTENT.md`.

| File | Made by | Tool | Label |
|---|---|---|---|
| `src/play/sky/night.webp` | `paint.mjs`, painter `night` | `bake.mjs` | Open media |
| `dusk.webp` | `paint.mjs`, painter `dusk` | `bake.mjs` | Open media |
| `hills-*.webp`, five lands | `paint.mjs`, painter `hills` | `bake.mjs` | Open media |
| `land-*.webp`, five lands | `paint.mjs`, painter `land` | `bake.mjs` | Open media |
| `ferry.webp` | Original model of a whale carrying an observatory | `scripts/play/blender/road.py --only ferry` | Open media |
| `arch.webp` | Original model framing door 11 | `scripts/play/blender/road.py --only arch` | Open media |

Rebuild from the site root after installing the locked npm dependencies and Playwright Chromium.
Run `uv run --project scripts/play/extra-50 --frozen python -B scripts/play/blender/build.py`.
The [district register](../../../../../scripts/play/blender/manifest.json) records every source and plate.
All eight Blender cutouts use the harbour's light rig and materials.
The nineteen painter layers use their original brushwork as value masks.
Both pass through [the same palette, line and grain pass](../../../../../scripts/play/extra-50/look.py).
Run `node scripts/play/blender/media.mjs` to verify the register and notices.
