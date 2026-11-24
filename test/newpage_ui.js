// item 125: a step on Match Play's Create new tournament page opens /tournaments/new (not /tournaments/{id}/new)
const { chromium } = require('playwright');
const fs = require('fs'), path = require('path');
const order = JSON.parse(fs.readFileSync(path.join(__dirname, '../manifest.json'))).content_scripts.find(c => c.js.includes('src/main.js')).js;
const bundle = order.map(f => fs.readFileSync(path.join(__dirname, '..', f), 'utf8')).join('\n');
(async () => {
  const browser = await chromium.launch(); const page = await browser.newPage();
  const errors = []; page.on('pageerror', e => errors.push(e.message));
  await page.route('https://api.matchplay.events/**', r => r.fulfill({ status: 200, contentType: 'application/json', headers: { 'access-control-allow-origin': '*' }, body: '{"data":[]}' }));
  const seen = [];
  await page.route('https://app.matchplay.events/**', r => { seen.push(new URL(r.request().url()).pathname); r.fulfill({ status: 200, contentType: 'text/html', body: '<!doctype html><html><body><main><h1>x</h1></main></body></html>' }); });
  await page.goto('https://app.matchplay.events/tournaments/285399');
  await page.evaluate(() => localStorage.setItem('tdp:settings', JSON.stringify({ token: 't', noWorkerFrame: true })));
  await page.addScriptTag({ content: bundle }); await page.waitForTimeout(2500);
  await page.evaluate(() => TDP.jobs.start('t', [{ tid: 285399, page: 'new', op: 'noop', label: 'x' }]).catch(e => { window.__e = e.message; }));
  await page.waitForTimeout(3000);
  const ok = seen.includes('/tournaments/new') && !seen.includes('/tournaments/285399/new');
  console.log('pages loaded:', seen.join(', '), '|', ok ? 'OK' : 'WRONG', '| errors', errors);
  await browser.close(); if (!ok) process.exit(1);
})();
