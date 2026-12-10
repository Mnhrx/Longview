/* ============================================================
   AI — one-step lookahead on cloned states, scored by a board
   evaluation. Personalities change the weights. It never reads
   the opponent's hand or either deck order.
   ============================================================ */
const AI = (() => {
  const PERSONALITY = {
    Balanced: { face: 1.0, board: 1.0, cards: 0.6, home: 0.4, threat: 0.6 },
    Aggro: { face: 1.8, board: 0.7, cards: 0.3, home: 0.3, threat: 1.0 },
    Control: { face: 0.7, board: 1.4, cards: 0.9, home: 0.4, threat: 0.4 },
    Combo: { face: 0.9, board: 1.0, cards: 0.7, home: 1.0, threat: 0.5 }
  };
  const NOISE = { Easy: 3.0, Normal: 0.6, Hard: 0 };
  const aiRng = { rng: 0x2545F491 };

  function unitValue(s, side, lane) {
    const v = ENGINE.view(s, side, lane);
    if (!v) return 0;
    let val = v.atk * 1.1 + v.hp * 0.9;
    const kw = v.c.keywords;
    if (kw.indexOf('Guard') >= 0) val += 1;
    if (kw.indexOf('Drain') >= 0) val += v.atk * 0.4;
    if (kw.indexOf('Overflow') >= 0) val += v.atk * 0.3;
    if (v.u.shield) val += 1.5;
    if (v.c.levelUp) val += 2;
    if (v.u.stun) val -= v.atk * 0.5;
    return val;
  }

  // Score from player p's point of view
  function evaluate(s, p, w) {
    w = w || PERSONALITY.Balanced;
    if (s.phase === 'over') return s.winner === p ? 10000 : (s.winner === -1 ? 0 : -10000);
    const me = s.players[p], en = s.players[1 - p];
    let sc = 0;
    sc += (me.guardian.hp - en.guardian.hp) * 1.5 * w.face;
    if (en.guardian.hp <= 6) sc += (7 - en.guardian.hp) * 2 * w.face;
    if (me.guardian.hp <= 6) sc -= (7 - me.guardian.hp) * 2;
    for (let l = 0; l < 4; l++) {
      sc += unitValue(s, p, l) * w.board;
      sc -= unitValue(s, 1 - p, l) * w.board;
      if (me.lanes[l] && ENGINE.onHomeTurf(s, p, l)) sc += 1 * w.home;
      if (en.lanes[l] && ENGINE.onHomeTurf(s, 1 - p, l)) sc -= 1 * w.home;
      // open lanes: threat on the guardian for whoever attacks next
      if (me.lanes[l] && !en.lanes[l]) sc += ENGINE.atk(s, p, l) * 0.5 * w.threat * (s.token === p ? 1.4 : 0.8);
      if (en.lanes[l] && !me.lanes[l]) sc -= ENGINE.atk(s, 1 - p, l) * 0.5 * (s.token !== p ? 1.4 : 0.8);
      if (me.relics[l]) sc += 1.5;
      if (en.relics[l]) sc -= 1.5;
    }
    sc += me.hand.length * 0.8 * w.cards - en.hand.length * 0.8 * w.cards;
    sc += me.spellMana * 0.15;
    return sc;
  }

  function opts(o) {
    o = o || {};
    return { w: PERSONALITY[o.personality] || PERSONALITY.Balanced, noise: NOISE[o.difficulty || 'Normal'], difficulty: o.difficulty || 'Normal' };
  }

  // Simulate the opponent passing and the clash happening, to value deploy choices on Hard
  function rollout(s, p, w) {
    let st = s, guard = 0;
    while (st.phase !== 'over' && ENGINE.actor(st) != null && guard++ < 12) {
      const who = ENGINE.actor(st);
      let a;
      if (st.phase === 'deploy') a = { type: 'pass', p: who };
      else if (st.phase === 'attack') a = bestAttack(st, who, w);
      else a = { type: 'done', p: who };
      const startRound = st.round;
      st = ENGINE.apply(st, a, { trusted: true }).state;
      if (st.round !== startRound) break;
    }
    return evaluate(st, p, w);
  }

  function bestAttack(s, p, w) {
    const acts = ENGINE.legalActions(s).filter(a => a.type === 'attack');
    let best = acts[0], bv = -Infinity;
    acts.forEach(a => {
      let st = ENGINE.apply(s, a, { trusted: true }).state;
      // assume the defender just finishes (no hidden-info peeking at their quick spells)
      let g = 0;
      while ((st.phase === 'reactDef' || st.phase === 'reactAtt') && g++ < 6) {
        const who = ENGINE.actor(st);
        let sub = { type: 'done', p: who };
        if (st.phase === 'reactDef') sub = bestGuard(st, who, w) || sub;
        st = ENGINE.apply(st, sub, { trusted: true }).state;
      }
      const v = evaluate(st, p, w);
      if (v > bv) { bv = v; best = a; }
    });
    return best;
  }

  function bestGuard(s, p, w) {
    const gs = ENGINE.legalActions(s).filter(a => a.type === 'guard');
    if (!gs.length) return null;
    const base = (() => {
      let st = ENGINE.apply(s, { type: 'done', p }, { trusted: true }).state;
      st = ENGINE.apply(st, { type: 'done', p: 1 - p }, { trusted: true }).state;
      return evaluate(st, p, w);
    })();
    let best = null, bv = base;
    gs.forEach(a => {
      let st = ENGINE.apply(s, a, { trusted: true }).state;
      st = ENGINE.apply(st, { type: 'done', p }, { trusted: true }).state;
      if (st.phase === 'reactAtt') st = ENGINE.apply(st, { type: 'done', p: 1 - p }, { trusted: true }).state;
      const v = evaluate(st, p, w);
      if (v > bv + 0.3) { bv = v; best = a; }
    });
    return best;
  }

  // Value of resolving the current clash after taking action a (for reaction windows)
  function clashValue(s, p, w) {
    let st = s, g = 0;
    while ((st.phase === 'reactDef' || st.phase === 'reactAtt') && g++ < 6) st = ENGINE.apply(st, { type: 'done', p: ENGINE.actor(st) }, { trusted: true }).state;
    return evaluate(st, p, w);
  }

  function choose(s, o) {
    const p = ENGINE.actor(s);
    if (p == null) return null;
    const { w, noise, difficulty } = opts(o);
    const rand = () => ENGINE.rnd(aiRng);
    if (s.phase === 'attack') {
      if (difficulty === 'Easy') {
        const acts = ENGINE.legalActions(s).filter(a => a.type === 'attack');
        return acts[acts.length - 1]; // attack with everything
      }
      return bestAttack(s, p, w);
    }
    const acts = ENGINE.legalActions(s);
    if (s.phase === 'reactDef' || s.phase === 'reactAtt') {
      if (s.phase === 'reactDef') { const g = bestGuard(s, p, w); if (g) return g; }
      const base = clashValue(s, p, w);
      let best = acts.find(a => a.type === 'done'), bv = base + 1.0; // spells must clearly help
      acts.forEach(a => {
        if (a.type !== 'play') return;
        const v = clashValue(ENGINE.apply(s, a, { trusted: true }).state, p, w);
        if (v > bv) { bv = v; best = a; }
      });
      return best;
    }
    // deploy
    let best = null, bv = -Infinity;
    acts.forEach(a => {
      const st = ENGINE.apply(s, a, { trusted: true }).state;
      let v = difficulty === 'Hard' ? rollout(st, p, w) : evaluate(st, p, w);
      if (a.type === 'pass') v -= 0.8; // prefer doing something useful
      if (noise) v += (rand() - 0.5) * noise * 2;
      if (v > bv) { bv = v; best = a; }
    });
    return best;
  }

  function mulligan(s, p, o) {
    const hand = s.players[p].hand;
    const hard = (o && o.difficulty) === 'Hard';
    return hand.filter(h => { const c = CARD_DB[h.id]; return c.cost >= (hard ? 5 : 6); }).map(h => h.uid);
  }

  return { choose, evaluate, mulligan, PERSONALITY };
})();
