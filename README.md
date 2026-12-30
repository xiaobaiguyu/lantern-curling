# LANTERN CURLING

[![make.fun · best-curling-game-20261228-2125](https://make.fun/badge/best-curling-game-20261228-2125.svg)](https://make.fun/bounty/best-curling-game-20261228-2125?utm_source=github&utm_medium=readme&utm_campaign=best-curling-game-20261228-2125)
[![rank](https://make.fun/badge/best-curling-game-20261228-2125/xiaobaiguyu/lantern-curling/rank.svg)](https://make.fun/bounty/best-curling-game-20261228-2125/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-curling-game-20261228-2125)
[![reward](https://make.fun/badge/best-curling-game-20261228-2125/xiaobaiguyu/lantern-curling/reward.svg)](https://make.fun/bounty/best-curling-game-20261228-2125?utm_source=github&utm_medium=readme&utm_campaign=best-curling-game-20261228-2125)

**Paper lanterns over the ice. One button. Glacier Blue is already counting.**

A complete curling match in a single top-down sheet: aim the bending
line, charge your weight, release, then sweep your stone home while
the brush kicks up ice sparkles. Glacier Blue's skip reads the house —
takeouts when you're counting, guards when protecting a lead, draws
around your shot stone. It runs offline in a desktop browser from
static files — no build step, no libraries, no network requests, every
sound synthesised with WebAudio.

## The match

- **4 ends, 6 stones a side** — closest stone to the button scores,
  one point per stone closer than the opponent's best.
- **The hammer** — last stone of the end. Score and the hammer passes
  to the other side; blank an end and it stays. Tied after 4? Extra end.
- **Real ice** — friction, late curl that bends harder as the stone
  slows, granite collisions that transfer momentum, hog-line and
  back-line rules. The dotted preview shows the line your throw will
  actually bend along.
- **Sweeping** — brushed ice is faster and straighter. Sweep energy is
  limited, so spend it where it changes the shot.

## How to play

- **Mouse** aims · **hold mouse / Space** charges weight · **release** throws
- **A / D** choose the curl · **← →** nudge the line
- **Hold Space / mouse** while your stone slides to sweep
- **R** restart · **M** mute

The green zone on the weight meter is draw weight to the button.
Heavier is a takeout; lighter is a guard — or a hogged stone.

## Run it

```sh
node serve.ts          # http://localhost:8080
```

Screenshot scenes: `?shot=cover|aim|house|win`.

## Layout

- `game/index.html` — the page; everything it loads lives under `game/`
- `game/styles.css` — the page shell around the rink canvas
- `game/src/stone-physics.js` — ice, curl, collisions, scoring (pure, testable)
- `game/src/match-state.js` — ends, hammer, throw order, scoreboard
- `game/src/ai-skip.js` — Glacier Blue's skip: reads the house, solves throws
- `game/src/sheet-renderer.js` — lantern rink, house, stones, brush and trail
- `game/src/hud-overlay.js` — scoreboard, hammer, weight meter, prompts
- `game/src/input-controller.js` — keyboard and mouse, both first-class
- `game/src/audio-synth.js` — rumble, clacks and chimes, all synthesised
- `game/src/main.js` — the match loop and the screenshot scenes
- `main.ts` — hands the game in: copies `game/` and `screenshots/` to
  `/output` and writes `dossier.json` with the vendored make.fun library
