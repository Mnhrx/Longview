// Runs the engine self-tests and (optionally) the AI-vs-AI simulator in Node.
// Usage: node tools/test.js            -> self-tests
//        node tools/test.js sim 200    -> simulator, 200 games per preset pairing
const fs = require('fs'), path = require('path'), vm = require('vm');
const ctx = { console, Math, JSON, Date, btoa: s => Buffer.from(s, 'binary').toString('base64'), atob: s => Buffer.from(s, 'base64').toString('binary'), escape, unescape, encodeURIComponent, decodeURIComponent, localStorage: undefined };
vm.createContext(ctx);
const src = ['cards.js', 'engine.js', 'ai.js', 'economy.js', 'tests.js'].map(f => fs.readFileSync(path.join(__dirname, '..', 'src', f), 'utf8')).join('\n');
vm.runInContext(src + '\nthis.TESTS = TESTS; this.PRESET_DECKS = PRESET_DECKS; this.CARD_DB = CARD_DB;', ctx);
const args = process.argv.slice(2);
if (args[0] === 'sim') {
  const n = +args[1] || 100, P = ctx.PRESET_DECKS;
  const all = {};
  let first = 0, games = 0, rounds = 0;
  for (let i = 0; i < P.length; i++) for (let j = i + 1; j < P.length; j++) {
    const r = ctx.TESTS.simulate(P[i], P[j], n, { seed: i * 31 + j });
    console.log(`${P[i].name} vs ${P[j].name}: ${r.winsA}-${r.winsB} (draws ${r.draws}), first player ${(r.firstPlayerRate * 100).toFixed(0)}%, avg rounds ${r.avgRounds.toFixed(1)}`);
    first += r.firstWins; games += r.games; rounds += r.rounds;
    Object.keys(r.cardPlays).forEach(id => { const a = all[id] || (all[id] = { played: 0, won: 0 }); a.played += r.cardPlays[id].played; a.won += r.cardPlays[id].won; });
  }
  console.log(`\nOverall: first player ${(first / games * 100).toFixed(1)}%, avg rounds ${(rounds / games).toFixed(1)} over ${games} games`);
  const flags = Object.keys(all).filter(id => all[id].played >= 20).map(id => [id, all[id].won / all[id].played, all[id].played]).filter(x => x[1] > 0.6 || x[1] < 0.4).sort((a, b) => b[1] - a[1]);
  console.log('Flagged cards (>60% or <40% win rate when played):');
  flags.forEach(f => console.log(`  ${ctx.CARD_DB[f[0]].name}: ${(f[1] * 100).toFixed(0)}% (${f[2]} games)`));
} else {
  const res = ctx.TESTS.run();
  res.forEach(r => console.log((r.pass ? 'PASS ' : 'FAIL ') + r.name + (r.error ? '  -> ' + r.error : '')));
  const failed = res.filter(r => !r.pass).length;
  console.log(`\n${res.length - failed}/${res.length} passed`);
  process.exit(failed ? 1 : 0);
}
