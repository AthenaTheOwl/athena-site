# The extra 50

From a fresh Windows x64 checkout with Node 24, npm 11.6.2 and uv, use `npm ci`, `npx playwright install chromium` and then `npm run assets`. That last command rebuilds both this case and the other districts. Use `npm run check:assets` to verify the registers and generated notices without a renderer.

Use the regular site build and open `/play/extra-50/`. The generated media are checked in. Render them again on Windows x64 from the repository root with uv 0.11.3 and Node 24.

```powershell
uv run --project scripts/play/extra-50 --frozen python -B scripts/play/extra-50/build.py
```

The lockfile pins CPython 3.13.12 and the Blender 5.3.1 module. Cycles renders on the CPU. The build regenerates the WebPs, two font subsets, an original stereo score, the manifest and the marked sections in the credits and content licence. The package cache or network is needed for the first run. No setting from the user's Blender preferences is required.

Run `node scripts/play/extra-50/media.mjs` on any CI platform to check membership, inputs, output hashes, media sizes and notices. Raw Barlow Semi Condensed files are build inputs. The manifest uses made for local font subsets and records the OFL licence and upstream source. Source code is MIT. Original art and score are CC BY 4.0.

The supplier comparison uses [these synthetic terms](https://github.com/AthenaTheOwl/procurement-negotiation-lab/blob/8a9e0fe83b230655d85b1b1ba2d611eaa179f3ad/scenarios/06-minimum-volume.json) and [the two-quantity rule](https://github.com/AthenaTheOwl/procurement-negotiation-lab/blob/8a9e0fe83b230655d85b1b1ba2d611eaa179f3ad/packages/engine/src/learn/minimumVolume.ts). The $20 alternative is a new run. The buyer chooses its cheaper quantity. The supplier incurs production and storage on each spare manufactured. The first 300 units give the supplier the same profit in both runs.

A forecast has one signed answer per book. Backing out before selecting confidence leaves the book untouched. Trying the alternative, reading the solution or opening the next question never adds another prediction. After reading in a tab, both choices are available there as unscored practice.

Use five fresh readers before accepting a new scored question. Present the exact wording and record one choice from each before showing the result. Reject a unanimous call.

The order adapter is generated from a pinned Git tree with `node scripts/play/import-volume.mjs path/to/procurement-negotiation-lab`. It parses the two fixed formula strings during import. Every movement of the dial executes the repository's comparison, utility evaluator and ledger on both contracts. The model code retains Apache 2.0 and the [upstream notices](../../../public/licenses/procurement.txt). The buyer is indifferent at $55. The supplier is indifferent at $17. The dial stays below the buyer's boundary.

The three cuts are dispatch, handover and receipt. The score and its silent fallback use the 96 BPM grid in src/play/grid.json. Each cut starts on an eight-beat boundary. In Quick and Reduced motion the visitor sees the corresponding settled frame.
