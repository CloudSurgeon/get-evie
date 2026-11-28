const INK = '#2b1d16';

function clamp(v, min, max) {
  return Math.max(min, Math.min(max, v));
}

function lerp(a, b, t) {
  return a + (b - a) * t;
}

function lerpColor(rgbA, rgbB, t) {
  const k = clamp(t, 0, 1);
  const r = Math.round(lerp(rgbA[0], rgbB[0], k));
  const g = Math.round(lerp(rgbA[1], rgbB[1], k));
  const b = Math.round(lerp(rgbA[2], rgbB[2], k));
  return `rgb(${r}, ${g}, ${b})`;
}

/**
 * Draws a scalloped curly-fur silhouette (great for Labradoodle puffs).
 */
function traceFluffyCircle(ctx, cx, cy, rx, ry, bumps, amp, phase = 0) {
  ctx.beginPath();
  const steps = bumps * 6;
  for (let i = 0; i <= steps; i++) {
    const a = (i / steps) * Math.PI * 2;
    const wave = Math.abs(Math.sin(a * bumps * 0.5 + phase)) * amp;
    const x = cx + Math.cos(a) * (rx + wave);
    const y = cy + Math.sin(a) * (ry + wave);
    if (i === 0) ctx.moveTo(x, y);
    else ctx.lineTo(x, y);
  }
  ctx.closePath();
}

/**
 * Draws Evie (Everest): curly charcoal-gray & white Labradoodle with
 * white forehead blaze, fluffy white muzzle, white socks, floppy dark ears,
 * and pink collar tag, with progressive muddiness (0 -> 1).
 */
export function drawEvie(ctx, evie, time) {
  const {
    x,
    y,
    facingX = 1,
    speed = 0,
    mudLevel = 0,
    zoomieTimer = 0,
    shakeTimer = 0,
    wipedTimer = 0,
    turboTimer = 0,
    treatDistractTimer = 0,
  } = evie;

  const moving = speed > 12;
  const runFreq = zoomieTimer > 0 || turboTimer > 0 ? 22 : 14;
  const stride = moving ? Math.sin(time * runFreq) : 0;
  const bounce = moving ? Math.abs(Math.sin(time * runFreq)) * 4.5 : Math.sin(time * 3.2) * 1.1;
  const shakeOffset = shakeTimer > 0 ? Math.sin(time * 58) * 5.5 : 0;
  const dir = facingX < -0.15 ? -1 : 1;

  ctx.save();
  ctx.translate(x + shakeOffset, y);

  // Turbo / Zoomie aura under feet
  if (zoomieTimer > 0 || turboTimer > 0) {
    ctx.save();
    const pulse = 1 + Math.sin(time * 24) * 0.1;
    ctx.strokeStyle = turboTimer > 0 ? 'rgba(255, 211, 56, 0.85)' : 'rgba(130, 232, 255, 0.85)';
    ctx.lineWidth = 3.5;
    ctx.beginPath();
    ctx.ellipse(0, 12, 26 * pulse, 13 * pulse, 0, 0, Math.PI * 2);
    ctx.stroke();
    ctx.restore();
  }

  // Mud Shake expanding spray ring
  if (shakeTimer > 0) {
    const progress = 1 - clamp(shakeTimer / 0.45, 0, 1);
    ctx.save();
    ctx.strokeStyle = `rgba(110, 66, 33, ${0.75 * (1 - progress)})`;
    ctx.lineWidth = 5 * (1 - progress * 0.5);
    ctx.setLineDash([7, 6]);
    ctx.beginPath();
    ctx.arc(0, 0, 22 + progress * 92, 0, Math.PI * 2);
    ctx.stroke();
    ctx.restore();
  }

  // Ground shadow
  ctx.fillStyle = 'rgba(34, 24, 16, 0.25)';
  ctx.beginPath();
  ctx.ellipse(0, 15, 20 - bounce * 0.4, 9 - bounce * 0.2, 0, 0, Math.PI * 2);
  ctx.fill();

  ctx.translate(0, -bounce);
  ctx.scale(dir, 1);

  // Subtle squash & stretch
  const sx = 1 + (moving ? Math.cos(time * runFreq * 2) * 0.04 : 0) + (shakeTimer > 0 ? 0.08 : 0);
  const sy = 1 / sx;
  ctx.scale(sx, sy);

  // Color helpers shifting with mudLevel
  const sockColor = lerpColor([247, 245, 240], [118, 74, 42], clamp(mudLevel * 1.45, 0, 1));
  const chestColor = lerpColor([248, 246, 241], [136, 88, 52], clamp((mudLevel - 0.12) * 1.15, 0, 1));
  const coatColor = lerpColor([68, 73, 81], [94, 62, 39], clamp((mudLevel - 0.2) * 0.95, 0, 1));
  const silverCurl = lerpColor([144, 150, 158], [126, 86, 54], clamp((mudLevel - 0.2) * 1.0, 0, 1));
  const earColor = lerpColor([44, 47, 52], [82, 50, 28], clamp((mudLevel - 0.25) * 0.9, 0, 1));
  const muzzleColor = lerpColor([251, 249, 245], [156, 108, 68], clamp((mudLevel - 0.32) * 0.95, 0, 1));

  // Wagging curly tail
  const tailWag = Math.sin(time * (moving ? 22 : 11)) * 0.45;
  ctx.save();
  ctx.translate(-16, -2);
  ctx.rotate(-0.6 + tailWag);
  ctx.fillStyle = coatColor;
  ctx.strokeStyle = INK;
  ctx.lineWidth = 2.4;
  ctx.beginPath();
  ctx.ellipse(-6, -3, 8.5, 5, -0.3, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();
  // Cute silver tip on tail
  ctx.fillStyle = silverCurl;
  ctx.beginPath();
  ctx.arc(-11, -5, 3.6, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();

  // Back paws (fluffy white socks -> muddy socks!)
  const drawPaw = (px, py, rot) => {
    ctx.save();
    ctx.translate(px, py);
    ctx.rotate(rot);
    ctx.fillStyle = sockColor;
    ctx.strokeStyle = INK;
    ctx.lineWidth = 2.2;
    ctx.beginPath();
    ctx.roundRect(-4.2, -3, 8.4, 12.5, 4.2);
    ctx.fill();
    ctx.stroke();
    // Mud dipped toes
    if (mudLevel > 0.07) {
      ctx.fillStyle = '#5e371d';
      ctx.beginPath();
      ctx.ellipse(0, 7.5, 4.2, 3.2 * clamp(mudLevel * 1.8, 0.35, 1), 0, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
  };

  drawPaw(-11, 7, stride * 0.45);
  drawPaw(-4, 8, -stride * 0.45);

  // Curly charcoal-gray body
  traceFluffyCircle(ctx, -2, 0, 16.5, 11.5, 10, 2.3, 0.3);
  ctx.fillStyle = coatColor;
  ctx.fill();
  ctx.lineWidth = 2.6;
  ctx.strokeStyle = INK;
  ctx.stroke();

  // Silver-gray curly texture highlights on back (like Evie's photos!)
  ctx.fillStyle = silverCurl;
  [
    [-9, -4, 4.3],
    [-2, -6, 4.6],
    [-6, 2, 4.0],
    [3, -2, 4.2],
  ].forEach(([cx, cy, r]) => {
    ctx.beginPath();
    ctx.arc(cx, cy, r, 0, Math.PI * 2);
    ctx.fill();
  });

  // Fluffy white chest bib
  ctx.fillStyle = chestColor;
  ctx.beginPath();
  ctx.ellipse(9.5, 3.5, 7.8, 8.5, 0.15, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = INK;
  ctx.lineWidth = 2.1;
  ctx.stroke();

  // Front fluffy white socks
  drawPaw(5, 8, -stride * 0.5);
  drawPaw(11.5, 7, stride * 0.5);

  // Pink collar tag (distinctive detail from Evie's photo!)
  ctx.fillStyle = '#ef5c88';
  ctx.strokeStyle = INK;
  ctx.lineWidth = 1.7;
  ctx.beginPath();
  ctx.arc(13, 6.2, 3.4, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();

  // Head group
  ctx.save();
  const headBob = Math.sin(time * (moving ? runFreq : 3.5)) * 1.2;
  ctx.translate(12, -10 + headBob);
  if (shakeTimer > 0) {
    ctx.rotate(Math.sin(time * 66) * 0.32);
  }

  // Far floppy ear
  const earFlap = moving ? Math.sin(time * runFreq + 0.8) * 0.22 : 0;
  ctx.save();
  ctx.translate(4, -3);
  ctx.rotate(-0.35 - earFlap - (zoomieTimer > 0 ? 0.45 : 0));
  ctx.fillStyle = earColor;
  ctx.strokeStyle = INK;
  ctx.lineWidth = 2.2;
  ctx.beginPath();
  ctx.ellipse(3, 5.5, 5.2, 8.8, -0.2, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();
  ctx.restore();

  // Curly head crown
  traceFluffyCircle(ctx, 0, 0, 12.2, 11.2, 9, 2.0, 0.8);
  ctx.fillStyle = coatColor;
  ctx.fill();
  ctx.strokeStyle = INK;
  ctx.lineWidth = 2.5;
  ctx.stroke();

  // Signature white forehead blaze + fluffy white snout/mustache!
  ctx.fillStyle = muzzleColor;
  ctx.beginPath();
  ctx.ellipse(1.5, -5.5, 4.4, 6.2, 0.12, 0, Math.PI * 2);
  ctx.fill();

  ctx.beginPath();
  ctx.ellipse(6.2, 3.2, 9.2, 6.8, 0.05, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = INK;
  ctx.lineWidth = 2.1;
  ctx.stroke();

  // Near floppy charcoal ear
  ctx.save();
  ctx.translate(-7.5, -2.5);
  ctx.rotate(0.28 + earFlap - (zoomieTimer > 0 ? 0.55 : 0));
  ctx.fillStyle = earColor;
  ctx.strokeStyle = INK;
  ctx.lineWidth = 2.3;
  ctx.beginPath();
  ctx.ellipse(-1.5, 6.5, 5.8, 9.8, 0.18, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();
  ctx.restore();

  // Happy open grin + wagging pink tongue
  ctx.fillStyle = '#3b1d1c';
  ctx.beginPath();
  ctx.arc(8.4, 6.2, 3.3, 0, Math.PI);
  ctx.fill();
  ctx.fillStyle = '#ff7b9c';
  ctx.beginPath();
  const tongueWag = Math.sin(time * 16) * 0.8;
  ctx.ellipse(9.2, 8.6 + tongueWag * 0.3, 2.6, 3.4, 0.15, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = INK;
  ctx.lineWidth = 1.4;
  ctx.stroke();

  // Big glossy black button nose
  ctx.fillStyle = '#1f1c1b';
  ctx.beginPath();
  ctx.ellipse(12.2, 1.5, 4.1, 3.1, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = 'rgba(255,255,255,0.65)';
  ctx.beginPath();
  ctx.ellipse(11.1, 0.4, 1.4, 0.9, -0.3, 0, Math.PI * 2);
  ctx.fill();

  // Bright happy eye (or dizzy spiral if wiped)
  if (wipedTimer > 0) {
    ctx.strokeStyle = INK;
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(3.2, -4.2);
    ctx.lineTo(6.8, -1.2);
    ctx.moveTo(6.8, -4.2);
    ctx.lineTo(3.2, -1.2);
    ctx.stroke();
  } else {
    ctx.fillStyle = '#1d1917';
    ctx.beginPath();
    ctx.arc(5.2, -2.8, 2.3, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    ctx.arc(5.9, -3.5, 0.9, 0, Math.PI * 2);
    ctx.fill();
  }

  // Progressive mud splats on head/muzzle
  if (mudLevel > 0.32) {
    ctx.fillStyle = '#623a1e';
    ctx.beginPath();
    ctx.arc(7.5, -0.5, 2.6 * clamp(mudLevel, 0.4, 1), 0, Math.PI * 2);
    ctx.fill();
  }
  if (mudLevel > 0.6) {
    ctx.fillStyle = '#532f16';
    ctx.beginPath();
    ctx.ellipse(-2, -6, 4.2, 2.8, -0.2, 0, Math.PI * 2);
    ctx.fill();
    // Dripping mud drop off chin
    const drip = (time * 3.5) % 1;
    ctx.fillStyle = '#6c4020';
    ctx.beginPath();
    ctx.arc(10.5, 9 + drip * 7, 2.1 * (1 - drip * 0.4), 0, Math.PI * 2);
    ctx.fill();
  }

  ctx.restore(); // end head

  // Progressive chunky mud globs on Evie's body
  if (mudLevel > 0.25) {
    const spots = [
      { bx: -7, by: -2, r: 4.5, min: 0.25 },
      { bx: 1, by: 2, r: 5.2, min: 0.4 },
      { bx: -12, by: 3, r: 4.0, min: 0.52 },
      { bx: -2, by: -6, r: 5.0, min: 0.68 },
      { bx: 6, by: 1, r: 4.2, min: 0.8 },
    ];
    ctx.fillStyle = '#5b3419';
    for (const s of spots) {
      if (mudLevel >= s.min) {
        const scale = clamp((mudLevel - s.min) / 0.22, 0.35, 1);
        ctx.beginPath();
        ctx.ellipse(s.bx, s.by, s.r * scale, s.r * 0.78 * scale, 0.2, 0, Math.PI * 2);
        ctx.fill();
      }
    }
    // Glossy mud highlight at full Swamp Doodle!
    if (mudLevel > 0.78) {
      ctx.fillStyle = 'rgba(216, 166, 118, 0.45)';
      ctx.beginPath();
      ctx.ellipse(-5, -5, 3.5, 1.6, -0.2, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  ctx.restore();

  // Floating status icons above Evie (unflipped)
  if (wipedTimer > 0) {
    ctx.save();
    ctx.translate(x, y - 34);
    for (let i = 0; i < 3; i++) {
      const a = time * 6 + (i * Math.PI * 2) / 3;
      ctx.fillStyle = '#8ce8ff';
      ctx.strokeStyle = INK;
      ctx.lineWidth = 1.4;
      ctx.beginPath();
      ctx.arc(Math.cos(a) * 12, Math.sin(a) * 4, 3.2, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
    }
    ctx.restore();
  } else if (treatDistractTimer > 0) {
    ctx.save();
    ctx.translate(x, y - 34 - Math.sin(time * 10) * 3);
    ctx.font = '700 15px Fredoka, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('🦴😍', 0, 0);
    ctx.restore();
  }
}

/**
 * Draws Jesse in the park: crimson baseball cap, rust-red quarter-zip fleece
 * over mustard tee, light stubble, jeans, and dog towel that gets muddier.
 */
export function drawJesse(ctx, jesse, time, frustration = 0) {
  const {
    x,
    y,
    facingX = 1,
    facingY = 0,
    speed = 0,
    mudLevel = 0,
    lungeTimer = 0,
    capPopTimer = 0,
    stompTimer = 0,
    pegTimer = 0,
    boostTimer = 0,
  } = jesse;

  const isPeg = pegTimer > 0;
  const moving = speed > 10;
  const runFreq = lungeTimer > 0 ? 20 : 12 + frustration * 4;
  const stride = moving ? Math.sin(time * runFreq) : 0;
  const bounce = isPeg
    ? Math.abs(Math.sin(time * 15)) * 4.8
    : moving
      ? Math.abs(Math.sin(time * runFreq)) * 3.8
      : stompTimer > 0
        ? Math.abs(Math.sin(time * 26)) * 6
        : Math.sin(time * 2.8) * 0.8;

  const rageJitter = frustration > 0.72 || isPeg ? Math.sin(time * 48) * (isPeg ? 1.8 : (frustration - 0.65) * 4.5) : 0;
  const dir = facingX < -0.15 ? -1 : 1;

  ctx.save();
  ctx.translate(x + rageJitter, y);

  // Boost ring if Jesse grabbed tennis ball
  if (boostTimer > 0) {
    ctx.strokeStyle = 'rgba(255, 224, 102, 0.9)';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.ellipse(0, 16, 22, 10, 0, 0, Math.PI * 2);
    ctx.stroke();
  }

  // Ground shadow
  ctx.fillStyle = 'rgba(34, 24, 16, 0.27)';
  ctx.beginPath();
  ctx.ellipse(0, 17, 17, 8, 0, 0, Math.PI * 2);
  ctx.fill();

  // Towel lunge forward swoosh effect!
  if (lungeTimer > 0) {
    const angle = Math.atan2(facingY, facingX || dir);
    ctx.save();
    ctx.rotate(angle);
    ctx.fillStyle = 'rgba(255, 250, 238, 0.38)';
    ctx.strokeStyle = 'rgba(255, 250, 238, 0.85)';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.arc(14, 0, 24, -0.95, 0.95);
    ctx.stroke();
    ctx.restore();
  }

  ctx.translate(0, -bounce);
  ctx.scale(dir, 1);

  // Forward hunch when grabbing knee ("Ow my peg!"), or slight lean when running/lunging
  const lean = isPeg ? 0.3 : lungeTimer > 0 ? 0.24 : moving ? 0.08 : 0;
  ctx.rotate(lean);

  // Sneakers & Jeans legs
  const drawLeg = (lx, rot, liftY = 0) => {
    ctx.save();
    ctx.translate(lx, 6 + liftY);
    ctx.rotate(rot);
    ctx.fillStyle = '#364d68';
    ctx.strokeStyle = INK;
    ctx.lineWidth = 2.2;
    ctx.beginPath();
    ctx.roundRect(-4.2, -1, 8.4, 11, 3.5);
    ctx.fill();
    ctx.stroke();

    // Sneaker
    ctx.fillStyle = mudLevel > 0.3 ? '#6d472b' : '#dedbd2';
    ctx.beginPath();
    ctx.roundRect(-4.5, 8, 10.5, 5.2, 2.6);
    ctx.fill();
    ctx.stroke();
    ctx.restore();
  };

  if (isPeg) {
    // Hopping on back leg while front knee is hiked up in pain!
    drawLeg(-5, 0.08, 0);
    drawLeg(6.5, -1.05, -2.5);
  } else {
    drawLeg(-5, stride * 0.45);
    drawLeg(5, -stride * 0.45);
  }

  // Torso: Rust-red / burgundy quarter-zip fleece!
  const fleeceColor = lerpColor([154, 52, 50], [108, 60, 40], clamp(mudLevel * 0.55, 0, 0.55));
  ctx.fillStyle = fleeceColor;
  ctx.strokeStyle = INK;
  ctx.lineWidth = 2.6;
  ctx.beginPath();
  ctx.roundRect(-13.5, -12, 27, 21, 8);
  ctx.fill();
  ctx.stroke();

  // Mustard-gold undershirt V-collar
  ctx.fillStyle = '#d7a13b';
  ctx.beginPath();
  ctx.moveTo(-4, -12);
  ctx.lineTo(4, -12);
  ctx.lineTo(0, -4.5);
  ctx.closePath();
  ctx.fill();

  // Quarter-zip collar flaps & silver zipper
  ctx.strokeStyle = INK;
  ctx.lineWidth = 1.8;
  ctx.beginPath();
  ctx.moveTo(-5, -12);
  ctx.lineTo(0, -4);
  ctx.lineTo(5, -12);
  ctx.stroke();
  ctx.strokeStyle = '#d6dce2';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(0, -4);
  ctx.lineTo(0, 3);
  ctx.stroke();

  // Mud blotches on Jesse's rust-red fleece
  if (mudLevel > 0.15) {
    ctx.fillStyle = '#5c351a';
    const splats = [
      [-6, 1, 3.6, 0.15],
      [6, -2, 4.2, 0.32],
      [-1, 5, 4.8, 0.5],
      [7, 4, 3.5, 0.72],
    ];
    for (const [sx, sy, sr, min] of splats) {
      if (mudLevel >= min) {
        ctx.beginPath();
        ctx.ellipse(sx, sy, sr, sr * 0.75, 0.3, 0, Math.PI * 2);
        ctx.fill();
      }
    }
  }

  // Front arm: grabs raised knee during "Ow my peg!", otherwise holds dog towel!
  const armSwing = isPeg
    ? 0.25 + Math.sin(time * 28) * 0.08
    : lungeTimer > 0
      ? -1.05
      : stompTimer > 0
        ? -1.4 + Math.sin(time * 26) * 0.35
        : -stride * 0.4;
  ctx.save();
  ctx.translate(10, -5);
  ctx.rotate(armSwing);

  // Fleece sleeve
  ctx.fillStyle = fleeceColor;
  ctx.strokeStyle = INK;
  ctx.lineWidth = 2.2;
  ctx.beginPath();
  ctx.roundRect(-3.5, -2, 7, 13, 3.5);
  ctx.fill();
  ctx.stroke();

  // Hand clutching knee (or towel)
  ctx.fillStyle = '#f0bda0';
  ctx.beginPath();
  ctx.arc(0, 12, 4.0, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();

  // Dog towel (draped loosely when clutching knee)
  const towelColor = lerpColor([252, 250, 246], [134, 88, 52], clamp(mudLevel * 1.15, 0, 1));
  const towelFlutter = Math.sin(time * (lungeTimer > 0 ? 34 : 12)) * 3.5;
  ctx.fillStyle = towelColor;
  ctx.strokeStyle = INK;
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(1, 11);
  ctx.quadraticCurveTo(11, 13 + towelFlutter, 15, 22 + towelFlutter * 0.5);
  ctx.lineTo(5, 24 - towelFlutter * 0.4);
  ctx.quadraticCurveTo(1, 17, -1, 12);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();
  ctx.strokeStyle = '#5c91ba';
  ctx.lineWidth = 1.6;
  ctx.beginPath();
  ctx.moveTo(3, 19);
  ctx.lineTo(12, 18 + towelFlutter * 0.3);
  ctx.stroke();

  ctx.restore(); // end arm

  // Cartoon ouch pain-sparks around Jesse's knee during "Ow my peg!"
  if (isPeg) {
    const pulse = 1 + Math.sin(time * 26) * 0.22;
    ctx.save();
    ctx.translate(14, 7);
    ctx.scale(pulse, pulse);
    ctx.strokeStyle = '#ff3b30';
    ctx.lineWidth = 2.2;
    ctx.lineCap = 'round';
    [
      [-0.8, 5, 11],
      [-0.1, 6, 13],
      [0.6, 5, 11],
    ].forEach(([ang, r1, r2]) => {
      ctx.beginPath();
      ctx.moveTo(Math.cos(ang) * r1, Math.sin(ang) * r1);
      ctx.lineTo(Math.cos(ang) * r2, Math.sin(ang) * r2);
      ctx.stroke();
    });
    ctx.restore();
  }

  // Head
  ctx.save();
  ctx.translate(0, -21);

  // Skin flushes progressively crimson with frustration!
  const skinColor = lerpColor([242, 191, 162], [238, 102, 88], clamp((frustration - 0.3) / 0.65, 0, 1));

  // Ear
  ctx.fillStyle = skinColor;
  ctx.strokeStyle = INK;
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.arc(-10.5, 1, 3.5, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();

  // Face oval
  ctx.fillStyle = skinColor;
  ctx.beginPath();
  ctx.ellipse(0.5, 0, 11, 11.5, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();

  // Light beard stubble on lower jaw
  ctx.fillStyle = 'rgba(105, 84, 74, 0.24)';
  ctx.beginPath();
  ctx.arc(1.2, 2.5, 9.2, 0.15, Math.PI - 0.15);
  ctx.fill();

  // Mud smear on Jesse's cheek
  if (mudLevel > 0.35) {
    ctx.fillStyle = '#60381c';
    ctx.beginPath();
    ctx.ellipse(-3, 4.2, 3.2, 2.1, -0.3, 0, Math.PI * 2);
    ctx.fill();
  }

  // Blue-green eyes (or tight ">" wince during "Ow my peg!")
  if (isPeg) {
    ctx.strokeStyle = INK;
    ctx.lineWidth = 2.2;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(2.6, -3.2);
    ctx.lineTo(6.6, -1.2);
    ctx.lineTo(2.6, 0.8);
    ctx.stroke();
  } else {
    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    ctx.arc(4.8, -1.2, 2.4, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#38707a';
    ctx.beginPath();
    ctx.arc(5.4, -1.2, 1.35, 0, Math.PI * 2);
    ctx.fill();
  }

  // Angry furrowed brow scaling with frustration
  const browTilt = lerp(-0.1, 0.55, frustration);
  ctx.strokeStyle = '#5c4132';
  ctx.lineWidth = 2.2;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(1.5, -4.8 - browTilt * 1.6);
  ctx.lineTo(8.2, -4.5 + browTilt * 2.4);
  ctx.stroke();

  // Mouth: wincing ouch -> smile -> frown -> shouting!
  ctx.strokeStyle = INK;
  ctx.lineWidth = 1.9;
  if (isPeg) {
    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    ctx.roundRect(1.5, 3.4, 7.2, 4.2, 2);
    ctx.fill();
    ctx.stroke();
  } else if (frustration < 0.3) {
    ctx.beginPath();
    ctx.arc(4.5, 3.8, 3.2, 0.2, Math.PI - 0.3);
    ctx.stroke();
  } else if (frustration < 0.68) {
    ctx.beginPath();
    ctx.moveTo(1.8, 5.8);
    ctx.quadraticCurveTo(5.2, 3.5, 8.2, 5.8);
    ctx.stroke();
  } else {
    // Open exasperated shout
    ctx.fillStyle = '#54191b';
    ctx.beginPath();
    ctx.ellipse(5.2, 5.5, 4.2, 3.1, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    // Gritted white teeth
    ctx.fillStyle = '#fff';
    ctx.fillRect(2.3, 3.5, 5.8, 1.6);
  }

  // Ear steam puffs when frustration >= 0.7!
  if (frustration >= 0.7) {
    const puff = (time * 3.8) % 1;
    ctx.fillStyle = `rgba(255, 255, 255, ${0.85 * (1 - puff)})`;
    ctx.beginPath();
    ctx.arc(-15 - puff * 10, -2 - puff * 9, 3.2 + puff * 4, 0, Math.PI * 2);
    ctx.arc(-18 - puff * 14, -5 - puff * 12, 2.4 + puff * 3, 0, Math.PI * 2);
    ctx.fill();
  }

  // Crimson Baseball Cap (pops up in the air during shock/meltdown!)
  const popOffset = capPopTimer > 0 ? Math.sin(clamp(capPopTimer / 0.55, 0, 1) * Math.PI) * 14 : 0;
  const popTilt = capPopTimer > 0 ? -Math.sin(clamp(capPopTimer / 0.55, 0, 1) * Math.PI) * 0.38 : 0;
  ctx.save();
  ctx.translate(0, -6 - popOffset);
  ctx.rotate(popTilt);

  // Cap crown
  ctx.fillStyle = '#b82832';
  ctx.strokeStyle = INK;
  ctx.lineWidth = 2.3;
  ctx.beginPath();
  ctx.arc(0, 1, 11.5, Math.PI, 0);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  // White curved emblem text stripe on front of crimson cap
  ctx.strokeStyle = '#fff7ef';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.arc(3.5, 0.5, 5.5, -Math.PI * 0.78, -Math.PI * 0.25);
  ctx.stroke();

  // Cap brim pointing forward
  ctx.fillStyle = '#991d27';
  ctx.strokeStyle = INK;
  ctx.lineWidth = 2.3;
  ctx.beginPath();
  ctx.ellipse(9.5, 1.2, 8.2, 2.7, 0.08, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();

  // Mud spot on cap
  if (mudLevel > 0.5) {
    ctx.fillStyle = '#5c351a';
    ctx.beginPath();
    ctx.arc(-3, -4, 3.0, 0, Math.PI * 2);
    ctx.fill();
  }

  ctx.restore(); // end cap
  ctx.restore(); // end head
  ctx.restore(); // end Jesse
}

/**
 * High-detail animated comic HUD & Result Portrait of Jesse!
 * 5 clear stages: Chill -> Concerned -> Heated -> Boiling (steam!) -> Meltdown!
 */
export function drawJessePortrait(
  ctx,
  size,
  frustration,
  mudLevel,
  time,
  shockTimer = 0,
  isMeltdown = false,
  isWincing = false
) {
  ctx.save();
  ctx.clearRect(0, 0, size, size);

  const f = clamp(frustration, 0, 1);
  const s = size / 120;
  ctx.scale(s, s);

  // Expressive radial comic background
  let bgInner = '#e7f5df';
  let bgOuter = '#bfe0b5';
  if (isMeltdown || f >= 0.98) {
    bgInner = '#ff6d59';
    bgOuter = '#b91b26';
  } else if (f >= 0.7) {
    bgInner = '#ffb98a';
    bgOuter = '#df4d3a';
  } else if (f >= 0.45) {
    bgInner = '#ffe4a8';
    bgOuter = '#e9984c';
  } else if (f >= 0.2) {
    bgInner = '#f7f1cf';
    bgOuter = '#dfd099';
  }

  const grad = ctx.createRadialGradient(60, 56, 8, 60, 60, 66);
  grad.addColorStop(0, bgInner);
  grad.addColorStop(1, bgOuter);
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 120, 120);

  // Comic radial action lines when heated/boiling/meltdown
  if (f >= 0.62 || isMeltdown) {
    ctx.save();
    ctx.translate(60, 58);
    ctx.rotate(time * (isMeltdown ? 2.2 : 0.9));
    ctx.strokeStyle = isMeltdown ? 'rgba(255, 241, 166, 0.55)' : 'rgba(255, 255, 255, 0.35)';
    ctx.lineWidth = 3;
    for (let i = 0; i < 12; i++) {
      const a = (i / 12) * Math.PI * 2;
      ctx.beginPath();
      ctx.moveTo(Math.cos(a) * 34, Math.sin(a) * 34);
      ctx.lineTo(Math.cos(a) * 66, Math.sin(a) * 66);
      ctx.stroke();
    }
    ctx.restore();
  }

  const shakeX = isMeltdown
    ? Math.sin(time * 52) * 3.5
    : f >= 0.72
      ? Math.sin(time * 36) * 1.8
      : 0;
  const shakeY = isMeltdown ? Math.cos(time * 47) * 2.5 : 0;

  ctx.translate(60 + shakeX, 66 + shakeY);

  // Shoulders: Rust-red quarter-zip fleece + mustard tee
  ctx.fillStyle = '#9b3332';
  ctx.strokeStyle = INK;
  ctx.lineWidth = 3.2;
  ctx.beginPath();
  ctx.ellipse(0, 48, 46, 28, 0, Math.PI, 0);
  ctx.lineTo(46, 62);
  ctx.lineTo(-46, 62);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  // Mustard tee V-neck
  ctx.fillStyle = '#d9a43e';
  ctx.beginPath();
  ctx.moveTo(-14, 24);
  ctx.lineTo(14, 24);
  ctx.lineTo(0, 42);
  ctx.closePath();
  ctx.fill();
  ctx.strokeStyle = INK;
  ctx.lineWidth = 2.4;
  ctx.stroke();

  // Quarter-zip silver zipper line
  ctx.strokeStyle = '#e2e6eb';
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(0, 42);
  ctx.lineTo(0, 58);
  ctx.stroke();

  // Neck
  const skinColor = lerpColor([244, 194, 165], [238, 92, 76], clamp((f - 0.25) / 0.7, 0, 1));
  ctx.fillStyle = skinColor;
  ctx.strokeStyle = INK;
  ctx.lineWidth = 2.8;
  ctx.beginPath();
  ctx.roundRect(-11, 14, 22, 16, 6);
  ctx.fill();
  ctx.stroke();

  // Twin steam jets shooting out of ears when f >= 0.68 or meltdown!
  if (f >= 0.68 || isMeltdown) {
    const steamRate = isMeltdown ? 5.5 : 3.5;
    [-1, 1].forEach((side) => {
      for (let i = 0; i < 3; i++) {
        const p = ((time * steamRate + i * 0.33) % 1);
        const sx = side * (31 + p * 24);
        const sy = -2 - p * 18 + Math.sin(time * 12 + i) * 2;
        ctx.fillStyle = `rgba(255, 255, 255, ${(1 - p) * 0.92})`;
        ctx.beginPath();
        ctx.arc(sx, sy, 4.5 + p * 7.5, 0, Math.PI * 2);
        ctx.fill();
      }
    });
  }

  // Ears
  ctx.fillStyle = skinColor;
  ctx.strokeStyle = INK;
  ctx.lineWidth = 2.8;
  [-28, 28].forEach((ex) => {
    ctx.beginPath();
    ctx.ellipse(ex, -2, 6.5, 9.5, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
  });

  // Head
  ctx.fillStyle = skinColor;
  ctx.beginPath();
  ctx.ellipse(0, -3, 27, 30, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();

  // Warm salt-and-pepper stubble along chin/jaw (authentic to Jesse's photo!)
  ctx.fillStyle = 'rgba(104, 84, 74, 0.22)';
  ctx.beginPath();
  ctx.ellipse(0, 11, 22.5, 15.5, 0, 0.08, Math.PI - 0.08);
  ctx.fill();

  // Flushed cheeks
  if (f > 0.35) {
    ctx.fillStyle = `rgba(224, 48, 48, ${clamp((f - 0.35) * 0.6, 0, 0.45)})`;
    ctx.beginPath();
    ctx.ellipse(-15, 5, 7, 4.2, 0, 0, Math.PI * 2);
    ctx.ellipse(15, 5, 7, 4.2, 0, 0, Math.PI * 2);
    ctx.fill();
  }

  // Nose
  ctx.strokeStyle = 'rgba(72, 42, 32, 0.65)';
  ctx.lineWidth = 2.2;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(0, -5);
  ctx.quadraticCurveTo(3.5, 3, -1, 5.2);
  ctx.stroke();

  // Eyes (friendly blue-green -> twitching -> wide rage -> dizzy meltdown!)
  const twitch = f >= 0.45 && f < 0.95 ? Math.sin(time * 24) > 0.78 : false;
  [-11, 11].forEach((ex, idx) => {
    ctx.save();
    ctx.translate(ex, -6);
    if (isMeltdown) {
      // Wide exasperated cartoon eyes with tiny pupils
      ctx.fillStyle = '#ffffff';
      ctx.strokeStyle = INK;
      ctx.lineWidth = 2.2;
      ctx.beginPath();
      ctx.arc(0, 0, 6.2, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = '#1d1917';
      ctx.beginPath();
      ctx.arc(Math.sin(time * 28 + idx) * 1.4, Math.cos(time * 24) * 1.4, 1.9, 0, Math.PI * 2);
      ctx.fill();
    } else if (isWincing) {
      // Tight "> <" ouch wince!
      ctx.strokeStyle = INK;
      ctx.lineWidth = 2.8;
      ctx.lineCap = 'round';
      ctx.beginPath();
      if (idx === 0) {
        ctx.moveTo(-4.5, -3.5);
        ctx.lineTo(3.5, 0);
        ctx.lineTo(-4.5, 3.5);
      } else {
        ctx.moveTo(4.5, -3.5);
        ctx.lineTo(-3.5, 0);
        ctx.lineTo(4.5, 3.5);
      }
      ctx.stroke();
    } else if (twitch && idx === 1) {
      // Twitching right eyelid!
      ctx.strokeStyle = INK;
      ctx.lineWidth = 2.6;
      ctx.beginPath();
      ctx.moveTo(-5, -1);
      ctx.lineTo(0, 1.5);
      ctx.lineTo(5, -1);
      ctx.stroke();
    } else {
      ctx.fillStyle = '#ffffff';
      ctx.strokeStyle = INK;
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.ellipse(0, 0, 5.2, f > 0.7 ? 5.6 : 4.2, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = '#3a7a82'; // Jesse's blue-green eyes
      ctx.beginPath();
      ctx.arc(0, 0, 2.7, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#1b1b1b';
      ctx.beginPath();
      ctx.arc(0, 0, 1.3, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#fff';
      ctx.beginPath();
      ctx.arc(1.2, -1.2, 0.9, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
  });

  // Eyebrows: friendly -> one skeptical raised -> steep angry V!
  ctx.strokeStyle = '#5f4334';
  ctx.lineWidth = 3.2;
  ctx.lineCap = 'round';
  if (f < 0.2) {
    // Relaxed friendly brows
    ctx.beginPath();
    ctx.moveTo(-17, -13);
    ctx.quadraticCurveTo(-11, -15.5, -5, -13);
    ctx.moveTo(5, -13);
    ctx.quadraticCurveTo(11, -15.5, 17, -13);
    ctx.stroke();
  } else if (f < 0.45) {
    // Skeptical worried brows
    ctx.beginPath();
    ctx.moveTo(-17, -12.5);
    ctx.lineTo(-5, -14.5);
    ctx.moveTo(5, -13.5);
    ctx.quadraticCurveTo(11, -18, 17, -13.5);
    ctx.stroke();
  } else {
    // Escalating angry V-brows
    const drop = lerp(3, 7.5, clamp((f - 0.45) / 0.55, 0, 1));
    ctx.beginPath();
    ctx.moveTo(-18, -16);
    ctx.lineTo(-4, -14 + drop);
    ctx.moveTo(18, -16);
    ctx.lineTo(4, -14 + drop);
    ctx.stroke();
  }

  // Mouth: 5 distinct stages (plus ouch wince!)
  ctx.strokeStyle = INK;
  ctx.lineWidth = 2.6;
  if (isMeltdown || f >= 0.72) {
    // Shouting "EVIE!!" mouth
    ctx.fillStyle = '#5e1418';
    ctx.beginPath();
    ctx.roundRect(-12, 9.5, 24, isMeltdown ? 13.5 : 10.5, 6);
    ctx.fill();
    ctx.stroke();
    // Upper teeth
    ctx.fillStyle = '#fff';
    ctx.fillRect(-9, 10.5, 18, 3.2);
    // Tongue
    ctx.fillStyle = '#e5626f';
    ctx.beginPath();
    ctx.ellipse(0, isMeltdown ? 20 : 17.5, 7, 3.2, 0, 0, Math.PI * 2);
    ctx.fill();
  } else if (isWincing || f >= 0.45) {
    // Clenched gritted teeth!
    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    ctx.roundRect(-10.5, 10.5, 21, 7.5, 3.5);
    ctx.fill();
    ctx.stroke();
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.moveTo(-10, 14.2);
    ctx.lineTo(10, 14.2);
    ctx.moveTo(-4, 10.8);
    ctx.lineTo(-4, 17.6);
    ctx.moveTo(4, 10.8);
    ctx.lineTo(4, 17.6);
    ctx.stroke();
  } else if (f >= 0.2) {
    // Uneasy grimace / frown
    ctx.beginPath();
    ctx.moveTo(-9, 14.5);
    ctx.quadraticCurveTo(0, 11, 9, 14.5);
    ctx.stroke();
  } else {
    // Jesse's warm easy smile!
    ctx.beginPath();
    ctx.arc(0, 9.5, 9.5, 0.22, Math.PI - 0.22);
    ctx.stroke();
  }

  // Progressive mud splatters on portrait face & fleece!
  if (mudLevel > 0.14) {
    ctx.fillStyle = '#633a1e';
    const splats = [
      { x: -16, y: 12, rx: 5.2, ry: 3.6, min: 0.14 },
      { x: 17, y: 7, rx: 4.5, ry: 3.4, min: 0.32 },
      { x: -11, y: 40, rx: 8.5, ry: 5.5, min: 0.25 },
      { x: 18, y: 43, rx: 7.5, ry: 5.0, min: 0.48 },
      { x: 12, y: -11, rx: 4.2, ry: 3.0, min: 0.58 },
      { x: -18, y: -4, rx: 5.0, ry: 4.2, min: 0.72 },
    ];
    for (const sp of splats) {
      if (mudLevel >= sp.min) {
        ctx.beginPath();
        ctx.ellipse(sp.x, sp.y, sp.rx, sp.ry, 0.25, 0, Math.PI * 2);
        ctx.fill();
      }
    }
  }

  // Cartoon anger vein mark on forehead when >= 0.55
  if (f >= 0.55) {
    const pulse = 1 + Math.sin(time * 18) * 0.14;
    ctx.save();
    ctx.translate(16, -15);
    ctx.scale(pulse, pulse);
    ctx.strokeStyle = '#c41922';
    ctx.lineWidth = 2.4;
    ctx.beginPath();
    ctx.moveTo(-4, -3);
    ctx.quadraticCurveTo(-1, -1, -3, 3);
    ctx.moveTo(4, -3);
    ctx.quadraticCurveTo(1, -1, 3, 3);
    ctx.moveTo(-3, -5);
    ctx.quadraticCurveTo(0, -2, 3, -5);
    ctx.stroke();
    ctx.restore();
  }

  // Crimson Baseball Cap (tilts & pops off head during shock/meltdown!)
  const shockPop = shockTimer > 0 ? Math.sin(clamp(shockTimer / 0.55, 0, 1) * Math.PI) * 16 : 0;
  const meltdownPop = isMeltdown ? 11 + Math.sin(time * 24) * 4 : f >= 0.8 ? Math.abs(Math.sin(time * 16)) * 5 : 0;
  const capLift = Math.max(shockPop, meltdownPop);
  const capTilt = (capLift > 2 ? Math.sin(time * 18) * 0.16 : -0.05);

  ctx.save();
  ctx.translate(0, -22 - capLift);
  ctx.rotate(capTilt);

  // Cap dome
  ctx.fillStyle = '#b82832';
  ctx.strokeStyle = INK;
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.arc(0, 3, 28, Math.PI, 0);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  // Top cap button
  ctx.fillStyle = '#991d27';
  ctx.beginPath();
  ctx.arc(0, -25, 3.5, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();

  // Curved white Oklahoma-inspired lettering accent on front of crimson cap
  ctx.strokeStyle = '#fff9f2';
  ctx.lineWidth = 3.2;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.arc(0, 6, 17.5, -Math.PI * 0.72, -Math.PI * 0.28);
  ctx.stroke();
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.arc(0, 10, 14.5, -Math.PI * 0.66, -Math.PI * 0.34);
  ctx.stroke();

  // Curved brim
  ctx.fillStyle = '#961c25';
  ctx.strokeStyle = INK;
  ctx.lineWidth = 2.8;
  ctx.beginPath();
  ctx.ellipse(2, 4.5, 31, 7.5, 0.03, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();

  // Mud glob on cap
  if (mudLevel > 0.45) {
    ctx.fillStyle = '#5c351a';
    ctx.beginPath();
    ctx.ellipse(-12, -10, 6.2, 4.2, -0.3, 0, Math.PI * 2);
    ctx.fill();
  }

  ctx.restore(); // end cap
  ctx.restore();
}

/**
 * Animated close-up preview of Evie for the Title Screen Role Card.
 */
export function drawEviePreview(ctx, w, h, time) {
  ctx.save();
  ctx.clearRect(0, 0, w, h);

  // Little mud puddle under Evie's paws
  ctx.fillStyle = '#6c4224';
  ctx.strokeStyle = INK;
  ctx.lineWidth = 2.5;
  ctx.beginPath();
  ctx.ellipse(w * 0.5, h * 0.78, 44, 14, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();

  // Ripple
  const rip = (time * 0.9) % 1;
  ctx.strokeStyle = `rgba(255, 238, 212, ${0.55 * (1 - rip)})`;
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.ellipse(w * 0.5, h * 0.78, 16 + rip * 26, 4 + rip * 8, 0, 0, Math.PI * 2);
  ctx.stroke();

  ctx.translate(w * 0.49, h * 0.57);
  ctx.scale(1.65, 1.65);
  drawEvie(
    ctx,
    {
      x: 0,
      y: 0,
      facingX: 1,
      speed: 95,
      mudLevel: 0.28 + Math.sin(time * 1.4) * 0.14,
      zoomieTimer: 0,
      shakeTimer: 0,
      wipedTimer: 0,
      turboTimer: 0,
      treatDistractTimer: 0,
    },
    time
  );
  ctx.restore();
}

/**
 * Animated preview of Jesse for the Title Screen Role Card.
 */
export function drawJessePreview(ctx, w, h, time) {
  ctx.save();
  ctx.clearRect(0, 0, w, h);
  const f = 0.25 + (Math.sin(time * 1.6) * 0.5 + 0.5) * 0.55;
  ctx.translate(w * 0.5, h * 0.57);
  ctx.scale(1.5, 1.5);
  drawJesse(
    ctx,
    {
      x: 0,
      y: 0,
      facingX: -1,
      facingY: 0,
      speed: 75,
      mudLevel: 0.22 + f * 0.3,
      lungeTimer: 0,
      capPopTimer: 0,
      stompTimer: 0,
      boostTimer: 0,
    },
    time,
    f
  );
  ctx.restore();
}
