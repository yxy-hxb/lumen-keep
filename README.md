[![Lumen Keep on make.fun](https://make.fun/badge/best-arcade-game-20261201-2000.svg)](https://make.fun/bounty/best-arcade-game-20261201-2000)
[![Rank](https://make.fun/badge/best-arcade-game-20261201-2000/yxy-hxb/lumen-keep/rank.svg)](https://make.fun/bounty/best-arcade-game-20261201-2000)
[![Reward](https://make.fun/badge/best-arcade-game-20261201-2000/yxy-hxb/lumen-keep/reward.svg)](https://make.fun/bounty/best-arcade-game-20261201-2000)

# Lumen Keep

An original arcade game for the make.fun bounty "Make the best arcade game".
You are the keeper of a lighthouse on a dark sea. Swing the lamp's beam with
your mouse to sink the enemy ships closing in from all sides — a kill at close
range scores triple, but the lamp overheats and must cool down, and every ship
that rams the keep costs a life. Waves escalate, combos multiply the score,
and the game ends when the keep falls.

## How to play

- Move the mouse to aim the lighthouse beam; the beam fires where it points.
- Sink ships before they reach the rocks. Close-range kills score x3.
- Watch the lamp heat: an overheated lamp goes dark until it cools.
- You have 3 lives. A ship that rams the keep costs one life and the game
  tells you what hit you. Press R to restart instantly.
- Every 5th wave a DREADNOUGHT flagship sails in: slow, armoured, shedding
  drift-motes, worth 300 points and a life back when it sinks.
- Sunk wraiths and barges sometimes drop a glowing power-up orb — shine the
  beam on it to grab WIDE beam, FROST, a SHIELD that eats one ram, or DOUBLE
  score. Splitters burst into three drift-motes when they sink.
- Score is at the top, lives and heat at the corners, the wave number beside
  the score; the game-over screen shows the final score, the wave reached
  and the ships sunk.

## Run it

```sh
node serve.ts
```

Then open http://localhost:8080 in desktop Chrome. No network requests,
no build step: `game/` is plain static files, and `main.ts` hands the game
in with the vendored make.fun dossier library.
