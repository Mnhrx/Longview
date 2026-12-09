# Count & Call

A blackjack counting and Texas Hold'em odds trainer. The whole app is one file, `index.html`, with no build step and no dependencies. Chips are play money only.

## Run it

- **Quickest:** open `index.html` in a browser.
- **Recommended:** serve the folder so the service worker and Add to Home Screen work:
  ```
  npx serve .
  ```
  Then open the URL it prints. On iPhone, open it in Safari, tap Share, then **Add to Home Screen**.

## Deploy to GitHub Pages

1. Put `index.html` and `sw.js` at the root of a repository.
2. Go to **Settings → Pages**, choose **Deploy from a branch**, then pick `main` and `/ (root)`.
3. Open `https://<user>.github.io/<repo>/`. After the first load it works offline.

`sw.js` is optional. Without it the app still works, but iOS won't open it with no network connection.

## Self-tests

Go to **Settings → Developer → Self-tests → Run all**. There are 12 suites:

- A shuffled shoe always counts to 0 under Hi-Lo.
- Hand totals, including soft hands and several Aces.
- **All 360 basic-strategy cells**, checked against a separately typed copy of the published 4–8 deck S17/DAS chart, both with and without doubling allowed (720 checks).
- Illustrious 18 index plays.
- True-count rounding.
- Poker evaluator: kickers, wheel, ties, three pairs, two sets of trips.
- The outs calculator gives the standard counts: flush draw 9, open-ender 8, gutshot 4, two overcards 6, set 7, combo draw 15.
- Pot odds and the rule of 2 and 4.
- Side pots with three all-ins plus a folded player.
- A seeded shuffle replays the same shoe.
- Storage falls back to memory when localStorage is unavailable.
- Old saves migrate to the current format.

**Seed mode** (Settings → Developer) makes every shoe after a reset identical, so you can replay a session.

## Code map (inside `index.html`)

`CONFIG` (strategy tables, Illustrious 18, spreads and AI styles, all stored as data) → `STATE` → `STORAGE` → `CARDS/DECK` → `UI/RENDER` (sound synth, particles, router, sheets) → `TUTOR` (questions, stats, mistake deck) → `BLACKJACK ENGINE` and table → `POKER ENGINE` (7-card evaluator, Monte Carlo equity in an inline Web Worker, side pots, AI) and table → curriculum, drills, screens → `TESTS` → boot.
