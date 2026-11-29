[![make.fun · best-physics-sandbox-game-20261129-0300](https://make.fun/badge/best-physics-sandbox-game-20261129-0300.svg)](https://make.fun/bounty/best-physics-sandbox-game-20261129-0300?utm_source=github&utm_medium=readme&utm_campaign=best-physics-sandbox-game-20261129-0300)
[![rank](https://make.fun/badge/best-physics-sandbox-game-20261129-0300/linzc66/physics-sandbox-game/rank.svg)](https://make.fun/bounty/best-physics-sandbox-game-20261129-0300/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-physics-sandbox-game-20261129-0300)
[![reward](https://make.fun/badge/best-physics-sandbox-game-20261129-0300/linzc66/physics-sandbox-game/reward.svg)](https://make.fun/bounty/best-physics-sandbox-game-20261129-0300?utm_source=github&utm_medium=readme&utm_campaign=best-physics-sandbox-game-20261129-0300)

# Tumbleworks — Physics Sandbox

A complete physics sandbox game that plays offline in a desktop browser from
its own files. Build structures out of wood, steel, rubber, glass and stone,
then knock them down.

## How to play

Serve the game and open it in a desktop browser:

```
node serve.ts
```

Then open http://localhost:8080.

- **Tools (keys 1–0):** Grab, Ball, Box, Plank, Wheel, Bouncy, Heavy, Bomb,
  Wind, Erase. Click the scene to drop a part; drag a part to throw it.
- **Build presets (T / B / D / C):** Tower, Bridge, Dominoes, Cart. Pick one,
  then click the scene to stamp it in.
- **Gravity:** Earth, Moon or Zero-G.
- **Challenge:** build a tower that reaches the red SKY LINE and holds it for
  a second — confetti and a banner when you make it. Your best height is
  remembered in the browser.
- **Pause (P), Clear, Demo** rebuild the opening scene. Sound can be muted.

## How it works

- `game/src/physics.js` — a small 2D rigid-body engine written for this game:
  circles and rotated boxes, SAT collision, sequential impulses with
  friction and restitution, sleeping bodies for stable stacks.
- `game/src/world.js` — bodies, spawning, presets, particles, explosions and
  the sky-line challenge.
- `game/src/input.js` — pointer drag with a spring, flick to throw, wind
  gusts, keyboard shortcuts.
- `game/src/render.js` — canvas renderer: sky, clouds, hills, ground,
  material textures, shadows, particles, banners.
- `game/src/shots.js` — the staged screenshot scenes (`?shot=`), played
  forward with the real physics from a fixed seed.
- `game/src/main.js` — boot, the fixed-step loop, toolbar and HUD wiring.

No libraries, no network requests, no build step. Screenshots in
`screenshots/` are real renders of the game's own code.

## Entry

Built for the make.fun bounty
[Make the best physics sandbox game](https://make.fun/bounty/best-physics-sandbox-game-20261129-0300).
`main.ts` hands the game in: it copies `game/` and `screenshots/` to
`/output` and writes `dossier.json` with the vendored make.fun library.

## License

MIT — see [LICENSE](LICENSE).
