'use strict';

// High-DPI tactile brass rotary bingo cage with 2D physical ball tumbling simulation,
// interactive drag-to-crank handle, chute drop release, and battery-safe RAF lifecycle.
const BingoCageRenderer = (() => {
  const COLUMN_COLORS = {
    B: { base: '#2b507a', light: '#5a82ad', dark: '#1a324d' },
    I: { base: '#a8382c', light: '#d66b5e', dark: '#6d2118' },
    N: { base: '#967022', light: '#cba54f', dark: '#5e4410' },
    G: { base: '#2d664e', light: '#5f9a80', dark: '#1a3f2f' },
    O: { base: '#62456c', light: '#9575a0', dark: '#3d2844' }
  };

  function colOf(num) {
    if (num <= 15) return 'B';
    if (num <= 30) return 'I';
    if (num <= 45) return 'N';
    if (num <= 60) return 'G';
    return 'O';
  }

  function create(canvas, callbacks) {
    const ctx = canvas.getContext('2d');
    if (!ctx) {
      return {
        syncBalls() {},
        triggerDraw(ball, onLand) { if (onLand) onLand(ball); },
        resize() {},
        pause() {},
        destroy() {},
        isSpinning() { return false; }
      };
    }

    let cssW = 320;
    let cssH = 260;
    let dpr = 1;
    let geom = { cx: 145, cy: 118, r: 86, baseY: 228, ballR: 10.5 };

    // Simulation state
    let angle = 0.25;
    let angVel = 0;
    let balls = [];
    let rafId = 0;
    let lastTs = 0;
    let isDrawing = false;
    let drawTimer = 0;
    let drawResolveFn = null;
    let dropBall = null;
    let dropProgress = 0;
    let gateOpen = 0;
    let rattleCooldown = 0;
    let tickAccum = 0;
    let activeSpin = false;
    let destroyed = false;

    // Pointer drag crank state
    let dragging = false;
    let startedOnKnob = false;
    let lastPointerAngle = 0;
    let dragSpinAccum = 0;

    function knobPos() {
      const crankAngle = angle * 1.4 - 0.5;
      const armLen = geom.r * 0.82;
      return {
        x: geom.cx + Math.cos(crankAngle) * armLen,
        y: geom.cy + Math.sin(crankAngle) * armLen
      };
    }

    function settlePendingDraw() {
      if (!isDrawing) return;
      const cb = drawResolveFn;
      isDrawing = false;
      dropBall = null;
      dropProgress = 0;
      gateOpen = 0;
      angVel = 0;
      drawResolveFn = null;
      if (cb) cb();
    }

    const prefersReduced = () =>
      typeof matchMedia === 'function' && matchMedia('(prefers-reduced-motion: reduce)').matches;

    function computeGeometry() {
      const padX = Math.max(18, cssW * 0.08);
      const maxRByW = (cssW - padX * 2) * 0.35;
      const maxRByH = cssH * 0.355;
      const r = Math.max(54, Math.min(112, Math.min(maxRByW, maxRByH)));
      const cx = cssW * 0.44;
      const cy = cssH * 0.42;
      const baseY = cy + r + Math.max(14, r * 0.2);
      const ballR = Math.max(7.2, Math.min(11.8, r * 0.118));
      geom = { cx, cy, r, baseY, ballR };
    }

    function seedBalls(remainingNumbers) {
      const list = Array.isArray(remainingNumbers) ? remainingNumbers.slice() : [];
      const rInner = geom.r - geom.ballR - 4;
      const existing = new Map(balls.map(b => [b.n, b]));
      const next = [];
      for (let i = 0; i < list.length; i++) {
        const n = list[i];
        const prev = existing.get(n);
        if (prev) {
          next.push(prev);
        } else {
          // Pack calmly toward the lower bowl of the drum
          const layer = Math.floor(i / 10);
          const colIdx = (i % 10) - 4.5;
          const jitter = ((n * 37) % 11 - 5) * 0.9;
          const x = colIdx * geom.ballR * 1.68 + jitter;
          const y = rInner * 0.68 - layer * geom.ballR * 1.38 - ((n * 13) % 7) * 0.6;
          const dist = Math.hypot(x, y);
          const scale = dist > rInner * 0.92 ? (rInner * 0.92) / dist : 1;
          next.push({
            n,
            col: colOf(n),
            x: x * scale,
            y: y * scale,
            vx: 0,
            vy: 0,
            rot: (n * 1.1) % (Math.PI * 2)
          });
        }
      }
      balls = next;
      // Gently relax initial positions so balls sit settled
      for (let pass = 0; pass < 8; pass++) stepCollisions(rInner, 0);
    }

    function resize() {
      const rect = canvas.getBoundingClientRect();
      if (!rect.width || !rect.height) return;
      cssW = Math.round(rect.width);
      cssH = Math.round(rect.height);
      dpr = Math.min(2, window.devicePixelRatio || 1);
      canvas.width = Math.round(cssW * dpr);
      canvas.height = Math.round(cssH * dpr);
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      computeGeometry();
      const rInner = geom.r - geom.ballR - 4;
      for (const b of balls) {
        const d = Math.hypot(b.x, b.y);
        if (d > rInner) {
          const s = rInner / d;
          b.x *= s;
          b.y *= s;
        }
      }
      drawFrame();
    }

    function stepCollisions(rInner, velMag) {
      const minD = geom.ballR * 1.88;
      const len = balls.length;
      for (let i = 0; i < len; i++) {
        const a = balls[i];
        for (let j = i + 1; j < len; j++) {
          const b = balls[j];
          const dx = b.x - a.x;
          const dy = b.y - a.y;
          const d2 = dx * dx + dy * dy;
          if (d2 < minD * minD) {
            const d = Math.sqrt(d2) || 0.001;
            const overlap = (minD - d) * 0.48;
            const nx = dx / d;
            const ny = dy / d;
            a.x -= nx * overlap;
            a.y -= ny * overlap;
            b.x += nx * overlap;
            b.y += ny * overlap;
            if (velMag > 0.25) {
              const rvx = b.vx - a.vx;
              const rvy = b.vy - a.vy;
              const vn = rvx * nx + rvy * ny;
              if (vn < 0) {
                const imp = vn * 0.42;
                a.vx += imp * nx;
                a.vy += imp * ny;
                b.vx -= imp * nx;
                b.vy -= imp * ny;
              }
            }
          }
        }
      }
      for (let i = 0; i < len; i++) {
        const b = balls[i];
        const d = Math.hypot(b.x, b.y);
        if (d > rInner) {
          const nx = b.x / d;
          const ny = b.y / d;
          b.x = nx * rInner;
          b.y = ny * rInner;
          const vn = b.vx * nx + b.vy * ny;
          if (vn > 0) {
            b.vx -= 1.34 * vn * nx;
            b.vy -= 1.34 * vn * ny;
          }
        }
      }
    }

    function stepPhysics(dt) {
      const clampedDt = Math.min(0.035, Math.max(0.004, dt));
      const rInner = geom.r - geom.ballR - 4;

      if (dragging) {
        angVel *= 0.85;
      } else if (isDrawing && drawTimer < 0.72) {
        // Energetic ramp-up spin while pulling crank
        angVel += (10.5 - angVel) * clampedDt * 5.2;
      } else {
        // Natural brass axle friction
        angVel *= Math.pow(0.18, clampedDt);
        if (Math.abs(angVel) < 0.04) angVel = 0;
      }

      const dAngle = angVel * clampedDt;
      angle += dAngle;

      // Audio cues synced to physical motion
      rattleCooldown -= clampedDt;
      tickAccum += Math.abs(dAngle);
      if (tickAccum > 0.55 && Math.abs(angVel) > 0.8) {
        tickAccum = 0;
        if (typeof BingoAudio !== 'undefined' && (dragging || isDrawing)) {
          BingoAudio.playCrankTick();
        }
      }
      if (rattleCooldown <= 0 && Math.abs(angVel) > 1.8 && balls.length > 0) {
        rattleCooldown = 0.075 + Math.random() * 0.07;
        if (typeof BingoAudio !== 'undefined') {
          BingoAudio.playWireRattle(Math.min(1, Math.abs(angVel) / 8.5));
        }
      }

      const gravity = 460;
      const velMag = Math.abs(angVel);
      let maxSpeed = 0;

      for (let i = 0; i < balls.length; i++) {
        const b = balls[i];
        b.vy += gravity * clampedDt;

        // Wire drum rib scoops balls upward on the rising side
        const d = Math.hypot(b.x, b.y);
        if (d > rInner * 0.7 && velMag > 0.35) {
          const tx = -b.y / (d || 1);
          const ty = b.x / (d || 1);
          const ribLift = angVel * rInner * 0.92;
          b.vx += (tx * ribLift - b.vx) * clampedDt * 3.1;
          b.vy += (ty * ribLift - b.vy) * clampedDt * 3.1;
          // Small chaotic bounce against internal brass baffles
          if (velMag > 3 && ((i * 19 + Math.floor(angle * 3)) % 17 === 0)) {
            b.vx += (Math.random() - 0.5) * 90;
            b.vy += (Math.random() - 0.5) * 70;
          }
        }

        b.vx *= Math.pow(0.45, clampedDt);
        b.vy *= Math.pow(0.55, clampedDt);
        b.x += b.vx * clampedDt;
        b.y += b.vy * clampedDt;
        b.rot += b.vx * clampedDt * 0.04;
        const spd = Math.hypot(b.vx, b.vy);
        if (spd > maxSpeed) maxSpeed = spd;
      }

      stepCollisions(rInner, velMag);

      if (isDrawing) {
        drawTimer += clampedDt;
        if (drawTimer >= 0.92 && dropBall) {
          gateOpen = Math.min(1, gateOpen + clampedDt * 6.5);
          if (dropProgress === 0 && typeof BingoAudio !== 'undefined') {
            BingoAudio.playBallDrop();
          }
          dropProgress = Math.min(1, dropProgress + clampedDt * 2.15);
          if (dropProgress >= 1) {
            settlePendingDraw();
          }
        }
      } else {
        gateOpen = Math.max(0, gateOpen - clampedDt * 3.5);
      }

      return Math.abs(angVel) > 0.05 || maxSpeed > 18 || isDrawing || dragging || gateOpen > 0.02;
    }

    function drawBrassSegment(x1, y1, x2, y2, width) {
      const grad = ctx.createLinearGradient(x1, y1, x2, y2);
      grad.addColorStop(0, '#735621');
      grad.addColorStop(0.42, '#d8bc78');
      grad.addColorStop(0.75, '#9d7936');
      grad.addColorStop(1, '#5e4418');
      ctx.strokeStyle = grad;
      ctx.lineWidth = width;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(x1, y1);
      ctx.lineTo(x2, y2);
      ctx.stroke();
    }

    function drawBallSprite(x, y, radius, num, colKey, rot, highlight) {
      const palette = COLUMN_COLORS[colKey] || COLUMN_COLORS.B;
      ctx.save();
      ctx.translate(x, y);

      // Soft contact shadow
      ctx.fillStyle = 'rgba(38, 34, 24, 0.22)';
      ctx.beginPath();
      ctx.ellipse(radius * 0.1, radius * 0.16, radius * 0.96, radius * 0.92, 0, 0, Math.PI * 2);
      ctx.fill();

      // Ceramic sphere shading
      const g = ctx.createRadialGradient(-radius * 0.32, -radius * 0.34, radius * 0.12, 0, 0, radius);
      g.addColorStop(0, highlight ? '#fffaf0' : palette.light);
      g.addColorStop(0.32, palette.base);
      g.addColorStop(1, palette.dark);
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.arc(0, 0, radius, 0, Math.PI * 2);
      ctx.fill();

      // Ivory number window
      ctx.rotate(rot);
      ctx.fillStyle = '#fbf8f0';
      ctx.beginPath();
      ctx.arc(radius * 0.04, 0, radius * 0.56, 0, Math.PI * 2);
      ctx.fill();

      if (radius >= 8.2) {
        ctx.fillStyle = '#242622';
        ctx.font = `700 ${Math.round(radius * 0.72)}px ui-monospace, SFMono-Regular, Menlo, monospace`;
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText(String(num), radius * 0.04, radius * 0.05);
      }

      // Specular glaze highlight
      ctx.rotate(-rot);
      ctx.fillStyle = 'rgba(255, 255, 255, 0.42)';
      ctx.beginPath();
      ctx.ellipse(-radius * 0.34, -radius * 0.38, radius * 0.28, radius * 0.15, -0.65, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }

    function drawWireHemisphere(front) {
      const { cx, cy, r } = geom;
      const ribs = 6;
      ctx.save();
      ctx.translate(cx, cy);

      // Subtle equatorial hoops
      for (let i = 0; i < ribs; i++) {
        const phi = angle + (i * Math.PI) / ribs;
        const depth = Math.sin(phi);
        if (front && depth < 0) continue;
        if (!front && depth >= 0) continue;
        const rx = r;
        const ry = Math.max(4, Math.abs(Math.cos(phi)) * r * 0.96);
        const alpha = front ? 0.58 + depth * 0.38 : 0.24 + Math.abs(depth) * 0.16;
        ctx.strokeStyle = front
          ? `rgba(176, 138, 66, ${alpha.toFixed(2)})`
          : `rgba(98, 73, 28, ${alpha.toFixed(2)})`;
        ctx.lineWidth = front ? 2.1 : 1.45;
        ctx.beginPath();
        ctx.ellipse(0, 0, rx, ry, 0, 0, Math.PI * 2);
        ctx.stroke();
      }

      // Rotating cross-meridian rings giving clear mechanical rotation cues
      const spokeCount = 4;
      for (let i = 0; i < spokeCount; i++) {
        const theta = angle * 1.15 + (i * Math.PI) / spokeCount;
        const s = Math.sin(theta);
        const isFrontHalf = s >= 0;
        if (front !== isFrontHalf) continue;
        const mx = Math.cos(theta) * r * 0.99;
        ctx.strokeStyle = front ? 'rgba(204, 169, 92, 0.72)' : 'rgba(92, 68, 25, 0.28)';
        ctx.lineWidth = front ? 2.0 : 1.3;
        ctx.beginPath();
        ctx.moveTo(-mx, 0);
        ctx.quadraticCurveTo(0, s * r * 0.85, mx, 0);
        ctx.stroke();
      }

      // Main brass rim
      if (front) {
        const rimGrad = ctx.createLinearGradient(-r, -r, r, r);
        rimGrad.addColorStop(0, '#e3c882');
        rimGrad.addColorStop(0.28, '#9f7b37');
        rimGrad.addColorStop(0.58, '#664a19');
        rimGrad.addColorStop(0.84, '#d3b267');
        rimGrad.addColorStop(1, '#7c5d24');
        ctx.strokeStyle = rimGrad;
        ctx.lineWidth = 4.8;
        ctx.beginPath();
        ctx.arc(0, 0, r, 0, Math.PI * 2);
        ctx.stroke();

        // Outer fine highlight rim
        ctx.strokeStyle = 'rgba(255, 245, 214, 0.48)';
        ctx.lineWidth = 1.2;
        ctx.beginPath();
        ctx.arc(0, 0, r + 1.5, -Math.PI * 0.85, -Math.PI * 0.2);
        ctx.stroke();
      }
      ctx.restore();
    }

    function drawFrame() {
      if (destroyed) return;
      ctx.clearRect(0, 0, cssW, cssH);
      const { cx, cy, r, baseY } = geom;

      // Grounded shadow beneath walnut stand
      ctx.fillStyle = 'rgba(42, 34, 22, 0.13)';
      ctx.beginPath();
      ctx.ellipse(cx + 8, baseY + 12, r * 1.18, 11, 0, 0, Math.PI * 2);
      ctx.fill();

      // Rear brass exit chute track extending right/down toward resting dish
      const chuteX1 = cx - r * 0.12;
      const chuteY1 = cy + r * 0.92;
      const chuteX2 = cx + r * 1.16;
      const chuteY2 = baseY + 2;
      drawBrassSegment(chuteX1, chuteY1, chuteX2, chuteY2, 7.5);
      drawBrassSegment(chuteX1, chuteY1 + 5, chuteX2, chuteY2 + 5, 4);

      // Rear A-frame stanchion leg
      drawBrassSegment(cx - r * 0.72, baseY, cx, cy, 6.5);

      // Soft depth cavity inside cage sphere
      const backGlow = ctx.createRadialGradient(cx - r * 0.2, cy - r * 0.25, r * 0.1, cx, cy, r);
      backGlow.addColorStop(0, 'rgba(255, 252, 244, 0.55)');
      backGlow.addColorStop(0.75, 'rgba(218, 208, 188, 0.28)');
      backGlow.addColorStop(1, 'rgba(130, 112, 82, 0.24)');
      ctx.fillStyle = backGlow;
      ctx.beginPath();
      ctx.arc(cx, cy, r, 0, Math.PI * 2);
      ctx.fill();

      // Back brass wire mesh
      drawWireHemisphere(false);

      // Tumbling ceramic balls clipped inside drum
      ctx.save();
      ctx.beginPath();
      ctx.arc(cx, cy, r - 2.5, 0, Math.PI * 2);
      ctx.clip();
      for (let i = 0; i < balls.length; i++) {
        const b = balls[i];
        drawBallSprite(cx + b.x, cy + b.y, geom.ballR, b.n, b.col, b.rot, false);
      }
      ctx.restore();

      // Front brass wire mesh & outer rim
      drawWireHemisphere(true);

      // Bottom brass drop gate flap
      ctx.save();
      ctx.translate(cx, cy + r);
      ctx.rotate(-gateOpen * 0.88);
      drawBrassSegment(-16, 0, 16, 0, 5.5);
      ctx.restore();

      // Solid walnut plinth base
      const bw = r * 2.15;
      const bx = cx - bw * 0.45;
      const bh = 16;
      const baseGrad = ctx.createLinearGradient(0, baseY - 2, 0, baseY + bh);
      baseGrad.addColorStop(0, '#7c5b40');
      baseGrad.addColorStop(0.35, '#5f432e');
      baseGrad.addColorStop(1, '#3e2a1b');
      ctx.fillStyle = baseGrad;
      ctx.beginPath();
      ctx.roundRect(bx, baseY - 2, bw, bh, 5);
      ctx.fill();
      // Subtle top bevel sheen
      ctx.strokeStyle = 'rgba(232, 206, 170, 0.35)';
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.moveTo(bx + 6, baseY - 1);
      ctx.lineTo(bx + bw - 6, baseY - 1);
      ctx.stroke();

      // Front A-frame stanchion leg
      drawBrassSegment(cx + r * 0.72, baseY, cx, cy, 7.5);
      // Brass foot plates
      ctx.fillStyle = '#6f5121';
      ctx.fillRect(cx - r * 0.72 - 7, baseY - 4, 14, 5);
      ctx.fillRect(cx + r * 0.72 - 7, baseY - 4, 14, 5);

      // Interactive brass crank arm & turned walnut handle knob
      const crankAngle = angle * 1.4 - 0.5;
      const armLen = r * 0.82;
      const kx = cx + Math.cos(crankAngle) * armLen;
      const ky = cy + Math.sin(crankAngle) * armLen;

      // Subtle interactive cue halo when idle & balls remain
      if (!activeSpin && !dragging && balls.length > 0) {
        ctx.save();
        ctx.strokeStyle = 'rgba(184, 64, 46, 0.25)';
        ctx.lineWidth = 2;
        ctx.setLineDash([4, 4]);
        ctx.beginPath();
        ctx.arc(kx, ky, 17, 0, Math.PI * 2);
        ctx.stroke();
        ctx.restore();
      }

      drawBrassSegment(cx, cy, kx, ky, 7);

      // Axle hub rivet
      const hubGrad = ctx.createRadialGradient(cx - 3, cy - 3, 2, cx, cy, 12);
      hubGrad.addColorStop(0, '#f3dfa8');
      hubGrad.addColorStop(0.6, '#a68038');
      hubGrad.addColorStop(1, '#583f15');
      ctx.fillStyle = hubGrad;
      ctx.beginPath();
      ctx.arc(cx, cy, 11.5, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#473311';
      ctx.beginPath();
      ctx.arc(cx, cy, 4.2, 0, Math.PI * 2);
      ctx.fill();

      // Turned hardwood crank grip
      const knobGrad = ctx.createRadialGradient(kx - 4, ky - 4, 2, kx, ky, 12.5);
      knobGrad.addColorStop(0, '#b57b5a');
      knobGrad.addColorStop(0.45, '#7c482e');
      knobGrad.addColorStop(1, '#3e2114');
      ctx.fillStyle = knobGrad;
      ctx.beginPath();
      ctx.arc(kx, ky, 11.5, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = '#d8bc78';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(kx, ky, 11.5, 0, Math.PI * 2);
      ctx.stroke();

      // Exiting ball rolling down chute during draw animation
      if (dropBall && dropProgress > 0) {
        const t = dropProgress;
        const ease = 1 - Math.pow(1 - t, 2.2);
        const ex = chuteX1 + (chuteX2 - chuteX1) * ease;
        const arcLift = Math.sin(t * Math.PI) * 16;
        const ey = chuteY1 + (chuteY2 - chuteY1) * ease - geom.ballR * 1.15 - arcLift * (1 - t);
        const grow = geom.ballR * (1.1 + ease * 0.55);
        drawBallSprite(ex, ey, grow, dropBall.n, dropBall.col, ease * Math.PI * 2, true);
      }
    }

    function loop(ts) {
      if (destroyed) return;
      if (!lastTs) lastTs = ts;
      const dt = (ts - lastTs) / 1000;
      lastTs = ts;
      const keepRunning = stepPhysics(dt);
      drawFrame();
      if (keepRunning) {
        rafId = requestAnimationFrame(loop);
      } else {
        rafId = 0;
        lastTs = 0;
        activeSpin = false;
        drawFrame();
      }
    }

    function wake() {
      if (destroyed || document.hidden) return;
      if (!rafId) {
        activeSpin = true;
        lastTs = 0;
        rafId = requestAnimationFrame(loop);
      }
    }

    function pause() {
      if (rafId) {
        cancelAnimationFrame(rafId);
        rafId = 0;
      }
      lastTs = 0;
      activeSpin = false;
      dragging = false;
      startedOnKnob = false;
      settlePendingDraw();
    }

    function pointerPos(e) {
      const rect = canvas.getBoundingClientRect();
      return { x: e.clientX - rect.left, y: e.clientY - rect.top };
    }

    function onPointerDown(e) {
      if (isDrawing || balls.length === 0) return;
      const p = pointerPos(e);
      const knob = knobPos();
      const onKnob = Math.hypot(p.x - knob.x, p.y - knob.y) <= 36;
      const inCage = Math.hypot(p.x - geom.cx, p.y - geom.cy) <= geom.r * 1.15;
      if (!onKnob && !inCage) return;
      dragging = true;
      startedOnKnob = onKnob;
      dragSpinAccum = 0;
      lastPointerAngle = Math.atan2(p.y - geom.cy, p.x - geom.cx);
      try { canvas.setPointerCapture(e.pointerId); } catch {}
      wake();
    }

    function onPointerMove(e) {
      if (!dragging) return;
      const p = pointerPos(e);
      const cur = Math.atan2(p.y - geom.cy, p.x - geom.cx);
      let delta = cur - lastPointerAngle;
      while (delta > Math.PI) delta -= Math.PI * 2;
      while (delta < -Math.PI) delta += Math.PI * 2;
      lastPointerAngle = cur;
      angle += delta * 1.05;
      angVel = Math.max(-14, Math.min(14, delta * 36));
      dragSpinAccum += Math.abs(delta);
      wake();
    }

    function onPointerUp(e) {
      if (!dragging) return;
      const wasOnKnob = startedOnKnob;
      dragging = false;
      startedOnKnob = false;
      try { canvas.releasePointerCapture(e.pointerId); } catch {}
      // Only a deliberate crank turn (>= 0.35 rad) or direct tap on the crank knob draws the next ball
      if ((dragSpinAccum >= 0.35 || (wasOnKnob && dragSpinAccum < 0.12)) && callbacks && typeof callbacks.onRequestDraw === 'function') {
        callbacks.onRequestDraw();
      }
      wake();
    }

    function onPointerCancel(e) {
      if (!dragging) return;
      dragging = false;
      startedOnKnob = false;
      try { canvas.releasePointerCapture(e.pointerId); } catch {}
    }

    function onVisibilityChange() {
      if (document.hidden) pause();
      else drawFrame();
    }

    canvas.addEventListener('pointerdown', onPointerDown);
    canvas.addEventListener('pointermove', onPointerMove);
    canvas.addEventListener('pointerup', onPointerUp);
    canvas.addEventListener('pointercancel', onPointerCancel);
    document.addEventListener('visibilitychange', onVisibilityChange);

    function triggerDraw(ballNum, onLand) {
      if (isDrawing) return false;
      const col = colOf(ballNum);
      const finishRemove = () => {
        balls = balls.filter(b => b.n !== ballNum);
        drawFrame();
        if (onLand) onLand(ballNum);
      };
      if (prefersReduced() || document.hidden) {
        angle += 1.4;
        if (typeof BingoAudio !== 'undefined') BingoAudio.playBallDrop();
        finishRemove();
        return true;
      }
      isDrawing = true;
      drawTimer = 0;
      dropProgress = 0;
      dropBall = { n: ballNum, col };
      drawResolveFn = finishRemove;
      // Remove from interior pool right as drop begins so counts match visually
      balls = balls.filter(b => b.n !== ballNum);
      angVel = Math.max(angVel, 7.5);
      wake();
      return true;
    }

    computeGeometry();
    resize();

    return {
      syncBalls(remaining) {
        seedBalls(remaining);
        drawFrame();
      },
      triggerDraw,
      resize,
      pause,
      isSpinning() {
        return isDrawing;
      },
      destroy() {
        destroyed = true;
        pause();
        canvas.removeEventListener('pointerdown', onPointerDown);
        canvas.removeEventListener('pointermove', onPointerMove);
        canvas.removeEventListener('pointerup', onPointerUp);
        canvas.removeEventListener('pointercancel', onPointerCancel);
        document.removeEventListener('visibilitychange', onVisibilityChange);
      }
    };
  }

  return { create, colOf, COLUMN_COLORS };
})();

if (typeof module !== 'undefined' && typeof document === 'undefined') {
  module.exports = BingoCageRenderer;
}
