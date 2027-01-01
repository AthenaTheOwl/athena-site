# athena-site

The site has 25 curated entry points into the portfolio. The full `/labs` catalog covers all 67 public repositories currently open on GitHub. The `/factory` page draws on the portfolio's checked-in control-plane evidence.

The home page also embeds two working systems. `procurement-negotiation-lab` turns mechanism-design choices into an interactive negotiation, while `chip-supply-chain-map` makes the semiconductor graph inspectable without opening a notebook.

**Live site:** https://athena-site-six.vercel.app

## What is here

- `/` - selected work, current writing, and the two embedded applications.
- `/labs` - the public, unarchived GitHub repositories, grouped by domain and labeled by maturity. Live-demo links appear only after the deployment is verified.
- `/factory` - a static snapshot of specs, requirements, decisions, roles, validators, and recent control-plane events across the active portfolio.
- `/doors/02/` to `/doors/26/` - one page for each door, with its links and related doors.
- `/play/` - the doors as places to walk through. Opt in from the home page.
- `/essays` - long-form writing on AI product systems, mechanism design, semiconductors, and delivery control.
- `/pmt`, `/ai-systems`, and `/writer-engineer` - narrower routes through the same body of work.

## Run it locally

```powershell
npm install
npm run dev
```

The production check:

```powershell
npm run lint
npm test
npm run build
python -m pytest -q
```

Browser tests need the test build: `npm run build:test`, then `npm run test:web`.

## How public state is maintained

To install the disclosure checks for one checkout, run
`python scripts/install_disclosure_hooks.py PATH_TO_CHECKOUT` from this repository.
The installer copies the checks into that checkout's Git directory and sets its
local hooks path. Commits scan the index. Pushes scan each outgoing commit, so
removing a value in a later commit still leaves the earlier change subject to review.

- `src/data/doors.json` owns the curated entry points and their stable door numbers.
- `src/data/portfolio.json` and `src/data/connections.json` drive the full labs catalog and its cross-repo links.
- `src/data/live-urls.json` separates a deploy target from a verified live URL.
- `ops/portfolio-manifest.yml` defines the repos covered by the weekly health audit.
- `scripts/portfolio_audit.py` checks live deployments, content fingerprints, data freshness, stale active repos, and declared CDCP state.
- `scripts/factory_snapshot.py` and `scripts/factory_qa_index.py` rebuild the checked-in evidence used by `/factory`.

### Vendored copies

Some scripts are copied into product repos so their gates run on their own.
The canonical text lives in `ops/vendored/`, and `ops/vendored/manifest.json`
lists the repos that hold a copy. `python scripts/check_vendored_copies.py`
compares each copy, ignoring only CRLF, and fails on a difference or a missing
file. It reads sibling checkouts first; `VENDORED_REMOTE=1` reads `main` on
GitHub instead, as CI does. An unreachable source is a warning unless
`VENDORED_STRICT=1`. The check never writes to another repo: to change a shared
script, edit the canonical file and open a pull request in each consumer. The
`vendored-copies` job in `portfolio-audit.yml` runs weekly, on demand, and on
pull requests that touch `ops/vendored/` or the checker.

## Licence

Code is MIT. Fiction, art, sound and third-party work are covered by `LICENSE-CONTENT.md` and `CREDITS.md`.

## Stack

Astro 7, MDX, Tailwind CSS 4, TypeScript, and Vercel.

## Repository map

- `src/pages/` - routes and long-form essays.
- `src/components/` - reusable page and evidence-view components.
- `src/data/` - public portfolio catalogs and generated factory snapshots.
- `ops/` - portfolio manifest, health reports, schemas, and control-plane records.
- `apps/mcp-server/` - seven read-only MCP tools for decisions, schemas, runs, and events.
