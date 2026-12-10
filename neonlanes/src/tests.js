/* ============================================================
   TESTS — engine self-tests (run in Settings -> Developer, or
   `node tools/test.js`). Each test returns true or throws.
   ============================================================ */
const TESTS = (() => {
  const E = ENGINE;
  function eq(a, b, msg) { if (a !== b) throw new Error((msg || 'expected') + ': ' + JSON.stringify(a) + ' !== ' + JSON.stringify(b)); }
  function ok(v, msg) { if (!v) throw new Error(msg || 'assertion failed'); }
  const fill = (id, n) => { const c = {}; c[id] = n; return c; };
  function deckOf(cards, terr, g) { return { guardian: g || 'G_NEO', terrains: terr || ['Grid', 'Grid', 'Grid', 'Grid'], cards }; }
  const vanilla = deckOf({ NEU_bot: 30 });
  function game(dA, dB, o) {
    const g = E.newGame(dA || vanilla, dB || vanilla, Object.assign({ seed: 7, firstToken: 0 }, o || {})).state;
    let s = E.apply(g, { type: 'mulligan', p: 0, uids: [] }).state;
    s = E.apply(s, { type: 'mulligan', p: 1, uids: [] }).state;
    return s;
  }
  function put(s, side, lane, id, extra) { s.players[side].lanes[lane] = Object.assign({ uid: s.uid++, id, owner: side, dmg: 0, permAtk: 0, permHp: 0, tempAtk: 0, endDamage: 0, shield: false, stun: false, enteredRound: 0, pulseUsed: false, dealt: 0, rounds: 0, protectUsed: false }, extra || {}); }
  function give(s, p, id) { const h = { uid: s.uid++, id }; s.players[p].hand.push(h); return h.uid; }
  const A = (s, a) => { const r = E.apply(s, a); if (r.error) throw new Error('action ' + a.type + ' ' + r.error); return r; };
  function clashWith(s, lanes) {
    s = A(s, { type: 'pass', p: s.active }).state;
    s = A(s, { type: 'pass', p: s.active }).state;
    s = A(s, { type: 'attack', p: s.token, lanes }).state;
    s = A(s, { type: 'done', p: 1 - s.token }).state;
    return A(s, { type: 'done', p: s.token });
  }

  const list = [
    ['Round flow: deploy alternates and double pass ends deploy', () => {
      let s = game();
      eq(s.phase, 'deploy'); eq(s.active, 0);
      s = A(s, { type: 'pass', p: 0 }).state; eq(s.active, 1);
      s = A(s, { type: 'pass', p: 1 }).state;
      eq(s.round, 2, 'no attackers -> next round'); eq(s.token, 1, 'token alternates');
      eq(s.active, 1, 'token holder acts first');
    }],
    ['Round flow: an action resets the pass count', () => {
      let s = game();
      s = A(s, { type: 'pass', p: 0 }).state;
      const uid = s.players[1].hand[0].uid; s.players[1].mana = 5;
      s = A(s, { type: 'play', p: 1, uid: uid, lane: 0 }).state;
      eq(s.passes, 0); eq(s.active, 0); eq(s.phase, 'deploy');
    }],
    ['Mana grows each round and caps at 10', () => {
      let s = game();
      eq(s.players[0].maxMana, 1);
      for (let i = 0; i < 12; i++) { s = A(s, { type: 'pass', p: s.active }).state; s = A(s, { type: 'pass', p: s.active }).state; if (s.phase === 'attack') s = A(s, { type: 'attack', p: s.token, lanes: [] }).state; }
      eq(s.players[0].maxMana, 10);
    }],
    ['Spell Mana carries over up to 3 and pays for spells only', () => {
      let s = game();
      s.players[0].mana = 5;
      s = A(s, { type: 'pass', p: 0 }).state; s = A(s, { type: 'pass', p: 1 }).state;
      eq(s.players[0].spellMana, 3);
      s.players[1].lanes = [null, null, null, null];
      const uid = give(s, s.active, 'NEO_glitch');
      put(s, 1 - s.active, 0, 'NEU_golem');
      s.players[s.active].mana = 0; s.players[s.active].spellMana = 3;
      ok(E.canAfford(s, s.active, CARD_DB.NEO_glitch), 'spell payable from spell mana');
      ok(!E.canAfford(s, s.active, CARD_DB.NEU_bot), 'creature not payable from spell mana');
    }],
    ['Combat: simultaneous damage', () => {
      let s = game();
      put(s, 0, 1, 'NEU_golem'); put(s, 1, 1, 'NEU_bot');
      s = clashWith(s, [1]).state;
      eq(s.players[1].lanes[1], null, 'bot died');
      eq(s.players[0].lanes[1].dmg, 2, 'golem took 2');
    }],
    ['Combat: empty lane hits the Guardian', () => {
      let s = game();
      put(s, 0, 2, 'NEU_golem');
      s = clashWith(s, [2]).state;
      eq(s.players[1].guardian.hp, 15);
    }],
    ['Combat: Overflow sends excess to the Guardian', () => {
      let s = game();
      s.players[0].terrains[0] = 'Kampung';
      put(s, 0, 0, 'NEO_runner', { permAtk: 3 }); put(s, 1, 0, 'TID_todak');
      s = clashWith(s, [0]).state;
      eq(s.players[1].guardian.hp, 20 - 5, '6 dmg into a 1hp todak -> 5 overflow');
    }],
    ['Combat: Shield prevents the next damage', () => {
      let s = game();
      put(s, 0, 0, 'NEU_golem'); put(s, 1, 0, 'NEU_bot', { shield: true });
      s = clashWith(s, [0]).state;
      ok(s.players[1].lanes[0], 'bot survived'); eq(s.players[1].lanes[0].shield, false);
    }],
    ['Combat: Stunned creatures cannot attack or block', () => {
      let s = game();
      put(s, 0, 0, 'NEU_golem'); put(s, 1, 0, 'NEU_bot', { stun: true });
      s = clashWith(s, [0]).state;
      eq(s.players[1].guardian.hp, 15, 'stunned blocker skipped');
      let t = game();
      put(t, 0, 0, 'NEU_golem', { stun: true });
      const atks = E.legalActions(Object.assign(E.clone(t), { phase: 'attack' })).filter(a => a.type === 'attack');
      eq(atks.length, 1, 'only the empty attack');
    }],
    ['Combat: Guard redirects an attack on an adjacent lane', () => {
      let s = game();
      put(s, 0, 1, 'NEU_golem'); put(s, 1, 2, 'TID_crab');
      s = A(s, { type: 'pass', p: 0 }).state; s = A(s, { type: 'pass', p: 1 }).state;
      s = A(s, { type: 'attack', p: 0, lanes: [1] }).state;
      s = A(s, { type: 'guard', p: 1, from: 2, to: 1 }).state;
      s = A(s, { type: 'done', p: 1 }).state; s = A(s, { type: 'done', p: 0 }).state;
      eq(s.players[1].guardian.hp, 20, 'guardian untouched');
      eq(s.players[1].lanes[2], null, 'crab died blocking');
    }],
    ['Combat: Drain heals your Guardian', () => {
      let s = game();
      s.players[0].guardian.hp = 10;
      put(s, 0, 0, 'NGT_shade');
      s = clashWith(s, [0]).state;
      eq(s.players[0].guardian.hp, 13);
    }],
    ['Home Turf gives +1/+1 and is removed when terrain changes', () => {
      let s = game();
      put(s, 0, 0, 'NEO_runner');
      s.players[0].terrains[0] = 'Grid';
      eq(E.atk(s, 0, 0), 4); eq(E.maxHp(s, 0, 0), 3);
      s.players[0].terrains[0] = 'Kampung';
      eq(E.atk(s, 0, 0), 3); eq(E.maxHp(s, 0, 0), 2);
    }],
    ['Weakness: +2 damage against the faction you beat', () => {
      let s = game();
      s.players[0].terrains = ['Kampung', 'Kampung', 'Kampung', 'Kampung'];
      s.players[1].terrains = ['Kampung', 'Kampung', 'Kampung', 'Kampung'];
      put(s, 0, 0, 'WLD_boar'); put(s, 1, 0, 'NEO_golem');
      s = clashWith(s, [0]).state;
      eq(s.players[1].lanes[0], null, 'boar 3+2 kills golem (4hp)');
    }],
    ['Evolution: needs a creature that was there since the start of the round', () => {
      let s = game();
      put(s, 0, 0, 'NEO_golem', { enteredRound: s.round });
      const uid = give(s, 0, 'NEO_titan'); s.players[0].mana = 10;
      ok(!E.legalActions(s).some(a => a.uid === uid), 'cannot evolve fresh golem');
      s.players[0].lanes[0].enteredRound = s.round - 1;
      const acts = E.legalActions(s).filter(a => a.uid === uid);
      eq(acts.length, 1);
      s.players[0].lanes[0].dmg = 2;
      s = A(s, acts[0]).state;
      eq(s.players[0].lanes[0].id, 'NEO_titan'); eq(s.players[0].lanes[0].dmg, 2, 'keeps damage');
    }],
    ['Champion levels up after its condition', () => {
      let s = game();
      put(s, 0, 0, 'LEG_badang', { dealt: 10 });
      s = clashWith(s, [0]).state;
      eq(s.players[0].lanes[0].id, 'LEG_badang2');
    }],
    ['Deck validation: size, copies and factions', () => {
      ok(E.validateDeck(PRESET_DECKS[0]).ok, 'preset 0 valid: ' + E.validateDeck(PRESET_DECKS[0]).errors);
      PRESET_DECKS.forEach(d => ok(E.validateDeck(d).ok, d.name + ': ' + E.validateDeck(d).errors.join(', ')));
      ok(!E.validateDeck(deckOf({ NEU_bot: 29 }, null, 'G_LEG')).ok, '29 cards invalid');
      ok(!E.validateDeck(deckOf({ NEU_bot: 3, NEU_cat: 27 })).ok, '3 copies invalid');
      ok(!E.validateDeck(deckOf({ LEG_runner: 2, TID_crab: 2, NEO_drone: 2, NEU_bot: 24 })).ok, '3 factions invalid');
      ok(!E.validateDeck(deckOf({ LEG_badang: 2, NEU_bot: 28 })).ok, '2 legendaries invalid');
    }],
    ['Fatigue: empty deck deals 1, then 2, then 3', () => {
      let s = game();
      s.players[0].deck = []; s.players[1].deck = [];
      s = A(s, { type: 'pass', p: 0 }).state; s = A(s, { type: 'pass', p: 1 }).state;
      eq(s.players[0].guardian.hp, 19);
      s = A(s, { type: 'pass', p: s.active }).state; s = A(s, { type: 'pass', p: s.active }).state;
      eq(s.players[0].guardian.hp, 17);
    }],
    ['Arrival effects and Spread', () => {
      let s = game();
      put(s, 0, 1, 'NEO_golem', { enteredRound: 0 });
      put(s, 1, 0, 'NEU_cat'); put(s, 1, 1, 'NEU_cat'); put(s, 1, 2, 'NEU_cat'); put(s, 1, 3, 'NEU_cat');
      const uid = give(s, 0, 'NEO_titan'); s.players[0].mana = 10;
      s = A(s, { type: 'play', p: 0, uid, lane: 1 }).state;
      eq(s.players[1].lanes[0], null); eq(s.players[1].lanes[1], null); eq(s.players[1].lanes[2], null);
      ok(s.players[1].lanes[3], 'lane 3 untouched');
    }],
    ['Veil blocks enemy spells on Home Turf', () => {
      let s = game();
      s.players[1].terrains[0] = 'Night Market';
      put(s, 1, 0, 'NGT_pontianak');
      const uid = give(s, 0, 'NEO_glitch'); s.players[0].mana = 5;
      ok(!E.legalActions(s).some(a => a.uid === uid && a.target && a.target.lane === 0), 'veiled');
    }],
    ['Last Breath triggers on death (Lantern Wisp drains 2)', () => {
      let s = game();
      put(s, 0, 0, 'NEU_golem'); put(s, 1, 0, 'NGT_wisp');
      s = clashWith(s, [0]).state;
      eq(s.players[0].guardian.hp, 18); eq(s.players[1].guardian.hp, 20, 'healed back to max');
    }],
    ['Box odds over 100,000 openings match the table (±0.5%)', () => {
      const rng = { rng: 12345 }, n = 100000, counts = {};
      RARITIES.forEach(r => { counts[r] = 0; });
      for (let i = 0; i < n; i++) counts[ECONOMY.rollRarity(rng)]++;
      RARITIES.forEach(r => ok(Math.abs(counts[r] / n - CONFIG.odds[r]) < 0.005, r + ' ' + (counts[r] / n).toFixed(4)));
    }],
    ['Pity: Legendary within 20 boxes, Secret within 100', () => {
      const rng = { rng: 99 };
      let pity = { legendary: 0, secret: 0 }, sinceL = 0, sinceS = 0, maxL = 0, maxS = 0;
      for (let i = 0; i < 3000; i++) {
        const r = ECONOMY.openBox('standard', pity, rng);
        pity = r.pity;
        sinceL = r.cards.some(c => c.rarity === 'Legendary' || c.rarity === 'Secret') ? 0 : sinceL + 1;
        sinceS = r.cards.some(c => c.rarity === 'Secret') ? 0 : sinceS + 1;
        maxL = Math.max(maxL, sinceL); maxS = Math.max(maxS, sinceS);
      }
      ok(maxL < 20, 'legendary drought ' + maxL); ok(maxS < 100, 'secret drought ' + maxS);
    }],
    ['Every box has at least one Rare or better', () => {
      const rng = { rng: 5 };
      for (let i = 0; i < 2000; i++) ok(ECONOMY.openBox('standard', {}, rng).cards.some(c => ECONOMY.rank(c.rarity) >= 1));
    }],
    ['AI completes full games without errors', () => {
      for (let g = 0; g < 4; g++) {
        let s = E.newGame(PRESET_DECKS[g % 5], PRESET_DECKS[(g + 1) % 5], { seed: 100 + g }).state;
        s = E.apply(s, { type: 'mulligan', p: 0, uids: AI.mulligan(s, 0) }).state;
        s = E.apply(s, { type: 'mulligan', p: 1, uids: AI.mulligan(s, 1) }).state;
        let steps = 0;
        while (s.phase !== 'over' && steps++ < 3000) {
          const a = AI.choose(s, { difficulty: 'Normal' });
          const r = E.apply(s, a);
          if (r.error) throw new Error('AI illegal ' + JSON.stringify(a) + ' ' + r.error);
          s = r.state;
        }
        eq(s.phase, 'over', 'game ended');
      }
    }]
  ];

  function run() {
    return list.map(([name, fn]) => {
      try { fn(); return { name, pass: true }; } catch (e) { return { name, pass: false, error: e.message }; }
    });
  }

  // Headless AI-vs-AI simulator
  function simulate(deckA, deckB, n, o) {
    o = o || {};
    const res = { games: 0, winsA: 0, winsB: 0, draws: 0, firstWins: 0, rounds: 0, cardPlays: {} };
    for (let g = 0; g < n; g++) {
      let s = E.newGame(deckA, deckB, { seed: (o.seed || 1) + g * 7919 }).state;
      const first = s.token;
      s = E.apply(s, { type: 'mulligan', p: 0, uids: AI.mulligan(s, 0) }).state;
      s = E.apply(s, { type: 'mulligan', p: 1, uids: AI.mulligan(s, 1) }).state;
      const played = [{}, {}];
      let steps = 0;
      while (s.phase !== 'over' && steps++ < 4000) {
        const a = AI.choose(s, { difficulty: o.difficulty || 'Normal', personality: o.personality });
        const r = E.apply(s, a, { trusted: true });
        r.events.forEach(e => { if (e.t === 'play') played[e.p][e.id] = 1; });
        s = r.state;
      }
      res.games++; res.rounds += s.round;
      if (s.winner === 0) res.winsA++; else if (s.winner === 1) res.winsB++; else res.draws++;
      if (s.winner === first) res.firstWins++;
      [0, 1].forEach(p => Object.keys(played[p]).forEach(id => {
        const c = res.cardPlays[id] || (res.cardPlays[id] = { played: 0, won: 0 });
        c.played++; if (s.winner === p) c.won++;
      }));
    }
    res.avgRounds = res.rounds / Math.max(1, res.games);
    res.firstPlayerRate = res.firstWins / Math.max(1, res.games);
    res.flags = Object.keys(res.cardPlays).filter(id => res.cardPlays[id].played >= 10).map(id => ({ id, rate: res.cardPlays[id].won / res.cardPlays[id].played }))
      .filter(x => x.rate > 0.6 || x.rate < 0.4).sort((a, b) => b.rate - a.rate);
    return res;
  }

  return { run, simulate, list };
})();
