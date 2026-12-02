// Lumen Keep — the screenshot scenes behind ?shot=start|play|end. Each one
// plays the real rules forward from a fresh world for a fixed number of
// steps, steered by a simple autopilot, so the frame is what a short game
// really looks like and the same seed always gives the same frame.
(function (global) {
  'use strict';

  var CFG = global.LUMEN_CONFIG;
  var R = global.LUMEN_RANDOM;
  var STEP = CFG.STEP;

  var START_SECONDS = 6;
  var PLAY_SECONDS = 180;
  var PLAY_MIN_SECONDS = 12;  // never freeze the play scene before this
  var PLAY_MIN_VISIBLE = 8;   // ... or until this many ships are on screen
  var PLAY_MIN_SCORE = 300;
  var END_LIMIT_SECONDS = 600;
  var BOSS_LIMIT_SECONDS = 600; // reach wave 5 and catch the flagship mid-fight

  /**
   * Pick the ship to aim at: the one closest to the keep is the most
   * dangerous, so a good pilot always covers it first. A sloppy pilot
   * (end scene) picks any ship at random and is often late.
   */
  function pickTarget(state, sloppy, random) {
    var best = null;
    var bestScore = Infinity;
    for (var i = 0; i < state.enemies.length; i += 1) {
      var e = state.enemies[i];
      if (e.kind === 'crate') continue;
      var d = R.distance(e.x, e.y, CFG.KEEP_X, CFG.KEEP_Y);
      var score = sloppy ? random.next() * 1000 : d;
      if (score < bestScore) { bestScore = score; best = e; }
    }
    return best;
  }

  /** Aim at the target and light the lamp while a ship is in the wedge. */
  function autopilot(state, random, sloppy) {
    var target = pickTarget(state, sloppy, random);
    var ox = CFG.KEEP_X;
    var oy = CFG.BEAM_ORIGIN_Y + 14;
    if (!target) return { aim: -Math.PI / 2, fire: false };
    var aim = Math.atan2(target.y - oy, target.x - ox);
    // A sloppy pilot still sinks ships — it just aims late, fires in
    // bursts and cooks the lamp — so the end scene shows a real score.
    if (sloppy) aim += random.range(-0.18, 0.18);
    var spread = Math.abs(R.angleDelta(state.beamAngle, aim));
    var fire = spread < CFG.BEAM_HALF_ANGLE * 2.2;
    if (sloppy) fire = fire && random.next() < 0.8;
    if (state.heat > 82 && !sloppy) fire = false;
    if (sloppy && state.heat > 95) fire = false;
    return { aim: aim, fire: fire };
  }

  /**
   * A lazy pilot for the play scene: it lets the sea fill up before it
   * sinks ships, so the frozen frame shows a busy night, not a lull.
   */
  function lazyPilot(state, random) {
    var pilot = autopilot(state, random, false);
    if (pilot.fire && random.next() < 0.35) pilot.fire = false;
    if (state.heat > 60) pilot.fire = false;
    return pilot;
  }

  /**
   * A careful pilot for the boss scene: it covers the ship that will ram
   * soonest, and only chases a coolant crate when the lamp is nearly
   * cooked and the crate is close — abandoning the defence for a far
   * crate is how a run ends. It lives to see the fifth wave.
   */
  function threatPilot(state, random) {
    var ox = CFG.KEEP_X;
    var oy = CFG.BEAM_ORIGIN_Y + 14;
    var target = null;
    // Grab a power-up orb when the sea gives a breather: no ship within
    // 220 px of the keep means the beam can spare a sweep for the orb.
    if (state.powerups.length > 0) {
      var nearestShip = Infinity;
      for (var n = 0; n < state.enemies.length; n += 1) {
        var nd = R.distance(state.enemies[n].x, state.enemies[n].y, CFG.KEEP_X, CFG.KEEP_Y);
        if (nd < nearestShip) nearestShip = nd;
      }
      if (nearestShip > 220) {
        var orbBest = Infinity;
        for (var q = 0; q < state.powerups.length; q += 1) {
          var ob = state.powerups[q];
          var od = R.distance(ob.x, ob.y, CFG.KEEP_X, CFG.KEEP_Y);
          if (od < orbBest) { orbBest = od; target = ob; }
        }
        if (target) {
          var oaim = Math.atan2(target.y - oy, target.x - ox);
          var ospread = Math.abs(R.angleDelta(state.beamAngle, oaim));
          return { aim: oaim, fire: ospread < CFG.BEAM_HALF_ANGLE * 2.2 && state.heat < 82 };
        }
      }
    }
    if (state.heat > 85) {
      var crateBest = Infinity;
      for (var c = 0; c < state.enemies.length; c += 1) {
        var cr = state.enemies[c];
        if (cr.kind !== 'crate') continue;
        var cd = R.distance(cr.x, cr.y, CFG.KEEP_X, CFG.KEEP_Y);
        if (cd < 350 && cd < crateBest) { crateBest = cd; target = cr; }
      }
    }
    // The flagship is slow, so it never wins the urgency race — but left
    // alone it sheds motes and then rams. When nothing is about to ram
    // and the flagship is close enough for the beam to reach, the beam
    // goes to the boss; aiming at it from beyond the beam's reach while
    // escorts close in is how a run ends.
    if (!target && state.boss) {
      var bossDist = R.distance(state.boss.x, state.boss.y, CFG.KEEP_X, CFG.KEEP_Y);
      var dangerNear = false;
      for (var g = 0; g < state.enemies.length; g += 1) {
        if (R.distance(state.enemies[g].x, state.enemies[g].y, CFG.KEEP_X, CFG.KEEP_Y) < 250) { dangerNear = true; break; }
      }
      if (!dangerNear && bossDist < CFG.BEAM_LENGTH + state.boss.radius) target = state.boss;
    }
    if (!target) {
      var soonest = Infinity;
      for (var i = 0; i < state.enemies.length; i += 1) {
        var e = state.enemies[i];
        if (e.kind === 'crate') continue;
        var d = R.distance(e.x, e.y, CFG.KEEP_X, CFG.KEEP_Y);
        var timeToRam = d / Math.max(1, e.speed);
        if (timeToRam < soonest) { soonest = timeToRam; target = e; }
      }
    }
    if (!target) return { aim: -Math.PI / 2, fire: false };
    var aim = Math.atan2(target.y - oy, target.x - ox);
    var spread = Math.abs(R.angleDelta(state.beamAngle, aim));
    // Pulse the lamp: hold the heat under 60 so the beam is there when a
    // ship closes in, and only cook it when a ram is a second away.
    var targetDist = R.distance(target.x, target.y, CFG.KEEP_X, CFG.KEEP_Y);
    var timeToRam = targetDist / Math.max(1, target.speed || 60);
    var fire = spread < CFG.BEAM_HALF_ANGLE * 2.2 &&
      (state.heat < 60 || (timeToRam < 1.5 && state.heat < 95));
    return { aim: aim, fire: fire };
  }

  /**
   * Boss scene: play for real until the fifth wave's flagship is on screen
   * and the beam is on it, then freeze. If the pilot loses the keep first,
   * the game-over frame still shows the flagship's wave.
   */
  function stageBossShot(world, random) {
    var over = false;
    for (var t = 0; t < BOSS_LIMIT_SECONDS / STEP; t += 1) {
      var st = world.state();
      var pilot = threatPilot(st, random);
      var events = world.step(STEP, pilot.aim, pilot.fire, false);
      if (events & 8) { over = true; break; } // EVENT_OVER
      var boss = st.boss;
      // Freeze once the flagship is in frame with the beam on it: the shot
      // proves the fight, not the approach, and not the aftermath.
      if (boss && st.beamLit &&
          boss.x > 60 && boss.x < CFG.WIDTH - 60 &&
          boss.y > 60 && boss.y < CFG.HEIGHT - 60) {
        var bdx = boss.x - CFG.KEEP_X;
        var bdy = boss.y - (CFG.BEAM_ORIGIN_Y + 14);
        var bdist = Math.sqrt(bdx * bdx + bdy * bdy);
        var bang = Math.atan2(bdy, bdx);
        var bspread = Math.abs(R.angleDelta(st.beamAngle, bang));
        var ballowed = global.LUMEN_POWERUPS.beamHalfAngle(st) +
          Math.asin(Math.min(1, boss.radius / Math.max(1, bdist)));
        if (bspread < ballowed) break;
      }
    }
    var state = world.state();
    return { screen: over ? 'over' : 'play', best: state.score };
  }

  /**
   * Set `world` to the named scene (start, play, boss or end; any other name
   * is start) and return the screen to draw over it and the best score.
   */
  function stageShot(name, world, random) {
    world.reset();
    var state = world.state();
    if (name === 'boss') return stageBossShot(world, random);
    if (name !== 'play' && name !== 'end') {
      for (var i = 0; i < START_SECONDS / STEP; i += 1) {
        world.step(STEP, -Math.PI / 2 + Math.sin(i * STEP * 0.4) * 0.9, false, true);
      }
      return { screen: 'title', best: 0 };
    }
    var sloppy = name === 'end';
    var limit = sloppy ? END_LIMIT_SECONDS : PLAY_SECONDS;
    var over = false;
    for (var t = 0; t < limit / STEP; t += 1) {
      var st = world.state();
      // End scene: a decent opening (a real score), then the pilot gets
      // sloppy and the sea takes the keep in a later wave.
      var sloppyNow = sloppy && t * STEP > 15;
      var pilot = sloppy ? autopilot(st, random, sloppyNow) : lazyPilot(st, random);
      var events = world.step(STEP, pilot.aim, pilot.fire, false);
      if (events & 8) { over = true; break; } // EVENT_OVER
      // Play scene: freeze on the first busy moment — a full sea in a later
      // wave, a real score, the lamp lit — rather than on a quiet lull
      // between waves. Ships still sailing in from the edges do not count.
      if (!sloppy && t * STEP >= PLAY_MIN_SECONDS && st.wave >= 3 &&
          st.score >= PLAY_MIN_SCORE && st.beamLit) {
        var visible = 0;
        for (var v = 0; v < st.enemies.length; v += 1) {
          var e = st.enemies[v];
          // On screen and already sailed in toward the keep, not hugging an edge.
          if (e.x > 60 && e.x < CFG.WIDTH - 60 && e.y > 60 && e.y < CFG.HEIGHT - 60 &&
              R.distance(e.x, e.y, CFG.KEEP_X, CFG.KEEP_Y) < 520) visible += 1;
        }
        if (visible >= PLAY_MIN_VISIBLE) break;
        // Fallback: late in the window, a half-busy sea still beats a lull.
        if (t * STEP >= 50 && visible >= 6) break;
      }
    }
    state = world.state();
    return { screen: over ? 'over' : 'play', best: state.score };
  }

  global.LUMEN_SHOTS = {
    stageShot: stageShot,
    lazyPilot: lazyPilot,
    threatPilot: threatPilot,
  };
})(typeof window !== 'undefined' ? window : globalThis);
