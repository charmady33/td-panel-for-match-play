// item 169 check: the Complete tournament warning is hidden when the only open match is an accepted tie's tiebreaker
const { chromium } = require('playwright'); const fs = require('fs'), path = require('path');
const root = path.join(__dirname, '..');
const order = JSON.parse(fs.readFileSync(path.join(root, 'manifest.json'))).content_scripts.find(c => c.js.includes('src/main.js')).js;
const bundle = order.map(f => fs.readFileSync(path.join(root, f), 'utf8')).join('\n');
(async () => {
  const b = await chromium.launch(), page = await b.newPage();
  await page.route('https://api.matchplay.events/**', r => r.fulfill({ status: 200, contentType: 'application/json', headers: { 'access-control-allow-origin': '*' }, body: '{"data":[]}' }));
  await page.route('https://app.matchplay.events/**', r => r.fulfill({ status: 200, contentType: 'text/html', body: '<!doctype html><html><body><main></main></body></html>' }));
  await page.goto('https://app.matchplay.events/tournaments/5');
  await page.addScriptTag({ content: bundle }); await page.waitForTimeout(1500);
  const res = await page.evaluate(async () => {
    const T = TDP, D = T.data.D; D.t = { tournamentId: 5, status: 'started', type: 'group_bracket', players: [] }; D.games = [{ gameId: 1, status: 'completed' }, { gameId: 9, set: 9999, status: 'started' }];
    T.finals.acceptedTb = () => new Set([9]);
    const mk = () => { const d = document.createElement('div'); d.setAttribute('role', 'dialog'); d.innerHTML = '<h2>Complete tournament</h2><div><div class="border-l-4 p-2"><div class="text-sm">Tournament has 1 match still in progress. If you complete the tournament, you won\'t be able to save results for these matches.</div></div></div><button>Complete tournament</button>'; document.body.appendChild(d); return d; };
    let d = mk(); await new Promise(r => setTimeout(r, 300)); const hidden = d.querySelector('.border-l-4').style.display === 'none'; d.remove();
    D.games.push({ gameId: 3, status: 'started' }); d = mk(); await new Promise(r => setTimeout(r, 300)); const kept = d.querySelector('.border-l-4').style.display !== 'none'; d.remove();
    return { hidden, kept };
  });
  console.log(res.hidden && res.kept ? 'OK   169 warning hidden for an accepted tie only; kept with another open match' : 'FAIL 169 ' + JSON.stringify(res));
  await b.close();
})();
