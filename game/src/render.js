// Lumen Keep — everything the player sees, drawn with canvas paths only:
// no images, no fonts loaded, no external files. Night sea, a rocky islet,
// the lighthouse and its beam, five kinds of ship, and a HUD that reads at
// a glance: score top centre, lives top left, wave top right, heat below.
(function (global) {
  'use strict';

  var CFG = global.LUMEN_CONFIG;
  var R = global.LUMEN_RANDOM;
  var clamp = R.clamp;

  var SCREEN_TITLE = 'title';
  var SCREEN_PLAY = 'play';
  var SCREEN_PAUSED = 'paused';
  var SCREEN_OVER = 'over';

  function createRenderer(canvas) {
    var ctx = canvas.getContext('2d');
    var W = CFG.WIDTH;
    var H = CFG.HEIGHT;

    function roundRect(x, y, w, h, r) {
      ctx.beginPath();
      ctx.moveTo(x + r, y);
      ctx.arcTo(x + w, y, x + w, y + h, r);
      ctx.arcTo(x + w, y + h, x, y + h, r);
      ctx.arcTo(x, y + h, x, y, r);
      ctx.arcTo(x, y, x + w, y, r);
      ctx.closePath();
    }

    // ---- background: night sea with slow swells and a moonlit horizon ----
    function drawSea(time) {
      var g = ctx.createLinearGradient(0, 0, 0, H);
      g.addColorStop(0, '#071a30');
      g.addColorStop(0.55, '#0a2a4a');
      g.addColorStop(1, '#04101d');
      ctx.fillStyle = g;
      ctx.fillRect(0, 0, W, H);

      // Moon glow, upper right.
      var moon = ctx.createRadialGradient(1120, 96, 8, 1120, 96, 190);
      moon.addColorStop(0, 'rgba(255, 244, 200, 0.85)');
      moon.addColorStop(0.25, 'rgba(255, 244, 200, 0.22)');
      moon.addColorStop(1, 'rgba(255, 244, 200, 0)');
      ctx.fillStyle = moon;
      ctx.fillRect(900, -40, 440, 340);
      ctx.fillStyle = '#fff3c4';
      ctx.beginPath();
      ctx.arc(1120, 96, 30, 0, Math.PI * 2);
      ctx.fill();

      // Swell lines drifting across the water.
      ctx.strokeStyle = 'rgba(120, 190, 235, 0.13)';
      ctx.lineWidth = 2;
      for (var i = 0; i < 9; i += 1) {
        var y = 60 + i * 74;
        var phase = time * (0.25 + i * 0.03) + i * 1.7;
        ctx.beginPath();
        for (var x = -20; x <= W + 20; x += 24) {
          var yy = y + Math.sin(x * 0.012 + phase) * 7;
          if (x === -20) ctx.moveTo(x, yy);
          else ctx.lineTo(x, yy);
        }
        ctx.stroke();
      }

      // Faint stars above the horizon.
      ctx.fillStyle = 'rgba(255, 255, 255, 0.5)';
      for (var s = 0; s < 40; s += 1) {
        var sx = (s * 397) % W;
        var sy = (s * 173) % 150;
        var tw = 0.25 + 0.25 * Math.sin(time * 2 + s);
        ctx.globalAlpha = tw;
        ctx.fillRect(sx, sy, 2, 2);
      }
      ctx.globalAlpha = 1;
    }

    // ---- the islet and the lighthouse ----
    function drawKeep(time, beamAngle) {
      // Rock.
      ctx.fillStyle = '#1d2f42';
      ctx.beginPath();
      ctx.ellipse(CFG.KEEP_X, CFG.KEEP_Y + 18, CFG.KEEP_RADIUS + 26, 30, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#2c465e';
      ctx.beginPath();
      ctx.ellipse(CFG.KEEP_X - 8, CFG.KEEP_Y + 12, CFG.KEEP_RADIUS + 12, 20, 0, 0, Math.PI * 2);
      ctx.fill();

      // Tower: white bands, dark roof, lamp room glowing.
      var x = CFG.KEEP_X;
      var top = CFG.BEAM_ORIGIN_Y;
      var base = CFG.KEEP_Y + 6;
      ctx.fillStyle = '#f4f1e6';
      ctx.beginPath();
      ctx.moveTo(x - 20, base);
      ctx.lineTo(x - 13, top + 22);
      ctx.lineTo(x + 13, top + 22);
      ctx.lineTo(x + 20, base);
      ctx.closePath();
      ctx.fill();
      ctx.fillStyle = '#d63c2e';
      ctx.fillRect(x - 18, base - 26, 36, 14);
      ctx.fillRect(x - 15, top + 44, 30, 12);
      ctx.fillStyle = '#22303f';
      ctx.beginPath();
      ctx.moveTo(x - 16, top + 22);
      ctx.lineTo(x, top + 2);
      ctx.lineTo(x + 16, top + 22);
      ctx.closePath();
      ctx.fill();
      // Lamp room: a bright core that pulses gently.
      var pulse = 0.75 + 0.25 * Math.sin(time * 3);
      var glow = ctx.createRadialGradient(x, top + 14, 2, x, top + 14, 46);
      glow.addColorStop(0, 'rgba(255, 240, 170, ' + (0.9 * pulse) + ')');
      glow.addColorStop(1, 'rgba(255, 240, 170, 0)');
      ctx.fillStyle = glow;
      ctx.fillRect(x - 48, top - 34, 96, 96);
      ctx.fillStyle = '#ffe98a';
      ctx.beginPath();
      ctx.arc(x, top + 14, 9, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#fffbe8';
      ctx.beginPath();
      ctx.arc(x, top + 14, 4, 0, Math.PI * 2);
      ctx.fill();
    }

    // ---- the beam: a wedge of light from the lamp room ----
    function drawBeam(state) {
      if (!state.beamLit) return;
      var ox = CFG.KEEP_X;
      var oy = CFG.BEAM_ORIGIN_Y + 14;
      var a = state.beamAngle;
      var half = global.LUMEN_POWERUPS.beamHalfAngle(state);
      var len = CFG.BEAM_LENGTH;
      var g = ctx.createRadialGradient(ox, oy, 10, ox, oy, len);
      g.addColorStop(0, 'rgba(255, 244, 180, 0.7)');
      g.addColorStop(0.6, 'rgba(255, 236, 140, 0.34)');
      g.addColorStop(1, 'rgba(255, 236, 140, 0)');
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.moveTo(ox, oy);
      ctx.arc(ox, oy, len, a - half, a + half);
      ctx.closePath();
      ctx.fill();
      // Hot core of the beam.
      ctx.strokeStyle = 'rgba(255, 250, 210, 0.85)';
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.moveTo(ox, oy);
      ctx.lineTo(ox + Math.cos(a) * len, oy + Math.sin(a) * len);
      ctx.stroke();
    }

    // ---- ships: each kind has its own bold silhouette ----
    function drawEnemy(e, time) {
      // The flagship draws itself in world coordinates, not the ship frame.
      if (e.kind === 'dreadnought') {
        global.LUMEN_DREADNOUGHT.drawDreadnought(ctx, e, time);
        return;
      }
      var def = CFG.KINDS[e.kind];
      var x = e.x;
      var y = e.y;
      var heading = Math.atan2(CFG.KEEP_Y - y, CFG.KEEP_X - x);
      ctx.save();
      ctx.translate(x, y);
      ctx.rotate(heading);

      // Wake: a faint pale ring under every ship, so dark hulls still read
      // against the dark sea.
      ctx.fillStyle = 'rgba(160, 210, 240, 0.10)';
      ctx.beginPath();
      ctx.ellipse(0, 6, e.radius + 12, (e.radius + 12) * 0.45, 0, 0, Math.PI * 2);
      ctx.fill();

      // Danger ring: the nearer a ship is to the keep, the louder its ring.
      var keepDist = R.distance(x, y, CFG.KEEP_X, CFG.KEEP_Y);
      if (keepDist < 320 && e.kind !== 'crate') {
        ctx.strokeStyle = 'rgba(255, 70, 50, ' + (0.55 - keepDist / 700) + ')';
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.arc(0, 0, e.radius + 10 + Math.sin(time * 6) * 2, 0, Math.PI * 2);
        ctx.stroke();
      }

      if (e.kind === 'skiff') {
        ctx.fillStyle = '#8a5a2e';
        ctx.beginPath();
        ctx.moveTo(-16, -9); ctx.lineTo(16, 0); ctx.lineTo(-16, 9);
        ctx.closePath(); ctx.fill();
        ctx.strokeStyle = '#ffd94d';
        ctx.lineWidth = 2;
        ctx.stroke();
        ctx.fillStyle = '#ffe14d';
        ctx.beginPath();
        ctx.moveTo(-4, -4); ctx.lineTo(10, -24); ctx.lineTo(10, -4);
        ctx.closePath(); ctx.fill();
        ctx.fillStyle = '#2b1a0c';
        ctx.fillRect(-2, -26, 2, 26);
      } else if (e.kind === 'mote') {
        ctx.fillStyle = def.glow;
        ctx.beginPath();
        ctx.arc(0, 0, e.radius, 0, Math.PI * 2);
        ctx.fill();
        ctx.strokeStyle = def.color;
        ctx.lineWidth = 2;
        for (var s = 0; s < 6; s += 1) {
          var sa = (s / 6) * Math.PI * 2 + time * 2;
          ctx.beginPath();
          ctx.moveTo(Math.cos(sa) * e.radius, Math.sin(sa) * e.radius);
          ctx.lineTo(Math.cos(sa) * (e.radius + 6), Math.sin(sa) * (e.radius + 6));
          ctx.stroke();
        }
        ctx.fillStyle = '#ffffff';
        ctx.beginPath();
        ctx.arc(0, 0, 3, 0, Math.PI * 2);
        ctx.fill();
      } else if (e.kind === 'barge') {
        ctx.fillStyle = '#3a2a22';
        roundRect(-26, -16, 52, 32, 6);
        ctx.fill();
        ctx.fillStyle = '#ff7a59';
        ctx.fillRect(-20, -11, 14, 10);
        ctx.fillStyle = '#ffd94d';
        ctx.fillRect(-4, -11, 14, 10);
        ctx.fillStyle = '#4de3ff';
        ctx.fillRect(12, -11, 12, 10);
        ctx.fillStyle = '#2b1a12';
        ctx.beginPath();
        ctx.moveTo(26, -8); ctx.lineTo(34, 0); ctx.lineTo(26, 8);
        ctx.closePath(); ctx.fill();
      } else if (e.kind === 'wraith') {
        ctx.globalAlpha = 0.85 + 0.15 * Math.sin(time * 4 + e.wobblePhase);
        ctx.fillStyle = def.color;
        ctx.beginPath();
        ctx.moveTo(-22, -10); ctx.lineTo(18, 0); ctx.lineTo(-22, 10);
        ctx.closePath(); ctx.fill();
        ctx.fillStyle = def.glow;
        ctx.beginPath();
        ctx.moveTo(-6, -14); ctx.lineTo(4, -26); ctx.lineTo(6, -12);
        ctx.closePath(); ctx.fill();
        ctx.fillStyle = '#ffffff';
        ctx.beginPath(); ctx.arc(8, -4, 2.5, 0, Math.PI * 2); ctx.fill();
        ctx.beginPath(); ctx.arc(8, 4, 2.5, 0, Math.PI * 2); ctx.fill();
        ctx.globalAlpha = 1;
      } else if (e.kind === 'crate') {
        var bob = Math.sin(time * 2.5 + e.wobblePhase) * 3;
        ctx.translate(0, bob);
        ctx.fillStyle = '#0e5f7a';
        roundRect(-13, -13, 26, 26, 4);
        ctx.fill();
        ctx.strokeStyle = '#4de3ff';
        ctx.lineWidth = 2;
        ctx.stroke();
        ctx.strokeStyle = '#bff4ff';
        ctx.beginPath();
        ctx.moveTo(-13, 0); ctx.lineTo(13, 0);
        ctx.moveTo(0, -13); ctx.lineTo(0, 13);
        ctx.stroke();
        ctx.fillStyle = '#ffffff';
        ctx.font = 'bold 13px sans-serif';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText('❄', 0, 1);
      } else if (e.kind === 'splitter') {
        // A pink spiked hull that bursts into motes when it sinks.
        ctx.fillStyle = '#ff9de2';
        ctx.beginPath();
        for (var p = 0; p < 8; p += 1) {
          var pa = (p / 8) * Math.PI * 2 + time * 1.5;
          var pr = p % 2 === 0 ? e.radius + 6 : e.radius - 2;
          var px2 = Math.cos(pa) * pr;
          var py2 = Math.sin(pa) * pr;
          if (p === 0) ctx.moveTo(px2, py2);
          else ctx.lineTo(px2, py2);
        }
        ctx.closePath(); ctx.fill();
        ctx.strokeStyle = '#d63c9e';
        ctx.lineWidth = 2;
        ctx.stroke();
        ctx.fillStyle = '#ffffff';
        ctx.beginPath();
        ctx.arc(0, 0, 5, 0, Math.PI * 2);
        ctx.fill();
      }

      // Hull pips above armoured ships, and a white flash while being scorched.
      if (e.maxHull > 1) {
        for (var h = 0; h < e.maxHull; h += 1) {
          ctx.fillStyle = h < e.hull ? '#ffd94d' : 'rgba(255,255,255,0.25)';
          ctx.fillRect(-e.maxHull * 5 + h * 10, -e.radius - 14, 8, 4);
        }
      }
      if (e.flash > 0) {
        ctx.globalAlpha = 0.65;
        ctx.fillStyle = '#ffffff';
        ctx.beginPath();
        ctx.arc(0, 0, e.radius + 2, 0, Math.PI * 2);
        ctx.fill();
        ctx.globalAlpha = 1;
      }
      ctx.restore();
    }

    function drawParticles(state) {
      for (var i = 0; i < state.particles.length; i += 1) {
        var p = state.particles[i];
        ctx.globalAlpha = clamp(p.life / p.maxLife, 0, 1);
        ctx.fillStyle = p.color;
        ctx.beginPath();
        ctx.arc(p.x, p.y, p.size, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.globalAlpha = 1;
    }

    function drawPowerups(state) {
      for (var i = 0; i < state.powerups.length; i += 1) {
        var orb = state.powerups[i];
        var def = global.LUMEN_POWERUPS.POWERUP_TYPES[orb.type];
        var bob = Math.sin(state.time * 2.5 + orb.wobblePhase) * 3;
        var pulse = 0.7 + 0.3 * Math.sin(state.time * 5 + orb.wobblePhase);
        ctx.globalAlpha = Math.min(1, orb.life / 2) * pulse;
        var glow = ctx.createRadialGradient(orb.x, orb.y + bob, 2, orb.x, orb.y + bob, 34);
        glow.addColorStop(0, def.glow);
        glow.addColorStop(1, 'rgba(0,0,0,0)');
        ctx.fillStyle = glow;
        ctx.fillRect(orb.x - 34, orb.y + bob - 34, 68, 68);
        ctx.fillStyle = def.color;
        ctx.beginPath();
        ctx.arc(orb.x, orb.y + bob, orb.radius, 0, Math.PI * 2);
        ctx.fill();
        ctx.strokeStyle = '#ffffff';
        ctx.lineWidth = 2;
        ctx.stroke();
        ctx.fillStyle = '#04101d';
        ctx.font = 'bold 14px sans-serif';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        var letter = orb.type === 'wide' ? 'W' : orb.type === 'frost' ? 'F' : orb.type === 'shield' ? 'S' : '2x';
        ctx.fillText(letter, orb.x, orb.y + bob + 1);
        ctx.globalAlpha = 1;
      }
    }

    function drawFloats(state) {
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      for (var i = 0; i < state.floats.length; i += 1) {
        var f = state.floats[i];
        ctx.globalAlpha = clamp(f.life / CFG.FLOAT_TEXT_LIFE, 0, 1);
        ctx.font = 'bold 20px sans-serif';
        ctx.fillStyle = f.color;
        ctx.fillText(f.text, f.x, f.y);
      }
      ctx.globalAlpha = 1;
    }

    // ---- HUD: score top centre, lives top left, wave top right, heat below ----
    function drawHud(state, best) {
      ctx.textBaseline = 'alphabetic';
      // Score, big and centred.
      ctx.textAlign = 'center';
      ctx.fillStyle = 'rgba(4, 16, 29, 0.55)';
      roundRect(W / 2 - 150, 10, 300, 64, 10);
      ctx.fill();
      ctx.fillStyle = '#8fb8d8';
      ctx.font = 'bold 13px sans-serif';
      ctx.fillText('S C O R E', W / 2, 32);
      ctx.fillStyle = '#ffffff';
      ctx.font = 'bold 34px sans-serif';
      ctx.fillText(String(state.score), W / 2, 64);
      if (best > 0) {
        ctx.fillStyle = '#8fb8d8';
        ctx.font = 'bold 12px sans-serif';
        ctx.fillText('BEST ' + best, W / 2, 88);
      }

      // Lives as hearts, top left.
      ctx.textAlign = 'left';
      ctx.fillStyle = 'rgba(4, 16, 29, 0.55)';
      roundRect(14, 10, 190, 44, 10);
      ctx.fill();
      ctx.font = 'bold 13px sans-serif';
      ctx.fillStyle = '#8fb8d8';
      ctx.fillText('LIVES', 26, 27);
      for (var i = 0; i < CFG.MAX_LIVES; i += 1) {
        var hx = 30 + i * 28;
        var hy = 40;
        ctx.fillStyle = i < state.lives ? '#ff5a6e' : 'rgba(255,255,255,0.16)';
        ctx.beginPath();
        ctx.moveTo(hx, hy + 5);
        ctx.bezierCurveTo(hx - 8, hy - 3, hx - 5, hy - 10, hx, hy - 4);
        ctx.bezierCurveTo(hx + 5, hy - 10, hx + 8, hy - 3, hx, hy + 5);
        ctx.fill();
      }

      // Wave, top right.
      ctx.textAlign = 'right';
      ctx.fillStyle = 'rgba(4, 16, 29, 0.55)';
      roundRect(W - 204, 10, 190, 44, 10);
      ctx.fill();
      ctx.fillStyle = '#8fb8d8';
      ctx.font = 'bold 13px sans-serif';
      ctx.fillText('WAVE', W - 110, 27);
      ctx.fillStyle = '#ffffff';
      ctx.font = 'bold 26px sans-serif';
      ctx.fillText(String(state.wave), W - 34, 42);

      // Combo, under the score when it is live.
      if (state.comboMult >= 2) {
        ctx.textAlign = 'center';
        ctx.fillStyle = '#4de3ff';
        ctx.font = 'bold 18px sans-serif';
        ctx.fillText('COMBO x' + state.comboMult, W / 2, 112);
      }

      // Active power-up, under the combo: name and seconds left.
      if (state.power) {
        var py = state.comboMult >= 2 ? 136 : 112;
        ctx.textAlign = 'center';
        ctx.fillStyle = 'rgba(4, 16, 29, 0.55)';
        roundRect(W / 2 - 110, py - 16, 220, 26, 8);
        ctx.fill();
        var pdef = global.LUMEN_POWERUPS.POWERUP_TYPES[state.power.type];
        ctx.fillStyle = pdef.color;
        ctx.font = 'bold 15px sans-serif';
        var ptext = state.power.label;
        if (state.power.timer > 0) ptext += ' ' + Math.ceil(state.power.timer) + 's';
        ctx.fillText(ptext, W / 2, py + 3);
      }

      // The flagship's hull, top centre, while it lives.
      if (state.boss) {
        var bw2 = 320;
        var bx2 = W / 2 - bw2 / 2;
        var by2 = 168;
        ctx.textAlign = 'center';
        ctx.fillStyle = '#ff4d6d';
        ctx.font = 'bold 15px sans-serif';
        ctx.fillText('DREADNOUGHT', W / 2, by2 - 8);
        ctx.fillStyle = 'rgba(255,255,255,0.18)';
        roundRect(bx2, by2, bw2, 10, 5);
        ctx.fill();
        var bossFrac = Math.max(0, state.boss.hull / state.boss.maxHull);
        ctx.fillStyle = '#ff4d6d';
        if (bossFrac > 0.01) {
          roundRect(bx2, by2, Math.max(10, bw2 * bossFrac), 10, 5);
          ctx.fill();
        }
      }

      // Heat gauge, bottom centre: label above the bar, never under it.
      var bw = 260;
      var bx = W / 2 - bw / 2;
      var by = H - 30;
      ctx.textAlign = 'center';
      ctx.fillStyle = 'rgba(4, 16, 29, 0.55)';
      roundRect(bx - 14, by - 26, bw + 28, 44, 8);
      ctx.fill();
      if (state.overheated) {
        ctx.fillStyle = '#ff5a3c';
        ctx.font = 'bold 14px sans-serif';
        ctx.fillText('OVERHEATED — LET IT COOL', W / 2, by - 12);
      } else {
        ctx.fillStyle = '#8fb8d8';
        ctx.font = 'bold 12px sans-serif';
        ctx.fillText('LAMP HEAT', W / 2, by - 12);
      }
      ctx.fillStyle = 'rgba(255,255,255,0.18)';
      roundRect(bx, by, bw, 10, 5);
      ctx.fill();
      var heatFrac = state.heat / 100;
      ctx.fillStyle = state.overheated ? '#ff3b30' : heatFrac > 0.75 ? '#ff9d00' : '#4de3ff';
      if (heatFrac > 0.01) {
        roundRect(bx, by, Math.max(10, bw * heatFrac), 10, 5);
        ctx.fill();
      }
    }

    function drawBanner(state) {
      if (state.bannerTimer <= 0 || !state.banner) return;
      ctx.globalAlpha = clamp(state.bannerTimer, 0, 1);
      ctx.textAlign = 'center';
      ctx.fillStyle = '#ffffff';
      ctx.font = 'bold 44px sans-serif';
      ctx.fillText(state.banner, W / 2, 190);
      ctx.globalAlpha = 1;
    }

    function dim() {
      ctx.fillStyle = 'rgba(2, 8, 16, 0.62)';
      ctx.fillRect(0, 0, W, H);
    }

    function panel(cx, cy, w, h) {
      ctx.fillStyle = 'rgba(4, 18, 34, 0.92)';
      roundRect(cx - w / 2, cy - h / 2, w, h, 14);
      ctx.fill();
      ctx.strokeStyle = 'rgba(120, 190, 235, 0.35)';
      ctx.lineWidth = 2;
      ctx.stroke();
    }

    function drawTitle(state, best) {
      dim();
      panel(W / 2, H / 2 - 10, 640, 460);
      ctx.textAlign = 'center';
      ctx.fillStyle = '#ffe98a';
      ctx.font = 'bold 58px sans-serif';
      ctx.fillText('LUMEN KEEP', W / 2, H / 2 - 132);
      ctx.fillStyle = '#4de3ff';
      ctx.font = 'bold 19px sans-serif';
      ctx.fillText('Hold the light. Sink the ships. Guard the rock.', W / 2, H / 2 - 96);
      ctx.fillStyle = '#dfeefc';
      ctx.font = '16px sans-serif';
      ctx.fillText('MOUSE aims the beam  •  HOLD CLICK or SPACE to shine it', W / 2, H / 2 - 48);
      ctx.fillText('The lamp overheats — let it cool. Ships that ram the keep cost a life.', W / 2, H / 2 - 20);
      ctx.fillStyle = '#ffd94d';
      ctx.font = 'bold 16px sans-serif';
      ctx.fillText('Sink them CLOSE to the keep for x3 points — risk pays.', W / 2, H / 2 + 12);
      ctx.fillStyle = '#ff9de2';
      ctx.font = 'bold 16px sans-serif';
      ctx.fillText('Every 5th wave a DREADNOUGHT sails in — sink it for a life back.', W / 2, H / 2 + 38);
      ctx.fillStyle = '#4de3ff';
      ctx.font = '16px sans-serif';
      ctx.fillText('Beam a glowing orb to grab it: WIDE beam, FROST, SHIELD, DOUBLE score.', W / 2, H / 2 + 64);
      ctx.fillStyle = '#8fb8d8';
      ctx.font = '15px sans-serif';
      ctx.fillText('R restart  •  P pause  •  M mute', W / 2, H / 2 + 92);
      if (best > 0) {
        ctx.fillStyle = '#ffffff';
        ctx.font = 'bold 17px sans-serif';
        ctx.fillText('BEST SCORE  ' + best, W / 2, H / 2 + 120);
      }
      ctx.fillStyle = '#ffe98a';
      ctx.font = 'bold 22px sans-serif';
      ctx.fillText('— CLICK OR PRESS SPACE TO BEGIN —', W / 2, H / 2 + 158);
    }

    function drawPaused() {
      dim();
      panel(W / 2, H / 2, 420, 170);
      ctx.textAlign = 'center';
      ctx.fillStyle = '#ffffff';
      ctx.font = 'bold 40px sans-serif';
      ctx.fillText('PAUSED', W / 2, H / 2 - 8);
      ctx.fillStyle = '#8fb8d8';
      ctx.font = '16px sans-serif';
      ctx.fillText('Press P or click to keep the light on', W / 2, H / 2 + 32);
    }

    function drawOver(state, best) {
      dim();
      panel(W / 2, H / 2, 620, 380);
      ctx.textAlign = 'center';
      ctx.fillStyle = '#ff5a6e';
      ctx.font = 'bold 46px sans-serif';
      ctx.fillText('THE LIGHT GOES OUT', W / 2, H / 2 - 118);
      ctx.fillStyle = '#dfeefc';
      ctx.font = '18px sans-serif';
      ctx.fillText(state.deathCause ? 'The last blow: ' + state.deathCause + '.' : 'The keep has fallen.', W / 2, H / 2 - 78);
      ctx.fillStyle = '#8fb8d8';
      ctx.font = 'bold 14px sans-serif';
      ctx.fillText('FINAL SCORE', W / 2, H / 2 - 34);
      ctx.fillStyle = '#ffffff';
      ctx.font = 'bold 64px sans-serif';
      ctx.fillText(String(state.score), W / 2, H / 2 + 32);
      ctx.fillStyle = '#8fb8d8';
      ctx.font = '16px sans-serif';
      ctx.fillText('WAVE ' + state.wave + '  •  ' + state.kills + ' SHIPS SUNK  •  BEST ' + Math.max(best, state.score), W / 2, H / 2 + 66);
      ctx.fillStyle = '#ffe98a';
      ctx.font = 'bold 21px sans-serif';
      ctx.fillText('— PRESS R OR CLICK TO LIGHT IT AGAIN —', W / 2, H / 2 + 118);
    }

    function draw(state, screen, best) {
      ctx.save();
      if (state.shake > 0.5) {
        var s = state.shake;
        ctx.translate((Math.random() - 0.5) * s, (Math.random() - 0.5) * s);
      }
      drawSea(state.time);
      drawBeam(state);
      for (var i = 0; i < state.enemies.length; i += 1) drawEnemy(state.enemies[i], state.time);
      drawPowerups(state);
      drawKeep(state.time, state.beamAngle);
      drawParticles(state);
      drawFloats(state);
      drawHud(state, best);
      drawBanner(state);
      if (screen === SCREEN_TITLE) drawTitle(state, best);
      else if (screen === SCREEN_PAUSED) drawPaused();
      else if (screen === SCREEN_OVER) drawOver(state, best);
      ctx.restore();
    }

    return {
      draw: draw,
      SCREEN_TITLE: SCREEN_TITLE,
      SCREEN_PLAY: SCREEN_PLAY,
      SCREEN_PAUSED: SCREEN_PAUSED,
      SCREEN_OVER: SCREEN_OVER,
    };
  }

  global.LUMEN_RENDER = {
    createRenderer: createRenderer,
    SCREEN_TITLE: SCREEN_TITLE,
    SCREEN_PLAY: SCREEN_PLAY,
    SCREEN_PAUSED: SCREEN_PAUSED,
    SCREEN_OVER: SCREEN_OVER,
  };
})(typeof window !== 'undefined' ? window : globalThis);
