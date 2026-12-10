/* ============================================================
   CAMPAIGN — six district bosses with special rules
   ============================================================ */
const CAMPAIGN = [
  { id: 'ch1', name: 'Old Kampung', boss: 'Captain Jalak', faction: 'Tide', deck: 'P_NT', guardian: 'G_TID', signature: 'TID_mira',
    rule: 'The raiders start with a Todak in every lane.', rules: { startUnits: [0, 1, 2, 3].map(l => ({ side: 1, lane: l, card: 'TID_todak' })) },
    story: ['Village Elder: Aiyo, raiders from the sea again!', 'Captain Jalak: Your kampung is ours. Every lane, every jetty.', 'You: Not today lah. Lanes up!'] },
  { id: 'ch2', name: 'Lantern Night Market', boss: 'The Lantern Widow', faction: 'Night', deck: 'P_WN', guardian: 'G_NGT', signature: 'NGT_bunian',
    rule: 'Every lane starts as Night Market terrain.', rules: { allTerrain: 'Night Market' },
    story: ['Stallholder: The lanterns went purple at midnight. Then the spirits came out to shop.', 'The Lantern Widow: Stay a while. Nobody leaves my market.', 'You: I only came for satay, but okay.'] },
  { id: 'ch3', name: 'The Grid', boss: 'Mainframe ORCHID', faction: 'Neon', deck: 'P_NL', guardian: 'G_NEO', signature: 'NEO_ace',
    rule: "The boss's first spell each round is free.", rules: { bossFreeSpell: 1 },
    story: ['ORCHID: Optimising city. Humans are an inefficiency.', 'Hacker kid: It rewrote the traffic lights! All the lanes are neon now!', 'You: Then I will unplug it, one lane at a time.'] },
  { id: 'ch4', name: 'Bukit Wilds', boss: 'Old Mother Banyan', faction: 'Wild', deck: 'P_NW', guardian: 'G_WLD', signature: 'WLD_sprout',
    rule: 'The forest guardian has 30 HP.', hp: [20, 30],
    story: ['Ranger: The trees are walking. Don’t panic. Okay, panic a little.', 'Old Mother Banyan: You are loud, small one. Prove you belong in my forest.', 'You: I come in peace. Mostly.'] },
  { id: 'ch5', name: 'Red Hill', boss: 'The Todak King', faction: 'Tide', deck: 'P_LT', guardian: 'G_TID', signature: 'TID_kusu',
    rule: 'A swordfish swarm summons a Todak every round.', rules: { roundSummon: { side: 1, card: 'TID_todak' } },
    story: ['Hang Nadim: Last time they came, we used banana stems.', 'The Todak King: This time we bring the whole ocean.', 'You: Then we need a bigger barricade.'] },
  { id: 'ch6', name: 'The Island Heart', boss: 'The Sleeping Isle', faction: 'Neutral', deck: 'P_NW', guardian: 'G_LEG', signature: 'NEU_dragon',
    rule: 'Two phases: at half HP the boss turns every lane to Kusu Isle.', rules: { phaseTwo: { side: 1, terrain: 'Kusu Isle' } }, hp: [20, 25],
    story: ['Badang: The island itself is waking up. Feel that?', 'The Sleeping Isle: …who… disturbs… my dream…', 'You: Everyone, together. One last clash.'] }
];

/* ============================================================
   BATTLE — controller + render + ANIMATION
   ============================================================ */
let G = null;

function presetById(id) { return PRESET_DECKS.find(d => d.id === id); }
function deckChoices() {
  const mine = SAVE.decks.filter(d => ENGINE.validateDeck(d).ok).map(d => ({ key: 'm:' + d.id, name: d.name, deck: d }));
  const pre = PRESET_DECKS.map(d => ({ key: 'p:' + d.id, name: d.name + ' (preset)', deck: d }));
  return mine.concat(pre);
}
function newSeed() {
  if (SAVE.settings.seed) { let h = 0; for (const ch of SAVE.settings.seed) h = (h * 31 + ch.charCodeAt(0)) >>> 0; return h || 1; }
  try { const a = new Uint32Array(1); crypto.getRandomValues(a); return a[0] || 1; } catch (e) { return (Math.random() * 4294967296) >>> 0; }
}

SCREENS.quick = el => {
  const ch = deckChoices();
  const st = SAVE.settings;
  el.innerHTML = header('Quick Battle') + `<div class="scroll" style="display:flex;flex-direction:column;gap:12px">
    <div class="panel" style="display:flex;flex-direction:column;gap:8px"><b>Your deck</b>
      <select id="qd">${ch.map(c => `<option value="${c.key}">${esc(c.name)}</option>`).join('')}</select></div>
    <div class="panel" style="display:flex;flex-direction:column;gap:8px"><b>Opponent</b>
      <select id="qo"><option value="random">Random deck</option>${PRESET_DECKS.map(d => `<option value="${d.id}">${esc(d.name)}</option>`).join('')}</select>
      <select id="qp">${Object.keys(AI.PERSONALITY).map(p => `<option>${p}</option>`).join('')}</select>
      <div class="row">${['Easy', 'Normal', 'Hard'].map(d => `<button class="chip${st.aiDifficulty === d ? ' on' : ''}" data-diff="${d}" style="flex:1">${d}</button>`).join('')}</div></div>
    <div class="small muted">Win: ◎ ${CONFIG.coins.win} · Loss: ◎ ${CONFIG.coins.loss}</div>
    <button class="btn primary" id="go" style="min-height:58px">Start battle</button>
  </div>`;
  $$('[data-diff]', el).forEach(b => b.onclick = () => { st.aiDifficulty = b.dataset.diff; persist(); show('quick'); });
  $('#go', el).onclick = () => {
    const mine = ch.find(c => c.key === $('#qd', el).value).deck;
    const ov = $('#qo', el).value;
    const opp = ov === 'random' ? PRESET_DECKS[Math.floor(Math.random() * PRESET_DECKS.length)] : presetById(ov);
    startBattle({ mode: 'ai', decks: [mine, opp], names: ['You', opp.name], ai: { difficulty: st.aiDifficulty, personality: $('#qp', el).value } });
  };
};
SCREENS.pvpsetup = el => {
  const ch = deckChoices();
  el.innerHTML = header('Pass & Play') + `<div class="scroll" style="display:flex;flex-direction:column;gap:12px">
    <div class="panel small muted">Two players, one phone. Hands stay hidden: the game asks you to pass the phone between turns. No coins are awarded.</div>
    ${[1, 2].map(n => `<div class="panel" style="display:flex;flex-direction:column;gap:8px"><b>Player ${n}</b>
      <input id="pn${n}" value="Player ${n}" style="background:rgba(255,255,255,.06);border:1px solid rgba(255,255,255,.2);border-radius:12px;padding:10px;min-height:44px">
      <select id="pd${n}">${ch.map((c, i) => `<option value="${c.key}" ${n === 2 && i === Math.min(1, ch.length - 1) ? 'selected' : ''}>${esc(c.name)}</option>`).join('')}</select></div>`).join('')}
    <div class="small muted" style="text-align:center">Head to head: Player 1 ${SAVE.stats.pvp.p1} – ${SAVE.stats.pvp.p2} Player 2</div>
    <button class="btn primary" id="go" style="min-height:58px">Start</button>
  </div>`;
  $('#go', el).onclick = () => {
    const d1 = ch.find(c => c.key === $('#pd1', el).value).deck, d2 = ch.find(c => c.key === $('#pd2', el).value).deck;
    startBattle({ mode: 'pvp', decks: [d1, d2], names: [$('#pn1', el).value || 'Player 1', $('#pn2', el).value || 'Player 2'] });
  };
};
SCREENS.campaign = el => {
  el.innerHTML = header('Campaign · Neon Singapore') + `<div class="scroll" style="display:flex;flex-direction:column;gap:10px">
    ${CAMPAIGN.map((c, i) => {
      const done = SAVE.campaign[c.id] && SAVE.campaign[c.id].cleared;
      const open = i === 0 || (SAVE.campaign[CAMPAIGN[i - 1].id] && SAVE.campaign[CAMPAIGN[i - 1].id].cleared);
      const col = FACTION_INFO[c.faction].color;
      return `<button class="panel" data-ch="${i}" ${open ? '' : 'disabled'} style="text-align:left;display:flex;gap:12px;align-items:center;border-color:${open ? col : 'rgba(255,255,255,.08)'};opacity:${open ? 1 : 0.45}">
        <div class="num" style="width:40px;height:40px;border-radius:12px;background:${col}22;border:1.5px solid ${col};display:flex;align-items:center;justify-content:center;color:${col}">${i + 1}</div>
        <div style="flex:1"><b>${esc(c.name)}</b><div class="small muted">Boss: ${esc(c.boss)}</div><div class="small" style="color:${col}">${esc(c.rule)}</div></div>
        <div class="small">${done ? '✓' : open ? '▶' : '🔒'}</div></button>`;
    }).join('')}
    <div class="small muted">First clear of each boss gives a Campaign Box with the boss's signature card. Replays give coins.</div>
  </div>`;
  $$('[data-ch]', el).forEach(b => b.onclick = () => campaignIntro(+b.dataset.ch));
};
function campaignIntro(i) {
  const c = CAMPAIGN[i];
  const ov = document.createElement('div');
  ov.className = 'ov';
  let line = 0;
  const ch = deckChoices();
  const step = () => {
    if (line < c.story.length) {
      const [who, what] = c.story[line].split(': ');
      ov.innerHTML = `<div class="small px" style="color:${FACTION_INFO[c.faction].color}">Chapter ${i + 1} · ${esc(c.name)}</div>
        <div class="panel" style="max-width:340px;text-align:left"><b>${esc(who)}</b><div style="margin-top:6px;line-height:1.45">${esc(what)}</div></div>
        <div class="small muted">Tap to continue</div>`;
      line++;
    } else {
      ov.innerHTML = `<h3>${esc(c.boss)}</h3><div class="small" style="color:${FACTION_INFO[c.faction].color}">${esc(c.rule)}</div>
        <select id="cd" style="width:100%;max-width:320px">${ch.map(x => `<option value="${x.key}">${esc(x.name)}</option>`).join('')}</select>
        <div class="row"><button class="btn" id="cx">Back</button><button class="btn primary" id="cg">Fight</button></div>`;
      $('#cx', ov).onclick = e => { e.stopPropagation(); ov.remove(); };
      $('#cd', ov).onclick = e => e.stopPropagation();
      $('#cg', ov).onclick = e => {
        e.stopPropagation();
        const mine = ch.find(x => x.key === $('#cd', ov).value).deck;
        const boss = Object.assign(ENGINE.clone(presetById(c.deck)), { guardian: c.guardian });
        ov.remove();
        startBattle({ mode: 'campaign', chapter: i, decks: [mine, boss], names: ['You', c.boss], rules: ENGINE.clone(c.rules || {}), hp: c.hp, ai: { difficulty: SAVE.settings.aiDifficulty, personality: 'Balanced' } });
      };
    }
  };
  ov.addEventListener('click', () => { if (line <= c.story.length && !$('#cg', ov)) step(); });
  step();
  $('.screen.on').appendChild(ov);
}

function isHuman(p) { return G.cfg.mode === 'pvp' || p === 0; }
function startBattle(cfg) {
  const seed = newSeed();
  const r = ENGINE.newGame(cfg.decks[0], cfg.decks[1], { seed, names: cfg.names, rules: cfg.rules, hp: cfg.hp });
  G = { cfg, state: r.state, me: 0, sel: null, atkSel: [], busy: false, log: [], seed, lastPassBy: null };
  logEvents(r.events);
  show('battle');
  mulliganFlow();
}
async function mulliganFlow() {
  for (const p of [0, 1]) {
    if (!isHuman(p)) { G.state = ENGINE.apply(G.state, { type: 'mulligan', p, uids: AI.mulligan(G.state, p, G.cfg.ai) }).state; continue; }
    if (G.cfg.mode === 'pvp') await cover(`${G.state.players[p].name}: your opening hand`, p);
    G.me = p;
    renderBattle();
    const uids = await mulliganPick(p);
    const r = ENGINE.apply(G.state, { type: 'mulligan', p, uids });
    G.state = r.state;
    if (G.state.phase !== 'mulligan') { renderBattle(); await animate(r.events, snapshot()); }
  }
  // AI mulligans might be last
  next();
}
function mulliganPick(p) {
  return new Promise(res => {
    const sel = new Set();
    const ov = document.createElement('div');
    ov.className = 'ov';
    const hand = G.state.players[p].hand;
    const w = Math.min(96, (Math.min(window.innerWidth, 480) - 60) / 4);
    const draw = () => {
      ov.innerHTML = `<h3>Opening hand</h3><div class="small muted">${G.state.token === p ? 'You hold the attack token in round 1.' : 'You draw an extra card for going second.'} Tap cards to replace them.</div>
        <div class="fan">${hand.map(h => `<div data-m="${h.uid}" style="position:relative;opacity:${sel.has(h.uid) ? 0.4 : 1}">${cardHTML(h.id, { w, finish: G.cfg.mode === 'pvp' ? 'normal' : bestFinish(h.id) })}${sel.has(h.uid) ? '<div class="newb" style="background:#ff3e6c;color:#fff">REPLACE</div>' : ''}</div>`).join('')}</div>
        <button class="btn primary" id="mk">${sel.size ? 'Replace ' + sel.size : 'Keep all'}</button>`;
      $$('[data-m]', ov).forEach(d => {
        d.onclick = () => { const u = +d.dataset.m; sel.has(u) ? sel.delete(u) : sel.add(u); AUDIO.play('tap'); draw(); };
        longPress(d, () => zoomCard(CARD_DB[hand.find(h => h.uid === +d.dataset.m).id].id));
      });
      $('#mk', ov).onclick = () => { ov.remove(); res(Array.from(sel)); };
    };
    draw();
    $('#s-battle').appendChild(ov);
  });
}
function cover(text, p) {
  return new Promise(res => {
    const ov = document.createElement('div');
    ov.className = 'ov';
    ov.style.background = '#05020f';
    ov.innerHTML = `<div class="px small" style="color:var(--cyan)">Pass the phone</div><h3>${esc(text)}</h3><div class="muted">Tap when ready</div>`;
    ov.onclick = () => { ov.remove(); res(); };
    $('#s-battle').appendChild(ov);
  });
}

async function next() {
  const s = G.state;
  if (s.phase === 'over') { renderBattle(); return result(); }
  const a = ENGINE.actor(s);
  if (a == null) return;
  if (!isHuman(a)) {
    G.busy = true; renderBattle();
    await wait(380 + Math.random() * 380);
    const act = AI.choose(G.state, G.cfg.ai);
    return doAction(act, true);
  }
  if (G.cfg.mode === 'pvp' && a !== G.me) {
    const why = s.phase === 'reactDef' ? ' (you are being attacked)' : s.phase === 'reactAtt' ? ' (reply window)' : s.phase === 'attack' ? ' (choose attackers)' : '';
    await cover(`${s.players[a].name}'s turn${why}`, a);
    G.me = a;
  }
  G.busy = false;
  if (s.phase === 'attack' && s.token === G.me) {
    G.atkSel = [0, 1, 2, 3].filter(l => { const u = s.players[G.me].lanes[l]; return u && !u.stun && ENGINE.atk(s, G.me, l) > 0; });
  }
  renderBattle();
}
async function doAction(a, fromAI) {
  if (!a) return;
  const before = snapshot();
  const r = ENGINE.apply(G.state, a);
  if (r.error) { toast('Not allowed: ' + r.error); G.busy = false; renderBattle(); return; }
  G.busy = true;
  G.state = r.state; G.sel = null;
  if (a.type === 'pass') G.lastPassBy = a.p;
  else if (a.type !== 'guard') G.lastPassBy = null;
  logEvents(r.events);
  renderBattle();
  await animate(r.events, before, fromAI);
  G.busy = false;
  next();
}

/* ---------------- event log ---------------- */
function nm(id) { return CARD_DB[id] ? CARD_DB[id].name : id; }
function logEvents(evs) {
  const s = G.state;
  const P = p => s.players[p] ? s.players[p].name : 'P' + (p + 1);
  evs.forEach(e => {
    let t = null;
    switch (e.t) {
      case 'round': t = `— Round ${e.round} · ${P(e.token)} has the attack token —`; break;
      case 'play': t = `${P(e.p)} played ${nm(e.id)}`; break;
      case 'evolve': t = `${nm(e.from)} evolved into ${nm(e.to)}`; break;
      case 'levelup': t = `${nm(e.from)} levelled up into ${nm(e.to)}!`; break;
      case 'summon': t = `${nm(e.id)} appeared`; break;
      case 'strike': t = null; break;
      case 'dmg': t = `${P(e.side)}'s lane ${e.lane + 1} creature took ${e.amount}`; break;
      case 'gdmg': t = `${P(e.p)}'s Guardian took ${e.amount} (${e.hp} left)`; break;
      case 'gheal': t = `${P(e.p)}'s Guardian healed ${e.amount}`; break;
      case 'die': t = `${nm(e.id)} was destroyed`; break;
      case 'stun': t = `A creature was Stunned`; break;
      case 'shieldpop': t = `A Shield blocked the damage`; break;
      case 'terrain': t = `${P(e.side)}'s lane ${e.lane + 1} became ${e.terrain}`; break;
      case 'pass': t = `${P(e.p)} passed`; break;
      case 'declare': t = `${P(e.p)} attacks with ${e.lanes.length} creature${e.lanes.length === 1 ? '' : 's'}`; break;
      case 'guard': t = `Guard! Lane ${e.from + 1} blocks the attack on lane ${e.to + 1}`; break;
      case 'save': t = `Bendahara Seri saved a creature at 1 Health`; break;
      case 'protect': t = `Princess Radin Mas took the hit for a friend`; break;
      case 'fatigue': t = `${P(e.p)} is out of cards: fatigue ${e.amount}`; break;
      case 'shift': t = `${P(e.side)} shifted a creature to lane ${e.to + 1}`; break;
      case 'bossphase': t = `The boss enters phase two!`; break;
      case 'over': t = e.winner === -1 ? 'Draw!' : `${P(e.winner)} wins!`; break;
    }
    if (t) G.log.push(t);
  });
  if (G.log.length > 300) G.log = G.log.slice(-300);
}

/* ---------------- render ---------------- */
function myWindow() { return !G.busy && G.state.phase !== 'over' && ENGINE.actor(G.state) === G.me && isHuman(G.me); }
function selHighlights() {
  const h = { slot: new Set(), unit: new Set(), guard: new Set(), terr: new Set() };
  if (!G.sel) return h;
  let acts = G.sel.acts;
  if (G.sel.stage === 'lane') acts.forEach(a => { if (a.lane != null) h.slot.add(G.me + ':' + (a.type === 'guard' ? a.to : a.lane)); if (a.type === 'guard') h.slot.add((1 - G.me) + ':' + a.to); });
  if (G.sel.stage === 'target') acts.forEach(a => {
    const t = a.target; if (!t) return;
    if (t.guardian != null) h.guard.add(t.guardian);
    else if (t.terrain != null) h.terr.add(t.terrain + ':' + t.lane);
    else if (t.lanes) { if (G.sel.first == null) t.lanes.forEach(l => h.unit.add(G.me + ':' + l)); else if (t.lanes.indexOf(G.sel.first) >= 0) t.lanes.forEach(l => { if (l !== G.sel.first) h.unit.add(G.me + ':' + l); }); }
    else h.unit.add(t.side + ':' + t.lane);
  });
  return h;
}
function slotHTML(s, side, lane, hl) {
  const u = s.players[side].lanes[lane];
  const key = side + ':' + lane;
  const cls = ['slot'];
  if (!u) {
    cls.push('empty');
    if (hl.slot.has(key)) cls.push('drop');
    return `<div class="${cls.join(' ')}" data-slot="${key}"><div class="disc"></div><div class="stats" style="visibility:hidden"><span>0</span></div><div class="uname">&nbsp;</div></div>`;
  }
  const v = ENGINE.view(s, side, lane);
  const c = v.c;
  if (G.sel && G.sel.kind === 'unit' && G.sel.lane === lane && side === G.me) cls.push('sel');
  if (hl.slot.has(key)) cls.push('drop');
  if (hl.unit.has(key)) cls.push('tgt');
  if (s.phase === 'attack' && side === s.token && side === G.me && G.atkSel.indexOf(lane) >= 0) cls.push('atk');
  if ((s.phase === 'reactDef' || s.phase === 'reactAtt') && side === s.token && s.attackers.indexOf(lane) >= 0) cls.push('atk');
  if (u.stun) cls.push('stun');
  const finish = side === 0 || G.cfg.mode === 'pvp' ? 'normal' : 'normal';
  const art = ART.forCard(u.id, finish);
  const ic = [];
  if (c.keywords.indexOf('Guard') >= 0) ic.push(`<i style="border-color:#9ff5ff;color:#9ff5ff">G</i>`);
  if (u.stun) ic.push(`<i style="border-color:#c4b5fd;color:#c4b5fd">z</i>`);
  if (c.keywords.indexOf('Pulse') >= 0 && !u.pulseUsed && side === G.me) ic.push(`<i style="border-color:#ffe08a;color:#ffe08a">✦</i>`);
  if (c.keywords.indexOf('Drain') >= 0) ic.push(`<i style="border-color:#ff7aa8;color:#ff7aa8">♥</i>`);
  if (c.keywords.indexOf('Overflow') >= 0) ic.push(`<i style="border-color:#ffb347;color:#ffb347">»</i>`);
  if (c.levelUp) ic.push(`<i style="border-color:#ffd36b;color:#ffd36b" title="Champion">★</i>`);
  const hurt = v.hp < v.max;
  return `<div class="${cls.join(' ')}" data-slot="${key}" data-uid="${u.uid}" style="--fc:${FACTION_INFO[c.faction].color}">
    <div class="disc${v.home ? ' home' : ''}"><img src="${art.src}" alt="${esc(c.name)}" style="${art.filter ? 'filter:' + art.filter : ''}"></div>
    ${u.shield ? '<div class="shieldring"></div>' : ''}
    <div class="icons">${ic.slice(0, 3).join('')}</div>
    <div class="stats"><span class="a${v.atk > c.attack ? ' up' : ''}">${v.atk}</span><span class="h${hurt ? ' hurt' : ''}${v.max > c.health && !hurt ? ' up' : ''}">${v.hp}</span></div>
    <div class="uname">${esc(c.name)}</div></div>`;
}
function relicHTML(s, side, lane) {
  const r = s.players[side].relics[lane];
  if (!r) return '';
  const c = CARD_DB[r.id];
  return `<div class="relic" data-relic="${side}:${lane}" style="border-color:${FACTION_INFO[c.faction].color};color:${FACTION_INFO[c.faction].color}">◆ ${esc(c.name)}</div>`;
}
function guardHTML(s, p, hl, small) {
  const P = s.players[p], g = P.guardian, gi = GUARDIANS[g.id];
  const col = FACTION_INFO[g.faction].color;
  const C = 2 * Math.PI * 27;
  const dash = Math.max(0, g.hp / g.max) * C;
  const size = small ? 52 : 62;
  return `<div class="guard${hl.guard.has(p) ? ' target' : ''}" data-g="${p}">
    <div class="ring" style="width:${size}px;height:${size}px"><svg viewBox="0 0 62 62" width="${size}" height="${size}" aria-hidden="true"><circle cx="31" cy="31" r="27" fill="none" stroke="rgba(255,255,255,.12)" stroke-width="5"/><circle cx="31" cy="31" r="27" fill="none" stroke="${col}" stroke-width="5" stroke-linecap="round" stroke-dasharray="${dash} ${C}" transform="rotate(-90 31 31)"/></svg>
      <div class="face" style="background:radial-gradient(circle at 40% 35%,${col}66,#0a0420);color:${col}">${gi.name.split(' ').map(w => w[0]).join('').slice(0, 2)}</div>
      <div class="hpb" style="border-color:${col};color:#fff">${g.hp}</div></div>
    ${small ? '' : `<div class="gn">${esc(P.name)}</div>`}</div>`;
}
function renderBattle() {
  const el = $('#s-battle');
  if (!el || !G) return;
  const s = G.state, me = G.me, en = 1 - me;
  const M = s.players[me], E = s.players[en];
  const hl = selHighlights();
  const mine = myWindow();
  let lanesH = '';
  for (let l = 0; l < 4; l++) {
    const et = TERRAINS[E.terrains[l]], yt = TERRAINS[M.terrains[l]];
    const eu = E.lanes[l], mu = M.lanes[l];
    let wk = '';
    if (eu && mu) {
      const ef = CARD_DB[eu.id].faction, mf = CARD_DB[mu.id].faction;
      if (BEATS[mf] === ef) wk = `<span class="wk" style="background:#4ade80;color:#04210f">+2 ▲</span>`;
      else if (BEATS[ef] === mf) wk = `<span class="wk" style="background:#ff3e6c;color:#fff">▼ +2</span>`;
    }
    lanesH += `<div class="lane" style="--et:${et.color};--yt:${yt.color};background:linear-gradient(180deg,${et.color}1a 0%,${et.color}1a 49%,${yt.color}22 51%,${yt.color}22 100%)">
      <div class="half top">${relicHTML(s, en, l)}${slotHTML(s, en, l, hl)}</div>
      <div class="terr${hl.terr.has(en + ':' + l) ? ' tgt' : ''}" data-terr="${en}:${l}" style="color:${et.color};background:${et.color}22">${E.terrains[l]}</div>
      <div class="mid">${wk}</div>
      <div class="terr${hl.terr.has(me + ':' + l) ? ' tgt' : ''}" data-terr="${me}:${l}" style="color:${yt.color};background:${yt.color}22">${M.terrains[l]}</div>
      <div class="half bot">${slotHTML(s, me, l, hl)}${relicHTML(s, me, l)}</div></div>`;
  }
  // status + main button
  const a = ENGINE.actor(s);
  let status = '', btn = 'WAIT', btnCls = '', btnOn = false;
  if (s.phase === 'over') status = 'Game over';
  else if (!mine) {
    status = G.busy && a === me ? '…' : (s.phase === 'attack' ? `${E.name} is choosing attackers…` : s.phase === 'reactDef' ? `${E.name} is reacting…` : s.phase === 'reactAtt' ? `${E.name} may reply…` : `${E.name}'s turn…`);
  } else if (G.sel) {
    btn = 'CANCEL'; btnOn = true;
    status = G.sel.hint || 'Choose a target';
  } else if (s.phase === 'deploy') {
    status = G.lastPassBy === en ? `${E.name} passed. Pass too to start the Clash.` : 'Your turn: play a card, or pass';
    btn = 'PASS'; btnOn = true;
  } else if (s.phase === 'attack') {
    status = 'Tap creatures to choose attackers'; btn = G.atkSel.length ? 'ATTACK' : 'SKIP'; btnCls = 'red'; btnOn = true;
  } else if (s.phase === 'reactDef') {
    status = 'You are attacked! Quick spells or Guard, then DONE'; btn = 'DONE'; btnCls = 'cyan'; btnOn = true;
  } else if (s.phase === 'reactAtt') {
    status = 'Reply with Quick spells, then FIGHT'; btn = 'FIGHT'; btnCls = 'red'; btnOn = true;
  }
  const gems = Array.from({ length: 10 }, (_, i) => `<span class="${i < M.mana ? 'on' : ''}"></span>`).join('');
  // hand
  const W = Math.min(window.innerWidth, 480);
  const cw = Math.round(Math.min(86, (W - 16) / 4.4));
  const n = M.hand.length;
  const spacing = n > 1 ? Math.min(cw * 0.8, (W - cw - 20) / (n - 1)) : 0;
  const x0 = (W - (spacing * (n - 1) + cw)) / 2;
  const legal = mine ? ENGINE.legalActions(s) : [];
  const handH = M.hand.map((h, i) => {
    const off = i - (n - 1) / 2;
    const selC = G.sel && G.sel.uid === h.uid;
    const playable = legal.some(x => x.type === 'play' && x.uid === h.uid);
    const c = CARD_DB[h.id];
    const k = ENGINE.costOf(s, me, c);
    return `<div class="hcard${selC ? ' sel' : ''}${mine && !playable ? ' no' : ''}" data-hand="${h.uid}" style="left:${x0 + i * spacing}px;transform:translateY(${selC ? -34 : Math.abs(off) * 4}px) rotate(${selC ? 0 : off * 4}deg) scale(${selC ? 1.1 : 1})">${cardHTML(h.id, { w: cw, finish: G.cfg.mode === 'pvp' ? 'normal' : bestFinish(h.id), cost: k })}</div>`;
  }).join('');
  el.innerHTML = `
    <div class="b-top"><div class="b-sun"></div>
      <div class="side-info"><div class="backs">${'<span></span>'.repeat(Math.min(10, E.hand.length))}</div><span>${E.hand.length} in hand · ${E.deck.length} deck</span></div>
      ${guardHTML(s, en, hl)}
      <div class="side-info r"><span class="num" style="font-size:17px;color:#9ff5ff">${E.mana}<span style="font-size:11px;color:var(--dim)">/${E.maxMana}</span></span><span>MANA${E.spellMana ? ` · <b style="color:#c084fc">+${E.spellMana}</b>` : ''}</span>
        <button class="iconbtn" id="menub" aria-label="Menu" style="width:36px;height:36px;margin-top:2px">☰</button></div>
    </div>
    <div class="b-horizon"></div>
    <div class="b-board">${lanesH}</div>
    <div class="b-status">${esc(status)}${G.sel && G.sel.optional ? ' <button class="chip" id="skipt" style="margin-left:8px">No target</button>' : ''}</div>
    <div class="b-bar">
      ${guardHTML(s, me, hl, true)}
      <div class="manab"><div class="gems">${gems}</div><div class="manat">MANA <b class="num" style="color:#fff">${M.mana}/${M.maxMana}</b>${M.spellMana ? ` · SPELL <b class="num" style="color:#c084fc">+${M.spellMana}</b>` : ''} · R${s.round}</div></div>
      <div class="tokenb${s.token === me ? '' : ' off'}" title="${s.token === me ? 'You attack this round' : 'Opponent attacks this round'}"><div>${s.token === me ? '⚔' : '🛡'}</div></div>
      <button class="iconbtn" id="logb" aria-label="Action log">≡</button>
      <button class="mainbtn ${btnCls}" id="mainb" ${btnOn ? '' : 'disabled'}>${btn}</button>
    </div>
    <div class="b-hand">${handH}</div>
    <div class="fx" id="fx"></div>`;
  wireBattle(el);
}
function wireBattle(el) {
  $$('[data-slot]', el).forEach(d => {
    const [side, lane] = d.dataset.slot.split(':').map(Number);
    d.onclick = () => clickSlot(side, lane);
    longPress(d, () => { const u = G.state.players[side].lanes[lane]; if (u) { const v = ENGINE.view(G.state, side, lane); zoomCard(u.id, 'normal', { atk: v.atk, hp: v.hp }); } });
  });
  $$('[data-relic]', el).forEach(d => { const [side, lane] = d.dataset.relic.split(':').map(Number); d.onclick = () => zoomCard(G.state.players[side].relics[lane].id); });
  $$('[data-terr]', el).forEach(d => { const [side, lane] = d.dataset.terr.split(':').map(Number); d.onclick = () => clickTerrain(side, lane); });
  $$('[data-g]', el).forEach(d => d.onclick = () => clickGuardian(+d.dataset.g));
  $$('[data-hand]', el).forEach(d => {
    const uid = +d.dataset.hand;
    d.onclick = () => clickHand(uid);
    longPress(d, () => { const h = G.state.players[G.me].hand.find(x => x.uid === uid); if (h) zoomCard(h.id, G.cfg.mode === 'pvp' ? 'normal' : bestFinish(h.id)); });
  });
  $('#mainb', el).onclick = mainButton;
  $('#logb', el).onclick = showLog;
  $('#menub', el).onclick = battleMenu;
  const sk = $('#skipt', el);
  if (sk) sk.onclick = () => { const a = G.sel.acts.find(x => !x.target); if (a) doAction(a); };
}

/* ---------------- input ---------------- */
function setSel(sel) { G.sel = sel; AUDIO.play('tap'); renderBattle(); }
function clickHand(uid) {
  if (!myWindow()) { if (!G.busy) toast("It's not your turn yet"); return; }
  if (G.sel && G.sel.uid === uid) {
    if (G.sel.stage === 'confirm') return doAction(G.sel.acts[0]);
    G.sel = null; renderBattle(); return;
  }
  const s = G.state;
  const acts = ENGINE.legalActions(s).filter(a => a.type === 'play' && a.uid === uid);
  const h = s.players[G.me].hand.find(x => x.uid === uid), c = CARD_DB[h.id];
  if (!acts.length) {
    if (!ENGINE.canAfford(s, G.me, c)) toast('Not enough mana');
    else if ((s.phase === 'reactDef' || s.phase === 'reactAtt') && c.type !== 'SpellQuick') toast('Only Quick spells during the Clash');
    else if (c.type === 'Evolution') toast(`Needs a ${nm(c.evolvesFrom)} that has been on the board since the start of the round`);
    else toast('No valid place or target for this card');
    return;
  }
  if (acts.some(a => a.lane != null)) setSel({ kind: 'card', uid, acts, stage: 'lane', hint: c.type === 'Evolution' ? 'Tap the creature to evolve' : c.type === 'Relic' ? 'Tap a lane for the relic' : 'Tap one of your empty lanes' });
  else if (acts.some(a => a.target)) setSel({ kind: 'card', uid, acts, stage: 'target', hint: targetHint(c.pick) });
  else setSel({ kind: 'card', uid, acts, stage: 'confirm', hint: 'Tap the card again to cast it' });
}
function targetHint(pick) {
  return { enemyUnit: 'Choose an enemy creature', friendlyUnit: 'Choose one of your creatures', anyUnit: 'Choose a creature', enemyAny: 'Choose an enemy creature or Guardian',
    adjacentFriendly: 'Choose an adjacent friendly creature', friendlyLane: 'Tap one of your terrain strips', enemyLane: 'Tap an enemy terrain strip', twoFriendly: 'Choose two of your creatures' }[pick] || 'Choose a target';
}
function clickSlot(side, lane) {
  if (!myWindow()) return;
  const s = G.state;
  if (G.sel) {
    if (G.sel.stage === 'lane') {
      const acts = G.sel.acts.filter(a => (a.type === 'guard' ? a.to : a.lane) === lane && (a.type === 'guard' || side === G.me));
      if (!acts.length) { G.sel = null; renderBattle(); return; }
      if (acts.every(a => !a.target)) return doAction(acts[0]);
      const c = G.sel.uid != null ? CARD_DB[s.players[G.me].hand.find(h => h.uid === G.sel.uid).id] : null;
      const optional = acts.some(a => !a.target);
      return setSel(Object.assign({}, G.sel, { acts: acts.filter(a => a.target || optional), stage: 'target', optional, hint: c ? targetHint(c.pick) + (optional ? ' (or skip)' : '') : 'Choose a target' }));
    }
    if (G.sel.stage === 'target') {
      const two = G.sel.acts.some(a => a.target && a.target.lanes);
      if (two) {
        if (side !== G.me) return;
        if (G.sel.first == null) return setSel(Object.assign({}, G.sel, { first: lane, hint: 'Choose the second creature' }));
        const a = G.sel.acts.find(x => x.target && x.target.lanes && x.target.lanes.indexOf(G.sel.first) >= 0 && x.target.lanes.indexOf(lane) >= 0 && lane !== G.sel.first);
        if (a) return doAction(a);
        return;
      }
      const a = G.sel.acts.find(x => x.target && x.target.side === side && x.target.lane === lane && x.target.lanes == null);
      if (a) return doAction(a);
      G.sel = null; renderBattle(); return;
    }
    G.sel = null; renderBattle(); return;
  }
  const u = s.players[side].lanes[lane];
  if (s.phase === 'attack' && side === G.me && u) {
    if (u.stun || ENGINE.atk(s, side, lane) <= 0) { toast(u.stun ? 'Stunned creatures cannot attack' : 'No Attack'); return; }
    const i = G.atkSel.indexOf(lane);
    i >= 0 ? G.atkSel.splice(i, 1) : G.atkSel.push(lane);
    AUDIO.play('tap'); renderBattle(); return;
  }
  if (s.phase === 'reactDef' && side === G.me && u) {
    const acts = ENGINE.legalActions(s).filter(a => a.type === 'guard' && a.from === lane);
    if (acts.length === 1) return doAction(acts[0]);
    if (acts.length > 1) return setSel({ kind: 'unit', lane, acts, stage: 'lane', hint: 'Which attack should it block?' });
  }
  if (s.phase === 'deploy' && side === G.me && u) {
    const acts = ENGINE.legalActions(s).filter(a => (a.type === 'pulse' || a.type === 'shift') && a.lane === lane);
    if (acts.length) return unitSheet(lane, acts);
  }
  if (u) { const v = ENGINE.view(s, side, lane); zoomCard(u.id, 'normal', { atk: v.atk, hp: v.hp }); }
}
function clickTerrain(side, lane) {
  if (!myWindow() || !G.sel || G.sel.stage !== 'target') {
    const t = G.state.players[side].terrains[lane];
    toast(`${t}: ${TERRAINS[t].faction} creatures here get +1/+1${TERRAINS[t].heal ? ', and heal 2 each round' : ''}`);
    return;
  }
  const a = G.sel.acts.find(x => x.target && x.target.terrain === side && x.target.lane === lane);
  if (a) doAction(a); else { G.sel = null; renderBattle(); }
}
function clickGuardian(p) {
  if (myWindow() && G.sel && G.sel.stage === 'target') {
    const a = G.sel.acts.find(x => x.target && x.target.guardian === p);
    if (a) return doAction(a);
  }
  const g = GUARDIANS[G.state.players[p].guardian.id];
  toast(`${g.name}: ${g.text}`);
}
function unitSheet(lane, acts) {
  const s = G.state, u = s.players[G.me].lanes[lane], c = CARD_DB[u.id];
  const sh = document.createElement('div');
  sh.className = 'sheet';
  const pulse = acts.filter(a => a.type === 'pulse'), shift = acts.filter(a => a.type === 'shift');
  sh.innerHTML = `<b>${esc(c.name)}</b><div class="small muted" style="margin:4px 0 12px">${richText(c.text)}</div>
    <div class="row" style="flex-wrap:wrap">
      ${pulse.length ? `<button class="btn gold" id="ap">✦ Pulse</button>` : ''}
      ${shift.map(a => `<button class="btn" data-sh="${a.to}">${a.to < lane ? '◀ Shift left' : 'Shift right ▶'}</button>`).join('')}
      <button class="btn" id="az">Details</button><button class="btn" id="ac">Close</button></div>`;
  $('#s-battle').appendChild(sh);
  const close = () => sh.remove();
  $('#ac', sh).onclick = close;
  $('#az', sh).onclick = () => { close(); const v = ENGINE.view(s, G.me, lane); zoomCard(u.id, 'normal', { atk: v.atk, hp: v.hp }); };
  $$('[data-sh]', sh).forEach(b => b.onclick = () => { close(); doAction(shift.find(a => a.to === +b.dataset.sh)); });
  const ap = $('#ap', sh);
  if (ap) ap.onclick = () => {
    close();
    if (pulse.length === 1 && !pulse[0].target) return doAction(pulse[0]);
    setSel({ kind: 'unit', lane, acts: pulse, stage: 'target', hint: targetHint(c.pick) });
  };
}
function mainButton() {
  if (!myWindow()) return;
  const s = G.state;
  if (G.sel) { G.sel = null; renderBattle(); return; }
  AUDIO.play('tap');
  if (s.phase === 'deploy') return doAction({ type: 'pass', p: G.me });
  if (s.phase === 'attack') return doAction({ type: 'attack', p: G.me, lanes: G.atkSel.slice().sort() });
  if (s.phase === 'reactDef' || s.phase === 'reactAtt') return doAction({ type: 'done', p: G.me });
}
function showLog() {
  const sh = document.createElement('div');
  sh.className = 'sheet';
  sh.innerHTML = `<div class="row"><b style="flex:1">What happened</b><button class="btn" id="lc" style="min-height:40px">Close</button></div>
    <div style="margin-top:8px">${G.log.slice(-80).reverse().map(l => `<div class="logl">${esc(l)}</div>`).join('')}</div>`;
  $('#s-battle').appendChild(sh);
  $('#lc', sh).onclick = () => sh.remove();
}
function battleMenu() {
  const sh = document.createElement('div');
  sh.className = 'sheet';
  sh.innerHTML = `<b>Battle</b><div class="small muted" style="margin:4px 0 12px">Seed ${G.seed} · Round ${G.state.round}</div>
    <div class="row" style="flex-wrap:wrap"><button class="btn" id="mh">How to play</button><button class="btn" id="mf" style="color:#ff9aaa">Forfeit</button><button class="btn" id="mc">Close</button></div>`;
  $('#s-battle').appendChild(sh);
  $('#mc', sh).onclick = () => sh.remove();
  $('#mh', sh).onclick = () => { sh.remove(); const ov = document.createElement('div'); ov.className = 'ov'; ov.style.justifyContent = 'flex-start'; ov.style.overflow = 'auto'; const tmp = document.createElement('div'); SCREENS.help(tmp); ov.innerHTML = $('.scroll', tmp).innerHTML + '<button class="btn">Close</button>'; ov.onclick = () => ov.remove(); $('#s-battle').appendChild(ov); };
  $('#mf', sh).onclick = () => {
    sh.remove();
    if (!confirm('Forfeit this battle?')) return;
    G.state.phase = 'over'; G.state.winner = 1 - G.me;
    if (G.cfg.mode !== 'pvp') G.state.winner = 1;
    result();
  };
}

/* ---------------- ANIMATION (driven by the event log) ---------------- */
function snapshot() {
  const el = $('#s-battle'), snap = { slots: {}, hand: {}, base: el ? el.getBoundingClientRect() : { left: 0, top: 0 } };
  if (!el) return snap;
  $$('[data-uid]', el).forEach(d => { snap.slots[d.dataset.uid] = { html: d.outerHTML, rect: d.getBoundingClientRect() }; });
  $$('[data-hand]', el).forEach(d => { snap.hand[d.dataset.hand] = { html: d.innerHTML, rect: d.getBoundingClientRect() }; });
  return snap;
}
function rel(r) { const b = $('#s-battle').getBoundingClientRect(); return { x: r.left - b.left, y: r.top - b.top, w: r.width, h: r.height, cx: r.left - b.left + r.width / 2, cy: r.top - b.top + r.height / 2 }; }
function slotEl(side, lane) { return $(`#s-battle [data-slot="${side}:${lane}"]`); }
function guardEl(p) { return $(`#s-battle [data-g="${p}"]`); }
function center(elm) { return elm ? rel(elm.getBoundingClientRect()) : { cx: 0, cy: 0 }; }
function pop(x, y, text, color, size) {
  const fx = $('#fx'); if (!fx) return;
  const d = document.createElement('div');
  d.className = 'pop'; d.textContent = text; d.style.left = x + 'px'; d.style.top = y + 'px'; d.style.color = color || '#fff';
  if (size) d.style.fontSize = size + 'px';
  fx.appendChild(d); setTimeout(() => d.remove(), 1000);
}
function ringAt(x, y, color) {
  const fx = $('#fx'); if (!fx) return;
  const d = document.createElement('div'); d.className = 'ring-fx'; d.style.left = x + 'px'; d.style.top = y + 'px'; d.style.borderColor = color; d.style.boxShadow = '0 0 14px ' + color;
  fx.appendChild(d); setTimeout(() => d.remove(), 600);
}
function shards(x, y, color) {
  const fx = $('#fx'); if (!fx) return;
  for (let k = 0; k < 12; k++) {
    const a = k / 12 * Math.PI * 2, r = 30 + (k * 13) % 28;
    const d = document.createElement('div'); d.className = 'shard';
    d.style.cssText = `left:${x - 3}px;top:${y - 3}px;background:${k % 2 ? color : '#fff'};box-shadow:0 0 6px ${color};--dx:${Math.cos(a) * r}px;--dy:${Math.sin(a) * r}px`;
    fx.appendChild(d); setTimeout(() => d.remove(), 750);
  }
}
function banner(text, color, bg) {
  const fx = $('#fx'); if (!fx) return;
  const d = document.createElement('div'); d.className = 'banner'; d.textContent = text; d.style.color = color || '#fff';
  d.style.background = `linear-gradient(90deg,transparent,${bg || 'rgba(120,20,90,.85)'} 20%,${bg || 'rgba(120,20,90,.85)'} 80%,transparent)`;
  fx.appendChild(d); setTimeout(() => d.remove(), 1150);
}
function ghost(info) {
  const fx = $('#fx'); if (!fx || !info) return null;
  const r = rel(info.rect);
  const d = document.createElement('div');
  d.style.cssText = `position:absolute;left:${r.x}px;top:${r.y}px;width:${r.w}px;height:${r.h}px;transition:transform .18s cubic-bezier(.45,0,.3,1),opacity .3s`;
  d.innerHTML = info.html;
  fx.appendChild(d);
  return d;
}
async function animate(evs, before, fromAI) {
  const s = G.state;
  const ghosts = {};
  // keep creatures that die this action visible until their death event
  evs.forEach(e => { if (e.t === 'die' && before.slots[e.uid]) ghosts[e.uid] = ghost(before.slots[e.uid]); });
  // hide units that appear later in the event list until they enter
  const pending = {};
  evs.forEach(e => { if (e.t === 'enter' || e.t === 'summon') { const el = slotEl(e.side, e.lane); if (el && el.dataset.uid == e.uid) { el.style.opacity = 0; pending[e.uid] = el; } } });
  const elFor = (side, lane, uid) => ghosts[uid] || slotEl(side, lane);
  const uidAt = (side, lane) => { const u = s.players[side].lanes[lane]; return u ? u.uid : null; };
  const deadUidAt = {};
  evs.forEach(e => { if (e.t === 'die') deadUidAt[e.side + ':' + e.lane] = e.uid; });
  for (const e of evs) {
    switch (e.t) {
      case 'round':
        AUDIO.play('round');
        banner(`ROUND ${e.round}`, '#fff', e.token === G.me ? 'rgba(160,20,60,.85)' : 'rgba(10,60,110,.85)');
        await wait(e.round === 1 ? 900 : 650);
        break;
      case 'play': {
        const c = CARD_DB[e.id];
        const theirs = e.p !== G.me || (G.cfg.mode === 'pvp' && fromAI);
        if (theirs && (fromAI || G.cfg.mode !== 'pvp')) {
          const fx = $('#fx'), w = 150;
          const d = document.createElement('div');
          d.style.cssText = `position:absolute;left:50%;top:38%;transform:translate(-50%,-50%) scale(.6);opacity:0;transition:transform .25s,opacity .25s;z-index:70`;
          d.innerHTML = cardHTML(e.id, { w });
          fx.appendChild(d);
          requestAnimationFrame(() => { d.style.transform = 'translate(-50%,-50%) scale(1)'; d.style.opacity = 1; });
          AUDIO.play(ENGINE.isSpell(c) ? 'spell' : 'play');
          await wait(950);
          d.style.opacity = 0; setTimeout(() => d.remove(), 300);
        } else {
          AUDIO.play(ENGINE.isSpell(c) ? 'spell' : 'play');
          const h = before.hand[e.uid];
          if (h) {
            const r = rel(h.rect), fx = $('#fx');
            const d = document.createElement('div');
            d.className = 'flycard'; d.style.left = r.x + 'px'; d.style.top = r.y + 'px'; d.innerHTML = h.html;
            fx.appendChild(d);
            let tx = center(fx).cx, ty = center(fx).cy * 0.8;
            if (e.lane != null) { const t = center(slotEl(e.side != null ? e.side : e.p, e.lane) || slotEl(e.p, e.lane)); tx = t.cx; ty = t.cy; }
            requestAnimationFrame(() => { d.style.transform = `translate(${tx - r.cx}px,${ty - r.cy}px) scale(.45)`; d.style.opacity = '.2'; });
            await wait(300);
            setTimeout(() => d.remove(), 200);
          }
        }
        break;
      }
      case 'enter': case 'summon': {
        const el = pending[e.uid] || slotEl(e.side, e.lane);
        if (el) { el.style.opacity = ''; el.classList.add('slam'); const c = center(el); ringAt(c.cx, c.cy, FACTION_INFO[CARD_DB[e.id].faction].color); }
        await wait(e.t === 'summon' ? 160 : 260);
        break;
      }
      case 'evolve': case 'levelup': {
        const el = slotEl(e.side, e.lane), c = center(el);
        ringAt(c.cx, c.cy, '#ffd36b'); shards(c.cx, c.cy, '#ffd36b');
        AUDIO.play('level');
        banner(e.t === 'levelup' ? 'LEVEL UP!' : 'EVOLVE!', '#fff', 'rgba(130,90,10,.88)');
        await wait(900);
        break;
      }
      case 'clash':
        banner('CLASH!', '#fff', 'rgba(160,20,60,.88)'); AUDIO.play('round');
        await wait(700);
        break;
      case 'strike': {
        const uid = uidAt(e.side, e.lane) || deadUidAt[e.side + ':' + e.lane];
        const el = elFor(e.side, e.lane, uid);
        const from = center(el);
        const tgt = e.toLane != null ? center(slotEl(1 - e.side, e.toLane) || ghosts[deadUidAt[(1 - e.side) + ':' + e.toLane]]) : center(guardEl(1 - e.side));
        if (el) {
          el.style.transition = 'transform .17s cubic-bezier(.45,0,.3,1)'; el.style.zIndex = 30; el.style.position = el.style.position || 'relative';
          el.style.transform = `translate(${(tgt.cx - from.cx) * 0.72}px,${(tgt.cy - from.cy) * 0.72}px) scale(1.12)`;
          await wait(180);
          AUDIO.play('hit'); haptic(12);
          if (e.toLane == null) { const g = guardEl(1 - e.side); if (g) { g.classList.remove('shake'); void g.offsetWidth; g.classList.add('shake'); } }
          el.style.transform = '';
          await wait(200);
          el.style.zIndex = '';
        }
        break;
      }
      case 'dmg': {
        const uid = uidAt(e.side, e.lane) || deadUidAt[e.side + ':' + e.lane];
        const el = elFor(e.side, e.lane, uid), c = center(el);
        pop(c.cx, c.cy - 10, '-' + e.amount, '#ff5a7a');
        if (el) { el.classList.remove('hitflash'); void el.offsetWidth; el.classList.add('hitflash'); }
        await wait(110);
        break;
      }
      case 'gdmg': {
        const g = guardEl(e.p), c = center(g);
        pop(c.cx, c.cy, '-' + e.amount, '#ff5a7a', 24);
        if (g) { g.classList.remove('shake'); void g.offsetWidth; g.classList.add('shake'); }
        haptic(25);
        await wait(160);
        break;
      }
      case 'heal': { const c = center(slotEl(e.side, e.lane)); pop(c.cx, c.cy, '+' + e.amount, '#4ade80'); AUDIO.play('heal'); await wait(90); break; }
      case 'gheal': { const c = center(guardEl(e.p)); pop(c.cx, c.cy, '+' + e.amount, '#4ade80'); await wait(90); break; }
      case 'die': {
        const gh = ghosts[e.uid];
        const c = gh ? center(gh) : center(slotEl(e.side, e.lane));
        shards(c.cx, c.cy, FACTION_INFO[CARD_DB[e.id].faction].color);
        AUDIO.play('die');
        if (gh) { gh.style.opacity = 0; gh.style.transform = 'scale(.3)'; setTimeout(() => gh.remove(), 320); delete ghosts[e.uid]; }
        await wait(220);
        break;
      }
      case 'shield': { const c = center(slotEl(e.side, e.lane)); pop(c.cx, c.cy - 20, 'SHIELD', '#9ff5ff', 13); await wait(80); break; }
      case 'shieldpop': { const c = center(slotEl(e.side, e.lane)); pop(c.cx, c.cy - 20, 'BLOCKED', '#9ff5ff', 13); await wait(100); break; }
      case 'stun': { const c = center(slotEl(e.side, e.lane)); pop(c.cx, c.cy - 20, 'STUNNED', '#c4b5fd', 13); await wait(120); break; }
      case 'buff': { if (!e.atk && !e.hp) break; const c = center(slotEl(e.side, e.lane)); pop(c.cx, c.cy - 20, `+${e.atk}/+${e.hp}`, '#4ade80', 13); await wait(60); break; }
      case 'terrain': { const t = $(`#s-battle [data-terr="${e.side}:${e.lane}"]`); if (t) { const c = center(t); ringAt(c.cx, c.cy, TERRAINS[e.terrain].color); } await wait(250); break; }
      case 'pass': if (e.p !== G.me) { const c = center(guardEl(e.p)); pop(c.cx, c.cy + 30, 'PASS', '#ffe08a', 15); await wait(350); } break;
      case 'guard': { const c = center(slotEl(e.side, e.from)); pop(c.cx, c.cy - 20, 'GUARD!', '#9ff5ff', 14); await wait(250); break; }
      case 'protect': { const c = center(slotEl(e.side, e.to)); pop(c.cx, c.cy - 20, 'PROTECT', '#ffd36b', 13); await wait(200); break; }
      case 'save': { const c = center(slotEl(e.side, e.lane)); pop(c.cx, c.cy - 20, 'SAVED!', '#ffd36b', 13); await wait(200); break; }
      case 'echo': { const c = center(slotEl(e.side, e.lane)); pop(c.cx, c.cy - 26, 'ECHO', '#4ade80', 12); await wait(120); break; }
      case 'fatigue': { const c = center(guardEl(e.p)); pop(c.cx, c.cy + 26, 'NO CARDS', '#ff9aaa', 13); await wait(250); break; }
      case 'bossphase': banner('PHASE TWO', '#fff', 'rgba(20,110,110,.9)'); await wait(900); break;
      case 'declare': if (e.p !== G.me) await wait(250); break;
    }
  }
  Object.values(ghosts).forEach(g => g && g.remove());
  Object.values(pending).forEach(el => { el.style.opacity = ''; });
}

/* ---------------- result ---------------- */
function result() {
  const s = G.state;
  const ov = document.createElement('div');
  ov.className = 'ov';
  let title, sub = '', reward = '';
  if (G.cfg.mode === 'pvp') {
    title = s.winner === -1 ? 'Draw!' : `${s.players[s.winner].name} wins!`;
    if (s.winner === 0) SAVE.stats.pvp.p1++; else if (s.winner === 1) SAVE.stats.pvp.p2++;
    sub = `Head to head: ${SAVE.stats.pvp.p1} – ${SAVE.stats.pvp.p2}`;
    AUDIO.play('win');
  } else {
    const won = s.winner === 0;
    title = won ? 'Victory!' : (s.winner === -1 ? 'Draw' : 'Defeat');
    if (won) { SAVE.stats.wins++; AUDIO.play('win'); } else { SAVE.stats.losses++; AUDIO.play('lose'); }
    let coins = won ? CONFIG.coins.win : CONFIG.coins.loss;
    if (G.cfg.mode === 'campaign') {
      const ch = CAMPAIGN[G.cfg.chapter];
      const rec = SAVE.campaign[ch.id] || (SAVE.campaign[ch.id] = { cleared: false });
      if (won && !rec.cleared) {
        rec.cleared = true; coins = 50;
        reward = `<div class="panel" style="border-color:#ffd36b">First clear! You earned a Campaign Box with <b style="color:#ffd36b">${esc(nm(ch.signature))}</b>.</div>
          <button class="btn gold" id="openc">Open Campaign Box</button>`;
      } else if (won) coins = 20;
    }
    SAVE.profile.coins += coins;
    sub = `+◎ ${coins} coins`;
  }
  persist();
  ov.innerHTML = `<div class="px" style="color:var(--cyan)">Round ${s.round}</div><h3 style="font-size:34px">${esc(title)}</h3><div class="coins" style="font-size:16px">${esc(sub)}</div>${reward}
    <div class="row"><button class="btn primary" id="again">Rematch</button><button class="btn" id="home">Home</button></div>`;
  $('#s-battle').appendChild(ov);
  $('#home', ov).onclick = () => show(G.cfg.mode === 'campaign' ? 'campaign' : 'home');
  $('#again', ov).onclick = () => startBattle(G.cfg);
  const oc = $('#openc', ov);
  if (oc) oc.onclick = () => buyBox('standard', { free: true, signature: CAMPAIGN[G.cfg.chapter].signature });
}
SCREENS.battle = el => { el.id = 's-battle'; };

/* ============================================================
   BOOT
   ============================================================ */
function makeIcon(size) {
  const c = document.createElement('canvas'); c.width = c.height = size;
  const x = c.getContext('2d'), s = size / 32;
  x.fillStyle = '#0e2a5a'; x.fillRect(0, 0, size, size);
  x.fillStyle = '#16407e';
  for (let i = -32; i < 64; i += 4) { x.fillRect(i * s, 0, s * .6, size); }
  const d = (r, col) => { x.fillStyle = col; x.beginPath(); x.moveTo(16 * s, (16 - r) * s); x.lineTo((16 + r) * s, 16 * s); x.lineTo(16 * s, (16 + r) * s); x.lineTo((16 - r) * s, 16 * s); x.closePath(); x.fill(); };
  d(12, '#140626'); d(11, '#ffffff'); d(9.5, '#140626'); d(8.8, '#2a0c4a');
  ['#ffd23f', '#22d3ee', '#ff3ea5', '#4ade80'].forEach((col, i) => { x.fillStyle = col; x.fillRect((11 + i * 2.8) * s, 14 * s, 1.8 * s, 7 * s); });
  x.fillStyle = '#fff'; x.beginPath(); x.moveTo(11 * s, 13 * s); x.lineTo(16 * s, 8.5 * s); x.lineTo(21 * s, 13 * s); x.lineTo(19.5 * s, 13 * s); x.lineTo(16 * s, 10.5 * s); x.lineTo(12.5 * s, 13 * s); x.fill();
  return c.toDataURL('image/png');
}
function boot() {
  SAVE = STORAGE.load();
  document.body.classList.toggle('rm', !!SAVE.settings.reducedMotion);
  try {
    const i180 = makeIcon(180), i512 = makeIcon(512);
    $('#touchicon').href = i180; $('#favicon').href = makeIcon(64);
    const man = { name: 'Neon Lanes', short_name: 'Neon Lanes', display: 'standalone', orientation: 'portrait', background_color: '#05020f', theme_color: '#0a0420', start_url: location.href.split('#')[0],
      icons: [{ src: i180, sizes: '180x180', type: 'image/png' }, { src: i512, sizes: '512x512', type: 'image/png' }] };
    $('#manifest').href = URL.createObjectURL(new Blob([JSON.stringify(man)], { type: 'application/manifest+json' }));
  } catch (e) { }
  if ('serviceWorker' in navigator && location.protocol === 'https:') navigator.serviceWorker.register('sw.js').catch(() => { });
  document.addEventListener('visibilitychange', () => { if (document.hidden && SAVE) persist(); });
  show('home');
}
if (typeof document !== 'undefined') document.addEventListener('DOMContentLoaded', boot);
