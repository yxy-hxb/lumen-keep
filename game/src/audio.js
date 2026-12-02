// Lumen Keep — every sound is synthesised with WebAudio: no audio files,
// no network. A small synth board: one master gain, a beam hum that follows
// the lamp, and one-shot blips for hits, sinks, horns and the game over.
(function (global) {
  'use strict';

  function createAudio() {
    var ctx = null;
    var master = null;
    var beamOsc = null;
    var beamGain = null;
    var beamFilter = null;
    var muted = false;
    var unlocked = false;

    /** Create the context on first user gesture (browsers demand that). */
    function unlock() {
      if (unlocked) return;
      try {
        var AC = global.AudioContext || global.webkitAudioContext;
        if (!AC) return;
        ctx = new AC();
        master = ctx.createGain();
        master.gain.value = 0.5;
        master.connect(ctx.destination);
        // The beam's steady hum: a low sawtooth through a low-pass filter.
        beamOsc = ctx.createOscillator();
        beamOsc.type = 'sawtooth';
        beamOsc.frequency.value = 58;
        beamFilter = ctx.createBiquadFilter();
        beamFilter.type = 'lowpass';
        beamFilter.frequency.value = 320;
        beamGain = ctx.createGain();
        beamGain.gain.value = 0;
        beamOsc.connect(beamFilter);
        beamFilter.connect(beamGain);
        beamGain.connect(master);
        beamOsc.start();
        unlocked = true;
      } catch (e) {
        ctx = null;
      }
    }

    function now() { return ctx ? ctx.currentTime : 0; }

    /** A short tone that slides from `from` Hz to `to` Hz. */
    function blip(from, to, seconds, type, volume, when) {
      if (!ctx || muted) return;
      var t0 = now() + (when || 0);
      var osc = ctx.createOscillator();
      var gain = ctx.createGain();
      osc.type = type || 'square';
      osc.frequency.setValueAtTime(from, t0);
      osc.frequency.exponentialRampToValueAtTime(Math.max(1, to), t0 + seconds);
      gain.gain.setValueAtTime(volume || 0.16, t0);
      gain.gain.exponentialRampToValueAtTime(0.001, t0 + seconds);
      osc.connect(gain);
      gain.connect(master);
      osc.start(t0);
      osc.stop(t0 + seconds + 0.02);
    }

    /** A burst of filtered noise, for sinks and impacts. */
    function noise(seconds, volume, cutoff, when) {
      if (!ctx || muted) return;
      var t0 = now() + (when || 0);
      var length = Math.max(1, Math.floor(ctx.sampleRate * seconds));
      var buffer = ctx.createBuffer(1, length, ctx.sampleRate);
      var data = buffer.getChannelData(0);
      for (var i = 0; i < length; i += 1) data[i] = (Math.random() * 2 - 1) * (1 - i / length);
      var src = ctx.createBufferSource();
      src.buffer = buffer;
      var filter = ctx.createBiquadFilter();
      filter.type = 'lowpass';
      filter.frequency.value = cutoff || 900;
      var gain = ctx.createGain();
      gain.gain.setValueAtTime(volume || 0.25, t0);
      gain.gain.exponentialRampToValueAtTime(0.001, t0 + seconds);
      src.connect(filter);
      filter.connect(gain);
      gain.connect(master);
      src.start(t0);
    }

    return {
      unlock: unlock,
      toggleMute: function () {
        muted = !muted;
        if (master) master.gain.value = muted ? 0 : 0.5;
        return muted;
      },
      isMuted: function () { return muted; },
      /** The lamp hum follows the beam: 0 = dark, 1 = full blaze. */
      setBeam: function (level) {
        if (!ctx || muted) return;
        beamGain.gain.setTargetAtTime(level * 0.055, now(), 0.03);
        beamOsc.frequency.setTargetAtTime(58 + level * 26, now(), 0.05);
      },
      hit: function () { blip(880, 420, 0.07, 'square', 0.10); },
      sink: function (big) {
        noise(big ? 0.5 : 0.28, big ? 0.34 : 0.22, big ? 620 : 1100);
        blip(big ? 220 : 330, 52, big ? 0.5 : 0.3, 'triangle', 0.22);
      },
      ram: function () {
        noise(0.6, 0.4, 420);
        blip(140, 38, 0.55, 'sawtooth', 0.3);
      },
      overheat: function () { blip(520, 180, 0.35, 'square', 0.14); blip(520, 180, 0.35, 'square', 0.12, 0.18); },
      pickup: function () { blip(660, 660, 0.09, 'sine', 0.18); blip(990, 990, 0.14, 'sine', 0.18, 0.09); },
      horn: function () {
        blip(196, 196, 0.5, 'triangle', 0.2);
        blip(294, 294, 0.5, 'triangle', 0.16, 0.08);
      },
      /** The flagship's arrival: two low horn blasts, an octave apart. */
      boss: function () {
        blip(98, 98, 0.7, 'sawtooth', 0.26);
        blip(147, 147, 0.7, 'sawtooth', 0.2, 0.12);
        blip(98, 98, 0.7, 'sawtooth', 0.22, 0.5);
      },
      /** A grabbed power-up: a bright three-note chime. */
      powerup: function () {
        blip(523, 523, 0.1, 'sine', 0.18);
        blip(659, 659, 0.1, 'sine', 0.18, 0.08);
        blip(784, 784, 0.18, 'sine', 0.2, 0.16);
      },
      gameOver: function () {
        blip(392, 392, 0.4, 'triangle', 0.2);
        blip(311, 311, 0.4, 'triangle', 0.2, 0.35);
        blip(233, 116, 0.9, 'triangle', 0.22, 0.7);
      },
      start: function () { blip(262, 523, 0.22, 'triangle', 0.18); },
    };
  }

  global.LUMEN_AUDIO = { createAudio: createAudio };
})(typeof window !== 'undefined' ? window : globalThis);
