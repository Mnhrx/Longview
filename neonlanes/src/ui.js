/* ============================================================
   UI / RENDER — screens, card renderer, shop, unboxing, binder,
   deckbuilder, settings. AUDIO and haptics live here too.
   ============================================================ */
const $ = (sel, root) => (root || document).querySelector(sel);
const $$ = (sel, root) => Array.from((root || document).querySelectorAll(sel));
const esc = s => String(s == null ? '' : s).replace(/[&<>"']/g, ch => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[ch]));
const sleep = ms => new Promise(r => setTimeout(r, ms));

let SAVE = null;
function persist() { STORAGE.save(SAVE); }
function animFactor() { return !SAVE ? 1 : (SAVE.settings.reducedMotion ? 4 : Math.max(0.25, SAVE.settings.animSpeed || 1)); }
function wait(ms) { return sleep(ms / animFactor()); }

/* ---------------- AUDIO (Web Audio blips, no files) ---------------- */
const AUDIO = (() => {
  let ctx = null;
  function ac() {
    if (!SAVE || !SAVE.settings.sound) return null;
    try { if (!ctx) ctx = new (window.AudioContext || window.webkitAudioContext)(); if (ctx.state === 'suspended') ctx.resume(); } catch (e) { return null; }
    return ctx;
  }
  function tone(freq, dur, type, vol, slide) {
    const c = ac(); if (!c) return;
    const o = c.createOscillator(), g = c.createGain();
    o.type = type || 'square'; o.frequency.setValueAtTime(freq, c.currentTime);
    if (slide) o.frequency.exponentialRampToValueAtTime(Math.max(30, slide), c.currentTime + dur);
    g.gain.setValueAtTime(vol || 0.06, c.currentTime); g.gain.exponentialRampToValueAtTime(0.0001, c.currentTime + dur);
    o.connect(g); g.connect(c.destination); o.start(); o.stop(c.currentTime + dur + 0.02);
  }
  const SFX = {
    tap: () => tone(660, 0.05, 'square', 0.03),
    play: () => { tone(330, 0.08, 'square', 0.05, 660); },
    hit: () => tone(180, 0.15, 'sawtooth', 0.07, 60),
    die: () => tone(400, 0.3, 'triangle', 0.06, 50),
    heal: () => tone(520, 0.15, 'sine', 0.05, 880),
    spell: () => { tone(880, 0.12, 'triangle', 0.05, 1320); setTimeout(() => tone(1320, 0.1, 'sine', 0.04), 60); },
    level: () => [523, 659, 784, 1046].forEach((f, i) => setTimeout(() => tone(f, 0.14, 'square', 0.05), i * 90)),
    flip: () => tone(900, 0.06, 'triangle', 0.04, 1400),
    legend: () => [784, 988, 1175, 1568].forEach((f, i) => setTimeout(() => tone(f, 0.25, 'triangle', 0.06), i * 110)),
    win: () => [523, 659, 784, 1046, 1318].forEach((f, i) => setTimeout(() => tone(f, 0.2, 'square', 0.05), i * 120)),
    lose: () => [392, 330, 262].forEach((f, i) => setTimeout(() => tone(f, 0.3, 'triangle', 0.05), i * 180)),
    round: () => tone(440, 0.1, 'square', 0.04, 880)
  };
  return { play: n => { try { SFX[n] && SFX[n](); } catch (e) { } } };
})();
function haptic(ms) { if (SAVE && SAVE.settings.haptics && navigator.vibrate) try { navigator.vibrate(ms || 15); } catch (e) { } }

/* ---------------- card renderer ---------------- */
function bestFinish(id) {
  const e = SAVE && SAVE.collection[id];
  if (!e || !e.f) return 'normal';
  return ['gold', 'shiny', 'full'].find(f => e.f[f] > 0) || 'normal';
}
function typeLabel(c) {
  return { Creature: 'Creature', Champion: 'Champion', Evolution: 'Evolution', SpellQuick: 'Quick spell', SpellSlow: 'Slow spell', Terrain: 'Terrain', Relic: 'Relic' }[c.type];
}
function richText(t) {
  return esc(t).replace(/(Arrival|Last Breath|Guard|Shield|Overflow|Drain|Pulse|Spread|Echo|Shift|Veil|Stun|Level up)/g, '<b>$1</b>');
}
function cardHTML(id, o) {
  o = o || {};
  const c = CARD_DB[id];
  const finish = o.finish || 'normal';
  const fc = FACTION_INFO[c.faction].color;
  const art = ART.forCard(id, finish);
  const full = finish !== 'normal';
  const unit = ENGINE.isUnitCard(c);
  const badge = { full: 'FULL ART', shiny: 'SHINY', gold: 'GOLD' }[finish];
  const cost = o.cost != null ? o.cost : c.cost;
  return `<div class="card f-${finish}${full ? ' full' : ''}${o.sway ? ' sway' : ''}${o.unowned ? ' unowned' : ''} ${o.cls || ''}" style="--w:${o.w || 100}px;--fc:${fc}" data-id="${id}">
    <div class="bd"></div>
    <div class="in">
      <div class="art"><img src="${art.src}" alt="" style="${art.filter ? 'filter:' + art.filter : ''}"></div>
      <div class="cost${cost < c.cost ? ' cheap' : ''}">${cost}</div>
      ${badge ? `<div class="badge" style="color:${{ full: '#ff9ad0', shiny: '#7af4ff', gold: '#ffd36b' }[finish]};box-shadow:0 0 0 .12em currentColor">${badge}</div>` : `<div class="gem" style="background:${RARITY_COLOR[c.rarity]}"></div>`}
      <div class="body">
        <div class="nm">${esc(c.name)}</div>
        <div class="ty">${c.faction === 'Neutral' ? 'Neutral' : c.faction} · ${typeLabel(c)}</div>
        <div class="tx">${richText(c.text)}</div>
      </div>
    </div>
    ${unit ? `<div class="st"><span class="a">${o.atk != null ? o.atk : c.attack}</span><span class="h">${o.hp != null ? o.hp : c.health}</span></div>` : ''}
    <div class="foil"></div><div class="glare"></div>
  </div>`;
}

/* ---------------- navigation ---------------- */
const SCREENS = {};
let current = null;
function show(name, arg) {
  const app = $('#app');
  let el = $('#s-' + name);
  if (!el) { el = document.createElement('div'); el.id = 's-' + name; el.className = 'screen'; app.appendChild(el); }
  $$('.screen').forEach(s => s.classList.toggle('on', s === el));
  current = name;
  SCREENS[name](el, arg);
}
function header(title, backTo) {
  return `<div class="hdr"><button class="back" data-go="${backTo || 'home'}" aria-label="Back">‹</button><h2>${esc(title)}</h2><div class="coins">◎ <span class="num">${SAVE.profile.coins}</span></div></div>`;
}
document.addEventListener('click', e => {
  const g = e.target.closest('[data-go]');
  if (g) { AUDIO.play('tap'); show(g.dataset.go); }
});
function toast(msg) {
  const t = document.createElement('div');
  t.style.cssText = 'position:fixed;left:50%;bottom:calc(120px + var(--sab));transform:translateX(-50%);background:#1a0b33;border:1px solid #ff3ea5;color:#fff;padding:10px 16px;border-radius:14px;z-index:999;font-size:14px;font-weight:700;max-width:86vw;text-align:center;box-shadow:0 0 20px rgba(255,62,165,.4)';
  t.textContent = msg;
  document.body.appendChild(t);
  setTimeout(() => t.remove(), 1800);
}

/* ---------------- zoom (long-press) with tilt shine ---------------- */
function zoomCard(id, finish, extra) {
  const ov = document.createElement('div');
  ov.className = 'ov';
  const w = Math.min(window.innerWidth * 0.76, 300);
  const c = CARD_DB[id];
  const kws = (c.keywords || []).filter(k => KEYWORDS[k]).map(k => `<div class="small"><b style="color:${FACTION_INFO[c.faction].color}">${k}</b> — ${esc(KEYWORDS[k])}</div>`).join('');
  ov.innerHTML = `<div class="zoomwrap">${cardHTML(id, Object.assign({ w, finish: finish || 'normal', sway: true, cls: 'zoomcard' }, extra || {}))}</div>
    <div style="max-width:320px;display:flex;flex-direction:column;gap:4px;text-align:left">${kws}${c.flavor ? `<div class="small muted" style="font-style:italic;margin-top:4px">“${esc(c.flavor)}”</div>` : ''}</div>
    <div class="small muted">Tap anywhere to close</div>`;
  const host = $('.screen.on') || document.body;
  host.appendChild(ov);
  const card = $('.card', ov);
  attachTilt(card, ov);
  ov.addEventListener('click', () => ov.remove());
}
function attachTilt(card, area) {
  const move = (x, y) => {
    const r = card.getBoundingClientRect();
    const px = Math.max(0, Math.min(1, (x - r.left) / r.width)), py = Math.max(0, Math.min(1, (y - r.top) / r.height));
    card.classList.remove('sway');
    card.style.setProperty('--px', px); card.style.setProperty('--py', py);
    card.style.transform = `rotateX(${(py - 0.5) * -22}deg) rotateY(${(px - 0.5) * 26}deg)`;
  };
  area.addEventListener('pointermove', e => move(e.clientX, e.clientY));
  area.addEventListener('touchmove', e => { const t = e.touches[0]; if (t) move(t.clientX, t.clientY); }, { passive: true });
  // phone tilt
  const ori = e => {
    if (!document.body.contains(card) || e.gamma == null) { window.removeEventListener('deviceorientation', ori); return; }
    const px = Math.max(0, Math.min(1, 0.5 + e.gamma / 40)), py = Math.max(0, Math.min(1, 0.5 + (e.beta - 45) / 40));
    card.classList.remove('sway');
    card.style.setProperty('--px', px); card.style.setProperty('--py', py);
    card.style.transform = `rotateX(${(py - 0.5) * -22}deg) rotateY(${(px - 0.5) * 26}deg)`;
  };
  try {
    if (window.DeviceOrientationEvent && typeof DeviceOrientationEvent.requestPermission === 'function') {
      if (SAVE.motionOk) window.addEventListener('deviceorientation', ori);
    } else if (window.DeviceOrientationEvent) window.addEventListener('deviceorientation', ori);
  } catch (e) { }
}
function longPress(el, fn) {
  let t = null, fired = false, sx = 0, sy = 0;
  el.addEventListener('pointerdown', e => { fired = false; sx = e.clientX; sy = e.clientY; t = setTimeout(() => { fired = true; haptic(20); fn(); }, 430); });
  const clear = () => { clearTimeout(t); };
  el.addEventListener('pointerup', clear); el.addEventListener('pointerleave', clear); el.addEventListener('pointercancel', clear);
  el.addEventListener('pointermove', e => { if (Math.abs(e.clientX - sx) + Math.abs(e.clientY - sy) > 12) clear(); });
  el.addEventListener('click', e => { if (fired) { e.stopPropagation(); e.preventDefault(); fired = false; } }, true);
  el.addEventListener('contextmenu', e => e.preventDefault());
}

/* ---------------- HOME ---------------- */
SCREENS.home = el => {
  const cleared = Object.keys(SAVE.campaign).filter(k => SAVE.campaign[k].cleared).length;
  el.innerHTML = `
    <div class="home-hero"><div class="home-sun"></div><div class="home-grid"><div></div></div>
      <div class="home-title">NEON LANES</div><div class="home-sub">Neon Singapore</div>
      <div class="coins" style="position:absolute;right:14px;top:12px">◎ <span class="num">${SAVE.profile.coins}</span></div>
    </div>
    <div class="menu">
      <button class="btn primary big" data-go="quick">⚔ Quick Battle</button>
      <button class="btn cyan" data-go="campaign">Campaign <span class="small">${cleared}/6</span></button>
      <button class="btn" data-go="pvpsetup">Pass &amp; Play</button>
      <button class="btn gold" data-go="shop">Blind Boxes${SAVE.profile.freeBoxes ? ` <span class="small">(${SAVE.profile.freeBoxes} free)</span>` : ''}</button>
      <button class="btn" data-go="binder">Collection</button>
      <button class="btn" data-go="decks">Decks</button>
      <button class="btn" data-go="help">How to play</button>
      <button class="btn" data-go="settings">Settings</button>
    </div>
    <div class="small muted" style="text-align:center;padding:4px 16px 12px">Wins ${SAVE.stats.wins} · Losses ${SAVE.stats.losses} · v${CONFIG.version}</div>`;
};

/* ---------------- HELP ---------------- */
SCREENS.help = el => {
  const kw = Object.keys(KEYWORDS).map(k => `<div class="small" style="margin:4px 0"><b style="color:var(--cyan)">${k}</b> — ${esc(KEYWORDS[k])}</div>`).join('');
  el.innerHTML = header('How to play') + `<div class="scroll">
    <div class="panel" style="display:flex;flex-direction:column;gap:8px;font-size:14px;line-height:1.45">
      <div><b>Goal:</b> bring the enemy Guardian from 20 HP to 0.</div>
      <div><b>Lanes:</b> 4 lanes. Each side holds one creature and one relic per lane. Creatures fight the creature opposite them.</div>
      <div><b>Mana:</b> starts at 1 and grows by 1 each round (max 10). Up to 3 unspent mana is saved as <b style="color:#c084fc">Spell Mana</b> for spells only.</div>
      <div><b>Each round:</b> both draw a card. Then players take turns doing one thing each: play a card, use a Pulse, Shift, or Pass. Two passes in a row starts the Clash.</div>
      <div><b>Clash:</b> whoever holds the <b>attack token</b> picks attackers. Each hits the creature opposite (both deal damage at once) or the Guardian if the lane is empty. The defender can react with Quick spells and Guard blocks, then the attacker can reply. The token swaps every round.</div>
      <div><b>Home Turf:</b> a creature on its own faction's terrain gets +1/+1.</div>
      <div><b>Weakness:</b> Wild → Neon → Night → Legends → Tide → Wild. Hitting a faction you beat deals +2.</div>
      <div><b>Evolution:</b> play it on the matching creature that has been on the board since the start of the round. Champions level up when they meet their goal.</div>
      <div><b>Controls:</b> tap a card, then tap a lane or target. Long-press any card or creature to see it big. Tap your own creature to Pulse or Shift.</div>
    </div>
    <h3 style="margin:18px 0 6px">Keywords</h3><div class="panel">${kw}</div>
  </div>`;
};

/* ---------------- SHOP & UNBOXING ---------------- */
SCREENS.shop = el => {
  const P = SAVE.profile;
  const odds = RARITIES.map(r => `<div class="row small" style="justify-content:space-between"><span style="color:${RARITY_COLOR[r]};font-weight:800">${r}</span><span class="num">${(CONFIG.odds[r] * 100).toFixed(1)}%</span></div>`).join('');
  el.innerHTML = header('Blind Boxes') + `<div class="scroll">
    ${P.freeBoxes ? `<div class="panel" style="margin-bottom:12px;border-color:#4ade80;color:#b8ffd0;font-weight:800">You have ${P.freeBoxes} free Standard Box${P.freeBoxes > 1 ? 'es' : ''}!</div>` : ''}
    <div class="boxes">
      <div class="box" style="border-color:#22d3ee;color:#22d3ee"><div class="boxart" style="background:linear-gradient(160deg,#22d3ee,#0a3a5a)"></div>
        <b style="color:#fff">Standard Box</b><span class="small muted">5 cards · at least 1 Rare</span>
        <button class="btn cyan" style="width:100%" data-buy="standard">${P.freeBoxes ? 'Open free' : '◎ ' + CONFIG.boxes.standard.price}</button></div>
      <div class="box" style="border-color:#ff3ea5;color:#ff3ea5"><div class="boxart" style="background:linear-gradient(160deg,#ff3ea5,#3a0a4a)"></div>
        <b style="color:#fff">Neon Box</b><span class="small muted">5 cards · at least 1 Epic · 2× finish chance</span>
        <button class="btn primary" style="width:100%" data-buy="neon">◎ ${CONFIG.boxes.neon.price}</button></div>
    </div>
    <div class="panel" style="margin-top:14px;display:flex;flex-direction:column;gap:6px">
      <b>Pity counters</b>
      <div class="small">Legendary guaranteed in <b class="num">${CONFIG.pity.legendary - P.pity.legendary}</b> boxes</div>
      <div class="small">Secret guaranteed in <b class="num">${CONFIG.pity.secret - P.pity.secret}</b> boxes</div>
    </div>
    <div class="panel" style="margin-top:12px;display:flex;flex-direction:column;gap:4px"><b>Odds per card</b>${odds}
      <div class="small muted" style="margin-top:6px">Finishes (cosmetic): Full Art ${CONFIG.finishOdds.full * 100}% · Shiny ${CONFIG.finishOdds.shiny * 100}% · Gold ${CONFIG.finishOdds.gold * 100}%. Extra copies beyond the deck limit turn into dust.</div></div>
    <div class="small muted" style="margin-top:12px;text-align:center">Coins are earned by playing. There is no real money in this game.</div>
  </div>`;
  $$('[data-buy]', el).forEach(b => b.onclick = () => buyBox(b.dataset.buy));
};
function buyBox(kind, opts) {
  const P = SAVE.profile;
  if (!(opts && opts.free)) {
    if (kind === 'standard' && P.freeBoxes > 0) P.freeBoxes--;
    else if (P.coins >= CONFIG.boxes[kind].price) P.coins -= CONFIG.boxes[kind].price;
    else { toast('Not enough coins. Win battles to earn more.'); return; }
  }
  const rng = { rng: (Math.random() * 4294967296) >>> 0 };
  const res = ECONOMY.openBox(kind, P.pity, rng);
  P.pity = res.pity;
  if (opts && opts.signature) res.cards.push({ id: opts.signature, rarity: CARD_DB[opts.signature].rarity, finish: 'full' });
  const results = res.cards.map(c => addCard(c.id, c.finish));
  SAVE.stats.boxes++;
  persist();
  show('unbox', { kind, cards: res.cards, results });
}
function addCard(id, finish) {
  const col = SAVE.collection;
  const e = col[id] || (col[id] = { n: 0, f: {} });
  const isNew = e.n === 0;
  const lim = (CARD_DB[id].rarity === 'Legendary' || CARD_DB[id].rarity === 'Secret') ? 1 : 2;
  let dust = 0;
  if (finish !== 'normal') e.f[finish] = (e.f[finish] || 0) + 1;
  if (e.n >= lim && finish === 'normal') { dust = ECONOMY.dustValue(id, finish); SAVE.profile.dust += dust; }
  else e.n++;
  return { isNew, dust };
}
SCREENS.unbox = (el, data) => {
  const best = ECONOMY.bestRarity(data.cards);
  const glow = { Common: '#ffffff', Rare: '#4aa8ff', Epic: '#b46aff', Legendary: '#ffc83a', Secret: '#ff6ad5' }[best];
  const boxBg = data.kind === 'neon' ? 'linear-gradient(160deg,#ff3ea5,#3a0a4a)' : 'linear-gradient(160deg,#22d3ee,#0a3a5a)';
  el.innerHTML = `<div class="hdr"><h2>Unboxing</h2><button class="btn" id="skip" style="min-height:40px">Skip</button></div>
    <div style="flex:1;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:18px;padding:12px" id="stage">
      <div class="unbox-box" id="ubox" style="background:${boxBg};box-shadow:0 0 40px ${glow},0 0 90px ${glow}"><div style="position:absolute;left:44%;top:0;bottom:0;width:12%;background:rgba(255,255,255,.75)"></div></div>
      <div class="muted">Tap the box to open it</div>
    </div>`;
  const stage = $('#stage', el);
  const w = Math.min(104, (Math.min(window.innerWidth, 480) - 60) / 3);
  let opened = 0;
  const flipCard = (i, fl) => {
    if (fl.classList.contains('open')) return;
    fl.classList.add('open'); opened++;
    const c = data.cards[i];
    AUDIO.play('flip');
    if (c.rarity === 'Legendary') { AUDIO.play('legend'); haptic(40); el.insertAdjacentHTML('beforeend', '<div class="goldflash"></div>'); }
    if (c.rarity === 'Secret') { AUDIO.play('legend'); haptic(80); el.insertAdjacentHTML('beforeend', '<div class="prism"></div>'); }
    if (opened === data.cards.length) setTimeout(summary, 700);
  };
  const fan = () => {
    stage.innerHTML = `<div class="fan">${data.cards.map((c, i) => `
      <div class="flip" data-i="${i}" style="width:${w}px;height:${w * 1.4}px;position:relative">
        <div class="inner" style="width:100%;height:100%">
          <div class="face"><div class="cardback" style="--w:${w}px;background-image:url(${ART.cardBack()});box-shadow:0 0 18px ${RARITY_COLOR[c.rarity]},0 0 0 2px ${RARITY_COLOR[c.rarity]}"></div></div>
          <div class="face front">${cardHTML(c.id, { w, finish: c.finish, sway: c.finish !== 'normal' })}${data.results[i].isNew ? '<div class="newb">NEW</div>' : ''}</div>
        </div></div>`).join('')}</div>
      <div class="muted small">Tap each card to flip it</div>
      <button class="btn" id="revall">Reveal all</button>`;
    $$('.flip', stage).forEach(fl => fl.onclick = () => flipCard(+fl.dataset.i, fl));
    $('#revall', stage).onclick = () => $$('.flip', stage).forEach((fl, i) => setTimeout(() => flipCard(+fl.dataset.i, fl), i * 180));
  };
  const summary = () => {
    const dust = data.results.reduce((a, r) => a + r.dust, 0);
    const news = data.results.filter(r => r.isNew).length;
    const box = document.createElement('div');
    box.className = 'panel';
    box.style.cssText = 'text-align:center;display:flex;flex-direction:column;gap:8px;width:100%;max-width:360px';
    box.innerHTML = `<b>${news} new card${news === 1 ? '' : 's'}${dust ? ` · +${dust} dust from extras` : ''}</b>
      <div class="row" style="justify-content:center;flex-wrap:wrap">
        <button class="btn gold" id="again">Open another (◎ ${CONFIG.boxes[data.kind].price}${SAVE.profile.freeBoxes && data.kind === 'standard' ? ' / free' : ''})</button>
        <button class="btn" data-go="binder">Collection</button><button class="btn" data-go="home">Done</button></div>`;
    const old = $('#revall', stage); if (old) old.remove();
    stage.appendChild(box);
    $('#again', box).onclick = () => buyBox(data.kind);
  };
  $('#ubox', el).onclick = async () => {
    const b = $('#ubox', el);
    if (b.dataset.busy) return; b.dataset.busy = 1;
    b.classList.add('shaking'); haptic(30); AUDIO.play('round');
    await wait(900);
    AUDIO.play('spell');
    fan();
  };
  $('#skip', el).onclick = () => {
    if (!$('.fan', stage)) fan();
    $$('.flip', stage).forEach(fl => { if (!fl.classList.contains('open')) { fl.classList.add('open'); opened++; } });
    if (!$('#again', el)) summary();
  };
};

/* ---------------- BINDER ---------------- */
let binderFilter = { faction: 'All', owned: false, all: false };
SCREENS.binder = (el, arg) => {
  if (arg && arg.all) binderFilter.all = true;
  const facs = ['All'].concat(FACTIONS, ['Neutral']);
  const list = (binderFilter.all ? CARD_LIST.map(c => c.id) : COLLECTIBLE).filter(id => {
    const c = CARD_DB[id];
    if (binderFilter.faction !== 'All' && c.faction !== binderFilter.faction) return false;
    if (binderFilter.owned && !(SAVE.collection[id] && SAVE.collection[id].n)) return false;
    return true;
  }).sort((a, b) => CARD_DB[a].faction.localeCompare(CARD_DB[b].faction) || CARD_DB[a].cost - CARD_DB[b].cost);
  const ownedCount = COLLECTIBLE.filter(id => SAVE.collection[id] && SAVE.collection[id].n).length;
  const w = Math.floor((Math.min(window.innerWidth, 480) - 32 - 20) / 3);
  el.innerHTML = header(binderFilter.all ? 'Card viewer (all)' : 'Collection') + `
    <div style="padding:0 14px 8px;display:flex;gap:6px;overflow-x:auto;flex:none">${facs.map(f => `<button class="chip${binderFilter.faction === f ? ' on' : ''}" data-f="${f}" style="${f !== 'All' ? 'color:' + FACTION_INFO[f].color : ''}">${f}</button>`).join('')}</div>
    <div style="padding:0 14px 6px;display:flex;gap:10px;align-items:center;flex:none" class="small">
      <button class="chip${binderFilter.owned ? ' on' : ''}" id="own">Owned only</button>
      <span class="muted">${ownedCount}/${COLLECTIBLE.length} owned · Dust <b class="num" style="color:#c084fc">${SAVE.profile.dust}</b></span></div>
    <div class="scroll"><div class="grid">${list.map(id => {
      const e = SAVE.collection[id], n = e ? e.n : 0, owned = n > 0 || binderFilter.all;
      return `<div style="position:relative" data-card="${id}">${cardHTML(id, { w, finish: owned ? bestFinish(id) : 'normal', unowned: !owned })}${n ? `<div class="cnt">×${n}</div>` : ''}</div>`;
    }).join('')}</div></div>`;
  $$('[data-f]', el).forEach(b => b.onclick = () => { binderFilter.faction = b.dataset.f; show('binder'); });
  $('#own', el).onclick = () => { binderFilter.owned = !binderFilter.owned; show('binder'); };
  $('.back', el).addEventListener('click', () => { binderFilter.all = false; });
  $$('[data-card]', el).forEach(d => d.onclick = () => cardDetail(d.dataset.card));
};
function cardDetail(id) {
  const c = CARD_DB[id];
  const e = SAVE.collection[id] || { n: 0, f: {} };
  const owned = ['normal', 'full', 'shiny', 'gold'].filter(f => f === 'normal' ? e.n > 0 : e.f[f] > 0);
  let finish = owned.length ? owned[owned.length - 1] : 'normal';
  const ov = document.createElement('div');
  ov.className = 'ov';
  const render = () => {
    const w = Math.min(window.innerWidth * 0.68, 280);
    const lim = (c.rarity === 'Legendary' || c.rarity === 'Secret') ? 1 : 2;
    ov.innerHTML = `<div class="zoomwrap" id="zw">${cardHTML(id, { w, finish, sway: true, unowned: !e.n && !binderFilter.all })}</div>
      <div class="row" style="flex-wrap:wrap;justify-content:center">${['normal', 'full', 'shiny', 'gold'].map(f => `<button class="chip${f === finish ? ' on' : ''}" data-fin="${f}" ${owned.indexOf(f) < 0 && !binderFilter.all ? 'disabled style="opacity:.35"' : ''}>${{ normal: 'Normal', full: 'Full Art', shiny: 'Shiny', gold: 'Gold' }[f]}</button>`).join('')}</div>
      <div class="small muted">Owned ×${e.n} · ${c.rarity}${c.token ? ' · token' : ''}</div>
      ${c.token ? '' : `<div class="row"><button class="btn" id="craft" ${SAVE.profile.dust < ECONOMY.craftCost(id) || e.n >= lim ? 'disabled' : ''}>Craft (${ECONOMY.craftCost(id)} dust)</button>
      <button class="btn" id="dust" ${e.n < 1 ? 'disabled' : ''}>Dust (+${ECONOMY.dustValue(id)})</button></div>`}
      <button class="btn" id="close">Close</button>`;
    attachTilt($('.card', ov), ov);
    $$('[data-fin]', ov).forEach(b => b.onclick = ev => { ev.stopPropagation(); finish = b.dataset.fin; render(); });
    const cr = $('#craft', ov), du = $('#dust', ov);
    if (cr) cr.onclick = ev => { ev.stopPropagation(); SAVE.profile.dust -= ECONOMY.craftCost(id); e.n++; SAVE.collection[id] = e; persist(); AUDIO.play('level'); render(); };
    if (du) du.onclick = ev => { ev.stopPropagation(); e.n--; SAVE.profile.dust += ECONOMY.dustValue(id); SAVE.collection[id] = e; persist(); AUDIO.play('die'); render(); };
    $('#close', ov).onclick = () => { ov.remove(); show('binder'); };
  };
  render();
  $('.screen.on').appendChild(ov);
}

/* ---------------- DECKS ---------------- */
function allDecks() { return SAVE.decks; }
function deckFactions(d) { return Array.from(new Set(Object.keys(d.cards).map(id => CARD_DB[id] && CARD_DB[id].faction).filter(f => f && f !== 'Neutral'))); }
function ownedEnough(d) {
  return Object.keys(d.cards).every(id => (SAVE.collection[id] && SAVE.collection[id].n || 0) >= d.cards[id]);
}
SCREENS.decks = el => {
  el.innerHTML = header('Decks') + `<div class="scroll">
    ${allDecks().map((d, i) => { const v = ENGINE.validateDeck(d); return `<div class="panel" style="margin-bottom:10px;display:flex;flex-direction:column;gap:8px">
      <div class="row"><b style="flex:1">${esc(d.name)}</b><span class="small" style="color:${v.ok ? '#4ade80' : '#ff7a8a'}">${v.ok ? 'Ready' : v.total + '/30'}</span></div>
      <div class="small muted">${deckFactions(d).join(' + ') || 'No cards'} · ${GUARDIANS[d.guardian] ? GUARDIANS[d.guardian].name : 'No guardian'}</div>
      <div class="row"><button class="btn" data-edit="${i}" style="flex:1">Edit</button><button class="btn" data-share="${i}">Share</button><button class="btn" data-del="${i}" aria-label="Delete">🗑</button></div></div>`; }).join('')}
    <div class="row" style="flex-wrap:wrap"><button class="btn primary" id="newdeck" ${allDecks().length >= 10 ? 'disabled' : ''}>+ New deck</button><button class="btn" id="imp">Import code</button></div>
    <div class="small muted" style="margin-top:10px">Up to 10 decks. 30 cards, up to 2 factions, max 2 copies (1 for Legendary and Secret).</div>
  </div>`;
  $$('[data-edit]', el).forEach(b => b.onclick = () => show('deckedit', +b.dataset.edit));
  $$('[data-del]', el).forEach(b => b.onclick = () => { if (confirm('Delete this deck?')) { SAVE.decks.splice(+b.dataset.del, 1); persist(); show('decks'); } });
  $$('[data-share]', el).forEach(b => b.onclick = () => {
    const code = ECONOMY.encodeDeck(SAVE.decks[+b.dataset.share]);
    prompt('Deck code (copy it):', code);
  });
  $('#newdeck', el).onclick = () => { SAVE.decks.push({ id: 'D' + Date.now(), name: 'New deck', guardian: 'G_LEG', terrains: ['Kampung', 'Kampung', 'Kampung', 'Kampung'], cards: {} }); persist(); show('deckedit', SAVE.decks.length - 1); };
  $('#imp', el).onclick = () => {
    const code = prompt('Paste a deck code:');
    if (!code) return;
    const d = ECONOMY.decodeDeck(code);
    if (!d) { toast('That code did not work'); return; }
    SAVE.decks.push(d); persist(); show('decks');
    if (!ownedEnough(d)) toast('Imported. You are missing some cards for it.');
  };
};
let deckEditFilter = 'All';
SCREENS.deckedit = (el, idx) => {
  const d = SAVE.decks[idx];
  if (!d) { show('decks'); return; }
  const v = ENGINE.validateDeck(d);
  const facs = deckFactions(d);
  const pool = COLLECTIBLE.filter(id => SAVE.collection[id] && SAVE.collection[id].n).filter(id => deckEditFilter === 'All' || CARD_DB[id].faction === deckEditFilter)
    .sort((a, b) => CARD_DB[a].cost - CARD_DB[b].cost);
  const curve = [0, 0, 0, 0, 0, 0, 0, 0];
  Object.keys(d.cards).forEach(id => { curve[Math.min(7, CARD_DB[id].cost)] += d.cards[id]; });
  const mx = Math.max(1, ...curve);
  const terrOpts = Object.keys(TERRAINS).filter(t => t !== 'Kusu Isle');
  el.innerHTML = header('Edit deck', 'decks') + `<div class="scroll">
    <div class="panel" style="display:flex;flex-direction:column;gap:10px">
      <input id="dn" value="${esc(d.name)}" style="background:rgba(255,255,255,.06);border:1px solid rgba(255,255,255,.2);border-radius:12px;padding:10px;min-height:44px">
      <div class="row"><span class="small muted" style="width:70px">Guardian</span><select id="dg" style="flex:1">${Object.values(GUARDIANS).map(g => `<option value="${g.id}" ${g.id === d.guardian ? 'selected' : ''}>${g.name} (${g.faction})</option>`).join('')}</select></div>
      <div class="small muted">${esc(GUARDIANS[d.guardian] ? GUARDIANS[d.guardian].text : '')}</div>
      <div class="small muted">Lane terrains</div>
      <div style="display:grid;grid-template-columns:repeat(4,1fr);gap:6px">${d.terrains.map((t, i) => `<select data-t="${i}" style="padding:6px;font-size:12px;color:${TERRAINS[t].color}">${terrOpts.map(o => `<option ${o === t ? 'selected' : ''}>${o}</option>`).join('')}</select>`).join('')}</div>
      <div class="curve" style="margin:6px 0 14px">${curve.map((n, i) => `<div style="height:${n / mx * 100}%"><span>${i === 7 ? '7+' : i}</span></div>`).join('')}</div>
      <div class="row small"><b style="color:${v.ok ? '#4ade80' : '#ff7a8a'}">${v.total}/30</b><span class="muted">${facs.join(' + ')}</span></div>
      ${v.errors.length ? `<div class="small" style="color:#ff9aaa">${v.errors.map(esc).join('<br>')}</div>` : ''}
      <div class="row"><button class="btn" id="auto">Auto-fill</button><button class="btn" id="clear">Clear</button></div>
    </div>
    <h3 style="margin:14px 0 6px">In deck</h3>
    ${Object.keys(d.cards).sort((a, b) => CARD_DB[a].cost - CARD_DB[b].cost).map(id => `<div class="dl"><div class="c">${CARD_DB[id].cost}</div><span style="flex:1;color:${FACTION_INFO[CARD_DB[id].faction].color}">${esc(CARD_DB[id].name)}</span><b class="num">×${d.cards[id]}</b><button class="chip" data-rm="${id}">−</button></div>`).join('') || '<div class="small muted">Empty. Add cards below.</div>'}
    <h3 style="margin:14px 0 6px">Your cards</h3>
    <div style="display:flex;gap:6px;overflow-x:auto;margin-bottom:8px">${['All'].concat(FACTIONS, ['Neutral']).map(f => `<button class="chip${deckEditFilter === f ? ' on' : ''}" data-ef="${f}">${f}</button>`).join('')}</div>
    ${pool.map(id => { const c = CARD_DB[id], have = SAVE.collection[id].n, inD = d.cards[id] || 0; return `<div class="dl" data-zoom="${id}"><div class="c">${c.cost}</div><span style="flex:1"><span style="color:${FACTION_INFO[c.faction].color}">${esc(c.name)}</span><br><span class="small muted">${typeLabel(c)}${ENGINE.isUnitCard(c) ? ' ' + c.attack + '/' + c.health : ''} · own ${have}</span></span><b class="num">${inD}</b><button class="chip" data-add="${id}" ${inD >= have ? 'disabled style="opacity:.3"' : ''}>+</button></div>`; }).join('')}
  </div>`;
  $('#dn', el).onchange = e => { d.name = e.target.value || 'Deck'; persist(); };
  $('#dg', el).onchange = e => { d.guardian = e.target.value; persist(); show('deckedit', idx); };
  $$('[data-t]', el).forEach(s => s.onchange = () => { d.terrains[+s.dataset.t] = s.value; persist(); show('deckedit', idx); });
  $$('[data-rm]', el).forEach(b => b.onclick = () => { const id = b.dataset.rm; d.cards[id]--; if (!d.cards[id]) delete d.cards[id]; persist(); show('deckedit', idx); });
  $$('[data-add]', el).forEach(b => b.onclick = ev => {
    ev.stopPropagation();
    const id = b.dataset.add, c = CARD_DB[id];
    const lim = (c.rarity === 'Legendary' || c.rarity === 'Secret') ? 1 : 2;
    if ((d.cards[id] || 0) >= lim) { toast('Max ' + lim + ' copies'); return; }
    const f = new Set(deckFactions(d)); if (c.faction !== 'Neutral') f.add(c.faction);
    if (f.size > 2) { toast('Decks can use at most 2 factions'); return; }
    d.cards[id] = (d.cards[id] || 0) + 1; persist(); show('deckedit', idx);
  });
  $$('[data-ef]', el).forEach(b => b.onclick = () => { deckEditFilter = b.dataset.ef; show('deckedit', idx); });
  $$('[data-zoom]', el).forEach(r => longPress(r, () => zoomCard(r.dataset.zoom, bestFinish(r.dataset.zoom))));
  $('#clear', el).onclick = () => { d.cards = {}; persist(); show('deckedit', idx); };
  $('#auto', el).onclick = () => { autoFill(d); persist(); show('deckedit', idx); };
};
function autoFill(d) {
  let facs = deckFactions(d);
  const owned = id => (SAVE.collection[id] && SAVE.collection[id].n) || 0;
  if (facs.length < 2) {
    const g = GUARDIANS[d.guardian].faction;
    if (facs.indexOf(g) < 0) facs.push(g);
    if (facs.length < 2) {
      const counts = FACTIONS.filter(f => facs.indexOf(f) < 0).map(f => [f, COLLECTIBLE.filter(id => CARD_DB[id].faction === f).reduce((a, id) => a + owned(id), 0)]).sort((a, b) => b[1] - a[1]);
      facs.push(counts[0][0]);
    }
  }
  const pool = COLLECTIBLE.filter(id => owned(id) && (facs.indexOf(CARD_DB[id].faction) >= 0 || CARD_DB[id].faction === 'Neutral'))
    .sort((a, b) => (CARD_DB[a].cost - CARD_DB[b].cost) || (ECONOMY.rank(CARD_DB[b].rarity) - ECONOMY.rank(CARD_DB[a].rarity)));
  let total = ENGINE.validateDeck(d).total, guard = 0;
  while (total < 30 && guard++ < 200) {
    let added = false;
    for (const id of pool) {
      if (total >= 30) break;
      const c = CARD_DB[id], lim = (c.rarity === 'Legendary' || c.rarity === 'Secret') ? 1 : 2;
      if ((d.cards[id] || 0) < Math.min(lim, owned(id))) { d.cards[id] = (d.cards[id] || 0) + 1; total++; added = true; }
    }
    if (!added) break;
  }
  const t = facs.map(f => FACTION_INFO[f].terrain);
  d.terrains = [t[0], t[1] || t[0], t[0], t[1] || t[0]];
}

/* ---------------- SETTINGS / DEV TOOLS ---------------- */
SCREENS.settings = el => {
  const S = SAVE.settings;
  const tg = (k, label) => `<div class="toggle"><span>${label}</span><button class="chip${S[k] ? ' on' : ''}" data-tg="${k}">${S[k] ? 'On' : 'Off'}</button></div>`;
  el.innerHTML = header('Settings') + `<div class="scroll">
    <div class="panel">${tg('sound', 'Sound')}${tg('haptics', 'Haptics')}${tg('reducedMotion', 'Reduced motion')}
      <div class="toggle"><span>Animation speed</span><select id="as">${[0.5, 1, 1.5, 2].map(v => `<option value="${v}" ${S.animSpeed == v ? 'selected' : ''}>${v}×</option>`).join('')}</select></div>
      <div class="toggle"><span>Card tilt uses phone motion</span><button class="chip${SAVE.motionOk ? ' on' : ''}" id="motion">${SAVE.motionOk ? 'On' : 'Allow'}</button></div>
    </div>
    <h3 style="margin:16px 0 6px">Save</h3>
    <div class="panel" style="display:flex;flex-direction:column;gap:8px">
      <div class="small muted">Copy this code somewhere safe. Paste it back to restore your collection.</div>
      <div class="row"><button class="btn" id="exp" style="flex:1">Export save</button><button class="btn" id="imp" style="flex:1">Import save</button></div>
      <textarea id="savebox" placeholder="Save code appears here"></textarea>
    </div>
    <h3 style="margin:16px 0 6px">Developer</h3>
    <div class="panel" style="display:flex;flex-direction:column;gap:8px">
      <div class="row"><button class="btn" id="tests" style="flex:1">Run self-tests</button><button class="btn" id="viewer" style="flex:1">Card viewer</button></div>
      <div class="row"><select id="simn" style="flex:1"><option>50</option><option selected>200</option><option>1000</option></select><button class="btn" id="sim" style="flex:1">Run simulator</button></div>
      <div class="row"><span class="small muted" style="width:90px">Seed mode</span><input id="seed" placeholder="blank = random" value="${esc(S.seed)}" style="flex:1;background:rgba(255,255,255,.06);border:1px solid rgba(255,255,255,.2);border-radius:12px;padding:10px;min-height:44px"></div>
      <div id="devout" class="small" style="white-space:pre-wrap;font-family:var(--mono);line-height:1.5"></div>
      <button class="btn" id="coins">+1000 coins (dev)</button>
      <button class="btn" id="reset" style="color:#ff9aaa">Reset everything</button>
    </div>
  </div>`;
  $$('[data-tg]', el).forEach(b => b.onclick = () => { S[b.dataset.tg] = !S[b.dataset.tg]; document.body.classList.toggle('rm', S.reducedMotion); persist(); show('settings'); });
  $('#as', el).onchange = e => { S.animSpeed = +e.target.value; persist(); };
  $('#motion', el).onclick = async () => {
    try {
      if (window.DeviceOrientationEvent && typeof DeviceOrientationEvent.requestPermission === 'function') {
        const r = await DeviceOrientationEvent.requestPermission(); SAVE.motionOk = r === 'granted';
      } else SAVE.motionOk = true;
    } catch (e) { SAVE.motionOk = false; }
    persist(); show('settings');
  };
  $('#exp', el).onclick = () => { $('#savebox', el).value = STORAGE.exportSave(SAVE); $('#savebox', el).select(); };
  $('#imp', el).onclick = () => {
    const s = STORAGE.importSave($('#savebox', el).value);
    if (!s) { toast('That save code did not work'); return; }
    SAVE = s; persist(); toast('Save restored'); show('home');
  };
  $('#seed', el).onchange = e => { S.seed = e.target.value.trim(); persist(); };
  $('#tests', el).onclick = () => {
    const out = $('#devout', el);
    out.textContent = 'Running…';
    setTimeout(() => {
      const r = TESTS.run();
      const pass = r.filter(x => x.pass).length;
      out.innerHTML = `<b style="color:${pass === r.length ? '#4ade80' : '#ff7a8a'}">${pass}/${r.length} passed</b>\n` + r.map(x => (x.pass ? '✓ ' : '✗ ') + esc(x.name) + (x.error ? ' — ' + esc(x.error) : '')).join('\n');
    }, 30);
  };
  $('#sim', el).onclick = () => {
    const out = $('#devout', el), n = +$('#simn', el).value;
    out.textContent = 'Simulating ' + n + ' games…';
    setTimeout(() => {
      const t0 = Date.now();
      const per = Math.max(1, Math.round(n / 10)), P = PRESET_DECKS, lines = [];
      let first = 0, games = 0, rounds = 0; const all = {};
      for (let i = 0; i < P.length; i++) for (let j = i + 1; j < P.length; j++) {
        const r = TESTS.simulate(P[i], P[j], per, { seed: i * 31 + j });
        lines.push(`${P[i].name} vs ${P[j].name}: ${r.winsA}-${r.winsB}`);
        first += r.firstWins; games += r.games; rounds += r.rounds;
        Object.keys(r.cardPlays).forEach(id => { const a = all[id] || (all[id] = { p: 0, w: 0 }); a.p += r.cardPlays[id].played; a.w += r.cardPlays[id].won; });
      }
      const flags = Object.keys(all).filter(id => all[id].p >= 10).map(id => [id, all[id].w / all[id].p]).filter(x => x[1] > 0.6 || x[1] < 0.4).sort((a, b) => b[1] - a[1]);
      out.innerHTML = esc(lines.join('\n')) + `\n\n<b>${games} games in ${((Date.now() - t0) / 1000).toFixed(1)}s</b>\nFirst player wins ${(first / games * 100).toFixed(1)}% (target 45–55)\nAverage length ${(rounds / games).toFixed(1)} rounds (target 8–14)\n\nFlagged cards:\n` + flags.map(f => `${esc(CARD_DB[f[0]].name)}: ${(f[1] * 100).toFixed(0)}%`).join('\n');
    }, 30);
  };
  $('#viewer', el).onclick = () => show('binder', { all: true });
  $('#coins', el).onclick = () => { SAVE.profile.coins += 1000; persist(); show('settings'); };
  $('#reset', el).onclick = () => { if (confirm('Erase your collection, decks and progress?')) { SAVE = STORAGE.fresh(); persist(); show('home'); } };
};
