// Writes index.html for the safety.viz v1.14.0 demo page from capture.json,
// which capture.cjs wrote. The addresses, counts, times and names the page
// quotes from the sites and the repository come from capture.json; the few
// things it states that the capture does not read are named in this folder's
// README.
//
//   node build.cjs [dir]        default: the folder this file is in
//
//   RELEASED_ON="29 November 2026" node build.cjs
//       after the release: the page says released, with that date, and gains
//       the section "After the release" from capture-released.json, which
//       capture-released.cjs wrote from the released site. Every sentence that
//       reports the first capture says it was read before the release. It stops
//       if capture-released.json is missing.
//
//   Without RELEASED_ON it writes the release candidate's page, as before.
//
// It stops when a check in either capture did not hold, when a still is missing,
// or when the page would carry a script, a local address or an outside asset.
const fs = require('node:fs');
const path = require('node:path');

const dir = process.argv[2] || __dirname;
const c = JSON.parse(fs.readFileSync(path.join(dir, 'capture.json'), 'utf8'));
const failed = Object.entries(c.checks).filter(([, v]) => !v.pass);
if (failed.length) throw new Error(`capture.json has checks that did not hold: ${failed.map(([n]) => n).join('; ')}`);
const held = Object.keys(c.checks).length;
for (const f of Object.keys(c.stills)) if (!fs.existsSync(path.join(dir, 'media', f))) throw new Error(`missing still: ${f}`);

// The second capture, of the released site after the release.
const RELEASED_ON = process.env.RELEASED_ON || '';
let r2 = null;
let held2 = 0;
if (RELEASED_ON) {
  const p2 = path.join(dir, 'capture-released.json');
  if (!fs.existsSync(p2)) throw new Error('RELEASED_ON is set but capture-released.json is missing: run capture-released.cjs first');
  r2 = JSON.parse(fs.readFileSync(p2, 'utf8'));
  const failed2 = Object.entries(r2.checks).filter(([, v]) => !v.pass);
  if (failed2.length) throw new Error(`capture-released.json has checks that did not hold: ${failed2.map(([n]) => n).join('; ')}`);
  held2 = Object.keys(r2.checks).length;
  for (const f of Object.keys(r2.stills)) if (!fs.existsSync(path.join(dir, 'media', f))) throw new Error(`missing still: ${f}`);
}
const stills = { ...c.stills, ...(r2 ? r2.stills : {}) };

// ---------------------------------------------------------------- addresses
const SV = 'https://github.com/jwildfire/safety.viz';
const STV = 'https://github.com/jwildfire/study.viz';
const HUB = 'https://github.com/jwildfire/obot.roadmap';
const STV_SITE = 'https://jwildfire.github.io/study.viz/';
const DEV = c.site.base;
const ROOT = c.site.released;
const HERE = `${HUB}/tree/main/reports/sv-v1.14.0-demo`;
const svIssue = (n) => `${SV}/issues/${n}`;
const svPull = (n) => `${SV}/pull/${n}`;

// ---------------------------------------------------------------- words
const esc = (t) => String(t).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
const q = (t) => `“${esc(t)}”`;
const a = (href, text) => `<a href="${href}">${text}</a>`;
const cite = (href, text) => ` (${a(href, text)})`;
const n = (v) => Number(v).toLocaleString('en-US');
const short = (sha) => (sha ? sha.slice(0, 8) : 'unknown');
const when = new Date(c.site.captured);
const date = when.toLocaleDateString('en-GB', { day: 'numeric', month: 'long', year: 'numeric', timeZone: 'America/New_York' });
const time = when.toLocaleTimeString('en-US', { hour: 'numeric', minute: '2-digit', timeZone: 'America/New_York' });
const url = (u) => esc(u.replace(/^https:\/\//, ''));
const ul = (items, cls = 'list') => `<ul class="${cls}">${items.filter(Boolean).map((i) => `<li>${i}</li>`).join('')}</ul>`;
const steps = (items) =>
  `<div class="note try"><div class="lbl">Try it</div><ol class="steps">${items.map(([d, s]) => `<li><span class="do">${d}</span><span class="see">${s}</span></li>`).join('')}</ol></div>`;

function shot(st, alt) {
  const marks = st.markers.map((m, i) => `<span class="mk" style="left:${m.left}%;top:${m.top}%" aria-hidden="true">${i + 1}</span>`).join('');
  return `<a class="frame" href="media/${st.file}"><img src="media/${st.file}" width="${st.width}" height="${st.height}" alt="${esc(alt)}" loading="lazy">${marks}</a>`;
}
const legendList = (st, legend) => {
  if (st.markers.length !== legend.length) throw new Error(`${st.file}: ${st.markers.length} markers, ${legend.length} legend lines`);
  return legend.length ? `<ol class="legend">${legend.map((l) => `<li>${l}</li>`).join('')}</ol>` : '';
};
function solo(file, label, alt, legend, caption) {
  const st = stills[file];
  return `<figure class="solo wide"><div class="lbl now">${esc(label)}</div>${shot(st, alt)}${legendList(st, legend)}</figure>
<p class="cap">${caption}</p>`;
}

// ---------------------------------------------------------------- what was read
const F = c.forward;
const G = c.gallery;
const CH = c.chart;
const D = c.domains;
const K = c.check;
const CL = c.clone;
const devCommit = c.site.devCommit;
const before = K.before.map((r) => r.wall);
const after = K.after;
const secs = K.before.map((r) => r.wallSeconds);
const lo = Math.round(Math.min(...secs) / 60);
const hi = Math.round(Math.max(...secs) / 60);
const afterMin = Math.round(Math.max(...after.map((r) => r.wallSeconds)) / 60);
const bioSection = D.released.sections.find((s) => /bio\.viz/i.test(s));
if (!bioSection) throw new Error('the released Domains page has no bio.viz section to name');

const css = fs.readFileSync(path.join(dir, 'page.css'), 'utf8');

const DESCRIPTION = `What changes for a reader in safety.viz v1.14.0, which removes the demo app: old demo links land on study.viz with the part after # kept, chart pages and bundle unchanged, the Domains page lists 13 charts, and the required check takes under half the time.`;
if (DESCRIPTION.length < 40 || DESCRIPTION.length > 260) throw new Error(`description is ${DESCRIPTION.length} characters`);

const STATUS_WORD = RELEASED_ON ? `Released ${esc(RELEASED_ON)}` : 'Release candidate';

// After the release: what the second capture read, and when.
const et = (iso) => {
  const d = new Date(iso);
  return {
    date: d.toLocaleDateString('en-GB', { day: 'numeric', month: 'long', year: 'numeric', timeZone: 'America/New_York' }),
    time: d.toLocaleTimeString('en-US', { hour: 'numeric', minute: '2-digit', timeZone: 'America/New_York' })
  };
};
const at2 = r2 ? et(r2.site.captured) : null;
const pub = r2 ? et(r2.release.published) : null;
const REL_NOTES = r2 ? r2.release.url : `${SV}/blob/dev/NEWS.md`;

const STANDS = RELEASED_ON
  ? `safety.viz v1.14.0 was released on ${esc(RELEASED_ON)}, on @jwildfire’s approval of its release candidate${cite(svPull(453), 'pull request #453')}. The release was published at ${esc(pub.time)} Eastern.`
  : `safety.viz v1.14.0 is a release candidate. It is not released until @jwildfire approves the candidate.`;
const CAPTURES = RELEASED_ON
  ? `The section “After the release” was read from the released site, ${a(ROOT, url(ROOT))}, at ${esc(at2.time)} Eastern, after the release. Everything else on this page was captured at ${esc(time)} Eastern, before the release, from safety.viz’s dev site, ${a(DEV, url(DEV))}, published from commit ${esc(devCommit)}, which holds the removal (16cf9c2f) and the enroll spelling task after it. When it was captured, the released site was still v1.13.0 (commit ${esc(c.site.rootCommit)}) and still served the demo app at <code>demo/</code>. It now serves v1.14.0 (commit ${esc(r2.site.rootCommit)}), and its <code>demo/</code> forwards to study.viz.`
  : `Every capture here is of safety.viz’s dev site, ${a(DEV, url(DEV))}, published from commit ${esc(devCommit)}, which holds the removal (16cf9c2f) and the enroll spelling task after it. The released site, ${a(ROOT, url(ROOT))}, is still v1.13.0 (commit ${esc(c.site.rootCommit)}) and still serves the demo app at <code>demo/</code>. It forwards only once v1.14.0 is published.`;
const HEADER = RELEASED_ON
  ? `When it was captured, the dev site’s header read ${q(G.dev.version)}: it is built from <code>dev</code> before the version moves. The released site’s header now reads ${q(r2.home.version)}.`
  : `The dev site’s header reads ${q(G.dev.version)}: it is built from <code>dev</code> before the version moves. The release candidate’s build names 1.14.0.`;

// Section numbers: "After the release" comes second once the page says released.
const SEC = RELEASED_ON
  ? { forward: '01', after: '02', same: '03', domains: '04', developer: '05', limits: '06', close: '07' }
  : { forward: '01', same: '02', domains: '03', developer: '04', limits: '05', close: '06' };

const rows = (tries) =>
  tries.map((t) => `<tr><td><code>${url(t.from)}</code></td><td data-h="Landed on"><code>${url(t.landed)}</code></td></tr>`).join('');
const tryRows = rows(F.tries);

const AFTER = r2
  ? `<div class="cut"><span>${SEC.after} <em>/ after the release</em></span></div>
<section id="after">
  <div class="hd"><h2>After the release</h2></div>
  <p class="what">On ${esc(at2.date)} at ${esc(at2.time)} Eastern, after the release was published at ${esc(pub.time)}, a second capture read the released site, ${a(ROOT, url(ROOT))}. It was last published from commit ${esc(r2.site.rootCommit)}, the commit tagged v1.14.0. Every old demo address tried there landed on study.viz, with the part after <code>?</code> and <code>#</code> kept.</p>
  <table class="reads">
    <thead><tr><th>Opened, on the released site</th><th>Landed on</th></tr></thead>
    <tbody>${rows(r2.forward.tries)}</tbody>
  </table>
  ${solo('landed-rbqm-released.png', 'Where demo/#rbqm lands, released site', 'study.viz’s demo app open on its RBQM tab, with the header reading study.viz and the tabs Overview, Labs and vitals, ECG, Adverse events, Biomarkers and RBQM.', [`The RBQM tab, open: the browser tab reads ${q(r2.forward.landed.title)}.`], `Opened at ${a(`${ROOT}demo/#rbqm`, url(`${ROOT}demo/#rbqm`))}; the browser ended at ${a(r2.forward.landed.url, url(r2.forward.landed.url))}.`)}
  <dl class="words">
    <dt>With scripts off</dt><dd><code>${url(r2.forward.noScript.from)}</code> landed on <code>${url(r2.forward.noScript.landed)}</code>, study.viz’s first page, as on the dev site.</dd>
    <dt>The home page</dt><dd>Its header reads ${q(r2.home.version)}. It links ${n(r2.home.chartPages)} chart pages, one per card. Its Demo app link opens ${a(r2.home.demoLink, url(r2.home.demoLink))}.</dd>
    <dt>The Domains page</dt><dd>It says the four tables feed all ${esc(r2.domains.feeds)} charts, with ${n(r2.domains.rows)} rows under “What each chart needs” and no bio.viz section.</dd>
    <dt>The chart bundle</dt><dd><code>dist/safety.viz-1.14.0/safety.viz.js</code> as the released site serves it, the same file at the tag v1.14.0, and <code>dist/safety.viz-1.13.0/safety.viz.js</code> at the tag v1.13.0 have the same SHA-256 checksum, beginning <code>${esc(r2.bundle.served.sha256.slice(0, 16))}</code>. The bytes are unchanged.</dd>
    <dt>The release</dt><dd>The tag v1.14.0 is on commit ${esc(short(r2.release.commit))}. The release, named ${q(r2.release.name)}, was published on ${esc(pub.date)} at ${esc(pub.time)} Eastern${cite(r2.release.url, 'release page')}.</dd>
  </dl>
  <p class="cap">${held2} checks held these. This capture did not read the gallery’s words or any chart page again.</p>
</section>
`
  : '';

const html = `<!doctype html>
<html lang="en"><head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>safety.viz v1.14.0 — annotated demo</title>
<meta name="description" content="${esc(DESCRIPTION)}">
<style>
${css}
</style>
</head><body>
<div class="wrap">

<header class="mast">
  <div class="eyebrow"><span>safety.viz</span><span class="dot"></span><span>v1.14.0</span><span class="dot"></span><span id="status-word">${STATUS_WORD}</span><span class="dot"></span><span>Annotated demo</span></div>
  <h1>safety.viz <span class="v">v1.14.0</span>: the demo app moves out, the charts stay</h1>
  <p class="lede">The demo app has left safety.viz. It lives on as ${a(STV_SITE, 'study.viz')}, in ${a(STV, 'its own repository')}. This release adds no feature. This page shows what a reader, a page author and a chart developer will notice: where old links now go, what did not change, and what got smaller.</p>
  <div class="facts">${
    RELEASED_ON
      ? `<span>Captured ${esc(date)}, ${esc(time)} and ${esc(at2.time)} Eastern</span><span>Dev site at ${esc(devCommit)}, released site at ${esc(r2.site.rootCommit)}</span><span>${held} and ${held2} checks held</span>`
      : `<span>Captured ${esc(date)}, ${esc(time)} Eastern</span><span>Dev site at ${esc(devCommit)}</span><span>${held} of ${held} checks held</span>`
  }<span>1,400 by 900 window, light theme</span></div>

  <div class="note">
    <div class="lbl">Where it stands</div>
    <ul>
      <li id="rc-links">${STANDS}</li>
      <li>${CAPTURES}</li>
      <li>${HEADER}</li>
      <li>Nothing here is qualified or validated. The charts carry their own status labels, unchanged.</li>
    </ul>
  </div>

  <div class="note">
    <div class="lbl">In short</div>
    <ul>
      <li>An old link to the demo, such as <code>demo/#rbqm</code>, lands on study.viz with the part after <code>?</code> and <code>#</code> kept.</li>
      ${
        RELEASED_ON
          ? `<li>Before the release, the gallery and the Safety Histogram’s page on the dev site read the same as on the released v1.13.0 site${G.wordDiffs.length ? ', but for one word spelled anew' : ''}. The chart bundle v1.14.0 serves is byte for byte the one tagged v1.13.0.</li>`
          : `<li>The gallery and the Safety Histogram’s page read the same as on the released site${G.wordDiffs.length ? ', but for one word spelled anew' : ''}, and the chart bundle is byte for byte the one tagged v1.13.0.</li>`
      }
      <li>The Domains page lists ${esc(D.dev.feeds)} charts, where it listed ${esc(D.released.feeds)}: bio.viz’s five are no longer there.</li>
      <li>For a developer: ${n(CL.gone)} files and ${n(CL.scriptsGone.length)} npm scripts are gone, and the required check took ${esc(after[0].wall)} and ${esc(after[1].wall)}, where it took ${esc(before.join(', '))} before.</li>
    </ul>
  </div>

  <div class="note">
    <div class="lbl">What to look at</div>
    <ol>
      <li>Open ${a(`${RELEASED_ON ? ROOT : DEV}demo/#rbqm`, url(`${RELEASED_ON ? ROOT : DEV}demo/#rbqm`))} and read the address you end on.</li>
      <li>Open the ${a(`${RELEASED_ON ? ROOT : DEV}domains/`, 'Domains page')} and read how many charts it says the four tables feed.</li>
      <li>Read section ${Number(SEC.developer)} if you work on safety.viz’s code.</li>
    </ol>
  </div>
</header>

<nav class="toc" aria-label="Contents">
  <a href="#forward"><span class="ref">${SEC.forward}</span><span class="t">Old links land on study.viz</span><span class="s">With # and ? kept</span></a>
  ${RELEASED_ON ? `<a href="#after"><span class="ref">${SEC.after}</span><span class="t">After the release</span><span class="s">The released site, read again</span></a>` : ''}
  <a href="#same"><span class="ref">${SEC.same}</span><span class="t">The charts are unchanged</span><span class="s">Gallery, chart page, bundle</span></a>
  <a href="#domains"><span class="ref">${SEC.domains}</span><span class="t">The Domains page</span><span class="s">${esc(D.dev.feeds)} charts, not ${esc(D.released.feeds)}</span></a>
  <a href="#developer"><span class="ref">${SEC.developer}</span><span class="t">For a developer</span><span class="s">A smaller clone, a faster check</span></a>
  <a href="#limits"><span class="ref">${SEC.limits}</span><span class="t">Limits</span><span class="s">Known, and not checked</span></a>
</nav>

<div class="cut"><span>${SEC.forward} <em>/ old links land on study.viz</em></span></div>
<section id="forward">
  <div class="hd"><h2>An old demo link lands on study.viz</h2></div>
  <p class="what">The talk’s QR code, past reports and old notes link the demo at safety.viz’s <code>demo/</code>. That address now holds a small page that sends the reader on to study.viz at once, keeping the part of the address after <code>?</code> and <code>#</code>, so <code>#rbqm</code> still opens the RBQM tab.</p>
  <table class="reads">
    <thead><tr><th>Opened, on the dev site</th><th>Landed on</th></tr></thead>
    <tbody>${tryRows}</tbody>
  </table>
  ${solo('landed-rbqm.png', RELEASED_ON ? 'Where demo/#rbqm lands, dev site' : 'Where demo/#rbqm lands','study.viz’s demo app open on its RBQM tab, with the header reading study.viz and the tabs Overview, Labs and vitals, ECG, Adverse events, Biomarkers and RBQM.', [`The RBQM tab, open: the browser tab reads ${q(F.landed.title)}.`], `Opened at ${a(`${DEV}demo/#rbqm`, url(`${DEV}demo/#rbqm`))}; the browser ended at ${a(F.landed.url, url(F.landed.url))}.`)}
  <dl class="words">
    <dt>The page at <code>demo/</code></dt><dd>Titled ${q(F.page.title)}, with one sentence, ${q(F.page.sentence)}, and the link. A reader sees it only if the browser stops there.</dd>
    <dt>With scripts off</dt><dd>The page falls back to a plain refresh, which cannot keep <code>#</code>: <code>${url(F.noScript.from)}</code> landed on <code>${url(F.noScript.landed)}</code>, study.viz’s first page.</dd>
    ${
      RELEASED_ON
        ? `<dt>The released site</dt><dd>Before the release it did not forward. When this was captured, <code>${url(F.released.from)}</code> stayed where it was, the v1.13.0 demo app, titled ${q(F.released.title)}. Since the release it forwards: see ${a('#after', 'After the release')}.</dd>
    <dt>The Demo app link</dt><dd>When this was captured, the dev site’s header link opened ${a(G.dev.demoLink, url(G.dev.demoLink))} and the released site’s link still opened <code>${url(G.released.demoLink)}</code>. Since the release it opens study.viz too.</dd>`
        : `<dt>The released site</dt><dd>Not yet. <code>${url(F.released.from)}</code> stayed where it was, the v1.13.0 demo app, titled ${q(F.released.title)}. It forwards once v1.14.0 is published.</dd>
    <dt>The Demo app link</dt><dd>In the docs site’s header it now opens ${a(G.dev.demoLink, url(G.dev.demoLink))}. On the released site it still opens <code>${url(G.released.demoLink)}</code>.</dd>`
    }
  </dl>
  ${steps([
    [`Open ${a(`${DEV}demo/#rbqm`, url(`${DEV}demo/#rbqm`))}.`, `The address ends as ${url(`${STV_SITE}#rbqm`)}, on the RBQM tab.`],
    [`${RELEASED_ON ? 'Open' : 'After the release, open'} ${a(`${ROOT}demo/#rbqm`, url(`${ROOT}demo/#rbqm`))}.`, 'The same, from the released site.']
  ])}
</section>

${AFTER}
<div class="cut"><span>${SEC.same} <em>/ the charts are unchanged</em></span></div>
<section id="same">
  <div class="hd"><h2>The charts and their pages are unchanged</h2></div>
  <p class="what">${
    RELEASED_ON
      ? 'The first capture, before the release, read the gallery and the Safety Histogram’s page on the dev site and on the released site, then v1.13.0, and fetched the chart bundle each one loads.'
      : 'The capture read the gallery and the Safety Histogram’s page on the dev site and on the released site, and fetched the chart bundle each one loads.'
  }</p>
  <table class="reads">
    <thead><tr><th>What was read</th><th>${RELEASED_ON ? 'Dev site beside the released v1.13.0 site' : 'Dev site beside the released site'}</th></tr></thead>
    <tbody>
      <tr><td>The gallery’s cards</td><td data-h="Result">The same ${n(G.dev.cards.length)} cards, in the same order</td></tr>
      <tr><td>The gallery’s words</td><td data-h="Result">${G.wordDiffs.length ? `The same, but for ${G.wordDiffs.map((d) => `${q(d.released)} now spelled ${q(d.dev)}`).join(', ')}${cite(svIssue(450), 'safety.viz #450')}` : 'The same'}</td></tr>
      <tr><td>The Safety Histogram page’s words</td><td data-h="Result">The same; the chart draws</td></tr>
      <tr><td>The chart bundle each page loads</td><td data-h="Result">The same bytes, and the same as the file tagged v1.13.0</td></tr>
    </tbody>
  </table>
  ${solo('gallery-dev.png', 'The gallery, dev site', 'The safety.viz docs gallery: the header with a Demo app link, then cards for the Safety Histogram, Safety Outlier Explorer and Safety Results Over Time.', ['The Demo app link, which now opens study.viz.', RELEASED_ON ? 'The chart cards, as on the released v1.13.0 site.' : 'The chart cards, as on the released site.'], G.wordDiffs.length ? `Beside the spelling of enroll, the only change${RELEASED_ON ? ' from v1.13.0' : ''} on the page is where the Demo app link goes.` : `The only change${RELEASED_ON ? ' from v1.13.0' : ''} on the page is where the Demo app link goes.`)}
  ${solo('histogram-dev.png', 'A chart page, dev site', 'The Safety Histogram’s page: its controls on the left and one histogram per measure.', [], `${RELEASED_ON ? 'On the dev site it loaded' : 'It loads'} <code>${esc(CH.dev.bundle.replace(DEV, ''))}</code>. In the release that folder is named <code>dist/safety.viz-1.14.0/</code>, with the same four files byte for byte.${RELEASED_ON ? ' After the release, the second capture checked one of them, <code>safety.viz.js</code>, as served.' : ''}`)}
  ${steps([
    RELEASED_ON
      ? [`Open ${a(`${ROOT}histogram/`, 'the Safety Histogram on the released site')}.`, 'It should read and draw as in the still above. This page did not read it again after the release.']
      : [`Open ${a(`${DEV}histogram/`, 'the Safety Histogram on the dev site')} and ${a(`${ROOT}histogram/`, 'on the released site')}.`, 'The two pages read and draw the same.']
  ])}
</section>

<div class="cut"><span>${SEC.domains} <em>/ the domains page</em></span></div>
<section id="domains">
  <div class="hd"><h2>The Domains page lists safety.viz’s ${esc(D.dev.feeds)} charts</h2></div>
  <p class="what">The Domains page says which of the four standard tables each chart reads. It used to list bio.viz’s five biomarker charts too, from the copy of bio.viz the demo app carried. With the app gone, they are not listed; study.viz’s site, where both libraries sit together, ${RELEASED_ON ? 'had no such page when this was captured' : 'has no such page yet'}${cite(`${STV}/issues/37`, 'study.viz #37')}.</p>
  ${solo('domains-dev.png', RELEASED_ON ? 'Dev site, before the release' : 'Dev site', `The Domains page on the dev site: the four tables feed all ${D.dev.feeds} charts.`, [], `${q(`feeds all ${D.dev.feeds} charts`)}, and ${n(D.dev.rows)} rows under “What each chart needs”.`)}
  ${solo('domains-released.png', RELEASED_ON ? 'Released site, still v1.13.0, before the release' : 'Released site, v1.13.0', `The Domains page on the released site${RELEASED_ON ? ' while it was v1.13.0' : ''}: the four tables feed all ${D.released.feeds} charts.`, [], `${q(`feeds all ${D.released.feeds} charts`)}, ${n(D.released.rows)} rows, and a section ${q(bioSection)} that the dev site does not have.`)}
  <p class="cap">The Patient Journey Explorer, safety.viz’s 14th chart, is a Prototype and was not listed on either.${RELEASED_ON ? ` After the release, the released site’s Domains page says ${q(`feeds all ${r2.domains.feeds} charts`)}, as the dev site did.` : ''}</p>
</section>

<div class="cut"><span>${SEC.developer} <em>/ for a developer</em></span></div>
<section id="developer">
  <div class="hd"><h2>A smaller clone and a faster check</h2></div>
  <p class="what">A clone of safety.viz now holds the charts, their pages and their tests. The required check, “Build, format, and test”, runs only those.</p>
  <table class="reads">
    <thead><tr><th>What was read</th><th>At the v1.13.0 tag</th><th>At the removal, ${esc(short(CL.dev.ref))}</th></tr></thead>
    <tbody>
      <tr><td>Files in the repository</td><td data-h="v1.13.0">${n(CL.tag.files)}</td><td data-h="Now">${n(CL.dev.files)}: ${n(CL.gone)} gone, ${n(CL.added)} new</td></tr>
      <tr><td>Files under <code>src/app/</code></td><td data-h="v1.13.0">${n(CL.tag.srcApp)}</td><td data-h="Now">${n(CL.dev.srcApp)}</td></tr>
      <tr><td>Copied libraries under <code>site/vendor/</code></td><td data-h="v1.13.0">${n(CL.tag.vendor)} files</td><td data-h="Now">${n(CL.dev.vendor)}</td></tr>
      <tr><td>npm scripts</td><td data-h="v1.13.0">${n(CL.scriptsKept.length + CL.scriptsGone.length)}</td><td data-h="Now">${n(CL.scriptsKept.length)}</td></tr>
      <tr><td>Jobs in the required check</td><td data-h="v1.13.0">${n(K.before[0].jobs.length)}</td><td data-h="Now">${n(after[0].jobs.length)}: ${esc(after[0].jobs.join(', '))}</td></tr>
    </tbody>
  </table>
  <p class="cap">The npm scripts removed: ${CL.scriptsGone.map((s) => `<code>${esc(s)}</code>`).join(', ')}. To run the demo app on your own machine, use study.viz’s <code>npm run demo</code>.</p>
  <table class="reads">
    <thead><tr><th>Run of the required check</th><th>Commit</th><th>Wall-clock time</th></tr></thead>
    <tbody>
      ${K.before.map((r) => `<tr><td>${a(r.url, `Before: push to ${esc(r.branch)}`)}</td><td data-h="Commit">${esc(short(r.sha))}</td><td data-h="Time">${esc(r.wall)}</td></tr>`).join('\n      ')}
      <tr><td>${a(after[0].url, 'After: the removal’s pull request')}</td><td data-h="Commit">${esc(short(after[0].sha))}</td><td data-h="Time">${esc(after[0].wall)}</td></tr>
      <tr><td>${a(after[1].url, 'After: its merge, pushed to dev')}</td><td data-h="Commit">${esc(short(after[1].sha))}</td><td data-h="Time">${esc(after[1].wall)}</td></tr>
    </tbody>
  </table>
  <p class="cap">About ${lo} to ${hi} minutes before, about ${afterMin} after. Each time is from the run’s start to its last update, read from GitHub. The job that started real R went with the app, since no test left needs R.</p>
</section>

<div class="cut"><span>${SEC.limits} <em>/ limits</em></span></div>
<section id="limits">
  <div class="hd"><h2>Limits</h2></div>
  <div class="note found">
    <div class="lbl">Known, and not fixed</div>
    <ul>
      <li>bio.viz’s charts lost their listing on the Domains page; the follow-up is study.viz’s${cite(`${STV}/issues/37`, 'study.viz #37')}.</li>
      <li>A Prototype chart’s label still says ${q('Not in the demo app.')}: the words are in the chart bundle, which this release leaves byte for byte as it was. They change with the shared chart parts${cite(`${HUB}/issues/442`, 'roadmap #442')}.</li>
      <li>The R package gsm.safety still carries bundle 1.12.0. Its weekly check against safety.viz’s latest release fails until it copies a newer one, in its own repository.</li>
    </ul>
  </div>
  <div class="note">
    <div class="lbl">Not checked on this page</div>
    <ul>
      ${
        RELEASED_ON
          ? `<li>After the release, the released site’s gallery words and chart pages: the second capture read only its old demo addresses, its home page’s version, cards and Demo app link, its Domains page and one bundle file.</li>
      <li>The dev site after the release: it was not read again.</li>
      <li>With scripts off, any address but <code>demo/#rbqm</code>, on either site.</li>`
          : `<li>The forwarding on the released site: it is not published until the release. Taken again from ${a(ROOT, url(ROOT))} after it.</li>`
      }
      <li>Any browser but Chromium, and a phone.</li>
      <li>Chart pages other than the Safety Histogram’s, which were not read here. The release’s browser tests open each one.</li>
      <li>The tests. This page ran none; they run in the repository’s required check.</li>
    </ul>
  </div>
</section>

<div class="cut"><span>${SEC.close} <em>/ where to check it</em></span></div>
<section>
  <div class="close">
    <div>
      <h3>The release</h3>
      <ul>
        ${
          RELEASED_ON
            ? `<li>The ${a(REL_NOTES, 'release notes')}, on the v1.14.0 release page.</li>
        <li>The release candidate, approved and merged${cite(svPull(453), 'pull request #453')}.</li>`
            : `<li>The ${a(REL_NOTES, 'release notes')}, section v1.14.0.</li>`
        }
        <li>The requirement it answers, safety.viz lets go of the app${cite(`${HUB}/issues/441`, 'roadmap #441')}.</li>
        <li>The forwarding pages${cite(svIssue(437), 'safety.viz #437')}${cite(svPull(443), 'pull request #443')}; the removal${cite(svIssue(438), 'safety.viz #438')}${cite(svPull(444), 'pull request #444')}; the release${cite(svIssue(439), 'safety.viz #439')}.</li>
      </ul>
    </div>
    <div>
      <h3>Beside it</h3>
      <ul>
        <li>${a(STV_SITE, 'study.viz')}, the demo app, and ${a('../study-viz-v0.1.0-demo/', 'its v0.1.0 demo page')}.</li>
        <li>${a('../sv-v1.13.0-demo/', 'The safety.viz v1.13.0 demo page')}: the app as it was in safety.viz.</li>
      </ul>
    </div>
  </div>
</section>

<footer>
  <p>Data: the chart pages draw the public, de-identified CDISC Pilot 01 study (pharmaverseadam). ${RELEASED_ON ? 'The RBQM tab in the two stills of where <code>demo/#rbqm</code> lands is' : 'The RBQM tab in the still is'} study.viz’s, before R is started, with no result drawn. No real participant appears on this page.</p>
  ${
    RELEASED_ON
      ? `<p>Captured with Playwright, ${esc(c.site.browser)}, headless, on ${esc(date)} at ${esc(time)} Eastern, before the release, from safety.viz’s dev site (published from ${esc(devCommit)}) and its released site, then v1.13.0 (${esc(c.site.rootCommit)}). Captured again with ${esc(r2.site.browser)} on ${esc(at2.date)} at ${esc(at2.time)} Eastern, after the release, from the released site, then v1.14.0 (${esc(r2.site.rootCommit)}). The run times, the files, the npm scripts and the release were read from GitHub’s public API with no sign-in. Every address, count and time quoted from the sites was read by the two scripts, and ${held} and ${held2} checks held them. How it was made, and how to take it again: ${a(HERE, 'this page’s folder')}.</p>`
      : `<p>Captured with Playwright, ${esc(c.site.browser)}, headless, on ${esc(date)} at ${esc(time)} Eastern, from safety.viz’s dev site (published from ${esc(devCommit)}) and its released site (v1.13.0, ${esc(c.site.rootCommit)}). The run times, the files and the npm scripts were read from GitHub’s public API with no sign-in. Every address, count and time quoted was read by the script, and ${held} checks held them. How it was made, and how to take it again: ${a(HERE, 'this page’s folder')}.</p>`
  }
  <hr>
  <p>This page was drafted by a Claude Code helper using Opus, for the oss.hq session to check.</p>
</footer>

</div>
</body></html>
`;
if (/<script/i.test(html)) throw new Error('the page must carry no script');
if (/127\.0\.0\.1|localhost|\/Users\//.test(html)) throw new Error('the page must carry no local address or path');
// No outside asset but its own stills: every src is under media/, no stylesheet
// or font is linked, and the CSS loads nothing.
const srcs = [...html.matchAll(/\ssrc="([^"]*)"/g)].map((m) => m[1]);
const outside = srcs.filter((s) => !/^media\/[\w.-]+\.png$/.test(s));
if (outside.length) throw new Error(`the page must load no outside asset: ${outside.join(', ')}`);
if (/<link\b|<iframe\b|@import|url\(/i.test(html)) throw new Error('the page must link no stylesheet, frame, font or image but its own stills');
fs.writeFileSync(path.join(dir, 'index.html'), html);
console.log(`Wrote index.html: ${held}${r2 ? ` and ${held2}` : ''} checks held, ${Object.keys(stills).length} stills, description ${DESCRIPTION.length} characters${RELEASED_ON ? `, released ${RELEASED_ON}` : ', release candidate'}.`);
