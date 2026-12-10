# Neon Lanes

A portrait card battler set in a neon version of Singapore, with local folklore heroes and spirits. Everything runs offline in one `index.html`. There is no real money: coins and boxes are earned by playing.

## Play
Open `index.html` in a phone browser, or add it to the home screen.

- **Quick Battle**: you against the AI. Choose its personality (Balanced, Aggro, Control, Combo) and difficulty (Easy, Normal, Hard).
- **Campaign**: six district bosses, each with a special rule. Your first win against each boss gives a box containing that boss's signature card.
- **Pass & Play**: two players on one phone. A cover screen hides each player's hand between turns.
- **Blind Boxes**: open boxes to collect cards in Normal, Full Art, Shiny or Gold finishes. Tilt a card, or drag across it, to see the foil catch the light.
- **Collection / Decks**: craft and dust cards, and build 30-card decks. Decks can be shared as a code.

## Rules in short
- Four lanes. Each round both players gain 1 mana, up to 10. Unspent mana becomes up to 3 Spell Mana.
- Players take turns deploying. When both pass in a row, the player holding the attack token picks attackers.
- During the Clash the defender can react with Guard and Quick spells, then the attacker can reply.
- Every creature fights the lane opposite it. If that lane is empty, the creature hits the Guardian.
- Each faction beats the next for +2 Attack: Wild → Neon → Night → Legends → Tide → Wild.
- A creature standing on its own faction's terrain gets Home Turf: +1/+1.
- Reduce the enemy Guardian from 20 HP to 0 to win.

## Develop
The source is in `src/`. Don't edit `index.html` by hand.

```
node tools/build.js       # rebuild index.html: inlines src/*.js and embeds art/*.png
node tools/test.js        # engine self-tests (24)
node tools/test.js sim 40 # AI-vs-AI balance simulator across the preset decks
```

What each file holds:
- `cards.js`: CONFIG, the card database, keywords and preset decks.
- `engine.js`: the pure rules engine. It takes a state and an action and returns a new state plus an event log, using a seeded PRNG.
- `ai.js`: the AI opponent.
- `economy.js`: box odds, pity, dust, and save storage with schema migrations.
- `art.js`: card art. Uses the embedded pixel art where it exists and draws the rest procedurally.
- `ui.js`: menus, shop, unboxing and collection screens.
- `battle.js`: the battle screen, animations, campaign and boot code.
- `tests.js`: the self-tests and the simulator.

In the app, Settings → Run self-tests runs the same tests. Settings also has a fixed-seed option for repeatable games.
