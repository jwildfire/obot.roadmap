// Writes index.html for the bio.viz v0.4.2 demo page from capture.json, which
// capture.cjs wrote. The addresses, counts, tags, sizes and versions the page
// quotes from the sites come from capture.json; the few things it states that
// the capture does not read are named in this folder's README.
//
//   node build.cjs [dir]        default: the folder this file is in
//
//   RELEASED_ON="23 December 2026" node build.cjs
//       after the release: the status reads "Released <date>" and the page
//       says the capture was taken before it. Take the capture again first if
//       the page should show the released site carrying the tags.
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
if (!c.stills['share.png'] || !c.stills['chart-dev.png']) throw new Error('the page needs the stills share.png and chart-dev.png');
const RELEASED_ON = process.env.RELEASED_ON || '';

// ---------------------------------------------------------------- addresses
const BV = 'https://github.com/jwildfire/bio.viz';
const HUB = 'https://github.com/jwildfire/obot.roadmap';
const DEV = c.site.base;
const ROOT = c.site.released;
const HERE = `${HUB}/tree/main/reports/bio-viz-v0.4.2-demo`;
const NOTES = `${BV}/blob/dev/NEWS.md`;
const ISSUE = `${BV}/issues/147`;
const PULL = `${BV}/pull/148`;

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
const short = (sha) => (sha ? sha.slice(0, 7) : 'unknown');
const ul = (items, cls = 'list') => `<ul class="${cls}">${items.filter(Boolean).map((i) => `<li>${i}</li>`).join('')}</ul>`;
const steps = (lbl, items) =>
  `<div class="note try"><div class="lbl">${esc(lbl)}</div><ol class="steps">${items.map(([d, s]) => `<li><span class="do">${d}</span><span class="see">${s}</span></li>`).join('')}</ol></div>`;
const kb = (b) => (b >= 1024 * 1024 ? `${(b / 1024 / 1024).toFixed(1)} MB` : `${Math.round(b / 1024)} KB`);
const siteWord = (s) => ({ dev: 'the dev site', released: 'the released site', other: 'another site', none: 'no site' })[s];

function shot(st, alt) {
  return `<a class="frame" href="media/${st.file}"><img src="media/${st.file}" width="${st.width}" height="${st.height}" alt="${esc(alt)}" loading="lazy"></a>`;
}
function solo(file, label, alt, caption) {
  return `<figure class="solo wide"><div class="lbl now">${esc(label)}</div>${shot(c.stills[file], alt)}</figure>
<p class="cap">${caption}</p>`;
}

// ---------------------------------------------------------------- what was read
const PIC = c.picture;
const P = c.pages;
const R = c.released;
const S = c.same;
const D = c.detail;
const devVersion = c.site.dev.version;
const rootVersion = c.site.root.version;
const devCommit = short(c.site.dev.commit);
const rootCommit = short(c.site.root.commit);
const home = D.find((d) => d.rel === 'index.html');
const named = PIC.named;
const notYet = R.state === 'not yet';
// True once dev carries the release's own version and bundle.
const moved = c.site.devVersion !== c.site.rootVersion;
const kindWords = Object.entries(P.kinds)
  .map(([k, v]) => `${n(v)} ${k === 'home' ? 'home page' : k === 'gallery' ? 'gallery page' : `${k}${v === 1 ? '' : 's'}`}`)
  .join(', ');

const TAGS = Object.keys(home.dev.tags);
const LONG = 180;
const cell = (v) => {
  if (v === null || v === undefined) return '<td class="none" data-h="Released site">none</td>';
  const t = String(v);
  return t.length > LONG ? `${esc(t.slice(0, LONG).replace(/\s+\S*$/, ''))}… <span class="len">(${n(t.length)} characters in all)</span>` : esc(t);
};
const tagTable = (d) => `<table class="reads tags">
    <thead><tr><th>Tag</th><th>Dev site</th><th>Released site, ${esc(rootVersion)}</th></tr></thead>
    <tbody>${TAGS.map((t) => {
      const dv = d.dev.tags[t];
      const rv = d.released.tags[t];
      const devCell = dv === null ? '<td class="none" data-h="Dev site">none</td>' : `<td data-h="Dev site">${cell(dv)}</td>`;
      const relCell = rv === null ? '<td class="none" data-h="Released site">none</td>' : `<td data-h="Released site">${cell(rv)}</td>`;
      return `<tr><td>${esc(t)}</td>${devCell}${relCell}</tr>`;
    }).join('')}</tbody>
  </table>`;
const pointsAt = (d) =>
  `Its <code>og:url</code> is ${a(d.dev.tags['og:url'], url(d.dev.tags['og:url']))}, on ${siteWord(d.ogUrlSite)}; its <code>og:image</code> is on ${siteWord(d.ogImageSite)}.`;

const css = fs.readFileSync(path.join(dir, 'page.css'), 'utf8');

const DESCRIPTION = `What bio.viz v0.4.2 changes: a link to any page of the site shows a picture when pasted into a chat or a post. The picture, the tags on every page, how a link might look, and how to try it.`;
if (DESCRIPTION.length < 40 || DESCRIPTION.length > 260) throw new Error(`description is ${DESCRIPTION.length} characters`);
const STATUS_WORD = RELEASED_ON ? `Released ${esc(RELEASED_ON)}` : 'Release candidate';

const STANDS = RELEASED_ON
  ? `bio.viz v0.4.2 was released on ${esc(RELEASED_ON)}, on @jwildfire’s approval. Everything below was captured before the release.`
  : `bio.viz v0.4.2 is a release candidate. It is not released until @jwildfire approves it.`;

const html = `<!doctype html>
<html lang="en"><head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>bio.viz v0.4.2 — annotated demo</title>
<meta name="description" content="${esc(DESCRIPTION)}">
<style>
${css}
</style>
</head><body>
<div class="wrap">

<header class="mast">
  <div class="eyebrow"><span>bio.viz</span><span class="dot"></span><span>v0.4.2</span><span class="dot"></span><span id="status-word">${STATUS_WORD}</span><span class="dot"></span><span>Annotated demo</span></div>
  <h1>bio.viz <span class="v">v0.4.2</span>: a link to the site shows a picture</h1>
  <p class="lede">Paste a link to any page of the bio.viz site into a chat or a post, and the app can now show a picture, the page’s title and a line about it, instead of a bare address. This release changes nothing else: no chart, setting or number.</p>
  <div class="facts"><span>Captured ${esc(date)}, ${esc(time)} Eastern</span><span>Dev site at ${esc(devCommit)}</span><span>${held} of ${held} checks held</span><span>${n(P.read)} pages read</span></div>

  <div class="note">
    <div class="lbl">Where it stands</div>
    <ul>
      <li id="rc-links">${STANDS}</li>
      <li>The change is on bio.viz’s dev site, ${a(DEV, url(DEV))}, built from commit ${esc(devCommit)}. Its header read ${q(devVersion)} when this was captured${moved ? ', the version this release takes.' : ': the version moves in a later commit, before the release.'}</li>
      <li>The released site, ${a(ROOT, url(ROOT))}, read ${q(rootVersion)} (commit ${esc(rootCommit)}). ${notYet ? 'It carried none of the new tags, and its picture’s address answered 404: it gains both when the release is published.' : 'It already carried the new tags when this was captured.'}</li>
    </ul>
  </div>

  <div class="note">
    <div class="lbl">In short</div>
    <ul>
      <li>One picture for the whole site, ${a(PIC.url, 'share.png')}: ${n(PIC.width)} by ${n(PIC.height)} pixels, ${kb(PIC.bytes)}, bio.viz’s mark beside the Group comparison’s trend tiles.</li>
      <li>All ${n(P.read)} pages read on the dev site carry all eleven link-share tags, each with its own title, description and address, and all naming that one picture.</li>
      <li>The tags name the released site’s addresses, so the picture they name is served from the released site once the release is published${notYet ? '; until then the picture’s address there answers 404' : ''}.</li>
      <li>The charts, their bundle and their settings did not change. ${S.samePixels ? 'The Group comparison page drew the same on both sites, pixel for pixel.' : 'The Group comparison page’s words and bundle are the same on both sites, beside the version.'}</li>
    </ul>
  </div>

  <div class="note">
    <div class="lbl">What to look at</div>
    <ol>
      <li>The picture, in section 01: it is what a chat or a post will show.</li>
      <li>The drawing in section 04 of how a link might look.</li>
      <li>After the release, paste ${a(ROOT, url(ROOT))} into a chat with yourself.</li>
    </ol>
  </div>
</header>

<nav class="toc" aria-label="Contents">
  <a href="#picture"><span class="ref">01</span><span class="t">The picture</span><span class="s">${n(PIC.width)} by ${n(PIC.height)}, ${kb(PIC.bytes)}</span></a>
  <a href="#tags"><span class="ref">02</span><span class="t">The tags, page by page</span><span class="s">Three pages of different kinds</span></a>
  <a href="#every"><span class="ref">03</span><span class="t">Every page</span><span class="s">${n(P.complete)} of ${n(P.read)} carry all eleven</span></a>
  <a href="#looks"><span class="ref">04</span><span class="t">How a link might look</span><span class="s">An illustration</span></a>
  <a href="#try"><span class="ref">05</span><span class="t">Try it yourself</span><span class="s">Before and after the release</span></a>
  <a href="#same"><span class="ref">06</span><span class="t">What did not change</span><span class="s">Charts, bundle, settings</span></a>
  <a href="#limits"><span class="ref">07</span><span class="t">What this page did not check</span><span class="s">No real app was tried</span></a>
</nav>

<div class="cut"><span>01 <em>/ the picture</em></span></div>
<section id="picture">
  <div class="hd"><h2>One picture for every page</h2></div>
  <p class="what">Every page names the same picture, served at the site’s root as <code>share.png</code>. It is the dev site’s copy, fetched as served.</p>
  ${solo('share.png', 'share.png, dev site', home.dev.tags['og:image:alt'] || 'The bio.viz link-share picture.', `Fetched from ${a(PIC.url, url(PIC.url))}.`)}
  <table class="reads">
    <thead><tr><th>What was read</th><th>Result</th></tr></thead>
    <tbody>
      <tr><td>The dev site’s <code>share.png</code></td><td data-h="Result">Answered ${esc(PIC.status)} as <code>${esc(PIC.type)}</code></td></tr>
      <tr><td>Its size</td><td data-h="Result">A PNG of ${n(PIC.width)} by ${n(PIC.height)} pixels, ${n(PIC.bytes)} bytes (${kb(PIC.bytes)})</td></tr>
      <tr><td>The address the tags name, ${a(named.url, url(named.url))}</td><td data-h="Result">On ${siteWord(named.site)}; answered ${esc(named.status)}${named.status === 200 ? (named.sameBytes ? ', the same bytes as the dev site’s' : ', with different bytes from the dev site’s') : ` (${notYet ? 'it is published with the release' : 'not found'})`}</td></tr>
      <tr><td>Its words for a screen reader (<code>og:image:alt</code>)</td><td data-h="Result">${q(home.dev.tags['og:image:alt'])}</td></tr>
    </tbody>
  </table>
  <p class="cap">The picture is made by the repository’s <code>npm run share-image</code>, from the Group comparison’s live demo${cite(ISSUE, 'bio.viz #147')}.</p>
</section>

<div class="cut"><span>02 <em>/ the tags, page by page</em></span></div>
<section id="tags">
  <div class="hd"><h2>The tags in three pages’ heads</h2></div>
  <p class="what">Read in Chromium from each page’s head, on the dev site and on the released site. “none” means the page does not carry the tag. A description over ${LONG} characters is cut here and its length given.</p>
  ${D.map(
    (d) => `<h3>${esc(d.kind)}</h3>
  <p class="src">${a(DEV + d.rel, url(DEV + d.rel))} beside ${a(ROOT + d.rel, url(ROOT + d.rel))}</p>
  ${tagTable(d)}
  <p class="cap">${pointsAt(d)}</p>`
  ).join('\n  ')}
  <div class="note">
    <div class="lbl">Where the addresses point</div>
    <ul>
      <li>On the dev site, every page’s <code>og:url</code> and <code>og:image</code> are full https addresses on the released site, ${a(ROOT, url(ROOT))}, not on the dev site: a link shared from either site names the released page and its picture.</li>
      <li>${notYet ? `So, before the release, the picture the tags name answers 404, and an app shown a dev-site link today may draw it with no picture.` : `The picture the tags name answered ${esc(named.status)} when this was captured.`}</li>
      ${R.pages.withDescription === R.pages.ok ? '<li>The plain <code>description</code> tag was on the released site’s pages already; the ten others are new.</li>' : ''}
    </ul>
  </div>
</section>

<div class="cut"><span>03 <em>/ every page</em></span></div>
<section id="every">
  <div class="hd"><h2>${n(P.complete)} of ${n(P.read)} pages carry all eleven tags</h2></div>
  <p class="what">The capture found the pages by walking the site’s own links: from the home page, it followed every link to another page of the dev site (the header’s navigation, the gallery’s menu and links in each page’s body), and read each page’s head as served.</p>
  <table class="reads">
    <thead><tr><th>What was read</th><th>Result</th></tr></thead>
    <tbody>
      <tr><td>Pages found and read</td><td data-h="Result">${n(P.read)}: ${esc(kindWords)}</td></tr>
      <tr><td>Pages with all eleven tags</td><td data-h="Result">${n(P.complete)}</td></tr>
      <tr><td>Their own title and description</td><td data-h="Result">${n(P.distinctTitles)} different titles and ${n(P.distinctDescriptions)} different descriptions; on ${n(P.titleMatchesHead)} the title is the page’s own <code>&lt;title&gt;</code>, and on ${n(P.descriptionMatches)} the description is its own <code>description</code></td></tr>
      <tr><td>Their own address</td><td data-h="Result">On ${n(P.ogUrlOwn)}, <code>og:url</code> is the page’s own address on the released site; no two pages share one</td></tr>
      <tr><td>The picture they name</td><td data-h="Result">${P.images.length === 1 ? `One, for all: ${a(P.images[0], url(P.images[0]))}` : `${n(P.images.length)} different addresses`}</td></tr>
      <tr><td>The same pages on the released site</td><td data-h="Result">${n(R.pages.ok)} of ${n(R.pages.tried)} answered 200; ${n(R.pages.withAnyShareTag)} carry any of the new tags; ${n(R.pages.withDescription)} carry the plain description</td></tr>
    </tbody>
  </table>
  <p class="cap">A page that no other page links to would not be found this way. The site’s chart bundles, scripts and data files are not pages and were not read.</p>
</section>

<div class="cut"><span>04 <em>/ how a link might look</em></span></div>
<section id="looks">
  <div class="hd"><h2>How a link might look in a chat</h2></div>
  <p class="what">Each app draws a link in its own way, and some show less than this. The drawing below uses only what the home page’s tags give: the site’s name, the title, the description and the picture.</p>
  <figure class="illus">
    <div class="lbl">Illustration drawn for this page, not a capture of any app</div>
    <div class="bubble">
      <div class="said">Charts for the biomarker work: ${a(ROOT, url(ROOT))}</div>
      <div class="lcard">
        <img src="media/share.png" width="${PIC.width}" height="${PIC.height}" alt="The bio.viz link-share picture, as in section 01.">
        <div class="tx">
          <div class="sn">${esc(home.dev.tags['og:site_name'])}</div>
          <div class="tt">${esc(home.dev.tags['og:title'])}</div>
          <div class="ds">${esc(home.dev.tags['og:description'])}</div>
        </div>
      </div>
    </div>
  </figure>
  <p class="cap">The sentence in the bubble is made up for the drawing. Apps commonly cut a long description to a line or two; the Group comparison page’s runs to ${n(D[1].dev.tags['og:description'].length)} characters.</p>
</section>

<div class="cut"><span>05 <em>/ try it yourself</em></span></div>
<section id="try">
  <div class="hd"><h2>Try it yourself</h2></div>
  ${steps(RELEASED_ON ? 'On the dev site' : 'Before the release', [
    [`Open ${a(PIC.url, url(PIC.url))}.`, `The picture in section 01, ${n(PIC.width)} by ${n(PIC.height)}.`],
    [`Open ${a(DEV, url(DEV))}, then view the page’s source (on a computer, Ctrl+U or Command+Option+U) and look for <code>og:image</code>.`, `The eleven tags sit near the top, with ${url(P.images[0])} as the picture.`],
    [`Do the same on ${a(`${DEV}group-comparison/`, 'the Group comparison page')}.`, `Its own title, ${q(D[1].dev.tags['og:title'])}, and its own address.`]
  ])}
  ${steps(RELEASED_ON ? 'On the released site' : 'After the release', [
    [`Open ${a(named.url, url(named.url))}.`, 'The same picture, now from the released site.'],
    [`Paste ${a(ROOT, url(ROOT))} into a chat with yourself, or into a post you do not send.`, 'The app should show the picture, the title and the description.'],
    ['Try a deeper page, such as the Group comparison’s.', 'The same picture, with that page’s own title and description.']
  ])}
  <div class="note decided">
    <div class="lbl">Apps keep old previews</div>
    <p>Chat and social apps cache what they read for a link. An address shared before the release may keep its old, bare look for a while. A page address not shared before shows the new look first.</p>
  </div>
</section>

<div class="cut"><span>06 <em>/ what did not change</em></span></div>
<section id="same">
  <div class="hd"><h2>The charts are unchanged</h2></div>
  <p class="what">The release notes say no chart, setting or number changed${cite(NOTES, 'NEWS.md')}. The capture opened the Group comparison’s live demo on both sites and compared what it drew. R was not started.</p>
  <table class="reads">
    <thead><tr><th>What was read</th><th>Dev site beside the released site</th></tr></thead>
    <tbody>
      <tr><td>The chart as drawn</td><td data-h="Result">${S.samePixels ? `The same, pixel for pixel: the two stills of the page below its header (${n(c.stills['chart-dev.png'].width)} by ${n(c.stills['chart-dev.png'].height)}) were the same bytes` : 'The stills differ; see the folder’s capture.json'}</td></tr>
      <tr><td>The page’s words</td><td data-h="Result">The same, but for the version it names${S.devPhrase[0] && !S.devPhrase[1] ? ': the dev site says “0.4.1 with development changes”, the released site “0.4.1”' : ''}</td></tr>
      <tr><td>The chart bundle, <code>${esc(S.dev.bundle)}</code></td><td data-h="Result">${S.sameBundle ? 'The same bytes' : (moved ? `The same file as the released <code>${esc(S.released.bundle)}</code> but for the version it names: ${n(S.bytes[0])} bytes beside ${n(S.bytes[1])}` : `The same file but for its development flag${S.dev.bundle !== S.released.bundle ? ' and version' : ''}: ${n(S.bytes[0])} bytes beside ${n(S.bytes[1])}`)}</td></tr>
    </tbody>
  </table>
  ${solo('chart-dev.png', 'The Group comparison, dev site', 'The bio.viz Group comparison live demo: controls on the left, and a tile for each of twelve biomarkers with a line per arm across the visits.', `The same still was taken on the released site; its bytes matched this one, so it is not shown twice.`)}
  <ul class="list">
    ${S.sameBundle ? '' : moved ? `<li>The capture set the version and the development flag aside and found the two bundles the same. Neither page said “with development changes”: the release bundle is built with the flag off, as v0.4.1’s was. Between the two releases <code>dev</code> carried it turned on${cite(`${BV}/pull/145`, 'bio.viz #145')}.</li>` : `<li>The one-line difference in the bundle is its development flag, which makes a chart name itself “with development changes”. It was turned on again on <code>dev</code> on 27 November, after v0.4.1 was released${cite(`${BV}/pull/145`, 'bio.viz #145')}, not by this change, which touched no file under <code>dist/</code>. The released v0.4.1 bundle has it off.</li>`}
    <li>The other five charts and the settings were not compared here. The repository’s own tests run on every change; this page ran none.</li>
  </ul>
</section>

<div class="cut"><span>07 <em>/ what this page did not check</em></span></div>
<section id="limits">
  <div class="hd"><h2>What this page did not check</h2></div>
  <div class="note">
    <div class="lbl">Not checked</div>
    <ul>
      <li>No real chat or social app was tried, and no app’s link-preview checker was used. Section 04 is a drawing, not a capture.</li>
      <li>The released site with the tags: ${notYet ? 'it is not published until the release.' : 'read as it stood at capture.'} The capture can be taken again after it.</li>
      <li>Pages no link leads to, and files that are not pages.</li>
      <li>How each app cuts a long title or description, or crops the picture.</li>
      <li>Any browser but Chromium, and a phone, for the site itself.</li>
      <li>Charts other than the Group comparison, and anything that needs R.</li>
    </ul>
  </div>
</section>

<div class="cut"><span>08 <em>/ where to check it</em></span></div>
<section>
  <div class="close">
    <div>
      <h3>The release</h3>
      <ul>
        <li>The ${a(NOTES, 'release notes')}, section v0.4.2${moved ? ', headed “(Upcoming)” on <code>dev</code> until the release.' : ', still headed v0.4.1.9000 (Upcoming) on <code>dev</code> when this was captured.'}</li>
        <li>The change: a link to the site shows a picture${cite(ISSUE, 'bio.viz #147')}${cite(PULL, 'pull request #148')}.</li>
      </ul>
    </div>
    <div>
      <h3>Beside it</h3>
      <ul>
        <li>${a('../biomarker-v0.4-demo/', 'The bio.viz and gsm.bio v0.4.0 demo page')}, which still describes every chart.</li>
        <li>The ${a(DEV, 'dev site')} and the ${a(ROOT, 'released site')}.</li>
      </ul>
    </div>
  </div>
</section>

<footer>
  <p>Data: the Group comparison draws bio.viz’s synthetic study, 200 made-up participants. No real participant appears on this page.</p>
  <p>Captured with Playwright, ${esc(c.site.browser)}, headless, on ${esc(date)} at ${esc(time)} Eastern${RELEASED_ON ? ', before the release,' : ''} from bio.viz’s dev site (built from ${esc(devCommit)}, header ${q(devVersion)}) and its released site (commit ${esc(rootCommit)}, header ${q(rootVersion)}). Every address, tag, count and size quoted from the sites was read by the script, and ${held} checks held them. How it was made, and how to take it again: ${a(HERE, 'this page’s folder')}.</p>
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
console.log(`Wrote index.html: ${held} checks held, ${Object.keys(c.stills).length} stills, description ${DESCRIPTION.length} characters${RELEASED_ON ? `, released ${RELEASED_ON}` : ', release candidate'}.`);
