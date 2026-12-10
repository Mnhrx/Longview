/* ============================================================
   ECONOMY — blind boxes, odds, pity, dust. Pure functions that
   take a profile + rng and return results (no storage here).
   ============================================================ */
const ECONOMY = (() => {
  const byRarity = {};
  RARITIES.forEach(r => { byRarity[r] = COLLECTIBLE.filter(id => CARD_DB[id].rarity === r); });
  const rank = r => RARITIES.indexOf(r);

  function rollRarity(rng) {
    const x = ENGINE.rnd(rng);
    let acc = 0;
    for (const r of RARITIES) { acc += CONFIG.odds[r]; if (x < acc) return r; }
    return 'Common';
  }
  function rollFinish(rng, mult) {
    mult = mult || 1;
    const x = ENGINE.rnd(rng), f = CONFIG.finishOdds;
    if (x < f.gold * mult) return 'gold';
    if (x < (f.gold + f.shiny) * mult) return 'shiny';
    if (x < (f.gold + f.shiny + f.full) * mult) return 'full';
    return 'normal';
  }
  function pickCard(rng, rarity, faction) {
    let pool = byRarity[rarity];
    if (faction) { const f = pool.filter(id => CARD_DB[id].faction === faction); if (f.length) pool = f; }
    if (!pool.length) pool = byRarity.Common;
    return pool[Math.floor(ENGINE.rnd(rng) * pool.length)];
  }

  // Opens a box. pity = { legendary, secret } counters (boxes since last). Returns { cards, pity }
  function openBox(boxId, pity, rng, opts) {
    const box = CONFIG.boxes[boxId];
    pity = Object.assign({ legendary: 0, secret: 0 }, pity);
    const rar = [];
    for (let i = 0; i < box.cards; i++) rar.push(rollRarity(rng));
    // guarantee minimum rarity in the last slot
    if (!rar.some(r => rank(r) >= rank(box.minRarity))) rar[rar.length - 1] = box.minRarity;
    // pity
    if (pity.secret + 1 >= CONFIG.pity.secret && rar.indexOf('Secret') < 0) rar[0] = 'Secret';
    if (pity.legendary + 1 >= CONFIG.pity.legendary && !rar.some(r => rank(r) >= rank('Legendary'))) rar[1] = 'Legendary';
    pity.legendary = rar.some(r => rank(r) >= rank('Legendary')) ? 0 : pity.legendary + 1;
    pity.secret = rar.indexOf('Secret') >= 0 ? 0 : pity.secret + 1;
    const cards = rar.map(r => ({ id: pickCard(rng, r, opts && opts.faction), rarity: r, finish: rollFinish(rng, box.finishMult) }));
    cards.sort((a, b) => rank(a.rarity) - rank(b.rarity));
    return { cards, pity };
  }

  function dustValue(id, finish) {
    const c = CARD_DB[id];
    return CONFIG.dust[c.rarity][0] * (CONFIG.finishDustMult[finish || 'normal'] || 1);
  }
  function craftCost(id) { return CONFIG.dust[CARD_DB[id].rarity][1]; }
  function bestRarity(cards) { return cards.reduce((b, c) => rank(c.rarity) > rank(b) ? c.rarity : b, 'Common'); }

  // Deck share codes: base64 of compact JSON
  function encodeDeck(d) {
    const o = { n: d.name, g: d.guardian, t: d.terrains, c: d.cards };
    try { return btoa(unescape(encodeURIComponent(JSON.stringify(o)))); } catch (e) { return ''; }
  }
  function decodeDeck(code) {
    try {
      const o = JSON.parse(decodeURIComponent(escape(atob(code.trim()))));
      return { id: 'D' + Date.now(), name: o.n || 'Shared deck', guardian: o.g, terrains: o.t, cards: o.c };
    } catch (e) { return null; }
  }

  return { openBox, rollRarity, rollFinish, dustValue, craftCost, bestRarity, encodeDeck, decodeDeck, byRarity, rank };
})();

/* ============================================================
   STORAGE — localStorage with try/catch, memory fallback,
   schemaVersion + migrations, export/import.
   ============================================================ */
const STORAGE = (() => {
  const KEY = 'neonlanes.save';
  const SCHEMA = 1;
  let memory = null;
  function fresh() {
    const collection = {};
    // starter collection: everything in the two starter decks
    [PRESET_DECKS[0], PRESET_DECKS[1]].forEach(d => Object.keys(d.cards).forEach(id => {
      collection[id] = collection[id] || { n: 0, f: {} };
      collection[id].n = Math.max(collection[id].n, d.cards[id]);
    }));
    return {
      schemaVersion: SCHEMA,
      profile: { coins: 500, dust: 0, freeBoxes: 5, pity: { legendary: 0, secret: 0 }, xp: 0 },
      collection,
      decks: [ENGINE.clone(PRESET_DECKS[0]), ENGINE.clone(PRESET_DECKS[1])].map((d, i) => Object.assign(d, { id: 'D' + (i + 1) })),
      campaign: {},
      stats: { wins: 0, losses: 0, pvp: { p1: 0, p2: 0 }, boxes: 0 },
      settings: { sound: true, haptics: true, reducedMotion: false, animSpeed: 1, aiDifficulty: 'Normal', seed: '' },
      tutorialDone: false
    };
  }
  function migrate(s) {
    if (!s || typeof s !== 'object') return fresh();
    if (!s.schemaVersion) s.schemaVersion = 1;
    // future: if (s.schemaVersion < 2) { ...; s.schemaVersion = 2; }
    const f = fresh();
    Object.keys(f).forEach(k => { if (s[k] == null) s[k] = f[k]; });
    Object.keys(f.profile).forEach(k => { if (s.profile[k] == null) s.profile[k] = f.profile[k]; });
    Object.keys(f.settings).forEach(k => { if (s.settings[k] == null) s.settings[k] = f.settings[k]; });
    return s;
  }
  function load() {
    try {
      const raw = localStorage.getItem(KEY);
      if (raw) return migrate(JSON.parse(raw));
    } catch (e) { /* fall through */ }
    return memory ? migrate(memory) : fresh();
  }
  function save(s) {
    memory = JSON.parse(JSON.stringify(s));
    try { localStorage.setItem(KEY, JSON.stringify(s)); return true; } catch (e) { return false; }
  }
  function exportSave(s) { try { return btoa(unescape(encodeURIComponent(JSON.stringify(s)))); } catch (e) { return ''; } }
  function importSave(str) {
    try { return migrate(JSON.parse(decodeURIComponent(escape(atob(str.trim()))))); } catch (e) {
      try { return migrate(JSON.parse(str)); } catch (e2) { return null; }
    }
  }
  return { load, save, fresh, migrate, exportSave, importSave, SCHEMA };
})();
