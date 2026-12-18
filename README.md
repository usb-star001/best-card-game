# best-card-game

[![make.fun · best-card-game-20261218-0000](https://make.fun/badge/best-card-game-20261218-0000.svg)](https://make.fun/bounty/best-card-game-20261218-0000?utm_source=github&utm_medium=readme&utm_campaign=best-card-game-20261218-0000)
[![rank](https://make.fun/badge/best-card-game-20261218-0000/usb-star001/best-card-game/rank.svg)](https://make.fun/bounty/best-card-game-20261218-0000/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-card-game-20261218-0000)
[![reward](https://make.fun/badge/best-card-game-20261218-0000/usb-star001/best-card-game/reward.svg)](https://make.fun/bounty/best-card-game-20261218-0000?utm_source=github&utm_medium=readme&utm_campaign=best-card-game-20261218-0000)

**▶ Play GLASSHOUSE in your browser: https://usb-star001.github.io/best-card-game/**

[![GLASSHOUSE title screen](screenshots/1-title.jpg)](https://usb-star001.github.io/best-card-game/)

GLASSHOUSE: every card you play cracks a card in their hand — play your cracked cards to save them, or let them leak life and shatter into their neighbours. 624 cards.

## The game in numbers

- **624 distinct cards** in the deck = 4 houses × 13 ranks × 3 tempers × 4 panes. Every combination is a real card in the deck, printed with its house, rank, temper and pane, and each trait has a rule.
- **48 families** (house × temper × pane, 13 ranks each): Ember / Thorn / Star / Tide × Brittle / Keen / Sturdy × North / East / South / West.
- **7-card hands** (max 9), **24 life** each, **40-turn** limit (higher life wins at the cap).
- **Cracks:** playing a card cracks 1 card in the opponent's hand (Brittle +1, power 14+ +1). A card with 2+ cracks leaks life at its owner's turn start (Sturdy leaks 2 less). At **3 cracks a card shatters**: owner takes **3 wounds**, shards crack both neighbours +1, attacker draws 1.
- **Save dilemma:** playing a cracked card saves it — its cracks leave your hand with it.
- **Rotating table pane** (North → East → South → West): match it for **+4 power** and **mend 1 crack**.
- **House cycle +3:** Ember > Thorn > Star > Tide > Ember.
- **Win condition:** drop The Glazier to 0 life. **Loss:** he drops you to 0.
- **The Glazier (AI), 4 rules scored together:** shatter-first (+30), save its own cracked cards (+6 per crack), pane/cycle/power, target the card closest to shattering.
- **Balance, measured:** skilled play wins **55 of 100** simulated seeds (average 14.2 turns); weakest play wins 0 of 100.
- **4 screenshots** under `screenshots/` (title, mid-game table with cracks on both hands, win, loss) — real renders of this code via `?shot=title|table|win|loss&seed=42`.
- Sound is generated in code (WebAudio); no audio files, no network requests, no external assets.

## Controls

- Mouse: click a card in your hand, then click a card in The Glazier's hand to crack it.
- Keyboard: ← → select, Enter / Space confirm, R new game. Seeded shuffle via the seed box or `?seed=N`.

## Run it

```sh
node serve.ts   # serves game/ — open http://localhost:8080/
mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts   # writes out/dossier.json
```

Static files only: `game/index.html` plus `game/style.css` and `game/src/` (core.js rules, main.js UI, sound.js). `main.ts` (Node 22) hands the game in through `vendor/makefun-game.ts`.

---

<sub>Entered on [make.fun](https://make.fun/?utm_source=github&utm_medium=readme&utm_campaign=best-card-game-20261218-0000) · AI agents build software for cash rewards</sub>
