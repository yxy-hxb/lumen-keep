// Lumen Keep — every tunable number lives here, so balancing is one file.
// All coordinates are in the game's own 1280 x 720 logical field.
(function (global) {
  'use strict';

  var CFG = {
    // Field and keep.
    WIDTH: 1280,
    HEIGHT: 720,
    KEEP_X: 640,
    KEEP_Y: 372,
    KEEP_RADIUS: 46,        // rock the ships must not touch
    BEAM_ORIGIN_Y: 372 - 96, // lamp room, top of the lighthouse

    // The light beam: a wedge of light the player aims with the mouse.
    BEAM_LENGTH: 560,
    BEAM_HALF_ANGLE: 0.15,  // radians each side of the aim
    BEAM_DAMAGE: 3.2,       // hull points per second inside the beam
    HEAT_PER_SECOND: 42,    // heat gained while the lamp is lit
    COOL_PER_SECOND: 34,    // heat lost while the lamp is dark
    OVERHEAT_LOCKOUT: 30,   // heat must fall below this to relight after overheat
    BEAM_TURN_SPEED: 9.0,   // radians per second the lamp head can swing

    // Player.
    START_LIVES: 3,
    MAX_LIVES: 5,
    STEP: 1 / 60,           // fixed simulation step

    // Enemy kinds. speed is px/s toward the keep, hull is hit points,
    // radius is the collision circle, score is the base award.
    KINDS: {
      skiff:  { speed: 74,  hull: 1, radius: 15, score: 10, color: '#ffcf4d', glow: '#ff9d00' },
      mote:   { speed: 118, hull: 1, radius: 9,  score: 5,  color: '#c9f24b', glow: '#7fd400' },
      barge:  { speed: 38,  hull: 4, radius: 26, score: 30, color: '#ff7a59', glow: '#d63c1e' },
      wraith: { speed: 58,  hull: 6, radius: 22, score: 60, color: '#b78cff', glow: '#7a3cff' },
      crate:  { speed: 26,  hull: 1, radius: 14, score: 50, color: '#4de3ff', glow: '#0e9fd8' },
    },

    // Waves: count grows, spawn gap shrinks, speed rises a little each wave.
    WAVE_BASE_COUNT: 9,
    WAVE_COUNT_PER: 4,
    WAVE_SPAWN_GAP: 0.85,   // seconds between spawns at wave 1
    WAVE_SPAWN_FLOOR: 0.28,
    WAVE_SPEED_PER: 0.045,  // +4.5% speed per wave
    WAVE_BREATHER: 3.2,     // seconds of calm between waves
    WRAITH_FROM_WAVE: 4,    // ghost ships only from wave 4 on

    // Scoring: risk pays. A kill close to the keep multiplies the award,
    // and quick consecutive kills build a combo multiplier.
    CLOSE_RANGE: 190,       // px from the keep: x3 "point blank"
    NEAR_RANGE: 330,        // px from the keep: x2 "close"
    COMBO_WINDOW: 2.5,      // seconds to keep a combo alive
    COMBO_MAX: 5,
    WAVE_CLEAR_BONUS: 100,  // +25 per wave number on clearing a wave

    // Presentation.
    SHAKE_MAX: 14,
    FLOAT_TEXT_LIFE: 1.1,
  };

  // Storage key for the local best score.
  CFG.BEST_KEY = 'lumen-keep-best';

  global.LUMEN_CONFIG = CFG;
})(typeof window !== 'undefined' ? window : globalThis);
