import {
  VIEW_W,
  VIEW_H,
  WORLD_W,
  WORLD_H,
  PLAY_BOUNDS,
  createParkLayout,
  createPuddle,
  drawParkGround,
  drawTunnelFloor,
  drawTunnelArches,
  drawGroundDecals,
  drawPuddles,
  drawObstacleBase,
  drawTreeCanopy,
  drawPickups,
  drawRainClouds,
} from './park.js?v=5';
import { drawEvie, drawJesse } from './characters.js?v=5';

const ROUND_DURATION = 60;

const LEVEL_NAMES = [
  'Sunny Meadow',
  'Rainy Dog Park',
  'Mudslide Madness',
  'Zoomie Storm',
  'Softball Dad Sprint',
  'Maximum Dog-Dad',
];

export function getLevelConfig(level = 1) {
  const lvl = Math.max(1, Math.floor(level));
  const step = lvl - 1;
  const name = LEVEL_NAMES[Math.min(step, LEVEL_NAMES.length - 1)];
  return {
    level: lvl,
    name,
    // Exciting dog-dad pursuit: Evie (196px/s) can break away with good steering/tunnels,
    // but Jesse stays right on her heels and ramps up noticeably every level!
    jesseBaseSpeed: Math.min(190, 146 + step * 11),
    jesseRageBonus: Math.min(28, 22 + step * 2),
    jesseLungeSpeed: Math.min(340, 270 + step * 15),
    jesseLungeCd: Math.max(2.1, 3.2 - step * 0.25),
    jesseLungeRange: Math.min(92, 74 + step * 4),
    jesseLead: Math.min(0.28, 0.14 + step * 0.03),
    // Playing as Jesse: AI Evie gets slightly cheekier & zippier each level too!
    evieAiScale: Math.min(0.89, 0.77 + step * 0.03),
    cloudInterval: Math.max(6.5, 11 - step * 0.8),
  };
}

const JESSE_QUOTES = {
  low: [
    'Evie, stay clean!',
    'Not the puddles, girl!',
    'Easy, Everest!',
    'Please stay dry...',
  ],
  mid: [
    'EVIE!! NO!!',
    'I JUST BATHED YOU!',
    'MY FLEECE!!',
    'STOP SPLASHING!',
    'NOT THE WHITE PAWS!',
  ],
  high: [
    'NOT THE BIG MUD PIT!!',
    "YOU'RE RIDING IN THE TRUNK!",
    'HOW ARE YOU SO FAST?!',
    'EVEREST!! COME HERE!!',
    'MY CAR SEATS ARE DOOMED!',
  ],
  splashEye: [
    'WHOA! MY EYES!!',
    'SPLASHED AGAIN!!',
    'HEY!! WATCH IT!!',
  ],
  tunnelBlocked: [
    "Hey! I can't fit!",
    'Not the tunnel!!',
    'Come back here!',
  ],
  wipe: [
    'Gotcha! Hold still!',
    'Wipe those paws!',
    'Almost clean...',
  ],
  treat: [
    'Evie! Look! Treat!',
    'Biscuit time, girl!',
  ],
  shakeHit: [
    'GAAAH! MY FACE!!',
    'REALLY, EVIE?!',
    "IT'S IN MY CAP!!",
  ],
};

const EVIE_QUOTES = {
  splash: ['SPLASH!', 'WOOF!', 'MUD TIME!', 'HEHE!'],
  mega: ['MEGA SPLASH!!', 'SWAMP DOODLE!', 'CANNONBALL!'],
  shake: ['SHAKE SHAKE!', 'MUD SHOWER!'],
  zoomie: ['ZOOMIES!!', 'NYOOOM!'],
  tunnel: ['WHEEE!!', "CAN'T CATCH ME!"],
  squirrel: ['SQUIRREL!!', 'GOTTA GO FAST!'],
};

function clamp(v, min, max) {
  return Math.max(min, Math.min(max, v));
}

function dist(x1, y1, x2, y2) {
  return Math.hypot(x2 - x1, y2 - y1);
}

function pickRandom(arr) {
  return arr[Math.floor(Math.random() * arr.length)];
}

export function getMessRank(frustrationPct) {
  if (frustrationPct < 20) return 'Squeaky Clean Doodle';
  if (frustrationPct < 45) return 'Puddle Paws';
  if (frustrationPct < 70) return 'Splash Gremlin';
  if (frustrationPct < 95) return 'Certified Mud Missile';
  return 'Legendary Swamp Doodle';
}

export function getFrustrationStage(frustration) {
  if (frustration >= 0.99) return { index: 4, label: 'MELTDOWN!', css: 'stage-meltdown' };
  if (frustration >= 0.72) return { index: 3, label: 'BOILING!', css: 'stage-boiling' };
  if (frustration >= 0.45) return { index: 2, label: 'HEATED', css: 'stage-heated' };
  if (frustration >= 0.2) return { index: 1, label: 'WORRIED', css: '' };
  return { index: 0, label: 'CHILL', css: '' };
}

export class GetEvieGame {
  constructor(canvas, sfx, callbacks = {}) {
    this.canvas = canvas;
    this.ctx = canvas.getContext('2d');
    this.sfx = sfx;
    this.callbacks = callbacks;

    this.layout = createParkLayout();
    this.role = 'evie'; // 'evie' | 'jesse'
    this.level = 1;
    this.levelCfg = getLevelConfig(1);
    this.state = 'title'; // 'title' | 'playing' | 'paused' | 'meltdown' | 'ended'

    this.time = 0;
    this.timeLeft = ROUND_DURATION;
    this.lastWholeSecond = ROUND_DURATION;

    this.frustration = 0; // 0..100
    this.peakFrustration = 0;
    this.score = 0;
    this.stats = {
      puddlesHit: 0,
      giantPitsHit: 0,
      mudShakes: 0,
      towelWipes: 0,
      treatsTossed: 0,
      jesseSplashes: 0,
      pegGrabs: 0,
    };

    // Viewport mapping (camera viewport 420x740 -> canvas pixels)
    this.dpr = 1;
    this.viewW = VIEW_W;
    this.viewH = VIEW_H;
    this.scale = 1;
    this.offsetX = 0;
    this.offsetY = 0;

    // Smooth scrolling camera (top-left of VIEW_W x VIEW_H in world space)
    this.camX = (WORLD_W - VIEW_W) * 0.5;
    this.camY = (WORLD_H - VIEW_H) * 0.5;

    // Camera juice
    this.shakeAmp = 0;
    this.hitStop = 0;
    this.meltdownDelay = 0;
    this.shockTimer = 0;

    // Entities
    this.evie = null;
    this.jesse = null;
    this.puddles = [];
    this.nextPuddleId = 1;
    this.decals = [];
    this.particles = [];
    this.floatingTexts = [];
    this.bubbles = [];
    this.screenSplats = [];
    this.clouds = [];
    this.pickups = [];
    this.treats = [];

    // Timers for dynamic park events
    this.cloudSpawnTimer = 9;
    this.pickupSpawnTimer = 8;
    this.lastMilestone = 0;
    this.hasMovedOnce = false;

    // Input state (floating dynamic-follow joystick + smooth thumb-lift coast glide)
    this.joystick = {
      active: false,
      pointerId: null,
      originX: 0,
      originY: 0,
      currX: 0,
      currY: 0,
      dx: 0,
      dy: 0,
      coastTimer: 0,
      coastDx: 0,
      coastDy: 0,
    };
    this.keys = new Set();

    // AI state
    this.aiTargetPuddleId = null;
    this.aiRetargetTimer = 0;
    this.aiTreatCooldown = 10;
    this.aiTunnelQuoteCd = 0;

    this._resetEntities();
    this._spawnInitialPuddles();
    this._snapCameraToTarget();
    this._bindInputs();
    this.resize();
  }

  resize() {
    const rect = this.canvas.getBoundingClientRect();
    this.dpr = Math.min(window.devicePixelRatio || 1, 2);
    this.viewW = Math.max(1, rect.width);
    this.viewH = Math.max(1, rect.height);
    this.canvas.width = Math.round(this.viewW * this.dpr);
    this.canvas.height = Math.round(this.viewH * this.dpr);

    const sx = this.viewW / VIEW_W;
    const sy = this.viewH / VIEW_H;
    this.scale = Math.min(sx, sy);
    this.offsetX = (this.viewW - VIEW_W * this.scale) * 0.5;
    this.offsetY = (this.viewH - VIEW_H * this.scale) * 0.5;
  }

  startRound(role, level = 1) {
    this.role = role;
    this.level = Math.max(1, Math.floor(level));
    this.levelCfg = getLevelConfig(this.level);
    this.state = 'playing';
    this.timeLeft = ROUND_DURATION;
    this.lastWholeSecond = ROUND_DURATION;
    this.frustration = 0;
    this.peakFrustration = 0;
    this.score = 0;
    this.lastMilestone = 0;
    this.shockTimer = 0;
    this.shakeAmp = 0;
    this.hitStop = 0;
    this.meltdownDelay = 0;
    this.hasMovedOnce = false;

    this.stats = {
      puddlesHit: 0,
      giantPitsHit: 0,
      mudShakes: 0,
      towelWipes: 0,
      treatsTossed: 0,
      jesseSplashes: 0,
      pegGrabs: 0,
    };

    this.decals = [];
    this.particles = [];
    this.floatingTexts = [];
    this.bubbles = [];
    this.screenSplats = [];
    this.clouds = [];
    this.pickups = [];
    this.treats = [];
    this.cloudSpawnTimer = this.levelCfg.cloudInterval;
    this.pickupSpawnTimer = 8;
    this.aiTreatCooldown = 11;
    this.aiTargetPuddleId = null;
    this.aiTunnelQuoteCd = 0;

    this.joystick.active = false;
    this.joystick.dx = 0;
    this.joystick.dy = 0;
    this.joystick.coastTimer = 0;

    this._resetEntities();
    this._spawnInitialPuddles();
    this._snapCameraToTarget();

    this.sfx.bark();
    this._addBubble(
      'jesse',
      role === 'evie'
        ? this.level === 1
          ? 'Evie, stay out of the mud!'
          : `Level ${this.level}! I'm warming up!`
        : 'Alright Evie, keep it clean!',
      2.3
    );
    if (role === 'evie' && this.level === 1) {
      this._addBubble('evie', 'Use the 🐾 tunnels!', 2.2);
    }
    this.callbacks.onBanner?.(
      this.level === 1
        ? `🌟 LEVEL 1: ${this.levelCfg.name}`
        : `🔥 LEVEL ${this.level}: ${this.levelCfg.name} — ${role === 'evie' ? "Jesse's faster!" : "Evie's zoomier!"}`
    );
  }

  pause() {
    if (this.state === 'playing') {
      this.state = 'paused';
      this.joystick.active = false;
      this.joystick.dx = 0;
      this.joystick.dy = 0;
      this.joystick.coastTimer = 0;
    }
  }

  resume() {
    if (this.state === 'paused') {
      this.state = 'playing';
    }
  }

  setTitleBackdrop() {
    this.state = 'title';
    this.joystick.active = false;
    this.joystick.dx = 0;
    this.joystick.dy = 0;
    this.joystick.coastTimer = 0;
  }

  _resetEntities() {
    this.evie = {
      x: 410,
      y: 755,
      vx: 0,
      vy: 0,
      facingX: 1,
      facingY: 0,
      speed: 0,
      radius: 17,
      mudLevel: 0.04,
      zoomieTimer: 0,
      zoomieCd: 0,
      zoomieMaxCd: 2.3,
      tunnelBoostTimer: 0,
      tunnelCd: 0,
      shakeTimer: 0,
      shakeCd: 0,
      shakeMaxCd: 4.2,
      wipedTimer: 0,
      wipeImmunity: 0,
      turboTimer: 0,
      treatDistractTimer: 0,
      pawTimer: 0,
    };

    this.jesse = {
      x: 410,
      y: 315,
      vx: 0,
      vy: 0,
      facingX: 1,
      facingY: 1,
      speed: 0,
      radius: 18,
      mudLevel: 0,
      lungeTimer: 0,
      lungeCd: 0,
      lungeMaxCd: 2.0,
      lungeDirX: 0,
      lungeDirY: 1,
      lungeHitDone: false,
      treatCd: 0,
      treatMaxCd: 5.2,
      capPopTimer: 0,
      stompTimer: 0,
      pegTimer: 0,
      pegCd: 0,
      boostTimer: 0,
      bootTimer: 0,
    };
  }

  _spawnInitialPuddles() {
    this.puddles = [];
    this.nextPuddleId = 1;
    // 12 well-spaced puddles across the spacious 820x1120 dog park (2 Giant Mud Pits!)
    const seeds = [
      { x: 410, y: 560, tier: 'giant' },
      { x: 255, y: 970, tier: 'giant' },
      { x: 150, y: 455, tier: 'medium' },
      { x: 655, y: 690, tier: 'medium' },
      { x: 545, y: 955, tier: 'medium' },
      { x: 255, y: 245, tier: 'medium' },
      { x: 565, y: 315, tier: 'medium' },
      { x: 145, y: 745, tier: 'small' },
      { x: 675, y: 140, tier: 'small' },
      { x: 145, y: 120, tier: 'small' },
      { x: 690, y: 510, tier: 'small' },
      { x: 390, y: 695, tier: 'small' },
    ];
    for (const s of seeds) {
      const p = createPuddle(this.nextPuddleId++, s.x, s.y, s.tier);
      p.spawnAnim = 1;
      this.puddles.push(p);
    }
  }

  _findClearSpot(minRadius = 36, preferAwayFrom = null) {
    for (let attempt = 0; attempt < 32; attempt++) {
      const x = PLAY_BOUNDS.left + 32 + Math.random() * (PLAY_BOUNDS.right - PLAY_BOUNDS.left - 64);
      const y = PLAY_BOUNDS.top + 32 + Math.random() * (PLAY_BOUNDS.bottom - PLAY_BOUNDS.top - 64);

      let ok = true;
      for (const obs of this.layout.obstacles) {
        if (dist(x, y, obs.x, obs.y) < obs.radius + minRadius + 24) {
          ok = false;
          break;
        }
      }
      if (!ok) continue;

      for (const t of this.layout.tunnels) {
        if (dist(x, y, t.x, t.y) < t.rx + minRadius + 26) {
          ok = false;
          break;
        }
      }
      if (!ok) continue;

      for (const p of this.puddles) {
        if (dist(x, y, p.x, p.y) < p.radius + minRadius + 14) {
          ok = false;
          break;
        }
      }
      if (!ok) continue;

      if (preferAwayFrom && dist(x, y, preferAwayFrom.x, preferAwayFrom.y) < 110) continue;
      return { x, y };
    }
    return {
      x: PLAY_BOUNDS.left + 120 + Math.random() * (PLAY_BOUNDS.right - PLAY_BOUNDS.left - 240),
      y: PLAY_BOUNDS.top + 120 + Math.random() * (PLAY_BOUNDS.bottom - PLAY_BOUNDS.top - 240),
    };
  }

  _getCameraGoal() {
    const focus = this.state === 'title' ? this.evie : this.role === 'evie' ? this.evie : this.jesse;
    // Slight vertical framing margin so the HUD at top & buttons at bottom never cover the perimeter fence
    const minX = -18;
    const maxX = WORLD_W - VIEW_W + 18;
    const minY = -96;
    const maxY = WORLD_H - VIEW_H + 88;
    const gx = clamp(focus.x - VIEW_W * 0.5, minX, maxX);
    const gy = clamp(focus.y - VIEW_H * 0.48, minY, maxY);
    return { gx, gy };
  }

  _snapCameraToTarget() {
    const { gx, gy } = this._getCameraGoal();
    this.camX = gx;
    this.camY = gy;
  }

  _updateCamera(dt) {
    const { gx, gy } = this._getCameraGoal();
    const smooth = Math.min(1, 7.5 * dt);
    this.camX += (gx - this.camX) * smooth;
    this.camY += (gy - this.camY) * smooth;
  }

  _bindInputs() {
    const toLocal = (clientX, clientY) => {
      const rect = this.canvas.getBoundingClientRect();
      return { x: clientX - rect.left, y: clientY - rect.top };
    };

    this.canvas.addEventListener('pointerdown', (e) => {
      if (this.state !== 'playing') return;
      this.sfx.unlock();
      if (this.joystick.active) return;
      const pt = toLocal(e.clientX, e.clientY);
      this.joystick.active = true;
      this.joystick.pointerId = e.pointerId;
      this.joystick.originX = pt.x;
      this.joystick.originY = pt.y;
      this.joystick.currX = pt.x;
      this.joystick.currY = pt.y;
      this.joystick.dx = 0;
      this.joystick.dy = 0;
      this.joystick.coastTimer = 0;
      try {
        this.canvas.setPointerCapture(e.pointerId);
      } catch {
        // ignore if unsupported
      }
    });

    this.canvas.addEventListener('pointermove', (e) => {
      if (!this.joystick.active || e.pointerId !== this.joystick.pointerId) return;
      const pt = toLocal(e.clientX, e.clientY);
      const maxR = 32;
      let rx = pt.x - this.joystick.originX;
      let ry = pt.y - this.joystick.originY;
      let d = Math.hypot(rx, ry);

      // Dynamically follow thumb past maxR so reversing direction is instant!
      if (d > maxR) {
        const nx = rx / d;
        const ny = ry / d;
        this.joystick.originX = pt.x - nx * maxR;
        this.joystick.originY = pt.y - ny * maxR;
        rx = pt.x - this.joystick.originX;
        ry = pt.y - this.joystick.originY;
        d = maxR;
      }

      const nx = d > 1 ? rx / d : 0;
      const ny = d > 1 ? ry / d : 0;
      this.joystick.currX = this.joystick.originX + nx * d;
      this.joystick.currY = this.joystick.originY + ny * d;

      if (d > 4) {
        const mag = clamp((d - 4) / 14, 0.58, 1);
        this.joystick.dx = nx * mag;
        this.joystick.dy = ny * mag;
        this.joystick.coastDx = nx;
        this.joystick.coastDy = ny;
        if (!this.hasMovedOnce) {
          this.hasMovedOnce = true;
          this.callbacks.onFirstMove?.();
        }
      } else {
        this.joystick.dx = 0;
        this.joystick.dy = 0;
      }
    });

    const releaseStick = (e) => {
      if (!this.joystick.active || e.pointerId !== this.joystick.pointerId) return;
      const wasMoving = Math.hypot(this.joystick.dx, this.joystick.dy) > 0.2;
      this.joystick.active = false;
      this.joystick.pointerId = null;
      this.joystick.dx = 0;
      this.joystick.dy = 0;
      // Smooth 0.22s coast glide so lifting your thumb to tap ZOOMIE/SHAKE never slams on the brakes!
      if (wasMoving) {
        this.joystick.coastTimer = 0.22;
      }
    };

    this.canvas.addEventListener('pointerup', releaseStick);
    this.canvas.addEventListener('pointercancel', releaseStick);

    window.addEventListener('keydown', (e) => {
      if (this.state !== 'playing') return;
      const code = e.code;
      if (
        ['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space', 'KeyW', 'KeyA', 'KeyS', 'KeyD'].includes(code)
      ) {
        e.preventDefault();
      }
      this.sfx.unlock();
      this.keys.add(code);
      if (
        !this.hasMovedOnce &&
        ['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'KeyW', 'KeyA', 'KeyS', 'KeyD'].includes(code)
      ) {
        this.hasMovedOnce = true;
        this.callbacks.onFirstMove?.();
      }
      if (code === 'Space') {
        this.triggerPrimaryAction();
      } else if (code === 'ShiftLeft' || code === 'ShiftRight' || code === 'KeyE') {
        this.triggerSecondaryAction();
      }
    });

    window.addEventListener('keyup', (e) => {
      this.keys.delete(e.code);
    });
  }

  /** Primary Action: Evie Zoomie Dash OR Jesse Towel Lunge */
  triggerPrimaryAction() {
    if (this.state !== 'playing') return false;
    this.sfx.unlock();
    if (this.role === 'evie') {
      return this._doEvieZoomie();
    }
    return this._doJesseLunge();
  }

  /** Secondary Action: Evie Mud Shake OR Jesse Treat Toss */
  triggerSecondaryAction() {
    if (this.state !== 'playing') return false;
    this.sfx.unlock();
    if (this.role === 'evie') {
      return this._doEvieMudShake();
    }
    return this._doJesseTreatToss();
  }

  _doEvieZoomie() {
    const e = this.evie;
    if (e.zoomieCd > 0 || e.wipedTimer > 0) return false;
    e.zoomieTimer = this.role === 'evie' ? 0.48 : 0.36;
    e.zoomieCd = this.role === 'evie' ? e.zoomieMaxCd : 3.6;
    this.sfx.zoomie();
    this._addBubble('evie', pickRandom(EVIE_QUOTES.zoomie), 1.1);
    this._spawnBurst(e.x, e.y, '#c8f5ff', 12, 130);
    return true;
  }

  _doEvieMudShake() {
    const e = this.evie;
    if (e.shakeCd > 0 || e.mudLevel < 0.2 || e.wipedTimer > 0) return false;
    e.shakeTimer = 0.42;
    e.shakeCd = e.shakeMaxCd;
    const mudSpent = Math.min(e.mudLevel, 0.22);
    e.mudLevel = Math.max(0.06, e.mudLevel - mudSpent * 0.72);
    this.stats.mudShakes += 1;

    this.sfx.mudShake();
    this._addBubble('evie', pickRandom(EVIE_QUOTES.shake), 1.3);
    this._spawnMudParticles(e.x, e.y, 30, 185);
    this._addScreenSplat(1);
    this.shakeAmp = Math.max(this.shakeAmp, 6);

    // Check if Jesse got blasted by the Mud Shake!
    const d = dist(e.x, e.y, this.jesse.x, this.jesse.y);
    if (d < 138) {
      this.stats.jesseSplashes += 1;
      this.jesse.mudLevel = clamp(this.jesse.mudLevel + 0.32, 0, 1);
      this.jesse.capPopTimer = 0.75;
      // Comical mud-in-eyes stun on Jesse so Evie gets a clean escape!
      this.jesse.stompTimer = this.role === 'evie' ? 0.95 : 0.6;
      this.shockTimer = 0.75;
      this._addFrustration(14 + mudSpent * 16, true);
      if (this.role === 'evie') {
        this.score += 260;
        this._addFloatingText(this.jesse.x, this.jesse.y - 34, '+260 MUD BLAST!', '#ffcb47');
      }
      this._addScreenSplat(2);
      this._addBubble('jesse', pickRandom(JESSE_QUOTES.shakeHit), 2.1);
      this.sfx.frustration(3);
      this.shakeAmp = Math.max(this.shakeAmp, 10);
      this.hitStop = 0.045;
    } else {
      this._addFrustration(4.8, false);
      if (this.role === 'evie') {
        this.score += 75;
        this._addFloatingText(e.x, e.y - 30, '+75 MUD SPRAY!', '#e6b888');
      }
    }
    return true;
  }

  _doJesseLunge() {
    const j = this.jesse;
    if (j.lungeCd > 0 || j.stompTimer > 0 || j.pegTimer > 0) return false;
    j.lungeTimer = this.role === 'evie' ? 0.29 : 0.34;
    j.lungeCd = this.role === 'evie' ? this.levelCfg.jesseLungeCd : j.lungeMaxCd;
    j.lungeHitDone = false;

    const len = Math.hypot(j.facingX, j.facingY) || 1;
    j.lungeDirX = j.facingX / len;
    j.lungeDirY = j.facingY / len;

    this.sfx.towelLunge();
    this._spawnBurst(j.x, j.y, '#fff7e8', 8, 95);
    return true;
  }

  /** Jesse occasionally grabs his knee and yells "Ow my peg!" right after dashing! */
  _triggerOwMyPeg() {
    const j = this.jesse;
    j.pegTimer = this.role === 'evie' ? 1.35 : 0.68;
    j.pegCd = 6.5;
    j.stompTimer = Math.max(j.stompTimer, j.pegTimer);
    this.stats.pegGrabs += 1;
    this.sfx.owMyPeg();
    this._addBubble('jesse', 'Ow my peg!', 2.0);
    this._addFloatingText(j.x, j.y - 36, '💢 OW MY PEG!', '#ff7660');
    this._spawnBurst(j.x, j.y + 8, '#ff7660', 8, 70);
  }

  _doJesseTreatToss() {
    const j = this.jesse;
    if (j.treatCd > 0) return false;
    j.treatCd = j.treatMaxCd;
    this.stats.treatsTossed += 1;

    const len = Math.hypot(j.facingX, j.facingY) || 1;
    const dx = j.facingX / len;
    const dy = j.facingY / len;
    const targetX = clamp(j.x + dx * 125, PLAY_BOUNDS.left + 20, PLAY_BOUNDS.right - 20);
    const targetY = clamp(j.y + dy * 125, PLAY_BOUNDS.top + 20, PLAY_BOUNDS.bottom - 20);

    this.treats.push({
      x: targetX,
      y: targetY,
      startX: j.x,
      startY: j.y,
      targetX,
      targetY,
      airTime: 0.35,
      life: 5.0,
      eaten: false,
    });

    this.sfx.treatToss();
    this._addBubble('jesse', pickRandom(JESSE_QUOTES.treat), 1.5);
    return true;
  }

  getActionStatus() {
    if (this.role === 'evie') {
      return {
        primaryReady: this.evie.zoomieCd <= 0 && this.evie.wipedTimer <= 0,
        primaryRatio: 1 - clamp(this.evie.zoomieCd / this.evie.zoomieMaxCd, 0, 1),
        secondaryReady: this.evie.shakeCd <= 0 && this.evie.mudLevel >= 0.2 && this.evie.wipedTimer <= 0,
        secondaryUnavailable: this.evie.mudLevel < 0.2,
        secondaryRatio: 1 - clamp(this.evie.shakeCd / this.evie.shakeMaxCd, 0, 1),
        secondaryHighlight:
          this.evie.shakeCd <= 0 &&
          this.evie.mudLevel >= 0.3 &&
          dist(this.evie.x, this.evie.y, this.jesse.x, this.jesse.y) < 142,
      };
    }
    return {
      primaryReady: this.jesse.lungeCd <= 0 && this.jesse.stompTimer <= 0,
      primaryRatio: 1 - clamp(this.jesse.lungeCd / this.jesse.lungeMaxCd, 0, 1),
      secondaryReady: this.jesse.treatCd <= 0,
      secondaryUnavailable: false,
      secondaryRatio: 1 - clamp(this.jesse.treatCd / this.jesse.treatMaxCd, 0, 1),
      secondaryHighlight: false,
    };
  }

  update(dt) {
    this.time += dt;

    if (this.state === 'title') {
      this._updateTitleDemo(dt);
      return;
    }
    if (this.state === 'paused' || this.state === 'ended') {
      return;
    }

    if (this.hitStop > 0) {
      this.hitStop -= dt;
      return;
    }

    if (this.state === 'meltdown') {
      this.meltdownDelay -= dt;
      this.shakeAmp = Math.max(4, this.shakeAmp * 0.94);
      this.jesse.capPopTimer = Math.max(this.jesse.capPopTimer, 0.35);
      this.jesse.stompTimer = 0.5;
      this._updateParticles(dt);
      this._updateFloatingTexts(dt);
      this._updateBubbles(dt);
      if (this.meltdownDelay <= 0) {
        this._finishRound(true);
      }
      return;
    }

    this.timeLeft = Math.max(0, this.timeLeft - dt);
    const wholeSec = Math.ceil(this.timeLeft);
    if (wholeSec !== this.lastWholeSecond) {
      this.lastWholeSecond = wholeSec;
      if (wholeSec <= 10 && wholeSec > 0) {
        this.sfx.countdownTick(wholeSec <= 5);
      }
    }

    if (this.timeLeft <= 0) {
      this._finishRound(false);
      return;
    }

    this.shakeAmp = Math.max(0, this.shakeAmp - dt * 26);
    this.shockTimer = Math.max(0, this.shockTimer - dt);
    this.aiTunnelQuoteCd = Math.max(0, this.aiTunnelQuoteCd - dt);
    if (this.joystick.coastTimer > 0) {
      this.joystick.coastTimer = Math.max(0, this.joystick.coastTimer - dt);
    }

    this._updateCharacterTimers(dt);
    this._updateMovement(dt);
    this._checkTunnelBoost();
    this._updatePuddles(dt);
    this._updateTreats(dt);
    this._updatePickups(dt);
    this._updateRainClouds(dt);
    this._checkPuddleSplashes();
    this._checkTowelCatch();
    this._updateDecals(dt);
    this._updateParticles(dt);
    this._updateFloatingTexts(dt);
    this._updateBubbles(dt);
    this._updateScreenSplats(dt);
    this._updateCamera(dt);
  }

  _updateTitleDemo(dt) {
    const a = this.time * 0.78;
    const ex = 410 + Math.cos(a) * 150;
    const ey = 560 + Math.sin(a * 1.4) * 180;
    this.evie.facingX = ex - this.evie.x;
    this.evie.x = ex;
    this.evie.y = ey;
    this.evie.speed = 115;
    this.evie.mudLevel = 0.35 + Math.sin(this.time * 0.6) * 0.25;

    const jx = 410 + Math.cos(a - 0.75) * 140;
    const jy = 560 + Math.sin((a - 0.75) * 1.4) * 165;
    this.jesse.facingX = ex - jx;
    this.jesse.x = jx;
    this.jesse.y = jy;
    this.jesse.speed = 92;
    this.jesse.mudLevel = 0.25;

    for (const p of this.puddles) {
      p.spawnAnim = 1;
      p.rippleTimer = Math.max(0, p.rippleTimer - dt);
    }
    this._updateCamera(dt);
  }

  _updateCharacterTimers(dt) {
    const e = this.evie;
    const j = this.jesse;
    e.zoomieTimer = Math.max(0, e.zoomieTimer - dt);
    e.zoomieCd = Math.max(0, e.zoomieCd - dt);
    e.tunnelBoostTimer = Math.max(0, e.tunnelBoostTimer - dt);
    e.tunnelCd = Math.max(0, e.tunnelCd - dt);
    e.shakeTimer = Math.max(0, e.shakeTimer - dt);
    e.shakeCd = Math.max(0, e.shakeCd - dt);
    e.wipedTimer = Math.max(0, e.wipedTimer - dt);
    e.wipeImmunity = Math.max(0, e.wipeImmunity - dt);
    e.turboTimer = Math.max(0, e.turboTimer - dt);
    e.treatDistractTimer = Math.max(0, e.treatDistractTimer - dt);

    const lungeJustEnded = j.lungeTimer > 0 && j.lungeTimer <= dt;
    j.lungeTimer = Math.max(0, j.lungeTimer - dt);
    j.lungeCd = Math.max(0, j.lungeCd - dt);
    j.treatCd = Math.max(0, j.treatCd - dt);
    j.capPopTimer = Math.max(0, j.capPopTimer - dt);
    j.stompTimer = Math.max(0, j.stompTimer - dt);
    j.pegTimer = Math.max(0, j.pegTimer - dt);
    j.pegCd = Math.max(0, j.pegCd - dt);
    j.boostTimer = Math.max(0, j.boostTimer - dt);

    // Occasionally after dashing, Jesse grabs his knee and yells "Ow my peg!"
    if (lungeJustEnded) {
      if (this.role === 'evie') {
        if (j.pegCd <= 0 && Math.random() < 0.44) {
          this._triggerOwMyPeg();
        } else if (!j.lungeHitDone) {
          j.stompTimer = Math.max(j.stompTimer, 0.52);
        }
      } else if (!j.lungeHitDone && j.pegCd <= 0 && Math.random() < 0.25) {
        this._triggerOwMyPeg();
      }
    }
  }

  _getPlayerInputVector() {
    let dx = 0;
    let dy = 0;

    if (this.joystick.active) {
      dx = this.joystick.dx;
      dy = this.joystick.dy;
    } else if (this.joystick.coastTimer > 0) {
      // Smooth glide when lifting thumb to tap ZOOMIE / SHAKE!
      const k = clamp(this.joystick.coastTimer / 0.22, 0.35, 1);
      dx = this.joystick.coastDx * k;
      dy = this.joystick.coastDy * k;
    }

    let kx = 0;
    let ky = 0;
    if (this.keys.has('ArrowLeft') || this.keys.has('KeyA')) kx -= 1;
    if (this.keys.has('ArrowRight') || this.keys.has('KeyD')) kx += 1;
    if (this.keys.has('ArrowUp') || this.keys.has('KeyW')) ky -= 1;
    if (this.keys.has('ArrowDown') || this.keys.has('KeyS')) ky += 1;

    if (kx !== 0 || ky !== 0) {
      const len = Math.hypot(kx, ky);
      dx = kx / len;
      dy = ky / len;
    }

    return { dx, dy };
  }

  _updateMovement(dt) {
    const input = this._getPlayerInputVector();

    if (this.role === 'evie') {
      this._moveEvie(dt, input.dx, input.dy);
      this._updateJesseAI(dt);
    } else {
      this._moveJesse(dt, input.dx, input.dy);
      this._updateEvieAI(dt);
    }
  }

  _moveEvie(dt, ix, iy) {
    const e = this.evie;
    if (e.wipedTimer > 0) {
      e.vx *= 0.91;
      e.vy *= 0.91;
      e.speed = Math.hypot(e.vx, e.vy);
      e.x += e.vx * dt;
      e.y += e.vy * dt;
      this._resolveCollisions(e, false);
      return;
    }

    let maxSpeed = 196;
    if (e.zoomieTimer > 0) maxSpeed = 365;
    else if (e.tunnelBoostTimer > 0) maxSpeed = 305;
    else if (e.turboTimer > 0) maxSpeed = 265;
    // Let Evie keep jogging smoothly while doing a Mud Shake instead of freezing dead!
    if (e.shakeTimer > 0) maxSpeed *= 0.72;

    if (e.zoomieTimer > 0 && Math.hypot(ix, iy) < 0.15) {
      const fl = Math.hypot(e.facingX, e.facingY) || 1;
      ix = e.facingX / fl;
      iy = e.facingY / fl;
    }

    const targetVx = ix * maxSpeed;
    const targetVy = iy * maxSpeed;
    const accel = 22;
    e.vx += (targetVx - e.vx) * Math.min(1, accel * dt);
    e.vy += (targetVy - e.vy) * Math.min(1, accel * dt);
    e.speed = Math.hypot(e.vx, e.vy);

    if (e.speed > 14) {
      e.facingX = e.vx / e.speed;
      e.facingY = e.vy / e.speed;
    }

    e.x += e.vx * dt;
    e.y += e.vy * dt;
    this._resolveCollisions(e, false);

    // Trail muddy pawprints when Evie has mud!
    if (e.mudLevel > 0.12 && e.speed > 45) {
      e.pawTimer -= dt;
      if (e.pawTimer <= 0) {
        e.pawTimer = e.zoomieTimer > 0 ? 0.08 : 0.15;
        this.decals.push({
          type: 'paw',
          x: e.x + (Math.random() - 0.5) * 10,
          y: e.y + 11,
          angle: Math.atan2(e.vy, e.vx) + Math.PI * 0.5,
          life: 6.5,
          maxLife: 6.5,
          color: e.turboTimer > 0 ? '#78481f' : '#5e381c',
        });
      }
    }
  }

  _checkTunnelBoost() {
    const e = this.evie;
    if (e.tunnelCd > 0) return;
    for (const t of this.layout.tunnels) {
      if (Math.abs(e.x - t.x) < t.rx && Math.abs(e.y - t.y) < t.ry) {
        e.tunnelBoostTimer = 0.52;
        e.tunnelCd = 1.6;
        this.sfx.zoomie();
        this._spawnBurst(t.x, t.y, '#ffdf5e', 12, 130);
        this._addFloatingText(t.x, t.y - 26, 'TUNNEL ZOOM! 🐾', '#ffdf5e');
        if (this.role === 'evie') {
          this._addBubble('evie', pickRandom(EVIE_QUOTES.tunnel), 1.2);
          if (dist(this.jesse.x, this.jesse.y, t.x, t.y) < 170 && this.aiTunnelQuoteCd <= 0) {
            this.aiTunnelQuoteCd = 4.5;
            this._addBubble('jesse', pickRandom(JESSE_QUOTES.tunnelBlocked), 1.6);
          }
        }
        break;
      }
    }
  }

  _moveJesse(dt, ix, iy) {
    const j = this.jesse;
    if (j.stompTimer > 0) {
      j.vx *= 0.78;
      j.vy *= 0.78;
      j.speed = Math.hypot(j.vx, j.vy);
      j.x += j.vx * dt;
      j.y += j.vy * dt;
      this._resolveCollisions(j, true);
      return;
    }

    if (j.lungeTimer > 0) {
      const lungeSpeed = this.role === 'evie' ? this.levelCfg.jesseLungeSpeed : 340;
      j.vx = j.lungeDirX * lungeSpeed;
      j.vy = j.lungeDirY * lungeSpeed;
      j.speed = lungeSpeed;
      j.x += j.vx * dt;
      j.y += j.vy * dt;
      this._resolveCollisions(j, true);
      return;
    }

    let maxSpeed = 186;
    if (j.boostTimer > 0) maxSpeed = 242;
    else if (this.role === 'evie') {
      // Jesse gets faster each level while staying fun to outmaneuver with tunnels & mud!
      maxSpeed = this.levelCfg.jesseBaseSpeed + (this.frustration / 100) * this.levelCfg.jesseRageBonus;
      // Jesse slips & slows down when running through mud puddles!
      for (const p of this.puddles) {
        if (dist(j.x, j.y, p.x, p.y) < p.radius * 0.94) {
          maxSpeed *= 0.68;
          break;
        }
      }
    }

    const targetVx = ix * maxSpeed;
    const targetVy = iy * maxSpeed;
    j.vx += (targetVx - j.vx) * Math.min(1, 10.5 * dt);
    j.vy += (targetVy - j.vy) * Math.min(1, 10.5 * dt);
    j.speed = Math.hypot(j.vx, j.vy);

    if (j.speed > 14) {
      j.facingX = j.vx / j.speed;
      j.facingY = j.vy / j.speed;
    }

    j.x += j.vx * dt;
    j.y += j.vy * dt;
    this._resolveCollisions(j, true);

    if (j.mudLevel > 0.35 && j.speed > 45) {
      j.bootTimer -= dt;
      if (j.bootTimer <= 0) {
        j.bootTimer = 0.26;
        this.decals.push({
          type: 'boot',
          x: j.x + (Math.random() - 0.5) * 10,
          y: j.y + 14,
          angle: Math.atan2(j.vy, j.vx),
          life: 4.0,
          maxLife: 4.0,
          color: '#5c381f',
        });
      }
    }
  }

  /** Comical AI Jesse (when player plays as Evie) */
  _updateJesseAI(dt) {
    const j = this.jesse;
    const e = this.evie;
    const dToEvie = dist(j.x, j.y, e.x, e.y);

    // Gentle predictive pursuit scaling up per level so Jesse applies real pressure!
    const lead = clamp(dToEvie / 360, 0, this.levelCfg.jesseLead);
    let tx = e.x + e.vx * lead;
    let ty = e.y + e.vy * lead;

    // If a hedge+tunnel barrier sits right between Jesse and Evie, steer cleanly around the end of the hedge!
    for (const t of this.layout.tunnels) {
      const betweenY = (j.y < t.y && e.y > t.y) || (j.y > t.y && e.y < t.y);
      if (betweenY && Math.abs(j.x - t.x) < 105 && Math.abs(j.y - t.y) < 130) {
        const goRight = j.x >= t.x;
        tx = t.x + (goRight ? 132 : -132);
        ty = t.y;
        break;
      }
    }

    const { ix, iy } = this._steerWithAvoidance(j, tx, ty, true);
    this._moveJesse(dt, ix, iy);

    // AI Towel Lunge range & cooldown tighten slightly each level
    if (
      dToEvie < this.levelCfg.jesseLungeRange &&
      dToEvie > 26 &&
      j.lungeCd <= 0 &&
      j.stompTimer <= 0 &&
      j.pegTimer <= 0 &&
      e.wipeImmunity <= 0 &&
      e.wipedTimer <= 0
    ) {
      const dx = e.x - j.x;
      const dy = e.y - j.y;
      const l = Math.hypot(dx, dy) || 1;
      j.facingX = dx / l;
      j.facingY = dy / l;
      this._doJesseLunge();
    }

    // Occasional AI Treat Toss
    this.aiTreatCooldown -= dt;
    if (this.aiTreatCooldown <= 0 && j.treatCd <= 0 && dToEvie > 110 && dToEvie < 220) {
      this.aiTreatCooldown = 14 + Math.random() * 6;
      const dx = e.x - j.x;
      const dy = e.y - j.y;
      const l = Math.hypot(dx, dy) || 1;
      j.facingX = dx / l;
      j.facingY = dy / l;
      this._doJesseTreatToss();
    }
  }

  /** Chaotic, joyful AI Evie (when player plays as Jesse) */
  _updateEvieAI(dt) {
    const e = this.evie;
    const j = this.jesse;
    const dToJesse = dist(e.x, e.y, j.x, j.y);

    // 1. Check if Jesse tossed an irresistible Treat nearby!
    let activeTreat = null;
    for (const tr of this.treats) {
      if (!tr.eaten && tr.airTime <= 0 && dist(e.x, e.y, tr.x, tr.y) < 270) {
        activeTreat = tr;
        break;
      }
    }

    if (activeTreat) {
      e.treatDistractTimer = 0.25;
      const { ix, iy } = this._steerWithAvoidance(e, activeTreat.x, activeTreat.y, false);
      this._moveEvie(dt, ix * 0.78, iy * 0.78);
      return;
    }

    // 2. Cheeky Mud Shake if muddy & Jesse corners her!
    if (e.mudLevel >= 0.45 && dToJesse < 96 && e.shakeCd <= 0 && e.wipedTimer <= 0) {
      this._doEvieMudShake();
      return;
    }

    // 3. Emergency Zoomie Dash if Jesse lunges or gets super close!
    if ((dToJesse < 74 || (j.lungeTimer > 0 && dToJesse < 108)) && e.zoomieCd <= 0 && e.wipedTimer <= 0) {
      const awayX = e.x - j.x;
      const awayY = e.y - j.y;
      const l = Math.hypot(awayX, awayY) || 1;
      e.facingX = awayX / l;
      e.facingY = awayY / l;
      this._doEvieZoomie();
    }

    // 4. Chase Squirrel / Tennis Ball if nearby!
    let targetX = null;
    let targetY = null;
    for (const pk of this.pickups) {
      if (dist(e.x, e.y, pk.x, pk.y) < 220) {
        targetX = pk.x;
        targetY = pk.y;
        break;
      }
    }

    // 5. Pick juiciest safest puddle!
    this.aiRetargetTimer -= dt;
    if (targetX === null) {
      let chosen = this.puddles.find((p) => p.id === this.aiTargetPuddleId && p.juiciness > 0.45);
      if (!chosen || this.aiRetargetTimer <= 0) {
        this.aiRetargetTimer = 0.7;
        let bestScore = -Infinity;
        for (const p of this.puddles) {
          if (p.juiciness < 0.42) continue;
          const de = dist(e.x, e.y, p.x, p.y);
          const dj = dist(j.x, j.y, p.x, p.y);
          const tierBonus = p.tier === 'giant' ? 160 : p.tier === 'medium' ? 60 : 0;
          const score = tierBonus + dj * 0.65 - de * 0.8 + p.juiciness * 45;
          if (score > bestScore) {
            bestScore = score;
            chosen = p;
          }
        }
        this.aiTargetPuddleId = chosen ? chosen.id : null;
      }
      if (chosen) {
        targetX = chosen.x;
        targetY = chosen.y;
      } else {
        targetX = j.x > WORLD_W * 0.5 ? 210 : 610;
        targetY = j.y > WORLD_H * 0.5 ? 260 : 860;
      }
    }

    let { ix, iy } = this._steerWithAvoidance(e, targetX, targetY, false);
    if (dToJesse < 145) {
      const fleeWeight = clamp((145 - dToJesse) / 95, 0, 1.3);
      const ax = (e.x - j.x) / (dToJesse || 1);
      const ay = (e.y - j.y) / (dToJesse || 1);
      ix += ax * fleeWeight;
      iy += ay * fleeWeight;
      const len = Math.hypot(ix, iy) || 1;
      ix /= len;
      iy /= len;
    }

    // Scale AI Evie gently with level when player plays as Jesse
    const aiScale = this.levelCfg.evieAiScale;
    this._moveEvie(dt, ix * aiScale, iy * aiScale);
  }

  _steerWithAvoidance(actor, tx, ty, blockTunnels = false) {
    let dx = tx - actor.x;
    let dy = ty - actor.y;
    const d = Math.hypot(dx, dy);
    if (d > 4) {
      dx /= d;
      dy /= d;
    } else {
      return { ix: 0, iy: 0 };
    }

    for (const obs of this.layout.obstacles) {
      const ox = actor.x - obs.x;
      const oy = actor.y - obs.y;
      const od = Math.hypot(ox, oy);
      const safe = obs.radius + actor.radius + 26;
      if (od < safe && od > 0.1) {
        const push = (safe - od) / safe;
        dx += (ox / od) * push * 1.6;
        dy += (oy / od) * push * 1.6;
      }
    }

    if (blockTunnels) {
      for (const t of this.layout.tunnels) {
        const ox = actor.x - t.x;
        const oy = actor.y - t.y;
        const od = Math.hypot(ox, oy);
        const safe = t.rx + actor.radius + 20;
        if (od < safe && od > 0.1) {
          const push = (safe - od) / safe;
          dx += (ox / od) * push * 1.6;
          dy += (oy / od) * push * 1.6;
        }
      }
    }

    const len = Math.hypot(dx, dy) || 1;
    return { ix: dx / len, iy: dy / len };
  }

  _resolveCollisions(entity, blockTunnels = false) {
    entity.x = clamp(entity.x, PLAY_BOUNDS.left + entity.radius, PLAY_BOUNDS.right - entity.radius);
    entity.y = clamp(entity.y, PLAY_BOUNDS.top + entity.radius, PLAY_BOUNDS.bottom - entity.radius);

    const pushBox = (bx, by, rx, ry) => {
      const closestX = clamp(entity.x, bx - rx, bx + rx);
      const closestY = clamp(entity.y, by - ry, by + ry);
      const dx = entity.x - closestX;
      const dy = entity.y - closestY;
      const d = Math.hypot(dx, dy);
      if (d < entity.radius && d > 0.001) {
        const overlap = entity.radius - d;
        entity.x += (dx / d) * overlap;
        entity.y += (dy / d) * overlap;
      }
    };

    for (const obs of this.layout.obstacles) {
      if (obs.type === 'bench' || obs.type === 'hedge') {
        pushBox(obs.x, obs.y, obs.rx, obs.ry);
      } else {
        const dx = entity.x - obs.x;
        const dy = entity.y - obs.y;
        const d = Math.hypot(dx, dy);
        const minD = obs.radius + entity.radius;
        if (d < minD && d > 0.001) {
          const overlap = minD - d;
          entity.x += (dx / d) * overlap;
          entity.y += (dy / d) * overlap;
        }
      }
    }

    if (blockTunnels) {
      for (const t of this.layout.tunnels) {
        pushBox(t.x, t.y, t.rx, t.ry);
      }
    }
  }

  _updatePuddles(dt) {
    for (const p of this.puddles) {
      p.spawnAnim = Math.min(1, p.spawnAnim + dt * 3.5);
      p.cooldown = Math.max(0, p.cooldown - dt);
      p.rippleTimer = Math.max(0, p.rippleTimer - dt);
      if (p.cooldown <= 0 && p.juiciness < 1) {
        p.juiciness = Math.min(1, p.juiciness + dt * 0.1);
      }
    }
  }

  _checkPuddleSplashes() {
    const e = this.evie;
    if (e.wipedTimer > 0) return;

    for (const p of this.puddles) {
      if (p.cooldown > 0 || p.juiciness < 0.38) continue;
      const d = dist(e.x, e.y, p.x, p.y);
      if (d < p.radius * 0.88 + e.radius * 0.55) {
        this._triggerPuddleSplash(p);
        break;
      }
    }
  }

  _triggerPuddleSplash(p) {
    const e = this.evie;
    const j = this.jesse;

    const dashBonus = e.zoomieTimer > 0 || e.turboTimer > 0 || e.tunnelBoostTimer > 0 ? 1.25 : 1.0;
    const mudMultiplier = 1 + e.mudLevel * 0.32;
    const frustGain = p.messValue * p.juiciness * dashBonus * mudMultiplier;
    const scoreGain = Math.round(p.score * p.juiciness * dashBonus * mudMultiplier);

    p.juiciness = 0.14;
    p.cooldown = p.tier === 'giant' ? 4.6 : 3.2;
    p.rippleTimer = 0.55;

    this.stats.puddlesHit += 1;
    if (p.tier === 'giant') this.stats.giantPitsHit += 1;

    e.mudLevel = clamp(e.mudLevel + (p.tier === 'giant' ? 0.28 : p.tier === 'medium' ? 0.18 : 0.12), 0, 1);

    this.sfx.splash(p.splashPower);
    this._spawnMudParticles(p.x, p.y, p.tier === 'giant' ? 32 : 16, p.tier === 'giant' ? 190 : 125);
    for (let i = 0; i < (p.tier === 'giant' ? 6 : 3); i++) {
      const a = Math.random() * Math.PI * 2;
      const r = p.radius * (0.85 + Math.random() * 0.65);
      this.decals.push({
        type: 'splat',
        x: p.x + Math.cos(a) * r,
        y: p.y + Math.sin(a) * r,
        r: 4 + Math.random() * 5,
        life: 8,
        maxLife: 8,
        color: '#60391d',
      });
    }

    if (this.role === 'evie') {
      this.score += scoreGain;
      this._addFloatingText(
        p.x,
        p.y - 26,
        p.tier === 'giant' ? `+${scoreGain} MEGA SPLASH!` : `+${scoreGain}`,
        p.tier === 'giant' ? '#ffcb47' : '#fff9ee'
      );
    }

    // Did splash spray Jesse directly?
    const dJesse = dist(p.x, p.y, j.x, j.y);
    const sprayRange = p.tier === 'giant' ? 165 : 115;
    let directHit = false;
    if (dJesse < sprayRange) {
      directHit = true;
      this.stats.jesseSplashes += 1;
      j.mudLevel = clamp(j.mudLevel + (p.tier === 'giant' ? 0.26 : 0.16), 0, 1);
      j.capPopTimer = 0.6;
      this.shockTimer = 0.6;
      // Direct mud spray makes AI Jesse briefly wipe mud off his face!
      if (this.role === 'evie') {
        j.stompTimer = Math.max(j.stompTimer, p.tier === 'giant' ? 0.68 : 0.45);
        this.score += 90;
        this._addFloatingText(j.x, j.y - 36, 'SPLASHED JESSE! +90', '#ff8c69');
      }
      this._addScreenSplat(p.tier === 'giant' ? 2 : 1);
    } else if (p.tier === 'giant') {
      j.mudLevel = clamp(j.mudLevel + 0.08, 0, 1);
      j.capPopTimer = 0.45;
      this.shockTimer = 0.45;
      this._addScreenSplat(1);
    }

    if (p.tier === 'giant') {
      this.shakeAmp = Math.max(this.shakeAmp, 9);
      this.hitStop = 0.04;
      this._addBubble('evie', pickRandom(EVIE_QUOTES.mega), 1.3);
      this._addBubble('jesse', directHit ? pickRandom(JESSE_QUOTES.splashEye) : pickRandom(JESSE_QUOTES.high), 1.9);
      this.sfx.frustration(3);
    } else {
      this.shakeAmp = Math.max(this.shakeAmp, 3.8);
      if (Math.random() < 0.45) {
        this._addBubble('evie', pickRandom(EVIE_QUOTES.splash), 1.0);
      }
      if (directHit) {
        this._addBubble('jesse', pickRandom(JESSE_QUOTES.splashEye), 1.7);
        this.sfx.frustration(this.frustration > 60 ? 3 : 2);
      }
    }

    this._addFrustration(frustGain + (directHit ? 4.8 : 0), directHit || p.tier === 'giant');
  }

  _addFrustration(amount, dramatic = false) {
    this.frustration = clamp(this.frustration + amount, 0, 100);
    this.peakFrustration = Math.max(this.peakFrustration, this.frustration);

    const milestones = [25, 50, 75];
    for (const m of milestones) {
      if (this.frustration >= m && this.lastMilestone < m) {
        this.lastMilestone = m;
        this.jesse.capPopTimer = 0.55;
        this.shockTimer = 0.55;
        if (m === 25) {
          this._addBubble('jesse', pickRandom(JESSE_QUOTES.low), 1.9);
          this.sfx.frustration(1);
        } else if (m === 50) {
          this._addBubble('jesse', pickRandom(JESSE_QUOTES.mid), 2.1);
          this.sfx.frustration(2);
        } else if (m === 75) {
          this._addBubble('jesse', pickRandom(JESSE_QUOTES.high), 2.2);
          this.sfx.frustration(3);
          this.callbacks.onBanner?.('😤 JESSE IS BOILING OVER!');
        }
      }
    }

    if (dramatic && this.frustration > 70 && this.role === 'evie') {
      this.jesse.stompTimer = Math.max(this.jesse.stompTimer, 0.25);
    }

    if (this.frustration >= 100 && this.state === 'playing') {
      this.state = 'meltdown';
      this.meltdownDelay = 1.45;
      this.jesse.mudLevel = Math.max(this.jesse.mudLevel, 0.85);
      this.jesse.capPopTimer = 1.4;
      this.shockTimer = 1.4;
      this.shakeAmp = 14;
      this._addScreenSplat(3);
      this._addBubble('jesse', 'EVIE!! FULL MELTDOWN!!', 1.6);
      this.callbacks.onBanner?.('🌋 100% FULL MELTDOWN!!');
      this.sfx.meltdown();
    }
  }

  _checkTowelCatch() {
    const e = this.evie;
    const j = this.jesse;
    if (e.wipeImmunity > 0 || e.wipedTimer > 0) return;

    const d = dist(e.x, e.y, j.x, j.y);
    const catchDist = j.lungeTimer > 0 ? (this.role === 'evie' ? 45 : 50) : this.role === 'evie' ? 29 : 34;

    if (d < catchDist) {
      if (j.lungeTimer > 0 && j.lungeHitDone) return;
      j.lungeHitDone = true;

      this.stats.towelWipes += 1;
      const mudCleaned = Math.min(e.mudLevel, 0.36);
      e.mudLevel = Math.max(0.02, e.mudLevel - 0.36);
      j.mudLevel = clamp(j.mudLevel + mudCleaned * 0.25, 0, 1);

      const relief = this.role === 'evie' ? 6.5 + mudCleaned * 14 : 8.0 + mudCleaned * 18;
      this.frustration = clamp(this.frustration - relief, 0, 100);

      e.wipedTimer = this.role === 'evie' ? 0.34 : 0.85;
      e.wipeImmunity = 2.0;
      if (this.role === 'evie') {
        j.stompTimer = Math.max(j.stompTimer, 0.45);
      }

      const dx = e.x - j.x;
      const dy = e.y - j.y;
      const l = Math.hypot(dx, dy) || 1;
      const hopSpeed = this.role === 'evie' ? 290 : 210;
      e.vx = (dx / l) * hopSpeed;
      e.vy = (dy / l) * hopSpeed;

      this.sfx.wipeClean();
      this._spawnBurst(e.x, e.y, '#9ef0ff', 16, 130);
      this._addBubble('jesse', pickRandom(JESSE_QUOTES.wipe), 1.5);
      this.hitStop = 0.04;
      this.shakeAmp = Math.max(this.shakeAmp, 5);

      if (this.role === 'jesse') {
        const pts = Math.round(160 + mudCleaned * 250);
        this.score += pts;
        this._addFloatingText(e.x, e.y - 30, `WIPE CLEAN! +${pts}`, '#9ef0ff');
      } else {
        this._addFloatingText(e.x, e.y - 30, 'TOWEL WIPED!', '#9ef0ff');
      }
    }
  }

  _updateTreats(dt) {
    for (let i = this.treats.length - 1; i >= 0; i--) {
      const tr = this.treats[i];
      if (tr.airTime > 0) {
        tr.airTime = Math.max(0, tr.airTime - dt);
        const prog = 1 - tr.airTime / 0.35;
        tr.x = tr.startX + (tr.targetX - tr.startX) * prog;
        tr.y = tr.startY + (tr.targetY - tr.startY) * prog;
      } else {
        tr.life -= dt;
        if (dist(this.evie.x, this.evie.y, tr.x, tr.y) < 28) {
          tr.eaten = true;
          // When human plays Evie, eating a treat gives a fun little zoomie burst instead of stunning you!
          if (this.role === 'jesse') {
            this.evie.wipedTimer = Math.max(this.evie.wipedTimer, 1.2);
            this.score += 90;
          } else {
            this.evie.tunnelBoostTimer = Math.max(this.evie.tunnelBoostTimer, 0.45);
          }
          this.sfx.bark();
          this._spawnBurst(tr.x, tr.y, '#ffe082', 12, 95);
          this._addFloatingText(tr.x, tr.y - 20, 'YUM! 🦴', '#ffcb47');
          this.treats.splice(i, 1);
          continue;
        }
      }
      if (tr.life <= 0) {
        this.treats.splice(i, 1);
      }
    }
  }

  _updatePickups(dt) {
    this.pickupSpawnTimer -= dt;
    if (this.pickupSpawnTimer <= 0 && this.pickups.length < 2) {
      this.pickupSpawnTimer = 10 + Math.random() * 4;
      const isSquirrel = Math.random() < 0.5;
      if (isSquirrel) {
        const fromLeft = Math.random() < 0.5;
        const y = PLAY_BOUNDS.top + 120 + Math.random() * (PLAY_BOUNDS.bottom - PLAY_BOUNDS.top - 240);
        this.pickups.push({
          type: 'squirrel',
          x: fromLeft ? PLAY_BOUNDS.left + 12 : PLAY_BOUNDS.right - 12,
          y,
          vx: fromLeft ? 88 : -88,
          vy: (Math.random() - 0.5) * 32,
          life: 11,
        });
        this.callbacks.onBanner?.('🐿️ SQUIRREL!! Evie Zoomie Alert!');
      } else {
        const spot = this._findClearSpot(24);
        this.pickups.push({
          type: 'ball',
          x: spot.x,
          y: spot.y,
          vx: 0,
          vy: 0,
          life: 12,
        });
        this.callbacks.onBanner?.('🎾 Tennis Ball! Grab for Speed Boost!');
      }
    }

    for (let i = this.pickups.length - 1; i >= 0; i--) {
      const pk = this.pickups[i];
      pk.life -= dt;
      if (pk.type === 'squirrel') {
        pk.x += pk.vx * dt;
        pk.y += pk.vy * dt + Math.sin(this.time * 8) * 18 * dt;
        pk.y = clamp(pk.y, PLAY_BOUNDS.top + 24, PLAY_BOUNDS.bottom - 24);
        if (pk.x < PLAY_BOUNDS.left - 12 || pk.x > PLAY_BOUNDS.right + 12) {
          this.pickups.splice(i, 1);
          continue;
        }
      }

      if (dist(this.evie.x, this.evie.y, pk.x, pk.y) < 32) {
        this.evie.turboTimer = 4.5;
        this.sfx.powerup();
        this.sfx.bark();
        this._spawnBurst(pk.x, pk.y, '#ffdf5e', 16, 130);
        this._addBubble('evie', pk.type === 'squirrel' ? pickRandom(EVIE_QUOTES.squirrel) : 'TENNIS BALL!!', 1.5);
        this._addFloatingText(this.evie.x, this.evie.y - 32, 'TURBO ZOOMIES!', '#ffdf5e');
        if (this.role === 'evie') this.score += 120;
        this.pickups.splice(i, 1);
        continue;
      }

      if (pk.type === 'ball' && dist(this.jesse.x, this.jesse.y, pk.x, pk.y) < 32) {
        this.jesse.boostTimer = 3.8;
        this.sfx.powerup();
        this._spawnBurst(pk.x, pk.y, '#c8f03e', 14, 110);
        this._addFloatingText(this.jesse.x, this.jesse.y - 32, 'DAD SPRINT!', '#c8f03e');
        if (this.role === 'jesse') this.score += 120;
        this.pickups.splice(i, 1);
        continue;
      }

      if (pk.life <= 0) {
        this.pickups.splice(i, 1);
      }
    }
  }

  _updateRainClouds(dt) {
    this.cloudSpawnTimer -= dt;
    if (this.cloudSpawnTimer <= 0 && this.clouds.length < 1) {
      this.cloudSpawnTimer = 11 + Math.random() * 4;
      const fromLeft = Math.random() < 0.5;
      const focusY = this.role === 'evie' ? this.evie.y : this.jesse.y;
      const y = clamp(focusY + (Math.random() - 0.5) * 260, PLAY_BOUNDS.top + 80, PLAY_BOUNDS.bottom - 120);
      this.clouds.push({
        x: fromLeft ? -45 : WORLD_W + 45,
        y,
        vx: fromLeft ? 74 : -74,
        droppedPuddle: false,
      });
      this.callbacks.onBanner?.('🌧️ Rain Cloud! Fresh Mud Puddles!');
    }

    for (let i = this.clouds.length - 1; i >= 0; i--) {
      const c = this.clouds[i];
      c.x += c.vx * dt;

      for (const p of this.puddles) {
        if (dist(c.x, c.y + 38, p.x, p.y) < p.radius + 55) {
          p.juiciness = Math.min(1, p.juiciness + dt * 0.95);
          p.cooldown = Math.min(p.cooldown, 0.25);
        }
      }

      if (!c.droppedPuddle && c.x > 160 && c.x < WORLD_W - 160) {
        c.droppedPuddle = true;
        if (this.puddles.length < 15) {
          const wantGiant = this.timeLeft < 38 && this.puddles.filter((p) => p.tier === 'giant').length < 3;
          const tier = wantGiant ? 'giant' : Math.random() < 0.55 ? 'medium' : 'small';
          const spot = this._findClearSpot(tier === 'giant' ? 46 : 30);
          this.puddles.push(createPuddle(this.nextPuddleId++, spot.x, spot.y, tier));
        }
      }

      if (c.x < -80 || c.x > WORLD_W + 80) {
        this.clouds.splice(i, 1);
      }
    }
  }

  _spawnMudParticles(x, y, count, speed) {
    const colors = ['#593218', '#754624', '#8f5a33', '#3e210e', '#b27a4d'];
    for (let i = 0; i < count; i++) {
      const a = Math.random() * Math.PI * 2;
      const spd = speed * (0.35 + Math.random() * 0.85);
      this.particles.push({
        x,
        y,
        vx: Math.cos(a) * spd,
        vy: Math.sin(a) * spd - 40,
        gravity: 280,
        r: 2.8 + Math.random() * 4.5,
        color: colors[i % colors.length],
        life: 0.45 + Math.random() * 0.35,
        maxLife: 0.8,
      });
    }
  }

  _spawnBurst(x, y, color, count, speed) {
    for (let i = 0; i < count; i++) {
      const a = (i / count) * Math.PI * 2 + Math.random() * 0.3;
      const spd = speed * (0.45 + Math.random() * 0.65);
      this.particles.push({
        x,
        y,
        vx: Math.cos(a) * spd,
        vy: Math.sin(a) * spd,
        gravity: 40,
        r: 2.5 + Math.random() * 3.2,
        color,
        life: 0.35 + Math.random() * 0.25,
        maxLife: 0.6,
      });
    }
  }

  _addFloatingText(x, y, text, color = '#fff9ee') {
    this.floatingTexts.push({ x, y, text, color, life: 1.05, maxLife: 1.05 });
  }

  _addBubble(owner, text, duration = 1.8) {
    this.bubbles = this.bubbles.filter((b) => b.owner !== owner);
    this.bubbles.push({ owner, text, life: duration, maxLife: duration });
  }

  _addScreenSplat(count = 1) {
    for (let i = 0; i < count; i++) {
      const edge = Math.floor(Math.random() * 4);
      let nx = Math.random();
      let ny = Math.random();
      if (edge === 0) nx = 0.06 + Math.random() * 0.16;
      else if (edge === 1) nx = 0.78 + Math.random() * 0.16;
      else if (edge === 2) ny = 0.18 + Math.random() * 0.14;
      else ny = 0.72 + Math.random() * 0.16;

      this.screenSplats.push({
        nx,
        ny,
        r: 14 + Math.random() * 14,
        drip: 0,
        life: 3.5,
        maxLife: 3.5,
        seed: Math.random() * 10,
      });
    }
    if (this.screenSplats.length > 6) {
      this.screenSplats.splice(0, this.screenSplats.length - 6);
    }
  }

  _updateDecals(dt) {
    for (let i = this.decals.length - 1; i >= 0; i--) {
      this.decals[i].life -= dt;
      if (this.decals[i].life <= 0) this.decals.splice(i, 1);
    }
    if (this.decals.length > 120) {
      this.decals.splice(0, this.decals.length - 120);
    }
  }

  _updateParticles(dt) {
    for (let i = this.particles.length - 1; i >= 0; i--) {
      const p = this.particles[i];
      p.life -= dt;
      p.vy += p.gravity * dt;
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.vx *= 0.96;
      if (p.life <= 0) this.particles.splice(i, 1);
    }
  }

  _updateFloatingTexts(dt) {
    for (let i = this.floatingTexts.length - 1; i >= 0; i--) {
      const f = this.floatingTexts[i];
      f.life -= dt;
      f.y -= 36 * dt;
      if (f.life <= 0) this.floatingTexts.splice(i, 1);
    }
  }

  _updateBubbles(dt) {
    for (let i = this.bubbles.length - 1; i >= 0; i--) {
      this.bubbles[i].life -= dt;
      if (this.bubbles[i].life <= 0) this.bubbles.splice(i, 1);
    }
  }

  _updateScreenSplats(dt) {
    for (let i = this.screenSplats.length - 1; i >= 0; i--) {
      const s = this.screenSplats[i];
      s.life -= dt;
      s.drip += dt * 7;
      if (s.life <= 0) this.screenSplats.splice(i, 1);
    }
  }

  _finishRound(isMeltdown) {
    this.state = 'ended';
    this.joystick.active = false;
    this.joystick.dx = 0;
    this.joystick.dy = 0;
    this.joystick.coastTimer = 0;

    let finalScore = this.score;
    if (this.role === 'evie' && isMeltdown) {
      finalScore += Math.round(this.timeLeft * 35) + 500;
    } else if (this.role === 'jesse' && !isMeltdown) {
      finalScore += Math.round((100 - this.frustration) * 18) + 300;
    }
    this.score = finalScore;

    const playerWon = (this.role === 'evie' && isMeltdown) || (this.role === 'jesse' && !isMeltdown);
    if (playerWon && !isMeltdown) {
      this.sfx.victory();
    }

    this.callbacks.onRoundEnd?.({
      role: this.role,
      level: this.level,
      levelName: this.levelCfg.name,
      playerWon,
      isMeltdown,
      score: finalScore,
      frustration: Math.round(this.frustration),
      peakFrustration: Math.round(this.peakFrustration),
      evieMud: Math.round(this.evie.mudLevel * 100),
      jesseMud: Math.round(this.jesse.mudLevel * 100),
      timeRemaining: Math.ceil(this.timeLeft),
      rank: getMessRank(Math.round(this.peakFrustration)),
      stats: { ...this.stats },
    });
  }

  render() {
    const ctx = this.ctx;
    ctx.save();
    ctx.scale(this.dpr, this.dpr);

    ctx.fillStyle = '#4e9146';
    ctx.fillRect(0, 0, this.viewW, this.viewH);

    const sx = this.shakeAmp > 0.2 ? (Math.random() - 0.5) * this.shakeAmp : 0;
    const sy = this.shakeAmp > 0.2 ? (Math.random() - 0.5) * this.shakeAmp : 0;

    // World space through smooth scrolling camera
    ctx.save();
    ctx.translate(this.offsetX + sx, this.offsetY + sy);
    ctx.scale(this.scale, this.scale);
    ctx.translate(-this.camX, -this.camY);

    // 1. Park ground, footpaths & wooden fence
    drawParkGround(ctx, this.layout);

    // 2. Muddy pawprints & decals
    drawGroundDecals(ctx, this.decals);

    // 3. Mud puddles
    drawPuddles(ctx, this.puddles, this.time);

    // 4. Agility tunnel floors
    drawTunnelFloor(ctx, this.layout.tunnels);

    // 5. Pickups & tossed treats
    drawPickups(ctx, this.pickups, this.treats, this.time);

    // 6. Depth-sorted actors & obstacles
    const drawList = [
      ...this.layout.obstacles.map((obs) => ({
        y: obs.y,
        draw: () => drawObstacleBase(ctx, obs),
      })),
      {
        y: this.evie.y,
        draw: () => drawEvie(ctx, this.evie, this.time),
      },
      {
        y: this.jesse.y,
        draw: () => drawJesse(ctx, this.jesse, this.time, this.frustration / 100),
      },
    ];
    drawList.sort((a, b) => a.y - b.y);
    for (const item of drawList) item.draw();

    // 7. Agility tunnel arched tops (drawn over Evie so she genuinely zooms INSIDE!)
    drawTunnelArches(ctx, this.layout.tunnels, this.time);

    // 8. Shady tree canopies
    for (const obs of this.layout.obstacles) {
      if (obs.type !== 'tree') continue;
      const nearActor =
        dist(this.evie.x, this.evie.y, obs.x, obs.y - 18) < 38 ||
        dist(this.jesse.x, this.jesse.y, obs.x, obs.y - 18) < 38;
      drawTreeCanopy(ctx, obs, this.time, nearActor ? 0.52 : 0.96);
    }

    // 9. Particles
    for (const p of this.particles) {
      const alpha = clamp(p.life / p.maxLife, 0, 1);
      ctx.save();
      ctx.globalAlpha = alpha;
      ctx.fillStyle = p.color;
      ctx.strokeStyle = '#2b1d16';
      ctx.lineWidth = 1.2;
      ctx.beginPath();
      ctx.arc(p.x, p.y, p.r, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.restore();
    }

    // 10. Drifting Rain Clouds
    drawRainClouds(ctx, this.clouds, this.time);

    // 11. Floating score & status text
    for (const f of this.floatingTexts) {
      const alpha = clamp(f.life / f.maxLife, 0, 1);
      ctx.save();
      ctx.globalAlpha = alpha;
      ctx.font = '700 15px Fredoka, sans-serif';
      ctx.textAlign = 'center';
      ctx.lineWidth = 4;
      ctx.strokeStyle = '#2b1d16';
      ctx.strokeText(f.text, f.x, f.y);
      ctx.fillStyle = f.color;
      ctx.fillText(f.text, f.x, f.y);
      ctx.restore();
    }

    // 12. Comic speech bubbles
    this._drawBubbles(ctx);

    ctx.restore(); // end world camera space

    // 13. Off-screen rival tracker badge (shows how far behind Jesse is or where Evie bolted!)
    if (this.state === 'playing') {
      this._drawOffscreenIndicator(ctx);
    }

    // 14. Screen-space Mud Lens Splatters
    this._drawScreenSplats(ctx);

    // 15. Floating Virtual Joystick overlay
    if (this.joystick.active && this.state === 'playing') {
      this._drawJoystick(ctx);
    }

    ctx.restore();
  }

  _drawOffscreenIndicator(ctx) {
    const rival = this.role === 'evie' ? this.jesse : this.evie;
    const player = this.role === 'evie' ? this.evie : this.jesse;

    const screenX = this.offsetX + (rival.x - this.camX) * this.scale;
    const screenY = this.offsetY + (rival.y - this.camY) * this.scale;

    const padLeft = 28;
    const padRight = this.viewW - 28;
    const padTop = 104;
    const padBottom = this.viewH - 112;

    // Only show when rival is off-screen (or hidden behind HUD/buttons)
    if (screenX >= padLeft && screenX <= padRight && screenY >= padTop && screenY <= padBottom) {
      return;
    }

    const cx = this.viewW * 0.5;
    const cy = this.viewH * 0.5;
    const angle = Math.atan2(screenY - cy, screenX - cx);

    const bx = clamp(screenX, padLeft, padRight);
    const by = clamp(screenY, padTop, padBottom);
    const feet = Math.max(5, Math.round(dist(player.x, player.y, rival.x, rival.y) / 10));

    ctx.save();
    ctx.translate(bx, by);

    // Directional arrow pointer on outer rim
    ctx.save();
    ctx.rotate(angle);
    ctx.fillStyle = this.role === 'evie' ? '#b82832' : '#2b1d16';
    ctx.strokeStyle = '#fff9ee';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(26, 0);
    ctx.lineTo(15, -7);
    ctx.lineTo(15, 7);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    ctx.restore();

    // Circular badge
    ctx.fillStyle = this.role === 'evie' ? (this.frustration > 65 ? '#ff9d8f' : '#fff9ee') : '#e5f5e0';
    ctx.strokeStyle = '#2b1d16';
    ctx.lineWidth = 2.6;
    ctx.beginPath();
    ctx.arc(0, 0, 19, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    ctx.font = '700 14px Fredoka, sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(this.role === 'evie' ? '🧢' : '🐾', 0, -4);

    ctx.font = '800 9px Nunito, sans-serif';
    ctx.fillStyle = '#2b1d16';
    ctx.fillText(`${feet}ft`, 0, 10);

    ctx.restore();
  }

  _drawBubbles(ctx) {
    for (const b of this.bubbles) {
      const actor = b.owner === 'jesse' ? this.jesse : this.evie;
      const alpha = clamp(b.life / 0.35, 0, 1);
      ctx.save();
      ctx.globalAlpha = alpha;
      ctx.font = '700 12.5px Fredoka, sans-serif';
      const padX = 10;
      const textW = ctx.measureText(b.text).width;
      const bw = textW + padX * 2;
      const bh = 25;

      const bx = clamp(actor.x, this.camX + 12 + bw * 0.5, this.camX + VIEW_W - 12 - bw * 0.5);
      const by = clamp(actor.y - (b.owner === 'jesse' ? 54 : 42), this.camY + 96, this.camY + VIEW_H - 96);

      ctx.fillStyle = b.owner === 'jesse' ? '#fff9ee' : '#fff0b8';
      ctx.strokeStyle = '#2b1d16';
      ctx.lineWidth = 2.4;
      ctx.beginPath();
      ctx.roundRect(bx - bw * 0.5, by - bh * 0.5, bw, bh, 11);
      ctx.fill();
      ctx.stroke();

      const tx = clamp(actor.x, bx - bw * 0.35, bx + bw * 0.35);
      ctx.beginPath();
      ctx.moveTo(tx - 5, by + bh * 0.5 - 1);
      ctx.lineTo(tx, by + bh * 0.5 + 7);
      ctx.lineTo(tx + 5, by + bh * 0.5 - 1);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();

      ctx.fillStyle = b.owner === 'jesse' ? '#fff9ee' : '#fff0b8';
      ctx.fillRect(tx - 4.5, by + bh * 0.5 - 3, 9, 3.2);

      ctx.fillStyle = b.owner === 'jesse' && this.frustration > 60 ? '#a81c24' : '#2b1d16';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(b.text, bx, by + 0.5);
      ctx.restore();
    }
  }

  _drawScreenSplats(ctx) {
    for (const s of this.screenSplats) {
      const alpha = clamp(s.life / 1.1, 0, 1) * 0.86;
      const x = s.nx * this.viewW;
      const y = s.ny * this.viewH + s.drip * 0.65;
      ctx.save();
      ctx.globalAlpha = alpha;
      ctx.translate(x, y);

      const lobes = [
        [0, 0, s.r * 0.88],
        [-s.r * 0.48, -s.r * 0.25, s.r * 0.45],
        [s.r * 0.5, -s.r * 0.15, s.r * 0.42],
        [s.r * 0.28, s.r * 0.44, s.r * 0.44],
        [-s.r * 0.32, s.r * 0.4, s.r * 0.36],
      ];

      const drops = [
        [Math.cos(s.seed) * s.r * 1.25, Math.sin(s.seed) * s.r * 1.15, s.r * 0.24],
        [Math.cos(s.seed + 2.1) * s.r * 1.35, Math.sin(s.seed + 2.1) * s.r * 1.2, s.r * 0.19],
        [Math.cos(s.seed + 4.3) * s.r * 1.18, Math.sin(s.seed + 4.3) * s.r * 1.3, s.r * 0.22],
      ];

      ctx.fillStyle = '#331a0a';
      for (const [lx, ly, lr] of lobes) {
        ctx.beginPath();
        ctx.arc(lx, ly, lr + 2.2, 0, Math.PI * 2);
        ctx.fill();
      }
      const dripLen = 10 + s.drip * 0.85;
      ctx.beginPath();
      ctx.roundRect(-5, s.r * 0.35, 10, dripLen + 2, 5);
      ctx.fill();

      ctx.fillStyle = '#63391c';
      for (const [lx, ly, lr] of lobes) {
        ctx.beginPath();
        ctx.arc(lx, ly, lr, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.beginPath();
      ctx.roundRect(-3.2, s.r * 0.35, 6.4, dripLen, 3.2);
      ctx.fill();

      ctx.strokeStyle = '#331a0a';
      ctx.lineWidth = 1.6;
      for (const [dx, dy, dr] of drops) {
        ctx.beginPath();
        ctx.arc(dx, dy, dr, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
      }

      ctx.fillStyle = 'rgba(232, 190, 146, 0.45)';
      ctx.beginPath();
      ctx.ellipse(-s.r * 0.24, -s.r * 0.28, s.r * 0.3, s.r * 0.15, -0.45, 0, Math.PI * 2);
      ctx.fill();

      ctx.restore();
    }
  }

  _drawJoystick(ctx) {
    const j = this.joystick;
    ctx.save();
    ctx.fillStyle = 'rgba(255, 249, 238, 0.2)';
    ctx.strokeStyle = 'rgba(43, 29, 22, 0.45)';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.arc(j.originX, j.originY, 36, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    ctx.fillStyle = 'rgba(255, 249, 238, 0.78)';
    ctx.strokeStyle = '#2b1d16';
    ctx.lineWidth = 2.8;
    ctx.beginPath();
    ctx.arc(j.currX, j.currY, 17, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.restore();
  }
}
