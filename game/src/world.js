// Lumen Keep — the world: one lighthouse, a sea full of ships that want to
// ram it, and the lamp that stops them. Fixed-step simulation, no drawing
// here. step() returns event bits the main loop turns into sound and text.
(function (global) {
  'use strict';

  var CFG = global.LUMEN_CONFIG;
  var R = global.LUMEN_RANDOM;
  var clamp = R.clamp;
  var angleDelta = R.angleDelta;
  var distance = R.distance;

  var EVENT_NONE = 0;
  var EVENT_HIT = 1;       // beam is scorching a hull
  var EVENT_SINK = 2;      // a ship went down
  var EVENT_RAM = 4;       // a ship hit the keep
  var EVENT_OVER = 8;      // no lives left
  var EVENT_WAVE = 16;     // a new wave begins
  var EVENT_PICKUP = 32;   // coolant crate collected
  var EVENT_OVERHEAT = 64; // the lamp overheated
  var EVENT_BOSS = 128;      // a dreadnought leads the wave in
  var EVENT_POWERUP = 256;   // a power-up orb was grabbed
  var EVENT_SHIELD = 512;    // the shield ate a ram

  var KIND_NAMES = {
    skiff: 'a skiff',
    mote: 'a drift-mote',
    barge: 'a barge',
    wraith: 'a wraith-ship',
    crate: 'a coolant crate',
    splitter: 'a splitter',
    dreadnought: 'the dreadnought',
  };

  function createWorld(random) {
    var state = null;

    function reset() {
      state = {
        time: 0,
        score: 0,
        lives: CFG.START_LIVES,
        wave: 0,
        combo: 0,
        comboTimer: 0,
        comboMult: 1,
        heat: 0,
        overheated: false,
        beamAngle: -Math.PI / 2,
        beamTarget: -Math.PI / 2,
        beamOn: false,
        beamLit: false,
        enemies: [],
        powerups: [],
        power: null,
        shield: false,
        frozen: 0,
        boss: null,
        particles: [],
        floats: [],
        spawnQueue: [],
        spawnTimer: 0,
        breather: CFG.WAVE_BREATHER,
        waveState: 'breather',
        shake: 0,
        kills: 0,
        over: false,
        deathCause: '',
        deathKind: '',
        waveBonusShown: 0,
        banner: '',
        bannerTimer: 0,
      };
      beginWave(1);
    }

    /** Build the spawn list for a wave: mostly skiffs, motes in packs, barges, wraiths late. */
    function buildWave(n) {
      var list = [];
      var count = CFG.WAVE_BASE_COUNT + CFG.WAVE_COUNT_PER * (n - 1);
      // A flagship wave is the boss plus a small escort, not a full wave
      // with a boss on top: the flagship is the fight.
      if (n % CFG.DREADNOUGHT_EVERY === 0) count = Math.floor(count / 2);
      var i;
      for (i = 0; i < count; i += 1) {
        var roll = random.next();
        if (n >= CFG.WRAITH_FROM_WAVE && roll < 0.10) list.push('wraith');
        else if (roll < 0.22) list.push('splitter');
        else if (roll < 0.36) list.push('barge');
        else if (roll < 0.56) list.push('mote');
        else list.push('skiff');
      }
      // Motes travel in packs of three: expand each mote entry into a pack.
      var expanded = [];
      for (i = 0; i < list.length; i += 1) {
        if (list[i] === 'mote') { expanded.push('mote', 'mote', 'mote'); }
        else expanded.push(list[i]);
      }
      // One coolant crate per wave, tucked in the middle of the list.
      expanded.splice(Math.floor(expanded.length / 2), 0, 'crate');
      // Every fifth wave, the flagship leads the attack in first.
      if (n % CFG.DREADNOUGHT_EVERY === 0) expanded.unshift('dreadnought');
      // Shuffle the queue so the wave never feels scripted.
      for (i = expanded.length - 1; i > 0; i -= 1) {
        var j = Math.floor(random.next() * (i + 1));
        var tmp = expanded[i];
        expanded[i] = expanded[j];
        expanded[j] = tmp;
      }
      return expanded;
    }

    function beginWave(n) {
      state.wave = n;
      state.spawnQueue = buildWave(n);
      state.spawnTimer = 0.6;
      state.waveState = 'spawning';
      state.banner = 'WAVE ' + n;
      state.bannerTimer = 2.0;
    }

    /** Pick a point just outside the field, on a random edge. */
    function spawnPoint() {
      var edge = random.int(0, 3);
      var margin = 40;
      if (edge === 0) return { x: random.range(0, CFG.WIDTH), y: -margin };
      if (edge === 1) return { x: CFG.WIDTH + margin, y: random.range(0, CFG.HEIGHT) };
      if (edge === 2) return { x: random.range(0, CFG.WIDTH), y: CFG.HEIGHT + margin };
      return { x: -margin, y: random.range(0, CFG.HEIGHT) };
    }

    function spawnEnemy(kind) {
      if (kind === 'dreadnought') {
        var boss = global.LUMEN_DREADNOUGHT.spawnDreadnought(state, random, spawnPoint);
        state.boss = boss;
        return boss;
      }
      var def = CFG.KINDS[kind];
      var p = spawnPoint();
      var speed = def.speed * (1 + CFG.WAVE_SPEED_PER * (state.wave - 1));
      var enemy = {
        kind: kind,
        x: p.x,
        y: p.y,
        hull: def.hull,
        maxHull: def.hull,
        radius: def.radius,
        speed: speed * random.range(0.9, 1.1),
        wobble: kind === 'wraith' ? random.range(0.5, 0.9) : random.range(0.05, 0.22),
        wobblePhase: random.range(0, Math.PI * 2),
        flash: 0,
        sink: 0,
        born: state.time,
      };
      state.enemies.push(enemy);
      return enemy;
    }

    function addFloat(x, y, text, color) {
      state.floats.push({ x: x, y: y, text: text, color: color, life: CFG.FLOAT_TEXT_LIFE });
    }

    function burst(x, y, color, count, power) {
      for (var i = 0; i < count; i += 1) {
        var a = random.range(0, Math.PI * 2);
        var v = random.range(power * 0.3, power);
        state.particles.push({
          x: x, y: y,
          vx: Math.cos(a) * v, vy: Math.sin(a) * v,
          life: random.range(0.4, 0.9), maxLife: 0.9,
          color: color, size: random.range(2, 5),
        });
      }
    }

    /** Range multiplier: the closer to the keep, the braver the kill, the more it pays. */
    function rangeMult(dist) {
      if (dist < CFG.CLOSE_RANGE) return 3;
      if (dist < CFG.NEAR_RANGE) return 2;
      return 1;
    }

    function rangeLabel(dist) {
      if (dist < CFG.CLOSE_RANGE) return 'POINT BLANK!';
      if (dist < CFG.NEAR_RANGE) return 'CLOSE!';
      return '';
    }

    function sinkEnemy(enemy, index) {
      var def = CFG.KINDS[enemy.kind];
      var dist = distance(enemy.x, enemy.y, CFG.KEEP_X, CFG.KEEP_Y);
      var mult = rangeMult(dist);
      state.combo += 1;
      state.comboTimer = CFG.COMBO_WINDOW;
      state.comboMult = Math.min(1 + Math.floor(state.combo / 3), CFG.COMBO_MAX);
      var award = def.score * mult * state.comboMult * global.LUMEN_POWERUPS.scoreMult(state);
      state.score += award;
      state.kills += 1;
      var label = rangeLabel(dist);
      addFloat(enemy.x, enemy.y - 18, '+' + award + (label ? ' ' + label : ''), mult >= 3 ? '#ffd94d' : '#ffffff');
      if (state.comboMult >= 2) addFloat(enemy.x, enemy.y + 8, 'COMBO x' + state.comboMult, '#4de3ff');
      burst(enemy.x, enemy.y, def.glow, enemy.kind === 'barge' || enemy.kind === 'wraith' ? 26 : 14, 170);
      if (enemy.kind === 'dreadnought') {
        state.boss = null;
        state.lives = Math.min(CFG.MAX_LIVES, state.lives + CFG.DREADNOUGHT_LIFE_BACK);
        state.banner = 'DREADNOUGHT SUNK! +1 LIFE';
        state.bannerTimer = 2.5;
        burst(enemy.x, enemy.y, '#ff4d6d', 46, 320);
        burst(enemy.x, enemy.y, '#ffd94d', 30, 240);
        global.LUMEN_POWERUPS.dropPowerup(state, enemy.x, enemy.y, random);
      } else if (enemy.kind === 'splitter') {
        // A splitter bursts into motes: one kill becomes three targets.
        for (var m = 0; m < CFG.SPLITTER_MOTES; m += 1) {
          var moteDef = CFG.KINDS.mote;
          state.enemies.push({
            kind: 'mote',
            x: enemy.x + random.range(-24, 24),
            y: enemy.y + random.range(-24, 24),
            hull: moteDef.hull,
            maxHull: moteDef.hull,
            radius: moteDef.radius,
            speed: moteDef.speed * random.range(0.9, 1.1),
            wobble: random.range(0.05, 0.22),
            wobblePhase: random.range(0, Math.PI * 2),
            flash: 0,
            sink: 0,
            born: state.time,
          });
        }
      } else if ((enemy.kind === 'wraith' || enemy.kind === 'barge') && random.next() < CFG.POWERUP_DROP_CHANCE) {
        global.LUMEN_POWERUPS.dropPowerup(state, enemy.x, enemy.y, random);
        addFloat(enemy.x, enemy.y - 40, 'POWER-UP!', '#4de3ff');
      }
      state.enemies.splice(index, 1);
      return award;
    }

    function ramKeep(enemy, index) {
      state.enemies.splice(index, 1);
      if (enemy.kind === 'dreadnought') state.boss = null;
      if (state.shield) {
        state.shield = false;
        state.power = null;
        state.shake = CFG.SHAKE_MAX;
        state.deathCause = KIND_NAMES[enemy.kind] + ' broke the shield';
        state.deathKind = enemy.kind;
        burst(CFG.KEEP_X, CFG.KEEP_Y, '#ffd94d', 30, 260);
        addFloat(CFG.KEEP_X, CFG.KEEP_Y - 70, 'SHIELD HELD!', '#ffd94d');
        return EVENT_SHIELD;
      }
      state.lives -= 1;
      state.combo = 0;
      state.comboMult = 1;
      state.comboTimer = 0;
      state.shake = CFG.SHAKE_MAX;
      state.deathCause = KIND_NAMES[enemy.kind] + ' rammed the keep';
      state.deathKind = enemy.kind;
      burst(CFG.KEEP_X, CFG.KEEP_Y, '#ff5a3c', 30, 260);
      addFloat(CFG.KEEP_X, CFG.KEEP_Y - 70, 'RAMMED!', '#ff5a3c');
      if (state.lives <= 0) {
        state.over = true;
        return EVENT_RAM | EVENT_OVER;
      }
      return EVENT_RAM;
    }

    /**
     * Advance the world one fixed step.
     * `aim` is the target beam angle (radians), `fire` lights the lamp,
     * `demo` runs the title-screen sea: ships drift and fade, never ram.
     */
    function step(dt, aim, fire, demo) {
      if (!state) reset();
      var events = EVENT_NONE;
      state.time += dt;
      state.bannerTimer = Math.max(0, state.bannerTimer - dt);
      state.shake = Math.max(0, state.shake - dt * 30);

      // The lamp head swings toward its target at a fixed turn speed.
      state.beamTarget = aim;
      var turn = clamp(angleDelta(state.beamAngle, aim), -CFG.BEAM_TURN_SPEED * dt, CFG.BEAM_TURN_SPEED * dt);
      state.beamAngle += turn;

      // Heat: the lamp warms while lit, cools while dark, locks out on overheat.
      var wantBeam = fire && !state.overheated;
      if (wantBeam) {
        state.heat += CFG.HEAT_PER_SECOND * dt;
        if (state.heat >= 100) {
          state.heat = 100;
          state.overheated = true;
          events |= EVENT_OVERHEAT;
        }
      } else {
        state.heat -= CFG.COOL_PER_SECOND * dt;
        if (state.heat < 0) state.heat = 0;
        if (state.overheated && state.heat <= CFG.OVERHEAT_LOCKOUT) state.overheated = false;
      }
      state.beamOn = fire;
      state.beamLit = wantBeam && state.heat < 100;

      // Combo decays when the player stops sinking ships.
      if (state.comboTimer > 0) {
        state.comboTimer -= dt;
        if (state.comboTimer <= 0) { state.combo = 0; state.comboMult = 1; }
      }

      // Power-up timers tick down, and orbs drift at the keep, fading out.
      global.LUMEN_POWERUPS.updatePowerups(state, dt);
      for (var o = state.powerups.length - 1; o >= 0; o -= 1) {
        var orb = state.powerups[o];
        orb.life -= dt;
        var odx = CFG.KEEP_X - orb.x;
        var ody = CFG.KEEP_Y - orb.y;
        var od = Math.sqrt(odx * odx + ody * ody) || 1;
        orb.x += (odx / od) * orb.speed * dt;
        orb.y += (ody / od) * orb.speed * dt;
        if (orb.life <= 0) { state.powerups.splice(o, 1); continue; }
        if (state.beamLit && global.LUMEN_POWERUPS.beamHitsOrb(state, orb)) {
          var got = global.LUMEN_POWERUPS.collectPowerup(state, orb);
          state.score += 25;
          addFloat(orb.x, orb.y - 18, got + '!', '#4de3ff');
          burst(orb.x, orb.y, '#4de3ff', 16, 140);
          state.powerups.splice(o, 1);
          events |= EVENT_POWERUP;
        }
      }

      // Spawning and the breather between waves.
      if (!demo && !state.over) {
        if (state.waveState === 'breather') {
          state.breather -= dt;
          if (state.breather <= 0) beginWave(state.wave + 1);
        } else if (state.waveState === 'spawning') {
          state.spawnTimer -= dt;
          if (state.spawnTimer <= 0 && state.spawnQueue.length > 0) {
            var spawned = spawnEnemy(state.spawnQueue.shift());
            if (spawned.kind === 'dreadnought') {
              state.banner = 'DREADNOUGHT APPROACHES';
              state.bannerTimer = 2.5;
              events |= EVENT_BOSS;
            }
            var gap = Math.max(CFG.WAVE_SPAWN_FLOOR, CFG.WAVE_SPAWN_GAP - state.wave * 0.07);
            state.spawnTimer = gap * random.range(0.7, 1.3);
          }
          if (state.spawnQueue.length === 0) state.waveState = 'fighting';
        } else if (state.waveState === 'fighting' && state.enemies.length === 0) {
          var bonus = CFG.WAVE_CLEAR_BONUS + state.wave * 25;
          state.score += bonus;
          state.waveBonusShown = bonus;
          addFloat(CFG.KEEP_X, CFG.KEEP_Y - 110, 'WAVE CLEAR +' + bonus, '#4de3ff');
          state.waveState = 'breather';
          state.breather = CFG.WAVE_BREATHER;
          state.banner = 'WAVE ' + (state.wave + 1) + ' INCOMING';
          state.bannerTimer = 2.0;
        }
      }
      if (demo && state.enemies.length < 9 && random.next() < dt * 1.2) {
        spawnEnemy(random.pick(['skiff', 'mote', 'barge']));
      }

      // Move the ships: straight at the keep, with a slow weave.
      // FROST holds the whole sea still; the flagship sheds motes as it crawls.
      var ox = CFG.KEEP_X;
      var oy = CFG.BEAM_ORIGIN_Y;
      for (var i = state.enemies.length - 1; i >= 0; i -= 1) {
        var e = state.enemies[i];
        if (e.kind === 'dreadnought') global.LUMEN_DREADNOUGHT.dreadnoughtTick(e, state, dt, random);
        var dx = CFG.KEEP_X - e.x;
        var dy = CFG.KEEP_Y - e.y;
        var d = Math.sqrt(dx * dx + dy * dy) || 1;
        if (state.frozen <= 0) {
          var wob = Math.sin(state.time * 1.6 + e.wobblePhase) * e.wobble;
          var nx = dx / d;
          var ny = dy / d;
          var px = -ny * wob;
          var py = nx * wob;
          e.x += (nx + px) * e.speed * dt;
          e.y += (ny + py) * e.speed * dt;
        }
        if (e.flash > 0) e.flash -= dt;

        var keepDist = distance(e.x, e.y, CFG.KEEP_X, CFG.KEEP_Y);
        if (demo) {
          if (keepDist < CFG.KEEP_RADIUS + 30) {
            burst(e.x, e.y, '#7fb8d8', 8, 90);
            state.enemies.splice(i, 1);
          }
          continue;
        }

        // The beam: ships inside the wedge take damage every step.
        // WIDE doubles the wedge; a scorched hull throws sparks.
        if (state.beamLit) {
          var bdx = e.x - ox;
          var bdy = e.y - oy;
          var bdist = Math.sqrt(bdx * bdx + bdy * bdy);
          if (bdist < CFG.BEAM_LENGTH + e.radius) {
            var ang = Math.atan2(bdy, bdx);
            var spread = Math.abs(angleDelta(state.beamAngle, ang));
            var allowed = global.LUMEN_POWERUPS.beamHalfAngle(state) + Math.asin(Math.min(1, e.radius / Math.max(1, bdist)));
            if (spread < allowed) {
              e.hull -= CFG.BEAM_DAMAGE * dt;
              e.flash = 0.08;
              events |= EVENT_HIT;
              if (random.next() < dt * 24) {
                state.particles.push({
                  x: e.x + random.range(-e.radius, e.radius),
                  y: e.y + random.range(-e.radius, e.radius),
                  vx: random.range(-60, 60), vy: random.range(-90, -20),
                  life: random.range(0.2, 0.45), maxLife: 0.45,
                  color: '#ffe98a', size: random.range(1.5, 3),
                });
              }
            }
          }
        }

        if (e.hull <= 0) {
          if (e.kind === 'crate') {
            state.heat = 0;
            state.overheated = false;
            state.score += CFG.KINDS.crate.score;
            addFloat(e.x, e.y - 18, 'COOLANT +' + CFG.KINDS.crate.score, '#4de3ff');
            burst(e.x, e.y, '#4de3ff', 20, 150);
            state.enemies.splice(i, 1);
            events |= EVENT_PICKUP;
          } else {
            sinkEnemy(e, i);
            events |= EVENT_SINK;
          }
          continue;
        }

        // A ship that reaches the rock rams the keep. A coolant crate is
        // not a ship: it dissolves harmlessly at the rock, never a ram.
        if (keepDist < CFG.KEEP_RADIUS + e.radius * 0.55) {
          if (e.kind === 'crate') {
            burst(e.x, e.y, '#4de3ff', 8, 90);
            state.enemies.splice(i, 1);
            continue;
          }
          events |= ramKeep(e, i);
          if (state.over) break;
        }
      }

      // Particles and floating score text fade out.
      for (var p = state.particles.length - 1; p >= 0; p -= 1) {
        var part = state.particles[p];
        part.x += part.vx * dt;
        part.y += part.vy * dt;
        part.vx *= 0.98;
        part.vy *= 0.98;
        part.life -= dt;
        if (part.life <= 0) state.particles.splice(p, 1);
      }
      for (var f = state.floats.length - 1; f >= 0; f -= 1) {
        state.floats[f].y -= 26 * dt;
        state.floats[f].life -= dt;
        if (state.floats[f].life <= 0) state.floats.splice(f, 1);
      }
      return events;
    }

    return {
      createWorld: createWorld,
      reset: reset,
      step: step,
      state: function () { return state; },
      EVENT_NONE: EVENT_NONE,
      EVENT_HIT: EVENT_HIT,
      EVENT_SINK: EVENT_SINK,
      EVENT_RAM: EVENT_RAM,
      EVENT_OVER: EVENT_OVER,
      EVENT_WAVE: EVENT_WAVE,
      EVENT_PICKUP: EVENT_PICKUP,
      EVENT_OVERHEAT: EVENT_OVERHEAT,
      EVENT_BOSS: EVENT_BOSS,
      EVENT_POWERUP: EVENT_POWERUP,
      EVENT_SHIELD: EVENT_SHIELD,
    };
  }

  global.LUMEN_WORLD = {
    createWorld: createWorld,
    EVENT_NONE: EVENT_NONE,
    EVENT_HIT: EVENT_HIT,
    EVENT_SINK: EVENT_SINK,
    EVENT_RAM: EVENT_RAM,
    EVENT_OVER: EVENT_OVER,
    EVENT_WAVE: EVENT_WAVE,
    EVENT_PICKUP: EVENT_PICKUP,
    EVENT_OVERHEAT: EVENT_OVERHEAT,
    EVENT_BOSS: EVENT_BOSS,
    EVENT_POWERUP: EVENT_POWERUP,
    EVENT_SHIELD: EVENT_SHIELD,
  };
})(typeof window !== 'undefined' ? window : globalThis);
