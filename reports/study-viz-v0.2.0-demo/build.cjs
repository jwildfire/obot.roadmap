// Writes index.html for the study.viz v0.2.0 demo page from capture.json, which
// capture.cjs wrote, and page.css. The labels, counts, names, versions and times
// the page quotes from the app and the repository come from capture.json; none
// is typed here by hand. The few things the page states that the capture does
// not read are named in this folder's README.
//
//   node build.cjs [dir]        default: the folder this file is in
//
//   RELEASED_ON="December 23, 2026" node build.cjs
//       after study.viz v0.2.0's release: the status word and the line under
//       "Where it stands" say released, with that date.
//
// It stops when a check in capture.json did not hold, when a still is missing,
// when the capture asked a host the page does not account for, or when the page
// would carry a script, a local address or an asset from outside media/.
const fs = require('node:fs');
const path = require('node:path');

const dir = process.argv[2] || __dirname;
const c = JSON.parse(fs.readFileSync(path.join(dir, 'capture.json'), 'utf8'));
const failed = Object.entries(c.checks).filter(([, v]) => !v.pass);
if (failed.length) throw new Error(`capture.json has checks that did not hold: ${failed.map(([n]) => n).join('; ')}`);
const held = Object.keys(c.checks).length;
for (const f of Object.keys(c.stills)) if (!fs.existsSync(path.join(dir, 'media', f))) throw new Error(`missing still: ${f}`);
const otherHosts = (c.site.hosts || []).filter((h) => !/r-wasm\.org$/.test(h) && h !== 'the app’s own host');
if (otherHosts.length) throw new Error(`the capture asked a host the page does not account for: ${otherHosts.join(', ')}`);

// ---------------------------------------------------------------- addresses
const STV = 'https://github.com/jwildfire/study.viz';
const SB = 'https://github.com/jwildfire/study.builder';
const SV = 'https://github.com/jwildfire/safety.viz';
const HUB = 'https://github.com/jwildfire/obot.roadmap';
const DEV_APP = 'https://jwildfire.github.io/study.viz/dev/';
const RELEASED_APP = 'https://jwildfire.github.io/study.viz/';
const RELEASED_ON = process.env.RELEASED_ON || '';
const HERE = `${HUB}/tree/main/reports/study-viz-v0.2.0-demo`;
const PREV = '../study-viz-v0.1.0-demo/';
const issue = (n) => `${STV}/issues/${n}`;

// ---------------------------------------------------------------- words
const esc = (t) => String(t).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
const q = (t) => `“${esc(t)}”`;
const a = (href, text) => `<a href="${href}">${text}</a>`;
const cite = (...ns) => ` (${ns.map((n) => (typeof n === 'number' ? a(issue(n), `study.viz #${n}`) : n)).join(', ')})`;
const n = (v) => Number(v).toLocaleString('en-US');
const secs = (v) => `${Math.round(Number(v))} seconds`;
const date = new Date(c.site.captured).toLocaleDateString('en-US', { day: 'numeric', month: 'long', year: 'numeric', timeZone: 'America/New_York' });
const short = (sha) => (sha ? sha.slice(0, 8) : 'unknown');
const key = (t) => `<span class="key">${esc(t)}</span>`;
const list = (items) => items.map(esc).join(', ');
const lower = (t) => (t ? t.charAt(0).toLowerCase() + t.slice(1) : '');

function shot(st, alt) {
  const marks = (st.markers || []).map((m, i) => `<span class="mk" style="left:${m.left}%;top:${m.top}%" aria-hidden="true">${i + 1}</span>`).join('');
  return `<a class="frame" href="media/${st.file}"><img src="media/${st.file}" width="${st.width}" height="${st.height}" alt="${esc(alt)}" loading="lazy">${marks}</a>`;
}
const legendList = (st, legend) => {
  if ((st.markers || []).length !== legend.length) throw new Error(`${st.file}: ${(st.markers || []).length} markers, ${legend.length} legend lines`);
  return legend.length ? `<ol class="legend">${legend.map((l) => `<li>${l}</li>`).join('')}</ol>` : '';
};
function solo(st, label, alt, legend, caption) {
  const cls = st.width >= 1100 ? 'solo wide' : 'solo own';
  return `<figure class="${cls}" style="--w:${st.width}px"><div class="lbl now">${esc(label)}</div>${shot(st, alt)}${legendList(st, legend)}</figure>
<p class="cap">${caption}</p>`;
}
/** Before and after, side by side on a wide window, stacked on a phone. */
const pair = (before, after) => `<div class="pair">
<figure><div class="lbl">${esc(before.label)}</div>${shot(before.still, before.alt)}${before.cap ? `<p class="cap">${before.cap}</p>` : ''}</figure>
<figure><div class="lbl now">${esc(after.label)}</div>${shot(after.still, after.alt)}${after.cap ? `<p class="cap">${after.cap}</p>` : ''}</figure>
</div>`;
const ul = (items, cls = 'list') => `<ul class="${cls}">${items.filter(Boolean).map((i) => `<li>${i}</li>`).join('')}</ul>`;
const UNTIL = RELEASED_ON ? '' : `<p class="cap">Until the release, these steps work at ${a(DEV_APP, 'the dev site')}; the released address still shows v${esc(c.site.beforeVersion || '0.1.0')}.</p>`;
const steps = (items) => `<div class="note try"><div class="lbl">Try it</div><ol class="steps">${items.map(([d, s]) => `<li><span class="do">${d}</span><span class="see">${s}</span></li>`).join('')}</ol>${UNTIL}</div>`;
const APP = a(RELEASED_APP, 'jwildfire.github.io/study.viz');

// ---------------------------------------------------------------- what was read
const HO = c.home;
const SH = c.share;
const ST = c.studies;
const AE = c.ae;
const RB = c.rbqm;
const BU = c.build;
const HE = c.held;
const BS = c.build_settings;
const V = HO.here.versions;
const BEFORE_V = HO.before.versions;
const beforeIsPrev = BEFORE_V.studyViz === '0.1.0';
const OF = `${esc(c.site.app_is)}, ${esc(c.site.branch)} at ${esc(short(c.site.commit))}`;
const sim = ST.here.menu.filter((i) => /simulated/i.test(i.kind));
const demo = ST.here.menu.filter((i) => /demo/i.test(i.kind));
const row = (name) => ST.here.rows.find((r) => r.name === name) || {};
const item = (name) => ST.here.menu.find((i) => i.name === name) || {};
const opened = ST.here.opened;
const enrolledOf = (name) => ((opened[name].tiles[0] || '').match(/([\d,]+) enrolled/) || [])[1];
const metric = (name) => RB.monitoring.metrics.find((m) => m.name === name) || {};
const NEW_METRICS = ['Query Rate', 'Delayed Query Resolution Rate', 'Delayed Data Entry Rate', 'Data Change Rate'];
const plainNew = RB.plain.metrics.filter((m) => NEW_METRICS.includes(m.name));
const plainRan = RB.plain.metrics.filter((m) => m.ran);
const LT = (layer) => (BU.layerTable || []).find((r) => r[0] === layer) || [];
const og = SH.og;
const host = og['og:url'].replace(/^https:\/\//, '').replace(/\/$/, '');
const tagLive = SH.tagged.status === 200;
const AEX = AE.here.explorer;
const AEB = AE.before.explorer;

const css = fs.readFileSync(path.join(dir, 'page.css'), 'utf8');

const DESCRIPTION = `What study.viz v0.2.0 adds, ${RELEASED_ON ? 'as released' : 'as a release candidate'}: adverse event rates that count everyone enrolled, twelve site metrics, SDTM and ADaM by pharmaverse, three more ready-made studies, and a link picture.`;
if (DESCRIPTION.length < 40 || DESCRIPTION.length > 260) throw new Error(`description is ${DESCRIPTION.length} characters`);

const STATUS_WORD = RELEASED_ON ? `Released ${esc(RELEASED_ON)}` : 'Release candidate';
const STANDS = RELEASED_ON
  ? `study.viz v0.2.0 was released on ${esc(RELEASED_ON)}, on @jwildfire’s approval of its release candidate. The stills on this page are of the dev site the candidate was cut from.`
  : `study.viz v0.2.0 is a release candidate. It is not released until @jwildfire approves it. The stills on this page are of the dev site the candidate is cut from; the “before” stills are of the released site, v${esc(BEFORE_V.studyViz)}.`;

const html = `<!doctype html>
<html lang="en"><head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>study.viz v0.2.0 — annotated demo</title>
<meta name="description" content="${esc(DESCRIPTION)}">
<style>
${css}
</style>
</head><body>
<div class="wrap">

<header class="mast">
  <div class="eyebrow"><span>study.viz</span><span class="dot"></span><span>v0.2.0</span><span class="dot"></span><span id="status-word">${STATUS_WORD}</span><span class="dot"></span><span>Annotated demo</span></div>
  <h1>study.viz <span class="v">v0.2.0</span>: what the second release adds</h1>
  <p class="lede">study.viz is a web app for reviewing a clinical study in the browser, in safety.viz’s charts. Its second release fixes adverse event rates on simulated studies, runs all twelve site metrics, builds SDTM and ADaM with pharmaverse packages when asked, and adds three ready-made studies. This page shows each change in the app itself.</p>
  <div class="facts"><span>Captured ${esc(date)}</span><span>${OF}</span><span>${held} of ${held} checks held</span><span>Chromium ${esc(c.site.chromium)}</span></div>

  <div class="note">
    <div class="lbl">Where it stands</div>
    <ul>
      <li id="rc-links">${STANDS}</li>
      <li>Until the release, the new app is at ${a(DEV_APP, 'jwildfire.github.io/study.viz/dev/')}. After it, at ${APP}.</li>
      <li>The footer of the dev site read ${q(V.line)} when captured.${V.studyViz === '0.2.0' ? '' : ' The app’s own number moves to 0.2.0 at the release.'} The page reads it, and no check depends on it.</li>
      <li>Every study on this page is either public data or simulated. No real participant appears.</li>
    </ul>
  </div>

  <div class="note">
    <div class="lbl">In short</div>
    <ul>
      <li>Adverse event rates on a simulated study count everyone enrolled. On PILOT-PROTOCOL the Adverse Event Explorer’s total went from ${n(AEB.total)} to ${n(AEX.total)}${cite(60)}.</li>
      <li>The RBQM tab lists ${n(RB.monitoring.metrics.length)} site metrics, up from 8. The four new ones measure data quality. On the new monitoring study all ${n(RB.monitoring.metrics.length)} run${cite(62, 61)}.</li>
      <li>Build a study can add SDTM and ADaM tables made by the pharmaverse packages sdtm.oak and admiral. Both are off unless you press them${cite(61)}.</li>
      <li>The study chip lists ${n(sim.length)} ready-made simulated studies, up from ${n(ST.beforeSimulated.length)}: OUTLIERS-P2, LARGE-P3 and PILOT-MONITORING are new${cite(56, 61)}.</li>
      <li>A link to the site shows a picture, and the header has a GitHub icon${cite(70, 68)}.</li>
    </ul>
  </div>

  <div class="note">
    <div class="lbl">What to look at first</div>
    <ol>
      <li>Open ${APP}, choose ${key('PILOT-PROTOCOL')} from the study chip, and open the Adverse Event Explorer. The total reads N=${n(AEX.total)}.</li>
      <li>Choose ${key('PILOT-MONITORING')}, open the ${key('RBQM')} tab and press ${key('Start R')}. Allow a few minutes.</li>
    </ol>
  </div>
</header>

<nav class="toc" aria-label="Contents">
  <a href="#ae"><span class="ref">01</span><span class="t">Adverse event rates</span><span class="s">Everyone enrolled is counted</span></a>
  <a href="#rbqm"><span class="ref">02</span><span class="t">Twelve site metrics</span><span class="s">And a study to run them on</span></a>
  <a href="#pharmaverse"><span class="ref">03</span><span class="t">SDTM and ADaM</span><span class="s">By sdtm.oak and admiral</span></a>
  <a href="#studies"><span class="ref">04</span><span class="t">More ready-made studies</span><span class="s">Six in the chip</span></a>
  <a href="#share"><span class="ref">05</span><span class="t">A link shows a picture</span><span class="s">The share tags and share.png</span></a>
  <a href="#github"><span class="ref">06</span><span class="t">A GitHub icon</span><span class="s">At the right of the header</span></a>
  <a href="#held"><span class="ref">07</span><span class="t">What it carries</span><span class="s">study.builder and the charts</span></a>
  <a href="#limits"><span class="ref">08</span><span class="t">Limits</span><span class="s">Unchanged, and not checked</span></a>
</nav>

<div class="cut"><span>01 <em>/ adverse event rates</em></span></div>
<section id="ae">
  <div class="hd"><h2>Adverse event rates count everyone enrolled</h2></div>
  <p class="what">On a simulated study, the Adverse Event Explorer and Adverse Event Timelines left out participants who had no adverse event, so the explorer’s rates were too high. Now both count every participant in the subject-level file.</p>
  ${pair(
    { label: `Before: v${BEFORE_V.studyViz}, released`, still: AE.before.explorerStill, alt: `The Adverse Event Explorer on PILOT-PROTOCOL in the released app: total N=${AEB.total}, Any adverse event ${AEB.any.join(', ')}.`, cap: `Total N=${n(AEB.total)}. ${q('Any adverse event')} reads ${n(AEB.any[3])}%: only those with an event were counted.` },
    { label: 'Now: the dev site', still: AE.here.explorerStill, alt: `The Adverse Event Explorer on PILOT-PROTOCOL on the dev site: total N=${AEX.total}, groups ${AEX.groups.map((g) => `${g.group} N=${g.n}`).join(', ')}, Any adverse event ${AEX.any.join(', ')}.`, cap: `Total N=${n(AEX.total)}: ${list(AEX.groups.map((g) => `${lower(g.group.toLowerCase())} ${g.n}`))}. ${q('Any adverse event')} reads ${n(AEX.any[3])}%.` }
  )}
  ${ul([
    `PILOT-PROTOCOL’s Overview tab counts ${n(AE.here.enrolled)} participants enrolled. The explorer’s total now matches it.`,
    `Adverse Event Timelines now reads ${q(AE.here.timelines.line)}. Before, it read ${q(AE.before.timelines ? AE.before.timelines.line : '')}.`,
    AE.here.timelinesRemoved ? `Under the timelines the chart also says ${q(AE.here.timelinesRemoved)}: these are the enrolled participants with no adverse event, so they have no line to draw.` : '',
    'The release notes say the demo studies are unchanged. This page did not compare them.'
  ])}
  ${steps([
    [`Open ${APP}. Press the study chip and choose ${key('PILOT-PROTOCOL')}.`, 'The chip names the study.'],
    [`Open the ${key('Adverse events')} tab and choose ${key('Adverse Event Explorer')}.`, `The column heads read TOTAL (N=${n(AEX.total)}).`],
    [`Choose ${key('Adverse Event Timelines')}.`, `${q(AE.here.timelines.line)}.`]
  ])}
  <p class="src">${a(issue(60), 'study.viz #60')}</p>
</section>

<div class="cut"><span>02 <em>/ twelve site metrics</em></span></div>
<section id="rbqm">
  <div class="hd"><h2>The RBQM tab runs twelve site metrics</h2></div>
  <p class="what">The RBQM tab lists the ${n(RB.monitoring.metrics.length)} site metrics that gsm’s guide documents. Four are new, and measure data quality: ${list(NEW_METRICS.map(lower).map((t) => t.toLowerCase()))}. They need the query, data entry and data change tables, which the new ready-made study PILOT-MONITORING carries.</p>
  ${solo(RB.monitoring.still, `PILOT-MONITORING, after Start R: ${RB.monitoring.tab.replace(/^RBQM /, '')}`, `The RBQM tab on PILOT-MONITORING after R ran: the tab reads ${RB.monitoring.tab}, with sub-tabs ${RB.codes.join(', ')}, and a site overview table.`, [], `${RB.monitoring.said ? `${q(RB.monitoring.said)} ` : ''}From pressing ${key('Start R')} to the result took ${secs(RB.monitoring.seconds)} on this capture, including starting R.`)}
  <table class="reads">
    <thead><tr><th>New metric</th><th>Its tab</th><th>On PILOT-MONITORING</th></tr></thead>
    <tbody>
      ${NEW_METRICS.map((m) => `<tr><td>${esc(m)}</td><td data-h="Tab">${esc(metric(m).code || '')}</td><td data-h="Ran">${metric(m).ran ? 'Ran' : 'Did not run'}</td></tr>`).join('\n      ')}
    </tbody>
  </table>
  ${solo(RB.monitoring.qryStill, 'PILOT-MONITORING, Query Rate', 'The Query Rate view of the RBQM tab on PILOT-MONITORING, with a chart of each site’s query rate.', [], 'The Query Rate view, one of the four new ones.')}
  <h3>On a study without those tables</h3>
  <p class="what">On the Pilot study, R runs the ${n(plainRan.length)} metrics its files support. Each of the others says which file it needs.</p>
  ${solo(RB.plain.qryStill, `Pilot study: ${RB.plain.tab.replace(/^RBQM /, '')}`, `The RBQM tab on the Pilot study, Query Rate chosen: ${RB.plain.qry}`, [], `${RB.plain.said ? `${q(RB.plain.said.split('. ')[0].replace(/\.+$/, '') + '.')} ` : ''}The Query Rate view reads ${q(plainNew.find((m) => m.name === 'Query Rate')?.title || '')}`)}
  ${ul([
    ...plainNew.map((m) => `${esc(m.name)}: ${q(m.title)}`),
    `Before R starts, the tab says how many metrics a study supports. The Pilot study: ${q(RB.plainSupports)}${beforeIsPrev ? ` The released v${esc(BEFORE_V.studyViz)} app says ${q(RB.beforeSupports)}` : ''} PILOT-MONITORING: ${q(RB.monitoringSupports)}`
  ])}
  ${steps([
    [`Open ${APP}. Press the study chip and choose ${key('PILOT-MONITORING')}.`, `Under its name: ${q(opened['PILOT-MONITORING'].under)}.`],
    [`Open the ${key('RBQM')} tab and press ${key('Start R')}.`, `The first run takes a few minutes while R starts. Then the tab reads ${q(RB.monitoring.tab)}.`],
    [`Press ${key('QRY')}.`, 'Query Rate, by site.']
  ])}
  <p class="src">${a(issue(62), 'study.viz #62')}<span class="dot"></span>${a(issue(61), 'study.viz #61')}</p>
</section>

<div class="cut"><span>03 <em>/ SDTM and ADaM</em></span></div>
<section id="pharmaverse">
  <div class="hd"><h2>Build a study can add SDTM and ADaM by pharmaverse</h2></div>
  <p class="what">Build a study offers two more layers, off unless you press one. SDTM tables are made by sdtm.oak from the raw tables, and ADaM tables by admiral from that SDTM. They show in the study view on the Overview tab. The charts still read the builder’s own ADaM tables.</p>
  ${solo(BU.form.still, 'The form, as it opens', `Build a study's layers, then the heading ${BU.form.heading}, with two buttons: ${BU.form.layers.map((l) => `${l.name}, ${l.says}`).join('; ')}.`, [`${q(BU.form.layers[0].name)}: ${q(BU.form.layers[0].says)}.`, `${q(BU.form.layers[1].name)}: ${q(BU.form.layers[1].says)}.`], `The heading reads ${q(BU.form.heading)}. The note under it: ${q(BU.form.note)}`)}
  ${BU.built ? solo(BU.builtStill, `Built with both: ${BU.builtIn || ''}`, `The built study ${BS.name}: on the left its tables by layer, with SDTM and ADaM (admiral) open; on the right the table What each layer holds.`, ['The SDTM layer and its tables.', 'The ADaM (admiral) layer and its tables.', 'What each layer holds.'], `${esc(BS.name)}: Phase ${esc(BS.phase)}, ${n(BS.participants)} participants at ${n(BS.sites)} sites over ${n(BS.months)} months, seed ${esc(BS.seed)}, both layers pressed. From pressing build to this screen took ${secs(BU.build.seconds)}, R started fresh.`) : '<div class="missing">The build with both layers did not finish when this page was captured. No still is shown.</div>'}
  ${BU.built ? `<table class="reads">
    <thead><tr><th>Layer</th><th>Tables</th><th>Rows</th></tr></thead>
    <tbody>
      ${['SDTM', 'ADaM (admiral)'].map((l) => `<tr><td>${esc(l)}</td><td data-h="Tables">${esc((l === 'SDTM' ? BU.sdtm : BU.admiral).map((t) => t.name).join(', '))}</td><td data-h="Rows">${esc(LT(l)[2] || '')}</td></tr>`).join('\n      ')}
    </tbody>
  </table>
  <p class="cap">From ${q('What each layer holds')} and the layer list, on this small study.</p>` : ''}
  ${ul([
    BU.loaded ? `After ${key('Load into the demo')}, the chip read ${q(BU.loaded.chip)}, and the Overview tab’s layer list included SDTM and ADaM (admiral).` : '',
    'The first build with these layers fetches about 10 MB more, the note says. This page did not measure it.',
    'Every row of a built study is made up.'
  ])}
  ${steps([
    [`Open ${APP}. Press the study chip, ${key('Add a study')}, then ${key('Describe a study')}.`, `Under ${q('Pharmaverse')}, two buttons read ${q('Left out')}.`],
    [`Keep the numbers small, press ${key('SDTM')} and ${key('ADaM (admiral)')}, then build the study.`, 'Allow a minute or two the first time, while R starts and fetches the packages.'],
    [`Fold ${key('Raw')} and open ${key('SDTM')} in the list on the left.`, 'DM, AE and LB.']
  ])}
  <p class="src">${a(issue(61), 'study.viz #61')}</p>
</section>

<div class="cut"><span>04 <em>/ more ready-made studies</em></span></div>
<section id="studies">
  <div class="hd"><h2>Six ready-made studies in the chip</h2></div>
  <p class="what">The study chip and the Studies view list ${n(sim.length)} of study.builder’s ready-made simulated studies, up from ${n(ST.beforeSimulated.length)}. OUTLIERS-P2 is a Phase 2 study where more sites stand out, LARGE-P3 a large Phase 3 study, and PILOT-MONITORING the monitoring study of section 2.</p>
  ${pair(
    { label: `Before: v${BEFORE_V.studyViz}, released`, still: ST.before.menuStill, alt: `The study chip's list in the released app: ${ST.before.menu.map((i) => i.name).join(', ')}.`, cap: `${n(ST.beforeSimulated.length)} simulated: ${list(ST.beforeSimulated)}.` },
    { label: 'Now: the dev site', still: ST.here.menuStill, alt: `The study chip's list on the dev site: ${ST.here.menu.map((i) => `${i.name}, ${i.size}`).join('; ')}.`, cap: `${n(demo.length)} demo studies, then ${n(sim.length)} simulated.` }
  )}
  <table class="reads">
    <thead><tr><th>New study</th><th>In the chip</th><th>On its Overview tab</th></tr></thead>
    <tbody>
      ${['OUTLIERS-P2', 'LARGE-P3', 'PILOT-MONITORING'].map((s) => `<tr><td>${esc(s)}</td><td data-h="Chip">${esc(item(s).size)}</td><td data-h="Overview">${esc(enrolledOf(s) || '')} enrolled</td></tr>`).join('\n      ')}
    </tbody>
  </table>
  ${ST.here.studiesStill ? solo(ST.here.studiesStill, 'The Studies view, its simulated studies', `The Studies view's simulated studies: ${ST.here.rows.filter((r) => /simulated/i.test(r.kind)).map((r) => r.text).join('; ')}.`, [], `How the Studies view describes the new three: ${['OUTLIERS-P2', 'LARGE-P3', 'PILOT-MONITORING'].map((s) => q(row(s).text.replace(/^\S+\s+/, '').split(/\s*SIMULATED/)[0].trim())).join('; ')}.`) : ''}
  ${solo(ST.here.outliersStill, 'OUTLIERS-P2, Overview', 'The Overview tab on OUTLIERS-P2: the study chip, a line of facts, and the study view.', [], `Under the chip: ${q(opened['OUTLIERS-P2'].under)}. The first facts: ${list(opened['OUTLIERS-P2'].tiles)}.`)}
  ${steps([
    [`Open ${APP} and press the study chip.`, `${n(sim.length)} studies marked SIMULATED, from READY-P1 to PILOT-MONITORING.`],
    [`Press ${key('All studies')}.`, 'The Studies view says what each one is.']
  ])}
  <p class="src">${a(issue(56), 'study.viz #56')}<span class="dot"></span>${a(issue(61), 'study.viz #61')}</p>
</section>

<div class="cut"><span>05 <em>/ a link shows a picture</em></span></div>
<section id="share">
  <div class="hd"><h2>A link to the site shows a picture</h2></div>
  <p class="what">The site now carries link-share tags. Pasted in a chat or a post, a link to the app can show the study.viz mark beside one of its charts, with the site’s name and a sentence on what it is.</p>
  ${solo({ file: 'share.png', width: SH.file.width, height: SH.file.height, markers: [] }, 'share.png, as served', og['og:image:alt'], [], `The picture itself: ${n(SH.file.width)} by ${n(SH.file.height)} pixels, ${esc(SH.file.type)}, ${n(Math.round(SH.file.bytes / 1024))} KB. ${q(og['og:image:alt'])} The repository’s <code>npm run share-image</code> makes it again.`)}
  <div class="illus">
    <div class="lbl">Illustration drawn for this page, not a screenshot</div>
    <p class="say">Have a look: ${esc(og['og:url'])}</p>
    <div class="bubble">
      <img src="media/share.png" width="${SH.file.width}" height="${SH.file.height}" alt="The study.viz share picture, as a link card might show it.">
      <div class="meta"><span class="host">${esc(host)}</span><strong>${esc(og['og:title'])}</strong>${esc(og['og:description'])}</div>
    </div>
  </div>
  <p class="cap">Drawn from the tags the page carries. Each chat app draws its own card, and may crop the picture or leave out the sentence. No app was asked to show this link.</p>
  <table class="reads">
    <thead><tr><th>Tag</th><th>Reads</th></tr></thead>
    <tbody>
      ${['og:title', 'og:description', 'og:url', 'og:image', 'og:image:width', 'og:image:height', 'twitter:card'].map((k) => `<tr><td><code>${esc(k)}</code></td><td data-h="Reads">${esc(og[k])}</td></tr>`).join('\n      ')}
    </tbody>
  </table>
  ${ul([
    tagLive
      ? `The tags name the picture at ${q(SH.tagged.url)}, which answered ${esc(SH.tagged.status)} when captured.`
      : `The tags name the picture at the released address, ${q(SH.tagged.url)}. When captured that address answered ${esc(SH.tagged.status)}: the picture is served there only from the release on. Until then, a link to the dev site names a picture that is not there yet.`,
    beforeIsPrev ? `The released v${esc(BEFORE_V.studyViz)} page carries none of these tags.` : ''
  ])}
  <p class="src">${a(issue(70), 'study.viz #70')}</p>
</section>

<div class="cut"><span>06 <em>/ a GitHub icon</em></span></div>
<section id="github">
  <div class="hd"><h2>A GitHub icon opens the repository</h2></div>
  <p class="what">At the right end of the header, beside the status label, a GitHub icon opens ${a(HO.here.repo.href, esc(HO.here.repo.href.replace(/^https:\/\//, '')))}. It is on every page the header is on; the capture found it on the Studies view, a chart tab and the RBQM tab.</p>
  ${pair(
    { label: `Before: v${BEFORE_V.studyViz}, released`, still: HO.before.headerStill, alt: 'The right end of the released app’s header: the tabs and the status label, no icon.', cap: 'No icon.' },
    { label: 'Now: the dev site', still: { ...HO.here.headerStill, markers: [] }, alt: 'The right end of the dev site’s header: the tabs, the status label, and a GitHub icon.', cap: `The icon is labeled ${q(HO.here.repo.label)} for screen readers.` }
  )}
  ${steps([[`Open ${APP} and press the icon at the right end of the header.`, 'The repository opens.']])}
  <p class="src">${a(issue(68), 'study.viz #68')}</p>
</section>

<div class="cut"><span>07 <em>/ what it carries</em></span></div>
<section id="held">
  <div class="hd"><h2>What the app carries</h2></div>
  <p class="what">Read from the repository at commit ${esc(short(HE.commit))}, and from the app’s footer.</p>
  ${ul([
    `study.builder ${esc(HE.builder.tag)}, copied from its release tag. In it the labels read Enrollment and Randomization: the capture read ${list(BU.form.domains.filter((d) => /Enroll|Random/.test(d)))} on Build a study${beforeIsPrev ? `, where the released app read ${list(BU.before.domains.filter((d) => /Enrol|Random/.test(d)))}` : ''}${cite(61, 66)}.`,
    `The charts are safety.viz ${esc(HE.bundle.tag)}’s bundle, and the footer names it: ${q(V.line)}${beforeIsPrev ? `, where the released app’s reads ${q(BEFORE_V.line)}` : ''}. The release notes say the bundle is the same bytes as v1.13.0’s, so no chart changes${cite(55)}.`,
    `The app’s files are study.viz’s own: the record that held each copied file to safety.viz, and <code>scripts/compare-demos.mjs</code>, are gone from the repository${cite(38, a(`${HUB}/issues/441`, 'roadmap #441'))}.`
  ])}
  ${solo(HO.here.footerStill, 'The footer', `The dev site's footer, ending ${V.line}.`, [], `${q(V.line)}.`)}
</section>

<div class="cut"><span>08 <em>/ limits</em></span></div>
<section id="limits">
  <div class="hd"><h2>Limits</h2></div>
  <div class="note">
    <div class="lbl">What did not change</div>
    <ul>
      <li>The charts. The bundle is new by name only.</li>
      <li>The ${n(demo.length)} demo studies: ${list(demo.map((i) => i.name))}.</li>
      <li>The app’s tabs, its Studies view, and how it maps a study’s columns. For a walk through the app, see the ${a(PREV, 'study.viz v0.1.0 demo page')}.</li>
      <li>Nothing in the app is qualified. Every result should be confirmed.</li>
    </ul>
  </div>
  <div class="note found">
    <div class="lbl">What this page did not check</div>
    <ul>
      <li>That any number is right. The page shows what the app counts and draws, not that a rate or a metric is correct.</li>
      <li>The ten ready-made studies study.builder built again, with their keys unchanged; that an SDTM lab result of a study built from settings is dated by its visit; and the test that holds the app’s copies of gsm’s workflows to study.builder’s index.</li>
      <li>How any real chat app shows the link. The picture and tags were read; the card above is drawn.</li>
      <li>The extra 10 MB the pharmaverse layers fetch, and that the charts still read the builder’s own ADaM.</li>
      <li>That the demo studies’ adverse event charts are unchanged, and that the bundle is the same bytes as v1.13.0’s.</li>
      <li>The repository’s tests, running it on your own machine, a phone, and any browser but Chromium. Times are from one run on one machine.</li>
    </ul>
  </div>
</section>

<div class="cut"><span>09 <em>/ where to check it</em></span></div>
<section>
  <div class="close">
    <div>
      <h3>The release</h3>
      <ul>
        <li>The ${a(`${STV}/blob/dev/NEWS.md`, 'release notes')}.</li>
        <li>${RELEASED_ON ? `The app: ${APP}.` : `The app, until the release: ${a(DEV_APP, 'the dev site')}. After it: ${APP}.`}</li>
        <li>The repository: ${a(STV, 'jwildfire/study.viz')}.</li>
      </ul>
    </div>
    <div>
      <h3>Beside it</h3>
      <ul>
        <li>${a(PREV, 'The study.viz v0.1.0 demo page')}.</li>
        <li>${a(SB, 'study.builder')}: the builder and the study view.</li>
        <li>${a(SV, 'safety.viz')}: the charts.</li>
      </ul>
    </div>
  </div>
</section>

<footer>
  <p>Data: the Pilot study is the public, de-identified CDISC Pilot 01 study. Every simulated study, ${esc(BS.name)} included, is made up by study.builder: no real participant appears on this page.</p>
  <p>Captured with Playwright and headless Chromium ${esc(c.site.chromium)} on ${esc(date)}, from ${a(c.site.app, OF)}, beside ${a(c.site.before, `the released site, v${esc(BEFORE_V.studyViz)}`)}. Three runs of R in the browser are on this page. The repository was read with no sign-in. Every label, count and version quoted was read by the script, and ${held} checks held them. How it was made: ${a(HERE, 'this page’s folder')}.</p>
  <hr>
  <p>This page was drafted by a Claude Code helper using Opus, for the oss.hq session to check.</p>
</footer>

</div>
</body></html>
`;
if (/<script/i.test(html)) throw new Error('the page must carry no script');
if (/127\.0\.0\.1|localhost|file:|\/Users\//.test(html)) throw new Error('the page must carry no local address or path');
for (const m of html.matchAll(/\b(?:src|href)="([^"]+)"/g)) {
  const u = m[1];
  if (/^src/.test(m[0]) && !/^media\//.test(u)) throw new Error(`an asset from outside media/: ${u}`);
}
if (/<link\b|@import|url\(/i.test(html)) throw new Error('the page must load no outside style or asset');
fs.writeFileSync(path.join(dir, 'index.html'), html);
console.log(`Wrote index.html: ${held} checks held, ${Object.keys(c.stills).length} stills, description ${DESCRIPTION.length} characters${RELEASED_ON ? `, released ${RELEASED_ON}` : ', release candidate'}.`);
