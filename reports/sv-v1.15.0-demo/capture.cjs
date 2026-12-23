// Captures what the safety.viz v1.15.0 demo page shows, and holds each thing the
// page states to what it read. v1.15.0 carries one change: every page of the
// docs site carries link-share tags naming one picture, share.png, so a link to
// the site shows a picture when it is pasted into a chat or a post.
//
//   picture   share.png as the dev site serves it: status, type, size in pixels
//             and bytes (copied to media/share.png as served)
//   tags      the eleven tags in the head of three pages of different kinds
//             (home, one chart page, one guide) on the dev site, beside the
//             same pages on the released site
//   walk      every page reachable from the dev home page by following the
//             site's own links, read as served (no script run, as a link
//             preview reads it): how many carry all eleven tags
//   same      the Safety Histogram page on both sites: its words, that it
//             draws, and the chart bundle it loads
//
//   node capture.cjs [dir]       PLAYWRIGHT may name a folder whose
//                                node_modules holds Playwright
//
// BASE (default https://jwildfire.github.io/safety.viz/dev/) is the build under
// test; RELEASED (default https://jwildfire.github.io/safety.viz/) is the site
// it is compared with. Stills go to media/, everything read to capture.json.
// The version each site shows is read from its home page, never assumed: no
// check fails because the dev site moved from 1.14.0 to 1.15.0. Exits 1 when a
// check does not hold.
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
const API = 'https://api.github.com/repos/jwildfire/safety.viz';
const W = 1400;
const H = 900;
const MAX_PAGES = 400;

// The eleven tags, in the order the page lists them.
const TAGS = [
  'description',
  'og:type',
  'og:site_name',
  'og:title',
  'og:description',
  'og:url',
  'og:image',
  'og:image:width',
  'og:image:height',
  'og:image:alt',
  'twitter:card'
];
// Three pages of different kinds.
const SAMPLES = [
  { key: 'home', kind: 'The home page (the gallery)', path: '' },
  { key: 'chart', kind: 'A chart page (the Safety Histogram)', path: 'histogram/' },
  { key: 'guide', kind: 'A guide (Architecture)', path: 'architecture.html' }
];

const capture = { site: {}, picture: {}, samples: {}, walk: {}, same: {}, stills: {}, checks: {} };
function check(name, pass, seen) {
  capture.checks[name] = { pass: Boolean(pass), seen };
  console.log(`${pass ? 'held' : 'FAILED'}  ${name}`);
}

async function getJSON(url) {
  const res = await fetch(url, { headers: { Accept: 'application/vnd.github+json', 'User-Agent': 'demo-page-capture' } });
  if (!res.ok) throw new Error(`${url}: ${res.status}`);
  return res.json();
}
async function get(url) {
  const res = await fetch(url, { redirect: 'follow' });
  const body = Buffer.from(await res.arrayBuffer());
  return { status: res.status, type: (res.headers.get('content-type') || '').split(';')[0], url: res.url, body };
}
const sha256 = (buf) => crypto.createHash('sha256').update(buf).digest('hex');
const unescape = (s) =>
  s
    .replace(/&quot;/g, '"')
    .replace(/&#39;|&#x27;/g, "'")
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&amp;/g, '&');

// The head as served: the eleven tags, the title, and the links in the page.
function readHead(html) {
  const head = (html.match(/<head[\s\S]*?<\/head>/i) || [''])[0];
  const tags = {};
  for (const m of head.matchAll(/<meta\b[^>]*>/gi)) {
    const attr = (n) => {
      const r = m[0].match(new RegExp(`\\s${n}\\s*=\\s*"([^"]*)"`, 'i'));
      return r ? unescape(r[1]) : null;
    };
    const key = attr('property') || attr('name');
    const content = attr('content');
    if (key && content !== null && TAGS.includes(key) && !(key in tags)) tags[key] = content;
  }
  const title = (head.match(/<title>([^<]*)<\/title>/i) || [])[1];
  return { tags, title: title ? unescape(title).trim() : null };
}
const isHttps = (u) => /^https:\/\/[^/\s]+\//.test(u || '');
const whichSite = (u) => (!u ? 'none' : u.startsWith(BASE) ? 'dev' : u.startsWith(RELEASED) ? 'released' : 'elsewhere');
// A page's own address, as a link would name it: index.html dropped.
const ownPath = (u) => u.replace(/index\.html$/, '');

// PNG size from its IHDR chunk.
function pngSize(buf) {
  const sig = buf.subarray(0, 8).toString('hex') === '89504e470d0a1a0a';
  return { png: sig, width: sig ? buf.readUInt32BE(16) : null, height: sig ? buf.readUInt32BE(20) : null };
}

(async () => {
  capture.site.captured = new Date().toISOString();
  capture.site.base = BASE;
  capture.site.released = RELEASED;

  // Which commit each site was published from: the gh-pages branch's log.
  try {
    const pages = await getJSON(`${API}/commits?sha=gh-pages&per_page=60`);
    const pub = (re) => {
      const c = pages.find((p) => re.test(p.commit.message));
      return c ? { message: c.commit.message.split('\n')[0], at: c.commit.committer.date } : null;
    };
    capture.site.devPublish = pub(/^Publish dev from /);
    capture.site.rootPublish = pub(/^Publish \. from /);
    capture.site.devCommit = capture.site.devPublish ? (capture.site.devPublish.message.match(/from ([0-9a-f]+)/) || [])[1] : null;
    capture.site.rootCommit = capture.site.rootPublish ? (capture.site.rootPublish.message.match(/from ([0-9a-f]+)/) || [])[1] : null;
    const tags = await getJSON(`${API}/tags?per_page=10`);
    capture.site.latestTags = tags.slice(0, 3).map((t) => ({ name: t.name, sha: t.commit.sha }));
    const rootTag = capture.site.rootCommit ? tags.find((t) => t.commit.sha.startsWith(capture.site.rootCommit)) : null;
    capture.site.rootTag = rootTag ? rootTag.name : null;
  } catch (e) {
    capture.site.apiError = String(e.message || e);
  }

  // The version each home page shows in its header.
  const version = (html) => ((html.match(/class="site-version"[^>]*>([^<]*)</) || [])[1] || '').trim();
  const devHome = await get(BASE);
  const relHome = await get(RELEASED);
  capture.site.devVersion = version(devHome.body.toString('utf8'));
  capture.site.releasedVersion = version(relHome.body.toString('utf8'));
  check('both home pages show a version', /^v\d+\.\d+\.\d+$/.test(capture.site.devVersion) && /^v\d+\.\d+\.\d+$/.test(capture.site.releasedVersion), [capture.site.devVersion, capture.site.releasedVersion]);
  // The released site is "before" while it is v1.14.0 or older.
  const vnum = (v) => v.replace(/^v/, '').split('.').map(Number);
  const [ma, mi] = vnum(capture.site.releasedVersion || 'v0.0.0');
  const releasedIsBefore = ma < 1 || (ma === 1 && mi < 15);
  capture.site.releasedIsBefore = releasedIsBefore;

  // ------------------------------------------------------------ the picture
  const pic = await get(`${BASE}share.png`);
  const size = pngSize(pic.body);
  capture.picture.dev = { url: `${BASE}share.png`, status: pic.status, type: pic.type, bytes: pic.body.length, sha256: sha256(pic.body), ...size };
  check('the dev site serves share.png as image/png', pic.status === 200 && pic.type === 'image/png', [pic.status, pic.type]);
  check('share.png is a PNG of 1200 by 630 pixels', size.png && size.width === 1200 && size.height === 630, size);
  check('share.png is under 1 MB', pic.body.length < 1000000, pic.body.length);
  if (pic.status === 200) {
    fs.writeFileSync(path.join(media, 'share.png'), pic.body);
    capture.stills['share.png'] = { file: 'share.png', width: size.width, height: size.height, markers: [], served: true };
  }
  const relPic = await get(`${RELEASED}share.png`);
  capture.picture.released = { url: `${RELEASED}share.png`, status: relPic.status, type: relPic.type, bytes: relPic.body.length, sha256: relPic.status === 200 ? sha256(relPic.body) : null };
  check(
    releasedIsBefore ? 'the released site has no share.png yet (404)' : 'the released site serves the same share.png',
    releasedIsBefore ? relPic.status === 404 : relPic.status === 200 && capture.picture.released.sha256 === capture.picture.dev.sha256,
    [relPic.status, capture.site.releasedVersion]
  );

  // ------------------------------------------------------------ three pages
  for (const s of SAMPLES) {
    const d = await get(BASE + s.path);
    const r = await get(RELEASED + s.path);
    const dh = readHead(d.body.toString('utf8'));
    const rh = readHead(r.body.toString('utf8'));
    capture.samples[s.key] = {
      kind: s.kind,
      path: s.path,
      dev: { url: BASE + s.path, status: d.status, title: dh.title, tags: dh.tags },
      released: { url: RELEASED + s.path, status: r.status, title: rh.title, tags: rh.tags },
      ogUrlSite: whichSite(dh.tags['og:url']),
      ogImageSite: whichSite(dh.tags['og:image'])
    };
    const missing = TAGS.filter((t) => !(t in dh.tags));
    check(`dev: ${s.kind} carries all eleven tags`, d.status === 200 && missing.length === 0, missing);
    check(`dev: ${s.kind} names og:url and og:image as full https addresses`, isHttps(dh.tags['og:url']) && isHttps(dh.tags['og:image']), [dh.tags['og:url'], dh.tags['og:image']]);
    const relOg = TAGS.filter((t) => t !== 'description' && t in rh.tags);
    if (releasedIsBefore) check(`released: ${s.kind} carries none of the ten link-share tags yet`, r.status === 200 && relOg.length === 0, relOg);
  }

  // ------------------------------------------------------------ the walk
  // Breadth first from the home page, following every link that stays under
  // BASE, read as served. Only pages (an address ending in / or .html).
  const seen = new Set();
  const queue = [BASE];
  const pages = [];
  while (queue.length && pages.length < MAX_PAGES) {
    const u = queue.shift();
    if (seen.has(u)) continue;
    seen.add(u);
    const res = await get(u);
    if (res.status !== 200 || res.type !== 'text/html') {
      pages.push({ path: u.replace(BASE, ''), status: res.status, type: res.type });
      continue;
    }
    const html = res.body.toString('utf8');
    const h = readHead(html);
    const missing = TAGS.filter((t) => !(t in h.tags));
    pages.push({
      path: u.replace(BASE, '') || '(home)',
      status: res.status,
      missing,
      title: h.title,
      ogTitle: h.tags['og:title'] || null,
      descSame: h.tags.description === h.tags['og:description'],
      titleSame: h.title === h.tags['og:title'],
      ogUrl: h.tags['og:url'] || null,
      ogImage: h.tags['og:image'] || null,
      card: h.tags['twitter:card'] || null,
      w: h.tags['og:image:width'] || null,
      hgt: h.tags['og:image:height'] || null,
      ogUrlIsOwn: h.tags['og:url'] === ownPath(RELEASED + u.replace(BASE, ''))
    });
    const body = html.replace(/<head[\s\S]*?<\/head>/i, '');
    for (const m of body.matchAll(/\shref="([^"]+)"/g)) {
      let next;
      try {
        next = new URL(m[1], u);
      } catch {
        continue;
      }
      next.hash = '';
      next.search = '';
      // A folder and its index.html are one page: count it once.
      const s = ownPath(next.href);
      if (!s.startsWith(BASE)) continue;
      if (!/(\/|\.html)$/.test(s)) continue;
      if (/\/pr\//.test(s.slice(BASE.length - 1))) continue;
      if (!seen.has(s) && !queue.includes(s)) queue.push(s);
    }
  }
  const html200 = pages.filter((p) => p.status === 200 && p.missing);
  const full = html200.filter((p) => p.missing.length === 0);
  const ogUrls = html200.map((p) => p.ogUrl);
  const images = [...new Set(html200.map((p) => p.ogImage))];
  capture.walk = {
    how: 'Followed every link from the dev home page that stays under the dev site, page after page, until no new page was found, counting a folder and its index.html as one page; read each as served, with no script run.',
    found: pages.length,
    pages: html200.length,
    notPages: pages.filter((p) => !p.missing).map((p) => ({ path: p.path, status: p.status, type: p.type })),
    allEleven: full.length,
    lacking: html200.filter((p) => p.missing.length).map((p) => ({ path: p.path, missing: p.missing })),
    distinctOgUrls: new Set(ogUrls).size,
    distinctTitles: new Set(html200.map((p) => p.ogTitle)).size,
    images,
    ogUrlSites: [...new Set(ogUrls.map(whichSite))],
    capped: pages.length >= MAX_PAGES,
    list: html200.map((p) => ({ path: p.path, title: p.title, ogUrl: p.ogUrl, missing: p.missing }))
  };
  check('the walk found more than the three pages above', html200.length > 3, html200.length);
  check('every page the walk read carries all eleven tags', full.length === html200.length && !capture.walk.capped, `${full.length} of ${html200.length}`);
  check('every page names one picture, share.png, by a full https address', images.length === 1 && isHttps(images[0]) && /\/share\.png$/.test(images[0]), images);
  check('every page’s twitter:card is summary_large_image, with og:image:width 1200 and og:image:height 630', html200.every((p) => p.card === 'summary_large_image' && p.w === '1200' && p.hgt === '630'), null);
  check('every page has its own og:url', capture.walk.distinctOgUrls === html200.length, capture.walk.distinctOgUrls);
  check('every page’s og:title is its own title and og:description its own description', html200.every((p) => p.titleSame && p.descSame), html200.filter((p) => !(p.titleSame && p.descSame)).map((p) => p.path));
  check('every og:url is the page’s own address on the released site', html200.every((p) => p.ogUrlIsOwn), html200.filter((p) => !p.ogUrlIsOwn).map((p) => [p.path, p.ogUrl]));
  // The picture the tags name, fetched at that address.
  const named = images[0] ? await get(images[0]) : { status: null, type: null, body: Buffer.alloc(0) };
  capture.picture.named = { url: images[0] || null, site: whichSite(images[0]), status: named.status, type: named.type, sha256: named.status === 200 ? sha256(named.body) : null };

  // ------------------------------------------------------------ same chart page
  const browser = await chromium.launch();
  capture.site.browser = `Chromium ${browser.version()}`;
  const ctx = await browser.newContext({ viewport: { width: W, height: H }, deviceScaleFactor: 1, colorScheme: 'light' });
  const page = await ctx.newPage();
  // The site's two versions, without the v, so a version bump alone is not a difference.
  const vers = [...new Set([capture.site.devVersion, capture.site.releasedVersion].map((v) => v.replace(/^v/, '')))];
  const norm = (t) => vers.reduce((s, v) => s.split(v).join('X.Y.Z'), t);
  const readChart = async (base) => {
    await page.goto(`${base}histogram/`, { waitUntil: 'networkidle' });
    await page.waitForTimeout(1500);
    const r = await page.evaluate(() => ({
      title: document.title,
      bundle: [...document.scripts].map((s) => s.src).find((s) => /safety\.viz\.js$/.test(s)),
      canvases: document.querySelectorAll('canvas').length,
      text: (document.querySelector('main') || document.body).innerText.replace(/\s+/g, ' ').trim()
    }));
    const b = await get(r.bundle);
    r.bundleBytes = b.body.length;
    r.bundleSha256 = sha256(b.body);
    r.bundleNormSha256 = sha256(Buffer.from(norm(b.body.toString('utf8'))));
    r.textNorm = norm(r.text);
    return r;
  };
  capture.same.released = await readChart(RELEASED);
  capture.same.dev = await readChart(BASE);
  await page.screenshot({ path: path.join(media, 'histogram-dev.png'), clip: { x: 0, y: 0, width: W, height: H } });
  capture.stills['histogram-dev.png'] = { file: 'histogram-dev.png', width: W, height: H, markers: [] };
  capture.same.sameText = capture.same.dev.text === capture.same.released.text;
  capture.same.sameTextBarVersion = capture.same.dev.textNorm === capture.same.released.textNorm;
  capture.same.sameBundle = capture.same.dev.bundleSha256 === capture.same.released.bundleSha256;
  capture.same.sameBundleBarVersion = capture.same.dev.bundleNormSha256 === capture.same.released.bundleNormSha256;
  for (const k of ['dev', 'released']) {
    delete capture.same[k].text;
    delete capture.same[k].textNorm;
  }
  check('the Safety Histogram page draws on dev', capture.same.dev.canvases > 0, capture.same.dev.canvases);
  check('the Safety Histogram page’s words are the same on both sites, but for the version number', capture.same.sameTextBarVersion, capture.same.sameText);
  check('the chart bundle each site loads is the same, but for the version number', capture.same.sameBundleBarVersion, [capture.same.dev.bundle, capture.same.released.bundle, capture.same.sameBundle]);
  await browser.close();

  fs.writeFileSync(path.join(dir, 'capture.json'), JSON.stringify(capture, null, 2) + '\n');
  const failed = Object.values(capture.checks).filter((v) => !v.pass).length;
  console.log(`${Object.keys(capture.checks).length - failed} of ${Object.keys(capture.checks).length} checks held; ${html200.length} pages walked, ${full.length} with all eleven tags; ${Object.keys(capture.stills).length} stills.`);
  process.exit(failed ? 1 : 0);
})().catch((e) => {
  console.error(e);
  process.exit(1);
});
