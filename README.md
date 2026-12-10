# Longview

A collection of small personal web apps. Each one is a single folder you can open in a browser, and most can be installed to a phone's home screen.

| App | Folder | What it does |
|---|---|---|
| **Longview** | [`/`](index.html) | A simple way to eat a little healthier. Data lives in `foods.json`, `drinks.json`, `recipes.json`, `exercises.json`, `tips.json`. |
| **Farelog** | [`Farelog/`](Farelog/) | Private-hire order tracker: add Grab/TADA route screenshots and see timing, location and fare patterns. |
| **Home Time** | [`Hometime/`](Hometime/) | Clock in, see when you can go home, and track pay, CPF and leave. |
| **Stackt** | [`Stackt/`](Stackt/) | Personal library of books, LPs, music and photos, plus a wishlist with savings. |
| **Redline** | [`redline/`](redline/) | Bike dashboard: range, service countdowns, renewals and auto-logged rides. |
| **Slice** | [`slice/`](slice/) | Personal spending tracker with optional Cloudflare sync — see [`slice/SETUP.md`](slice/SETUP.md). |
| **Wishlist Planner** | [`wishlist/`](wishlist/) | Works out what to buy and when from your monthly savings, shows what each new want pushes back, and times buys around sales. Saves stay on the device; use Tune → Export backup. The planner logic is a separate pure-function block (for a later merge into Slice); open `wishlist/?test` to see its self-checks. |
| **Spore** | [`spore/`](spore/) | Spore (v10). |
| **Lineworks** | [`lineworks/`](lineworks/) | Transit tycoon: roads, railways, airports, freight, businesses and tenders against a rival. Ready-made Singapore and Malaysia maps. Saves stay on the device; use Company → Backup and restore. Edit `game.html`, then run `./build.sh` to rebuild `index.html`. |
| **Count & Call** | [`countcall/`](countcall/) | Blackjack and Texas Hold'em trainer: basic strategy, Hi-Lo card counting, outs, the rule of 2 and 4 and pot odds, with a guided tutor. Play chips only. Open `countcall/` and use Settings → Run self-tests to check the engines. |
| **Neon Lanes** | [`neonlanes/`](neonlanes/) | Card battler in neon Singapore: four lanes, folklore heroes, blind boxes (play coins only), campaign, AI and pass-and-play. Edit `src/`, then run `node tools/build.js`. |

Older versions are kept in git history rather than as copies in the repo — use `git log` or tags to find them.
