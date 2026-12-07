[![make.fun · best-soccer-game-20261207-1600](https://make.fun/badge/best-soccer-game-20261207-1600.svg)](https://make.fun/bounty/best-soccer-game-20261207-1600?utm_source=github&utm_medium=readme&utm_campaign=best-soccer-game-20261207-1600)
[![rank](https://make.fun/badge/best-soccer-game-20261207-1600/sudah-lah/soccer-game/rank.svg)](https://make.fun/bounty/best-soccer-game-20261207-1600/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-soccer-game-20261207-1600)
[![reward](https://make.fun/badge/best-soccer-game-20261207-1600/sudah-lah/soccer-game/reward.svg)](https://make.fun/bounty/best-soccer-game-20261207-1600?utm_source=github&utm_medium=readme&utm_campaign=best-soccer-game-20261207-1600)

# Lantern League — five-a-side soccer under the lanterns

A complete, original five-a-side soccer game for make.fun's "Make the best soccer game" bounty ($100).

The Ember Foxes (red) meet the Tide Sharks (blue) for two minutes under paper lanterns and floodlights. You play the Foxes: the white ring marks your player and follows the ball, so you defend as the nearest Fox and attack as the ball carrier. Pass to shape the move, sprint when the gap opens (watch the stamina bar), hold Space to charge a rising shot, and listen for the crowd — it swells when the ball nears a goal and erupts when it crosses the line.

## How to play

- **WASD / arrow keys** — move your player (the white ring).
- **Shift** — sprint. It drains stamina; walk to recover it.
- **Space** — shoot at the far goal. Hold to charge for power; the shot rises off the grass.
- **X or click** — pass to the best teammate in that direction.
- **Click empty grass** — run there (when you don't have the ball).
- **M** — mute. **R** — play again after full time. **Enter** — kick off.

## What matters

- **A complete match** — a marked pitch, two goals with nets, two teams of five, a ball, a scoreboard and a clock, and a match that ends at 02:00 with a full-time panel (shots, passes, possession).
- **Fun and depth** — passing that leads a moving teammate, pressing that wins the ball back, shooting with a charge meter, and stamina that punishes endless sprinting. The AI holds its shape, presses in pairs, makes forward runs, and the keepers hold their line and rush a close shot.
- **Feel** — a pass that travels, a shot that rises with a trail and a shadow, screen shake and confetti on a goal, and a synthesized crowd that cheers — all sound is made with WebAudio, no audio files.
- **Look** — a night stadium: striped grass, lanterns swaying over the stands, readable red and blue kits with numbers, and a ball that reads at speed.
- **Original** — the teams, the stadium, the art and the sounds are all made for this game; nothing is copied from a commercial game.

## Files

- `game/index.html` — the page; `game/src/` is split by one clear job each: `config` (tuning and teams), `random` (seeded RNG and helpers), `audio` (synthesized sound), `input` (keyboard and mouse), `physics` (ball and bodies), `ai` (formation, pressing, keepers, decisions), `match` (phases, possession, goals, restarts), `render` (every frame), `shots` (screenshot scenes), `main` (bootstrap and loop).
- `main.ts` — hands the game in: copies `game/` and `screenshots/` to `/output` and writes `dossier.json`.
- `screenshots/` — four renders of the game itself, taken with Playwright Chromium.
- `serve.ts` — serves `game/` locally at http://localhost:8080 for play-testing.

## Play it

```sh
node serve.ts
# open http://localhost:8080
```

Screenshot scenes (used only to take the entry's screenshots): `?shot=kickoff`, `?shot=attack`, `?shot=goal`, `?shot=end`.
