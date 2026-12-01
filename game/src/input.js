// Lumen Keep — keyboard and mouse, read once per frame. The mouse aims the
// lamp; holding the button (or Space) lights the beam. Arrow keys / WASD
// swing the lamp for keyboard-only play. R restarts instantly, P pauses,
// M mutes. Actions are edge-triggered bits the main loop drains each frame.
(function (global) {
  'use strict';

  var ACTION_CONFIRM = 1;  // start / restart / resume
  var ACTION_PAUSE = 2;
  var ACTION_RESTART = 4;
  var ACTION_MUTE = 8;

  function createInput(canvas) {
    var mouseX = 640;
    var mouseY = 120;
    var mouseDown = false;
    var keyAim = 0;         // -1 left, +1 right, from arrow keys / A D
    var keyBeam = false;    // Space held
    var queued = 0;
    var keys = {};

    function canvasPoint(event) {
      var rect = canvas.getBoundingClientRect();
      return {
        x: ((event.clientX - rect.left) / rect.width) * 1280,
        y: ((event.clientY - rect.top) / rect.height) * 720,
      };
    }

    canvas.addEventListener('mousemove', function (event) {
      var p = canvasPoint(event);
      mouseX = p.x;
      mouseY = p.y;
    });
    canvas.addEventListener('mousedown', function (event) {
      if (event.button !== 0) return;
      var p = canvasPoint(event);
      mouseX = p.x;
      mouseY = p.y;
      mouseDown = true;
      queued |= ACTION_CONFIRM;
    });
    global.addEventListener('mouseup', function (event) {
      if (event.button === 0) mouseDown = false;
    });
    global.addEventListener('blur', function () { mouseDown = false; keyBeam = false; });

    global.addEventListener('keydown', function (event) {
      if (event.repeat) {
        if (event.code === 'Space') event.preventDefault();
        return;
      }
      keys[event.code] = true;
      if (event.code === 'Space') { keyBeam = true; queued |= ACTION_CONFIRM; event.preventDefault(); }
      if (event.code === 'Enter') queued |= ACTION_CONFIRM;
      if (event.code === 'KeyP' || event.code === 'Escape') queued |= ACTION_PAUSE;
      if (event.code === 'KeyR') queued |= ACTION_RESTART;
      if (event.code === 'KeyM') queued |= ACTION_MUTE;
      if (event.code === 'ArrowLeft' || event.code === 'ArrowRight' || event.code === 'ArrowUp' || event.code === 'ArrowDown') {
        event.preventDefault();
      }
    });
    global.addEventListener('keyup', function (event) {
      keys[event.code] = false;
      if (event.code === 'Space') keyBeam = false;
    });

    return {
      /** Aim angle (radians) from the lamp room to the mouse. */
      aimAngle: function (ox, oy) { return Math.atan2(mouseY - oy, mouseX - ox); },
      /** -1 / 0 / +1 keyboard swing, from arrows or A/D. */
      keyAim: function () {
        var left = keys.ArrowLeft || keys.KeyA;
        var right = keys.ArrowRight || keys.KeyD;
        return (right ? 1 : 0) - (left ? 1 : 0);
      },
      /** True while the player holds the beam on (mouse or Space). */
      beamHeld: function () { return mouseDown || keyBeam; },
      mouse: function () { return { x: mouseX, y: mouseY }; },
      /** Drain the queued edge-triggered actions. */
      takeActions: function () {
        var taken = queued;
        queued = 0;
        return taken;
      },
      // Re-exported so the main loop and the autopilot share the same bits.
      ACTION_CONFIRM: ACTION_CONFIRM,
      ACTION_PAUSE: ACTION_PAUSE,
      ACTION_RESTART: ACTION_RESTART,
      ACTION_MUTE: ACTION_MUTE,
    };
  }

  global.LUMEN_INPUT = {
    createInput: createInput,
    ACTION_CONFIRM: ACTION_CONFIRM,
    ACTION_PAUSE: ACTION_PAUSE,
    ACTION_RESTART: ACTION_RESTART,
    ACTION_MUTE: ACTION_MUTE,
  };
})(typeof window !== 'undefined' ? window : globalThis);
