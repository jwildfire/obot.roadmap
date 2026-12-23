// Captures and checks for the study.viz v0.2.0 demo page: what the second
// release adds. The ready-made studies in the chip and the Studies view; the
// adverse event charts counting every participant enrolled; the RBQM tab's
// twelve site metrics, run on the monitoring study and on the Pilot study;
// Build a study's two pharmaverse layers, off at first, then built with real R;
// the header's GitHub link; the link-share tags and share.png; the footer's
// versions and the copies the app carries. The released site (v0.1.0 when this
// was written) is read beside the dev site as the "before".
//
//   node capture.cjs [out dir]        default: the folder this file is in
//
// Playwright is required by absolute path or from PLAYWRIGHT (a folder whose
// node_modules holds it, or the playwright folder itself). Stills go to
// <out dir>/media as PNG, one pixel per point, light theme, from a 1,400 by 900
// window. Everything read goes to <out dir>/capture.json with a named check of
// each fact the page states; the script exits 1 when a check fails. Then
// `node build.cjs` writes index.html from capture.json.
//
//   BASE=<the study.viz app under review>   default: the dev site
//   BEFORE=<the app to compare with>        default: the released site
//   PARTS=home,share,studies,...            take only these parts again and keep
//                                           the rest from the capture.json here.
//                                           The parts: home, share, studies, ae,
//                                           rbqm, build, held
//
// Two parts start real R in the browser (webR, from webr.r-wasm.org and
// repo.r-wasm.org): rbqm (twice, a few minutes) and build (a minute or two).
// No check depends on the app's own version number: the footer's study.viz
// version is read and recorded, so the page stays true when dev moves from
// 0.1.0 to 0.2.0. The "before" readings are held to checks only while the
// released site is still v0.1.0; after the release they are recorded, not held.
// Nothing is written anywhere but <out dir>, and the script signs in to nothing.
const fs = require('node:fs');
const path = require('node:path');

// PLAYWRIGHT: a folder whose node_modules holds Playwright, or Playwright's own folder. Default: the current folder.
const pwFrom = process.env.PLAYWRIGHT || process.cwd();
const { chromium } = require(/node_modules\/playwright\/?$/.test(pwFrom) ? pwFrom : require.resolve('playwright', { paths: [pwFrom, process.cwd(), __dirname] }));

const DEV = 'https://jwildfire.github.io/study.viz/dev/';
const RELEASED = 'https://jwildfire.github.io/study.viz/';
const BASE = process.env.BASE || DEV;
const BEFORE = process.env.BEFORE || RELEASED;
const ALL_PARTS = ['home', 'share', 'studies', 'ae', 'rbqm', 'build', 'held'];
const PARTS = process.env.PARTS ? process.env.PARTS.split(',').map((p) => p.trim()) : ALL_PARTS;
const out = process.argv[2] || __dirname;
const media = path.join(out, 'media');
fs.mkdirSync(media, { recursive: true });
const jsonPath = path.join(out, 'capture.json');
const kept = fs.existsSync(jsonPath) ? JSON.parse(fs.readFileSync(jsonPath, 'utf8')) : {};

const W = 1400;
const H = 900;
// What the release notes say the lists hold, held to what the app shows.
const READY_MADE = ['READY-P1', 'READY-P2', 'OUTLIERS-P2', 'LARGE-P3', 'PILOT-PROTOCOL', 'PILOT-MONITORING'];
const NEW_STUDIES = { 'OUTLIERS-P2': '200 participants · 25 sites', 'LARGE-P3': '500 participants · 60 sites', 'PILOT-MONITORING': '120 participants · 12 sites' };
const NEW_METRICS = ['Query Rate', 'Delayed Query Resolution Rate', 'Delayed Data Entry Rate', 'Data Change Rate'];
const AE_STUDY = 'PILOT-PROTOCOL';
const MONITORING = 'PILOT-MONITORING';
const PLAIN = 'Pilot study';
const BUILT_NAME = 'DEMO-PHARMAVERSE';
const BUILD = { phase: '1', participants: 24, sites: 3, months: 3, seed: 11 };
const R_WAIT = 600000; // ten minutes for R, generous on purpose

const capture = { checks: {}, site: {}, stills: {} };
let part = 'run';
const check = (name, pass, detail) => {
  capture.checks[name] = detail === undefined ? { part, pass: !!pass } : { part, pass: !!pass, detail };
  console.log(`${pass ? 'ok  ' : 'FAIL'} ${name}${detail !== undefined ? ` — ${JSON.stringify(detail)}` : ''}`);
};
const flat = (t) => String(t || '').replace(/\s+/g, ' ').trim();
const num = (t) => Number(String(t).replace(/[^\d.]/g, ''));

// ---------------------------------------------------------------- page helpers
const hosts = new Set();
async function open(browser, url, width = W) {
  const context = await browser.newContext({ viewport: { width, height: H }, deviceScaleFactor: 1, colorScheme: 'light' });
  const page = await context.newPage();
  const errors = [];
  const r = [];
  page.on('pageerror', (error) => errors.push(error.message));
  page.on('console', (msg) => msg.type() === 'error' && errors.push(msg.text()));
  page.on('request', (req) => {
    if (/r-wasm\.org/.test(req.url())) r.push(req.url());
    try {
      if (/^https?:/.test(req.url())) hosts.add(new URL(req.url()).host);
    } catch {
      // not an address
    }
  });
  await page.goto(url, { waitUntil: 'networkidle' });
  await page.waitForSelector('.sva-tab', { timeout: 60000 });
  await page.waitForTimeout(800);
  const rCount = () => ({ runtime: r.filter((u) => /webr\.r-wasm\.org/.test(u)).length, packages: r.filter((u) => /repo\.r-wasm\.org/.test(u)).length });
  return { context, page, errors, rCount };
}
const box = (page, selector) =>
  page.evaluate((sel) => {
    const el = document.querySelector(sel);
    if (!el) return null;
    const r = el.getBoundingClientRect();
    return { x: r.left, y: r.top, width: r.width, height: r.height };
  }, selector);
const union = (...boxes) => {
  const b = boxes.filter(Boolean);
  const x = Math.min(...b.map((v) => v.x));
  const y = Math.min(...b.map((v) => v.y));
  return { x, y, width: Math.max(...b.map((v) => v.x + v.width)) - x, height: Math.max(...b.map((v) => v.y + v.height)) - y };
};

/** A PNG still of a viewport region, with marker positions as percentages of the still. */
async function still(page, name, b, markers = [], full = false) {
  const vw = page.viewportSize().width;
  const region = b || { x: 0, y: 0, width: vw, height: H };
  const x = Math.max(0, Math.floor(region.x));
  const y = Math.max(0, Math.floor(region.y));
  const clip = { x, y, width: Math.ceil(Math.min(region.width + (region.x - x), vw - x)), height: Math.ceil(full ? region.height + (region.y - y) : Math.min(region.height + (region.y - y), H - y)) };
  // full: a region taller than the window, taken from the whole page (document coordinates).
  const sy = full ? await page.evaluate(() => window.scrollY) : 0;
  await page.screenshot({ path: path.join(media, name), clip: { ...clip, y: clip.y + sy }, type: 'png', fullPage: full });
  const st = {
    file: name,
    width: clip.width,
    height: clip.height,
    bytes: fs.statSync(path.join(media, name)).size,
    part,
    markers: markers.filter(Boolean).map((m) => ({
      left: +(((m.x + (m.dx ?? m.width / 2) - clip.x) / clip.width) * 100).toFixed(2),
      top: +(((m.y + (m.dy ?? m.height / 2) - clip.y) / clip.height) * 100).toFixed(2)
    }))
  };
  capture.stills[name] = { part, bytes: st.bytes };
  return st;
}

const footer = (page) => page.evaluate(() => (document.querySelector('footer')?.innerText || '').split('\n').map((l) => l.trim()).filter(Boolean));
/** The footer's last line, "study.viz <v> · safety.viz <v>", read into its parts. */
function versions(lines) {
  const line = lines[lines.length - 1] || '';
  const m = line.match(/study\.viz (\S+) · safety\.viz (\S+)/);
  return { line, studyViz: m ? m[1] : null, safetyViz: m ? m[2] : null };
}
const chipName = (page) => page.evaluate(() => (document.querySelector('.sva-studychip .sva-chip-name')?.innerText || '').trim());
async function readMenu(page) {
  await page.click('.sva-studychip');
  await page.waitForSelector('.sva-chip-menu');
  await page.waitForTimeout(300);
  return page.evaluate(() =>
    [...document.querySelectorAll('.sva-chip-menu .sva-chip-item')].map((b) => ({
      name: b.querySelector('.sva-chip-study')?.innerText.trim(),
      size: b.querySelector('small')?.innerText.trim(),
      kind: b.querySelector('.sva-kind')?.innerText.trim()
    }))
  );
}
const closeMenu = async (page) => {
  await page.keyboard.press('Escape');
  await page.waitForTimeout(150);
  if (await page.locator('.sva-chip-pop').count()) await page.mouse.click(page.viewportSize().width - 40, H - 40);
  await page.waitForTimeout(150);
};
async function chooseStudy(page, name) {
  await page.click('.sva-studychip');
  await page.waitForSelector('.sva-chip-menu');
  await page.locator('.sva-chip-menu .sva-chip-item', { has: page.locator(`.sva-chip-study:text-is("${name}")`) }).click();
  await page.waitForFunction((n) => (document.querySelector('.sva-studychip')?.innerText || '').includes(n), name, { timeout: 60000 });
  await page.waitForTimeout(1500);
}
const rbqmTab = (page) => page.evaluate(() => (document.querySelector('button.sva-view-tab')?.innerText || '').replace(/\s+/g, ' ').trim());
const mainText = (page) => page.evaluate(() => (document.querySelector('main')?.innerText || '').replace(/\s+/g, ' ').trim());

// ---------------------------------------------------------------- 1. the header and footer
async function readHome(browser, url, prefix) {
  const r = { url };
  const t = await open(browser, url);
  const { page } = t;
  r.title = await page.title();
  r.footer = await footer(page);
  r.versions = versions(r.footer);
  r.repo = await page.evaluate(() => {
    const a = document.querySelector('header a.sva-repo');
    return a ? { href: a.getAttribute('href'), label: a.getAttribute('aria-label'), title: a.getAttribute('title'), svg: !!a.querySelector('svg') } : null;
  });
  // The header's right end: where the icon is, beside the status label.
  const bar = await box(page, '.sva-bar');
  const status = await box(page, '.sva-appstatus');
  const icon = await box(page, 'header a.sva-repo');
  const right = union(status, icon);
  r.headerStill = await still(page, `${prefix}-header-right.png`, { x: right.x - 360, y: 0, width: W - (right.x - 360), height: bar.height + 6 }, icon ? [{ ...icon, dy: icon.height + 10 }] : []);
  const foot = await page.evaluate(() => {
    const f = document.querySelector('footer');
    f.scrollIntoView({ block: 'end', behavior: 'instant' });
    return true;
  });
  await page.waitForTimeout(300);
  if (foot) {
    const fb = await box(page, 'footer');
    r.footerStill = await still(page, `${prefix}-footer.png`, { x: 0, y: fb.y, width: W, height: fb.height });
  }
  await page.evaluate(() => window.scrollTo(0, 0));
  // The icon on the other pages the header is on: the Studies view, a chart, the RBQM tab.
  r.repoOn = {};
  await page.click('.sva-studychip');
  await page.click('.sva-chip-menu [data-action="all-studies"]');
  await page.waitForTimeout(900);
  r.repoOn.studies = (await page.locator('header a.sva-repo').count()) > 0;
  await page.locator('.sva-tab', { hasText: 'Adverse events' }).first().click();
  await page.waitForTimeout(900);
  r.repoOn.chart = (await page.locator('header a.sva-repo').count()) > 0;
  await page.click('button.sva-view-tab');
  await page.waitForTimeout(900);
  r.repoOn.rbqm = (await page.locator('header a.sva-repo').count()) > 0;
  r.errors = t.errors;
  await t.context.close();
  return r;
}
async function partHome(browser) {
  const r = {};
  r.here = await readHome(browser, BASE, 'dev');
  r.before = await readHome(browser, BEFORE, 'before');
  capture.site.footer = r.here.versions.line;
  capture.site.studyVizVersion = r.here.versions.studyViz;
  capture.site.beforeVersion = r.before.versions.studyViz;
  check('the footer names study.viz and safety.viz, each with a version', !!r.here.versions.studyViz && /^\d+\.\d+\.\d+/.test(r.here.versions.studyViz) && !!r.here.versions.safetyViz, r.here.versions.line);
  check('the footer names safety.viz 1.14.0 as the chart bundle', r.here.versions.safetyViz === '1.14.0', r.here.versions.line);
  check('the header has a GitHub link to jwildfire/study.viz, drawn as an icon', !!r.here.repo && r.here.repo.href === 'https://github.com/jwildfire/study.viz' && r.here.repo.svg && /GitHub/i.test(r.here.repo.label || ''), r.here.repo);
  check('the GitHub link is in the header on the Studies view, a chart tab and the RBQM tab', Object.values(r.here.repoOn).every(Boolean), r.here.repoOn);
  if (r.before.versions.studyViz === '0.1.0') {
    check('before: the released v0.1.0 header has no GitHub link', r.before.repo === null, r.before.repo);
    check('before: the released v0.1.0 footer names safety.viz 1.13.0', r.before.versions.safetyViz === '1.13.0', r.before.versions.line);
  }
  return r;
}

// ---------------------------------------------------------------- 2. the link-share tags and the picture
const PNG_SIG = '89504e470d0a1a0a';
async function fetchPng(url) {
  const res = await fetch(url, { headers: { 'User-Agent': 'demo-page-capture' } });
  const r = { url, status: res.status, type: res.headers.get('content-type') };
  if (res.ok) {
    const buf = Buffer.from(await res.arrayBuffer());
    r.bytes = buf.length;
    r.png = buf.subarray(0, 8).toString('hex') === PNG_SIG;
    if (r.png) {
      r.width = buf.readUInt32BE(16);
      r.height = buf.readUInt32BE(20);
    }
    r.buf = buf;
  }
  return r;
}
async function readTags(browser, url) {
  const t = await open(browser, url);
  const tags = await t.page.evaluate(() => Object.fromEntries([...document.querySelectorAll('meta[property], meta[name]')].map((m) => [m.getAttribute('property') || m.getAttribute('name'), m.getAttribute('content')])));
  await t.context.close();
  return tags;
}
async function partShare(browser) {
  const r = {};
  r.tags = await readTags(browser, BASE);
  r.beforeTags = await readTags(browser, BEFORE);
  const og = Object.fromEntries(Object.entries(r.tags).filter(([k]) => /^(og:|twitter:)/.test(k)));
  r.og = og;
  r.beforeOg = Object.fromEntries(Object.entries(r.beforeTags).filter(([k]) => /^(og:|twitter:)/.test(k)));
  // The picture as the site under review serves it, and at the address the tag names.
  const here = await fetchPng(new URL('share.png', BASE).href);
  r.file = { url: here.url, status: here.status, type: here.type, bytes: here.bytes, png: here.png, width: here.width, height: here.height };
  if (here.buf) {
    fs.writeFileSync(path.join(media, 'share.png'), here.buf);
    capture.stills['share.png'] = { part, bytes: here.bytes };
  }
  const tagged = og['og:image'] ? await fetchPng(og['og:image']) : { status: null };
  r.tagged = { url: og['og:image'] || null, status: tagged.status, type: tagged.type || null, width: tagged.width || null, height: tagged.height || null };
  const before = await fetchPng(new URL('share.png', BEFORE).href);
  r.before = { url: before.url, status: before.status, type: before.type };
  check('the page carries link-share tags: a title, a sentence, a picture with its size and words, and a large card', !!og['og:title'] && !!og['og:description'] && !!og['og:image'] && !!og['og:image:alt'] && og['twitter:card'] === 'summary_large_image', og);
  check('the tags name the picture share.png, 1,200 by 630', /\/share\.png$/.test(og['og:image'] || '') && og['og:image:width'] === '1200' && og['og:image:height'] === '630', { image: og['og:image'], width: og['og:image:width'], height: og['og:image:height'] });
  check('share.png is served beside the app as a PNG of 1,200 by 630', here.status === 200 && /image\/png/.test(here.type || '') && here.png && here.width === 1200 && here.height === 630, r.file);
  if (capture.site.beforeVersion === '0.1.0' || (kept.site && kept.site.beforeVersion === '0.1.0')) {
    check('before: the released v0.1.0 page carries no link-share tags and serves no share.png', Object.keys(r.beforeOg).length === 0 && before.status === 404, { tags: Object.keys(r.beforeOg), status: before.status });
  }
  return r;
}

// ---------------------------------------------------------------- 3. the ready-made studies
async function readStudies(browser, url, prefix) {
  const r = {};
  const t = await open(browser, url);
  const { page } = t;
  r.menu = await readMenu(page);
  const menu = await box(page, '.sva-chip-menu');
  const chipBox = await box(page, '.sva-studychip');
  r.menuStill = await still(page, `${prefix}-chip-menu.png`, { x: chipBox.x - 16, y: 0, width: Math.max(menu.width, 300) + 32, height: menu.y + menu.height + 14 });
  await page.click('.sva-chip-menu [data-action="all-studies"]');
  await page.waitForTimeout(1200);
  r.rows = await page.evaluate(() =>
    [...document.querySelectorAll('.sva-studies-row:not(.sva-studies-top)')].map((row) => ({
      name: row.querySelector('strong').innerText.trim(),
      kind: (row.querySelector('.sva-kind')?.innerText || '').trim(),
      text: row.innerText.replace(/\s+/g, ' ').trim()
    }))
  );
  if (prefix === 'dev') {
    // The Studies view, scrolled to the simulated studies.
    const first = await page.evaluate(() => {
      const rows = [...document.querySelectorAll('.sva-studies-row:not(.sva-studies-top)')];
      const sim = rows.find((row) => /simulated/i.test(row.querySelector('.sva-kind')?.innerText || ''));
      if (!sim) return null;
      sim.scrollIntoView({ block: 'start', behavior: 'instant' });
      window.scrollBy(0, -70);
      return true;
    });
    await page.waitForTimeout(400);
    const rowsBox = await page.evaluate(() => {
      const rows = [...document.querySelectorAll('.sva-studies-row:not(.sva-studies-top)')].filter((row) => /simulated/i.test(row.querySelector('.sva-kind')?.innerText || ''));
      const a = rows[0].getBoundingClientRect();
      const b = rows[rows.length - 1].getBoundingClientRect();
      return { x: Math.min(a.left, b.left), y: a.top, width: Math.max(a.width, b.width), height: b.bottom - a.top };
    });
    if (first) r.studiesStill = await still(page, 'dev-studies-simulated.png', { x: rowsBox.x - 16, y: rowsBox.y - 12, width: rowsBox.width + 32, height: rowsBox.height + 24 });
    // Each new study opens: the chip names it and the Overview tab's tiles give its size.
    r.opened = {};
    await page.evaluate(() => window.scrollTo(0, 0));
    for (const name of Object.keys(NEW_STUDIES)) {
      await chooseStudy(page, name);
      await page.click('button.sva-item:has-text("Overview")');
      await page.waitForTimeout(2000);
      r.opened[name] = {
        chip: await chipName(page),
        under: await page.evaluate(() => (document.querySelector('.sva-studychip .sva-chip-under')?.innerText || '').replace(/\s+/g, ' ').trim()),
        tiles: await page.evaluate(() => [...document.querySelectorAll('.sb-tile')].slice(0, 2).map((x) => x.innerText.replace(/\s+/g, ' ').trim()))
      };
      if (name === 'OUTLIERS-P2') r.outliersStill = await still(page, 'dev-outliers-overview.png', { x: 0, y: 0, width: W, height: 620 });
    }
  }
  r.errors = t.errors;
  await t.context.close();
  return r;
}
async function partStudies(browser) {
  const r = {};
  r.here = await readStudies(browser, BASE, 'dev');
  r.before = await readStudies(browser, BEFORE, 'before');
  const sim = r.here.menu.filter((i) => /simulated/i.test(i.kind || '')).map((i) => i.name);
  const simRows = r.here.rows.filter((i) => /simulated/i.test(i.kind || '')).map((i) => i.name);
  r.simulated = sim;
  r.beforeSimulated = r.before.menu.filter((i) => /simulated/i.test(i.kind || '')).map((i) => i.name);
  check('the chip lists six ready-made simulated studies, by name', JSON.stringify(sim) === JSON.stringify(READY_MADE), sim);
  check('the Studies view lists the same six', JSON.stringify(simRows) === JSON.stringify(READY_MADE), simRows);
  for (const [name, size] of Object.entries(NEW_STUDIES)) {
    const item = r.here.menu.find((i) => i.name === name);
    check(`${name} is listed, ${size}`, !!item && item.size === size, item);
  }
  check('PILOT-MONITORING is listed as the monitoring study', /monitoring/i.test((r.here.rows.find((x) => x.name === MONITORING) || {}).text || ''), (r.here.rows.find((x) => x.name === MONITORING) || {}).text);
  for (const [name, o] of Object.entries(r.here.opened)) check(`${name} opens: the chip names it, Simulated`, o.chip === name && /^Simulated/.test(o.under), o);
  if (capture.site.beforeVersion === '0.1.0' || (kept.site && kept.site.beforeVersion === '0.1.0')) {
    check('before: the released v0.1.0 chip lists three ready-made studies', JSON.stringify(r.beforeSimulated) === JSON.stringify(['READY-P1', 'READY-P2', 'PILOT-PROTOCOL']), r.beforeSimulated);
  }
  return r;
}

// ---------------------------------------------------------------- 4. adverse event rates count everyone enrolled
async function readAe(browser, url, prefix) {
  const r = {};
  const t = await open(browser, url);
  const { page } = t;
  await chooseStudy(page, AE_STUDY);
  await page.click('button.sva-item:has-text("Overview")');
  await page.waitForTimeout(2000);
  r.tiles = await page.evaluate(() => [...document.querySelectorAll('.sb-tile')].map((x) => x.innerText.replace(/\s+/g, ' ').trim()));
  const participantsTile = r.tiles.find((x) => /Participants/.test(x)) || '';
  r.enrolled = (participantsTile.match(/([\d,]+) enrolled/) || [])[1] ? num(participantsTile.match(/([\d,]+) enrolled/)[1]) : null;
  await page.locator('.sva-tab', { hasText: 'Adverse events' }).first().click();
  await page.waitForTimeout(800);
  await page.locator('button.sva-item:visible', { hasText: 'Adverse Event Explorer' }).first().click();
  await page.waitForTimeout(3500);
  const text = await mainText(page);
  r.explorer = {
    total: num((text.match(/TOTAL \(N=(\d+)\)/) || [])[1]),
    groups: [...text.matchAll(/([A-Z][A-Z ]+?) \(N=(\d+)\)/g)].filter((m) => !/TOTAL/.test(m[1])).map((m) => ({ group: m[1].trim(), n: Number(m[2]) })),
    any: ((text.match(/Any adverse event ([\d.]+) ([\d.]+) ([\d.]+) ([\d.]+)/) || []).slice(1)).map(Number)
  };
  const tbl = await page.evaluate(() => {
    const anyRow = [...document.querySelectorAll('main tr, main td, main div')].find((e) => /^Any adverse event/.test((e.innerText || '').trim()) && e.children.length < 12);
    const head = [...document.querySelectorAll('main th, main td, main div, main span')].find((e) => /^TOTAL/i.test((e.innerText || '').trim()));
    const a = anyRow && anyRow.getBoundingClientRect();
    const h = head && head.getBoundingClientRect();
    return { top: h ? h.top : null, bottom: a ? a.bottom : null };
  });
  const top = Math.max(0, (tbl.top || 150) - 40);
  const bottom = tbl.bottom || 760;
  // A crop from the column heads to the row "Any adverse event", the controls on the left left out.
  r.explorerStill = await still(page, `${prefix}-ae-explorer.png`, { x: 312, y: top, width: W - 312 - 20, height: bottom - top + 16 }, [], true);
  await page.locator('button.sva-item:visible', { hasText: 'Adverse Event Timelines' }).first().click();
  await page.waitForTimeout(3500);
  const tl = (await mainText(page)).match(/(\d+) of (\d+) participant ID\(s\) shown \(([\d.]+)%\)/);
  r.timelines = tl ? { shown: Number(tl[1]), of: Number(tl[2]), percent: Number(tl[3]), line: tl[0] } : null;
  r.timelinesRemoved = ((await mainText(page)).match(/\d+ records without \[ ?\w+ ?\] removed\./) || [null])[0];
  r.errors = t.errors;
  await t.context.close();
  return r;
}
async function partAe(browser) {
  const r = {};
  r.here = await readAe(browser, BASE, 'dev');
  r.before = await readAe(browser, BEFORE, 'before');
  const groupSum = r.here.explorer.groups.reduce((s, g) => s + g.n, 0);
  check(`the Adverse Event Explorer's total on ${AE_STUDY} is everyone enrolled`, r.here.enrolled > 0 && r.here.explorer.total === r.here.enrolled && groupSum === r.here.enrolled, { total: r.here.explorer.total, enrolled: r.here.enrolled, groups: r.here.explorer.groups });
  check('the explorer\'s "Any adverse event" rate is below 100% when some enrolled have none', r.here.explorer.any.length === 4 && r.here.explorer.any[3] < 100, r.here.explorer.any);
  check(`the Adverse Event Timelines count everyone enrolled on ${AE_STUDY}`, !!r.here.timelines && r.here.timelines.of === r.here.enrolled && r.here.timelines.shown < r.here.timelines.of, r.here.timelines);
  if (capture.site.beforeVersion === '0.1.0' || (kept.site && kept.site.beforeVersion === '0.1.0')) {
    check('before: on the released v0.1.0 app the explorer counted only those with an adverse event', r.before.explorer.total > 0 && r.before.explorer.total < r.before.enrolled && r.before.explorer.total === r.here.timelines.shown, { total: r.before.explorer.total, enrolled: r.before.enrolled });
  }
  return r;
}

// ---------------------------------------------------------------- 5. the RBQM tab: twelve site metrics
const readMetrics = (page) =>
  page.evaluate(() =>
    [...document.querySelectorAll('button.sva-view-item')]
      .filter((b) => b.offsetParent && b.getAttribute('aria-label'))
      .map((b) => {
        const aria = b.getAttribute('aria-label');
        const [name, state] = aria.split(/: (?=ran$|did not run$)/);
        return { code: b.innerText.trim(), name, ran: state === 'ran', title: b.getAttribute('title') };
      })
  );
async function supports(page) {
  await page.click('button.sva-view-tab');
  await page.waitForTimeout(1500);
  return flat(await page.evaluate(() => document.querySelector('.sva-rbqm-supports')?.innerText));
}
async function runR(page) {
  const t0 = Date.now();
  const startButton = page.locator('button:text-is("Start R")');
  if (await startButton.count()) await startButton.first().click();
  while (Date.now() - t0 < R_WAIT) {
    await page.waitForTimeout(1000);
    if (/\d+ OF \d+/i.test(await rbqmTab(page))) break;
  }
  await page.waitForTimeout(2000);
  const said = (await mainText(page)).match(/R ran \d+ of \d+ metrics.*?seconds\./);
  return { seconds: +((Date.now() - t0) / 1000).toFixed(1), tab: await rbqmTab(page), said: said ? said[0] : null };
}
async function partRbqm(browser) {
  const r = {};
  // Before R: what the tab says it supports, on the Pilot study, here and before.
  {
    const t = await open(browser, BEFORE);
    r.beforeSupports = await supports(t.page);
    await t.context.close();
  }
  // The monitoring study: R runs every metric.
  {
    const t = await open(browser, BASE);
    const { page } = t;
    await chooseStudy(page, MONITORING);
    r.monitoringSupports = await supports(page);
    r.monitoring = await runR(page);
    r.monitoring.metrics = await readMetrics(page);
    r.monitoring.still = await still(page, 'dev-rbqm-monitoring.png', { x: 0, y: 0, width: W, height: 700 });
    // One new metric opened: Query Rate.
    await page.locator('button.sva-view-item', { hasText: /^QRY$/ }).first().click();
    await page.waitForTimeout(3000);
    r.monitoring.qry = { text: (await mainText(page)).slice(0, 400) };
    r.monitoring.qryStill = await still(page, 'dev-rbqm-qry.png', { x: 0, y: 0, width: W, height: 600 });
    r.monitoring.errors = t.errors;
    await t.context.close();
  }
  // The Pilot study: three metrics run, and each other says which file it needs.
  {
    const t = await open(browser, BASE);
    const { page } = t;
    r.plainSupports = await supports(page);
    r.plain = await runR(page);
    r.plain.metrics = await readMetrics(page);
    await page.locator('button.sva-view-item', { hasText: /^QRY$/ }).first().click();
    await page.waitForTimeout(1500);
    r.plain.qry = flat(await page.evaluate(() => document.querySelector('.sva-rbqm')?.innerText));
    const sec = await box(page, '.sva-rbqm');
    const sub = await box(page, '.sva-subbar') || (await box(page, 'nav.sva-view-nav'));
    r.plain.qryStill = await still(page, 'dev-rbqm-pilot-qry.png', { x: 0, y: 0, width: W, height: Math.min(H, (sec ? sec.y + sec.height : 360) + 16) });
    r.plain.errors = t.errors;
    void sub;
    await t.context.close();
  }
  r.errors = [...(r.monitoring.errors || []), ...(r.plain.errors || [])];
  const m = r.monitoring.metrics;
  r.names = m.map((x) => x.name);
  r.codes = m.map((x) => x.code);
  check('the RBQM tab lists twelve site metrics', m.length === 12, r.codes);
  check('the four new metrics are the data quality metrics, by name', NEW_METRICS.every((n) => r.names.includes(n)), NEW_METRICS.map((n) => [n, (m.find((x) => x.name === n) || {}).code]));
  check(`before R, ${MONITORING} supports 12 of 12 metrics`, /12 of 12 metrics/.test(r.monitoringSupports), r.monitoringSupports);
  check(`R runs all twelve on ${MONITORING}`, /12 OF 12/i.test(r.monitoring.tab) && m.every((x) => x.ran), { tab: r.monitoring.tab, said: r.monitoring.said });
  check(`before R, the ${PLAIN} supports 3 of 12 metrics`, /3 of 12 metrics/.test(r.plainSupports), r.plainSupports);
  const plainNew = r.plain.metrics.filter((x) => NEW_METRICS.includes(x.name));
  check(`on the ${PLAIN}, each new metric did not run and says which file it needs`, plainNew.length === 4 && plainNew.every((x) => !x.ran && /needs Raw_\w+\.csv/.test(x.title || '')), plainNew.map((x) => x.title));
  if (capture.site.beforeVersion === '0.1.0' || (kept.site && kept.site.beforeVersion === '0.1.0')) {
    check(`before: the released v0.1.0 RBQM tab counted 8 metrics on the ${PLAIN}`, /of 8 metrics/.test(r.beforeSupports), r.beforeSupports);
  }
  return r;
}

// ---------------------------------------------------------------- 6. Build a study: SDTM and ADaM by pharmaverse
async function openForm(page) {
  await page.click('.sva-studychip');
  await page.click('.sva-chip-menu [data-action="add-study"]');
  await page.waitForTimeout(900);
  await page.locator('button:text-is("Describe a study")').click();
  await page.waitForSelector('[data-action="build"]', { timeout: 30000 });
  await page.waitForTimeout(1200);
}
const readLayerButtons = (page) =>
  page.evaluate(() =>
    ['sdtm', 'adam.admiral'].map((l) => {
      const b = document.querySelector(`button[data-layer="${l}"]`);
      return b ? { layer: l, name: b.querySelector('strong')?.innerText.trim(), says: b.querySelector('.sb-soft')?.innerText.trim(), pressed: b.getAttribute('aria-pressed'), title: b.getAttribute('title') } : { layer: l, missing: true };
    })
  );
async function readGroup(page, group) {
  await page.click(`button.sv-group[data-group="${group}"]`);
  await page.waitForTimeout(500);
  return page.evaluate((g) => {
    const head = document.querySelector(`button.sv-group[data-group="${g}"]`);
    const picks = [];
    let el = head.nextElementSibling;
    while (el && !el.matches('button.sv-group')) {
      if (el.matches('button.sv-pick')) picks.push({ name: el.querySelector('.sv-pick-name')?.innerText.trim(), rows: el.querySelector('.sv-pick-rows')?.innerText.trim(), key: el.getAttribute('data-table') });
      el = el.nextElementSibling;
    }
    return picks;
  }, group);
}
async function partBuild(browser) {
  const r = {};
  // Before: the released form.
  {
    const t = await open(browser, BEFORE);
    await openForm(t.page);
    r.before = {
      layers: await readLayerButtons(t.page),
      domains: await t.page.evaluate(() => [...document.querySelectorAll('.sb-chip[data-domain]')].map((c) => c.innerText.trim()))
    };
    await t.context.close();
  }
  const t = await open(browser, BASE);
  const { page } = t;
  await openForm(page);
  r.form = {
    layers: await readLayerButtons(page),
    heading: await page.evaluate(() => ([...document.querySelectorAll('h3')].find((h) => /pharmaverse/i.test(h.innerText)) || {}).innerText || null),
    note: await page.evaluate(() => {
      const h = [...document.querySelectorAll('h3')].find((x) => /pharmaverse/i.test(x.innerText));
      const p = h && h.nextElementSibling && h.nextElementSibling.nextElementSibling;
      return p ? p.innerText.replace(/\s+/g, ' ').trim() : null;
    }),
    domains: await page.evaluate(() => [...document.querySelectorAll('.sb-chip[data-domain]')].map((c) => c.innerText.trim()))
  };
  // A still of the layers and the pharmaverse pair, off as the form opens.
  const block = await page.evaluate(() => {
    const h = [...document.querySelectorAll('h3')].find((x) => /^layers/i.test(x.innerText.trim()));
    const ph = [...document.querySelectorAll('h3')].find((x) => /pharmaverse/i.test(x.innerText));
    const p = ph.nextElementSibling.nextElementSibling;
    h.scrollIntoView({ block: 'start', behavior: 'instant' });
    window.scrollBy(0, -20);
    return true;
  });
  await page.waitForTimeout(400);
  if (block) {
    const b = await page.evaluate(() => {
      const h = [...document.querySelectorAll('h3')].find((x) => /^layers/i.test(x.innerText.trim()));
      const ph = [...document.querySelectorAll('h3')].find((x) => /pharmaverse/i.test(x.innerText));
      const p = ph.nextElementSibling.nextElementSibling;
      const a = h.getBoundingClientRect();
      const z = p.getBoundingClientRect();
      const sd = document.querySelector('button[data-layer="sdtm"]').getBoundingClientRect();
      const ad = document.querySelector('button[data-layer="adam.admiral"]').getBoundingClientRect();
      return { region: { x: a.left, y: a.top, width: Math.max(a.width, z.width), height: z.bottom - a.top }, sd: { x: sd.left, y: sd.top, width: sd.width, height: sd.height }, ad: { x: ad.left, y: ad.top, width: ad.width, height: ad.height } };
    });
    r.form.still = await still(page, 'dev-build-layers-off.png', { x: b.region.x - 20, y: b.region.y - 14, width: b.region.width + 40, height: b.region.height + 28 }, [{ ...b.sd, dy: -8 }, { ...b.ad, dy: -8 }]);
  }
  check('Build a study offers SDTM and ADaM (admiral), both left out at first', r.form.layers.every((l) => !l.missing && l.pressed === 'false' && /left out/i.test(l.says || '')), r.form.layers);
  check('the SDTM button names sdtm.oak and the ADaM button names admiral', /sdtm\.oak/.test(r.form.layers[0].title || '') && /admiral/.test(r.form.layers[1].title || ''), r.form.layers.map((l) => l.title));
  check('the builder\'s labels read Enrollment and Randomization', r.form.domains.includes('Enrollment') && r.form.domains.includes('Randomization'), r.form.domains);
  if (capture.site.beforeVersion === '0.1.0' || (kept.site && kept.site.beforeVersion === '0.1.0')) {
    check('before: the released v0.1.0 form has no SDTM or ADaM (admiral) button', r.before.layers.every((l) => l.missing), r.before.layers);
  }

  // The build, with both pressed. Real R, generous time.
  await page.evaluate(() => window.scrollTo(0, 0));
  await page.fill('input[name=name]', BUILT_NAME);
  await page.keyboard.press('Tab');
  await page.evaluate((p) => {
    const lab = [...document.querySelectorAll('*')].find((e) => e.children.length === 0 && /^Phase/.test(e.textContent.trim()));
    const b = lab && [...lab.parentElement.querySelectorAll('button')].find((x) => x.innerText.trim() === p);
    if (b) b.click();
  }, BUILD.phase);
  await page.waitForTimeout(500);
  for (const k of ['participants', 'sites', 'months', 'seed']) {
    await page.click(`input[name=${k}]`, { clickCount: 3 });
    await page.keyboard.type(String(BUILD[k]));
    await page.keyboard.press('Tab');
    await page.waitForTimeout(350);
  }
  await page.click('button[data-layer="sdtm"]');
  await page.waitForTimeout(300);
  await page.click('button[data-layer="adam.admiral"]');
  await page.waitForTimeout(300);
  r.pressed = await readLayerButtons(page);
  const r0 = t.rCount();
  const t0 = Date.now();
  await page.click('[data-action="build"]');
  try {
    await page.waitForFunction(() => [...document.querySelectorAll('button')].some((b) => b.offsetParent && /^load into the demo$/i.test(b.innerText.trim())), null, { timeout: 900000 });
    r.built = true;
  } catch {
    r.built = false;
  }
  const r1 = t.rCount();
  r.build = { seconds: +((Date.now() - t0) / 1000).toFixed(1), runtime: r1.runtime - r0.runtime, packages: r1.packages - r0.packages };
  check('a study with both layers pressed is built by R in the browser', r.built && r.build.runtime > 0, r.build);
  if (r.built) {
    await page.waitForTimeout(1500);
    r.builtIn = await page.evaluate(() => ([...document.querySelectorAll('*')].find((e) => e.children.length === 0 && /^built in /i.test(e.textContent.trim())) || {}).textContent || null);
    r.layerTable = await page.evaluate(() => {
      const h = [...document.querySelectorAll('h4')].find((x) => /what each layer holds/i.test(x.innerText));
      const tbl = h && h.parentElement.querySelector('table');
      return tbl ? [...tbl.querySelectorAll('tbody tr')].map((tr) => [...tr.children].map((td) => td.innerText.trim())) : [];
    });
    // Fold Raw, open SDTM and ADaM (admiral), and read their tables.
    const rawOpen = await page.evaluate(() => document.querySelector('button.sv-group[data-group="Raw"]')?.getAttribute('aria-expanded'));
    if (rawOpen === 'true') {
      await page.click('button.sv-group[data-group="Raw"]');
      await page.waitForTimeout(400);
    }
    r.sdtm = await readGroup(page, 'SDTM');
    r.admiral = await readGroup(page, 'ADaM (admiral)');
    const sd = await box(page, 'button.sv-group[data-group="SDTM"]');
    const ad = await box(page, 'button.sv-group[data-group="ADaM (admiral)"]');
    const table = await page.evaluate(() => {
      const h = [...document.querySelectorAll('h4')].find((x) => /what each layer holds/i.test(x.innerText));
      const b = h.parentElement.getBoundingClientRect();
      return { x: b.left, y: b.top, width: b.width, height: b.height };
    });
    r.builtStill = await still(page, 'dev-built-pharmaverse.png', { x: 0, y: 0, width: W, height: Math.min(H, Math.max(table.y + table.height, ad.y + 260) + 20) }, [sd && { ...sd, dx: -10 }, ad && { ...ad, dx: -10 }, table && { ...table, dx: -10, dy: 12 }]);
    const sdtmNames = r.sdtm.map((x) => String(x.key || "").split(":").pop());
    const admNames = r.admiral.map((x) => String(x.key || "").split(":").pop() + " " + x.name);
    const row = (layer) => r.layerTable.find((x) => x[0] === layer);
    check('the built study has an SDTM layer of three tables: DM, AE and LB', r.sdtm.length === 3 && ['DM', 'AE', 'LB'].every((n) => sdtmNames.some((s) => new RegExp(`\\b${n}\\b`).test(s))), r.sdtm);
    check('the built study has an ADaM (admiral) layer: ADSL, ADAE, ADLB and a Hy’s Law table', r.admiral.length === 4 && ['ADSL', 'ADAE', 'ADLB'].every((n) => admNames.some((s) => new RegExp(`\\b${n}\\b`).test(s))) && admNames.some((s) => /hy/i.test(s)), r.admiral);
    check('the layer table counts the two new layers', !!row('SDTM') && !!row('ADaM (admiral)') && Number(row('SDTM')[1]) === r.sdtm.length && Number(row('ADaM (admiral)')[1]) === r.admiral.length, r.layerTable);
    // Load it, and find the layers on the app's Overview tab.
    await page.locator('button:text-is("Load into the demo")').click();
    await page.waitForFunction((n) => (document.querySelector('.sva-studychip')?.innerText || '').includes(n), BUILT_NAME, { timeout: 60000 });
    await page.waitForTimeout(2000);
    await page.click('button.sva-item:has-text("Overview")');
    await page.waitForTimeout(2000);
    r.loaded = { chip: await chipName(page), groups: await page.evaluate(() => [...document.querySelectorAll('button.sv-group')].map((b) => b.getAttribute('data-group'))) };
    check('loaded into the app, the study\'s Overview tab lists the SDTM and ADaM (admiral) layers', r.loaded.chip === BUILT_NAME && r.loaded.groups.includes('SDTM') && r.loaded.groups.includes('ADaM (admiral)'), r.loaded);
  }
  r.errors = t.errors;
  await t.context.close();
  return r;
}

// ---------------------------------------------------------------- 7. the copies the app carries, read from the repository
const API = 'https://api.github.com/repos/jwildfire/';
const RAW = 'https://raw.githubusercontent.com/jwildfire/';
const UA = { 'User-Agent': 'demo-page-capture', Accept: 'application/vnd.github+json' };
async function getJson(url) {
  const res = await fetch(url, { headers: UA });
  if (!res.ok) throw new Error(`${res.status} for ${url}`);
  return res.json();
}
async function partHeld() {
  const r = { commit: capture.site.commit };
  const at = `${RAW}study.viz/${r.commit}/`;
  r.package = (await getJson(`${at}package.json`)).version;
  const sb = await getJson(`${at}site/vendor/study.builder/SOURCE.json`);
  r.builder = { version: sb.version, tag: sb.tag || sb.ref, commit: sb.commit };
  const sv = await getJson(`${at}site/vendor/safety.viz/SOURCE.json`);
  r.bundle = { version: sv.version, tag: sv.tag || sv.ref, commit: sv.commit };
  const rootSource = await fetch(`${at}SOURCE.json`, { headers: { 'User-Agent': UA['User-Agent'] } });
  r.rootSourceStatus = rootSource.status;
  r.compareDemosStatus = (await fetch(`${at}scripts/compare-demos.mjs`, { headers: { 'User-Agent': UA['User-Agent'] } })).status;
  check('the record of files copied from safety.viz, and scripts/compare-demos.mjs, are gone from the repository', r.rootSourceStatus === 404 && r.compareDemosStatus === 404, { 'SOURCE.json': r.rootSourceStatus, 'scripts/compare-demos.mjs': r.compareDemosStatus });
  check('the copy of study.builder is v0.8.1, from its release tag', r.builder.version === '0.8.1' && r.builder.tag === 'v0.8.1', r.builder);
  check('the chart bundle is safety.viz v1.14.0, from its release tag, as the footer says', r.bundle.version === '1.14.0' && r.bundle.tag === 'v1.14.0' && (capture.site.footer || (kept.site && kept.site.footer) || '').includes(`safety.viz ${r.bundle.version}`), r.bundle);
  r.footerVersion = capture.site.studyVizVersion; // recorded, not held: dev moves from 0.1.0 to 0.2.0 on the release night
  return r;
}

// ---------------------------------------------------------------- run
(async () => {
  capture.site.captured = new Date().toISOString();
  capture.site.app = BASE;
  capture.site.before = BEFORE;
  capture.site.app_is = BASE === DEV ? 'the dev site' : BASE === RELEASED ? 'the released site' : 'a build of the candidate';
  capture.site.branch = BASE === RELEASED ? 'main' : 'dev';
  capture.site.commit = process.env.COMMIT || (await getJson(`${API}study.viz/commits/${capture.site.branch}`)).sha;
  capture.build_settings = { name: BUILT_NAME, ...BUILD };

  const browser = await chromium.launch();
  capture.site.chromium = browser.version();
  const run = { home: partHome, share: partShare, studies: partStudies, ae: partAe, rbqm: partRbqm, build: partBuild, held: partHeld };
  for (const name of ALL_PARTS) {
    part = name;
    if (PARTS.includes(name)) {
      console.log(`\n== ${name}`);
      capture[name] = await run[name](browser);
    } else if (kept[name]) {
      console.log(`\n== ${name}: kept from the capture.json already here`);
      capture[name] = kept[name];
      for (const [k, v] of Object.entries(kept.checks || {})) if (v.part === name) capture.checks[k] = v;
      for (const [k, v] of Object.entries(kept.stills || {})) if (v && v.part === name) capture.stills[k] = v;
      if (name === 'home' && kept.site) for (const k of ['footer', 'studyVizVersion', 'beforeVersion']) capture.site[k] = kept.site[k];
    } else {
      check(`the part "${name}" was captured`, false, 'left out by PARTS, and no earlier capture.json holds it');
    }
  }
  part = 'run';
  await browser.close();

  // Errors on the site under review only; the released site's are recorded in its parts.
  const pageErrors = [capture.home?.here, capture.studies?.here, capture.ae?.here, capture.rbqm, capture.build].flatMap((p) => (p && p.errors) || []);
  check('no page of the site under review raised an error while it was walked', pageErrors.length === 0, pageErrors.slice(0, 5));
  const appHost = new URL(BASE).host;
  const asked = [...hosts].map((h) => (h === appHost || h === new URL(BEFORE).host ? 'the app’s own host' : h)).sort();
  capture.site.hosts = [...new Set([...(PARTS.length === ALL_PARTS.length ? [] : (kept.site && kept.site.hosts) || []), ...asked])].sort();
  const allowed = ['the app’s own host', 'webr.r-wasm.org', 'repo.r-wasm.org'];
  check('the app asked only its own host and R’s two', capture.site.hosts.every((h) => allowed.includes(h)), capture.site.hosts);
  for (const f of Object.keys(capture.stills)) if (!fs.existsSync(path.join(media, f))) check(`still present: ${f}`, false);

  fs.writeFileSync(jsonPath, JSON.stringify(capture, (k, v) => (k === 'buf' ? undefined : v), 1));
  const failed = Object.entries(capture.checks).filter(([, v]) => !v.pass);
  const total = Object.values(capture.stills).reduce((a, b) => a + ((b && b.bytes) || 0), 0);
  console.log(`\n${Object.keys(capture.checks).length - failed.length} of ${Object.keys(capture.checks).length} checks held. ${Object.keys(capture.stills).length} stills, ${(total / 1024).toFixed(0)} KB.`);
  if (failed.length) {
    console.log(`Did not hold: ${failed.map(([n]) => n).join('; ')}`);
    process.exit(1);
  }
})().catch((error) => {
  console.error(error);
  process.exit(1);
});
