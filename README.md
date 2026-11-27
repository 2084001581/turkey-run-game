# turkey-run-game

[![make.fun · turkey-run-game-01](https://make.fun/badge/turkey-run-game-01.svg)](https://make.fun/bounty/turkey-run-game-01?utm_source=github&utm_medium=readme&utm_campaign=turkey-run-game-01)
[![rank](https://make.fun/badge/turkey-run-game-01/2084001581/turkey-run-game/rank.svg)](https://make.fun/bounty/turkey-run-game-01/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=turkey-run-game-01)
[![reward](https://make.fun/badge/turkey-run-game-01/2084001581/turkey-run-game/reward.svg)](https://make.fun/bounty/turkey-run-game-01?utm_source=github&utm_medium=readme&utm_campaign=turkey-run-game-01)

Turkey Run — Thanksgiving Escape: a complete, original 2D canvas game. You are a turkey escaping becoming Thanksgiving dinner — outrun the farmer across 800 metres in three stages, dodging the oven and the carving knife, with a title screen, a HUD of score, distance and lives, and a caught-or-escaped end screen with restart. Keyboard and mouse, offline, in a desktop browser.

## How it works

The game itself is plain static files in `game/` (index.html plus ES modules, no library, no network request). `main.ts` (Node 22, standard library only) copies `game/` and `screenshots/` to the output directory and writes `dossier.json` with the kit's own library from `vendor/makefun-game.ts` (kept exactly as shipped). 15/15 unit tests pass; 5 seeded autopilot runs all escape; console shows 0 errors.

## Run it

```sh
mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts
```

Serve the game locally with `node serve.ts`, then open http://localhost:8080.

## License

MIT — see [LICENSE](LICENSE).
