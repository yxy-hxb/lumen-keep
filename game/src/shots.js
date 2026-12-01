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
  var PLAY_SECONDS = 44;
  var PLAY_MIN_SECONDS = 12;  // never freeze the play scene before this
  var PLAY_MIN_VISIBLE = 6;   // ... or until this many ships are on screen
  var PLAY_MIN_SCORE = 100;
  var END_LIMIT_SECONDS = 600;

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
   * Set `world` to the named scene (start, play or end; any other name is
   * start) and return the screen to draw over it and the best score to show.
   */
  function stageShot(name, world, random) {
    world.reset();
    var state = world.state();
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
      var pilot = autopilot(st, random, sloppyNow);
      var events = world.step(STEP, pilot.aim, pilot.fire, false);
      if (events & 8) { over = true; break; } // EVENT_OVER
      // Play scene: freeze on the first busy moment — a full sea, a real
      // score, the lamp lit — rather than on a quiet lull between waves.
      // Ships still sailing in from the edges do not count as on screen.
      if (!sloppy && t * STEP >= PLAY_MIN_SECONDS && st.score >= PLAY_MIN_SCORE && st.beamLit) {
        var visible = 0;
        for (var v = 0; v < st.enemies.length; v += 1) {
          var e = st.enemies[v];
          // On screen and already sailed in toward the keep, not hugging an edge.
          if (e.x > 60 && e.x < CFG.WIDTH - 60 && e.y > 60 && e.y < CFG.HEIGHT - 60 &&
              R.distance(e.x, e.y, CFG.KEEP_X, CFG.KEEP_Y) < 520) visible += 1;
        }
        if (visible >= PLAY_MIN_VISIBLE) break;
        // Fallback: late in the window, a half-busy sea still beats a lull.
        if (t * STEP >= 26 && visible >= 4) break;
      }
    }
    state = world.state();
    return { screen: over ? 'over' : 'play', best: state.score };
  }

  global.LUMEN_SHOTS = { stageShot: stageShot };
})(typeof window !== 'undefined' ? window : globalThis);
