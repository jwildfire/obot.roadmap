// Writes index.html for the safety.viz v1.15.0 demo page from capture.json,
// which capture.cjs wrote. The addresses, counts, sizes, versions and tag
// contents the page quotes come from capture.json; the few things it states
// that the capture does not read are named in this folder's README.
//
//   node build.cjs [dir]        default: the folder this file is in
//
//   RELEASED_ON="<date>" node build.cjs
//       the status reads "Released <date>" and "Where it stands" says so. It
//       does not add a capture of the released site after the release: that
//       would be a second capture script, as the v1.14.0 page has.
//
// It stops when a check did not hold, when a still is missing, or when the page
// would carry a script, a local address or an outside asset.
const fs = require('node:fs');
const path = require('node:path');

const dir = process.argv[2] || __dirname;
const c = JSON.parse(fs.readFileSync(path.join(dir, 'capture.json'), 'utf8'));
const failed = Object.entries(c.checks).filter(([, v]) => !v.pass);
if (failed.length) throw new Error(`capture.json has checks that did not hold: ${failed.map(([n]) => n).join('; ')}`);
const held = Object.keys(c.checks).length;
for (const f of Object.keys(c.stills)) if (!fs.existsSync(path.join(dir, 'media', f))) throw new Error(`missing still: ${f}`);
if (!c.stills['share.png']) throw new Error('the picture was not captured');

const RELEASED_ON = process.env.RELEASED_ON || '';

// ---------------------------------------------------------------- addresses
const SV = 'https://github.com/jwildfire/safety.viz';
const HUB = 'https://github.com/jwildfire/obot.roadmap';
const DEV = c.site.base;
const ROOT = c.site.released;
const HERE = `${HUB}/tree/main/reports/sv-v1.15.0-demo`;
const NOTES = `${SV}/blob/dev/NEWS.md`;
const ISSUE = `${SV}/issues/459`;
const PULL = `${SV}/pull/460`;

// ---------------------------------------------------------------- words
const esc = (t) => String(t).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
const q = (t) => `“${esc(t)}”`;
const a = (href, text) => `<a href="${href}">${text}</a>`;
const cite = (href, text) => ` (${a(href, text)})`;
const n = (v) => Number(v).toLocaleString('en-US');
const when = new Date(c.site.captured);
const date = when.toLocaleDateString('en-GB', { day: 'numeric', month: 'long', year: 'numeric', timeZone: 'America/New_York' });
const time = when.toLocaleTimeString('en-US', { hour: 'numeric', minute: '2-digit', timeZone: 'America/New_York' });
const url = (u) => esc(u.replace(/^https:\/\//, ''));
const steps = (items) =>
  `<div class="note try"><div class="lbl">Try it</div><ol class="steps">${items.map(([d, s]) => `<li><span class="do">${d}</span><span class="see">${s}</span></li>`).join('')}</ol></div>`;
const siteName = (s) => (s === 'dev' ? 'the dev site' : s === 'released' ? 'the released site' : s === 'none' ? 'no site' : 'another site');

// ---------------------------------------------------------------- what was read
const P = c.picture;
const S = c.samples;
const WK = c.walk;
const SM = c.same;
const devV = c.site.devVersion;
const relV = c.site.releasedVersion;
const before = c.site.releasedIsBefore;
const home = S.home.dev.tags;
const kb = (b) => `${(b / 1024).toFixed(1)} KB`;
const TAGS = ['description', 'og:type', 'og:site_name', 'og:title', 'og:description', 'og:url', 'og:image', 'og:image:width', 'og:image:height', 'og:image:alt', 'twitter:card'];

// Kinds of page the walk read, from their addresses.
const kinds = { chart: 0, evidence: 0, api: 0, guide: 0, other: 0 };
for (const p of WK.list) {
  if (/\/evidence\.html$/.test(p.path)) kinds.evidence++;
  else if (/\/api\.html$/.test(p.path)) kinds.api++;
  else if (/\/guide\.html$/.test(p.path)) kinds.guide++;
  else if (/^[a-z-]+\/$/.test(p.path) && !/^(domains|kit)\/$/.test(p.path)) kinds.chart++;
  else kinds.other++;
}
const others = WK.list.filter((p) => !/\/(evidence|api|guide)\.html$/.test(p.path) && !(/^[a-z-]+\/$/.test(p.path) && !/^(domains|kit)\/$/.test(p.path)));

const css = fs.readFileSync(path.join(dir, 'page.css'), 'utf8');

const DESCRIPTION = `What changes in safety.viz v1.15.0: every page of the docs site now names a 1200 by 630 picture and its own title and description, so a link pasted into a chat or a post shows a preview. With the tags read from the site and steps to try.`;
if (DESCRIPTION.length < 40 || DESCRIPTION.length > 260) throw new Error(`description is ${DESCRIPTION.length} characters`);

const STATUS_WORD = RELEASED_ON ? `Released ${esc(RELEASED_ON)}` : 'Release candidate';
const STANDS = RELEASED_ON
  ? `safety.viz v1.15.0 was released on ${esc(RELEASED_ON)}, on @jwildfire’s approval of its release candidate. Everything below was read before the release.`
  : `safety.viz v1.15.0 is a release candidate. It is not released until @jwildfire approves the candidate.`;
const VERSIONS = `When this was captured, the dev site’s header read ${q(devV)} and the released site’s ${q(relV)}${
  devV === 'v1.14.0' ? '. The dev site is built from <code>dev</code> before the version moves; the release candidate’s build names 1.15.0.' : '.'
}`;

// ---------------------------------------------------------------- the tag tables
function tagTable(s) {
  const rows = TAGS.map((t) => {
    const d = s.dev.tags[t];
    const r = s.released.tags[t];
    const cell = (v, h) => (v === undefined ? `<td class="none" data-h="${h}">none</td>` : `<td data-h="${h}">${/^https:/.test(v) ? `<code>${url(v)}</code>` : esc(v)}</td>`);
    return `<tr><td class="tag">${esc(t)}</td>${cell(d, 'Dev site')}${cell(r, 'Released site')}</tr>`;
  }).join('\n      ');
  return `<div class="tagset">
  <h3>${esc(s.kind)}</h3>
  <p class="cap">${a(s.dev.url, url(s.dev.url))} beside ${a(s.released.url, url(s.released.url))}.</p>
  <table class="reads">
    <thead><tr><th>Tag</th><th>Dev site</th><th>Released site, ${esc(relV)}</th></tr></thead>
    <tbody>
      ${rows}
    </tbody>
  </table>
  </div>`;
}
const relCount = (s) => TAGS.filter((t) => t in s.released.tags).length;

// ---------------------------------------------------------------- the illustration
const ILLUS = `<div class="illus" role="img" aria-label="An illustration, drawn for this page, of a chat message holding a link to the safety.viz site and, under it, a preview card with the picture, the site’s address, its title and its description.">
  <div class="lbl">Illustration drawn for this page, not a capture of any app</div>
  <div class="bubble">
    <span class="said">${url(home['og:url'])}</span>
    <span class="preview">
      <img src="media/share.png" width="1200" height="630" alt="">
      <span class="pv">
        <span class="host">${esc(new URL(home['og:url']).host)}</span>
        <span class="pt">${esc(home['og:title'])}</span>
        <span class="pd">${esc(home['og:description'])}</span>
      </span>
    </span>
  </div>
</div>`;

const html = `<!doctype html>
<html lang="en"><head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>safety.viz v1.15.0 — annotated demo</title>
<meta name="description" content="${esc(DESCRIPTION)}">
<style>
${css}
</style>
</head><body>
<div class="wrap">

<header class="mast">
  <div class="eyebrow"><span>safety.viz</span><span class="dot"></span><span>v1.15.0</span><span class="dot"></span><span id="status-word">${STATUS_WORD}</span><span class="dot"></span><span>Annotated demo</span></div>
  <h1>safety.viz <span class="v">v1.15.0</span>: a link to the docs site shows a picture</h1>
  <p class="lede">Paste a link to safety.viz’s docs site into a chat or a post, and the app can now show a preview: one picture of the site’s mark beside a Safety Histogram, with the page’s own title and description. No chart, setting or number changed.</p>
  <div class="facts"><span>Captured ${esc(date)}, ${esc(time)} Eastern</span><span>Dev site at ${esc(c.site.devCommit || 'unknown')}</span><span>${held} of ${held} checks held</span><span>${n(WK.pages)} pages read</span></div>

  <div class="note">
    <div class="lbl">Where it stands</div>
    <ul>
      <li id="rc-links">${STANDS}</li>
      <li>Everything here was read from safety.viz’s dev site, ${a(DEV, url(DEV))}, published from commit ${esc(c.site.devCommit || 'unknown')}, beside the released site, ${a(ROOT, url(ROOT))}, published from ${esc(c.site.rootCommit || 'unknown')}${c.site.rootTag ? `, the commit tagged ${esc(c.site.rootTag)}` : ''}.</li>
      <li>${VERSIONS}</li>
      <li>Nothing here is qualified or validated. The charts carry their own status labels, unchanged.</li>
    </ul>
  </div>

  <div class="note">
    <div class="lbl">In short</div>
    <ul>
      <li>One picture, <code>share.png</code>, ${n(P.dev.width)} by ${n(P.dev.height)} pixels and ${esc(kb(P.dev.bytes))}, served at the site’s root.</li>
      <li>All ${n(WK.pages)} pages of the dev site that its own links reach carry the eleven link-share tags, each with its own title, description and address, all naming that one picture.</li>
      <li>${before ? `The released site, ${esc(relV)}, carries none of the ten new tags yet (${Object.values(S).every((s) => relCount(s) === 1 && 'description' in s.released.tags) ? 'the three pages compared carry only the plain description' : `the three pages compared carry ${Object.values(S).map(relCount).join(', ')} of the eleven`}), and its <code>share.png</code> answers ${esc(P.released.status)}.` : `The released site now shows ${esc(relV)}.`}</li>
      <li>The tags name the released site’s addresses, so the picture they point at appears ${before ? 'only once the release publishes it' : 'on the released site'}.</li>
      <li>The Safety Histogram’s page and the chart bundle read the same on both sites${SM.sameBundle && SM.sameText ? '' : ', but for the version number'}.</li>
    </ul>
  </div>

  <div class="note">
    <div class="lbl">What to look at</div>
    <ol>
      <li>The picture, in section 1.</li>
      <li>The illustration in section 4 of how a pasted link may look.</li>
      <li>After the release: paste ${a(ROOT, url(ROOT))} into a chat to yourself.</li>
    </ol>
  </div>
</header>

<nav class="toc" aria-label="Contents">
  <a href="#picture"><span class="ref">01</span><span class="t">The picture</span><span class="s">${n(P.dev.width)} by ${n(P.dev.height)}, ${esc(kb(P.dev.bytes))}</span></a>
  <a href="#tags"><span class="ref">02</span><span class="t">The tags, page by page</span><span class="s">Three pages, both sites</span></a>
  <a href="#walk"><span class="ref">03</span><span class="t">Every page</span><span class="s">${n(WK.allEleven)} of ${n(WK.pages)} carry all eleven</span></a>
  <a href="#looks"><span class="ref">04</span><span class="t">How a link may look</span><span class="s">An illustration, and steps to try</span></a>
  <a href="#same"><span class="ref">05</span><span class="t">What did not change</span><span class="s">Charts, bundle, settings</span></a>
  <a href="#limits"><span class="ref">06</span><span class="t">Not checked</span><span class="s">What this page did not try</span></a>
</nav>

<div class="cut"><span>01 <em>/ the picture</em></span></div>
<section id="picture">
  <div class="hd"><h2>One picture for every page</h2></div>
  <p class="what">The picture an app shows beside a link: safety.viz’s mark and name, a line on what it is, the site’s address, and a Safety Histogram of albumin results drawn from the live demo’s public example data.</p>
  <figure class="solo wide"><div class="lbl now">share.png, as the dev site serves it</div><a class="frame" href="media/share.png"><img src="media/share.png" width="${P.dev.width}" height="${P.dev.height}" alt="${esc(home['og:image:alt'])}" loading="lazy"></a></figure>
  <dl class="words">
    <dt>Address</dt><dd>${a(P.dev.url, url(P.dev.url))} now; ${a(P.released.url, url(P.released.url))} after the release${before ? `, which answers ${esc(P.released.status)} today` : ''}.</dd>
    <dt>File</dt><dd>${esc(P.dev.type)}, ${n(P.dev.width)} by ${n(P.dev.height)} pixels (read from the file itself), ${n(P.dev.bytes)} bytes.</dd>
    <dt>Its text</dt><dd>Every page gives the same words for it, for a reader who cannot see it: ${q(home['og:image:alt'])}</dd>
  </dl>
  ${steps([
    [`Open ${a(P.dev.url, url(P.dev.url))}.`, 'The picture above, on its own.'],
    [`${before ? 'After the release, open' : 'Open'} ${a(P.released.url, url(P.released.url))}.`, `The same picture, from the released site${before ? '; today it answers “not found”' : ''}.`]
  ])}
</section>

<div class="cut"><span>02 <em>/ the tags, page by page</em></span></div>
<section id="tags">
  <div class="hd"><h2>The tags, read from three pages</h2></div>
  <p class="what">Each page names its picture and describes itself in eleven tags in its head, which an app reads when a link is pasted. They were read here as served, with no script run, as a link preview reads them. “None” means the tag is not on the page.</p>
  ${Object.values(S).map(tagTable).join('\n  ')}
  <div class="note">
    <div class="lbl">Where the addresses point</div>
    <ul>
      <li>On every page of the dev site, <code>og:url</code> and <code>og:image</code> are full https addresses on ${esc(siteName(WK.ogUrlSites.length === 1 ? WK.ogUrlSites[0] : 'mixed'))}, ${a(ROOT, url(ROOT))}: the page’s own address there, and the one picture at <code>${url(WK.images[0])}</code>.</li>
      <li>So a dev page describes the page it will become on release. ${before ? `Until the release, the picture it names answers ${esc(P.named.status)}, and a link to the dev site pasted into a chat would show no picture.` : `The picture it names answers ${esc(P.named.status)}.`}</li>
    </ul>
  </div>
  ${steps([
    [`Open ${a(`${DEV}histogram/`, 'the Safety Histogram’s page on the dev site')} and view the page’s source (in most desktop browsers, Ctrl+U or Cmd+Option+U).`, `Search for <code>og:image</code>: it names <code>${url(WK.images[0])}</code>.`],
    [`Do the same on ${a(`${ROOT}histogram/`, 'the released site')}.`, before ? 'No <code>og:</code> tag is there until the release.' : 'The same tags.']
  ])}
</section>

<div class="cut"><span>03 <em>/ every page</em></span></div>
<section id="walk">
  <div class="hd"><h2>${n(WK.allEleven)} of ${n(WK.pages)} pages carry all eleven tags</h2></div>
  <p class="what">The site has no sitemap. The capture started at the dev site’s home page and followed every link that stays on the dev site, page after page, until it found no new page, counting a folder and its <code>index.html</code> as one page. It read each page as served.</p>
  <table class="reads">
    <thead><tr><th>What was read</th><th>Result</th></tr></thead>
    <tbody>
      <tr><td>Pages found</td><td data-h="Result">${n(WK.pages)}: the home page, ${n(kinds.chart)} chart pages, their ${n(kinds.evidence)} test-evidence and ${n(kinds.api)} API-reference pages, ${n(kinds.guide)} chart guides, and ${others.filter((p) => p.path !== '(home)').map((p) => `<code>${esc(p.path)}</code>`).join(', ')}</td></tr>
      <tr><td>Carry all eleven tags</td><td data-h="Result">${n(WK.allEleven)}${WK.lacking.length ? `; lacking: ${WK.lacking.map((l) => `<code>${esc(l.path)}</code> (${esc(l.missing.join(', '))})`).join('; ')}` : ''}</td></tr>
      <tr><td>Their own address</td><td data-h="Result">${n(WK.distinctOgUrls)} different <code>og:url</code> values, each the page’s own address on the released site</td></tr>
      <tr><td>Their own title and description</td><td data-h="Result">On every page <code>og:title</code> is the page’s title and <code>og:description</code> its description; ${n(WK.distinctTitles)} different titles</td></tr>
      <tr><td>The picture they name</td><td data-h="Result">${WK.images.length === 1 ? `One, on every page: <code>${url(WK.images[0])}</code>, given as 1200 by 630, with <code>twitter:card</code> set to <code>summary_large_image</code>` : `${n(WK.images.length)} different`}</td></tr>
    </tbody>
  </table>
  <details class="pages"><summary>The ${n(WK.pages)} pages read</summary><ul>${WK.list.map((p) => `<li><code>${esc(p.path)}</code></li>`).join('')}</ul></details>
  <p class="cap">A page no link reaches, such as the two forwarding pages under <code>demo/</code> or the not-found page, was not read.</p>
</section>

<div class="cut"><span>04 <em>/ how a link may look</em></span></div>
<section id="looks">
  <div class="hd"><h2>How a pasted link may look</h2></div>
  <p class="what">Each app decides how to draw a preview from these tags; this page tried none. The box below is drawn for this page from the home page’s tags and the picture, to show what the tags hold; it imitates no app.</p>
  ${ILLUS}
  ${steps([
    [`Before the release: open ${a(P.dev.url, url(P.dev.url))}, and view the source of ${a(DEV, 'the dev home page')}.`, `The picture opens; the source holds the eleven tags, with <code>og:image</code> naming ${url(WK.images[0])}.`],
    [`After the release: paste ${a(ROOT, url(ROOT))} or a chart page’s address into a chat to yourself, or into a draft post.`, 'A preview with the picture, the page’s title and its description, drawn the app’s own way.'],
    ['If the preview has no picture.', 'Apps keep a preview for a while: an address shared before the release may keep its old look for some time. Try a page’s address that you have not shared before.']
  ])}
</section>

<div class="cut"><span>05 <em>/ what did not change</em></span></div>
<section id="same">
  <div class="hd"><h2>The charts, the bundle and the settings did not change</h2></div>
  <p class="what">The release notes list one change, the link-share tags and picture${cite(NOTES, 'release notes')}. The capture read the Safety Histogram’s page on both sites and fetched the chart bundle each loads.</p>
  <table class="reads">
    <thead><tr><th>What was read</th><th>Dev site beside the released site</th></tr></thead>
    <tbody>
      <tr><td>The Safety Histogram page’s words</td><td data-h="Result">${SM.sameText ? 'The same' : 'The same, but for the version number'}; the chart draws (${n(SM.dev.canvases)} charts on the page)</td></tr>
      <tr><td>The chart bundle each page loads</td><td data-h="Result">${SM.sameBundle ? `The same bytes (${n(SM.dev.bundleBytes)})` : 'The same, but for the version number'}: <code>${esc(SM.dev.bundle.replace(DEV, ''))}</code> and <code>${esc(SM.released.bundle.replace(ROOT, ''))}</code></td></tr>
    </tbody>
  </table>
  <figure class="solo wide"><div class="lbl now">The Safety Histogram, dev site</div><a class="frame" href="media/histogram-dev.png"><img src="media/histogram-dev.png" width="1400" height="900" alt="The Safety Histogram’s page on the dev site: its controls on the left and one histogram per measure." loading="lazy"></a></figure>
  <p class="cap">Settings were not read here; the release notes name no change to them. Other chart pages were not compared.</p>
</section>

<div class="cut"><span>06 <em>/ not checked</em></span></div>
<section id="limits">
  <div class="hd"><h2>What this page did not check</h2></div>
  <div class="note">
    <div class="lbl">Not checked on this page</div>
    <ul>
      <li>No real chat or social app was tried, and no link-preview service was used. How any app draws the preview, and whether it shows the picture, is not known from here; the box in section 4 is an illustration.</li>
      <li>The released site after the release: it was read only as ${esc(relV)}. Whether its <code>share.png</code> answers and its pages carry the tags once v1.15.0 publishes is for a capture after the release.</li>
      <li>The tags were read as served, with no script run, which is how link previews read them; the head as a browser builds it was not read.</li>
      <li>Pages no link reaches, such as the forwarding pages under <code>demo/</code> and the not-found page.</li>
      <li>Chart pages other than the Safety Histogram’s, and the settings, were not compared between the sites.</li>
      <li>Whether the picture’s histogram matches the live demo’s albumin chart: not compared.</li>
      <li>Any browser but Chromium, and a phone. The tests: this page ran none; they run in the repository’s required check.</li>
    </ul>
  </div>
</section>

<div class="cut"><span>07 <em>/ where to check it</em></span></div>
<section>
  <div class="close">
    <div>
      <h3>The release</h3>
      <ul>
        <li>The ${a(NOTES, 'release notes')}, section v1.15.0.</li>
        <li>The change: a link to the docs site shows a picture${cite(ISSUE, 'safety.viz #459')}${cite(PULL, 'pull request #460')}.</li>
      </ul>
    </div>
    <div>
      <h3>Beside it</h3>
      <ul>
        <li>${a('../sv-v1.14.0-demo/', 'The safety.viz v1.14.0 demo page')}, the release before.</li>
        <li>The ${a(ROOT, 'docs site')} and its ${a(DEV, 'dev build')}.</li>
      </ul>
    </div>
  </div>
</section>

<footer>
  <p>Data: the chart page and the picture draw the public, de-identified CDISC Pilot 01 study (pharmaverseadam). No real participant appears on this page.</p>
  <p>Captured with Playwright, ${esc(c.site.browser)}, headless, on ${esc(date)} at ${esc(time)} Eastern, from safety.viz’s dev site (published from ${esc(c.site.devCommit || 'unknown')}, header ${esc(devV)}) and its released site (${esc(c.site.rootTag || relV)}, ${esc(c.site.rootCommit || 'unknown')}). The tags were read from each page as served; which commit each site was published from was read from GitHub’s public API with no sign-in. Every address, count, size and tag quoted was read by the script, and ${held} checks held them. How it was made, and how to take it again: ${a(HERE, 'this page’s folder')}.</p>
  <hr>
  <p>This page was drafted by a Claude Code helper using Opus, for the oss.hq session to check.</p>
</footer>

</div>
</body></html>
`;
if (/<script/i.test(html)) throw new Error('the page must carry no script');
if (/127\.0\.0\.1|localhost|file:|\/Users\//.test(html)) throw new Error('the page must carry no local address or path');
const srcs = [...html.matchAll(/\ssrc="([^"]*)"/g)].map((m) => m[1]);
const outside = srcs.filter((s) => !/^media\/[\w.-]+\.png$/.test(s));
if (outside.length) throw new Error(`the page must load no outside asset: ${outside.join(', ')}`);
if (/<link\b|<iframe\b|@import|url\(/i.test(html)) throw new Error('the page must link no stylesheet, frame, font or image but its own stills');
fs.writeFileSync(path.join(dir, 'index.html'), html);
console.log(`Wrote index.html: ${held} checks held, ${Object.keys(c.stills).length} stills, ${WK.pages} pages walked, description ${DESCRIPTION.length} characters${RELEASED_ON ? `, released ${RELEASED_ON}` : ', release candidate'}.`);
