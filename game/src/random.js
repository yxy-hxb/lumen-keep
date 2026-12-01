// Lumen Keep — a tiny seeded random generator (mulberry32) so a screenshot
// seed always replays the same sea, and the plain helpers the world uses.
(function (global) {
  'use strict';

  /** A seeded RNG: the same seed always deals the same stream of numbers. */
  function createRandom(seed) {
    var state = (seed >>> 0) || 1;
    function next() {
      state = (state + 0x6d2b79f5) >>> 0;
      var t = state;
      t = Math.imul(t ^ (t >>> 15), t | 1);
      t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    }
    return {
      next: next,
      /** A number in [min, max). */
      range: function (min, max) { return min + next() * (max - min); },
      /** An integer in [min, max]. */
      int: function (min, max) { return min + Math.floor(next() * (max - min + 1)); },
      /** One element of an array, uniformly. */
      pick: function (items) { return items[Math.floor(next() * items.length)]; },
    };
  }

  /** Clamp a value into [min, max]. */
  function clamp(value, min, max) {
    return value < min ? min : value > max ? max : value;
  }

  /** Shortest signed turn from angle `from` to angle `to`, in radians. */
  function angleDelta(from, to) {
    var d = (to - from) % (Math.PI * 2);
    if (d > Math.PI) d -= Math.PI * 2;
    if (d < -Math.PI) d += Math.PI * 2;
    return d;
  }

  /** Distance between two points. */
  function distance(x1, y1, x2, y2) {
    var dx = x2 - x1;
    var dy = y2 - y1;
    return Math.sqrt(dx * dx + dy * dy);
  }

  global.LUMEN_RANDOM = {
    createRandom: createRandom,
    clamp: clamp,
    angleDelta: angleDelta,
    distance: distance,
  };
})(typeof window !== 'undefined' ? window : globalThis);
