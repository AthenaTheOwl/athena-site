# Art sources: the road

Each file here is listed with how it was made, the tool, and its label from `LICENSE-CONTENT.md`.

| File | Made by | Tool | Label |
|---|---|---|---|
| `src/play/sky/night.webp` | `paint.mjs`, painter `night` | `node src/play/worlds/road/art/bake.mjs night` | Open media |
| `dusk.webp` | `paint.mjs`, painter `dusk` | `bake.mjs dusk` | Open media |
| `hills-*.webp`, five lands | `paint.mjs`, painter `hills` | `bake.mjs hills-garden` and so on | Open media |
| `land-*.webp`, five lands | `paint.mjs`, painter `land` | `bake.mjs land-garden` and so on | Open media |
| `ferry.webp` | Original model of a whale carrying an observatory | `scripts/play/blender/road.py --only ferry` | Open media |
| `arch.webp` | Original model framing door 11 | `scripts/play/blender/road.py --only arch` | Open media |

Rebuild both from the repository root with `python scripts/play/blender/road.py --work ../road-renders` in an environment with bpy 5.3.1 and Pillow 13.0.0. Cycles renders on the CPU with three threads. The work folder receives the editable scenes and transparent PNGs. Only the WebPs in this directory are needed by the preview. Add `--draft` for small proofs without changing the shipped art.
