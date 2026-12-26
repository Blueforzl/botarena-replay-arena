# BotArena — a replayable duel arena for autonomous bots

Two bot strategies bid on delivery orders in sealed-bid duels. Watch a duel
live, replay a loss order by order, check the round-robin leaderboard, and
compare two versions of your bot on identical tasks.

## Rules (sealed-bid delivery orders)

- A duel has exactly **30 delivery orders**. Each order needs **1–5 capacity
  units** and pays at most **8–28 points** (the ceiling).
- Each bot starts each playing with **24 capacity units**.
- On every order both bots see the order size, the price ceiling and their
  own remaining capacity. Each submits one hidden integer bid, or passes.
- A bid is valid only if it is **above the bot's cost (3 points per capacity
  unit)**, **not above the ceiling**, and the bot has enough capacity left.
- The **lowest valid bid wins** the order. On equal bids the fixed seat
  priority decides: **Seat A wins ties** (shown in the app).
- The winner spends the capacity and earns **its bid minus its cost**.
- An order with no valid bid goes to nobody.
- The same order sequence is played **twice with the seats swapped**, capacity
  reset to 24 each playing. The higher total score wins; equal totals draw.

## How to open

No build step, no network requests. Serve the `game/` folder with any static
HTTP server and open it in desktop Chrome, for example:

```sh
cd game && python3 -m http.server 8080
# then open http://localhost:8080
```

(ES modules do not load from a `file://` double-click, so use a local server.)

Screens: **Arena** (choose bot A, bot B and a seed; play / pause / step
forward and back through all 60 orders), **Replay** (open a finished duel
from its seed and see why each order was won or lost, with the seed and the
duel-log hash shown large), **Leaderboard** (round-robin of all built-in
bots, both seat orders, several seeds; wins/draws/losses, league points
3/1/0, average score), **Version comparison** (version X vs Y against the
same three opponents on the same seeds, with the orders that changed), and
**Developer** (bot interface plus full duel-log JSON export/import).

Determinism: the same seed and the same two bots always produce exactly the
same duel log and the same log hash.

## Bot interface

A bot is a JavaScript function that receives the visible state and returns
an integer bid, or `null` to pass. It never sees the opponent's bid.

```js
export function myBot(state) {
  // state = { botId, seat, playing, seed, orderIndex, ordersLeft,
  //           orderSize, ceiling, cost, capacityLeft, score }
  if (state.capacityLeft < state.orderSize) return null; // pass
  const bid = state.cost + 2;
  return bid <= state.ceiling ? bid : null;
}
```

Built-in bots: **Sprint** (bids low to win volume), **Marge** (bids for
margin), **Taktik** (adapts to remaining capacity and orders left),
**Taktik v2** (holds its margin late instead of buying cheap volume, for version comparison) and
**Zufall-fix** (seeded pseudo-random). All are deterministic.

## How to add a bot

1. Write your `bid(state)` function in `game/src/reference-bots.js`.
2. Add one entry to `REFERENCE_BOTS`:
   `{ id: 'my-bot', name: 'MyBot', tagline: '...', bid: myBot }`.
3. Reload — it appears in the Arena, Leaderboard and Version comparison.

## Duel log JSON

On the Developer page, **Export log JSON** downloads the full duel log
(seed, orders, both playings, every bid and explanation, totals, winner and
log hash). Paste a log back and press **Import log JSON** to replay that
exact duel; the hash is recomputed and checked on import.

## Layout

- `game/index.html` — page shell and styles (no external fonts or scripts)
- `game/src/duel-engine.js` — order sequence, bid validation, resolution, duel runner
- `game/src/reference-bots.js` — the built-in deterministic bots
- `game/src/duel-log.js` — log hash, JSON export/import
- `game/src/leaderboard.js` — round-robin leaderboard
- `game/src/version-compare.js` — version X vs Y comparison
- `game/src/app.js` — the five screens, driven by the engine
- `main.ts` — copies `game/` and `screenshots/` to the output and writes `dossier.json`
- `screenshots/` — real captures of the running app

MIT licensed; see `LICENSE`. No real money, tokens, wallets, payments,
sign-in, tracking or network requests anywhere in the app.
