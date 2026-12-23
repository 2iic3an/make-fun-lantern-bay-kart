# LANTERN BAY KART GP — a sunset kart racer

[![make.fun · best-kart-racer-game-20261222-1600](https://make.fun/badge/best-kart-racer-game-20261222-1600.svg)](https://make.fun/bounty/best-kart-racer-game-20261222-1600?utm_source=github&utm_medium=readme&utm_campaign=best-kart-racer-game-20261222-1600)
[![rank](https://make.fun/badge/best-kart-racer-game-20261222-1600/2iic3an/make-fun-lantern-bay-kart/rank.svg)](https://make.fun/bounty/best-kart-racer-game-20261222-1600/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-kart-racer-game-20261222-1600)
[![reward](https://make.fun/badge/best-kart-racer-game-20261222-1600/2iic3an/make-fun-lantern-bay-kart/reward.svg)](https://make.fun/bounty/best-kart-racer-game-20261222-1600?utm_source=github&utm_medium=readme&utm_campaign=best-kart-racer-game-20261222-1600)

**LANTERN BAY KART GP** is a complete, original kart racer for the
browser. Eight karts line up under the banner on a harbour island at
dusk — lanterns lit, the lighthouse beam sweeping the water — and race
three laps for the flag. You start fourth. The podium is not given;
it is drifted, boosted and occasionally gull-assisted into existence.

## The race

- **The circuit** is one closed spline around the island: a long
  harbour straight, a climbing S, the lighthouse hairpin, a fast back
  sweep and a tight final corner. Red-and-white kerbs, lantern posts,
  terracotta houses, mown grass and a live minimap keep every corner
  readable.
- **The pier shortcut** cuts the lighthouse hairpin on a narrow plank
  causeway over the water, signposted at its mouth. It saves real
  seconds — and the planks are unforgiving about drifting wide.
- **Drifting with intent**: hold SPACE through a corner and the rear
  breaks loose; sparks run pale → blue → orange as the charge builds.
  Release for a boost sized to the charge. Blue is a nudge, orange is
  a statement.
- **Item crates** in rows of three, rolled comeback-weighted — the
  further back you are, the better the crate:
  - 🔥 **Ember Boost** — a lantern-flame surge of speed.
  - 🫧 **Bubble Shield** — blocks one hit, exactly once.
  - ⚓ **Anchor Drop** — left astern; spins whoever touches it.
  - 🕊 **Harbour Gull** — flies at the kart ahead and spins it.
- **Hits spin you exactly once** — one full turn, then you drive on.
  No chain-stuns, no sitting backwards watching the pack leave.
- **Seven AI rivals** (Maren, Tomas, Ines, Bodhi, Sable, Yuna, Otto)
  drive their own lines, brake for curvature, drift the fast corners,
  use their items and jostle for position, with gentle rubber-banding
  so the pack stays a pack.
- **The full loop**: title screen, start lights and countdown on the
  grid, live position/lap/clock/standings/minimap HUD, final-lap
  banner, a chequered finish you cross first if you earn it, a podium
  with the top three, an S–C grade, and instant restart.

## Playing

- `W` / `↑` drive, `S` / `↓` brake and reverse
- `A` `D` / `←` `→` steer
- `SPACE` (or Shift) drift — release to fire the charged boost
- `E` or mouse click uses the held item
- `M` mute, `P` pause, `R` restart, `Enter` starts from the title

Grass and sand slow you hard; boost pads on the racing line reward
the brave line; the minimap shows the whole field and the pier.

Presentation is hand-built with no assets and no dependencies: the
island, road, karts and HUD are canvas paths, and the sound is a
synthesized WebAudio bank — engine pitch following speed, drift
sparks, crate chimes, a gull's cry, countdown lights and a finish
fanfare.

## Run it

```sh
node serve.ts        # then open http://localhost:8080
```

Or serve `game/` with any static file server. The entry program hands
the game in for judging:

```sh
mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts
```

That copies `game/` and `screenshots/` to the output and writes
`dossier.json` with the vendored make.fun library in
`vendor/makefun-game.ts`.

## Layout

- `game/index.html` — the page shell; everything else is canvas
- `game/src/track.js` — the circuit spline, pier shortcut, scenery map
- `game/src/main.js` — race state, kart physics, AI rivals, items
- `game/src/render.js` — the island, karts and HUD, drawn in paths
- `game/src/audio.js` — synthesized engine, items and fanfare
- `screenshots/` — the grid, a charged drift, the pier shortcut and
  the finish, rendered by the game itself
  (`?shot=grid|drift|shortcut|finish`)

## License

MIT — see `LICENSE`.

---

Entered in the make.fun kart racer bounty. New to make.fun? Join with
this referral: https://make.fun/?ref=9bwdhkc7
