# study.viz v0.2.0 — annotated demo

The demo page for the study.viz v0.2.0 release candidate: what the second release adds, shown in the app itself. study.viz is [@jwildfire's](https://github.com/jwildfire) web app for reviewing a clinical study in the browser, in safety.viz's charts. Each change gets a section, most important first, with a still, what is new, try-it steps and the issue as a citation:

- Adverse event rates on a simulated study count everyone enrolled: on PILOT-PROTOCOL the Adverse Event Explorer's total goes from 64 to 81, the number enrolled (study.viz #60).
- The RBQM tab lists twelve site metrics, up from eight; the four new ones measure data quality. All twelve run on the new monitoring study, PILOT-MONITORING; on the Pilot study each new one says which file it needs (study.viz #62, #61).
- Build a study can add SDTM tables by sdtm.oak and ADaM tables by admiral, off unless pressed. A small study was built with both, with real R (study.viz #61).
- Six ready-made simulated studies in the chip, up from three: OUTLIERS-P2, LARGE-P3 and PILOT-MONITORING are new (study.viz #56, #61).
- Link-share tags and a 1,200 by 630 picture, `share.png`, shown as served and in a chat card drawn for the page and labeled as an illustration (study.viz #70).
- A GitHub icon at the right end of the header (study.viz #68).
- What the app carries: study.builder v0.8.1 (labels Enrollment and Randomization), safety.viz v1.14.0's chart bundle, and the retired copy record (study.viz #61, #66, #55, #38).
- Limits: what did not change, and what the page did not check.

The "before" stills and readings are of the released site, which was v0.1.0 when this was captured.

## The parts

| File | What it is |
|---|---|
| `capture.cjs` | Drives the dev site and the released site with Playwright, takes the stills, reads the facts, holds each to a named check, and reads the repository's records. Exits 1 when a check fails. |
| `capture.json` | Everything `capture.cjs` read, each check and its detail, the stills, the hosts asked, the capture time, the site commit and the Chromium version. |
| `build.cjs` | Writes `index.html` from `capture.json` and `page.css`. Stops if a check did not hold, a still is missing, the capture asked a host the page does not account for, or the page would carry a script, a local address or an asset from outside `media/`. |
| `page.css` | The v0.1.0 demo page's styles, plus a few lines for the chat illustration. Put inline by `build.cjs`. |
| `index.html` | The page. Self-contained: inline CSS, no script, no outside asset but its own stills. |
| `media/` | The stills: PNG, one pixel per point, light theme, from a 1,400 by 900 window, cropped to what matters. `share.png` is the site's own picture, fetched as served. |

## How it was made

- Rerun with Node 20 or later. Run from an `npm ci` checkout of study.viz, for its Playwright, or set `PLAYWRIGHT` to a folder whose `node_modules` holds Playwright:

  ```
  PLAYWRIGHT=<folder> node reports/study-viz-v0.2.0-demo/capture.cjs
  node reports/study-viz-v0.2.0-demo/build.cjs
  ```

- This capture ran on 22 December 2026 at 9:46 PM Eastern (02:46 UTC on 23 December) with headless Chromium 149.0.7827.55, against the dev site with `dev` at `ffd327cb` ("Prepare release 0.2.0"), whose footer read "study.viz 0.2.0 · safety.viz 1.14.0", beside the released site, whose footer read "study.viz 0.1.0 · safety.viz 1.13.0". All 45 checks held.
- `BASE` is the app under review (default the dev site, `https://jwildfire.github.io/study.viz/dev/`); `BEFORE` the app to compare with (default the released site). `PARTS=home,share,studies,ae,rbqm,build,held` takes only the named parts again and keeps the rest from the `capture.json` here.
- The site commit is read from GitHub's public API with no token (`COMMIT` overrides it). The part `held` reads `package.json`, `site/vendor/study.builder/SOURCE.json` and `site/vendor/safety.viz/SOURCE.json` at that commit from raw.githubusercontent.com, and asks whether `SOURCE.json` and `scripts/compare-demos.mjs` are still there.
- The parts `rbqm` and `build` start real R in the browser (webR, from webr.r-wasm.org and repo.r-wasm.org). `rbqm` runs the site metrics on PILOT-MONITORING and on the Pilot study. `build` builds one small study with both pharmaverse layers pressed: phase 1, 24 participants, 3 sites, 3 months, seed 11, named `DEMO-PHARMAVERSE`. Times are from one run on one machine.
- The app is driven by its own buttons. Nothing is injected or blocked.
- The footer's study.viz version is read and recorded, never assumed. No check depends on it, so the page stays true when dev's footer moves from 0.1.0 to 0.2.0. The "before" checks hold only while the released site reads 0.1.0; after the release they are recorded, not held, and the page leaves out the sentences that depend on them.
- `RELEASED_ON="<date>" node build.cjs` after the release: the status word (`#status-word`) and the first line under "Where it stands" (`#rc-links`) say released, with that date, and the note that the dev address works until the release goes away. Nothing is captured again.
- The page was rendered at 390 and 1,400 pixels wide with Playwright and looked at; at 390 the page does not scroll sideways. Those screenshots are not kept.

Data: the Pilot study is the public, de-identified CDISC Pilot 01 study. PILOT-PROTOCOL, PILOT-MONITORING, OUTLIERS-P2, LARGE-P3 and DEMO-PHARMAVERSE are simulated by study.builder: every row is made up, including the site investigators' surnames in the RBQM table. No real participant appears.

## Things the page states that the capture does not read

- The release notes' words, which the page follows: that the four new metrics are "the data quality metrics" and are "the twelve site metrics gsm's guide documents"; that the charts still read the builder's own ADaM tables; that the first pharmaverse build fetches about 10 MB more (the app's own note says this too, and the capture reads that note); that the demo studies' adverse event charts are unchanged; that the chart bundle is the same bytes as v1.13.0's; that `npm run share-image` makes the picture; and the issue each change cites.
- That OUTLIERS-P2 is a study "where more sites stand out": the Studies view's own words ("many outliers") are read and quoted.
- That nothing in the app is qualified: the header's status label reads "Exploratory", seen in the stills, not held to a check.
- The status line: that v0.2.0 is a release candidate until @jwildfire approves it.
- The chat card in section 5 is drawn by this page from the tags the capture read. It imitates no app.

## What the capture found

- The link-share tags on the dev site name the picture at the released address, `https://jwildfire.github.io/study.viz/share.png`. When captured that address answered 404: the released site is v0.1.0 and has no picture. The picture is served at `dev/share.png`. After the release the tagged address should answer; until then a link to the dev site names a picture that is not there.
- On the Pilot study, Query Rate says it needs two files, `Raw_QUERY.csv` and `Raw_DATACHG.csv`; the other three new metrics each name one.
- Where the brief and the release notes differ, the page follows the notes and the app: the ADaM tables are made by admiral (the button reads "ADaM (admiral)"), and the new studies are three, not two, since PILOT-MONITORING is new too.

---
This page was drafted by a Claude Code helper using Opus, for the oss.hq session to check.
