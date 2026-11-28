import { SoundFX } from './audio.js';
import { GetEvieGame, getFrustrationStage } from './game.js?v=4';
import { drawJessePortrait, drawEviePreview, drawJessePreview } from './characters.js';

const $ = (id) => document.getElementById(id);

const RING_CIRCUMFERENCE = 2 * Math.PI * 35; // matches SVG r="35"

const els = {
  gameCanvas: $('game-canvas'),
  hud: $('hud'),
  portraitWrap: $('jesse-portrait-wrap'),
  portraitCanvas: $('jesse-portrait-canvas'),
  stageTag: $('frustration-stage-tag'),
  timerPill: $('timer-pill'),
  hudTimer: $('hud-timer'),
  hudScoreLabel: $('hud-score-label'),
  hudScore: $('hud-score'),
  btnMute: $('btn-mute'),
  muteIcon: $('mute-icon'),
  btnPause: $('btn-pause'),
  meterTitle: $('meter-title'),
  hudFrustrationPct: $('hud-frustration-pct'),
  frustrationBar: $('frustration-progressbar'),
  frustrationFill: $('frustration-fill'),
  hudEvieMud: $('hud-evie-mud'),
  hudRoleChip: $('hud-role-chip'),
  eventBanner: $('event-banner'),
  dragHint: $('drag-hint'),

  actionControls: $('action-controls'),
  btnPrimary: $('btn-action-primary'),
  primaryRing: $('primary-ring'),
  primaryEmoji: $('primary-emoji'),
  primaryLabel: $('primary-label'),
  btnSecondary: $('btn-action-secondary'),
  secondaryRing: $('secondary-ring'),
  secondaryEmoji: $('secondary-emoji'),
  secondaryLabel: $('secondary-label'),
  secondarySub: $('secondary-sub'),

  titleScreen: $('title-screen'),
  btnTitleMute: $('btn-title-mute'),
  titleMuteIcon: $('title-mute-icon'),
  pickEvie: $('pick-evie'),
  pickJesse: $('pick-jesse'),
  previewEvie: $('preview-evie'),
  previewJesse: $('preview-jesse'),
  bestEvieTag: $('best-evie-tag'),
  bestJesseTag: $('best-jesse-tag'),
  btnStartGame: $('btn-start-game'),

  pauseScreen: $('pause-screen'),
  btnResume: $('btn-resume'),
  btnRestartPause: $('btn-restart-pause'),
  btnMenuPause: $('btn-menu-pause'),

  resultScreen: $('result-screen'),
  resultKicker: $('result-kicker'),
  resultTitle: $('result-title'),
  resultPortraitCanvas: $('result-portrait-canvas'),
  resultRank: $('result-rank'),
  resultQuote: $('result-quote'),
  statScore: $('stat-score'),
  statScoreLabel: $('stat-score-label'),
  statPuddles: $('stat-puddles'),
  statFrustration: $('stat-frustration'),
  statSpecial: $('stat-special'),
  statSpecialLabel: $('stat-special-label'),
  newRecordBanner: $('new-record-banner'),
  btnShareScore: $('btn-share-score'),
  btnPlayAgain: $('btn-play-again'),
  btnSwitchRole: $('btn-switch-role'),
  btnBackMenu: $('btn-back-menu'),
  toast: $('toast'),
};

const sfx = new SoundFX();
let selectedRole = 'evie';
let lastResult = null;
let bannerTimeout = null;
let toastTimeout = null;

// High score helpers
function loadBest(role) {
  try {
    const raw = localStorage.getItem(`getEvie_best_${role}`);
    return raw ? parseInt(raw, 10) || 0 : 0;
  } catch {
    return 0;
  }
}

function saveBest(role, score) {
  const prev = loadBest(role);
  if (score > prev) {
    try {
      localStorage.setItem(`getEvie_best_${role}`, String(score));
    } catch {
      // ignore storage errors
    }
    return true;
  }
  return false;
}

function refreshBestTags() {
  const bestE = loadBest('evie');
  const bestJ = loadBest('jesse');
  els.bestEvieTag.textContent = bestE > 0 ? `Best: ${bestE}` : 'Best: —';
  els.bestJesseTag.textContent = bestJ > 0 ? `Best: ${bestJ}` : 'Best: —';
}

function refreshMuteIcons() {
  const icon = sfx.muted ? '🔇' : '🔊';
  els.muteIcon.textContent = icon;
  els.titleMuteIcon.textContent = icon;
}

function showBanner(text) {
  els.eventBanner.textContent = text;
  els.eventBanner.classList.remove('hidden');
  clearTimeout(bannerTimeout);
  bannerTimeout = setTimeout(() => {
    els.eventBanner.classList.add('hidden');
  }, 2400);
}

function showToast(text) {
  els.toast.textContent = text;
  els.toast.classList.remove('hidden');
  clearTimeout(toastTimeout);
  toastTimeout = setTimeout(() => {
    els.toast.classList.add('hidden');
  }, 2200);
}

// Configure role-specific labels & styling
function configureRoleUI(role) {
  const isJesse = role === 'jesse';

  els.hudScoreLabel.textContent = isJesse ? 'CLEAN' : 'MESS';
  els.hudRoleChip.textContent = isJesse ? 'PLAYING JESSE' : 'PLAYING EVIE';
  els.hudRoleChip.classList.toggle('is-jesse', isJesse);
  els.meterTitle.textContent = isJesse ? 'KEEP COOL (<100%)' : "JESSE'S FRUSTRATION";

  els.btnPrimary.classList.toggle('role-jesse', isJesse);
  els.btnSecondary.classList.toggle('role-jesse', isJesse);

  if (isJesse) {
    els.primaryEmoji.textContent = '🧺';
    els.primaryLabel.textContent = 'LUNGE';
    els.secondaryEmoji.textContent = '🦴';
    els.secondaryLabel.textContent = 'TREAT';
    els.secondarySub.textContent = '';
  } else {
    els.primaryEmoji.textContent = '⚡';
    els.primaryLabel.textContent = 'ZOOMIE';
    els.secondaryEmoji.textContent = '💦';
    els.secondaryLabel.textContent = 'SHAKE';
    els.secondarySub.textContent = 'Need mud';
  }
}

function selectRole(role) {
  selectedRole = role;
  els.pickEvie.classList.toggle('selected', role === 'evie');
  els.pickJesse.classList.toggle('selected', role === 'jesse');
  els.btnStartGame.textContent = role === 'evie' ? 'PLAY AS EVIE!' : 'PLAY AS JESSE!';
  els.btnStartGame.classList.toggle('jesse-cta', role === 'jesse');
}

const game = new GetEvieGame(els.gameCanvas, sfx, {
  onBanner: (msg) => showBanner(msg),
  onFirstMove: () => {
    els.dragHint.classList.add('hidden');
  },
  onRoundEnd: (res) => showResultScreen(res),
});

function startNewRound(role) {
  sfx.unlock();
  sfx.buttonTap();
  selectedRole = role;
  selectRole(role);
  configureRoleUI(role);

  els.titleScreen.classList.add('hidden');
  els.pauseScreen.classList.add('hidden');
  els.resultScreen.classList.add('hidden');
  els.hud.classList.remove('hidden');
  els.actionControls.classList.remove('hidden');
  els.dragHint.classList.remove('hidden');
  els.eventBanner.classList.add('hidden');

  game.startRound(role);
}

function showTitleMenu() {
  sfx.buttonTap();
  refreshBestTags();
  els.hud.classList.add('hidden');
  els.actionControls.classList.add('hidden');
  els.dragHint.classList.add('hidden');
  els.pauseScreen.classList.add('hidden');
  els.resultScreen.classList.add('hidden');
  els.titleScreen.classList.remove('hidden');
  game.setTitleBackdrop();
}

function showResultScreen(res) {
  lastResult = res;
  const isNewBest = saveBest(res.role, res.score);
  refreshBestTags();

  els.actionControls.classList.add('hidden');
  els.dragHint.classList.add('hidden');

  // Headline & kicker
  if (res.role === 'evie') {
    if (res.isMeltdown) {
      els.resultKicker.textContent = `100% MELTDOWN · ${res.timeRemaining}s LEFT!`;
      els.resultKicker.classList.remove('clean-win');
      els.resultTitle.textContent = 'EVIE WINS! 🐾💦';
      els.resultQuote.textContent = '"EVEREST!! YOU\'RE RIDING IN THE TRUNK!!"';
    } else {
      els.resultKicker.textContent = 'TIME UP · JESSE HELD IT TOGETHER';
      els.resultKicker.classList.add('clean-win');
      els.resultTitle.textContent = 'SO CLOSE, EVIE!';
      els.resultQuote.textContent = '"Phew... I still need three towels though."';
    }
  } else {
    if (res.playerWon) {
      els.resultKicker.textContent = `SURVIVED 60s · ${res.frustration}% RAGE`;
      els.resultKicker.classList.add('clean-win');
      els.resultTitle.textContent = 'JESSE WINS! 🧺✨';
      els.resultQuote.textContent =
        res.frustration < 35
          ? '"Look at that — barely a speck of mud! Good girl, Evie!"'
          : '"Made it!! Now nobody touch the car seats!"';
    } else {
      els.resultKicker.textContent = '100% FULL MELTDOWN!';
      els.resultKicker.classList.remove('clean-win');
      els.resultTitle.textContent = 'EVIE GOTCHA! 🌋🐾';
      els.resultQuote.textContent = '"HOW IS THERE MUD ON MY HAT?!"';
    }
  }

  els.resultRank.textContent = res.rank;
  els.statScore.textContent = String(res.score);
  els.statScoreLabel.textContent = res.role === 'evie' ? 'Mess Score' : 'Clean Score';
  els.statPuddles.textContent = String(res.stats.puddlesHit);
  els.statFrustration.textContent = `${res.peakFrustration}%`;
  if (res.role === 'evie') {
    els.statSpecial.textContent = String(res.stats.mudShakes);
    els.statSpecialLabel.textContent = 'Mud Shakes';
  } else {
    els.statSpecial.textContent = String(res.stats.towelWipes);
    els.statSpecialLabel.textContent = 'Towel Wipes';
  }

  els.newRecordBanner.classList.toggle('hidden', !isNewBest || res.score <= 0);
  els.btnSwitchRole.textContent = res.role === 'evie' ? 'PLAY AS JESSE' : 'PLAY AS EVIE';
  els.resultScreen.classList.remove('hidden');
}

async function shareScoreWithJesse() {
  if (!lastResult) return;
  sfx.buttonTap();
  const r = lastResult;
  const roleName = r.role === 'evie' ? 'Evie (Everest) 🐾' : 'Jesse 🧢';
  const outcome =
    r.role === 'evie'
      ? r.isMeltdown
        ? `drove Jesse to 100% FULL MELTDOWN with ${r.timeRemaining}s to spare! 🌋`
        : `pushed Jesse to ${r.peakFrustration}% frustration!`
      : r.playerWon
        ? `survived 60s of muddy chaos at ${r.frustration}% rage! 🧺`
        : `hit 100% FULL MELTDOWN against Evie! 🌋`;

  const shareText = [
    `🐾 GET EVIE! — Muddy Park Chaos`,
    `Playing as ${roleName}, I ${outcome}`,
    `Rank: ${r.rank} | Score: ${r.score} | Puddles: ${r.stats.puddlesHit}`,
    `Think you can beat it? ${window.location.href}`,
  ].join('\n');

  if (navigator.share) {
    try {
      await navigator.share({
        title: 'Get Evie! — Muddy Park Chaos',
        text: shareText,
      });
      return;
    } catch (err) {
      if (err && err.name === 'AbortError') return;
    }
  }

  try {
    await navigator.clipboard.writeText(shareText);
    showToast('📋 Score copied — paste & text it to Jesse!');
  } catch {
    showToast('Copy failed — screenshot & text it to Jesse!');
  }
}

// ================= EVENT WIRING =================
els.pickEvie.addEventListener('click', () => {
  sfx.unlock();
  sfx.buttonTap();
  selectRole('evie');
});

els.pickJesse.addEventListener('click', () => {
  sfx.unlock();
  sfx.buttonTap();
  selectRole('jesse');
});

els.btnStartGame.addEventListener('click', () => startNewRound(selectedRole));

const toggleMute = () => {
  sfx.unlock();
  sfx.toggleMute();
  refreshMuteIcons();
  if (!sfx.muted) sfx.buttonTap();
};
els.btnMute.addEventListener('click', toggleMute);
els.btnTitleMute.addEventListener('click', toggleMute);

els.btnPause.addEventListener('click', () => {
  if (game.state !== 'playing') return;
  sfx.buttonTap();
  game.pause();
  els.pauseScreen.classList.remove('hidden');
});

els.btnResume.addEventListener('click', () => {
  sfx.buttonTap();
  els.pauseScreen.classList.add('hidden');
  game.resume();
});

els.btnRestartPause.addEventListener('click', () => startNewRound(game.role));
els.btnMenuPause.addEventListener('click', showTitleMenu);

els.btnPlayAgain.addEventListener('click', () => startNewRound(game.role));
els.btnSwitchRole.addEventListener('click', () => startNewRound(game.role === 'evie' ? 'jesse' : 'evie'));
els.btnBackMenu.addEventListener('click', showTitleMenu);
els.btnShareScore.addEventListener('click', shareScoreWithJesse);

// Zero-latency mobile touch triggers for special move buttons
els.btnPrimary.addEventListener('pointerdown', (e) => {
  e.preventDefault();
  e.stopPropagation();
  game.triggerPrimaryAction();
});

els.btnSecondary.addEventListener('pointerdown', (e) => {
  e.preventDefault();
  e.stopPropagation();
  game.triggerSecondaryAction();
});

// Resize handling
window.addEventListener('resize', () => game.resize());
window.addEventListener('orientationchange', () => setTimeout(() => game.resize(), 120));

// ================= MAIN RAF LOOP =================
const hudPortraitCtx = els.portraitCanvas.getContext('2d');
const resultPortraitCtx = els.resultPortraitCanvas.getContext('2d');
const previewEvieCtx = els.previewEvie.getContext('2d');
const previewJesseCtx = els.previewJesse.getContext('2d');

let lastTs = performance.now();

function updateHUD() {
  const sec = Math.ceil(game.timeLeft);
  els.hudTimer.textContent = String(sec);
  els.timerPill.classList.toggle('urgent', sec <= 10 && game.state === 'playing');
  els.hudScore.textContent = String(game.score);

  const pct = Math.round(game.frustration);
  els.hudFrustrationPct.textContent = `${pct}%`;
  els.frustrationFill.style.width = `${pct}%`;
  els.frustrationBar.setAttribute('aria-valuenow', String(pct));
  els.hudEvieMud.textContent = `${Math.round(game.evie.mudLevel * 100)}%`;

  // Update Jesse's Portrait stage badge & jitter class
  const stage = getFrustrationStage(game.frustration / 100);
  els.stageTag.textContent = stage.label;
  els.portraitWrap.classList.toggle('stage-heated', stage.index === 2);
  els.portraitWrap.classList.toggle('stage-boiling', stage.index === 3);
  els.portraitWrap.classList.toggle('stage-meltdown', stage.index === 4 || game.state === 'meltdown');

  // Render live animated Jesse HUD Portrait!
  drawJessePortrait(
    hudPortraitCtx,
    els.portraitCanvas.width,
    game.frustration / 100,
    game.jesse.mudLevel,
    game.time,
    game.shockTimer,
    game.state === 'meltdown' || game.frustration >= 100
  );

  // Update action button radial cooldown rings
  const act = game.getActionStatus();
  els.primaryRing.style.strokeDashoffset = String(RING_CIRCUMFERENCE * (1 - act.primaryRatio));
  els.secondaryRing.style.strokeDashoffset = String(RING_CIRCUMFERENCE * (1 - act.secondaryRatio));

  els.btnPrimary.classList.toggle('on-cooldown', !act.primaryReady);
  els.btnSecondary.classList.toggle('on-cooldown', !act.secondaryReady && !act.secondaryUnavailable);
  els.btnSecondary.classList.toggle('unavailable', act.secondaryUnavailable);
  els.btnSecondary.classList.toggle('ready-glow', act.secondaryHighlight);
}

function frame(ts) {
  const dt = Math.min(0.05, Math.max(0.001, (ts - lastTs) / 1000));
  lastTs = ts;

  game.update(dt);
  game.render();

  if (game.state === 'title') {
    drawEviePreview(previewEvieCtx, els.previewEvie.width, els.previewEvie.height, game.time);
    drawJessePreview(previewJesseCtx, els.previewJesse.width, els.previewJesse.height, game.time);
  } else if (game.state === 'playing' || game.state === 'meltdown') {
    updateHUD();
  } else if (game.state === 'ended' && lastResult) {
    // Keep Jesse's final reaction alive & animated on the result card!
    drawJessePortrait(
      resultPortraitCtx,
      els.resultPortraitCanvas.width,
      lastResult.frustration / 100,
      lastResult.jesseMud / 100,
      game.time,
      0,
      lastResult.isMeltdown
    );
  }

  requestAnimationFrame(frame);
}

refreshBestTags();
refreshMuteIcons();
selectRole('evie');
requestAnimationFrame(frame);
