// Captures what the safety.viz v1.14.0 demo page shows, and holds each thing the
// page states to what it read. v1.14.0 removes the demo app, so the page shows a
// reader what changed for them:
//
//   forward   the old demo address on the dev site lands on study.viz, with the
//             part after ? and # kept; with scripts off; the released site's
//             demo/ (still the v1.13.0 app until the release publishes)
//   gallery   the docs site's gallery on the dev site beside the released site
//   chart     one chart page (the Safety Histogram) on both, and the bundle each loads
//   domains   the Domains page on both: how many charts it lists
//   check     the required check's time and jobs, before and after the removal
//             (GitHub's public API, no token)
//
//   node capture.cjs [dir]         run from the root of an `npm ci` checkout of
//                                  safety.viz, for its Playwright (or set PLAYWRIGHT)
//
// BASE (default https://jwildfire.github.io/safety.viz/dev/) is the build under
// test; RELEASED (default https://jwildfire.github.io/safety.viz/) is the site
// it is compared with. Stills go to media/, everything read to capture.json.
// Exits 1 when a check does not hold.
const fs = require('node:fs');
const path = require('node:path');
const crypto = require('node:crypto');

const { chromium } = require(
  require.resolve('playwright', { paths: [process.env.PLAYWRIGHT || process.cwd(), process.cwd(), __dirname] })
);

const dir = process.argv[2] || __dirname;
const media = path.join(dir, 'media');
fs.mkdirSync(media, { recursive: true });

const BASE = process.env.BASE || 'https://jwildfire.github.io/safety.viz/dev/';
const RELEASED = process.env.RELEASED || 'https://jwildfire.github.io/safety.viz/';
const STUDY_VIZ = 'https://jwildfire.github.io/study.viz/';
const API = 'https://api.github.com/repos/jwildfire/safety.viz';
const W = 1400;
const H = 900;

// The required check's runs, named by the page: five pushes to dev before the
// removal (27 and 28 November), the removal's pull request head, and its merge.
const RUNS = {
  before: [46109891963, 46104684930, 46102989515, 46034435981, 46028581296],
  after: [46268159258, 46268450250]
};

const capture = { site: {}, forward: {}, gallery: {}, chart: {}, domains: {}, check: {}, stills: {}, checks: {} };
function check(name, pass, seen) {
  capture.checks[name] = { pass: Boolean(pass), seen };
  console.log(`${pass ? 'held' : 'FAILED'}  ${name}`);
}

async function getJSON(url) {
  const res = await fetch(url, { headers: { Accept: 'application/vnd.github+json', 'User-Agent': 'demo-page-capture' } });
  if (!res.ok) throw new Error(`${url}: ${res.status}`);
  return res.json();
}
async function getBytes(url) {
  const res = await fetch(url);
  if (!res.ok) throw new Error(`${url}: ${res.status}`);
  return Buffer.from(await res.arrayBuffer());
}
const sha256 = (buf) => crypto.createHash('sha256').update(buf).digest('hex');
const mmss = (ms) => {
  const s = Math.round(ms / 1000);
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;
};

async function still(page, name, opts = {}) {
  const file = `${name}.png`;
  const clip = opts.clip || { x: 0, y: 0, width: W, height: H };
  await page.screenshot({ path: path.join(media, file), clip });
  const markers = [];
  for (const sel of opts.markers || []) {
    const box = await page.locator(sel).first().boundingBox();
    if (!box) throw new Error(`${file}: no element for marker ${sel}`);
    markers.push({
      left: +(((box.x + box.width / 2 - clip.x) / clip.width) * 100).toFixed(1),
      top: +(((box.y + box.height / 2 - clip.y) / clip.height) * 100).toFixed(1)
    });
  }
  capture.stills[file] = { file, width: clip.width, height: clip.height, markers };
  return capture.stills[file];
}

// The words a reader sees in the page's main column, with the version in the
// header and footer left out, so two builds can be compared.
async function mainText(page) {
  return page.evaluate(() => {
    const m = document.querySelector('main') || document.body;
    return m.innerText.replace(/\s+/g, ' ').trim();
  });
}

(async () => {
  capture.site.captured = new Date().toISOString();
  capture.site.base = BASE;
  capture.site.released = RELEASED;

  // Which commit each site was published from: the gh-pages branch's log.
  const pages = await getJSON(`${API}/commits?sha=gh-pages&per_page=40`);
  const pub = (re) => {
    const c = pages.find((p) => re.test(p.commit.message));
    return c ? { message: c.commit.message.split('\n')[0], at: c.commit.committer.date } : null;
  };
  capture.site.devPublish = pub(/^Publish dev from /);
  capture.site.rootPublish = pub(/^Publish \. from /);
  capture.site.devCommit = (capture.site.devPublish.message.match(/from ([0-9a-f]+)/) || [])[1];
  capture.site.rootCommit = (capture.site.rootPublish.message.match(/from ([0-9a-f]+)/) || [])[1];
  const tags = await getJSON(`${API}/tags?per_page=10`);
  capture.site.latestTags = tags.slice(0, 3).map((t) => ({ name: t.name, sha: t.commit.sha }));
  capture.site.v114Tagged = tags.some((t) => t.name === 'v1.14.0');
  const rootTag = tags.find((t) => t.commit.sha.startsWith(capture.site.rootCommit));
  capture.site.rootTag = rootTag ? rootTag.name : null;

  const browser = await chromium.launch();
  capture.site.browser = `Chromium ${browser.version()}`;
  const ctx = await browser.newContext({ viewport: { width: W, height: H }, deviceScaleFactor: 1, colorScheme: 'light' });
  const page = await ctx.newPage();

  // ------------------------------------------------------------ forward
  const tries = [
    { from: `${BASE}demo/#rbqm`, want: `${STUDY_VIZ}#rbqm` },
    { from: `${BASE}demo/?x=1#rbqm`, want: `${STUDY_VIZ}?x=1#rbqm` },
    { from: `${BASE}demo/index.html#rbqm`, want: `${STUDY_VIZ}#rbqm` },
    { from: `${BASE}demo/safety.viz-app.html`, want: `${STUDY_VIZ}study.viz-app.html` }
  ];
  capture.forward.tries = [];
  for (const t of tries) {
    await page.goto(t.from, { waitUntil: 'domcontentloaded' });
    await page.waitForURL((u) => u.href.startsWith(STUDY_VIZ), { timeout: 20000 }).catch(() => {});
    const landed = page.url();
    capture.forward.tries.push({ ...t, landed });
    check(`${t.from.replace(BASE, 'dev/')} lands on ${t.want}`, landed === t.want, landed);
  }

  // The first one again, for the still: study.viz's RBQM tab.
  await page.goto(`${BASE}demo/#rbqm`, { waitUntil: 'domcontentloaded' });
  await page.waitForURL((u) => u.href.startsWith(STUDY_VIZ), { timeout: 20000 });
  await page.waitForLoadState('networkidle').catch(() => {});
  await page.waitForTimeout(1500);
  const landedTab = await page.evaluate(() => {
    const rbqm = document.querySelector('button.sva-view-tab');
    return { title: document.title, rbqmTab: rbqm ? rbqm.textContent.replace(/\s+/g, ' ').trim() : null };
  });
  capture.forward.landed = { url: page.url(), ...landedTab };
  check('the landed page is study.viz, open on its RBQM tab', /^RBQM · study\.viz/.test(landedTab.title), landedTab);
  await still(page, 'landed-rbqm', { markers: ['button.sva-view-tab'] });

  // The forwarding page itself, as served (read, not drawn: it leaves at once).
  const fwdHtml = (await getBytes(`${BASE}demo/`)).toString('utf8');
  capture.forward.page = {
    title: (fwdHtml.match(/<title>([^<]*)<\/title>/) || [])[1],
    sentence: (fwdHtml.match(/<p>([^<]*)</) || [])[1].trim(),
    script: (fwdHtml.match(/<script>([^<]*)<\/script>/) || [])[1],
    noscript: /<noscript><meta http-equiv="refresh"/.test(fwdHtml)
  };
  check('the forwarding page carries a script that keeps ? and #', /location\.search \+ location\.hash/.test(capture.forward.page.script || ''), capture.forward.page.script);

  // With scripts off: the meta refresh, which cannot keep ? and #.
  const noJs = await browser.newContext({ viewport: { width: W, height: H }, javaScriptEnabled: false });
  const np = await noJs.newPage();
  await np.goto(`${BASE}demo/#rbqm`, { waitUntil: 'domcontentloaded' });
  await np.waitForURL((u) => u.href.startsWith(STUDY_VIZ), { timeout: 20000 }).catch(() => {});
  capture.forward.noScript = { from: `${BASE}demo/#rbqm`, landed: np.url() };
  check('with scripts off, dev/demo/#rbqm lands on study.viz’s first page', np.url() === STUDY_VIZ, np.url());
  await noJs.close();

  // The released site's demo/: v1.13.0's app until v1.14.0 publishes.
  await page.goto(`${RELEASED}demo/#rbqm`, { waitUntil: 'domcontentloaded' });
  await page.waitForTimeout(4000);
  capture.forward.released = { from: `${RELEASED}demo/#rbqm`, landed: page.url(), title: await page.title() };
  const rootForwards = page.url().startsWith(STUDY_VIZ);
  capture.forward.released.forwards = rootForwards;
  check(
    'the released site’s demo/ forwards only once v1.14.0 is published',
    rootForwards === capture.site.v114Tagged || (rootForwards && capture.site.rootTag === 'v1.14.0'),
    capture.forward.released
  );

  // ------------------------------------------------------------ gallery
  const readGallery = async (base) => {
    await page.goto(base, { waitUntil: 'networkidle' });
    return page.evaluate(() => ({
      version: (document.querySelector('.site-version') || {}).textContent,
      demoLink: (document.querySelector('a.nav-app') || {}).href,
      cards: [...document.querySelectorAll('.card')].map((c) => ({
        name: (c.querySelector('h2, h3') || c).textContent.replace(/\s+/g, ' ').trim(),
        cls: c.className
      }))
    }));
  };
  capture.gallery.released = await readGallery(RELEASED);
  capture.gallery.released.text = await mainText(page);
  capture.gallery.dev = await readGallery(BASE);
  capture.gallery.dev.text = await mainText(page);
  await still(page, 'gallery-dev', { markers: ['a.nav-app', '.card'] });
  const sameCards = JSON.stringify(capture.gallery.dev.cards) === JSON.stringify(capture.gallery.released.cards);
  capture.gallery.sameCards = sameCards;
  capture.gallery.sameText = capture.gallery.dev.text === capture.gallery.released.text;
  // Words that differ, position by position. The one change allowed beside
  // the Demo app link is the spelling of enroll (safety.viz #450), if dev has it.
  const wd = capture.gallery.dev.text.split(' ');
  const wr = capture.gallery.released.text.split(' ');
  capture.gallery.wordDiffs = wd.length === wr.length ? wd.map((w, i) => (w === wr[i] ? null : { released: wr[i], dev: w })).filter(Boolean) : 'different length';
  const onlySpelling =
    Array.isArray(capture.gallery.wordDiffs) && capture.gallery.wordDiffs.every((d) => /^enrol/i.test(d.released) && /^enroll/i.test(d.dev));
  check('the gallery lists the same cards on dev as on the released site', sameCards && capture.gallery.dev.cards.length > 0, capture.gallery.dev.cards.length);
  check('the gallery’s words are the same on dev as on the released site, but for the spelling of enroll', onlySpelling, capture.gallery.wordDiffs);
  check('dev’s Demo app link opens study.viz', capture.gallery.dev.demoLink === STUDY_VIZ, capture.gallery.dev.demoLink);

  // ------------------------------------------------------------ chart page
  const readChart = async (base) => {
    await page.goto(`${base}histogram/`, { waitUntil: 'networkidle' });
    await page.waitForTimeout(1500);
    const r = await page.evaluate(() => ({
      title: document.title,
      bundle: [...document.scripts].map((s) => s.src).find((s) => /safety\.viz\.js$/.test(s)),
      canvases: document.querySelectorAll('canvas').length
    }));
    r.text = await mainText(page);
    r.bundleSha256 = sha256(await getBytes(r.bundle));
    return r;
  };
  capture.chart.released = await readChart(RELEASED);
  capture.chart.dev = await readChart(BASE);
  await still(page, 'histogram-dev', {});
  check('the Safety Histogram page draws on dev', capture.chart.dev.canvases > 0, capture.chart.dev.canvases);
  capture.chart.sameText = capture.chart.dev.text === capture.chart.released.text;
  check('the Safety Histogram page’s words are the same on dev as on the released site', capture.chart.sameText, null);
  capture.chart.sameBundle = capture.chart.dev.bundleSha256 === capture.chart.released.bundleSha256;
  check('the chart bundle dev serves is byte for byte the released one', capture.chart.sameBundle, [capture.chart.dev.bundle, capture.chart.released.bundle]);
  // The bundle v1.13.0 committed, from its tag.
  const tagBundle = await getBytes('https://raw.githubusercontent.com/jwildfire/safety.viz/v1.13.0/dist/safety.viz-1.13.0/safety.viz.js');
  capture.chart.tagSha256 = sha256(tagBundle);
  check('the bundle served is the one tagged v1.13.0', capture.chart.dev.bundleSha256 === capture.chart.tagSha256, capture.chart.tagSha256);

  // ------------------------------------------------------------ domains
  const readDomains = async (base) => {
    await page.goto(`${base}domains/`, { waitUntil: 'networkidle' });
    return page.evaluate(() => {
      const t = document.body.innerText;
      return {
        feeds: (t.match(/feeds all (\d+) charts/) || [])[1],
        rows: document.querySelectorAll('.chart-needs').length,
        sections: [...document.querySelectorAll('main h2')].map((h) => h.textContent.replace(/\s+/g, ' ').trim())
      };
    });
  };
  capture.domains.released = await readDomains(RELEASED);
  capture.domains.dev = await readDomains(BASE);
  await page.goto(`${BASE}domains/`, { waitUntil: 'networkidle' });
  await still(page, 'domains-dev', { clip: { x: 0, y: 0, width: W, height: 390 } });
  await page.goto(`${RELEASED}domains/`, { waitUntil: 'networkidle' });
  await still(page, 'domains-released', { clip: { x: 0, y: 0, width: W, height: 390 } });
  check('dev’s Domains page lists 13 charts', capture.domains.dev.feeds === '13' && capture.domains.dev.rows === 13, capture.domains.dev);
  check('the released Domains page lists 18', capture.domains.released.feeds === '18', capture.domains.released);

  await browser.close();

  // ------------------------------------------------------------ the check
  const readRun = async (id) => {
    const r = await getJSON(`${API}/actions/runs/${id}`);
    const j = await getJSON(`${API}/actions/runs/${id}/jobs`);
    return {
      id,
      url: r.html_url,
      event: r.event,
      branch: r.head_branch,
      sha: r.head_sha,
      conclusion: r.conclusion,
      started: r.run_started_at,
      ended: r.updated_at,
      wall: mmss(new Date(r.updated_at) - new Date(r.run_started_at)),
      wallSeconds: Math.round((new Date(r.updated_at) - new Date(r.run_started_at)) / 1000),
      jobs: j.jobs.map((x) => x.name)
    };
  };
  capture.check.before = [];
  for (const id of RUNS.before) capture.check.before.push(await readRun(id));
  capture.check.after = [];
  for (const id of RUNS.after) capture.check.after.push(await readRun(id));
  // The clone: files at the v1.13.0 tag and at the commit the removal merged
  // as, and the npm scripts each package.json lists.
  const devSha = capture.check.after[1].sha;
  const tree = async (ref) => {
    const t = await getJSON(`${API}/git/trees/${ref}?recursive=1`);
    if (t.truncated) throw new Error(`tree of ${ref} is truncated`);
    const files = t.tree.filter((x) => x.type === 'blob').map((x) => x.path);
    return {
      count: files.length,
      srcApp: files.filter((f) => f.startsWith('src/app/')).length,
      vendor: files.filter((f) => f.startsWith('site/vendor/')).length,
      files
    };
  };
  const tTag = await tree('v1.13.0');
  const tDev = await tree(devSha);
  const devSet = new Set(tDev.files);
  const tagSet = new Set(tTag.files);
  capture.clone = {
    tag: { ref: 'v1.13.0', files: tTag.count, srcApp: tTag.srcApp, vendor: tTag.vendor },
    dev: { ref: devSha, files: tDev.count, srcApp: tDev.srcApp, vendor: tDev.vendor },
    gone: tTag.files.filter((f) => !devSet.has(f)).length,
    added: tDev.files.filter((f) => !tagSet.has(f)).length
  };
  const scripts = async (ref) =>
    Object.keys(JSON.parse((await getBytes(`https://raw.githubusercontent.com/jwildfire/safety.viz/${ref}/package.json`)).toString('utf8')).scripts);
  const sTag = await scripts('v1.13.0');
  const sDev = await scripts(devSha);
  capture.clone.scriptsGone = sTag.filter((s) => !sDev.includes(s));
  capture.clone.scriptsKept = sDev;
  check('the removal’s commit has no src/app/ and no site/vendor/', tDev.srcApp === 0 && tDev.vendor === 0, capture.clone.dev);
  check('the removal’s package.json lists no app script', !sDev.some((s) => /^(build:app|demo|demo-path)$|:check-source$/.test(s)), sDev);

  check('every run named passed', [...capture.check.before, ...capture.check.after].every((r) => r.conclusion === 'success'), null);
  check('the runs before had four jobs and the runs after three', capture.check.before.every((r) => r.jobs.length === 4) && capture.check.after.every((r) => r.jobs.length === 3), [capture.check.before[0].jobs, capture.check.after[0].jobs]);

  fs.writeFileSync(path.join(dir, 'capture.json'), JSON.stringify(capture, null, 2) + '\n');
  const failed = Object.values(capture.checks).filter((v) => !v.pass).length;
  console.log(`${Object.keys(capture.checks).length - failed} of ${Object.keys(capture.checks).length} checks held; ${Object.keys(capture.stills).length} stills.`);
  process.exit(failed ? 1 : 0);
})().catch((e) => {
  console.error(e);
  process.exit(1);
});
