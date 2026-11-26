const INK = '#2b1d16';

export const WORLD_W = 420;
export const WORLD_H = 740;

export const PLAY_BOUNDS = {
  left: 28,
  right: WORLD_W - 28,
  top: 98,
  bottom: WORLD_H - 96,
};

/**
 * Generates clean, well-spaced park obstacles & decor so chases flow smoothly.
 */
export function createParkLayout() {
  const obstacles = [
    { type: 'bench', x: 112, y: 242, rx: 32, ry: 13, radius: 22 },
    { type: 'tree', x: 316, y: 282, rx: 22, ry: 22, radius: 21 },
    { type: 'tree', x: 102, y: 472, rx: 22, ry: 22, radius: 21 },
    { type: 'bench', x: 304, y: 500, rx: 32, ry: 13, radius: 22 },
  ];

  // Decorative grass blades & tiny daisies
  const tufts = [];
  for (let i = 0; i < 42; i++) {
    const x = PLAY_BOUNDS.left + 12 + ((i * 89 + 37) % (PLAY_BOUNDS.right - PLAY_BOUNDS.left - 24));
    const y = PLAY_BOUNDS.top + 14 + ((i * 151 + 73) % (PLAY_BOUNDS.bottom - PLAY_BOUNDS.top - 28));
    tufts.push({
      x,
      y,
      flower: i % 5 === 0,
      color: i % 10 === 0 ? '#fff6b7' : '#ffffff',
      scale: 0.8 + (i % 4) * 0.14,
    });
  }

  return { obstacles, tufts };
}

/**
 * Generates organic blob points for a puddle so every puddle feels hand-drawn.
 */
export function createPuddle(id, x, y, tier = 'medium') {
  const specs = {
    small: { radius: 21, messValue: 5.5, score: 60, splashPower: 0.72 },
    medium: { radius: 30, messValue: 9.2, score: 110, splashPower: 1.0 },
    giant: { radius: 43, messValue: 16.5, score: 220, splashPower: 1.42 },
  };
  const cfg = specs[tier] || specs.medium;
  const lobes = [];
  const count = 12;
  for (let i = 0; i < count; i++) {
    const a = (i / count) * Math.PI * 2;
    const wobble = 0.84 + Math.sin(a * 3 + id * 1.7) * 0.11 + Math.cos(a * 2 - id) * 0.08;
    lobes.push({ a, r: wobble });
  }

  return {
    id,
    x,
    y,
    tier,
    radius: cfg.radius,
    messValue: cfg.messValue,
    score: cfg.score,
    splashPower: cfg.splashPower,
    lobes,
    juiciness: 1, // 1 = full splashable, drops after splash and slowly refills
    cooldown: 0,
    rippleTimer: 0,
    bubblePhase: Math.random() * Math.PI * 2,
    spawnAnim: 0,
  };
}

function tracePuddlePath(ctx, p, scale = 1) {
  const rx = p.radius * scale;
  const ry = p.radius * 0.76 * scale;
  const pts = p.lobes.map((l) => ({
    x: p.x + Math.cos(l.a) * rx * l.r,
    y: p.y + Math.sin(l.a) * ry * l.r,
  }));
  ctx.beginPath();
  for (let i = 0; i < pts.length; i++) {
    const curr = pts[i];
    const next = pts[(i + 1) % pts.length];
    const mx = (curr.x + next.x) * 0.5;
    const my = (curr.y + next.y) * 0.5;
    if (i === 0) {
      const prev = pts[pts.length - 1];
      ctx.moveTo((prev.x + curr.x) * 0.5, (prev.y + curr.y) * 0.5);
    }
    ctx.quadraticCurveTo(curr.x, curr.y, mx, my);
  }
  ctx.closePath();
}

/**
 * Draws lush park ground, footpaths, perimeter wooden fence, and grass tufts.
 */
export function drawParkGround(ctx, layout, time) {
  // Base meadow gradient
  const grad = ctx.createLinearGradient(0, 0, 0, WORLD_H);
  grad.addColorStop(0, '#62a954');
  grad.addColorStop(0.5, '#599f4f');
  grad.addColorStop(1, '#4c8e45');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, WORLD_W, WORLD_H);

  // Subtle mowed grass stripes
  ctx.fillStyle = 'rgba(255, 255, 224, 0.055)';
  for (let y = 90; y < WORLD_H; y += 64) {
    ctx.fillRect(0, y, WORLD_W, 32);
  }

  // Soft sunlit meadow patches
  ctx.fillStyle = 'rgba(182, 232, 114, 0.14)';
  ctx.beginPath();
  ctx.ellipse(125, 220, 88, 54, -0.2, 0, Math.PI * 2);
  ctx.ellipse(295, 435, 96, 60, 0.25, 0, Math.PI * 2);
  ctx.ellipse(165, 625, 102, 52, -0.1, 0, Math.PI * 2);
  ctx.fill();

  // Gentle curved park dirt walking path through center
  ctx.save();
  ctx.strokeStyle = 'rgba(218, 189, 140, 0.36)';
  ctx.lineWidth = 52;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(210, PLAY_BOUNDS.top - 10);
  ctx.bezierCurveTo(145, 290, 275, 460, 210, PLAY_BOUNDS.bottom + 10);
  ctx.stroke();

  ctx.strokeStyle = 'rgba(196, 163, 112, 0.32)';
  ctx.lineWidth = 36;
  ctx.stroke();
  ctx.restore();

  // Grass tufts & tiny wildflowers
  for (const t of layout.tufts) {
    ctx.save();
    ctx.translate(t.x, t.y);
    ctx.scale(t.scale, t.scale);
    ctx.strokeStyle = '#3d7b3a';
    ctx.lineWidth = 1.8;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(-3, 2);
    ctx.lineTo(-5, -3);
    ctx.moveTo(0, 2);
    ctx.lineTo(0, -4.5);
    ctx.moveTo(3, 2);
    ctx.lineTo(5, -2.5);
    ctx.stroke();
    if (t.flower) {
      ctx.fillStyle = t.color;
      ctx.beginPath();
      ctx.arc(0, -5.5, 2.3, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#f2b830';
      ctx.beginPath();
      ctx.arc(0, -5.5, 1, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
  }

  // Wooden Dog Park Fence perimeter
  drawFence(ctx, time);
}

function drawFence(ctx) {
  const l = PLAY_BOUNDS.left - 14;
  const r = PLAY_BOUNDS.right + 14;
  const t = PLAY_BOUNDS.top - 16;
  const b = PLAY_BOUNDS.bottom + 14;

  // Fence rails
  ctx.strokeStyle = INK;
  ctx.lineWidth = 8;
  ctx.lineJoin = 'round';
  ctx.strokeRect(l, t, r - l, b - t);

  ctx.strokeStyle = '#c5925d';
  ctx.lineWidth = 4.2;
  ctx.strokeRect(l, t, r - l, b - t);

  // Fence posts
  const drawPost = (px, py) => {
    ctx.fillStyle = '#a87544';
    ctx.strokeStyle = INK;
    ctx.lineWidth = 2.2;
    ctx.beginPath();
    ctx.roundRect(px - 5, py - 8, 10, 14, 3);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = '#dca973';
    ctx.fillRect(px - 3, py - 6, 6, 3);
  };

  for (let x = l; x <= r; x += 54) {
    drawPost(x, t);
    drawPost(x, b);
  }
  for (let y = t + 58; y < b - 20; y += 64) {
    drawPost(l, y);
    drawPost(r, y);
  }

  // Cute corner park bushes
  const bushes = [
    [l + 6, t + 4, 16],
    [r - 6, t + 4, 16],
    [l + 6, b - 4, 15],
    [r - 6, b - 4, 15],
  ];
  for (const [bx, by, br] of bushes) {
    ctx.fillStyle = '#336c37';
    ctx.strokeStyle = INK;
    ctx.lineWidth = 2.4;
    ctx.beginPath();
    ctx.arc(bx, by, br, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = '#4c9449';
    ctx.beginPath();
    ctx.arc(bx - 3, by - 4, br * 0.58, 0, Math.PI * 2);
    ctx.fill();
  }
}

/**
 * Draws muddy pawprints, footprints, and ground splatter decals.
 */
export function drawGroundDecals(ctx, decals) {
  for (const d of decals) {
    const alpha = Math.min(1, d.life / d.maxLife) * 0.65;
    if (alpha <= 0.02) continue;
    ctx.save();
    ctx.translate(d.x, d.y);
    ctx.rotate(d.angle || 0);
    ctx.globalAlpha = alpha;
    ctx.fillStyle = d.color || '#5e381c';

    if (d.type === 'paw') {
      // Cute muddy dog pawprint
      ctx.beginPath();
      ctx.ellipse(0, 1.5, 4, 3.2, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.beginPath();
      ctx.arc(-3.5, -2.5, 1.5, 0, Math.PI * 2);
      ctx.arc(0, -3.5, 1.6, 0, Math.PI * 2);
      ctx.arc(3.5, -2.5, 1.5, 0, Math.PI * 2);
      ctx.fill();
    } else if (d.type === 'boot') {
      ctx.beginPath();
      ctx.roundRect(-4, -2.2, 8, 4.4, 2);
      ctx.fill();
    } else {
      ctx.beginPath();
      ctx.ellipse(0, 0, d.r, d.r * 0.72, 0, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
  }
}

/**
 * Draws all mud puddles (Small, Medium, and Giant Bubbling Mud Pits).
 */
export function drawPuddles(ctx, puddles, time) {
  for (const p of puddles) {
    const popScale = Math.min(1, p.spawnAnim);
    const visualScale = (0.72 + p.juiciness * 0.28) * popScale;
    if (visualScale <= 0.05) continue;

    ctx.save();

    // Soft muddy damp rim around puddle
    tracePuddlePath(ctx, p, visualScale * 1.13);
    ctx.fillStyle = p.tier === 'giant' ? 'rgba(72, 43, 22, 0.42)' : 'rgba(84, 52, 28, 0.28)';
    ctx.fill();

    // Main mud body
    tracePuddlePath(ctx, p, visualScale);
    if (p.tier === 'giant') {
      const g = ctx.createRadialGradient(p.x - 6, p.y - 5, 4, p.x, p.y, p.radius * visualScale);
      g.addColorStop(0, '#5a3217');
      g.addColorStop(0.6, '#714222');
      g.addColorStop(1, '#482610');
      ctx.fillStyle = g;
    } else if (p.tier === 'medium') {
      ctx.fillStyle = '#7c4c2a';
    } else {
      ctx.fillStyle = '#8b5a36';
    }
    ctx.fill();

    ctx.strokeStyle = p.juiciness > 0.45 ? '#3e2311' : 'rgba(62, 35, 17, 0.45)';
    ctx.lineWidth = p.tier === 'giant' ? 2.8 : 2.1;
    ctx.stroke();

    // Glossy water sheen highlight when fresh/splashable
    if (p.juiciness > 0.35) {
      ctx.fillStyle = `rgba(222, 238, 245, ${0.28 * p.juiciness})`;
      ctx.beginPath();
      ctx.ellipse(
        p.x - p.radius * 0.28 * visualScale,
        p.y - p.radius * 0.22 * visualScale,
        p.radius * 0.32 * visualScale,
        p.radius * 0.14 * visualScale,
        -0.35,
        0,
        Math.PI * 2
      );
      ctx.fill();
    }

    // Giant Mud Pit animated mud bubbles & subtle tempting shimmer!
    if (p.tier === 'giant' && p.juiciness > 0.45) {
      const b1 = ((time * 1.4 + p.bubblePhase) % 1);
      const b2 = ((time * 1.1 + p.bubblePhase + 0.5) % 1);

      [
        [p.x - 11, p.y + 4, b1],
        [p.x + 12, p.y - 3, b2],
      ].forEach(([bx, by, bp]) => {
        ctx.strokeStyle = `rgba(232, 185, 134, ${0.75 * (1 - bp)})`;
        ctx.lineWidth = 1.8;
        ctx.beginPath();
        ctx.arc(bx, by, 2.5 + bp * 5.5, 0, Math.PI * 2);
        ctx.stroke();
      });

      // Subtle "BIG MUD!" badge gleam
      const pulse = 0.65 + Math.sin(time * 4.5) * 0.35;
      ctx.fillStyle = `rgba(255, 224, 130, ${0.78 * pulse})`;
      ctx.font = '700 9px Fredoka, sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText('MEGA MUD', p.x, p.y + p.radius * 0.72 * visualScale + 10);
    }

    // Splash ripple animation
    if (p.rippleTimer > 0) {
      const prog = 1 - p.rippleTimer / 0.55;
      ctx.strokeStyle = `rgba(255, 242, 214, ${0.8 * (1 - prog)})`;
      ctx.lineWidth = 2.8 * (1 - prog * 0.6);
      ctx.beginPath();
      ctx.ellipse(
        p.x,
        p.y,
        p.radius * (0.55 + prog * 0.85),
        p.radius * 0.72 * (0.55 + prog * 0.85),
        0,
        0,
        Math.PI * 2
      );
      ctx.stroke();
    }

    ctx.restore();
  }
}

/**
 * Draws park benches & trees (benches and trunks at ground level; canopies softly layered).
 */
export function drawObstacleBase(ctx, obs) {
  ctx.save();
  ctx.translate(obs.x, obs.y);

  if (obs.type === 'bench') {
    // Shadow
    ctx.fillStyle = 'rgba(31, 21, 14, 0.22)';
    ctx.beginPath();
    ctx.roundRect(-34, -4, 68, 22, 8);
    ctx.fill();

    // Metal legs
    ctx.fillStyle = '#404850';
    ctx.strokeStyle = INK;
    ctx.lineWidth = 2;
    ctx.fillRect(-26, 4, 6, 10);
    ctx.strokeRect(-26, 4, 6, 10);
    ctx.fillRect(20, 4, 6, 10);
    ctx.strokeRect(20, 4, 6, 10);

    // Warm wooden bench slats
    ctx.fillStyle = '#c28149';
    ctx.strokeStyle = INK;
    ctx.lineWidth = 2.4;
    ctx.beginPath();
    ctx.roundRect(-33, -12, 66, 10, 4);
    ctx.fill();
    ctx.stroke();

    ctx.fillStyle = '#d6975e';
    ctx.beginPath();
    ctx.roundRect(-33, -2, 66, 10, 4);
    ctx.fill();
    ctx.stroke();
  } else if (obs.type === 'tree') {
    // Wide soft ground shadow
    ctx.fillStyle = 'rgba(26, 48, 24, 0.26)';
    ctx.beginPath();
    ctx.ellipse(4, 14, 34, 18, 0, 0, Math.PI * 2);
    ctx.fill();

    // Tree trunk
    ctx.fillStyle = '#7e5232';
    ctx.strokeStyle = INK;
    ctx.lineWidth = 2.6;
    ctx.beginPath();
    ctx.roundRect(-10, -14, 20, 28, 7);
    ctx.fill();
    ctx.stroke();
  }

  ctx.restore();
}

export function drawTreeCanopy(ctx, obs, time, fadeAlpha = 1) {
  if (obs.type !== 'tree') return;
  ctx.save();
  ctx.globalAlpha = fadeAlpha;
  ctx.translate(obs.x, obs.y - 24);
  const sway = Math.sin(time * 1.8 + obs.x * 0.05) * 1.8;
  ctx.translate(sway, 0);

  const puffs = [
    [-16, 4, 18],
    [16, 4, 18],
    [0, -10, 22],
  ];

  // Clean outer cartoon ink silhouette (zero interior overlap lines)
  ctx.fillStyle = INK;
  for (const [px, py, pr] of puffs) {
    ctx.beginPath();
    ctx.arc(px, py, pr + 2.8, 0, Math.PI * 2);
    ctx.fill();
  }

  // Dark leaf underside
  ctx.fillStyle = '#2f6d36';
  for (const [px, py, pr] of puffs) {
    ctx.beginPath();
    ctx.arc(px, py, pr, 0, Math.PI * 2);
    ctx.fill();
  }

  // Mid green foliage puffs
  ctx.fillStyle = '#479447';
  [
    [-13, 0, 15],
    [13, 0, 15],
    [0, -12, 19],
  ].forEach(([px, py, pr]) => {
    ctx.beginPath();
    ctx.arc(px, py, pr, 0, Math.PI * 2);
    ctx.fill();
  });

  // Sunlit crown highlights
  ctx.fillStyle = '#78be57';
  ctx.beginPath();
  ctx.arc(-6, -15, 10, 0, Math.PI * 2);
  ctx.arc(8, -9, 7.5, 0, Math.PI * 2);
  ctx.fill();

  ctx.restore();
}

/**
 * Draws active park pickups: Tennis Ball, Darting Squirrel, and Jesse's Tossed Treat!
 */
export function drawPickups(ctx, pickups, treats, time) {
  // Tossed Dog Treats
  for (const tr of treats) {
    ctx.save();
    ctx.translate(tr.x, tr.y);

    // Tempting glowing ring
    const pulse = 1 + Math.sin(time * 9) * 0.14;
    ctx.strokeStyle = 'rgba(255, 223, 112, 0.8)';
    ctx.lineWidth = 2.2;
    ctx.setLineDash([4, 4]);
    ctx.beginPath();
    ctx.arc(0, 0, 18 * pulse, 0, Math.PI * 2);
    ctx.stroke();
    ctx.setLineDash([]);

    // Ground shadow
    ctx.fillStyle = 'rgba(30, 20, 12, 0.22)';
    ctx.beginPath();
    ctx.ellipse(0, 7, 10, 4.5, 0, 0, Math.PI * 2);
    ctx.fill();

    // Arc height while flying
    const arcY = tr.airTime > 0 ? Math.sin((tr.airTime / 0.35) * Math.PI) * 26 : Math.sin(time * 6) * 2;
    ctx.translate(0, -arcY);
    ctx.rotate(tr.airTime > 0 ? time * 14 : 0.2);

    // Dog bone biscuit!
    ctx.fillStyle = '#e7b15e';
    ctx.strokeStyle = INK;
    ctx.lineWidth = 2.2;
    ctx.beginPath();
    ctx.roundRect(-8, -3.5, 16, 7, 3);
    ctx.fill();
    ctx.stroke();
    [
      [-8, -3],
      [-8, 3],
      [8, -3],
      [8, 3],
    ].forEach(([bx, by]) => {
      ctx.beginPath();
      ctx.arc(bx, by, 3.6, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
    });
    ctx.restore();
  }

  // Park Pickups (Tennis Ball & Squirrel)
  for (const pk of pickups) {
    ctx.save();
    ctx.translate(pk.x, pk.y);

    if (pk.type === 'ball') {
      const bounce = Math.abs(Math.sin(time * 7.5)) * 12;
      // Glow ring
      ctx.strokeStyle = 'rgba(208, 255, 76, 0.78)';
      ctx.lineWidth = 2.4;
      ctx.beginPath();
      ctx.ellipse(0, 7, 16 - bounce * 0.3, 8 - bounce * 0.15, 0, 0, Math.PI * 2);
      ctx.stroke();

      // Shadow
      ctx.fillStyle = 'rgba(26, 20, 14, 0.25)';
      ctx.beginPath();
      ctx.ellipse(0, 7, 10 - bounce * 0.25, 4.5, 0, 0, Math.PI * 2);
      ctx.fill();

      // Tennis ball
      ctx.translate(0, -bounce);
      ctx.fillStyle = '#c8f03e';
      ctx.strokeStyle = INK;
      ctx.lineWidth = 2.2;
      ctx.beginPath();
      ctx.arc(0, 0, 10, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();

      // White seam
      ctx.strokeStyle = '#ffffff';
      ctx.lineWidth = 1.8;
      ctx.beginPath();
      ctx.arc(-5, 0, 6.5, -0.8, 0.8);
      ctx.stroke();
    } else if (pk.type === 'squirrel') {
      const dir = pk.vx < 0 ? -1 : 1;
      const hop = Math.abs(Math.sin(time * 18)) * 5;
      ctx.fillStyle = 'rgba(26, 20, 14, 0.22)';
      ctx.beginPath();
      ctx.ellipse(0, 8, 12, 5, 0, 0, Math.PI * 2);
      ctx.fill();

      ctx.translate(0, -hop);
      ctx.scale(dir, 1);

      // Fluffy curved squirrel tail!
      ctx.fillStyle = '#9c6239';
      ctx.strokeStyle = INK;
      ctx.lineWidth = 2.2;
      ctx.beginPath();
      ctx.ellipse(-9, -6, 8, 11, -0.45, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();

      // Body + Head
      ctx.fillStyle = '#b47444';
      ctx.beginPath();
      ctx.ellipse(0, 1, 9, 6.5, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();

      ctx.beginPath();
      ctx.arc(8, -4, 5.5, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();

      // Little ear & bright eye
      ctx.beginPath();
      ctx.arc(6, -9, 2.4, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();

      ctx.fillStyle = '#1d1917';
      ctx.beginPath();
      ctx.arc(10, -4.5, 1.4, 0, Math.PI * 2);
      ctx.fill();
    }

    ctx.restore();
  }
}

/**
 * Draws drifting rain clouds & diagonal rain streaks spawning puddles!
 */
export function drawRainClouds(ctx, clouds, time) {
  for (const c of clouds) {
    ctx.save();
    ctx.translate(c.x, c.y);

    // Rain streaks underneath
    ctx.strokeStyle = 'rgba(182, 226, 255, 0.65)';
    ctx.lineWidth = 2;
    ctx.lineCap = 'round';
    for (let i = 0; i < 7; i++) {
      const rx = -30 + i * 10;
      const drop = ((time * 2.6 + i * 0.27) % 1) * 52;
      ctx.beginPath();
      ctx.moveTo(rx, 8 + drop);
      ctx.lineTo(rx - 5, 19 + drop);
      ctx.stroke();
    }

    // Soft puffy storm cloud
    ctx.fillStyle = 'rgba(108, 134, 158, 0.88)';
    ctx.strokeStyle = INK;
    ctx.lineWidth = 2.4;
    ctx.beginPath();
    ctx.arc(-20, 2, 16, 0, Math.PI * 2);
    ctx.arc(20, 2, 16, 0, Math.PI * 2);
    ctx.arc(0, -6, 22, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    ctx.fillStyle = 'rgba(164, 188, 210, 0.72)';
    ctx.beginPath();
    ctx.arc(-6, -10, 12, 0, Math.PI * 2);
    ctx.fill();

    ctx.restore();
  }
}
