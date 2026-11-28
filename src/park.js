const INK = '#2b1d16';

// Portrait camera viewport in world units (keeps characters big & readable on phones)
export const VIEW_W = 420;
export const VIEW_H = 740;

// Spacious scrolling dog park (~3.8x bigger yard so Evie can truly break away!)
export const WORLD_W = 820;
export const WORLD_H = 1120;

export const PLAY_BOUNDS = {
  left: 44,
  right: WORLD_W - 44,
  top: 52,
  bottom: WORLD_H - 52,
};

/**
 * Generates a spacious dog park with benches, shady oak trees, and
 * 3 Dog-Only Agility Tunnels framed by hedges (Evie zips right through; Jesse must go around!).
 */
export function createParkLayout() {
  // Agility tunnels: Evie passes straight through (+ mini speed zip!), Jesse is blocked!
  const tunnels = [
    { id: 1, x: 255, y: 350, rx: 28, ry: 20, color: '#2e86c1', stripe: '#ffcb47' },
    { id: 2, x: 565, y: 565, rx: 28, ry: 20, color: '#e67e22', stripe: '#fff9ee' },
    { id: 3, x: 385, y: 805, rx: 28, ry: 20, color: '#2e86c1', stripe: '#ffcb47' },
  ];

  // Solid hedges flanking each agility tunnel so going around actually takes Jesse a detour!
  const hedges = [];
  for (const t of tunnels) {
    hedges.push({ type: 'hedge', x: t.x - 66, y: t.y, rx: 38, ry: 18, radius: 24 });
    hedges.push({ type: 'hedge', x: t.x + 66, y: t.y, rx: 38, ry: 18, radius: 24 });
  }

  const obstacles = [
    ...hedges,
    { type: 'bench', x: 160, y: 195, rx: 32, ry: 13, radius: 22 },
    { type: 'tree', x: 640, y: 225, rx: 22, ry: 22, radius: 21 },
    { type: 'tree', x: 148, y: 575, rx: 22, ry: 22, radius: 21 },
    { type: 'bench', x: 655, y: 405, rx: 32, ry: 13, radius: 22 },
    { type: 'bench', x: 180, y: 925, rx: 32, ry: 13, radius: 22 },
    { type: 'tree', x: 660, y: 875, rx: 22, ry: 22, radius: 21 },
    { type: 'tree', x: 425, y: 180, rx: 22, ry: 22, radius: 21 },
  ];

  // Decorative grass tufts & wildflowers across the big park
  const tufts = [];
  for (let i = 0; i < 86; i++) {
    const x = PLAY_BOUNDS.left + 16 + ((i * 137 + 47) % (PLAY_BOUNDS.right - PLAY_BOUNDS.left - 32));
    const y = PLAY_BOUNDS.top + 16 + ((i * 211 + 83) % (PLAY_BOUNDS.bottom - PLAY_BOUNDS.top - 32));
    tufts.push({
      x,
      y,
      flower: i % 5 === 0,
      color: i % 10 === 0 ? '#fff6b7' : '#ffffff',
      scale: 0.8 + (i % 4) * 0.14,
    });
  }

  return { obstacles, tunnels, tufts };
}

/**
 * Generates organic blob points for a puddle so every puddle feels hand-drawn.
 */
export function createPuddle(id, x, y, tier = 'medium') {
  const specs = {
    small: { radius: 22, messValue: 5.8, score: 65, splashPower: 0.72 },
    medium: { radius: 32, messValue: 9.5, score: 115, splashPower: 1.0 },
    giant: { radius: 46, messValue: 17.5, score: 230, splashPower: 1.45 },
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
    juiciness: 1,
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
export function drawParkGround(ctx, layout) {
  // Base meadow gradient across the full scrolling park
  const grad = ctx.createLinearGradient(0, 0, 0, WORLD_H);
  grad.addColorStop(0, '#64ac55');
  grad.addColorStop(0.5, '#599f4f');
  grad.addColorStop(1, '#4b8d44');
  ctx.fillStyle = grad;
  ctx.fillRect(-120, -140, WORLD_W + 240, WORLD_H + 280);

  // Subtle mowed grass stripes
  ctx.fillStyle = 'rgba(255, 255, 224, 0.055)';
  for (let y = 0; y < WORLD_H; y += 64) {
    ctx.fillRect(0, y, WORLD_W, 32);
  }

  // Soft sunlit meadow clearings
  ctx.fillStyle = 'rgba(182, 232, 114, 0.14)';
  ctx.beginPath();
  ctx.ellipse(210, 250, 120, 72, -0.2, 0, Math.PI * 2);
  ctx.ellipse(610, 480, 130, 82, 0.25, 0, Math.PI * 2);
  ctx.ellipse(270, 720, 135, 76, -0.1, 0, Math.PI * 2);
  ctx.ellipse(570, 950, 125, 68, 0.15, 0, Math.PI * 2);
  ctx.fill();

  // Scenic winding park loop footpath (gives great visual landmarks as camera scrolls!)
  ctx.save();
  ctx.strokeStyle = 'rgba(218, 189, 140, 0.36)';
  ctx.lineWidth = 56;
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  ctx.beginPath();
  ctx.moveTo(410, PLAY_BOUNDS.top);
  ctx.bezierCurveTo(220, 340, 620, 520, 410, 760);
  ctx.bezierCurveTo(250, 900, 560, 980, 410, PLAY_BOUNDS.bottom);
  ctx.stroke();

  ctx.strokeStyle = 'rgba(196, 163, 112, 0.3)';
  ctx.lineWidth = 38;
  ctx.stroke();
  ctx.restore();

  // Grass tufts & wildflowers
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
  drawFence(ctx);
}

function drawFence(ctx) {
  const l = PLAY_BOUNDS.left - 14;
  const r = PLAY_BOUNDS.right + 14;
  const t = PLAY_BOUNDS.top - 14;
  const b = PLAY_BOUNDS.bottom + 14;

  // Fence rails
  ctx.strokeStyle = INK;
  ctx.lineWidth = 8.5;
  ctx.lineJoin = 'round';
  ctx.strokeRect(l, t, r - l, b - t);

  ctx.strokeStyle = '#c5925d';
  ctx.lineWidth = 4.4;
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

  for (let x = l; x <= r; x += 62) {
    drawPost(x, t);
    drawPost(x, b);
  }
  for (let y = t + 62; y < b - 20; y += 64) {
    drawPost(l, y);
    drawPost(r, y);
  }

  // Corner shrubs
  const bushes = [
    [l + 6, t + 4, 18],
    [r - 6, t + 4, 18],
    [l + 6, b - 4, 18],
    [r - 6, b - 4, 18],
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
 * Draws the floor shadow & opening of Dog Agility Tunnels (under characters).
 */
export function drawTunnelFloor(ctx, tunnels) {
  for (const t of tunnels) {
    ctx.save();
    ctx.translate(t.x, t.y);
    // Ground shadow
    ctx.fillStyle = 'rgba(26, 40, 20, 0.28)';
    ctx.beginPath();
    ctx.roundRect(-t.rx - 3, -t.ry + 4, (t.rx + 3) * 2, t.ry * 2, 12);
    ctx.fill();
    // Dark tunnel floor interior
    ctx.fillStyle = '#20384a';
    ctx.beginPath();
    ctx.roundRect(-t.rx + 2, -t.ry + 2, (t.rx - 2) * 2, (t.ry - 2) * 2, 10);
    ctx.fill();
    ctx.restore();
  }
}

/**
 * Draws the arched top of Dog Agility Tunnels (over Evie when she zips through!).
 */
export function drawTunnelArches(ctx, tunnels, time) {
  for (const t of tunnels) {
    ctx.save();
    ctx.translate(t.x, t.y);

    // Arched fabric tunnel roof
    ctx.fillStyle = t.color;
    ctx.strokeStyle = INK;
    ctx.lineWidth = 2.6;
    ctx.beginPath();
    ctx.roundRect(-t.rx, -t.ry - 2, t.rx * 2, t.ry * 2, 12);
    ctx.fill();
    ctx.stroke();

    // Ribbed agility tunnel rings
    ctx.strokeStyle = t.stripe;
    ctx.lineWidth = 3.2;
    ctx.beginPath();
    ctx.moveTo(-t.rx + 5, -t.ry + 7);
    ctx.lineTo(t.rx - 5, -t.ry + 7);
    ctx.moveTo(-t.rx + 5, t.ry - 9);
    ctx.lineTo(t.rx - 5, t.ry - 9);
    ctx.stroke();

    // Cute glowing "🐾" badge showing it's a dog shortcut!
    const pulse = 0.8 + Math.sin(time * 4 + t.id) * 0.2;
    ctx.globalAlpha = pulse;
    ctx.fillStyle = '#fff9ee';
    ctx.font = '700 10px Fredoka, sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('🐾 ZOOM', 0, -1);

    ctx.restore();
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
      const b1 = (time * 1.4 + p.bubblePhase) % 1;
      const b2 = (time * 1.1 + p.bubblePhase + 0.5) % 1;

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

      const pulse = 0.65 + Math.sin(time * 4.5) * 0.35;
      ctx.fillStyle = `rgba(255, 224, 130, ${0.82 * pulse})`;
      ctx.font = '700 9.5px Fredoka, sans-serif';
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
 * Draws park benches, hedges, and tree trunks at ground level.
 */
export function drawObstacleBase(ctx, obs) {
  ctx.save();
  ctx.translate(obs.x, obs.y);

  if (obs.type === 'bench') {
    ctx.fillStyle = 'rgba(31, 21, 14, 0.22)';
    ctx.beginPath();
    ctx.roundRect(-34, -4, 68, 22, 8);
    ctx.fill();

    ctx.fillStyle = '#404850';
    ctx.strokeStyle = INK;
    ctx.lineWidth = 2;
    ctx.fillRect(-26, 4, 6, 10);
    ctx.strokeRect(-26, 4, 6, 10);
    ctx.fillRect(20, 4, 6, 10);
    ctx.strokeRect(20, 4, 6, 10);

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
  } else if (obs.type === 'hedge') {
    // Lush bushy park hedge wall flanking an agility tunnel
    ctx.fillStyle = 'rgba(24, 44, 22, 0.26)';
    ctx.beginPath();
    ctx.roundRect(-obs.rx - 2, -obs.ry + 6, (obs.rx + 2) * 2, obs.ry * 2, 16);
    ctx.fill();

    const puffs = [
      [-22, 0, 17],
      [0, -2, 20],
      [22, 0, 17],
    ];
    ctx.fillStyle = INK;
    for (const [px, py, pr] of puffs) {
      ctx.beginPath();
      ctx.arc(px, py, pr + 2.5, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.fillStyle = '#2d6a34';
    for (const [px, py, pr] of puffs) {
      ctx.beginPath();
      ctx.arc(px, py, pr, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.fillStyle = '#489549';
    for (const [px, py, pr] of puffs) {
      ctx.beginPath();
      ctx.arc(px, py - 3, pr * 0.78, 0, Math.PI * 2);
      ctx.fill();
    }
    // Cute little pink/yellow hedge berries
    ctx.fillStyle = '#ffdf6b';
    ctx.beginPath();
    ctx.arc(-14, -5, 2.5, 0, Math.PI * 2);
    ctx.arc(12, -3, 2.5, 0, Math.PI * 2);
    ctx.fill();
  } else if (obs.type === 'tree') {
    ctx.fillStyle = 'rgba(26, 48, 24, 0.26)';
    ctx.beginPath();
    ctx.ellipse(4, 14, 34, 18, 0, 0, Math.PI * 2);
    ctx.fill();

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

  ctx.fillStyle = INK;
  for (const [px, py, pr] of puffs) {
    ctx.beginPath();
    ctx.arc(px, py, pr + 2.8, 0, Math.PI * 2);
    ctx.fill();
  }

  ctx.fillStyle = '#2f6d36';
  for (const [px, py, pr] of puffs) {
    ctx.beginPath();
    ctx.arc(px, py, pr, 0, Math.PI * 2);
    ctx.fill();
  }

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
  for (const tr of treats) {
    ctx.save();
    ctx.translate(tr.x, tr.y);

    const pulse = 1 + Math.sin(time * 9) * 0.14;
    ctx.strokeStyle = 'rgba(255, 223, 112, 0.8)';
    ctx.lineWidth = 2.2;
    ctx.setLineDash([4, 4]);
    ctx.beginPath();
    ctx.arc(0, 0, 18 * pulse, 0, Math.PI * 2);
    ctx.stroke();
    ctx.setLineDash([]);

    ctx.fillStyle = 'rgba(30, 20, 12, 0.22)';
    ctx.beginPath();
    ctx.ellipse(0, 7, 10, 4.5, 0, 0, Math.PI * 2);
    ctx.fill();

    const arcY = tr.airTime > 0 ? Math.sin((tr.airTime / 0.35) * Math.PI) * 26 : Math.sin(time * 6) * 2;
    ctx.translate(0, -arcY);
    ctx.rotate(tr.airTime > 0 ? time * 14 : 0.2);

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

  for (const pk of pickups) {
    ctx.save();
    ctx.translate(pk.x, pk.y);

    if (pk.type === 'ball') {
      const bounce = Math.abs(Math.sin(time * 7.5)) * 12;
      ctx.strokeStyle = 'rgba(208, 255, 76, 0.78)';
      ctx.lineWidth = 2.4;
      ctx.beginPath();
      ctx.ellipse(0, 7, 16 - bounce * 0.3, 8 - bounce * 0.15, 0, 0, Math.PI * 2);
      ctx.stroke();

      ctx.fillStyle = 'rgba(26, 20, 14, 0.25)';
      ctx.beginPath();
      ctx.ellipse(0, 7, 10 - bounce * 0.25, 4.5, 0, 0, Math.PI * 2);
      ctx.fill();

      ctx.translate(0, -bounce);
      ctx.fillStyle = '#c8f03e';
      ctx.strokeStyle = INK;
      ctx.lineWidth = 2.2;
      ctx.beginPath();
      ctx.arc(0, 0, 10, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();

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

      ctx.fillStyle = '#9c6239';
      ctx.strokeStyle = INK;
      ctx.lineWidth = 2.2;
      ctx.beginPath();
      ctx.ellipse(-9, -6, 8, 11, -0.45, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();

      ctx.fillStyle = '#b47444';
      ctx.beginPath();
      ctx.ellipse(0, 1, 9, 6.5, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();

      ctx.beginPath();
      ctx.arc(8, -4, 5.5, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();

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
