# Art sources: the deck

Each file here is listed with how it was made, the tool, and its label from `LICENSE-CONTENT.md`.

| File | Made by | Tool | Label |
|---|---|---|---|
| `relay.webp` | Silver-wound grid transformer with paired ceramic insulators, modelled for this scene | `scripts/play/blender/deck.py`, Blender Cycles and Pillow | Open media |
| `uplink.webp` | Parabolic relay dish on a braced steel mount, modelled for this scene | `scripts/play/blender/deck.py`, Blender Cycles and Pillow | Open media |
| `cooler.webp` | Eight-blade chiller with a service grille, modelled for this scene | `scripts/play/blender/deck.py`, Blender Cycles and Pillow | Open media |

The models share the same orthographic camera and lighting rig. Each transparent image loads only when its piece of the deck first comes into view. The display names, door numbers and target arrows remain separate canvas text and shapes.

Rebuild from the site root after installing the locked npm dependencies and Playwright Chromium.
Run `uv run --project scripts/play/extra-50 --frozen python -B scripts/play/blender/build.py`.
The [district register](../../../../../scripts/play/blender/manifest.json) records every source and plate.
All eight Blender cutouts use the harbour's light rig and materials.
The nineteen painter layers use their original brushwork as value masks.
Both pass through [the same palette, line and grain pass](../../../../../scripts/play/extra-50/look.py).
Run `node scripts/play/blender/media.mjs` to verify the register and notices.
