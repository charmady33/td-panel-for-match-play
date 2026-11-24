// item 153: changes nobody asked for only on an event still being run (planned / in progress, active in the last 3 days)
global.window = global; global.document = { addEventListener() {} }; global.localStorage = { getItem: () => null, setItem() {} };
global.chrome = undefined;
const fs = require('fs'), path = require('path');
eval(fs.readFileSync(path.join(__dirname, '../src/util.js'), 'utf8'));
let fails = 0; const ok = (c, m) => { console.log((c ? 'OK   ' : 'FAIL ') + m); if (!c) fails++; };
const now = new Date().toISOString(), old = new Date(Date.now() - 40 * 864e5).toISOString();
ok(TDP.isRecent({ t: { status: 'started', startUtc: now } }), 'started today');
ok(!TDP.isRecent({ t: { status: 'started', startUtc: old }, games: [{ startedAt: old }] }), 'old event never completed: left alone');
ok(TDP.isRecent({ t: { status: 'started', startUtc: old }, games: [{ startedAt: now }] }), 'a league: started weeks ago, a game today');
ok(!TDP.isRecent({ t: { status: 'completed', startUtc: now } }), 'completed: never');
ok(TDP.isRecent({ t: { status: 'planned' } }), 'planned with no date');
console.log(fails ? fails + ' FAILED' : 'all passed'); process.exit(fails ? 1 : 0);
