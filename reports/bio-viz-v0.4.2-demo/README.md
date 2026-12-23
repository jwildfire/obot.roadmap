# bio.viz v0.4.2 — annotated demo

The demo page for bio.viz v0.4.2, a release candidate. Its one change: every page of the site carries the link-share tags, so a link to any page can show a picture, the page's title and a line about it. No chart, setting or number changed. The page shows:

- The picture, `share.png`, 1,200 by 630, with its size in bytes.
- The eleven tags on three pages of different kinds (the home page, a chart's demo page and an API page), on the dev site beside the released site, where none of the ten new tags are yet.
- How many pages carry all eleven tags, found by walking the site's own links.
- Where `og:url` and `og:image` point: at the released site's addresses, from either site.
- A drawing, made for the page and labeled as one, of how a link might look in a chat.
- Steps to try before and after the release, with a note that apps keep old previews.
- The Group comparison chart drawing the same on both sites, and what was not checked.

The change: [bio.viz#147](https://github.com/jwildfire/bio.viz/issues/147), [pull request #148](https://github.com/jwildfire/bio.viz/pull/148). Release notes: `NEWS.md` on bio.viz's `dev` branch.

## The parts

| File | What it is |
|---|---|
| `capture.cjs` | Reads each site's version and commit from its header; fetches the dev site's `share.png` and reads its PNG size; walks the dev site's pages from the home page and reads each page's head as served; reads the same pages on the released site; opens three pages in Chromium and reads their tags there; opens the Group comparison demo on both sites, compares the stills, the words and the chart bundle. It holds each to a check (20 in all) and exits 1 when one fails. |
| `capture.json` | Everything `capture.cjs` read. |
| `build.cjs` | Writes `index.html` from `capture.json` and `page.css`. It stops if a check did not hold, a still is missing, or the page would carry a script, a local address or an outside asset. |
| `page.css` | The styles of the safety.viz v1.14.0 demo page, with the accent set to bio.viz's orange (as on the bio.viz v0.4.0 page), and a few rules added for the tag tables and the drawn link card. Put inline by `build.cjs`. |
| `index.html` | The page: inline CSS, no script, no outside asset but its own stills. |
| `media/share.png` | The dev site's `share.png` as served, unchanged. |
| `media/chart-dev.png` | The Group comparison demo on the dev site, from the page's main area down, 1,400 wide, one pixel per point, light theme. The released site's still was the same bytes, so it is not kept; were it to differ, the capture would keep it as `chart-released.png`. |

## How it was made

- `capture.cjs` uses Playwright with headless Chromium (149.0.7827.55 on this run). It ran on 22 December 2026 at 10:57 PM Eastern (`site.captured` in `capture.json`, 2026-12-23T03:57:34Z) against:
  - the dev site, `https://jwildfire.github.io/bio.viz/dev/`, built from a3e4790 (pull request #152), header "v0.4.2";
  - the released site, `https://jwildfire.github.io/bio.viz/`, built from d53e1a3, header "v0.4.1".
- The script reads each version from the page and assumes none. Its checks hold for a dev site at 0.4.1 or 0.4.2. When the dev header and the released header differ, `build.cjs` words the page as "the version this release takes" and compares the two chart bundles with the version set aside.
- The two bundles it compared are `dist/bio.viz-0.4.2/bio.viz.js` on the dev site and `dist/bio.viz-0.4.1/bio.viz.js` on the released site. With the development flag and the version number set aside they were the same, and neither Group comparison page said "with development changes".
- Pages are found by a breadth-first walk from the home page, following every link to another `.html` page of the same site (header navigation, the gallery's menu, links in page bodies), up to 400 pages. Heads are read from the served HTML; the three detail pages are read again in Chromium.
- Run it with Playwright from any checkout that has it installed, by setting `PLAYWRIGHT` to that `node_modules/playwright` folder:

  ```
  cd reports/bio-viz-v0.4.2-demo
  PLAYWRIGHT=<checkout>/node_modules/playwright node capture.cjs
  node build.cjs
  ```

- `BASE` and `RELEASED` point it at other builds (defaults: the dev site and the released site above).
- `RELEASED_ON="<date>" node build.cjs` marks the page as released on that date; without it the status reads "Release candidate".
- After the release, the released site would carry the tags, and the check "while the released site says 0.4.1, it carries no share tags" no longer applies (it applies only while that site says 0.4.1). The page's before-and-after framing would then need a second capture.

## Things the page states that the capture does not read

- That the release bundle `dist/bio.viz-0.4.2/` is v0.4.1's code under the new version number, built with the development flag off, so the released v0.4.2 will not call itself "with development changes": bio.viz's git history. The capture reads that the two bundles match once the flag and the version are set aside, and that neither page says "with development changes"; it does not read the flag's setting in either file.
- That commit 131c04a8 (pull request #145, after v0.4.1 was released) turned the flag on on the dev branch, and that commit a3e47904 (pull request #152) put the older folder `dist/bio.viz-0.4.1/` back to the files v0.4.1 released: bio.viz's git history. The page cites only #145 for this; #152 is named in this file and in the capture's commit, not on the page.
- That the picture is made by `npm run share-image` and shows bio.viz's mark beside the Group comparison's trend tiles: bio.viz's `NEWS.md` and the picture itself, as looked at.
- That no chart, setting or number changed: the release notes (`NEWS.md`, section v0.4.2, headed "(Upcoming)" on `dev` until the release). The capture compares one chart, the Group comparison.
- That chat and social apps cache what they read for a link, and commonly cut a long description to a line or two: general knowledge, not measured. No app was tried.
- The drawing in section 04 is drawn for the page from the home page's tags; it is not a capture of any app.
- The issues and pull requests linked.

---
This page was drafted by a Claude Code helper using Opus, for the oss.hq session to check.
