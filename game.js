(function () {
  "use strict";

  var canvas = document.getElementById("gameCanvas");
  var ctx = canvas.getContext("2d");

  var scoreVal = document.getElementById("scoreVal");
  var waveVal = document.getElementById("waveVal");
  var bestVal = document.getElementById("bestVal");
  var hpVal = document.getElementById("hpVal");
  var muteBtn = document.getElementById("muteBtn");
  var startOverlay = document.getElementById("startOverlay");
  var overOverlay = document.getElementById("overOverlay");
  var playBtn = document.getElementById("playBtn");
  var retryBtn = document.getElementById("retryBtn");
  var reviveBtn = document.getElementById("reviveBtn");
  var fWave = document.getElementById("fWave");
  var fScore = document.getElementById("fScore");
  var fBest = document.getElementById("fBest");

  var THUMB_MODE = window.location.search.indexOf("thumb=1") !== -1;

  var BEST_KEY = "asteroid_miner_best_v1";
  var bestScore = 0;
  try { bestScore = parseInt(window.localStorage.getItem(BEST_KEY) || "0", 10) || 0; } catch (e) {}
  bestVal.textContent = String(bestScore);

  var audioCtx = null;
  var muted = false;
  function tone(freq, dur, type, vol, slide) {
    if (muted) return;
    if (!audioCtx) {
      var AC = window.AudioContext || window.webkitAudioContext;
      if (AC) audioCtx = new AC();
    }
    if (!audioCtx) return;
    if (audioCtx.state === "suspended") audioCtx.resume().catch(function () {});
    var t = audioCtx.currentTime;
    var o = audioCtx.createOscillator();
    var g = audioCtx.createGain();
    o.type = type || "sawtooth";
    o.frequency.setValueAtTime(freq, t);
    if (slide) o.frequency.exponentialRampToValueAtTime(slide, t + dur);
    g.gain.setValueAtTime(vol || 0.08, t);
    g.gain.exponentialRampToValueAtTime(0.001, t + dur);
    o.connect(g);
    g.connect(audioCtx.destination);
    o.start(t);
    o.stop(t + dur + 0.02);
  }

  muteBtn.addEventListener("click", function () {
    muted = !muted;
    muteBtn.textContent = muted ? "SFX OFF" : "SFX ON";
  });

  var viewW = 1280;
  var viewH = 720;
  var stars = [];
  for (var s = 0; s < 90; s++) stars.push({ x: Math.random(), y: Math.random(), r: 0.7 + Math.random() * 1.5 });

  function resize() {
    var dpr = Math.min(window.devicePixelRatio || 1, 2);
    viewW = canvas.clientWidth || window.innerWidth || 1280;
    viewH = canvas.clientHeight || window.innerHeight || 720;
    canvas.width = Math.floor(viewW * dpr);
    canvas.height = Math.floor(viewH * dpr);
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  }
  window.addEventListener("resize", resize);
  resize();

  var state = "start";
  var ship = { x: 640, y: 360, vx: 0, vy: 0, ang: -Math.PI / 2, hp: 3, inv: 0, cd: 0 };
  var score = 0;
  var wave = 1;
  var rocks = [];
  var bullets = [];
  var crystals = [];
  var sparks = [];
  var revivedOnce = false;
  var runs = 0;
  var keys = {};
  var pointer = null;

  function makeRock(x, y, tier) {
    var r = tier === 3 ? 44 : tier === 2 ? 26 : 14;
    var a = Math.random() * Math.PI * 2;
    var spd = (tier === 3 ? 52 : tier === 2 ? 85 : 125) + wave * 6;
    var verts = [];
    for (var i = 0; i < 9; i++) {
      verts.push({ a: (i / 9) * Math.PI * 2, m: 0.76 + Math.random() * 0.34 });
    }
    return { x: x, y: y, vx: Math.cos(a) * spd, vy: Math.sin(a) * spd, r: r, tier: tier, rot: 0, vrot: (Math.random() - 0.5) * 2.2, verts: verts };
  }

  function spawnWave(w) {
    wave = w;
    rocks = [];
    var cnt = Math.min(9, 3 + w);
    for (var i = 0; i < cnt; i++) {
      var a = (i / cnt) * Math.PI * 2;
      var rx = (ship.x + Math.cos(a) * 280 + viewW) % viewW;
      var ry = (ship.y + Math.sin(a) * 220 + viewH) % viewH;
      rocks.push(makeRock(rx, ry, 3));
    }
    updateHud();
  }

  function updateHud() {
    scoreVal.textContent = String(score);
    waveVal.textContent = String(wave);
    if (score > bestScore) { bestScore = score; bestVal.textContent = String(bestScore); }
    var h = "";
    for (var i = 0; i < ship.hp; i++) h += "♥";
    hpVal.textContent = h || "—";
  }

  function startGame() {
    ship = { x: viewW * 0.5, y: viewH * 0.5, vx: 0, vy: 0, ang: -Math.PI / 2, hp: 3, inv: 1.5, cd: 0 };
    score = 0;
    bullets = [];
    crystals = [];
    sparks = [];
    revivedOnce = false;
    runs += 1;
    state = "playing";
    startOverlay.classList.add("hidden");
    overOverlay.classList.add("hidden");
    spawnWave(1);
  }

  function gameOver() {
    state = "over";
    try { window.localStorage.setItem(BEST_KEY, String(bestScore)); } catch (e) {}
    fWave.textContent = String(wave);
    fScore.textContent = String(score);
    fBest.textContent = String(bestScore);
    reviveBtn.classList.toggle("hidden", revivedOnce);
    overOverlay.classList.remove("hidden");
  }

  playBtn.addEventListener("click", startGame);
  retryBtn.addEventListener("click", function () {
    if (runs % 3 === 0 && window.PlayDeskAds) window.PlayDeskAds.request("interstitial", "restart", startGame);
    else startGame();
  });
  reviveBtn.addEventListener("click", function () {
    if (revivedOnce) return;
    var doRev = function () {
      revivedOnce = true;
      ship.hp = 2;
      ship.inv = 2.5;
      ship.x = viewW * 0.5; ship.y = viewH * 0.5;
      ship.vx = 0; ship.vy = 0;
      state = "playing";
      overOverlay.classList.add("hidden");
      updateHud();
    };
    if (window.PlayDeskAds) window.PlayDeskAds.request("rewarded", "revive", doRev);
    else doRev();
  });

  window.addEventListener("keydown", function (e) {
    keys[e.code] = true;
    if (e.code === "Space" && state === "start") { e.preventDefault(); startGame(); }
  });
  window.addEventListener("keyup", function (e) { keys[e.code] = false; });

  canvas.addEventListener("pointerdown", function (e) { pointer = { x: e.clientX, y: e.clientY }; });
  canvas.addEventListener("pointermove", function (e) { if (pointer) pointer = { x: e.clientX, y: e.clientY }; });
  window.addEventListener("pointerup", function () { pointer = null; });

  function fireLaser() {
    bullets.push({ x: ship.x + Math.cos(ship.ang) * 18, y: ship.y + Math.sin(ship.ang) * 18, vx: Math.cos(ship.ang) * 560, vy: Math.sin(ship.ang) * 560, life: 1.1 });
    ship.cd = 0.2;
    tone(580, 0.08, "square", 0.05, 220);
  }

  function wrap(o) {
    if (o.x < 0) o.x += viewW;
    if (o.x > viewW) o.x -= viewW;
    if (o.y < 0) o.y += viewH;
    if (o.y > viewH) o.y -= viewH;
  }

  function update(dt) {
    for (var sp = sparks.length - 1; sp >= 0; sp--) {
      sparks[sp].x += sparks[sp].vx * dt;
      sparks[sp].y += sparks[sp].vy * dt;
      sparks[sp].life -= dt;
      if (sparks[sp].life <= 0) sparks.splice(sp, 1);
    }
    if (state !== "playing") return;

    if (ship.inv > 0) ship.inv -= dt;
    if (ship.cd > 0) ship.cd -= dt;

    if (pointer) {
      ship.ang = Math.atan2(pointer.y - ship.y, pointer.x - ship.x);
      var distP = Math.hypot(pointer.x - ship.x, pointer.y - ship.y);
      if (distP > 40) {
        ship.vx += Math.cos(ship.ang) * 280 * dt;
        ship.vy += Math.sin(ship.ang) * 280 * dt;
      }
      if (ship.cd <= 0) fireLaser();
    } else {
      if (keys.ArrowLeft || keys.KeyA) ship.ang -= 4.2 * dt;
      if (keys.ArrowRight || keys.KeyD) ship.ang += 4.2 * dt;
      if (keys.ArrowUp || keys.KeyW) {
        ship.vx += Math.cos(ship.ang) * 320 * dt;
        ship.vy += Math.sin(ship.ang) * 320 * dt;
      }
      if (keys.Space && ship.cd <= 0) fireLaser();
    }

    ship.vx *= Math.pow(0.45, dt);
    ship.vy *= Math.pow(0.45, dt);
    ship.x += ship.vx * dt;
    ship.y += ship.vy * dt;
    wrap(ship);

    for (var b = bullets.length - 1; b >= 0; b--) {
      var bl = bullets[b];
      bl.x += bl.vx * dt; bl.y += bl.vy * dt; bl.life -= dt;
      wrap(bl);
      if (bl.life <= 0) { bullets.splice(b, 1); continue; }

      for (var r = rocks.length - 1; r >= 0; r--) {
        var rk = rocks[r];
        if (Math.hypot(bl.x - rk.x, bl.y - rk.y) < rk.r + 4) {
          bullets.splice(b, 1);
          rocks.splice(r, 1);
          score += rk.tier === 3 ? 50 : rk.tier === 2 ? 80 : 120;
          for (var k = 0; k < 10; k++) {
            var a = Math.random() * Math.PI * 2;
            sparks.push({ x: rk.x, y: rk.y, vx: Math.cos(a) * 140, vy: Math.sin(a) * 140, life: 0.35, max: 0.35, col: "#c084fc" });
          }
          if (rk.tier > 1) {
            rocks.push(makeRock(rk.x, rk.y, rk.tier - 1));
            rocks.push(makeRock(rk.x, rk.y, rk.tier - 1));
          } else {
            crystals.push({ x: rk.x, y: rk.y, life: 8 });
          }
          tone(170, 0.16, "sawtooth", 0.09, 55);
          updateHud();
          break;
        }
      }
    }

    for (var c = crystals.length - 1; c >= 0; c--) {
      crystals[c].life -= dt;
      if (Math.hypot(ship.x - crystals[c].x, ship.y - crystals[c].y) < 28) {
        score += 150;
        crystals.splice(c, 1);
        tone(760, 0.1, "sine", 0.09, 1140);
        updateHud();
      } else if (crystals[c].life <= 0) {
        crystals.splice(c, 1);
      }
    }

    for (var i = 0; i < rocks.length; i++) {
      var rk2 = rocks[i];
      rk2.x += rk2.vx * dt; rk2.y += rk2.vy * dt; rk2.rot += rk2.vrot * dt;
      wrap(rk2);
      if (ship.inv <= 0 && Math.hypot(ship.x - rk2.x, ship.y - rk2.y) < rk2.r + 12) {
        ship.hp -= 1;
        ship.inv = 2.0;
        ship.x = viewW * 0.5; ship.y = viewH * 0.5; ship.vx = 0; ship.vy = 0;
        tone(120, 0.32, "sawtooth", 0.14, 42);
        updateHud();
        if (ship.hp <= 0) { gameOver(); return; }
      }
    }

    if (rocks.length === 0) {
      score += 300;
      spawnWave(wave + 1);
    }
  }

  function render(now) {
    ctx.fillStyle = "#040712";
    ctx.fillRect(0, 0, viewW, viewH);

    ctx.fillStyle = "rgba(220, 240, 255, 0.55)";
    for (var s = 0; s < stars.length; s++) {
      ctx.beginPath(); ctx.arc(stars[s].x * viewW, stars[s].y * viewH, stars[s].r, 0, Math.PI * 2); ctx.fill();
    }

    /* Crystals */
    ctx.fillStyle = "#fde047";
    for (var c = 0; c < crystals.length; c++) {
      ctx.beginPath();
      ctx.moveTo(crystals[c].x, crystals[c].y - 9);
      ctx.lineTo(crystals[c].x + 7, crystals[c].y);
      ctx.lineTo(crystals[c].x, crystals[c].y + 9);
      ctx.lineTo(crystals[c].x - 7, crystals[c].y);
      ctx.closePath(); ctx.fill();
    }

    /* Asteroids */
    for (var r = 0; r < rocks.length; r++) {
      var rk = rocks[r];
      ctx.save();
      ctx.translate(rk.x, rk.y);
      ctx.rotate(rk.rot);
      ctx.fillStyle = "#191330";
      ctx.strokeStyle = rk.tier === 3 ? "#a855f7" : rk.tier === 2 ? "#38bdf8" : "#34d399";
      ctx.lineWidth = 2.5;
      ctx.beginPath();
      for (var v = 0; v < rk.verts.length; v++) {
        var vx = Math.cos(rk.verts[v].a) * rk.r * rk.verts[v].m;
        var vy = Math.sin(rk.verts[v].a) * rk.r * rk.verts[v].m;
        if (v === 0) ctx.moveTo(vx, vy); else ctx.lineTo(vx, vy);
      }
      ctx.closePath(); ctx.fill(); ctx.stroke();
      ctx.restore();
    }

    /* Bullets */
    ctx.fillStyle = "#38bdf8";
    for (var b = 0; b < bullets.length; b++) {
      ctx.beginPath(); ctx.arc(bullets[b].x, bullets[b].y, 4, 0, Math.PI * 2); ctx.fill();
    }

    /* Ship */
    if (ship.inv <= 0 || Math.floor(now / 70) % 2 === 0) {
      ctx.save();
      ctx.translate(ship.x, ship.y);
      ctx.rotate(ship.ang);
      ctx.fillStyle = "#0ea5e9";
      ctx.strokeStyle = "#ffffff";
      ctx.lineWidth = 2.5;
      ctx.beginPath();
      ctx.moveTo(18, 0);
      ctx.lineTo(-14, -12);
      ctx.lineTo(-8, 0);
      ctx.lineTo(-14, 12);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      ctx.restore();
    }

    /* Sparks */
    for (var p = 0; p < sparks.length; p++) {
      ctx.globalAlpha = Math.max(0, sparks[p].life / sparks[p].max);
      ctx.fillStyle = sparks[p].col;
      ctx.beginPath(); ctx.arc(sparks[p].x, sparks[p].y, 3, 0, Math.PI * 2); ctx.fill();
    }
    ctx.globalAlpha = 1;
  }

  var last = performance.now();
  function loop(now) {
    var dt = Math.min(0.033, (now - last) / 1000);
    last = now;
    if (!THUMB_MODE) update(dt);
    render(now);
    requestAnimationFrame(loop);
  }

  if (THUMB_MODE) {
    resize();
    state = "playing";
    startOverlay.classList.add("hidden");
    overOverlay.classList.add("hidden");
    score = 4280;
    wave = 4;
    ship = { x: viewW * 0.44, y: viewH * 0.54, ang: -0.4, hp: 3, inv: 0 };
    rocks = [
      makeRock(viewW * 0.68, viewH * 0.36, 3),
      makeRock(viewW * 0.28, viewH * 0.32, 3),
      makeRock(viewW * 0.72, viewH * 0.72, 2),
      makeRock(viewW * 0.32, viewH * 0.74, 2)
    ];
    bullets = [{ x: ship.x + 80, y: ship.y - 34 }, { x: ship.x + 150, y: ship.y - 64 }];
    crystals = [{ x: viewW * 0.58, y: viewH * 0.62 }, { x: viewW * 0.38, y: viewH * 0.44 }];
    updateHud();
    requestAnimationFrame(loop);
  } else {
    requestAnimationFrame(loop);
  }
})();
