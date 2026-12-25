// Original procedural brass bingo cage & vermilion ball icon generator for bingo-cage.
// Pure Node.js with zero external dependencies; 2x supersampled for crisp anti-aliased edges.
import { deflateSync, crc32 } from 'node:zlib';
import { mkdirSync, writeFileSync } from 'node:fs';

function u32(n) {
  const b = Buffer.alloc(4);
  b.writeUInt32BE(n >>> 0);
  return b;
}

function chunk(type, data) {
  const input = Buffer.concat([Buffer.from(type), data]);
  return Buffer.concat([u32(data.length), input, u32(crc32(input))]);
}

function clamp(v, lo = 0, hi = 1) {
  return v < lo ? lo : v > hi ? hi : v;
}

function mix(a, b, t) {
  return [
    a[0] + (b[0] - a[0]) * t,
    a[1] + (b[1] - a[1]) * t,
    a[2] + (b[2] - a[2]) * t
  ];
}

function distToSeg(px, py, x1, y1, x2, y2) {
  const vx = x2 - x1, vy = y2 - y1;
  const wx = px - x1, wy = py - y1;
  const len2 = vx * vx + vy * vy || 1;
  const t = clamp((wx * vx + wy * vy) / len2);
  return Math.hypot(px - (x1 + vx * t), py - (y1 + vy * t));
}

function renderPixel(u, v) {
  // u, v normalized to [-1, 1] with y down
  // Warm linen paper background with subtle radial vignette
  const bgCenter = [245, 241, 232];
  const bgEdge = [232, 225, 210];
  const edgeT = clamp(Math.hypot(u, v) / 1.35);
  let col = mix(bgCenter, bgEdge, edgeT * edgeT);

  const brassLight = [214, 182, 108];
  const brassMid = [155, 120, 55];
  const brassDark = [98, 72, 28];
  const walnut = [92, 66, 47];
  const walnutLight = [126, 94, 67];
  const vermilion = [184, 64, 46];
  const vermilionDark = [132, 39, 27];
  const ivory = [251, 248, 240];
  const indigo = [42, 79, 122];
  const jade = [45, 100, 76];

  const blend = (target, alpha) => {
    col = mix(col, target, clamp(alpha));
  };

  // Wooden base plinth
  if (Math.abs(u) <= 0.56 && v >= 0.54 && v <= 0.68) {
    const shade = clamp((v - 0.54) / 0.14);
    const bevel = clamp(1 - Math.abs(u) / 0.56);
    blend(mix(walnutLight, walnut, shade * 0.8 + (1 - bevel) * 0.2), 1);
  }

  // A-frame brass stanchions
  const leftLeg = distToSeg(u, v, -0.44, 0.55, -0.02, -0.05);
  const rightLeg = distToSeg(u, v, 0.44, 0.55, 0.02, -0.05);
  if (leftLeg < 0.044) blend(mix(brassDark, brassLight, 1 - leftLeg / 0.044), 1);
  if (rightLeg < 0.044) blend(mix(brassDark, brassLight, 1 - rightLeg / 0.044), 1);

  // Drum sphere center
  const cx = 0, cy = -0.06, r = 0.48;
  const dx = u - cx, dy = v - cy;
  const d = Math.hypot(dx, dy);

  // Back hemisphere soft shadow
  if (d < r) {
    const depth = Math.sqrt(Math.max(0, 1 - (d / r) ** 2));
    blend([204, 195, 178], 0.38 * (1 - depth * 0.5));
  }

  // Back wire hoops
  const drawEllipseRing = (rx, ry, rot, front) => {
    const ca = Math.cos(rot), sa = Math.sin(rot);
    const tx = dx * ca + dy * sa;
    const ty = -dx * sa + dy * ca;
    if (front && ty < 0) return 99;
    if (!front && ty > 0) return 99;
    const nd = Math.hypot(tx / rx, ty / ry);
    return Math.abs(nd - 1) * Math.min(rx, ry);
  };

  for (const ang of [0, Math.PI / 3, -Math.PI / 3]) {
    const wd = drawEllipseRing(r, r * 0.42, ang, false);
    if (wd < 0.022) blend(brassDark, 0.65);
  }

  // Interior mini balls
  const drawBall = (bx, by, br, base, highlight, dot) => {
    const ex = u - bx, ey = v - by;
    const bd = Math.hypot(ex, ey);
    if (bd <= br) {
      const lx = (ex + br * 0.3) / br;
      const ly = (ey + br * 0.3) / br;
      const spec = clamp(1 - Math.hypot(lx, ly) * 0.8);
      blend(mix(base, highlight, spec * 0.65), 1);
      if (dot && Math.hypot(ex - br * 0.08, ey + br * 0.05) < br * 0.44) {
        blend(ivory, 0.96);
      }
    }
  };
  drawBall(-0.18, 0.14, 0.15, indigo, [96, 134, 178], true);
  drawBall(0.14, 0.17, 0.145, jade, [94, 152, 126], true);
  drawBall(-0.02, -0.02, 0.16, vermilion, [232, 118, 98], true);

  // Front wire hoops & rim
  const rimDist = Math.abs(d - r);
  if (rimDist < 0.036) {
    const glint = clamp(1 - Math.hypot(dx + r * 0.45, dy + r * 0.55) / 0.8);
    blend(mix(brassMid, brassLight, glint), 1);
  }
  for (const ang of [0, Math.PI / 3, -Math.PI / 3]) {
    const wd = drawEllipseRing(r, r * 0.42, ang, true);
    if (wd < 0.024) blend(mix(brassMid, brassLight, 0.5), 0.95);
  }

  // Vertical meridian
  const md = Math.abs(Math.hypot(dx / 0.18, dy / r) - 1) * 0.18;
  if (d <= r + 0.02 && md < 0.022) blend(mix(brassMid, brassLight, 0.4), 0.92);

  // Brass crank arm & walnut knob
  const crankArm = distToSeg(u, v, 0.0, -0.06, 0.58, -0.34);
  if (crankArm < 0.04) blend(mix(brassDark, brassLight, 1 - crankArm / 0.04), 1);
  if (Math.hypot(u, v + 0.06) < 0.08) blend(brassLight, 1);
  if (Math.hypot(u, v + 0.06) < 0.045) blend(brassDark, 1);
  if (Math.hypot(u - 0.6, v + 0.35) < 0.09) blend(mix(walnutLight, walnut, clamp((v + 0.44) / 0.18)), 1);

  // Hero exited vermilion ball resting right on the base corner
  const hbx = -0.34, hby = 0.50, hbr = 0.21;
  const hx = u - hbx, hy = v - hby;
  const hd = Math.hypot(hx, hy);
  if (hd <= hbr) {
    const edgeShade = clamp(hd / hbr);
    const lx = (hx + hbr * 0.34) / hbr;
    const ly = (hy + hbr * 0.36) / hbr;
    const spec = clamp(1 - Math.hypot(lx, ly) * 0.85);
    let bcol = mix(vermilion, vermilionDark, edgeShade * edgeShade * 0.65);
    bcol = mix(bcol, [248, 178, 160], spec * spec * 0.6);
    blend(bcol, 1);
    const dd = Math.hypot(hx, hy);
    if (dd < hbr * 0.48) {
      blend(ivory, 1);
      // Minimal bold ring/bar numeral hint ("7")
      const bar1 = distToSeg(hx, hy, -0.045, -0.04, 0.048, -0.04);
      const bar2 = distToSeg(hx, hy, 0.044, -0.04, -0.015, 0.055);
      if (bar1 < 0.016 || bar2 < 0.016) blend([37, 39, 36], 1);
    }
  }

  return col.map(c => Math.round(clamp(c, 0, 255)));
}

mkdirSync('icons', { recursive: true });
for (const n of [180, 192, 512]) {
  const data = Buffer.alloc((n * 3 + 1) * n);
  const samples = [
    [-0.25, -0.25], [0.25, -0.25],
    [-0.25, 0.25], [0.25, 0.25]
  ];
  for (let y = 0; y < n; y++) {
    const rowStart = y * (n * 3 + 1);
    data[rowStart] = 0;
    for (let x = 0; x < n; x++) {
      let r = 0, g = 0, b = 0;
      for (const [ox, oy] of samples) {
        const u = ((x + 0.5 + ox) / n) * 2 - 1;
        const v = ((y + 0.5 + oy) / n) * 2 - 1;
        const [sr, sg, sb] = renderPixel(u, v);
        r += sr; g += sg; b += sb;
      }
      const off = rowStart + 1 + x * 3;
      data[off] = Math.round(r / 4);
      data[off + 1] = Math.round(g / 4);
      data[off + 2] = Math.round(b / 4);
    }
  }
  const png = Buffer.concat([
    Buffer.from('89504e470d0a1a0a', 'hex'),
    chunk('IHDR', Buffer.concat([u32(n), u32(n), Buffer.from([8, 2, 0, 0, 0])])),
    chunk('IDAT', deflateSync(data)),
    chunk('IEND', Buffer.alloc(0))
  ]);
  writeFileSync('icons/app-' + n + '.png', png);
}
console.log('Generated icons/app-180.png, app-192.png, app-512.png');
