// Lumen Keep — power-up orbs: a sunk wraith or barge sometimes drops one,
// and the dreadnought always does. Shine the beam on an orb to grab it.
// Each power-up is one clear job: WIDE opens the beam, FROST stops the
// sea, SHIELD eats one ram, DOUBLE pays double for every kill.
(function (global) {
  'use strict';

  var CFG = global.LUMEN_CONFIG;
  var R = global.LUMEN_RANDOM;

  var POWERUP_TYPES = {
    wide:   { label: 'WIDE BEAM',  color: '#4de3ff', glow: '#0e9fd8', seconds: 12 },
    frost:  { label: 'FROST',     color: '#bfe9ff', glow: '#5aa8d8', seconds: 4 },
    shield: { label: 'SHIELD',    color: '#ffd94d', glow: '#ff9d00', seconds: 0 },
    double: { label: 'DOUBLE SCORE', color: '#ff9de2', glow: '#d63c9e', seconds: 10 },
  };

  var POWERUP_KEYS = ['wide', 'frost', 'shield', 'double'];

  /** Drop one orb at (x, y): the kind is a fresh roll, never a repeat. */
  function dropPowerup(state, x, y, random) {
    var type = random.pick(POWERUP_KEYS);
    state.powerups.push({
      kind: 'orb',
      type: type,
      x: x,
      y: y,
      radius: 15,
      speed: 14,
      life: 12,
      born: state.time,
      wobblePhase: random.range(0, Math.PI * 2),
    });
    return type;
  }

  /** Switch the active power-up on: shield banks, the rest run a timer. */
  function collectPowerup(state, orb) {
    var def = POWERUP_TYPES[orb.type];
    if (orb.type === 'shield') {
      state.shield = true;
      state.power = { type: 'shield', timer: 0, label: def.label };
    } else {
      state.power = { type: orb.type, timer: def.seconds, label: def.label };
    }
    if (orb.type === 'frost') state.frozen = def.seconds;
    return def.label;
  }

  /** Tick the active power-up down; a spent timer switches it off. */
  function updatePowerups(state, dt) {
    if (state.power && state.power.timer > 0) {
      state.power.timer -= dt;
      if (state.power.timer <= 0) state.power = null;
    }
    if (state.frozen > 0) state.frozen = Math.max(0, state.frozen - dt);
  }

  /** The beam's half-angle right now: WIDE doubles the wedge. */
  function beamHalfAngle(state) {
    if (state.power && state.power.type === 'wide') return CFG.BEAM_HALF_ANGLE * 2;
    return CFG.BEAM_HALF_ANGLE;
  }

  /** The score multiplier right now: DOUBLE pays twice. */
  function scoreMult(state) {
    if (state.power && state.power.type === 'double') return 2;
    return 1;
  }

  /** A beam shone on an orb collects it; returns the orb, or null. */
  function beamHitsOrb(state, orb) {
    var ox = CFG.KEEP_X;
    var oy = CFG.BEAM_ORIGIN_Y + 14;
    var dx = orb.x - ox;
    var dy = orb.y - oy;
    var dist = Math.sqrt(dx * dx + dy * dy);
    if (dist > CFG.BEAM_LENGTH + orb.radius) return false;
    var ang = Math.atan2(dy, dx);
    var spread = Math.abs(R.angleDelta(state.beamAngle, ang));
    var allowed = beamHalfAngle(state) + Math.asin(Math.min(1, orb.radius / Math.max(1, dist)));
    return spread < allowed;
  }

  global.LUMEN_POWERUPS = {
    POWERUP_TYPES: POWERUP_TYPES,
    dropPowerup: dropPowerup,
    collectPowerup: collectPowerup,
    updatePowerups: updatePowerups,
    beamHalfAngle: beamHalfAngle,
    scoreMult: scoreMult,
    beamHitsOrb: beamHitsOrb,
  };
})(typeof window !== 'undefined' ? window : globalThis);
