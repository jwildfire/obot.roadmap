// Captures what the bio.viz v0.4.2 demo page shows, and holds each thing the
// page states to what it read. v0.4.2 carries one change: a link to any page of
// the site shows a picture when it is pasted into a chat or a post. So this reads:
//
//   picture   share.png on the build under test: status, type, size in pixels
//             and bytes; copied into media/ as the page's still
//   pages     every page of the site found by following the site's own links
//             from its home page; for each, the link-share tags in its head
//   detail    three pages of different kinds (the home page, one chart's demo
//             page, one API page), their tags read from the live page in
//             Chromium, on the build under test and on the released site
//   released  the same pages on the released site, and its /share.png
//   same      one chart's demo page on both sites: the bundle it loads (its
//             development flag and version set aside), its words (the version
//             it names set aside), and a still of each, compared byte for byte
//             (R is not started: the page draws without it until asked)
//
//   PLAYWRIGHT=<folder with node_modules/playwright> node capture.cjs [dir]
//
// BASE (default https://jwildfire.github.io/bio.viz/dev/) is the build under
// test; RELEASED (default https://jwildfire.github.io/bio.viz/) is the site it
// is compared with. Each site's version is read from its header, never assumed:
// no check fails merely because the dev site moved from 0.4.1 to 0.4.2.
// Stills go to media/, everything read to capture.json. Exits 1 when a check
// does not hold.
const fs = require('node:fs');
const path = require('node:path');
const crypto = require('node:crypto');

const { chromium } = require(
  require.resolve('playwright', { paths: [process.env.PLAYWRIGHT || process.cwd(), process.cwd(), __dirname] })
);

const dir = process.argv[2] || __dirname;
const media = path.join(dir, 'media');
fs.mkdirSync(media, { recursive: true });

const BASE = process.env.BASE || 'https://jwildfire.github.io/bio.viz/dev/';
const RELEASED = process.env.RELEASED || 'https://jwildfire.github.io/bio.viz/';
const W = 1400;
const H = 900;
const MAX_PAGES = 400;

// The eleven tags the release puts on every page, in the order the page lists them.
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
// Pages of different kinds, read in full: relative to the site's root.
const DETAIL = [
  { rel: 'index.html', kind: 'The home page' },
  { rel: 'group-comparison/index.html', kind: 'A chart’s demo page (Group comparison)' },
  { rel: 'group-comparison/api.html', kind: 'An API page (Group comparison)' }
];
const CHART = 'group-comparison/index.html';
const setAside = (js) => js.replace(/var DEVELOPMENT = true \? (true|false) : true/g, 'var DEVELOPMENT = <flag>').replace(/\b0\.4\.\d+(\.\d+)?\b/g, '<version>');

const capture = { site: {}, picture: {}, pages: {}, detail: [], released: {}, same: {}, stills: {}, checks: {} };
function check(name, pass, seen) {
  capture.checks[name] = { pass: Boolean(pass), seen };
  console.log(`${pass ? 'held' : 'FAILED'}  ${name}`);
}

const UA = { 'User-Agent': 'demo-page-capture' };
async function get(url) {
  const res = await fetch(url, { headers: UA, redirect: 'follow' });
  const buf = Buffer.from(await res.arrayBuffer());
  return { status: res.status, type: res.headers.get('content-type'), buf, url: res.url };
}
const sha256 = (buf) => crypto.createHash('sha256').update(buf).digest('hex');
const decode = (s) =>
  s
    .replace(/&#39;/g, "'")
    .replace(/&quot;/g, '"')
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&#(\d+);/g, (_, d) => String.fromCharCode(Number(d)))
    .replace(/&amp;/g, '&');

// The tags in a page's head, from the HTML as served. A meta may span lines.
function headTags(html) {
  const head = (html.split(/<\/head>/i)[0] || '').replace(/<!--[\s\S]*?-->/g, '');
  const out = {};
  for (const m of head.matchAll(/<meta\b([\s\S]*?)\/?>/gi)) {
    const attrs = {};
    for (const a of m[1].matchAll(/([\w:-]+)\s*=\s*("([^"]*)"|'([^']*)')/g)) attrs[a[1].toLowerCase()] = decode(a[3] ?? a[4]);
    const key = attrs.property || attrs.name;
    if (key && attrs.content !== undefined && !(key in out)) out[key] = attrs.content;
  }
  const title = (head.match(/<title>([\s\S]*?)<\/title>/i) || [])[1];
  return { tags: out, title: title ? decode(title.trim()) : null };
}
// Same-site page links in a page's HTML, as addresses under base.
function links(html, from, base) {
  const out = new Set();
  for (const m of html.matchAll(/\shref\s*=\s*"([^"]+)"/gi)) {
    let u;
    try {
      u = new URL(decode(m[1]), from);
    } catch {
      continue;
    }
    if (!/^https?:$/.test(u.protocol)) continue;
    u.hash = '';
    u.search = '';
    let s = u.href;
    if (!s.startsWith(base)) continue;
    if (s.endsWith('/')) s += 'index.html';
    if (!/\.html$/.test(s)) continue;
    out.add(s);
  }
  return [...out];
}
// The address a page has on a site, as its og:url should name it: index.html dropped.
const canonical = (root, rel) => root + rel.replace(/(^|\/)index\.html$/, '$1');
// Which site an address points at. BASE sits under RELEASED, so it is tried first.
const whichSite = (u) => (!u ? 'none' : u.startsWith(BASE) ? 'dev' : u.startsWith(RELEASED) ? 'released' : 'other');
const kindOf = (rel) =>
  rel === 'index.html'
    ? 'home'
    : /\/api\.html$/.test(rel)
      ? 'API page'
      : /\/evidence\.html$/.test(rel)
        ? 'evidence page'
        : /^gallery\//.test(rel)
          ? 'gallery'
          : /\/index\.html$/.test(rel)
            ? 'demo or guide page'
            : 'other page';

function pngSize(buf) {
  const sig = buf.subarray(0, 8).equals(Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]));
  if (!sig || buf.subarray(12, 16).toString('latin1') !== 'IHDR') return { png: false };
  return { png: true, width: buf.readUInt32BE(16), height: buf.readUInt32BE(20) };
}

async function readSite(page, root) {
  await page.goto(root, { waitUntil: 'domcontentloaded' });
  return page.evaluate(() => {
    const v = document.querySelector('.site-version');
    const c = [...document.querySelectorAll('a[href*="/commit/"]')].map((a) => a.href).find((h) => /bio\.viz\/commit\/[0-9a-f]{7,}/.test(h));
    return { version: v ? v.textContent.trim() : null, commit: c ? c.split('/commit/')[1] : null };
  });
}

(async () => {
  capture.site.captured = new Date().toISOString();
  capture.site.base = BASE;
  capture.site.released = RELEASED;

  const browser = await chromium.launch();
  capture.site.browser = `Chromium ${browser.version()}`;
  const ctx = await browser.newContext({ viewport: { width: W, height: H }, deviceScaleFactor: 1, colorScheme: 'light' });
  const page = await ctx.newPage();

  // ------------------------------------------------------------ versions
  capture.site.dev = await readSite(page, BASE);
  capture.site.root = await readSite(page, RELEASED);
  const ver = (s) => ((s || '').match(/\d+\.\d+\.\d+/) || [])[0] || null;
  capture.site.devVersion = ver(capture.site.dev.version);
  capture.site.rootVersion = ver(capture.site.root.version);
  check('the dev site’s header names a version 0.4.1 or 0.4.2', /^0\.4\.[12]$/.test(capture.site.devVersion || ''), capture.site.dev.version);
  check('the dev site names the commit it was built from', Boolean(capture.site.dev.commit), capture.site.dev.commit);

  // ------------------------------------------------------------ the picture
  const pic = await get(`${BASE}share.png`);
  const size = pngSize(pic.buf);
  capture.picture = {
    url: `${BASE}share.png`,
    status: pic.status,
    type: pic.type,
    bytes: pic.buf.length,
    sha256: sha256(pic.buf),
    ...size
  };
  check('the dev site’s share.png answers 200 as image/png', pic.status === 200 && /^image\/png/.test(pic.type || ''), [pic.status, pic.type]);
  check('share.png is a PNG of 1200 by 630 pixels', size.png && size.width === 1200 && size.height === 630, size);
  check('share.png is under 1 MB', pic.buf.length < 1000000, pic.buf.length);
  if (pic.status === 200 && size.png) {
    fs.writeFileSync(path.join(media, 'share.png'), pic.buf);
    capture.stills['share.png'] = { file: 'share.png', width: size.width, height: size.height, markers: [], fetched: true };
  }

  // ------------------------------------------------------------ every page
  // Breadth first from the home page, following every same-site link to a page
  // (the header's navigation and the links in each page's body).
  const seen = new Map();
  const queue = [`${BASE}index.html`];
  const queued = new Set(queue);
  while (queue.length && seen.size < MAX_PAGES) {
    const u = queue.shift();
    const r = await get(u);
    const html = r.status === 200 ? r.buf.toString('utf8') : '';
    const rel = u.slice(BASE.length);
    const h = headTags(html);
    seen.set(rel, { rel, kind: kindOf(rel), status: r.status, title: h.title, tags: h.tags });
    for (const l of links(html, u, BASE)) {
      if (!queued.has(l)) {
        queued.add(l);
        queue.push(l);
      }
    }
  }
  const pages = [...seen.values()].filter((p) => p.status === 200);
  const missing = (p) => TAGS.filter((t) => !(t in p.tags) || !String(p.tags[t]).trim());
  for (const p of pages) {
    p.missing = missing(p);
    p.ogUrlExpected = canonical(RELEASED, p.rel);
    p.ogUrlSite = whichSite(p.tags['og:url']);
    p.ogImageSite = whichSite(p.tags['og:image']);
  }
  const kinds = {};
  for (const p of pages) kinds[p.kind] = (kinds[p.kind] || 0) + 1;
  const ogUrls = pages.map((p) => p.tags['og:url']);
  const images = [...new Set(pages.map((p) => p.tags['og:image']))];
  const tally = (arr) => arr.reduce((o, k) => ((o[k] = (o[k] || 0) + 1), o), {});
  capture.pages = {
    how: 'Breadth first from the home page, following every same-site link to an .html page or folder (header navigation, the gallery menu and links in page bodies); links to files that are not pages, to GitHub and to other sites were not followed.',
    found: seen.size,
    read: pages.length,
    notOk: [...seen.values()].filter((p) => p.status !== 200).map((p) => ({ rel: p.rel, status: p.status })),
    complete: pages.filter((p) => p.missing.length === 0).length,
    incomplete: pages.filter((p) => p.missing.length).map((p) => ({ rel: p.rel, missing: p.missing })),
    kinds,
    images,
    ogUrlSites: tally(pages.map((p) => p.ogUrlSite)),
    ogImageSites: tally(pages.map((p) => p.ogImageSite)),
    ogUrlOwn: pages.filter((p) => p.tags['og:url'] === p.ogUrlExpected).length,
    ogUrlNotOwn: pages.filter((p) => p.tags['og:url'] !== p.ogUrlExpected).map((p) => ({ rel: p.rel, ogUrl: p.tags['og:url'] })),
    distinctOgUrls: new Set(ogUrls).size,
    distinctTitles: new Set(pages.map((p) => p.tags['og:title'])).size,
    distinctDescriptions: new Set(pages.map((p) => p.tags['og:description'])).size,
    titleMatchesHead: pages.filter((p) => p.tags['og:title'] === p.title).length,
    descriptionMatches: pages.filter((p) => p.tags['og:description'] === p.tags.description).length,
    list: pages.map((p) => ({ rel: p.rel, kind: p.kind, missing: p.missing, ogUrl: p.tags['og:url'], ogTitle: p.tags['og:title'] }))
  };
  const P = capture.pages;
  check('more than ten pages of the dev site were found by its own links', pages.length > 10, pages.length);
  check('every page found answers 200', P.notOk.length === 0, P.notOk);
  check('every page read carries all eleven tags', P.complete === pages.length, P.incomplete);
  check('every page names one picture, a full https address ending in share.png', images.length === 1 && /^https:\/\/[^/]+\/.*share\.png$/.test(images[0] || ''), images);
  check('every page’s og:url is a full https address, its own page’s address on the released site', P.ogUrlOwn === pages.length && ogUrls.every((u) => /^https:\/\//.test(u || '')), P.ogUrlNotOwn);
  check('no two pages share an og:url', P.distinctOgUrls === pages.length, P.distinctOgUrls);
  check(
    'every page gives the picture as 1200 by 630 and the card as summary_large_image',
    pages.every((p) => p.tags['og:image:width'] === '1200' && p.tags['og:image:height'] === '630' && p.tags['twitter:card'] === 'summary_large_image'),
    null
  );
  check('the picture og:image names is the one share.png the dev site serves, by name', images[0] && images[0].endsWith('/share.png'), images[0]);

  // The address og:image names, fetched as is.
  if (images[0]) {
    const named = await get(images[0]);
    capture.picture.named = { url: images[0], site: whichSite(images[0]), status: named.status, type: named.type, sameBytes: named.status === 200 ? sha256(named.buf) === capture.picture.sha256 : null };
  }

  // ------------------------------------------------------------ the released site
  const rpic = await get(`${RELEASED}share.png`);
  capture.released.sharePng = { url: `${RELEASED}share.png`, status: rpic.status, type: rpic.type, sameBytes: rpic.status === 200 ? sha256(rpic.buf) === capture.picture.sha256 : null };
  const rpages = [];
  for (const p of pages) {
    const r = await get(RELEASED + p.rel);
    const h = r.status === 200 ? headTags(r.buf.toString('utf8')) : { tags: {} };
    const have = TAGS.filter((t) => t in h.tags);
    rpages.push({ rel: p.rel, status: r.status, have });
  }
  const rok = rpages.filter((p) => p.status === 200);
  capture.released.pages = {
    tried: rpages.length,
    ok: rok.length,
    notFound: rpages.filter((p) => p.status !== 200).map((p) => ({ rel: p.rel, status: p.status })),
    withAnyShareTag: rok.filter((p) => p.have.some((t) => t !== 'description')).length,
    withAll: rok.filter((p) => p.have.length === TAGS.length).length,
    withDescription: rok.filter((p) => p.have.includes('description')).length
  };
  const R = capture.released;
  const rootHasTags = R.pages.withAnyShareTag > 0;
  capture.released.state = rootHasTags || rpic.status === 200 ? 'published' : 'not yet';
  check(
    'the released site is in one state: no link-share tags and no share.png before the release, or both after it',
    (!rootHasTags && rpic.status === 404) || (rootHasTags && rpic.status === 200),
    { withAnyShareTag: R.pages.withAnyShareTag, sharePng: rpic.status, version: capture.site.rootVersion }
  );
  check(
    'while the released site says 0.4.1, none of its pages carries a link-share tag',
    capture.site.rootVersion !== '0.4.1' || R.pages.withAnyShareTag === 0,
    { version: capture.site.rootVersion, withAnyShareTag: R.pages.withAnyShareTag }
  );

  // ------------------------------------------------------------ three pages, in Chromium
  const readHead = async (u) => {
    const res = await page.goto(u, { waitUntil: 'domcontentloaded' });
    const got = await page.evaluate(() => {
      const o = {};
      for (const m of document.head.querySelectorAll('meta[property], meta[name]')) {
        const k = m.getAttribute('property') || m.getAttribute('name');
        if (!(k in o)) o[k] = m.getAttribute('content');
      }
      return { title: document.title, tags: o };
    });
    return { url: u, status: res ? res.status() : null, ...got };
  };
  for (const d of DETAIL) {
    const dev = await readHead(BASE + d.rel);
    const rel = await readHead(RELEASED + d.rel);
    const pick = (t) => Object.fromEntries(TAGS.map((k) => [k, t[k] ?? null]));
    capture.detail.push({
      ...d,
      dev: { url: dev.url, status: dev.status, title: dev.title, tags: pick(dev.tags) },
      released: { url: rel.url, status: rel.status, title: rel.title, tags: pick(rel.tags) },
      ogUrlSite: whichSite(dev.tags['og:url']),
      ogImageSite: whichSite(dev.tags['og:image'])
    });
  }
  check(
    'in Chromium, the three pages read in full carry all eleven tags on the dev site',
    capture.detail.every((d) => TAGS.every((t) => d.dev.tags[t])),
    capture.detail.map((d) => [d.rel, TAGS.filter((t) => !d.dev.tags[t])])
  );
  check('the three pages have three different titles and addresses', new Set(capture.detail.map((d) => d.dev.tags['og:title'])).size === 3 && new Set(capture.detail.map((d) => d.dev.tags['og:url'])).size === 3, null);

  // ------------------------------------------------------------ the same chart on both
  const readChart = async (root) => {
    await page.goto(root + CHART, { waitUntil: 'networkidle' });
    await page.waitForTimeout(2500);
    const r = await page.evaluate(() => {
      const main = document.querySelector('main') || document.body;
      return {
        title: document.title,
        bundle: [...document.scripts].map((s) => s.src).find((s) => /bio\.viz\.js$/.test(s)) || null,
        svgs: main.querySelectorAll('svg').length,
        canvases: main.querySelectorAll('canvas').length,
        text: main.innerText.replace(/\s+/g, ' ').trim(),
        devPhrase: /with development changes/.test(main.innerText)
      };
    });
    const bbuf = r.bundle ? (await get(r.bundle)).buf : null;
    r.bundleSha256 = bbuf ? sha256(bbuf) : null;
    r.bundleBytes = bbuf ? bbuf.length : null;
    // The bundle with its development flag and version set aside: on dev the
    // flag is on between releases, and the version moves at the release.
    r.bundleSetAside = bbuf ? sha256(Buffer.from(setAside(bbuf.toString('utf8')))) : null;
    r.bundlePath = r.bundle ? r.bundle.slice(root.length) : null;
    const box = await page.locator('main').first().boundingBox();
    r.shot = await page.screenshot({ clip: { x: 0, y: Math.max(0, Math.floor(box ? box.y : 0)), width: W, height: H - Math.max(0, Math.floor(box ? box.y : 0)) } });
    return r;
  };
  const cd = await readChart(BASE);
  const cr = await readChart(RELEASED);
  fs.writeFileSync(path.join(media, 'chart-dev.png'), cd.shot);
  capture.stills['chart-dev.png'] = { file: 'chart-dev.png', width: W, height: pngSize(cd.shot).height, markers: [] };
  // The released site's still is kept only when it differs from the dev site's.
  const relShot = path.join(media, 'chart-released.png');
  if (!cd.shot.equals(cr.shot)) {
    fs.writeFileSync(relShot, cr.shot);
    capture.stills['chart-released.png'] = { file: 'chart-released.png', width: W, height: pngSize(cr.shot).height, markers: [] };
  } else if (fs.existsSync(relShot)) fs.unlinkSync(relShot);
  // The version a page names is allowed to differ, and so is the phrase the
  // development flag adds after it ("with development changes"); nothing else is.
  const norm = (t) => t.replace(/\b0\.4\.\d+(\.\d+)?( with development changes)?/g, '<version>');
  capture.same = {
    chart: CHART,
    dev: { title: cd.title, bundle: cd.bundlePath, sha256: cd.bundleSha256, svgs: cd.svgs, canvases: cd.canvases },
    released: { title: cr.title, bundle: cr.bundlePath, sha256: cr.bundleSha256, svgs: cr.svgs, canvases: cr.canvases },
    sameBundlePath: cd.bundlePath === cr.bundlePath,
    sameBundle: cd.bundleSha256 === cr.bundleSha256,
    sameBundleSetAside: cd.bundleSetAside === cr.bundleSetAside,
    bytes: [cd.bundleBytes, cr.bundleBytes],
    devPhrase: [cd.devPhrase, cr.devPhrase],
    sameText: cd.text === cr.text,
    sameTextBesideVersion: norm(cd.text) === norm(cr.text),
    samePixels: cd.shot.equals(cr.shot)
  };
  const S = capture.same;
  check('the chart draws on the dev site', cd.svgs + cd.canvases > 0, [cd.svgs, cd.canvases]);
  check('the chart page’s words are the same on both sites, beside the version it names', S.sameTextBesideVersion, null);
  check('the chart bundle is the same on both sites, beside its development flag and version', S.sameBundleSetAside, [S.dev.bundle, S.released.bundle]);

  await browser.close();

  fs.writeFileSync(path.join(dir, 'capture.json'), JSON.stringify(capture, null, 2) + '\n');
  const failed = Object.values(capture.checks).filter((v) => !v.pass).length;
  console.log(`${Object.keys(capture.checks).length - failed} of ${Object.keys(capture.checks).length} checks held; ${Object.keys(capture.stills).length} stills; ${pages.length} pages read.`);
  process.exit(failed ? 1 : 0);
})().catch((e) => {
  console.error(e);
  process.exit(1);
});
