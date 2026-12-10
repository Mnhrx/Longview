/* ============================================================
   ENGINE — pure rules. apply(state, action) -> { state, events }
   The state is plain JSON (clone-safe). The UI never mutates it.
   ============================================================ */
const ENGINE = (() => {
  // ---------- PRNG (mulberry32), state kept inside the game state ----------
  function rnd(s) {
    s.rng = (s.rng + 0x6D2B79F5) >>> 0;
    let t = s.rng;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  }
  function shuffle(s, arr) {
    for (let i = arr.length - 1; i > 0; i--) {
      const j = Math.floor(rnd(s) * (i + 1));
      [arr[i], arr[j]] = [arr[j], arr[i]];
    }
    return arr;
  }
  const clone = o => JSON.parse(JSON.stringify(o));
  const card = id => CARD_DB[id];
  const isSpell = c => c.type === 'SpellQuick' || c.type === 'SpellSlow' || c.type === 'Terrain';
  const isUnitCard = c => c.type === 'Creature' || c.type === 'Champion' || c.type === 'Evolution';
  const terrainFaction = t => (TERRAINS[t] || {}).faction;

  // ---------- setup ----------
  function deckList(deck) {
    const out = [];
    Object.keys(deck.cards).forEach(id => { for (let i = 0; i < deck.cards[id]; i++) out.push(id); });
    return out;
  }
  function newPlayer(s, deck, idx, opts) {
    const g = GUARDIANS[deck.guardian] || GUARDIANS.G_LEG;
    const hp = (opts && opts.hp && opts.hp[idx]) || CONFIG.guardianHP;
    const cards = shuffle(s, deckList(deck).map(id => ({ uid: s.uid++, id })));
    return {
      name: (opts && opts.names && opts.names[idx]) || ('Player ' + (idx + 1)),
      guardian: { id: g.id, faction: g.faction, hp, max: hp },
      deck: cards, hand: [], mana: 0, maxMana: 0, spellMana: 0, fatigue: 0,
      terrains: (deck.terrains || ['Kampung', 'Kampung', 'Kampung', 'Kampung']).slice(0, 4),
      lanes: [null, null, null, null], relics: [null, null, null, null],
      factionsPlayed: [], spellsThisRound: 0, legendSaveUsed: false, mulliganed: false
    };
  }

  function newGame(deckA, deckB, opts) {
    opts = opts || {};
    const s = {
      rng: (opts.seed >>> 0) || 1, uid: 1, round: 0, phase: 'mulligan', token: 0, active: 0, passes: 0,
      attackers: [], blocks: {}, winner: null, players: [], log: [], rules: opts.rules || {}
    };
    s.players = [newPlayer(s, deckA, 0, opts), newPlayer(s, deckB, 1, opts)];
    s.token = opts.firstToken != null ? opts.firstToken : (rnd(s) < 0.5 ? 0 : 1);
    const ev = [];
    for (let p = 0; p < 2; p++) for (let i = 0; i < CONFIG.startHand; i++) draw(s, p, ev, true);
    draw(s, 1 - s.token, ev, true);
    // boss rules
    if (s.rules.startUnits) s.rules.startUnits.forEach(r => { summon(s, r.side, r.lane, r.card, ev); });
    if (s.rules.allTerrain) s.players.forEach(p => { p.terrains = p.terrains.map(() => s.rules.allTerrain); });
    s.active = s.token;
    ev.push({ t: 'start', token: s.token });
    return { state: s, events: ev };
  }

  // ---------- derived stats ----------
  function unitCard(u) { return card(u.id); }
  function onHomeTurf(s, side, lane) {
    const u = s.players[side].lanes[lane];
    if (!u) return false;
    return terrainFaction(s.players[side].terrains[lane]) === unitCard(u).faction;
  }
  function maxHp(s, side, lane) {
    const u = s.players[side].lanes[lane], c = unitCard(u);
    let h = c.health + u.permHp;
    if (onHomeTurf(s, side, lane)) h += CONFIG.homeTurf.hp;
    const r = s.players[side].relics[lane];
    if (r && card(r.id).aura && card(r.id).aura.hp) h += card(r.id).aura.hp;
    return h;
  }
  function hp(s, side, lane) { return maxHp(s, side, lane) - s.players[side].lanes[lane].dmg; }
  function atk(s, side, lane) {
    const P = s.players[side], u = P.lanes[lane], c = unitCard(u);
    let a = c.attack + u.permAtk + u.tempAtk;
    if (onHomeTurf(s, side, lane)) a += CONFIG.homeTurf.atk;
    const r = P.relics[lane];
    if (r) {
      const au = card(r.id).aura || {};
      if (au.atk) a += au.atk;
      if (au.atkPerFaction) a += au.atkPerFaction * P.factionsPlayed.length;
    }
    if (P.guardian.id === 'G_WLD' && hp(s, side, lane) >= 5) a += 1;
    return Math.max(0, a);
  }
  function has(u, kw) { return unitCard(u).keywords.indexOf(kw) >= 0; }
  function view(s, side, lane) {
    const u = s.players[side].lanes[lane];
    if (!u) return null;
    return { u, c: unitCard(u), atk: atk(s, side, lane), hp: hp(s, side, lane), max: maxHp(s, side, lane), home: onHomeTurf(s, side, lane) };
  }

  // ---------- primitives ----------
  function draw(s, p, ev, quiet) {
    const P = s.players[p];
    if (!P.deck.length) {
      P.fatigue++;
      ev.push({ t: 'fatigue', p, amount: P.fatigue });
      damageGuardian(s, p, P.fatigue, ev);
      return;
    }
    const c = P.deck.shift();
    if (P.hand.length >= CONFIG.maxHand) { ev.push({ t: 'burn', p, id: c.id }); return; }
    P.hand.push(c);
    ev.push({ t: 'draw', p, uid: c.uid, quiet: !!quiet });
  }
  function damageGuardian(s, p, n, ev, src) {
    if (n <= 0 || s.phase === 'over') return 0;
    const G = s.players[p].guardian;
    G.hp -= n;
    ev.push({ t: 'gdmg', p, amount: n, hp: G.hp, src });
    checkWin(s, ev);
    return n;
  }
  function healGuardian(s, p, n, ev) {
    const G = s.players[p].guardian;
    const h = Math.min(n, G.max - G.hp);
    if (h > 0) { G.hp += h; ev.push({ t: 'gheal', p, amount: h, hp: G.hp }); }
  }
  function checkWin(s, ev) {
    if (s.phase === 'over') return;
    const a = s.players[0].guardian.hp <= 0, b = s.players[1].guardian.hp <= 0;
    if (a || b) {
      s.phase = 'over';
      s.winner = a && b ? -1 : (a ? 1 : 0);
      ev.push({ t: 'over', winner: s.winner });
    }
  }
  function newUnit(s, id, side) {
    return { uid: s.uid++, id, owner: side, dmg: 0, permAtk: 0, permHp: 0, tempAtk: 0, endDamage: 0,
      shield: card(id).keywords.indexOf('Shield') >= 0, stun: false, enteredRound: s.round, pulseUsed: false, dealt: 0, rounds: 0, protectUsed: false };
  }
  function summon(s, side, lane, id, ev) {
    const P = s.players[side];
    if (P.lanes[lane]) return null;
    const u = newUnit(s, id, side);
    P.lanes[lane] = u;
    ev.push({ t: 'summon', side, lane, id, uid: u.uid });
    return u;
  }

  // Deal damage to a unit. Returns damage actually taken.
  function damageUnit(s, side, lane, n, ev, src) {
    const P = s.players[side];
    let u = P.lanes[lane];
    if (!u || n <= 0) return 0;
    if (u.shield) { u.shield = false; ev.push({ t: 'shieldpop', side, lane }); return 0; }
    const armor = unitCard(u).armor || 0;
    n = Math.max(0, n - armor);
    if (n <= 0) return 0;
    // Radin Mas style protector: takes lethal damage for an adjacent friend once per round
    if (n >= hp(s, side, lane)) {
      for (const d of [-1, 1]) {
        const l2 = lane + d, pr = P.lanes[l2];
        if (l2 >= 0 && l2 < 4 && pr && unitCard(pr).protector && !pr.protectUsed) {
          pr.protectUsed = true;
          ev.push({ t: 'protect', side, from: lane, to: l2 });
          return damageUnit(s, side, l2, n, ev, src);
        }
      }
    }
    u.dmg += n;
    ev.push({ t: 'dmg', side, lane, amount: n, hp: hp(s, side, lane), src });
    return n;
  }
  function healUnit(s, side, lane, n, ev) {
    const u = s.players[side].lanes[lane];
    if (!u) return;
    const h = Math.min(n, u.dmg);
    if (h > 0) { u.dmg -= h; ev.push({ t: 'heal', side, lane, amount: h, hp: hp(s, side, lane) }); }
  }

  // Remove dead units, fire Last Breath, guardian passives. Loops until stable.
  function resolveDeaths(s, ev) {
    let again = true, guard = 0;
    while (again && guard++ < 20) {
      again = false;
      for (let side = 0; side < 2; side++) {
        const P = s.players[side];
        for (let lane = 0; lane < 4; lane++) {
          const u = P.lanes[lane];
          if (!u || hp(s, side, lane) > 0) continue;
          if (P.guardian.id === 'G_LEG' && !P.legendSaveUsed) {
            P.legendSaveUsed = true;
            u.dmg = maxHp(s, side, lane) - 1;
            ev.push({ t: 'save', side, lane });
            continue;
          }
          P.lanes[lane] = null;
          ev.push({ t: 'die', side, lane, id: u.id, uid: u.uid });
          again = true;
          if (P.guardian.id === 'G_NGT') { damageGuardian(s, 1 - side, 1, ev, 'passive'); healGuardian(s, side, 1, ev); }
          runEffects(s, side, lane, unitCard(u), 'lastBreath', ev, { unit: u });
          if (s.phase === 'over') return;
        }
      }
    }
  }

  function checkLevelUps(s, ev) {
    for (let side = 0; side < 2; side++) for (let lane = 0; lane < 4; lane++) {
      const u = s.players[side].lanes[lane];
      if (!u) continue;
      const lv = unitCard(u).levelUp;
      if (!lv) continue;
      const c = lv.condition;
      const ok = (c.type === 'damageDealt' && u.dealt >= c.amount) || (c.type === 'rounds' && u.rounds >= c.amount);
      if (ok) {
        const from = u.id;
        u.id = lv.to;
        ev.push({ t: 'levelup', side, lane, from, to: lv.to });
      }
    }
  }

  // ---------- effects ----------
  function condOk(s, side, lane, cond) {
    if (!cond) return true;
    if (cond.terrain) {
      const t = s.players[side].terrains[lane];
      if (t !== cond.terrain && terrainFaction(t) !== terrainFaction(cond.terrain)) return false;
    }
    if (cond.homeTurf && !onHomeTurf(s, side, lane)) return false;
    return true;
  }
  // targets -> list of {side, lane} (units) or {guardian: side} or {terrain: side, lane}
  function resolveTargets(s, side, lane, ef, ctx) {
    const en = 1 - side, out = [];
    const units = sd => [0, 1, 2, 3].filter(l => s.players[sd].lanes[l]).map(l => ({ side: sd, lane: l }));
    switch (ef.target) {
      case 'self': if (lane != null && s.players[side].lanes[lane]) out.push({ side, lane }); break;
      case 'opposite': if (lane != null) out.push({ side: en, lane }); break;
      case 'enemyGuardian': out.push({ guardian: en }); break;
      case 'ownGuardian': out.push({ guardian: side }); break;
      case 'allEnemyUnits': return units(en);
      case 'allFriendlyUnits': return units(side);
      case 'otherFriendlyUnits': return units(side).filter(t => t.lane !== lane);
      case 'thisLane': out.push({ terrain: side, lane }); break;
      case 'oppositeLane': out.push({ terrain: en, lane }); break;
      case 'pick': if (ctx.target) out.push(ctx.target); break;
    }
    if (ef.spread) {
      const base = out.slice();
      base.forEach(t => {
        if (t.lane == null || t.guardian != null) return;
        [t.lane - 1, t.lane + 1].forEach(l => { if (l >= 0 && l < 4) out.push({ side: t.side, lane: l }); });
      });
    }
    return out;
  }
  function runEffects(s, side, lane, c, on, ev, ctx) {
    ctx = ctx || {};
    (c.effects || []).forEach(ef => {
      if (ef.on !== on || s.phase === 'over') return;
      if (lane != null && !condOk(s, side, lane, ef.if)) return;
      doEffect(s, side, lane, ef, ev, ctx, c);
    });
  }
  function doEffect(s, side, lane, ef, ev, ctx, c) {
    const P = s.players[side];
    const tg = () => resolveTargets(s, side, lane, ef, ctx);
    switch (ef.do) {
      case 'damage':
        tg().forEach(t => {
          if (t.guardian != null) damageGuardian(s, t.guardian, ef.amount, ev, c.id);
          else if (s.players[t.side].lanes[t.lane]) damageUnit(s, t.side, t.lane, ef.amount, ev, c.id);
        });
        break;
      case 'heal':
        tg().forEach(t => { if (t.guardian != null) healGuardian(s, t.guardian, ef.amount, ev); else healUnit(s, t.side, t.lane, ef.amount, ev); });
        break;
      case 'healGuardian': healGuardian(s, side, ef.amount, ev); break;
      case 'buff':
        tg().forEach(t => {
          const u = t.side != null && s.players[t.side].lanes[t.lane];
          if (!u) return;
          if (ef.temp) u.tempAtk += ef.atk || 0; else { u.permAtk += ef.atk || 0; u.permHp += ef.hp || 0; }
          if (ef.endDamage) u.endDamage += ef.endDamage;
          ev.push({ t: 'buff', side: t.side, lane: t.lane, atk: ef.atk || 0, hp: ef.temp ? 0 : (ef.hp || 0), temp: !!ef.temp });
        });
        break;
      case 'shield':
        tg().forEach(t => { const u = t.side != null && s.players[t.side].lanes[t.lane]; if (u) { u.shield = true; ev.push({ t: 'shield', side: t.side, lane: t.lane }); } });
        break;
      case 'stun':
        tg().forEach(t => { const u = t.side != null && s.players[t.side].lanes[t.lane]; if (u) { u.stun = true; ev.push({ t: 'stun', side: t.side, lane: t.lane }); } });
        break;
      case 'summon': {
        let lanes = [];
        if (ef.where === 'adjacentEmpty') lanes = [lane - 1, lane + 1].filter(l => l >= 0 && l < 4 && !P.lanes[l]);
        else if (ef.where === 'allEmpty') lanes = [0, 1, 2, 3].filter(l => !P.lanes[l]);
        else if (ef.where === 'randomEmpty') { const e = [0, 1, 2, 3].filter(l => !P.lanes[l]); if (e.length) lanes = [e[Math.floor(rnd(s) * e.length)]]; }
        lanes.forEach(l => summon(s, side, l, ef.card, ev));
        break;
      }
      case 'draw': for (let i = 0; i < ef.amount; i++) draw(s, side, ev); break;
      case 'drain': damageGuardian(s, 1 - side, ef.amount, ev, c.id); healGuardian(s, side, ef.amount, ev); break;
      case 'terrain':
        tg().forEach(t => {
          if (t.terrain == null) return;
          s.players[t.terrain].terrains[t.lane] = ef.terrain;
          ev.push({ t: 'terrain', side: t.terrain, lane: t.lane, terrain: ef.terrain });
        });
        break;
      case 'destroy':
        tg().forEach(t => { const u = t.side != null && s.players[t.side].lanes[t.lane]; if (u) { u.dmg = 999; u.shield = false; ev.push({ t: 'destroy', side: t.side, lane: t.lane }); } });
        break;
      case 'swap': {
        const tgt = ctx.target;
        if (!tgt || tgt.lanes == null) break;
        const [a, b] = tgt.lanes;
        const ua = P.lanes[a], ub = P.lanes[b];
        P.lanes[a] = ub; P.lanes[b] = ua;
        [ua, ub].forEach(u => { if (u) u.shield = true; });
        ev.push({ t: 'swap', side, a, b });
        break;
      }
    }
  }

  // ---------- costs & legality ----------
  function costOf(s, p, c) {
    let k = c.cost;
    if (isSpell(c) && s.players[p].guardian.id === 'G_NEO' && s.players[p].spellsThisRound === 0) k -= 1;
    if (isSpell(c) && s.rules.bossFreeSpell === p && s.players[p].spellsThisRound === 0) k = 0;
    return Math.max(0, k);
  }
  function canAfford(s, p, c) {
    const P = s.players[p], k = costOf(s, p, c);
    return isSpell(c) ? P.mana + P.spellMana >= k : P.mana >= k;
  }
  function pay(s, p, c) {
    const P = s.players[p];
    let k = costOf(s, p, c);
    if (isSpell(c)) { const fromSpell = Math.min(P.spellMana, k); P.spellMana -= fromSpell; k -= fromSpell; }
    P.mana -= k;
  }
  function veiled(s, side, lane) {
    const u = s.players[side].lanes[lane];
    return u && has(u, 'Veil') && onHomeTurf(s, side, lane);
  }
  // all valid targets for a card's pick, given the lane it's played to (units) or none (spells)
  function pickTargets(s, p, c, lane, isPulse) {
    const en = 1 - p, out = [];
    const spellLike = isSpell(c) || isPulse;
    const enemyUnits = () => [0, 1, 2, 3].filter(l => s.players[en].lanes[l] && !(spellLike && veiled(s, en, l))).map(l => ({ side: en, lane: l }));
    const friendUnits = () => [0, 1, 2, 3].filter(l => s.players[p].lanes[l] && l !== (isUnitCard(c) && !isPulse ? lane : -1)).map(l => ({ side: p, lane: l }));
    switch (c.pick) {
      case 'enemyUnit': return enemyUnits();
      case 'friendlyUnit': return friendUnits();
      case 'anyUnit': return enemyUnits().concat(friendUnits());
      case 'enemyAny': return enemyUnits().concat([{ guardian: en }]);
      case 'adjacentFriendly': return [lane - 1, lane + 1].filter(l => l >= 0 && l < 4 && s.players[p].lanes[l]).map(l => ({ side: p, lane: l }));
      case 'friendlyLane': return [0, 1, 2, 3].map(l => ({ terrain: p, lane: l }));
      case 'enemyLane': return [0, 1, 2, 3].map(l => ({ terrain: en, lane: l }));
      case 'twoFriendly': {
        const f = [0, 1, 2, 3].filter(l => s.players[p].lanes[l]);
        for (let i = 0; i < 4; i++) for (let j = i + 1; j < 4; j++) if (f.indexOf(i) >= 0 || f.indexOf(j) >= 0) {
          if (s.players[p].lanes[i] || s.players[p].lanes[j]) out.push({ side: p, lanes: [i, j] });
        }
        return out.filter(t => s.players[p].lanes[t.lanes[0]] && s.players[p].lanes[t.lanes[1]]);
      }
    }
    return out;
  }
  function sameTarget(a, b) { return JSON.stringify(a) === JSON.stringify(b); }

  // Can player p act now (whose window is it)?
  function actor(s) {
    if (s.phase === 'deploy') return s.active;
    if (s.phase === 'attack') return s.token;
    if (s.phase === 'reactDef') return 1 - s.token;
    if (s.phase === 'reactAtt') return s.token;
    return null;
  }

  // Enumerate all legal actions for the acting player (used by AI, UI hints, tests)
  function legalActions(s) {
    const p = actor(s), out = [];
    if (p == null) return out;
    const P = s.players[p];
    if (s.phase === 'attack') {
      const ready = [0, 1, 2, 3].filter(l => P.lanes[l] && !P.lanes[l].stun && atk(s, p, l) > 0);
      const n = ready.length;
      for (let m = 0; m < (1 << n); m++) out.push({ type: 'attack', p, lanes: ready.filter((_, i) => m & (1 << i)) });
      return out;
    }
    const reacting = s.phase === 'reactDef' || s.phase === 'reactAtt';
    P.hand.forEach(h => {
      const c = card(h.id);
      if (!canAfford(s, p, c)) return;
      if (reacting && c.type !== 'SpellQuick') return;
      if (c.type === 'Creature' || c.type === 'Champion') {
        [0, 1, 2, 3].forEach(l => {
          if (P.lanes[l]) return;
          if (c.pick) {
            const ts = pickTargets(s, p, c, l);
            if (ts.length) ts.forEach(t => out.push({ type: 'play', p, uid: h.uid, lane: l, target: t }));
            if (!ts.length || c.optionalPick) out.push({ type: 'play', p, uid: h.uid, lane: l });
          } else out.push({ type: 'play', p, uid: h.uid, lane: l });
        });
      } else if (c.type === 'Evolution') {
        [0, 1, 2, 3].forEach(l => {
          const u = P.lanes[l];
          if (u && u.id === c.evolvesFrom && u.enteredRound < s.round) out.push({ type: 'play', p, uid: h.uid, lane: l });
        });
      } else if (c.type === 'Relic') {
        [0, 1, 2, 3].forEach(l => { if (!P.relics[l]) out.push({ type: 'play', p, uid: h.uid, lane: l }); });
      } else {
        if (c.pick) pickTargets(s, p, c, null).forEach(t => out.push({ type: 'play', p, uid: h.uid, target: t }));
        else out.push({ type: 'play', p, uid: h.uid });
      }
    });
    if (s.phase === 'deploy') {
      [0, 1, 2, 3].forEach(l => {
        const u = P.lanes[l];
        if (!u) return;
        const c = unitCard(u);
        if (c.keywords.indexOf('Pulse') >= 0 && !u.pulseUsed) {
          if (c.pick) pickTargets(s, p, c, l, true).forEach(t => out.push({ type: 'pulse', p, lane: l, target: t }));
          else out.push({ type: 'pulse', p, lane: l });
        }
        if (c.keywords.indexOf('Shift') >= 0 && !u.stun) {
          [l - 1, l + 1].forEach(to => { if (to >= 0 && to < 4 && !P.lanes[to]) out.push({ type: 'shift', p, lane: l, to }); });
        }
      });
      out.push({ type: 'pass', p });
    } else {
      if (s.phase === 'reactDef') {
        // Guard redirects: a Guard creature may block an attack aimed at an adjacent lane
        s.attackers.forEach(al => {
          [al - 1, al + 1].forEach(gl => {
            if (gl < 0 || gl > 3) return;
            const g = P.lanes[gl];
            if (g && has(g, 'Guard') && !g.stun && s.blocks[al] == null && Object.values(s.blocks).indexOf(gl) < 0) out.push({ type: 'guard', p, from: gl, to: al });
          });
        });
      }
      out.push({ type: 'done', p });
    }
    return out;
  }

  // ---------- round flow ----------
  function startRound(s, ev) {
    s.round++;
    s.phase = 'deploy';
    s.passes = 0;
    s.attackers = []; s.blocks = {};
    s.active = s.token;
    ev.push({ t: 'round', round: s.round, token: s.token });
    for (let p = 0; p < 2; p++) {
      const P = s.players[p];
      P.maxMana = Math.min(CONFIG.maxMana, s.round);
      P.mana = P.maxMana;
      P.spellsThisRound = 0; P.legendSaveUsed = false;
      P.lanes.forEach(u => { if (u) { u.pulseUsed = false; u.protectUsed = false; } });
    }
    for (let p = 0; p < 2; p++) { draw(s, p, ev); if (s.phase === 'over') return; }
    // start-of-round triggers (token holder first)
    [s.token, 1 - s.token].forEach(p => {
      const P = s.players[p];
      for (let l = 0; l < 4; l++) {
        const u = P.lanes[l];
        if (u) runEffects(s, p, l, unitCard(u), 'startRound', ev, { unit: u });
        const r = P.relics[l];
        if (r && card(r.id).relicStart && P.lanes[l]) {
          P.lanes[l].tempAtk += card(r.id).relicStart.atk || 0;
          ev.push({ t: 'buff', side: p, lane: l, atk: card(r.id).relicStart.atk || 0, hp: 0, temp: true });
        }
        if (P.lanes[l] && TERRAINS[P.terrains[l]] && TERRAINS[P.terrains[l]].heal) healUnit(s, p, l, TERRAINS[P.terrains[l]].heal, ev);
      }
      if (P.guardian.id === 'G_TID') {
        let best = -1, most = 0;
        P.lanes.forEach((u, l) => { if (u && u.dmg > most) { most = u.dmg; best = l; } });
        if (best >= 0) healUnit(s, p, best, 1, ev);
      }
    });
    if (s.rules.roundSummon) { const r = s.rules.roundSummon; const e = [0, 1, 2, 3].filter(l => !s.players[r.side].lanes[l]); if (e.length) summon(s, r.side, e[Math.floor(rnd(s) * e.length)], r.card, ev); }
    resolveDeaths(s, ev);
    checkLevelUps(s, ev);
  }

  function endRound(s, ev) {
    for (let p = 0; p < 2; p++) {
      const P = s.players[p];
      for (let l = 0; l < 4; l++) {
        const u = P.lanes[l];
        if (!u) continue;
        runEffects(s, p, l, unitCard(u), 'endRound', ev, { unit: u });
        if (u.endDamage) { damageUnit(s, p, l, u.endDamage, ev, 'overclock'); }
      }
    }
    resolveDeaths(s, ev);
    if (s.phase === 'over') return;
    for (let p = 0; p < 2; p++) {
      const P = s.players[p];
      P.lanes.forEach(u => { if (u) { u.tempAtk = 0; u.endDamage = 0; u.stun = false; u.rounds++; } });
      P.spellMana = Math.min(CONFIG.spellManaCap, P.spellMana + P.mana);
      P.mana = 0;
    }
    checkLevelUps(s, ev);
    s.token = 1 - s.token;
    ev.push({ t: 'endround', token: s.token });
    // Two-phase boss: change terrain at half HP
    if (s.rules.phaseTwo && !s.rules.phaseTwoDone) {
      const b = s.players[s.rules.phaseTwo.side];
      if (b.guardian.hp <= b.guardian.max / 2) {
        s.rules.phaseTwoDone = true;
        b.terrains = b.terrains.map(() => s.rules.phaseTwo.terrain);
        ev.push({ t: 'bossphase', side: s.rules.phaseTwo.side, terrain: s.rules.phaseTwo.terrain });
      }
    }
    startRound(s, ev);
  }

  function resolveClash(s, ev) {
    const A = s.token, D = 1 - A, PA = s.players[A], PD = s.players[D];
    ev.push({ t: 'clash', attackers: s.attackers.slice(), blocks: Object.assign({}, s.blocks) });
    s.attackers.forEach(al => {
      if (s.phase === 'over') return;
      const au = PA.lanes[al];
      if (!au || au.stun) return;
      let bl = s.blocks[al] != null ? s.blocks[al] : al;
      let bu = PD.lanes[bl];
      if (s.blocks[al] != null && (!bu || bu.stun)) { bl = al; bu = PD.lanes[al]; }
      if (bu && bu.stun) bu = null;
      const aAtk = atk(s, A, al);
      const ac = unitCard(au);
      ev.push({ t: 'strike', side: A, lane: al, toLane: bu ? bl : null, guarded: bl !== al && !!bu });
      if (!bu) {
        const d = damageGuardian(s, D, aAtk, ev, au.id);
        au.dealt += d;
        if (has(au, 'Drain')) healGuardian(s, A, d, ev);
        return;
      }
      const bAtk = atk(s, D, bl);
      const bc = unitCard(bu);
      const toB = aAtk + (BEATS[ac.faction] === bc.faction ? CONFIG.weaknessBonus : 0);
      const toA = bAtk + (BEATS[bc.faction] === ac.faction ? CONFIG.weaknessBonus : 0);
      const bHpBefore = hp(s, D, bl), bShield = bu.shield;
      const dealtB = damageUnit(s, D, bl, toB, ev, au.id);
      const dealtA = damageUnit(s, A, al, toA, ev, bu.id);
      au.dealt += dealtB; bu.dealt += dealtA;
      if (has(au, 'Drain') && dealtB) healGuardian(s, A, dealtB, ev);
      if (has(bu, 'Drain') && dealtA) healGuardian(s, D, dealtA, ev);
      if (has(au, 'Overflow') && !bShield && toB > bHpBefore) {
        const ex = toB - bHpBefore;
        damageGuardian(s, D, ex, ev, au.id);
        au.dealt += ex;
      }
    });
    resolveDeaths(s, ev);
    checkLevelUps(s, ev);
  }

  function afterAction(s, ev) {
    resolveDeaths(s, ev);
    checkLevelUps(s, ev);
  }

  function playCard(s, a, ev) {
    const p = a.p, P = s.players[p];
    const hi = P.hand.findIndex(h => h.uid === a.uid);
    const h = P.hand[hi], c = card(h.id);
    pay(s, p, c);
    P.hand.splice(hi, 1);
    if (isSpell(c)) P.spellsThisRound++;
    const echoFaction = c.faction;
    ev.push({ t: 'play', p, id: c.id, uid: h.uid, lane: a.lane, target: a.target });
    if (c.type === 'Creature' || c.type === 'Champion') {
      const u = newUnit(s, c.id, p);
      P.lanes[a.lane] = u;
      ev.push({ t: 'enter', side: p, lane: a.lane, id: c.id, uid: u.uid });
      runEffects(s, p, a.lane, c, 'arrival', ev, { target: a.target, unit: u });
    } else if (c.type === 'Evolution') {
      const u = P.lanes[a.lane];
      const from = u.id;
      u.id = c.id;
      ev.push({ t: 'evolve', side: p, lane: a.lane, from, to: c.id });
      runEffects(s, p, a.lane, c, 'arrival', ev, { target: a.target, unit: u });
    } else if (c.type === 'Relic') {
      P.relics[a.lane] = { uid: h.uid, id: c.id };
      ev.push({ t: 'relic', side: p, lane: a.lane, id: c.id });
    } else {
      const lane = a.target && a.target.lane != null ? a.target.lane : null;
      runEffects(s, p, lane, c, 'spell', ev, { target: a.target });
    }
    if (c.faction !== 'Neutral' && P.factionsPlayed.indexOf(c.faction) < 0) P.factionsPlayed.push(c.faction);
    else if (c.faction === 'Neutral' && P.factionsPlayed.indexOf('Neutral') < 0) P.factionsPlayed.push('Neutral');
    // Echo: other friendly creatures of the same faction trigger
    if (s.phase !== 'over' && echoFaction !== 'Neutral') {
      const playedUid = isUnitCard(c) && a.lane != null && P.lanes[a.lane] ? P.lanes[a.lane].uid : -1;
      P.lanes.forEach((u, l) => {
        if (!u || u.uid === playedUid) return;
        const uc = unitCard(u);
        if (uc.faction === echoFaction && uc.keywords.indexOf('Echo') >= 0) { ev.push({ t: 'echo', side: p, lane: l }); runEffects(s, p, l, uc, 'echo', ev, { unit: u }); }
      });
    }
    afterAction(s, ev);
  }

  // ---------- validate + apply ----------
  function isLegal(s, a) {
    return legalActions(s).some(b => b.type === a.type && b.p === a.p && b.uid === a.uid && b.lane === a.lane && b.to === a.to && b.from === a.from &&
      sameTarget(b.target || null, a.target || null) && sameTarget(b.lanes || null, a.lanes || null));
  }

  function apply(state, a, opts) {
    const s = opts && opts.inPlace ? state : clone(state);
    const ev = [];
    if (s.phase === 'over') return { state: s, events: ev, error: 'game over' };
    if (a.type === 'mulligan') {
      if (s.phase !== 'mulligan') return { state: s, events: ev, error: 'not mulligan' };
      const P = s.players[a.p];
      if (P.mulliganed) return { state: s, events: ev, error: 'already' };
      const back = P.hand.filter(h => (a.uids || []).indexOf(h.uid) >= 0);
      P.hand = P.hand.filter(h => (a.uids || []).indexOf(h.uid) < 0);
      P.deck = P.deck.concat(back);
      shuffle(s, P.deck);
      back.forEach(() => draw(s, a.p, ev, true));
      P.mulliganed = true;
      ev.push({ t: 'mulligan', p: a.p, n: back.length });
      if (s.players[0].mulliganed && s.players[1].mulliganed) startRound(s, ev);
      return { state: s, events: ev };
    }
    if (!(opts && opts.trusted) && !isLegal(s, a)) return { state: s, events: ev, error: 'illegal' };
    const p = a.p;
    switch (a.type) {
      case 'play':
        playCard(s, a, ev);
        if (s.phase === 'deploy') { s.passes = 0; s.active = 1 - p; }
        break;
      case 'pulse': {
        const u = s.players[p].lanes[a.lane];
        u.pulseUsed = true;
        ev.push({ t: 'pulse', side: p, lane: a.lane, target: a.target });
        runEffects(s, p, a.lane, unitCard(u), 'pulse', ev, { target: a.target, unit: u });
        afterAction(s, ev);
        s.passes = 0; s.active = 1 - p;
        break;
      }
      case 'shift': {
        const P = s.players[p];
        P.lanes[a.to] = P.lanes[a.lane]; P.lanes[a.lane] = null;
        ev.push({ t: 'shift', side: p, from: a.lane, to: a.to });
        afterAction(s, ev);
        s.passes = 0; s.active = 1 - p;
        break;
      }
      case 'pass':
        s.passes++;
        ev.push({ t: 'pass', p });
        if (s.passes >= 2) {
          const A = s.players[s.token];
          const ready = [0, 1, 2, 3].filter(l => A.lanes[l] && !A.lanes[l].stun && atk(s, s.token, l) > 0);
          if (ready.length) { s.phase = 'attack'; ev.push({ t: 'phase', phase: 'attack' }); }
          else { ev.push({ t: 'noclash' }); endRound(s, ev); }
        } else s.active = 1 - p;
        break;
      case 'attack':
        s.attackers = a.lanes.slice();
        ev.push({ t: 'declare', p, lanes: a.lanes.slice() });
        if (!a.lanes.length) endRound(s, ev);
        else { s.phase = 'reactDef'; ev.push({ t: 'phase', phase: 'reactDef' }); }
        break;
      case 'guard':
        s.blocks[a.to] = a.from;
        ev.push({ t: 'guard', side: p, from: a.from, to: a.to });
        break;
      case 'done':
        if (s.phase === 'reactDef') { s.phase = 'reactAtt'; ev.push({ t: 'phase', phase: 'reactAtt' }); }
        else if (s.phase === 'reactAtt') {
          resolveClash(s, ev);
          if (s.phase !== 'over') endRound(s, ev);
        }
        break;
    }
    return { state: s, events: ev };
  }

  // ---------- deck validation ----------
  function validateDeck(deck) {
    const errs = [];
    let total = 0;
    const factions = new Set();
    Object.keys(deck.cards || {}).forEach(id => {
      const c = CARD_DB[id], n = deck.cards[id];
      if (!c || c.token) { errs.push('Unknown card ' + id); return; }
      total += n;
      if (c.faction !== 'Neutral') factions.add(c.faction);
      const lim = (c.rarity === 'Legendary' || c.rarity === 'Secret') ? CONFIG.maxLegendCopies : CONFIG.maxCopies;
      if (n > lim) errs.push(c.name + ': max ' + lim + ' copies');
    });
    if (total !== CONFIG.deckSize) errs.push('Deck has ' + total + ' cards (needs ' + CONFIG.deckSize + ')');
    if (factions.size > CONFIG.maxFactions) errs.push('Max ' + CONFIG.maxFactions + ' factions');
    if (!GUARDIANS[deck.guardian]) errs.push('Pick a Guardian');
    else if (factions.size && !factions.has(GUARDIANS[deck.guardian].faction)) errs.push('Guardian must match a deck faction');
    return { ok: !errs.length, errors: errs, total, factions: Array.from(factions) };
  }

  return { newGame, apply, legalActions, actor, view, atk, hp, maxHp, onHomeTurf, costOf, canAfford, pickTargets, validateDeck,
    clone, isSpell, isUnitCard, rnd, shuffle, card, deckList, veiled };
})();
