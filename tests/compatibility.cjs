/* Dev-only cross-engine storefront checks. Run with Playwright 1.62.1 and installed browsers. */
const { chromium, firefox, webkit } = require('playwright');
const assert = require('node:assert/strict');
const fs = require('node:fs/promises');
const path = require('node:path');
const engines = { chromium, firefox, webkit };
const http = require('node:http');
let target = process.env.BASE_URL;
let server;
async function startServer() {
  if (target) return;
  const root = path.resolve(__dirname, '..');
  const types = { '.html':'text/html; charset=utf-8', '.css':'text/css; charset=utf-8', '.js':'text/javascript; charset=utf-8', '.svg':'image/svg+xml', '.woff2':'font/woff2' };
  server = http.createServer(async (req, res) => {
    try {
      const url = new URL(req.url, 'http://localhost');
      const file = path.resolve(root, '.' + decodeURIComponent(url.pathname === '/' ? '/index.html' : url.pathname));
      if (!file.startsWith(root + path.sep)) { res.writeHead(403); res.end(); return; }
      const bytes = await fs.readFile(file);
      res.writeHead(200, {'Content-Type': types[path.extname(file)] || 'application/octet-stream'}); res.end(bytes);
    } catch { res.writeHead(404); res.end(); }
  });
  await new Promise((resolve, reject) => { server.once('error', reject); server.listen(0, '127.0.0.1', resolve); });
  target = `http://127.0.0.1:${server.address().port}/`;
}
const widths = [320, 360, 375, 390, 430, 768, 1024, 1440];
const choices = process.argv.slice(2).length ? process.argv.slice(2) : Object.keys(engines);
async function load(page) {
  await page.goto(target, { waitUntil: 'load' });
  await page.locator('#shop-products .nuance-product-card').first().waitFor();
  await page.evaluate(() => document.fonts.ready);
  assert.equal(await page.locator('html').getAttribute('dir'), 'rtl');
  assert.equal(await page.locator('#shop-products .nuance-product-card').count(), 6);
  assert.equal(await page.locator('#latest-products .nuance-product-card').count(), 4);
  assert.ok(await page.locator('.site-logo img').evaluate(img => img.complete && img.naturalWidth > 0), 'Logo failed to load');
  assert.ok(await page.evaluate(() => [...document.fonts].some(f => f.family.includes('Vazirmatn') && f.status === 'loaded')), 'Bundled font did not load');
}
async function noOverflow(page, desc) {
  const metrics = await page.evaluate(() => ({ actual: document.documentElement.scrollWidth, viewport: document.documentElement.clientWidth }));
  assert.ok(metrics.actual <= metrics.viewport + 1, `${desc}: horizontal overflow ${JSON.stringify(metrics)}`);
}
async function interactions(page) {
  await page.locator('#category-filter').selectOption('ring');
  assert.equal(await page.locator('#shop-products .nuance-product-card').count(), 1);
  await page.locator('#budget-filter').selectOption('high');
  assert.equal(await page.locator('#shop-products .nuance-product-card').count(), 0);
  await page.locator('#reset-filters').click();
  assert.equal(await page.locator('#shop-products .nuance-product-card').count(), 6);
  await page.locator('#budget-filter').selectOption('low');
  assert.equal(await page.locator('#shop-products .nuance-product-card').count(), 2);
  await page.locator('#sort-filter').selectOption('light');
  assert.equal(await page.locator('#shop-products [data-product]').first().getAttribute('data-product'), '5');
  await page.locator('#reset-filters').click();
  await page.locator('[data-open="search"]').first().click();
  await page.locator('#search-input').fill('انگشتر');
  assert.equal(await page.locator('#nuance-search-results .search-result').count(), 1);
  await page.locator('#nuance-search-results .search-result').click();
  assert.equal(await page.locator('#detail-panel').getAttribute('aria-hidden'), null);
  assert.match(await page.locator('.gold-specs').innerText(), /عیار/);
  await page.locator('#product-detail summary').last().click();
  assert.equal(await page.locator('#product-detail details').last().evaluate(d => d.open), true);
  await page.locator('#product-detail [data-add]').click();
  assert.equal(await page.locator('#cart-count').innerText(), '۱');
  assert.match(await page.locator('#cart-total').innerText(), /۱۴٬۲۰۰٬۰۰۰/);
  await page.locator('#cart-items [data-change="1"]').click();
  assert.equal(await page.locator('#cart-count').innerText(), '۲');
  await page.locator('#cart-items [data-remove]').click();
  assert.equal(await page.locator('#cart-count').innerText(), '۰');
  await page.locator('#cart-panel [data-close]').click();
  assert.equal(await page.locator('#cart-panel').getAttribute('aria-hidden'), 'true');
  if (await page.locator('.mobile-menu-btn').isVisible()) {
    await page.locator('.mobile-menu-btn').click();
    assert.equal(await page.locator('.mobile-menu-btn').getAttribute('aria-expanded'), 'true');
    await page.locator('#menu-panel [data-close]').click();
  }
}
(async () => {
  await startServer();
  const out = path.join('test-artifacts', process.platform); await fs.mkdir(out, { recursive: true });
  for (const name of choices) {
    const browser = await engines[name].launch({ headless: true });
    try {
      for (const width of widths) {
        const mobile = width <= 430;
        const context = await browser.newContext({ viewport: { width, height: mobile ? 844 : 960 }, hasTouch: mobile, ...(name !== 'firefox' ? { isMobile: mobile } : {}), locale:'fa-IR', reducedMotion:'reduce' });
        try {
          const page = await context.newPage(); const errors = [];
          page.on('pageerror', err => errors.push(err.message));
          await load(page); await noOverflow(page, `${name}/${width}`);
          if (width === 390 || width === 1440) {
            await page.screenshot({path: path.join(out, `${name}-${width}.png`), fullPage: true});
            await interactions(page); await noOverflow(page, `${name}/${width}/after interactions`);
          }
          await page.addStyleTag({ content: ':root { --nuance-font: Tahoma, Arial, sans-serif; font-size: 125%; }' });
          await noOverflow(page, `${name}/${width}/fallback font + 125% text`);
          assert.deepEqual(errors, [], 'Uncaught JavaScript error');
          console.log(`PASS ${process.platform} ${name} ${width}px`);
        } finally { await context.close(); }
      }
    } finally { await browser.close(); }
  }
})().catch(err => { console.error(err); process.exitCode = 1; }).finally(() => server?.close());
