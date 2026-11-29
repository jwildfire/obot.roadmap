# safety.viz v1.14.0 — annotated demo

The demo page for the safety.viz v1.14.0 release candidate. v1.14.0 removes the demo app, which now lives in [study.viz](https://github.com/jwildfire/study.viz), so the page shows what changed for a reader rather than anything new:

- An old link to the demo, such as `demo/#rbqm`, lands on study.viz with the part after `?` and `#` kept. With scripts off it lands on study.viz's first page. The released site's `demo/` does not forward until the release publishes; the page says so and shows what it read there.
- The gallery and the Safety Histogram's page read the same on the dev site as on the released site (but for the gallery's one "enrol", now "enroll"), and the chart bundle each serves is byte for byte the file tagged v1.13.0.
- The Domains page lists 13 charts, where it listed 18; bio.viz's five are gone with the app (follow-up: study.viz #37).
- For a developer: files, `src/app/`, `site/vendor/` and npm scripts at the v1.13.0 tag and at the removal, and the required check's jobs and wall-clock times before and after.
- The limits: bio.viz's lost listing, the Prototype label's "Not in the demo app.", gsm.safety at bundle 1.12.0, and what was not checked.

Release notes: [safety.viz `NEWS.md` on `dev`](https://github.com/jwildfire/safety.viz/blob/dev/NEWS.md), section v1.14.0. Requirement: [obot.roadmap#441](https://github.com/jwildfire/obot.roadmap/issues/441). Release task: [safety.viz#439](https://github.com/jwildfire/safety.viz/issues/439).

## The parts

| File | What it is |
|---|---|
| `capture.cjs` | Opens the old demo addresses on the dev site and records where each lands; reads the gallery, the Safety Histogram page and the Domains page on the dev and released sites; fetches the bundle each serves and the one tagged v1.13.0; reads the required check's runs, the repository's file trees and `package.json` at the tag and at the removal from GitHub's public API. It holds each to a check and exits 1 when one fails. |
| `capture.json` | Everything `capture.cjs` read. |
| `build.cjs` | Writes `index.html` from `capture.json`. It stops if a check did not hold, a still is missing, or the page would carry a script or a local address. |
| `page.css` | The same styles as the study.viz v0.1.0 and safety.viz v1.13.0 demo pages, put inline by `build.cjs`. |
| `index.html` | The page: inline CSS, no script, no outside asset but its own stills. |
| `media/` | Five stills, PNG, one pixel per point, light theme, of a 1,400 by 900 window (the two Domains stills cropped to the top 390 pixels). |

## How it was made

- `capture.cjs` uses Playwright with headless Chromium (149.0.7827.55 on this run). It ran on 29 November 2026 at 9:00 AM Eastern (`site.captured` in `capture.json`) against the published dev site, `https://jwildfire.github.io/safety.viz/dev/`, published from `dev` at 9580818 (the enroll spelling task, pull request #451, on top of the removal, pull request #444, at 16cf9c2), and the released site, `https://jwildfire.github.io/safety.viz/`, published from v1.13.0 (60845fb).
- Run it from the root of an `npm ci` checkout of safety.viz, for its Playwright (or set `PLAYWRIGHT` to that folder): `node <path>/capture.cjs`, then `node <path>/build.cjs`. `BASE` and `RELEASED` point it at other builds.
- The run ids of the required check are fixed in `capture.cjs` (`RUNS`): the five pushes to `dev` on 27 and 28 November before the removal began, and the removal's pull-request head and its merge. Each time is the run's start to its last update.
- After the release: `RELEASED_ON="<date>" node build.cjs` changes the status word and the line under "Where it stands". To show the released site's `demo/` forwarding, run the capture again; its check on the released `demo/` expects forwarding once `v1.14.0` is tagged.

## Things the page states that the capture does not read

- That the release candidate's build names 1.14.0 in the header: seen in a local `npm run site` of the release branch (`v1.14.0` in `_site/index.html`), not on a published site.
- That in the release the bundle folder is `dist/safety.viz-1.14.0/`, the same four files byte for byte: `cmp` on the release branch, quoted in the release candidate.
- That the talk's QR code, past reports and old notes link `demo/`: from the inventory of the requirement (obot.roadmap#441).
- That study.viz runs locally with `npm run demo`: study.viz's README.
- That the Patient Journey Explorer is a Prototype and was not listed on the Domains page before, and that its label says "Not in the demo app.": safety.viz `site/config.json` and `src/shell.js`, and pull request #443.
- That gsm.safety carries bundle 1.12.0 and its weekly check compares against the latest release: gsm.safety's `inst/htmlwidgets/lib/` and `.github/workflows/safety-viz-parity.yaml`.
- The issues and pull requests linked.

---
This page was drafted by a Claude Code helper using Opus, for the oss.hq session to check.
