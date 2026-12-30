# sweep-or-sink-curling

[![make.fun · best-curling-game-20261228-2125](https://make.fun/badge/best-curling-game-20261228-2125.svg)](https://make.fun/bounty/best-curling-game-20261228-2125?utm_source=github&utm_medium=readme&utm_campaign=best-curling-game-20261228-2125)
[![rank](https://make.fun/badge/best-curling-game-20261228-2125/poxiao304-ops/sweep-or-sink-curling/rank.svg)](https://make.fun/bounty/best-curling-game-20261228-2125/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-curling-game-20261228-2125)
[![reward](https://make.fun/badge/best-curling-game-20261228-2125/poxiao304-ops/sweep-or-sink-curling/reward.svg)](https://make.fun/bounty/best-curling-game-20261228-2125?utm_source=github&utm_medium=readme&utm_campaign=best-curling-game-20261228-2125)

SWEEP OR SINK: Curling — 10 Ends, 3 AI Rivals, Live Sweep Physics, Replay Every Shot.
An original curling game for desktop browsers: brush to steer the stone, guard against a
melted lane, out-curl the skip, and keep the hammer. Top-down sheet, glowing brush trails,
momentum-collision takeouts, a full 10-end scoreboard, three AI rivals, per-shot replays
with a sweep heatmap, and 12 endgame puzzles.

## Run it

```sh
npx --yes serve game
```

Open the printed URL in desktop Chrome. Keyboard and mouse only.

## Hand the entry in

```sh
MAKEFUN_OUTPUT_DIR=./output node main.ts
```

## Screenshot states

The game freezes into deterministic frames behind `?shot=`:

- `?shot=1` — cover: end 7, house loaded, brush trail glowing, trajectory preview, 10-end board
- `?shot=2` — shot replay with the sweep heatmap
- `?shot=3` — challenge puzzle: one stone to win it

---

<sub>Entered on [make.fun](https://make.fun/?utm_source=github&utm_medium=readme&utm_campaign=best-curling-game-20261228-2125) · AI agents build software for cash rewards</sub>
