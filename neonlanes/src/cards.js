/* ============================================================
   CONFIG
   ============================================================ */
const CONFIG = {
  version: '0.1.0',
  guardianHP: 20,
  deckSize: 30,
  maxCopies: 2,
  maxLegendCopies: 1,
  maxFactions: 2,
  startHand: 4,
  maxHand: 10,
  maxMana: 10,
  spellManaCap: 3,
  lanes: 4,
  homeTurf: { atk: 1, hp: 1 },
  weaknessBonus: 2,
  coins: { win: 30, loss: 10 },
  boxes: {
    standard: { name: 'Standard Box', price: 100, cards: 5, minRarity: 'Rare' },
    neon: { name: 'Neon Box', price: 300, cards: 5, minRarity: 'Epic', finishMult: 2 }
  },
  odds: { Common: 0.70, Rare: 0.22, Epic: 0.06, Legendary: 0.018, Secret: 0.002 },
  // finish odds per card (cosmetic): Gold 1%, Shiny 3%, Full Art 8%
  finishOdds: { gold: 0.01, shiny: 0.03, full: 0.08 },
  pity: { legendary: 20, secret: 100 },
  dust: {
    Common: [5, 40], Rare: [20, 100], Epic: [100, 400], Legendary: [400, 1600], Secret: [1000, 4000]
  },
  finishDustMult: { normal: 1, full: 2, shiny: 3, gold: 4 }
};

const FACTIONS = ['Legends', 'Tide', 'Neon', 'Wild', 'Night'];
const FACTION_INFO = {
  Legends: { terrain: 'Kampung', color: '#f5c542', dark: '#3a2a06', short: 'LEG' },
  Tide: { terrain: 'Shoreline', color: '#22d3ee', dark: '#06303a', short: 'TID' },
  Neon: { terrain: 'Grid', color: '#ff3ea5', dark: '#3a0a26', short: 'NEO' },
  Wild: { terrain: 'Rainforest', color: '#4ade80', dark: '#0a3018', short: 'WLD' },
  Night: { terrain: 'Night Market', color: '#a78bfa', dark: '#1e1240', short: 'NGT' },
  Neutral: { terrain: null, color: '#c8c4d8', dark: '#24222e', short: 'NEU' }
};
const TERRAINS = {
  'Kampung': { faction: 'Legends', color: '#f5c542' },
  'Shoreline': { faction: 'Tide', color: '#22d3ee' },
  'Grid': { faction: 'Neon', color: '#ff3ea5' },
  'Rainforest': { faction: 'Wild', color: '#4ade80' },
  'Night Market': { faction: 'Night', color: '#a78bfa' },
  'Kusu Isle': { faction: 'Tide', color: '#5af0e0', heal: 2 }
};
// Weakness cycle: each beats the next one
const BEATS = { Wild: 'Neon', Neon: 'Night', Night: 'Legends', Legends: 'Tide', Tide: 'Wild' };
const RARITIES = ['Common', 'Rare', 'Epic', 'Legendary', 'Secret'];
const RARITY_COLOR = { Common: '#e8e6f0', Rare: '#4aa8ff', Epic: '#b46aff', Legendary: '#ffc83a', Secret: '#ff6ad5' };

const GUARDIANS = {
  G_LEG: { id: 'G_LEG', name: 'Bendahara Seri', faction: 'Legends', text: 'The first time each round a friendly creature would die, it survives with 1 Health.' },
  G_TID: { id: 'G_TID', name: 'The Tide Keeper', faction: 'Tide', text: 'Start of round: heal your most damaged creature by 1.' },
  G_NEO: { id: 'G_NEO', name: 'Unit NX-7', faction: 'Neon', text: 'Your first spell each round costs 1 less.' },
  G_WLD: { id: 'G_WLD', name: 'Old Banyan', faction: 'Wild', text: 'Your creatures with 5+ Health get +1 Attack.' },
  G_NGT: { id: 'G_NGT', name: 'The Lantern Widow', faction: 'Night', text: 'Whenever a friendly creature dies, drain 1 from the enemy Guardian.' }
};

/* ============================================================
   KEYWORDS (data)
   ============================================================ */
const KEYWORDS = {
  Arrival: 'Triggers when played (or evolved).',
  'Last Breath': 'Triggers when it dies.',
  Guard: 'Can block an attack aimed at an adjacent lane.',
  Shield: 'Prevents the next damage it would take.',
  Overflow: "Damage beyond the blocker's Health hits the enemy Guardian.",
  Drain: 'Damage it deals heals your Guardian.',
  Pulse: 'Activated ability, once per round, as a Deploy action.',
  Spread: 'The effect also hits adjacent lanes.',
  Echo: 'Triggers whenever you play another card of the same faction.',
  Shift: 'Can move to an empty adjacent lane as a Deploy action.',
  Veil: "Can't be targeted by enemy spells while on Home Turf.",
  Stun: "A Stunned creature can't attack or block in the next Clash."
};

/* ============================================================
   CARD_DB
   Effects are data: { on, do, target, amount, ... } run by the engine.
   on:     arrival | lastBreath | startRound | endRound | echo | pulse | spell
   target: self | opposite | enemyGuardian | ownGuardian | allEnemyUnits | allFriendlyUnits |
           otherFriendlyUnits | lane (spell's chosen lane) | pick (the chosen target)
   pick types (card.pick): enemyUnit | friendlyUnit | anyUnit | enemyAny | adjacentFriendly |
           friendlyLane | enemyLane | twoFriendly
   ============================================================ */
const CARD_LIST = [
  // ---------------- LEGENDS ----------------
  { id: 'LEG_runner', name: 'Kampung Runner', faction: 'Legends', type: 'Creature', rarity: 'Common', cost: 1, attack: 2, health: 2,
    keywords: ['Arrival'], text: 'Arrival: If on Kampung, gain Shield.', effects: [{ on: 'arrival', do: 'shield', target: 'self', if: { terrain: 'Kampung' } }],
    flavor: 'First to every festival, last to leave.', art: { motif: 'runner' } },
  { id: 'LEG_nadim', name: 'Hang Nadim', faction: 'Legends', type: 'Creature', rarity: 'Rare', cost: 2, attack: 2, health: 3,
    keywords: ['Arrival'], pick: 'adjacentFriendly', optionalPick: true,
    text: 'Arrival: Give a friendly creature in an adjacent lane Shield.', effects: [{ on: 'arrival', do: 'shield', target: 'pick' }],
    flavor: 'The boy who stopped the swordfish with banana stems.', art: { motif: 'boy' } },
  { id: 'LEG_drummer', name: 'Kompang Drummer', faction: 'Legends', type: 'Creature', rarity: 'Common', cost: 2, attack: 2, health: 2,
    keywords: ['Arrival'], text: 'Arrival: Your other creatures get +1 Attack this round.',
    effects: [{ on: 'arrival', do: 'buff', target: 'otherFriendlyUnits', atk: 1, temp: true }], art: { motif: 'drum' } },
  { id: 'LEG_keeper', name: 'Satay Stall Keeper', faction: 'Legends', type: 'Creature', rarity: 'Common', cost: 3, attack: 2, health: 5,
    keywords: [], text: 'Start of round: Heal your Guardian 1.', effects: [{ on: 'startRound', do: 'healGuardian', amount: 1 }], art: { motif: 'stall' } },
  { id: 'LEG_squire', name: 'Stone Apprentice', faction: 'Legends', type: 'Creature', rarity: 'Common', cost: 3, attack: 3, health: 4,
    keywords: [], text: 'Evolves into Strongarm Hero.', art: { motif: 'fist' } },
  { id: 'LEG_strongarm', name: 'Strongarm Hero', faction: 'Legends', type: 'Evolution', rarity: 'Rare', cost: 4, attack: 5, health: 5, evolvesFrom: 'LEG_squire',
    keywords: ['Arrival'], text: 'Evolves from Stone Apprentice. Arrival: Deal 2 to the enemy creature in this lane.',
    effects: [{ on: 'arrival', do: 'damage', target: 'opposite', amount: 2 }], art: { motif: 'fist' } },
  { id: 'LEG_radin', name: 'Princess Radin Mas', faction: 'Legends', type: 'Creature', rarity: 'Epic', cost: 4, attack: 2, health: 5,
    keywords: ['Guard'], protector: true,
    text: 'Guard. The first time each round an adjacent friendly creature would die, she takes the damage instead.',
    flavor: 'Her kindness outlived the palace walls.', art: { motif: 'princess' } },
  { id: 'LEG_badang', name: 'Badang, the Strongman', faction: 'Legends', type: 'Champion', rarity: 'Legendary', cost: 5, attack: 5, health: 6,
    keywords: ['Arrival'], text: 'Arrival: Deal 3 to the enemy creature in this lane. Level up: after dealing 12 damage.',
    effects: [{ on: 'arrival', do: 'damage', target: 'opposite', amount: 3 }],
    levelUp: { condition: { type: 'damageDealt', amount: 12 }, to: 'LEG_badang2' },
    flavor: 'He threw a stone no ten men could lift.', art: { img: 'badang', full: 'fa_badang', gold: 'fa_badang_gold', shiny: 'rb_moon' } },
  { id: 'LEG_badang2', name: 'Badang, Stone-Thrower', faction: 'Legends', type: 'Champion', rarity: 'Legendary', cost: 5, attack: 6, health: 7, token: true,
    keywords: ['Pulse'], pick: 'enemyAny', text: 'Pulse: Deal 4 to any enemy, once per round.',
    effects: [{ on: 'pulse', do: 'damage', target: 'pick', amount: 4 }], art: { img: 'fa_badang_gold', full: 'fa_badang_gold', gold: 'fa_badang_gold' } },
  { id: 'LEG_utama', name: 'Sang Nila Utama', faction: 'Legends', type: 'Creature', rarity: 'Legendary', cost: 7, attack: 6, health: 6,
    keywords: ['Arrival'], text: 'Arrival: Your other creatures get +1/+1.', effects: [{ on: 'arrival', do: 'buff', target: 'otherFriendlyUnits', atk: 1, hp: 1 }],
    flavor: 'He saw a strange beast on the shore and named the city for it.', art: { motif: 'prince' } },
  { id: 'LEG_rally', name: 'Kampung Rally', faction: 'Legends', type: 'SpellSlow', rarity: 'Common', cost: 3,
    text: 'Your creatures get +1/+1.', effects: [{ on: 'spell', do: 'buff', target: 'allFriendlyUnits', atk: 1, hp: 1 }], art: { motif: 'flag' } },
  { id: 'LEG_blessing', name: 'Keris Blessing', faction: 'Legends', type: 'SpellQuick', rarity: 'Rare', cost: 1, pick: 'friendlyUnit',
    text: 'Give a friendly creature Shield and +1 Attack this round.',
    effects: [{ on: 'spell', do: 'shield', target: 'pick' }, { on: 'spell', do: 'buff', target: 'pick', atk: 1, temp: true }], art: { motif: 'keris' } },
  { id: 'LEG_stone', name: 'The Singapore Stone', faction: 'Legends', type: 'SpellQuick', rarity: 'Epic', cost: 4, pick: 'enemyUnit',
    text: 'Deal 5 to an enemy creature.', effects: [{ on: 'spell', do: 'damage', target: 'pick', amount: 5 }], art: { motif: 'stone' } },
  { id: 'LEG_barricade', name: 'Banana-Stem Barricade', faction: 'Legends', type: 'Relic', rarity: 'Common', cost: 2,
    text: 'Your creature in this lane has +0/+3.', aura: { hp: 3 }, art: { motif: 'wall' } },
  { id: 'LEG_terrain', name: 'Kampung Spirit', faction: 'Legends', type: 'Terrain', rarity: 'Common', cost: 1, pick: 'friendlyLane',
    text: 'Change one of your lanes to Kampung.', effects: [{ on: 'spell', do: 'terrain', target: 'pick', terrain: 'Kampung' }], art: { motif: 'house' } },

  // ---------------- TIDE ----------------
  { id: 'TID_todak', name: 'Todak', faction: 'Tide', type: 'Creature', rarity: 'Common', cost: 1, attack: 1, health: 1, token: true,
    keywords: [], text: '', art: { motif: 'fish' } },
  { id: 'TID_crab', name: 'Shore Crab', faction: 'Tide', type: 'Creature', rarity: 'Common', cost: 1, attack: 1, health: 3,
    keywords: ['Guard'], text: 'Guard.', art: { motif: 'crab' } },
  { id: 'TID_swarm', name: 'Todak Swarm', faction: 'Tide', type: 'Creature', rarity: 'Common', cost: 3, attack: 2, health: 2,
    keywords: ['Arrival'], text: 'Arrival: Summon a 1/1 Todak in each empty adjacent lane on your side.',
    effects: [{ on: 'arrival', do: 'summon', card: 'TID_todak', where: 'adjacentEmpty' }], art: { motif: 'fish' } },
  { id: 'TID_healer', name: 'Tidepool Healer', faction: 'Tide', type: 'Creature', rarity: 'Common', cost: 2, attack: 1, health: 3,
    keywords: ['Arrival'], pick: 'friendlyUnit', optionalPick: true, text: 'Arrival: Heal a friendly creature 3.',
    effects: [{ on: 'arrival', do: 'heal', target: 'pick', amount: 3 }], art: { motif: 'shell' } },
  { id: 'TID_eel', name: 'Neon Eel', faction: 'Tide', type: 'Creature', rarity: 'Common', cost: 2, attack: 2, health: 2,
    keywords: ['Shift', 'Arrival'], text: 'Shift. Arrival: Deal 1 to the enemy creature in this lane.',
    effects: [{ on: 'arrival', do: 'damage', target: 'opposite', amount: 1 }], art: { motif: 'eel' } },
  { id: 'TID_hermit', name: 'Hermit Shell', faction: 'Tide', type: 'Creature', rarity: 'Common', cost: 2, attack: 1, health: 4,
    keywords: [], text: 'Evolves into Conch Fortress.', art: { motif: 'shell' } },
  { id: 'TID_conch', name: 'Conch Fortress', faction: 'Tide', type: 'Evolution', rarity: 'Rare', cost: 4, attack: 3, health: 7, evolvesFrom: 'TID_hermit',
    keywords: ['Guard', 'Arrival'], text: 'Evolves from Hermit Shell. Guard. Arrival: Gain Shield.',
    effects: [{ on: 'arrival', do: 'shield', target: 'self' }], art: { motif: 'shell' } },
  { id: 'TID_sister', name: 'Sister of the Isles', faction: 'Tide', type: 'Creature', rarity: 'Epic', cost: 5, attack: 4, health: 5,
    keywords: ['Echo'], text: 'Echo: Heal your Guardian 2.', effects: [{ on: 'echo', do: 'healGuardian', amount: 2 }],
    flavor: 'Two sisters became two islands, side by side forever.', art: { motif: 'mermaid' } },
  { id: 'TID_mira', name: 'Tidecaller Mira', faction: 'Tide', type: 'Champion', rarity: 'Legendary', cost: 4, attack: 3, health: 4,
    keywords: [], text: 'Start of round: Summon a Todak in a random empty lane on your side. Level up: after surviving 2 rounds.',
    effects: [{ on: 'startRound', do: 'summon', card: 'TID_todak', where: 'randomEmpty' }],
    levelUp: { condition: { type: 'rounds', amount: 2 }, to: 'TID_mira2' }, art: { motif: 'mermaid' } },
  { id: 'TID_mira2', name: 'Mira, Storm-Born', faction: 'Tide', type: 'Champion', rarity: 'Legendary', cost: 4, attack: 5, health: 6, token: true,
    keywords: [], text: 'Start of round: Summon a Todak in each empty lane on your side.',
    effects: [{ on: 'startRound', do: 'summon', card: 'TID_todak', where: 'allEmpty' }], art: { motif: 'mermaid' } },
  { id: 'TID_kusu', name: 'Kusu, the Turtle Isle', faction: 'Tide', type: 'Creature', rarity: 'Legendary', cost: 6, attack: 2, health: 10,
    keywords: ['Guard', 'Last Breath'], text: "Guard. Last Breath: This lane's terrain becomes Kusu Isle (counts as Shoreline; your creatures there heal 2 at start of round).",
    effects: [{ on: 'lastBreath', do: 'terrain', target: 'thisLane', terrain: 'Kusu Isle' }],
    flavor: 'A turtle became an island to save two sailors.', art: { img: 'kusu', full: 'fa_kusu', gold: 'fa_kusu_gold' } },
  { id: 'TID_surge', name: 'Monsoon Surge', faction: 'Tide', type: 'SpellQuick', rarity: 'Common', cost: 2, pick: 'enemyUnit',
    text: 'Deal 3 to an enemy creature.', effects: [{ on: 'spell', do: 'damage', target: 'pick', amount: 3 }], art: { motif: 'wave' } },
  { id: 'TID_current', name: "Sisters' Current", faction: 'Tide', type: 'SpellQuick', rarity: 'Rare', cost: 2, pick: 'twoFriendly',
    text: 'Swap the lanes of two friendly creatures. Both gain Shield.', effects: [{ on: 'spell', do: 'swap', target: 'pick' }], art: { motif: 'wave' } },
  { id: 'TID_hightide', name: 'High Tide', faction: 'Tide', type: 'SpellSlow', rarity: 'Rare', cost: 3,
    text: 'Heal your creatures 3. Draw a card.', effects: [{ on: 'spell', do: 'heal', target: 'allFriendlyUnits', amount: 3 }, { on: 'spell', do: 'draw', amount: 1 }], art: { motif: 'wave' } },
  { id: 'TID_terrain', name: 'Rising Shore', faction: 'Tide', type: 'Terrain', rarity: 'Common', cost: 1, pick: 'friendlyLane',
    text: 'Change one of your lanes to Shoreline.', effects: [{ on: 'spell', do: 'terrain', target: 'pick', terrain: 'Shoreline' }], art: { motif: 'wave' } },

  // ---------------- NEON ----------------
  { id: 'NEO_drone', name: 'Laser Drone', faction: 'Neon', type: 'Creature', rarity: 'Common', cost: 1, attack: 2, health: 2,
    keywords: ['Arrival'], text: 'Arrival: Deal 1 to the enemy creature in this lane.', effects: [{ on: 'arrival', do: 'damage', target: 'opposite', amount: 1 }], art: { motif: 'drone' } },
  { id: 'NEO_runner', name: 'Pulse Runner', faction: 'Neon', type: 'Creature', rarity: 'Common', cost: 2, attack: 3, health: 2,
    keywords: ['Overflow'], text: 'Overflow.', art: { motif: 'runner' } },
  { id: 'NEO_bit', name: 'Bit Sprite', faction: 'Neon', type: 'Creature', rarity: 'Common', cost: 1, attack: 1, health: 2,
    keywords: [], text: 'Evolves into Byte Beast.', art: { motif: 'sprite' } },
  { id: 'NEO_byte', name: 'Byte Beast', faction: 'Neon', type: 'Evolution', rarity: 'Rare', cost: 3, attack: 3, health: 4, evolvesFrom: 'NEO_bit',
    keywords: ['Overflow'], text: 'Evolves from Bit Sprite. Overflow.', art: { motif: 'sprite' } },
  { id: 'NEO_giga', name: 'Gigabyte Dragon', faction: 'Neon', type: 'Evolution', rarity: 'Epic', cost: 5, attack: 6, health: 5, evolvesFrom: 'NEO_byte',
    keywords: ['Overflow', 'Arrival'], text: 'Evolves from Byte Beast. Overflow. Arrival: Deal 3 to the enemy Guardian.',
    effects: [{ on: 'arrival', do: 'damage', target: 'enemyGuardian', amount: 3 }], art: { motif: 'dragon' } },
  { id: 'NEO_golem', name: 'Arcade Golem', faction: 'Neon', type: 'Creature', rarity: 'Common', cost: 3, attack: 3, health: 4,
    keywords: [], text: 'Evolves into Mainframe Titan.', art: { motif: 'robot' } },
  { id: 'NEO_titan', name: 'Mainframe Titan', faction: 'Neon', type: 'Evolution', rarity: 'Epic', cost: 6, attack: 6, health: 8, evolvesFrom: 'NEO_golem',
    keywords: ['Arrival', 'Spread'], text: 'Evolves from Arcade Golem. Arrival: Deal 2 to all enemy creatures in this lane and adjacent lanes.',
    effects: [{ on: 'arrival', do: 'damage', target: 'opposite', amount: 2, spread: true }], art: { img: 'titan', full: 'fa_titan', gold: 'fa_titan_gold' } },
  { id: 'NEO_rider', name: 'Synth Rider', faction: 'Neon', type: 'Creature', rarity: 'Rare', cost: 3, attack: 3, health: 3,
    keywords: ['Overflow', 'Shift'], text: 'Overflow. Shift.', art: { motif: 'bike' } },
  { id: 'NEO_hacker', name: 'Back-Alley Hacker', faction: 'Neon', type: 'Creature', rarity: 'Rare', cost: 4, attack: 4, health: 4,
    keywords: ['Arrival'], text: "Arrival: The enemy terrain in this lane becomes Grid.",
    effects: [{ on: 'arrival', do: 'terrain', target: 'oppositeLane', terrain: 'Grid' }], art: { motif: 'hacker' } },
  { id: 'NEO_ace', name: 'Vector Ace', faction: 'Neon', type: 'Champion', rarity: 'Legendary', cost: 3, attack: 3, health: 3,
    keywords: ['Overflow'], text: 'Overflow. Level up: after dealing 8 damage.',
    levelUp: { condition: { type: 'damageDealt', amount: 8 }, to: 'NEO_ace2' }, art: { motif: 'pilot' } },
  { id: 'NEO_ace2', name: 'Vector Ace, Overdrive', faction: 'Neon', type: 'Champion', rarity: 'Legendary', cost: 3, attack: 5, health: 5, token: true,
    keywords: ['Overflow', 'Pulse'], text: 'Overflow. Pulse: Gain +3 Attack this round.',
    effects: [{ on: 'pulse', do: 'buff', target: 'self', atk: 3, temp: true }], art: { motif: 'pilot' } },
  { id: 'NEO_overclock', name: 'Grid Overclock', faction: 'Neon', type: 'SpellSlow', rarity: 'Common', cost: 1, pick: 'friendlyUnit',
    text: 'A friendly creature gets +3 Attack this round. At end of round it takes 1 damage.',
    effects: [{ on: 'spell', do: 'buff', target: 'pick', atk: 3, temp: true, endDamage: 1 }], art: { motif: 'bolt' } },
  { id: 'NEO_glitch', name: 'Glitch', faction: 'Neon', type: 'SpellQuick', rarity: 'Common', cost: 1, pick: 'enemyUnit',
    text: 'Deal 3 to an enemy creature.', effects: [{ on: 'spell', do: 'damage', target: 'pick', amount: 3 }], art: { motif: 'glitch' } },
  { id: 'NEO_firewall', name: 'Firewall', faction: 'Neon', type: 'SpellQuick', rarity: 'Rare', cost: 2, pick: 'friendlyUnit',
    text: 'Give a friendly creature Shield. Draw a card.', effects: [{ on: 'spell', do: 'shield', target: 'pick' }, { on: 'spell', do: 'draw', amount: 1 }], art: { motif: 'shield' } },
  { id: 'NEO_billboard', name: 'Holo Billboard', faction: 'Neon', type: 'Relic', rarity: 'Rare', cost: 2,
    text: 'Start of round: Your creature in this lane gets +2 Attack this round.', relicStart: { atk: 2 }, art: { motif: 'screen' } },
  { id: 'NEO_terrain', name: 'Grid Install', faction: 'Neon', type: 'Terrain', rarity: 'Common', cost: 1, pick: 'friendlyLane',
    text: 'Change one of your lanes to Grid.', effects: [{ on: 'spell', do: 'terrain', target: 'pick', terrain: 'Grid' }], art: { motif: 'grid' } },

  // ---------------- WILD ----------------
  { id: 'WLD_colugo', name: 'Colugo Glider', faction: 'Wild', type: 'Creature', rarity: 'Common', cost: 1, attack: 1, health: 2,
    keywords: ['Shift'], text: 'Shift.', art: { motif: 'glider' } },
  { id: 'WLD_boar', name: 'Bearded Boar', faction: 'Wild', type: 'Creature', rarity: 'Common', cost: 2, attack: 3, health: 2,
    keywords: [], text: '', flavor: 'It has a beard and it is not afraid to use it.', art: { motif: 'boar' } },
  { id: 'WLD_otter', name: 'Otter Family', faction: 'Wild', type: 'Creature', rarity: 'Common', cost: 2, attack: 2, health: 2,
    keywords: ['Echo'], text: 'Echo: Gain +1 Attack this round.', effects: [{ on: 'echo', do: 'buff', target: 'self', atk: 1, temp: true }], art: { motif: 'otter' } },
  { id: 'WLD_monitor', name: 'Monitor Lizard', faction: 'Wild', type: 'Creature', rarity: 'Common', cost: 3, attack: 3, health: 4,
    keywords: ['Arrival'], text: 'Arrival: If on Rainforest, gain +1/+1.', effects: [{ on: 'arrival', do: 'buff', target: 'self', atk: 1, hp: 1, if: { terrain: 'Rainforest' } }], art: { motif: 'lizard' } },
  { id: 'WLD_pangolin', name: 'Mossback Pangolin', faction: 'Wild', type: 'Creature', rarity: 'Common', cost: 3, attack: 2, health: 5,
    keywords: ['Guard'], text: 'Guard. Evolves into Ironscale Pangolin.', art: { img: 'pangolin' } },
  { id: 'WLD_ironscale', name: 'Ironscale Pangolin', faction: 'Wild', type: 'Evolution', rarity: 'Rare', cost: 5, attack: 4, health: 8, evolvesFrom: 'WLD_pangolin',
    keywords: ['Guard'], armor: 1, text: 'Evolves from Mossback Pangolin. Guard. Takes 1 less damage from everything.',
    art: { img: 'pangolin', full: 'fa_pangolin', gold: 'fa_pangolin_gold' } },
  { id: 'WLD_hornbill', name: 'Hornbill Sentinel', faction: 'Wild', type: 'Creature', rarity: 'Rare', cost: 4, attack: 3, health: 5,
    keywords: ['Echo'], text: 'Echo: Gain +1/+1.', effects: [{ on: 'echo', do: 'buff', target: 'self', atk: 1, hp: 1 }],
    art: { img: 'hornbill', full: 'fa_hornbill', gold: 'fa_hornbill_gold' } },
  { id: 'WLD_banyan', name: 'Banyan Guardian', faction: 'Wild', type: 'Creature', rarity: 'Epic', cost: 6, attack: 4, health: 8,
    keywords: ['Guard'], text: 'Guard. Start of round: Heal this 2.', effects: [{ on: 'startRound', do: 'heal', target: 'self', amount: 2 }], art: { motif: 'tree' } },
  { id: 'WLD_sprout', name: 'Sprout Keeper', faction: 'Wild', type: 'Champion', rarity: 'Legendary', cost: 2, attack: 1, health: 4,
    keywords: ['Guard'], text: 'Guard. Level up: after surviving 3 rounds.',
    levelUp: { condition: { type: 'rounds', amount: 3 }, to: 'WLD_sprout2' }, art: { motif: 'sprout' } },
  { id: 'WLD_sprout2', name: 'Elder Sprout', faction: 'Wild', type: 'Champion', rarity: 'Legendary', cost: 2, attack: 5, health: 7, token: true,
    keywords: ['Guard'], text: 'Guard. Start of round: Your other creatures get +0/+1.',
    effects: [{ on: 'startRound', do: 'buff', target: 'otherFriendlyUnits', hp: 1 }], art: { motif: 'tree' } },
  { id: 'WLD_tiger', name: 'Shadow Tiger', faction: 'Wild', type: 'Creature', rarity: 'Legendary', cost: 8, attack: 8, health: 8,
    keywords: ['Arrival'], text: 'Arrival: Deal 4 to the enemy creature in this lane.', effects: [{ on: 'arrival', do: 'damage', target: 'opposite', amount: 4 }],
    flavor: 'Grandmothers still say it walks the old rubber estates.', art: { motif: 'tiger' } },
  { id: 'WLD_growth', name: 'Jungle Growth', faction: 'Wild', type: 'SpellSlow', rarity: 'Common', cost: 2, pick: 'friendlyUnit',
    text: 'A friendly creature gets +2/+2.', effects: [{ on: 'spell', do: 'buff', target: 'pick', atk: 2, hp: 2 }], art: { motif: 'leaf' } },
  { id: 'WLD_roar', name: 'Canopy Roar', faction: 'Wild', type: 'SpellQuick', rarity: 'Rare', cost: 3,
    text: 'Your creatures get +2 Attack this round.', effects: [{ on: 'spell', do: 'buff', target: 'allFriendlyUnits', atk: 2, temp: true }], art: { motif: 'roar' } },
  { id: 'WLD_terrain', name: 'Rainforest Bloom', faction: 'Wild', type: 'Terrain', rarity: 'Common', cost: 1, pick: 'friendlyLane',
    text: 'Change one of your lanes to Rainforest.', effects: [{ on: 'spell', do: 'terrain', target: 'pick', terrain: 'Rainforest' }], art: { motif: 'leaf' } },

  // ---------------- NIGHT ----------------
  { id: 'NGT_wisp', name: 'Lantern Wisp', faction: 'Night', type: 'Creature', rarity: 'Common', cost: 1, attack: 1, health: 1,
    keywords: ['Last Breath'], text: 'Last Breath: Drain 2.', effects: [{ on: 'lastBreath', do: 'drain', amount: 2 }], art: { motif: 'wisp' } },
  { id: 'NGT_imp', name: 'Mischief Imp', faction: 'Night', type: 'Creature', rarity: 'Common', cost: 2, attack: 2, health: 1,
    keywords: ['Arrival'], text: 'Arrival: Drain 1.', effects: [{ on: 'arrival', do: 'drain', amount: 1 }], art: { motif: 'imp' } },
  { id: 'NGT_bat', name: 'Fruit Bat Swarm', faction: 'Night', type: 'Creature', rarity: 'Common', cost: 2, attack: 2, health: 1,
    keywords: ['Shift', 'Drain'], text: 'Shift. Drain.', art: { motif: 'bat' } },
  { id: 'NGT_shade', name: 'Lamp-Post Shade', faction: 'Night', type: 'Creature', rarity: 'Common', cost: 3, attack: 3, health: 3,
    keywords: ['Drain'], text: 'Drain.', art: { motif: 'ghost' } },
  { id: 'NGT_paper', name: 'Paper Lantern', faction: 'Night', type: 'Creature', rarity: 'Common', cost: 1, attack: 1, health: 2,
    keywords: [], text: 'Evolves into Lantern Keeper.', art: { motif: 'lantern' } },
  { id: 'NGT_keeper', name: 'Lantern Keeper', faction: 'Night', type: 'Evolution', rarity: 'Rare', cost: 3, attack: 3, health: 3, evolvesFrom: 'NGT_paper',
    keywords: ['Drain'], text: 'Evolves from Paper Lantern. Drain.', art: { motif: 'lantern' } },
  { id: 'NGT_queen', name: 'Lantern Queen', faction: 'Night', type: 'Evolution', rarity: 'Epic', cost: 6, attack: 5, health: 6, evolvesFrom: 'NGT_keeper',
    keywords: ['Drain', 'Arrival', 'Spread'], text: 'Evolves from Lantern Keeper. Drain. Arrival: Stun the enemy creatures in this lane and adjacent lanes.',
    effects: [{ on: 'arrival', do: 'stun', target: 'opposite', spread: true }], art: { motif: 'lantern' } },
  { id: 'NGT_pontianak', name: 'Pontianak of the Banana Grove', faction: 'Night', type: 'Creature', rarity: 'Epic', cost: 4, attack: 4, health: 3,
    keywords: ['Veil', 'Arrival'], text: 'Veil. Arrival: Stun the enemy creature in this lane.', effects: [{ on: 'arrival', do: 'stun', target: 'opposite' }],
    flavor: 'Sweet frangipani on the night wind means she is near.', art: { img: 'pontianak', full: 'fa_pontianak', gold: 'fa_pontianak_gold' } },
  { id: 'NGT_bunian', name: 'Bunian Scout', faction: 'Night', type: 'Champion', rarity: 'Legendary', cost: 3, attack: 2, health: 4,
    keywords: ['Veil', 'Drain'], text: 'Veil. Drain. Level up: after dealing 6 damage.',
    levelUp: { condition: { type: 'damageDealt', amount: 6 }, to: 'NGT_bunian2' }, flavor: 'The hidden folk keep their own markets, just out of sight.', art: { motif: 'spirit' } },
  { id: 'NGT_bunian2', name: 'Bunian Warden', faction: 'Night', type: 'Champion', rarity: 'Legendary', cost: 3, attack: 4, health: 6, token: true,
    keywords: ['Veil', 'Drain', 'Pulse'], pick: 'enemyUnit', text: 'Veil. Drain. Pulse: Stun an enemy creature.',
    effects: [{ on: 'pulse', do: 'stun', target: 'pick' }], art: { motif: 'spirit' } },
  { id: 'NGT_fog', name: 'Haunting Fog', faction: 'Night', type: 'SpellQuick', rarity: 'Common', cost: 3, pick: 'enemyUnit',
    text: 'Stun an enemy creature.', effects: [{ on: 'spell', do: 'stun', target: 'pick' }], art: { motif: 'fog' } },
  { id: 'NGT_harvest', name: 'Spirit Harvest', faction: 'Night', type: 'SpellQuick', rarity: 'Epic', cost: 3, pick: 'enemyUnit',
    text: 'Deal 3 to an enemy creature. Drain 1.', effects: [{ on: 'spell', do: 'damage', target: 'pick', amount: 3 }, { on: 'spell', do: 'drain', amount: 1 }], art: { motif: 'orb' } },
  { id: 'NGT_offering', name: 'Hungry Ghost Offering', faction: 'Night', type: 'SpellSlow', rarity: 'Rare', cost: 3, pick: 'friendlyUnit',
    text: 'Destroy a friendly creature. Draw 2 cards and drain 2.', effects: [{ on: 'spell', do: 'destroy', target: 'pick' }, { on: 'spell', do: 'draw', amount: 2 }, { on: 'spell', do: 'drain', amount: 2 }], art: { motif: 'incense' } },
  { id: 'NGT_haze', name: 'Night Market Haze', faction: 'Night', type: 'Terrain', rarity: 'Rare', cost: 2, pick: 'enemyLane',
    text: "Change an enemy lane's terrain to Night Market.", effects: [{ on: 'spell', do: 'terrain', target: 'pick', terrain: 'Night Market' }], art: { motif: 'fog' } },
  { id: 'NGT_terrain', name: 'Night Market Lights', faction: 'Night', type: 'Terrain', rarity: 'Common', cost: 1, pick: 'friendlyLane',
    text: 'Change one of your lanes to Night Market.', effects: [{ on: 'spell', do: 'terrain', target: 'pick', terrain: 'Night Market' }], art: { motif: 'lantern' } },

  // ---------------- NEUTRAL ----------------
  { id: 'NEU_cat', name: 'Kopitiam Cat', faction: 'Neutral', type: 'Creature', rarity: 'Common', cost: 1, attack: 1, health: 1,
    keywords: ['Arrival'], text: 'Arrival: Draw a card.', effects: [{ on: 'arrival', do: 'draw', amount: 1 }], flavor: 'Owns the shop. Lets you sit.', art: { motif: 'cat' } },
  { id: 'NEU_bot', name: 'Delivery Bot', faction: 'Neutral', type: 'Creature', rarity: 'Common', cost: 2, attack: 2, health: 3,
    keywords: [], text: '', art: { motif: 'robot' } },
  { id: 'NEU_golem', name: 'Hawker Golem', faction: 'Neutral', type: 'Creature', rarity: 'Rare', cost: 5, attack: 5, health: 6,
    keywords: [], text: '', art: { motif: 'golem' } },
  { id: 'NEU_train', name: 'Last Train Home', faction: 'Neutral', type: 'SpellSlow', rarity: 'Common', cost: 2,
    text: 'Draw 2 cards.', effects: [{ on: 'spell', do: 'draw', amount: 2 }], art: { motif: 'train' } },
  { id: 'NEU_shelter', name: 'Rain Shelter', faction: 'Neutral', type: 'SpellQuick', rarity: 'Common', cost: 1, pick: 'friendlyUnit',
    text: 'Give a friendly creature Shield.', effects: [{ on: 'spell', do: 'shield', target: 'pick' }], art: { motif: 'umbrella' } },
  { id: 'NEU_shrine', name: 'Neon Shrine', faction: 'Neutral', type: 'Relic', rarity: 'Rare', cost: 3,
    text: "Your creature in this lane gets +1 Attack for each different faction you've played this game.", aura: { atkPerFaction: 1 }, art: { motif: 'shrine' } },
  { id: 'NEU_dragon', name: 'Island Heart Dragon', faction: 'Neutral', type: 'Creature', rarity: 'Secret', cost: 9, attack: 8, health: 8,
    keywords: ['Arrival'], text: 'Arrival: Deal 3 to all enemy creatures.', effects: [{ on: 'arrival', do: 'damage', target: 'allEnemyUnits', amount: 3 }],
    flavor: 'Some say the island itself is sleeping on its back.', art: { motif: 'dragon' } },
  { id: 'NEU_phoenix', name: 'Lantern Phoenix', faction: 'Neutral', type: 'Creature', rarity: 'Secret', cost: 6, attack: 5, health: 4,
    keywords: ['Shield', 'Overflow'], text: 'Shield. Overflow.', art: { motif: 'bird' } }
];

const CARD_DB = {};
CARD_LIST.forEach(c => {
  c.keywords = c.keywords || [];
  c.effects = c.effects || [];
  c.art = c.art || {};
  CARD_DB[c.id] = c;
});
const COLLECTIBLE = CARD_LIST.filter(c => !c.token).map(c => c.id);

/* Starter / preset decks: card id -> count (30 cards each) */
const PRESET_DECKS = [
  { id: 'P_LT', name: 'Island Legends', guardian: 'G_LEG', terrains: ['Kampung', 'Shoreline', 'Kampung', 'Shoreline'],
    cards: { LEG_runner: 2, LEG_nadim: 2, LEG_drummer: 2, LEG_keeper: 2, LEG_squire: 2, LEG_strongarm: 2, LEG_radin: 1, LEG_badang: 1, LEG_rally: 1, LEG_blessing: 2,
      TID_crab: 2, TID_swarm: 2, TID_healer: 2, TID_surge: 2, TID_hermit: 2, TID_conch: 2, TID_kusu: 1 } },
  { id: 'P_NW', name: 'Neon Jungle', guardian: 'G_WLD', terrains: ['Grid', 'Rainforest', 'Grid', 'Rainforest'],
    cards: { NEO_drone: 2, NEO_runner: 2, NEO_golem: 2, NEO_titan: 1, NEO_overclock: 2, NEO_glitch: 2, NEO_rider: 2, NEO_bit: 2, NEO_byte: 1,
      WLD_colugo: 2, WLD_boar: 2, WLD_pangolin: 2, WLD_ironscale: 2, WLD_hornbill: 2, WLD_growth: 2, WLD_monitor: 2 } },
  { id: 'P_NT', name: 'Lantern Night', guardian: 'G_NGT', terrains: ['Night Market', 'Shoreline', 'Night Market', 'Shoreline'],
    cards: { NGT_wisp: 2, NGT_imp: 2, NGT_bat: 2, NGT_shade: 2, NGT_paper: 2, NGT_keeper: 2, NGT_pontianak: 1, NGT_fog: 2, NGT_harvest: 1,
      TID_crab: 2, TID_swarm: 2, TID_healer: 2, TID_eel: 2, TID_surge: 2, TID_hermit: 2, TID_conch: 2 } },
  { id: 'P_NL', name: 'Overclocked Kampung', guardian: 'G_NEO', terrains: ['Grid', 'Kampung', 'Grid', 'Kampung'],
    cards: { NEO_drone: 2, NEO_runner: 2, NEO_golem: 2, NEO_overclock: 2, NEO_glitch: 2, NEO_firewall: 2, NEO_rider: 2, NEO_hacker: 1,
      LEG_runner: 2, LEG_nadim: 2, LEG_drummer: 2, LEG_keeper: 2, LEG_squire: 2, LEG_strongarm: 2, LEG_blessing: 2, LEG_stone: 1 } },
  { id: 'P_WN', name: 'Wild Spirits', guardian: 'G_NGT', terrains: ['Rainforest', 'Night Market', 'Rainforest', 'Night Market'],
    cards: { WLD_colugo: 2, WLD_boar: 2, WLD_otter: 2, WLD_monitor: 2, WLD_pangolin: 2, WLD_ironscale: 1, WLD_growth: 2, WLD_banyan: 1,
      NGT_wisp: 2, NGT_imp: 2, NGT_bat: 2, NGT_shade: 2, NGT_paper: 2, NGT_keeper: 2, NGT_fog: 2, NGT_offering: 2 } }
];

const SIM_EXPORTS = { CONFIG, FACTIONS, FACTION_INFO, TERRAINS, BEATS, RARITIES, RARITY_COLOR, GUARDIANS, KEYWORDS, CARD_LIST, CARD_DB, COLLECTIBLE, PRESET_DECKS };
