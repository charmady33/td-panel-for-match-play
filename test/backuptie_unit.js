// 0.34.2: a backup tie the TD broke is kept in the extension (not Match Play) and orders the backups
const fs = require('fs'), path = require('path');
global.window = global; window.TDP = { tstate: { 10: { tb: { k: { kind: 'backup', status: 'done', final: [19, 17, 18] } } } }, loadT: async () => {} };
new Function(fs.readFileSync(path.join(__dirname, '../src/ties.js'), 'utf8'))();
const T = window.TDP, D = { tid: 10, qual: { tournamentId: 10 } };
const rows = [15, 17, 18, 19, 20].map(id => ({ playerId: id }));
const got = T.ties.backupOrder(D, rows).map(r => r.playerId).join(',');
let bad = 0; const ok = (c, m) => { console.log((c ? 'OK   ' : 'FAIL ') + m); if (!c) bad++; };
ok(got === '15,19,17,18,20', 'order: ' + got);
ok(T.ties.backupOrder(D, rows.filter(r => r.playerId !== 19)).map(r => r.playerId).join(',') === '15,17,18,20', 'one taken: keeps the rest in order');
ok(T.ties.backupSettled(D, [17, 18, 19]) && T.ties.backupSettled(D, [17, 18]) && !T.ties.backupSettled(D, [17, 20]), 'settled');
D.split = { groups: [11, 12] }; T.tstate[12] = { tb: {} }; T.tstate[11] = { tb: { z: { kind: 'backup', status: 'done', final: [20, 15] } } };
ok(T.ties.backupOrder(D, rows).map(r => r.playerId).join(',') === '20,19,17,18,15', 'split groups: ' + T.ties.backupOrder(D, rows).map(r => r.playerId).join(','));
console.log(bad ? bad + ' FAILED' : 'all passed'); process.exit(bad ? 1 : 0);
