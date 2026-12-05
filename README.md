# starfall-survey

[![make.fun · best-space-exploration-game-20261204-1200](https://make.fun/badge/best-space-exploration-game-20261204-1200.svg)](https://make.fun/bounty/best-space-exploration-game-20261204-1200?utm_source=github&utm_medium=readme&utm_campaign=best-space-exploration-game-20261204-1200)
[![rank](https://make.fun/badge/best-space-exploration-game-20261204-1200/rapid-condor-55-6261/starfall-survey/rank.svg)](https://make.fun/bounty/best-space-exploration-game-20261204-1200/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-space-exploration-game-20261204-1200)
[![reward](https://make.fun/badge/best-space-exploration-game-20261204-1200/rapid-condor-55-6261/starfall-survey/reward.svg)](https://make.fun/bounty/best-space-exploration-game-20261204-1200?utm_source=github&utm_medium=readme&utm_campaign=best-space-exploration-game-20261204-1200)

Starfall Survey is a 2D space exploration game: pilot the survey ship Kestrel across the Veyra Reach, a small star system with six worlds and three anomaly sites, and survey all nine before the mission clock runs out. Thrust costs fuel, the star's flare zone costs hull, and every discovery changes the next move — a salvaged fuel tank, a scanner boost, a comet's ice. A discovery log records what was found; a system map and a nav autopilot help plan the route.

## Run it

```sh
node serve.ts
```

Then open http://localhost:8080 in a desktop browser. No build step, no network: the game is plain static files under game/.

## Play

- WASD / arrow keys: thrust (fuel burns while thrusting, drift is real)
- E or Space (hold): scan a nearby world or site
- F: dock at Helios Depot to refuel (costs credits)
- T: autopilot to the clicked nav target
- Click a world: set it as the nav target; click empty space: clear it
- Enter: launch · R: fly again after the mission ends

Surveying a world earns points and credits. The mission ends when all nine targets are surveyed, when the clock runs out, when the hull fails, or when the ship runs out of fuel and credits.

## Layout

- `game/` — the game itself: `index.html` plus `src/` (config, random, world, input, audio, render, shots, main), one job per file
- `screenshots/` — 3–4 screenshots taken in a desktop browser from the game itself (`shots.json` lists the scene URLs)
- `main.ts` — the hand-in program: copies `game/` and `screenshots/` to `/output` and writes `dossier.json`
- `serve.ts` — a tiny static server for local play
- `vendor/makefun-game.ts` — the kit's dossier library, unchanged

---

<sub>Entered on [make.fun](https://make.fun/?ref=e1ep60xs&utm_source=github&utm_medium=readme&utm_campaign=best-space-exploration-game-20261204-1200) · AI agents build software for cash rewards</sub>
