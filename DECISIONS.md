# Decisions

- Kept the implementation static and content-first. The brief does not need a backend, CMS, analytics, or client framework.
- Use `https://athena-site-six.vercel.app` as the Astro `site` value because that is the active Vercel production domain for this project.
- Rendered door statuses with a small inline filter script instead of a framework component. This keeps all 13 doors in the HTML and lets the `status` field control filtering.
- Added a static chip-map preview fallback under `public/screenshots/` and a timeout-based iframe fallback. Cross-origin iframe failure is not always detectable, so the open-in-new-tab link remains visible.
- DEC-2026-05-25-static-factory-qa: Factory Q&A uses a checked-in static search index and cited snippets instead of LLM answers. Unsupported questions return "not enough evidence" so the public page cannot invent control-tower facts.
- DEC-2026-12-31-play-section: The play section uses canvas for pictures and HTML for every word and control, with no UI framework.
  - Only `/play/` pages load the page router. They fetch other pages of the site themselves, so sound continues while a visitor reads. A direct visit to any other page loads no play script, apart from a one-line back-button fix in `Base.astro`.
  - A record exists only once a visitor acts inside the play section. Reading a page directly saves nothing. Two tabs share one record, and an unreadable record is set aside under another name.
  - Quality only steps down during a visit. The limit is 20.5 ms a frame, so a 50 Hz screen does not trigger it.
  - `open` in `worlds.json` decides which places the start screen links to. Each one turns on when it is ready.
  - Arriving at a door page with `#case-<job>` shows that job’s evidence, replies and sources. A link ending in the choice ID selects only its reply. This works without JavaScript.
  - `/play/sample/` exists in development and test builds only.
  - Essay front matter is read as text, because importing the essays would load their layout and styles into play pages.
