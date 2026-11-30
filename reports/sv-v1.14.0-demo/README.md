# safety.viz v1.14.0 — annotated demo

The demo page for safety.viz v1.14.0, released on 29 November 2026 (release candidate pull request #453, approved by @jwildfire and merged as 6125469; the release was published at 8:24 PM Eastern). v1.14.0 removes the demo app, which now lives in [study.viz](https://github.com/jwildfire/study.viz), so the page shows what changed for a reader rather than anything new:

- An old link to the demo, such as `demo/#rbqm`, lands on study.viz with the part after `?` and `#` kept. With scripts off it lands on study.viz's first page. Before the release this was read on the dev site, while the released site's `demo/` still held the v1.13.0 app; after the release, the section "After the release" reads it on the released site.
- Before the release, the gallery and the Safety Histogram's page read the same on the dev site as on the released v1.13.0 site (but for the gallery's one "enrol", now "enroll"), and the chart bundle each served was byte for byte the file tagged v1.13.0. After the release, the released site serves that same file from `dist/safety.viz-1.14.0/`.
- The Domains page lists 13 charts, where it listed 18; bio.viz's five are gone with the app (follow-up: study.viz #37).
- For a developer: files, `src/app/`, `site/vendor/` and npm scripts at the v1.13.0 tag and at the removal, and the required check's jobs and wall-clock times before and after.
- The limits: bio.viz's lost listing, the Prototype label's "Not in the demo app.", gsm.safety at bundle 1.12.0, and what was not checked.

Release notes: [the v1.14.0 release page](https://github.com/jwildfire/safety.viz/releases/tag/v1.14.0). Release candidate: [safety.viz#453](https://github.com/jwildfire/safety.viz/pull/453). Requirement: [obot.roadmap#441](https://github.com/jwildfire/obot.roadmap/issues/441). Release task: [safety.viz#439](https://github.com/jwildfire/safety.viz/issues/439).

## The parts

| File | What it is |
|---|---|
| `capture.cjs` | Opens the old demo addresses on the dev site and records where each lands; reads the gallery, the Safety Histogram page and the Domains page on the dev and released sites; fetches the bundle each serves and the one tagged v1.13.0; reads the required check's runs, the repository's file trees and `package.json` at the tag and at the removal from GitHub's public API. It holds each to a check and exits 1 when one fails. |
| `capture.json` | Everything `capture.cjs` read, before the release. Kept as it is: the released site it compared with is v1.14.0 now, so it cannot be taken again. |
| `capture-released.cjs` | The second capture, after the release. Opens five old demo addresses on the released site and records where each lands, and `demo/#rbqm` with scripts off; reads the home page's version, chart pages and Demo app link, and the Domains page's chart count; fetches the bundle the released site serves from `dist/safety.viz-1.14.0/`, the same file at the tag v1.14.0 and the v1.13.0 bundle at its tag; reads the tag, its commit and the release from GitHub's public API. It holds each to a check and exits 1 when one fails. |
| `capture-released.json` | Everything `capture-released.cjs` read. |
| `build.cjs` | Writes `index.html` from `capture.json`, and with `RELEASED_ON` set also from `capture-released.json`. It stops if a check did not hold, a still is missing, or the page would carry a script, a local address or an outside asset. |
| `page.css` | The same styles as the study.viz v0.1.0 and safety.viz v1.13.0 demo pages, put inline by `build.cjs`. |
| `index.html` | The page: inline CSS, no script, no outside asset but its own stills. Built with `RELEASED_ON="29 November 2026"`. |
| `media/` | Six stills, PNG, one pixel per point, light theme, of a 1,400 by 900 window (the two Domains stills cropped to the top 390 pixels). Five are from the first capture; `landed-rbqm-released.png` is from the second. |

## How it was made

- `capture.cjs` uses Playwright with headless Chromium (149.0.7827.55 on this run). It ran on 29 November 2026 at 9:00 AM Eastern (`site.captured` in `capture.json`) against the published dev site, `https://jwildfire.github.io/safety.viz/dev/`, published from `dev` at 9580818 (the enroll spelling task, pull request #451, on top of the removal, pull request #444, at 16cf9c2), and the released site, `https://jwildfire.github.io/safety.viz/`, published from v1.13.0 (60845fb).
- Run it from the root of an `npm ci` checkout of safety.viz, for its Playwright (or set `PLAYWRIGHT` to that folder): `node <path>/capture.cjs`, then `node <path>/build.cjs`. `BASE` and `RELEASED` point it at other builds.
- The run ids of the required check are fixed in `capture.cjs` (`RUNS`): the five pushes to `dev` on 27 and 28 November before the removal began, and the removal's pull-request head and its merge. Each time is the run's start to its last update.
- After the release: `capture-released.cjs` ran on 29 November 2026 at 8:34 PM Eastern (`site.captured` in `capture-released.json`, 01:34 UTC on 30 November), ten minutes after the release was published, with Playwright and headless Chromium 149.0.7827.55, against `https://jwildfire.github.io/safety.viz/`, published from 6125469, the commit tagged v1.14.0. 16 of 16 checks held. Run it the same way: `node <path>/capture-released.cjs`, then `RELEASED_ON="29 November 2026" node <path>/build.cjs`. `RELEASED` points it at another site.
- Do not run `capture.cjs` again over this folder: it would overwrite `capture.json` and five stills with a comparison of the dev site and a released site that is no longer v1.13.0, and its checks would fail.
- `RELEASED_ON` set: the status reads "Released <date>", the page gains the section "After the release", and every sentence that reports the first capture says it was read before the release. Without `RELEASED_ON`, `build.cjs` still writes the release candidate's page as it was.

## Things the page states that neither capture reads

- That in the release the bundle folder is `dist/safety.viz-1.14.0/`, the same four files byte for byte: `cmp` on the release branch, quoted in the release candidate. The second capture checks one of the four, `safety.viz.js`.
- That v1.14.0 was released on @jwildfire's approval of release candidate pull request #453: his review on GitHub. The capture reads the tag, its commit and the release, not the review.
- That the released site's `demo/` page carries the same title and sentence as the dev site's: the second capture reads where it lands, not its words.
- That the Safety Histogram page on the released site reads and draws as in the dev site's still: not read after the release; the page says so.
- That the talk's QR code, past reports and old notes link `demo/`: from the inventory of the requirement (obot.roadmap#441).
- That study.viz runs locally with `npm run demo`: study.viz's README.
- That the Patient Journey Explorer is a Prototype and was not listed on the Domains page before, and that its label says "Not in the demo app.": safety.viz `site/config.json` and `src/shell.js`, and pull request #443.
- That gsm.safety carries bundle 1.12.0 and its weekly check compares against the latest release: gsm.safety's `inst/htmlwidgets/lib/` and `.github/workflows/safety-viz-parity.yaml`.
- The issues and pull requests linked.

---
This page was drafted by a Claude Code helper using Opus, for the oss.hq session to check.
