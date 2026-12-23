# safety.viz v1.15.0 — annotated demo

The demo page for the safety.viz v1.15.0 release candidate. v1.15.0 makes one change: every page of the docs site carries link-share tags, so a link pasted into a chat or a post can show a preview with a picture. The page shows:

- The picture, `share.png`, as the dev site serves it: a PNG of 1,200 by 630 pixels, 62,019 bytes, read from the file itself.
- The eleven tags on three kinds of page (the home page, a chart page, a guide page), dev site beside the released site, v1.14.0, which carries none of the ten new tags and whose `share.png` answers 404.
- A walk of every page the dev site's own links reach: 54 pages, all 54 with all eleven tags, each with its own title, description and address, all naming one picture by a full https address.
- That the tags name the released site's addresses, so the picture they point at appears only once the release publishes.
- An illustration, drawn for the page and labeled as one, of how a pasted link may look, and steps to try before and after the release, with the note that apps keep a preview for a while.
- What did not change: the Safety Histogram's page and the chart bundle read the same on both sites.
- What the page did not check.

Release notes: [NEWS.md on dev](https://github.com/jwildfire/safety.viz/blob/dev/NEWS.md). Issue: [safety.viz#459](https://github.com/jwildfire/safety.viz/issues/459). Pull request: [safety.viz#460](https://github.com/jwildfire/safety.viz/pull/460).

## The parts

| File | What it is |
|---|---|
| `capture.cjs` | Reads each site's version from its home page; fetches `share.png` from both sites and reads its type, size and pixel size; reads the tags of three sample pages on both sites from the raw HTML as served, with no script run; walks every page the dev site's own links reach and reads its tags; opens the Safety Histogram's page on both sites in Chromium and compares its words and the bundle it loads; reads which commit each site was published from via GitHub's public API. It holds each to a named check and exits 1 when one fails. |
| `capture.json` | Everything `capture.cjs` read. |
| `build.cjs` | Writes `index.html` from `capture.json` and `page.css`. It stops if a check did not hold, a still is missing, or the page would carry a script, a local address or an outside asset. |
| `page.css` | The styles of the safety.viz v1.14.0 demo page, with a short section added for the tag tables and the illustration. Put inline by `build.cjs`. |
| `index.html` | The page: inline CSS, no script, no outside asset but its own stills. |
| `media/` | `share.png`, the picture as the dev site serves it, byte for byte; `histogram-dev.png`, a still of the Safety Histogram's page on the dev site, PNG, one pixel per point, light theme, a 1,400 by 900 window. |

## How it was made

- `capture.cjs` uses Playwright with headless Chromium (149.0.7827.55 on this run). It ran on 22 December 2026 at 9:28 PM Eastern (`site.captured` in `capture.json`, 02:28 UTC on 23 December) against the dev site, `https://jwildfire.github.io/safety.viz/dev/`, published from `dev` at 78dae5a, and the released site, `https://jwildfire.github.io/safety.viz/`, published from 6125469, the commit tagged v1.14.0. 24 of 24 checks held.
- Both headers read v1.14.0 at capture time: the dev site is built from `dev` before the version moves. The capture reads each site's version from the page and compares page text and bundle bytes with both versions masked, so it does not fail merely because the dev site's version moves to 1.15.0.
- The "before" checks (released `share.png` answers 404, no new tags on the released site) apply only while the released site reads a version below 1.15. Once v1.15.0 is released, the capture instead checks that the released `share.png` is the same file as the dev one.
- Run it from the root of this repository: `PLAYWRIGHT=<safety.viz checkout>/node_modules/playwright node reports/sv-v1.15.0-demo/capture.cjs`, then `node reports/sv-v1.15.0-demo/build.cjs`. `BASE` and `RELEASED` point it at other builds.
- `RELEASED_ON` set: only the status word ("Released <date>") and the "Where it stands" sentence change. It adds no capture after the release.

## Things the page states that the capture does not read

- That v1.15.0 changes nothing else: the release notes, which list the one change. The capture compares one chart page and the bundle, not every page or the settings.
- What the picture shows (the safety.viz mark and name beside a Safety Histogram of albumin results from the live demo's public example data): the picture's own alt text on every page, and looking at it. Whether its histogram matches the live demo's chart was not compared.
- That apps keep a preview for a while after a link is first shared: general behavior of link previews, not tried here.
- How to view a page's source in a browser.
- The issue and pull request linked.

---
This page was drafted by a Claude Code helper using Opus, for the oss.hq session to check.
