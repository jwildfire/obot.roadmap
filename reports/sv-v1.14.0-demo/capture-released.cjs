// The second capture, after the release: reads safety.viz's released site as it
// is once v1.14.0 is published, and holds each thing the page states about it
// to what it read. The first capture (capture.cjs, capture.json) compared the
// dev site with the released site while that was still v1.13.0; it cannot be
// taken again, so this one leaves it and its stills alone.
//
//   forward   old demo addresses on the released site land on study.viz, with
//             the part after ? and # kept; with scripts off
//   home      the released home page: its version, its chart pages, where its
//             Demo app link points
//   domains   the released Domains page: how many charts it says the tables feed
//   bundle    the bundle the released site serves, the one tagged v1.14.0 and
//             the one tagged v1.13.0, byte for byte
//   release   the tag v1.14.0, its commit, the release's name and published time
//             (GitHub's public API, no token)
//
//   node capture-released.cjs [dir]   run from the root of an `npm ci` checkout of
//                                     safety.viz, for its Playwright (or set PLAYWRIGHT)
//
// RELEASED (default https://jwildfire.github.io/safety.viz/) is the site read.
// One still goes to media/, everything read to capture-released.json.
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

const RELEASED = process.env.RELEASED || 'https://jwildfire.github.io/safety.viz/';
const STUDY_VIZ = 'https://jwildfire.github.io/study.viz/';
const API = 'https://api.github.com/repos/jwildfire/safety.viz';
const RAW = 'https://raw.githubusercontent.com/jwildfire/safety.viz';
const TAG = 'v1.14.0';
const W = 1400;
const H = 900;

const capture = { site: {}, forward: {}, home: {}, domains: {}, bundle: {}, release: {}, stills: {}, checks: {} };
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

(async () => {
  capture.site.captured = new Date().toISOString();
  capture.site.released = RELEASED;

  // ------------------------------------------------------------ release
  const ref = await getJSON(`${API}/git/ref/tags/${TAG}`);
  let tagCommit = ref.object.sha;
  if (ref.object.type === 'tag') tagCommit = (await getJSON(ref.object.url)).object.sha;
  const rel = await getJSON(`${API}/releases/tags/${TAG}`);
  capture.release = {
    tag: TAG,
    commit: tagCommit,
    name: rel.name,
    published: rel.published_at,
    url: rel.html_url,
    draft: rel.draft,
    prerelease: rel.prerelease
  };
  check(`the tag ${TAG} exists and names a commit`, /^[0-9a-f]{40}$/.test(tagCommit), tagCommit);
  check(`the release ${TAG} is published, not a draft or pre-release`, Boolean(rel.published_at) && !rel.draft && !rel.prerelease, capture.release);

  // Which commit the released site was published from: the gh-pages branch's log.
  const pages = await getJSON(`${API}/commits?sha=gh-pages&per_page=40`);
  const rootPub = pages.find((p) => /^Publish \. from /.test(p.commit.message));
  capture.site.rootPublish = rootPub ? { message: rootPub.commit.message.split('\n')[0], at: rootPub.commit.committer.date } : null;
  capture.site.rootCommit = rootPub ? (rootPub.commit.message.match(/from ([0-9a-f]+)/) || [])[1] : null;
  check(`the released site was last published from ${TAG}’s commit`, Boolean(capture.site.rootCommit) && tagCommit.startsWith(capture.site.rootCommit), capture.site.rootPublish);

  const browser = await chromium.launch();
  capture.site.browser = `Chromium ${browser.version()}`;
  const ctx = await browser.newContext({ viewport: { width: W, height: H }, deviceScaleFactor: 1, colorScheme: 'light' });
  const page = await ctx.newPage();

  // ------------------------------------------------------------ forward
  const tries = [
    { from: `${RELEASED}demo/#rbqm`, want: `${STUDY_VIZ}#rbqm` },
    { from: `${RELEASED}demo/?x=1#rbqm`, want: `${STUDY_VIZ}?x=1#rbqm` },
    { from: `${RELEASED}demo/index.html#rbqm`, want: `${STUDY_VIZ}#rbqm` },
    { from: `${RELEASED}demo/safety.viz-app.html`, want: `${STUDY_VIZ}study.viz-app.html` },
    { from: `${RELEASED}demo/safety.viz-app.html?x=1#histogram`, want: `${STUDY_VIZ}study.viz-app.html?x=1#histogram` }
  ];
  capture.forward.tries = [];
  for (const t of tries) {
    await page.goto(t.from, { waitUntil: 'domcontentloaded' });
    await page.waitForURL((u) => u.href.startsWith(STUDY_VIZ), { timeout: 20000 }).catch(() => {});
    const landed = page.url();
    capture.forward.tries.push({ ...t, landed });
    check(`${t.from.replace(RELEASED, 'released/')} lands on ${t.want}`, landed === t.want, landed);
  }

  // The first one again, for the still: study.viz's RBQM tab.
  await page.goto(`${RELEASED}demo/#rbqm`, { waitUntil: 'domcontentloaded' });
  await page.waitForURL((u) => u.href.startsWith(STUDY_VIZ), { timeout: 20000 });
  await page.waitForLoadState('networkidle').catch(() => {});
  await page.waitForTimeout(1500);
  capture.forward.landed = { url: page.url(), title: await page.title() };
  check('the landed page is study.viz, open on its RBQM tab', /^RBQM · study\.viz/.test(capture.forward.landed.title), capture.forward.landed);
  await still(page, 'landed-rbqm-released', { markers: ['button.sva-view-tab'] });

  // With scripts off: the meta refresh, which cannot keep ? and #.
  const noJs = await browser.newContext({ viewport: { width: W, height: H }, javaScriptEnabled: false });
  const np = await noJs.newPage();
  await np.goto(`${RELEASED}demo/#rbqm`, { waitUntil: 'domcontentloaded' });
  await np.waitForURL((u) => u.href.startsWith(STUDY_VIZ), { timeout: 20000 }).catch(() => {});
  capture.forward.noScript = { from: `${RELEASED}demo/#rbqm`, landed: np.url() };
  check('with scripts off, released/demo/#rbqm lands on study.viz’s first page', np.url() === STUDY_VIZ, np.url());
  await noJs.close();

  // ------------------------------------------------------------ home
  await page.goto(RELEASED, { waitUntil: 'networkidle' });
  capture.home = await page.evaluate(() => {
    const cards = [...document.querySelectorAll('.card')];
    const pages = [...new Set(cards.map((c) => (c.querySelector('a.card-thumb') || {}).href).filter(Boolean))];
    return {
      version: ((document.querySelector('.site-version') || {}).textContent || '').trim(),
      demoLink: (document.querySelector('a.nav-app') || {}).href,
      cards: cards.length,
      chartPages: pages.length,
      pages
    };
  });
  check(`the released home page shows ${TAG}`, capture.home.version === TAG, capture.home.version);
  check('the released home page links 14 chart pages', capture.home.cards === 14 && capture.home.chartPages === 14, [capture.home.cards, capture.home.chartPages]);
  check('the released Demo app link opens study.viz', capture.home.demoLink === STUDY_VIZ, capture.home.demoLink);

  // ------------------------------------------------------------ domains
  await page.goto(`${RELEASED}domains/`, { waitUntil: 'networkidle' });
  capture.domains = await page.evaluate(() => {
    const t = document.body.innerText;
    return {
      feeds: (t.match(/feeds all (\d+) charts/) || [])[1],
      rows: document.querySelectorAll('.chart-needs').length,
      bioSection: [...document.querySelectorAll('main h2')].some((h) => /bio\.viz/i.test(h.textContent))
    };
  });
  check('the released Domains page lists 13 charts', capture.domains.feeds === '13' && capture.domains.rows === 13 && !capture.domains.bioSection, capture.domains);

  await browser.close();

  // ------------------------------------------------------------ bundle
  const served = `${RELEASED}dist/safety.viz-1.14.0/safety.viz.js`;
  const tagged = `${RAW}/${TAG}/dist/safety.viz-1.14.0/safety.viz.js`;
  const older = `${RAW}/v1.13.0/dist/safety.viz-1.13.0/safety.viz.js`;
  capture.bundle = {
    served: { url: served, sha256: sha256(await getBytes(served)) },
    tagged: { url: tagged, sha256: sha256(await getBytes(tagged)) },
    v113: { url: older, sha256: sha256(await getBytes(older)) }
  };
  check('the bundle the released site serves is the one tagged v1.14.0', capture.bundle.served.sha256 === capture.bundle.tagged.sha256, capture.bundle.served.sha256);
  check('the bundle tagged v1.14.0 is byte for byte the one tagged v1.13.0', capture.bundle.tagged.sha256 === capture.bundle.v113.sha256, capture.bundle.v113.sha256);

  fs.writeFileSync(path.join(dir, 'capture-released.json'), JSON.stringify(capture, null, 2) + '\n');
  const failed = Object.values(capture.checks).filter((v) => !v.pass).length;
  console.log(`${Object.keys(capture.checks).length - failed} of ${Object.keys(capture.checks).length} checks held; ${Object.keys(capture.stills).length} still.`);
  process.exit(failed ? 1 : 0);
})().catch((e) => {
  console.error(e);
  process.exit(1);
});
