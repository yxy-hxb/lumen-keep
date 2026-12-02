// Lumen Keep — boot and the one loop: input is read every frame, the world
// advances in fixed 1/60 s steps (several in a slow frame, none in a fast
// one), and the renderer paints what is there. The game moves between four
// screens: title, play, paused and game over.
//
// ?seed=N fixes the sea's pattern. ?shot=start|play|end (with &seed=N)
// stages that scene instead of running the loop, paints it twice and sets
// window.__shotReady for a screenshot.
(function (global) {
  'use strict';

  var CFG = global.LUMEN_CONFIG;
  var STEP = CFG.STEP;
  var MAX_FRAME = 0.25; // the longest frame the loop catches up on

  var params = new URLSearchParams(global.location.search);
  var shot = params.get('shot');
  var seedParam = Number.parseInt(params.get('seed') || '', 10);
  var seed = Number.isInteger(seedParam) ? seedParam : Math.floor(Math.random() * 4294967296);

  var canvas = global.document.getElementById('game');
  var status = global.document.getElementById('status');
  var random = global.LUMEN_RANDOM.createRandom(seed);
  var world = global.LUMEN_WORLD.createWorld(random);
  var renderer = global.LUMEN_RENDER.createRenderer(canvas);
  var audio = global.LUMEN_AUDIO.createAudio();
  var input = global.LUMEN_INPUT.createInput(canvas);

  var S = global.LUMEN_RENDER;

  function readBest() {
    try {
      return Number.parseInt(global.localStorage.getItem(CFG.BEST_KEY) || '0', 10) || 0;
    } catch (e) {
      return 0;
    }
  }

  function saveBest(value) {
    try {
      global.localStorage.setItem(CFG.BEST_KEY, String(value));
    } catch (e) {
      // Storage can be off (private windows): the best score then lasts this visit only.
    }
  }

  function runShot(name) {
    var scene = global.LUMEN_SHOTS.stageShot(name, world, random);
    var painted = 0;
    function paint() {
      renderer.draw(world.state(), scene.screen, scene.best);
      painted += 1;
      if (painted < 2) global.requestAnimationFrame(paint);
      else global.__shotReady = true;
    }
    global.requestAnimationFrame(paint);
  }

  function runGame() {
    var screen = S.SCREEN_TITLE;
    var best = readBest();
    var accumulator = 0;
    var last = global.performance.now();
    var lastHitSound = 0;
    var muted = false;

    function announce(message) {
      status.textContent = message;
    }

    function startGame() {
      audio.unlock();
      world.reset();
      accumulator = 0;
      screen = S.SCREEN_PLAY;
      audio.start();
      announce('Playing. ' + CFG.START_LIVES + ' lives. Guard the keep.');
    }

    function endGame() {
      screen = S.SCREEN_OVER;
      audio.setBeam(0);
      audio.gameOver();
      if (world.state().score > best) {
        best = world.state().score;
        saveBest(best);
      }
      var st = world.state();
      announce('Game over. ' + st.deathCause + '. Final score ' + st.score + '. Best ' + best + '.');
    }

    function handleActions() {
      var actions = input.takeActions();
      if (actions & global.LUMEN_INPUT.ACTION_MUTE) {
        muted = audio.toggleMute();
        announce(muted ? 'Muted.' : 'Sound on.');
      }
      if (actions & global.LUMEN_INPUT.ACTION_RESTART) {
        if (screen !== S.SCREEN_TITLE) startGame();
        return;
      }
      if (actions & global.LUMEN_INPUT.ACTION_CONFIRM) {
        audio.unlock();
        if (screen === S.SCREEN_TITLE || screen === S.SCREEN_OVER) startGame();
        else if (screen === S.SCREEN_PAUSED) {
          screen = S.SCREEN_PLAY;
          announce('Playing.');
        }
        return;
      }
      if (actions & global.LUMEN_INPUT.ACTION_PAUSE) {
        if (screen === S.SCREEN_PLAY) {
          screen = S.SCREEN_PAUSED;
          audio.setBeam(0);
          announce('Paused.');
        } else if (screen === S.SCREEN_PAUSED) {
          screen = S.SCREEN_PLAY;
          announce('Playing.');
        }
      }
    }

    function step() {
      var st = world.state();
      if (screen === S.SCREEN_TITLE) {
        world.step(STEP, -Math.PI / 2 + Math.sin(st.time * 0.4) * 0.9, false, true);
        return;
      }
      // Mouse aims, keyboard swings: the keyboard wins while a key is held.
      var aim = input.aimAngle(CFG.KEEP_X, CFG.BEAM_ORIGIN_Y + 14);
      var key = input.keyAim();
      if (key !== 0) aim = st.beamAngle + key * CFG.BEAM_TURN_SPEED * STEP * 4;
      var events = world.step(STEP, aim, input.beamHeld(), false);
      audio.setBeam(st.beamLit ? 1 : 0);
      if (events & global.LUMEN_WORLD.EVENT_SINK) audio.sink(false);
      else if (events & global.LUMEN_WORLD.EVENT_HIT) {
        // The beam scorches every step; let the sizzle tick, not scream.
        var nowMs = global.performance.now();
        if (nowMs - lastHitSound > 90) { audio.hit(); lastHitSound = nowMs; }
      }
      if (events & global.LUMEN_WORLD.EVENT_RAM) {
        audio.ram();
        announce(st.lives === 1 ? 'Ram! One life left.' : 'Ram! ' + st.lives + ' lives left. ' + st.deathCause + '.');
      }
      if (events & global.LUMEN_WORLD.EVENT_PICKUP) audio.pickup();
      if (events & global.LUMEN_WORLD.EVENT_POWERUP) audio.powerup();
      if (events & global.LUMEN_WORLD.EVENT_BOSS) audio.boss();
      if (events & global.LUMEN_WORLD.EVENT_SHIELD) audio.pickup();
      if (events & global.LUMEN_WORLD.EVENT_OVERHEAT) audio.overheat();
      if (events & global.LUMEN_WORLD.EVENT_OVER) endGame();
    }

    function frame(now) {
      global.requestAnimationFrame(frame);
      accumulator += Math.min((now - last) / 1000, MAX_FRAME);
      last = now;
      handleActions();
      if (screen === S.SCREEN_TITLE || screen === S.SCREEN_PLAY) {
        while (accumulator >= STEP && (screen === S.SCREEN_TITLE || screen === S.SCREEN_PLAY)) {
          step();
          accumulator -= STEP;
        }
      } else {
        accumulator = 0;
      }
      renderer.draw(world.state(), screen, best);
    }

    // Leaving the tab pauses a running game rather than letting ships ram unseen.
    global.document.addEventListener('visibilitychange', function () {
      if (global.document.hidden && screen === S.SCREEN_PLAY) {
        screen = S.SCREEN_PAUSED;
        audio.setBeam(0);
        announce('Paused.');
      }
    });

    world.reset();
    announce('Lumen Keep. Aim with the mouse, hold click to shine the beam. Press Space or click to start.');
    global.requestAnimationFrame(frame);
  }

  if (shot) runShot(shot);
  else runGame();
})(typeof window !== 'undefined' ? window : globalThis);
