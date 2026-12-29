import * as THREE from '../vendor/three.module.min.js';
import { createPoolTextures } from './textures.js';
import { PartyAudio } from './audio.js';
import { PoolArenaScene, CHARACTER_SPECS } from './arena.js';

const IS_MOBILE = /Mobi|Android|iPhone|iPad|iPod/i.test(navigator.userAgent) || window.innerWidth <= 520;
const MAX_DPR = IS_MOBILE ? 1.3 : 1.6;

const stageEl = document.getElementById('portrait-stage');
const webglCanvas = document.getElementById('webgl-canvas');
const fxCanvas = document.getElementById('fx-canvas');
const fxCtx = fxCanvas.getContext('2d');

const scorePills = Array.from(document.querySelectorAll('.p-pill'));
const hudClockPillEl = document.getElementById('hud-clock-pill');
const hudClockEl = document.getElementById('hud-clock');
const btnSoundEl = document.getElementById('btn-sound');
const iconSoundOn = document.getElementById('icon-sound-on');
const iconSoundOff = document.getElementById('icon-sound-off');
const eventBadgeEl = document.getElementById('event-badge');

const modeBtns = Array.from(document.querySelectorAll('.mode-btn'));
const btnStartEl = document.getElementById('btn-start');

const winnerBadgeEl = document.getElementById('winner-badge');
const winnerTitleEl = document.getElementById('winner-title');
const podiumStandingsEl = document.getElementById('podium-standings');
const btnReplayEl = document.getElementById('btn-replay');
const btnSwitchModeEl = document.getElementById('btn-switch-mode');

const renderer = new THREE.WebGLRenderer({
  canvas: webglCanvas,
  antialias: !IS_MOBILE,
  powerPreference: 'high-performance',
  alpha: false,
});
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 0.94;
renderer.outputColorSpace = THREE.SRGBColorSpace;

const textures = createPoolTextures(renderer);
const audio = new PartyAudio();
const arena = new PoolArenaScene(renderer, textures);

let stageW = 390;
let stageH = 844;
let adaptiveReduced = false;

function handleResize() {
  const rect = stageEl.getBoundingClientRect();
  stageW = Math.max(280, Math.floor(rect.width));
  stageH = Math.max(440, Math.floor(rect.height));
  const dpr = Math.min(window.devicePixelRatio || 1, adaptiveReduced ? 1.15 : MAX_DPR);

  renderer.setPixelRatio(dpr);
  renderer.setSize(stageW, stageH, false);
  arena.updateCameraAspect(stageW / stageH);

  fxCanvas.width = Math.floor(stageW * dpr);
  fxCanvas.height = Math.floor(stageH * dpr);
  fxCtx.setTransform(dpr, 0, 0, dpr, 0, 0);
}

window.addEventListener('resize', handleResize);
handleResize();

// =========================================================================
// GAME STATE, 4 FLOATIE PHYSICS BODIES, CROWN, EVENTS & MULTI-TOUCH 1P/2P
// =========================================================================
const MATCH_DURATION = 35.0;
const FLOATIE_R = 0.78;
const BASE_ARENA_R = 5.2;
const SHRINK_ARENA_R = 3.75;

let state = 'ready'; // 'ready' | 'play' | 'podium'
let playMode = '1p'; // '1p' (4-player royale vs 3 AI) | '2p' (same-screen split-zone duel!)
let timeLeft = MATCH_DURATION;
let lastWholeSec = 35;
let arenaRadius = BASE_ARENA_R;

let tutorialDone = false;
let hitstopTimer = 0;
let eventBadgeTimer = 0;
let flashAlpha = 0;
let flashRgb = '255, 248, 200';
let confettiCelebrationTimer = 0;

// Surprise Party Event Timers & State
let ballEventTriggered = false;
let waveEventTriggered = false;
let shrinkEventTriggered = false;
let starSpawnTimer = 4.2;

// Dynamic Floating Raft Tilt Physics
let impactTiltX = 0;
let impactTiltZ = 0;
let waveActive = 0;
let waveZ = -18;
let waveDir = 1;

// Physical 3D Golden Party Crown State
const crown = {
  holderId: -1, // -1 = loose on raft / airborne!
  x: 0, y: 1.0, z: 0,
  vx: 0, vy: 0, vz: 0,
  lockoutId: -1,
  lockoutTimer: 0,
  scoreAccum: 0,
};

// Giant Pinball Beach Ball State
const beachBall = {
  active: false,
  radius: 0.92,
  x: 0, y: 12, z: 0,
  vx: 0, vy: 0, vz: 0,
  life: 0,
};

// Collectible 3D Golden Party Stars
const bonusStars = [];

// 2D Crisp Visual Overlays (Slingshot Pull Arrows, Comic Impact Bursts, Micro Score Pops)
const floatingPops = [];
const impactRings2D = [];

// Multi-Touch Slingshot Drags keyed by pointerId -> { playerId, startX, startY, curX, curY }
const activeDrags = new Map();

// 4 Sculpted Animal Floatie Physics Bodies
const floaties = CHARACTER_SPECS.map((spec, i) => ({
  id: i,
  spec,
  active: true,
  isHuman: i === 0,
  x: 0, y: 0.25, z: 0,
  vx: 0, vy: 0, vz: 0,
  facing: 0,
  score: 0,
  kos: 0,
  cooldown: 0,
  // Knocked-out / Falling / Respawning State
  falling: false,
  splashed: false,
  respawnTimer: 0,
  // Last attacker credit for KO points!
  lastHitBy: -1,
  lastHitTimer: 0,
  // Expressive Spring Squash & Blink Animation
  squashX: 1, squashY: 1, squashZ: 1,
  blinkTimer: 1.2 + Math.random() * 2.5,
  // AI Brain State
  aiThinkTimer: 0.6 + i * 0.25,
  aiCharging: false,
  aiChargeTimer: 0,
  aiAimX: 0,
  aiAimZ: 0,
  // Podium Ranking Slot
  podiumSlot: i,
}));

function setBodyClasses() {
  document.body.className = `state-${state} mode-${playMode}`;
}

function showEventBadge(text, bgHex = 'rgba(255, 86, 108, 0.96)', dur = 1.6) {
  eventBadgeEl.textContent = text;
  eventBadgeEl.style.background = bgHex;
  eventBadgeEl.classList.add('show');
  eventBadgeTimer = dur;
}

function spawnPop(worldPos, text, color = '#fff8a6', scale = 1.0) {
  const p = arena.projectToScreen(worldPos);
  const px = THREE.MathUtils.clamp(p.nx * stageW, 50, stageW - 50);
  const py = THREE.MathUtils.clamp(p.ny * stageH, 86, stageH - 96);
  floatingPops.push({ x: px, y: py, text, color, life: 1.0, age: 0, scale });
}

function spawnImpactRing2D(worldPos, color = '#ffffff') {
  const p = arena.projectToScreen(worldPos);
  impactRings2D.push({ x: p.nx * stageW, y: p.ny * stageH, color, life: 1.0 });
}

function updateHUD() {
  for (let i = 0; i < floaties.length; i++) {
    const f = floaties[i];
    const pill = scorePills[i];
    if (!pill) continue;
    pill.querySelector('.p-val').textContent = String(Math.floor(f.score));
    pill.classList.toggle('has-crown', crown.holderId === f.id);
  }
  const sec = Math.max(0, Math.ceil(timeLeft));
  hudClockEl.textContent = `00:${String(sec).padStart(2, '0')}`;
  hudClockPillEl.classList.toggle('fever', state === 'play' && sec <= 10 && sec > 0);
}

function clearBonusStars() {
  while (bonusStars.length > 0) {
    const st = bonusStars.pop();
    arena.removeBonusStarMesh(st.mesh);
  }
}

function spawnBonusStar() {
  if (bonusStars.length >= 3) return;
  const a = Math.random() * Math.PI * 2;
  const r = 1.4 + Math.random() * (arenaRadius - 2.1);
  const x = Math.cos(a) * r;
  const z = Math.sin(a) * r;
  const mesh = arena.spawnBonusStarMesh(x, z);
  bonusStars.push({ x, z, mesh, phase: Math.random() * 6.28, age: 0 });
}

function resetFloatiesForMode() {
  const spots4 = [
    { x:  0.0, z:  3.05, facing: Math.PI },       // P1 Sunny Duck (Bottom facing center!)
    { x:  0.0, z: -3.05, facing: 0 },             // P2/AI Pinky Flamingo (Top facing center!)
    { x: -3.05, z: 0.0,  facing: Math.PI * 0.5 }, // AI Ribbit Frog (Left!)
    { x:  3.05, z: 0.0,  facing: -Math.PI * 0.5 },// AI Chomp Shark (Right!)
  ];

  floaties.forEach((f, idx) => {
    const active = playMode === '1p' ? true : (idx < 2);
    f.active = active;
    f.isHuman = idx === 0 || (playMode === '2p' && idx === 1);
    const sp = spots4[idx];
    f.x = sp.x; f.y = 0.25; f.z = sp.z;
    f.vx = 0; f.vy = 0; f.vz = 0;
    f.facing = sp.facing;
    f.score = 0;
    f.kos = 0;
    f.cooldown = 0;
    f.falling = false;
    f.splashed = false;
    f.respawnTimer = 0;
    f.lastHitBy = -1;
    f.lastHitTimer = 0;
    f.squashX = 1; f.squashY = 1; f.squashZ = 1;
    f.aiThinkTimer = 0.55 + idx * 0.22;
    f.aiCharging = false;
    f.aiChargeTimer = 0;

    arena.floatieVisuals[idx].root.visible = active;
    arena.floatieVisuals[idx].dizzyGroup.visible = false;
  });

  // Place glowing 3D Party Crown right in the dead center!
  crown.holderId = -1;
  crown.x = 0; crown.y = 1.05; crown.z = 0;
  crown.vx = 0; crown.vy = 0; crown.vz = 0;
  crown.lockoutId = -1;
  crown.lockoutTimer = 0;
  crown.scoreAccum = 0;
  arena.crownGroup.visible = true;

  beachBall.active = false;
  arena.beachBallMesh.visible = false;
  waveActive = 0;
  waveZ = -18;
  impactTiltX = 0;
  impactTiltZ = 0;
  clearBonusStars();
  arena.resetRimBumpers();
}

function setMode(nextMode) {
  playMode = nextMode;
  modeBtns.forEach((b) => b.classList.toggle('active', b.dataset.mode === playMode));
  btnSwitchModeEl.textContent = playMode === '1p' ? '2P DUEL' : '1P ROYALE';
  setBodyClasses();
  if (state === 'ready') {
    resetFloatiesForMode();
  }
}

function startMatch() {
  timeLeft = MATCH_DURATION;
  lastWholeSec = Math.ceil(MATCH_DURATION);
  arenaRadius = BASE_ARENA_R;
  tutorialDone = false;
  ballEventTriggered = false;
  waveEventTriggered = false;
  shrinkEventTriggered = false;
  starSpawnTimer = 3.8;
  activeDrags.clear();
  floatingPops.length = 0;
  impactRings2D.length = 0;

  resetFloatiesForMode();
  audio.startMusic();
  state = 'play';
  setBodyClasses();
  updateHUD();
}

// =========================================================================
// LAUNCHING FLOATIES, ELASTIC BOUNCES, CROWN POP-STEAL & SPLASHDOWNS!
// =========================================================================
function launchFloatie(f, dirX, dirZ, power01) {
  if (!f.active || f.falling || f.cooldown > 0) return;
  const len = Math.hypot(dirX, dirZ);
  if (len < 0.001) return;
  const nx = dirX / len;
  const nz = dirZ / len;
  const p = THREE.MathUtils.clamp(power01, 0.25, 1.0);
  const speed = 5.8 + p * 8.6;

  f.vx += nx * speed;
  f.vz += nz * speed;
  f.facing = Math.atan2(nx, nz);
  f.cooldown = 0.36;

  // Juicy Cartoon Launch Stretch!
  f.squashX = 0.72;
  f.squashY = 1.12;
  f.squashZ = 1.42;

  audio.playLaunch(p);
  arena.spawnImpactBurst(f.x - nx * 0.6, 0.55, f.z - nz * 0.6, f.spec.color, 10);
}

function popCrownLoose(fromFloatie, impulseX = 0, impulseZ = 0) {
  if (crown.holderId !== fromFloatie.id) return;
  crown.holderId = -1;
  crown.lockoutId = fromFloatie.id;
  crown.lockoutTimer = 0.75;
  crown.x = fromFloatie.x;
  crown.y = 1.65;
  crown.z = fromFloatie.z;
  const a = Math.random() * Math.PI * 2;
  crown.vx = impulseX * 0.35 + Math.cos(a) * 2.4;
  crown.vz = impulseZ * 0.35 + Math.sin(a) * 2.4;
  crown.vy = 6.8;

  audio.playCrownPop();
  arena.spawnConfettiBurst(crown.x, 1.8, crown.z, 18, 4.2);
  spawnPop(new THREE.Vector3(crown.x, 2.0, crown.z), '👑!', '#ffea64', 1.25);
  updateHUD();
}

function triggerSplashdown(f) {
  if (f.splashed) return;
  f.splashed = true;
  f.respawnTimer = 1.35;
  arena.spawnWaterSplash(f.x, f.z, true);
  arena.triggerShake(0.24, 0.24);
  audio.playSplashdown(f.id === 0);

  // If this floatie was holding the Crown, pop it right back toward the center raft!
  if (crown.holderId === f.id) {
    crown.holderId = -1;
    crown.lockoutId = f.id;
    crown.lockoutTimer = 1.2;
    crown.x = f.x * 0.55;
    crown.y = 2.2;
    crown.z = f.z * 0.55;
    crown.vx = -f.x * 0.45;
    crown.vz = -f.z * 0.45;
    crown.vy = 6.5;
  }

  // Award KO Points to whoever bumped them off!
  if (f.lastHitBy !== -1 && f.lastHitTimer > 0 && f.lastHitBy !== f.id) {
    const killer = floaties[f.lastHitBy];
    if (killer && killer.active) {
      const isFever = timeLeft <= 10.0;
      const pts = isFever ? 500 : 250;
      killer.score += pts;
      killer.kos++;
      arena.spawnConfettiBurst(f.x, 1.4, f.z, 34, 5.6);
      arena.triggerFovPunch(3.0);
      flashRgb = '255, 246, 178';
      flashAlpha = Math.max(flashAlpha, 0.16);
      spawnPop(new THREE.Vector3(f.x, 1.6, f.z), `${killer.spec.emoji} +${pts}`, killer.spec.uiHex, 1.32);
    }
  } else {
    spawnPop(new THREE.Vector3(f.x, 1.5, f.z), '💦', '#9cf8ff', 1.15);
  }
  updateHUD();
}

function respawnFloatie(f) {
  const a = Math.random() * Math.PI * 2;
  const r = 1.0 + Math.random() * Math.max(0.8, arenaRadius - 2.3);
  f.x = Math.cos(a) * r;
  f.z = Math.sin(a) * r;
  f.y = 6.8; // Drops cleanly from above with cute squash-bounce landing!
  f.vx = 0; f.vy = -2.0; f.vz = 0;
  f.falling = false;
  f.splashed = false;
  f.lastHitBy = -1;
  f.lastHitTimer = 0;
  f.cooldown = 0.25;
  arena.floatieVisuals[f.id].dizzyGroup.visible = false;
}

// =========================================================================
// SURPRISE PARTY EVENTS (BEACH BALL · GIANT WAVE TILT · FINAL 10s SHRINK!)
// =========================================================================
function triggerBeachBallEvent() {
  ballEventTriggered = true;
  beachBall.active = true;
  beachBall.x = (Math.random() - 0.5) * 2.2;
  beachBall.z = (Math.random() - 0.5) * 2.2;
  beachBall.y = 11.5;
  beachBall.vx = (Math.random() - 0.5) * 4.5;
  beachBall.vz = (Math.random() - 0.5) * 4.5;
  beachBall.vy = -2.0;
  beachBall.life = 11.0;
  arena.beachBallMesh.visible = true;
  audio.playBounce(1.0, true);
  showEventBadge('🏐 GIANT BALL!', 'rgba(255, 110, 48, 0.96)', 1.5);
}

function triggerWaveEvent() {
  waveEventTriggered = true;
  waveActive = 1.0;
  waveDir = Math.random() < 0.5 ? 1 : -1;
  waveZ = waveDir > 0 ? -13.5 : 13.5;
  audio.playWaveEvent();
  showEventBadge('🌊 BIG WAVE!', 'rgba(18, 152, 224, 0.96)', 1.7);
}

function triggerFinalShrinkEvent() {
  shrinkEventTriggered = true;
  arena.popAllRimBumpers();
  audio.playWaveEvent();
  showEventBadge('⚡ 2× SHRINK!', 'rgba(236, 44, 72, 0.96)', 1.7);
  spawnBonusStar();
  spawnBonusStar();
}

// =========================================================================
// FINISH MATCH -> ANIMATED 3D WINNERS' PODIUM CELEBRATION!
// =========================================================================
function triggerPodiumFinish() {
  audio.stopMusic();
  activeDrags.clear();
  clearBonusStars();
  beachBall.active = false;
  arena.beachBallMesh.visible = false;
  waveActive = 0;
  arenaRadius = BASE_ARENA_R;
  arena.resetRimBumpers();

  const contestants = floaties.filter((f) => f.active).sort((a, b) => b.score - a.score);
  const winner = contestants[0];
  crown.holderId = winner.id;

  // Arrange top 3 floaties cleanly onto the 3D Winners' Podium pedestals!
  const slots = [
    { x:  0.0,  y: 1.85, z: -0.4 }, // #1 Center Gold!
    { x: -1.52, y: 1.35, z: -0.4 }, // #2 Left Silver!
    { x:  1.52, y: 1.02, z: -0.4 }, // #3 Right Bronze!
  ];
  floaties.forEach((f) => {
    const rankIdx = contestants.indexOf(f);
    f.falling = false;
    f.splashed = false;
    f.vx = 0; f.vy = 0; f.vz = 0;
    f.facing = 0; // Face directly toward camera!
    arena.floatieVisuals[f.id].dizzyGroup.visible = false;
    if (rankIdx >= 0 && rankIdx < 3) {
      f.podiumSlot = rankIdx;
      f.x = slots[rankIdx].x;
      f.y = slots[rankIdx].y;
      f.z = slots[rankIdx].z;
      arena.floatieVisuals[f.id].root.visible = true;
    } else {
      arena.floatieVisuals[f.id].root.visible = false;
    }
  });

  winnerBadgeEl.textContent = winner.spec.emoji;
  if (playMode === '1p') {
    winnerTitleEl.textContent = winner.id === 0 ? '👑 YOU WIN!' : `👑 ${winner.spec.name} WINS!`;
  } else {
    winnerTitleEl.textContent = winner.id === 0 ? '👑 P1 DUCK WINS!' : '👑 P2 PINKY WINS!';
  }

  podiumStandingsEl.innerHTML = contestants.slice(0, 3)
    .map((f, idx) => `<span class="stand-chip ${idx === 0 ? 'first' : ''}">${idx === 0 ? '🥇' : (idx === 1 ? '🥈' : '🥉')} ${f.spec.emoji} ${Math.floor(f.score)}</span>`)
    .join('');

  btnSwitchModeEl.textContent = playMode === '1p' ? '2P DUEL' : '1P ROYALE';

  audio.playVictoryFanfare(winner.id === 0 || playMode === '2p');
  arena.spawnConfettiBurst(0, 3.6, -0.4, 72, 6.5);
  confettiCelebrationTimer = 1.1;

  state = 'podium';
  setBodyClasses();
  updateHUD();
}

// =========================================================================
// MULTI-TOUCH SLINGSHOT INPUT (1P ANYWHERE · 2P BOTTOM=P1 / TOP=P2!)
// =========================================================================
function stageCoords(e) {
  const rect = stageEl.getBoundingClientRect();
  return {
    x: e.clientX - rect.left,
    y: e.clientY - rect.top,
    nx: THREE.MathUtils.clamp((e.clientX - rect.left) / rect.width, 0.02, 0.98),
    ny: THREE.MathUtils.clamp((e.clientY - rect.top) / rect.height, 0.02, 0.98),
  };
}

webglCanvas.addEventListener('pointerdown', (e) => {
  const pt = stageCoords(e);
  if (state === 'ready') {
    startMatch();
  }
  if (state !== 'play') return;

  // Determine which human floatie owns this touch pointer
  let playerId = 0;
  if (playMode === '2p') {
    playerId = pt.ny < 0.50 ? 1 : 0; // Top half = P2 Flamingo, Bottom half = P1 Duck!
  }
  const f = floaties[playerId];
  if (!f.active || f.falling) return;

  // Ensure one active drag per human player
  for (const [pid, d] of activeDrags.entries()) {
    if (d.playerId === playerId) activeDrags.delete(pid);
  }
  activeDrags.set(e.pointerId, {
    playerId,
    startX: pt.x, startY: pt.y,
    curX: pt.x, curY: pt.y,
  });
  try { webglCanvas.setPointerCapture(e.pointerId); } catch {}
  audio.ensureContext();
});

webglCanvas.addEventListener('pointermove', (e) => {
  const drag = activeDrags.get(e.pointerId);
  if (!drag || state !== 'play') return;
  const pt = stageCoords(e);
  drag.curX = pt.x;
  drag.curY = pt.y;
});

function releaseDrag(e) {
  const drag = activeDrags.get(e.pointerId);
  if (!drag) return;
  activeDrags.delete(e.pointerId);
  if (state !== 'play') return;

  const f = floaties[drag.playerId];
  if (!f || !f.active || f.falling) return;

  // Slingshot vector: pulling DOWN launches UP into the raft!
  const pullX = drag.startX - drag.curX;
  const pullY = drag.startY - drag.curY;
  const pullLen = Math.hypot(pullX, pullY);

  if (pullLen >= 18) {
    tutorialDone = true;
    const power01 = THREE.MathUtils.clamp(pullLen / 115, 0.28, 1.0);
    launchFloatie(f, pullX, pullY, power01);
  } else {
    // Quick tap fallback: snappy dash straight toward where you tapped on the raft!
    const pt = stageCoords(e);
    const hit = arena.screenToRaftPoint(pt.nx, pt.ny);
    const dx = hit.x - f.x;
    const dz = hit.z - f.z;
    if (Math.hypot(dx, dz) > 0.35) {
      tutorialDone = true;
      launchFloatie(f, dx, dz, 0.72);
    }
  }
}

webglCanvas.addEventListener('pointerup', releaseDrag);
webglCanvas.addEventListener('pointercancel', releaseDrag);

modeBtns.forEach((btn) => {
  btn.addEventListener('click', (e) => {
    e.stopPropagation();
    setMode(btn.dataset.mode);
  });
});

btnStartEl.addEventListener('click', (e) => {
  e.stopPropagation();
  startMatch();
});

btnReplayEl.addEventListener('click', (e) => {
  e.stopPropagation();
  startMatch();
});

btnSwitchModeEl.addEventListener('click', (e) => {
  e.stopPropagation();
  setMode(playMode === '1p' ? '2p' : '1p');
  startMatch();
});

btnSoundEl.addEventListener('click', (e) => {
  e.stopPropagation();
  const muted = audio.toggleMute();
  iconSoundOn.style.display = muted ? 'none' : 'block';
  iconSoundOff.style.display = muted ? 'block' : 'none';
});

// =========================================================================
// PHYSICS STEP: ELASTIC COLLISIONS, RAFT TILT, AI RIVALS & EVENTS
// =========================================================================
function updateAI(f, dt) {
  if (!f.active || f.isHuman || f.falling) return;

  if (f.aiCharging) {
    f.aiChargeTimer -= dt;
    // Visual squash telegraph before AI lunges!
    f.squashX = THREE.MathUtils.lerp(f.squashX, 1.24, Math.min(1, dt * 10));
    f.squashZ = THREE.MathUtils.lerp(f.squashZ, 0.74, Math.min(1, dt * 10));
    f.facing = Math.atan2(f.aiAimX, f.aiAimZ);
    if (f.aiChargeTimer <= 0) {
      f.aiCharging = false;
      launchFloatie(f, f.aiAimX, f.aiAimZ, 0.58 + Math.random() * 0.36);
    }
    return;
  }

  f.aiThinkTimer -= dt;
  if (f.aiThinkTimer > 0 || f.cooldown > 0) return;
  f.aiThinkTimer = 0.65 + Math.random() * 0.65;

  // Smart & Hilarious AI Priorities!
  const distFromCenter = Math.hypot(f.x, f.z);
  let tx = 0; let tz = 0;

  if (distFromCenter > arenaRadius - 1.35) {
    // Panic recovery back toward safe center!
    tx = -f.x * 0.6 + (Math.random() - 0.5) * 1.2;
    tz = -f.z * 0.6 + (Math.random() - 0.5) * 1.2;
  } else if (crown.holderId === -1) {
    // Dash straight for the loose Golden Crown!
    tx = crown.x; tz = crown.z;
  } else if (crown.holderId !== f.id) {
    // Hunt down the Crown-Holder to knock the Crown off their head!
    const holder = floaties[crown.holderId];
    tx = holder.x + holder.vx * 0.22;
    tz = holder.z + holder.vz * 0.22;
  } else {
    // I wear the Crown! Grab nearby star or dodge away from closest threat!
    if (bonusStars.length > 0) {
      tx = bonusStars[0].x; tz = bonusStars[0].z;
    } else {
      let nearest = null; let minD = 99;
      floaties.forEach((o) => {
        if (o.id !== f.id && o.active && !o.falling) {
          const d = Math.hypot(o.x - f.x, o.z - f.z);
          if (d < minD) { minD = d; nearest = o; }
        }
      });
      if (nearest && minD < 3.6) {
        tx = f.x - (nearest.x - f.x) * 0.8;
        tz = f.z - (nearest.z - f.z) * 0.8;
        // Keep away from edge
        const r = Math.hypot(tx, tz);
        if (r > arenaRadius - 1.5) { tx *= 0.4; tz *= 0.4; }
      } else {
        tx = (Math.random() - 0.5) * 3.0;
        tz = (Math.random() - 0.5) * 3.0;
      }
    }
  }

  f.aiAimX = tx - f.x;
  f.aiAimZ = tz - f.z;
  f.aiCharging = true;
  f.aiChargeTimer = 0.26; // Crisp visible squash telegraph!
}

function stepPhysics(dt, elapsedSec) {
  // 1. Pool Wave Tilt Force + Impact Tilt Recovery
  let waveTiltX = 0;
  if (waveActive > 0) {
    waveZ += waveDir * 10.5 * dt;
    // Peak raft tilt right as the cresting wave passes underneath z = 0!
    const prox = Math.exp(-Math.pow(waveZ / 4.8, 2));
    waveTiltX = waveDir * 0.24 * prox;
    if (Math.abs(waveZ) > 15.5) {
      waveActive = 0;
    }
  }
  impactTiltX = THREE.MathUtils.lerp(impactTiltX, 0, Math.min(1, dt * 4));
  impactTiltZ = THREE.MathUtils.lerp(impactTiltZ, 0, Math.min(1, dt * 4));

  const totalTiltX = waveTiltX + impactTiltX;
  const totalTiltZ = impactTiltZ;

  // Final 10s Continuous Arena Shrink!
  if (shrinkEventTriggered) {
    const shrinkU = THREE.MathUtils.clamp((10.0 - timeLeft) / 10.0, 0, 1);
    arenaRadius = THREE.MathUtils.lerp(BASE_ARENA_R, SHRINK_ARENA_R, shrinkU);
  }

  // 2. Step 4 Animal Floaties!
  for (let i = 0; i < floaties.length; i++) {
    const f = floaties[i];
    if (!f.active) continue;

    if (f.cooldown > 0) f.cooldown = Math.max(0, f.cooldown - dt);
    if (f.lastHitTimer > 0) f.lastHitTimer = Math.max(0, f.lastHitTimer - dt);

    // Elastic spring squash-and-stretch recovery!
    f.squashX = THREE.MathUtils.lerp(f.squashX, 1.0, Math.min(1, dt * 11));
    f.squashY = THREE.MathUtils.lerp(f.squashY, 1.0, Math.min(1, dt * 11));
    f.squashZ = THREE.MathUtils.lerp(f.squashZ, 1.0, Math.min(1, dt * 11));

    // Visual pull-back squash while human drags!
    for (const drag of activeDrags.values()) {
      if (drag.playerId === f.id && !f.falling) {
        const px = drag.startX - drag.curX;
        const py = drag.startY - drag.curY;
        const p = THREE.MathUtils.clamp(Math.hypot(px, py) / 115, 0, 1);
        if (p > 0.12) {
          f.facing = Math.atan2(px, py);
          f.squashX = 1.0 + p * 0.26;
          f.squashY = 1.0 - p * 0.12;
          f.squashZ = 1.0 - p * 0.30;
        }
      }
    }

    if (f.falling) {
      f.vy -= 18 * dt;
      f.x += f.vx * dt;
      f.y += f.vy * dt;
      f.z += f.vz * dt;
      if (f.y <= 0.12 && !f.splashed) {
        triggerSplashdown(f);
      }
      if (f.splashed) {
        f.y = -0.35 + Math.sin(elapsedSec * 7 + f.id) * 0.08;
        f.vx *= 0.92; f.vz *= 0.92;
        f.respawnTimer -= dt;
        if (f.respawnTimer <= 0) respawnFloatie(f);
      }
      continue;
    }

    // Drop-in landing gravity (after respawn)
    if (f.y > 0.25) {
      f.vy -= 22 * dt;
      f.y += f.vy * dt;
      if (f.y <= 0.25) {
        f.y = 0.25;
        f.vy = 0;
        f.squashX = 1.32; f.squashY = 0.68; f.squashZ = 1.32;
        audio.playBounce(0.45, false);
      }
    }

    updateAI(f, dt);

    // Physical Raft Tilt Gravity Pull!
    f.vz += Math.sin(totalTiltX) * 16.5 * dt;
    f.vx -= Math.sin(totalTiltZ) * 16.5 * dt;

    // Smooth wet-deck friction
    const drag = Math.pow(0.952, dt * 60);
    f.vx *= drag;
    f.vz *= drag;
    f.x += f.vx * dt;
    f.z += f.vz * dt;

    const spd = Math.hypot(f.vx, f.vz);
    if (spd > 1.2 && !f.aiCharging) {
      const targetAngle = Math.atan2(f.vx, f.vz);
      let diff = targetAngle - f.facing;
      while (diff > Math.PI) diff -= Math.PI * 2;
      while (diff < -Math.PI) diff += Math.PI * 2;
      f.facing += diff * Math.min(1, dt * 10);
    }

    // Check Raft Edge Knockout!
    const dist = Math.hypot(f.x, f.z);
    if (dist > arenaRadius + 0.12 && f.y <= 0.45) {
      f.falling = true;
      f.vy = 3.2; // Hilarious little hop off the edge!
      const nx = f.x / Math.max(0.01, dist);
      const nz = f.z / Math.max(0.01, dist);
      f.vx += nx * 2.2;
      f.vz += nz * 2.2;
      arena.floatieVisuals[f.id].dizzyGroup.visible = true;
    }
  }

  // 3. Elastic Floatie-vs-Floatie Bumper Collisions!
  for (let i = 0; i < floaties.length; i++) {
    const a = floaties[i];
    if (!a.active || a.falling || a.y > 0.8) continue;
    for (let j = i + 1; j < floaties.length; j++) {
      const b = floaties[j];
      if (!b.active || b.falling || b.y > 0.8) continue;

      const dx = b.x - a.x;
      const dz = b.z - a.z;
      const dist = Math.hypot(dx, dz);
      const minD = FLOATIE_R * 2;
      if (dist > 0.0001 && dist < minD) {
        const nx = dx / dist;
        const nz = dz / dist;
        const overlap = (minD - dist) * 0.52;
        a.x -= nx * overlap; a.z -= nz * overlap;
        b.x += nx * overlap; b.z += nz * overlap;

        const rvx = b.vx - a.vx;
        const rvz = b.vz - a.vz;
        const velAlongNormal = rvx * nx + rvz * nz;

        if (velAlongNormal < 0) {
          // Super Bouncy Vinyl Bumper Elastic Impulse!
          const restitution = 1.32;
          const jImp = -(1 + restitution) * velAlongNormal * 0.5;
          const boost = Math.max(2.6, Math.abs(jImp));
          const ix = nx * Math.max(jImp, boost * 0.55);
          const iz = nz * Math.max(jImp, boost * 0.55);

          a.vx -= ix; a.vz -= iz;
          b.vx += ix; b.vz += iz;

          // Last-hit KO credit!
          a.lastHitBy = b.id; a.lastHitTimer = 3.2;
          b.lastHitBy = a.id; b.lastHitTimer = 3.2;

          // Squash-and-stretch impact comedy!
          a.squashX = 1.36; a.squashY = 0.72; a.squashZ = 0.72;
          b.squashX = 1.36; b.squashY = 0.72; b.squashZ = 0.72;

          const impactStrength = Math.abs(velAlongNormal);
          const mid = new THREE.Vector3((a.x + b.x) * 0.5, 0.75, (a.z + b.z) * 0.5);
          audio.playBounce(THREE.MathUtils.clamp(impactStrength / 10, 0.25, 1.0), false);
          arena.spawnImpactBurst(mid.x, mid.y, mid.z, '#fff698', 18);
          spawnImpactRing2D(mid, '#ffffff');

          // Tilt floating raft dynamically toward heavy collision!
          impactTiltX += THREE.MathUtils.clamp(mid.z * 0.012, -0.08, 0.08);
          impactTiltZ -= THREE.MathUtils.clamp(mid.x * 0.012, -0.08, 0.08);

          if (impactStrength > 4.2) {
            hitstopTimer = Math.max(hitstopTimer, 0.036);
            arena.triggerShake(0.18, 0.16);
            arena.triggerFovPunch(2.2);
          }

          // CROWN STEAL POP!! Heavy hit knocks the 3D Golden Crown flying off the holder's head!
          if (impactStrength > 3.0) {
            if (crown.holderId === a.id) popCrownLoose(a, -ix, -iz);
            else if (crown.holderId === b.id) popCrownLoose(b, ix, iz);
          }
        }
      }
    }
  }

  // 4. Giant Candy-Striped Beach Ball Pinball Physics!
  if (beachBall.active) {
    beachBall.life -= dt;
    beachBall.vy -= 18 * dt;
    beachBall.y += beachBall.vy * dt;
    beachBall.x += beachBall.vx * dt;
    beachBall.z += beachBall.vz * dt;

    if (beachBall.y < beachBall.radius + 0.25 && Math.hypot(beachBall.x, beachBall.z) < arenaRadius) {
      beachBall.y = beachBall.radius + 0.25;
      if (Math.abs(beachBall.vy) > 1.8) {
        beachBall.vy = -beachBall.vy * 0.62;
        audio.playBounce(0.65, true);
        arena.spawnImpactBurst(beachBall.x, 0.35, beachBall.z, '#ffffff', 12);
      } else {
        beachBall.vy = 0;
      }
    }

    // Bounce cleanly off arena rim so it keeps wreaking hilarious pinball havoc!
    const bd = Math.hypot(beachBall.x, beachBall.z);
    if (bd > arenaRadius - beachBall.radius * 0.7 && beachBall.life > 1.0) {
      const nx = beachBall.x / bd;
      const nz = beachBall.z / bd;
      beachBall.x = nx * (arenaRadius - beachBall.radius * 0.7);
      beachBall.z = nz * (arenaRadius - beachBall.radius * 0.7);
      const dot = beachBall.vx * nx + beachBall.vz * nz;
      if (dot > 0) {
        beachBall.vx -= 1.85 * dot * nx;
        beachBall.vz -= 1.85 * dot * nz;
        audio.playBounce(0.55, true);
      }
    }

    // Beach Ball vs Floaties (Pinball Wrecking Ball!)
    for (let i = 0; i < floaties.length; i++) {
      const f = floaties[i];
      if (!f.active || f.falling) continue;
      const dx = f.x - beachBall.x;
      const dz = f.z - beachBall.z;
      const dist = Math.hypot(dx, dz);
      const minD = FLOATIE_R + beachBall.radius;
      if (dist > 0.001 && dist < minD && beachBall.y < 2.2) {
        const nx = dx / dist;
        const nz = dz / dist;
        f.x += nx * (minD - dist);
        f.z += nz * (minD - dist);
        const kick = Math.max(7.2, Math.hypot(beachBall.vx, beachBall.vz) * 1.15);
        f.vx += nx * kick;
        f.vz += nz * kick;
        beachBall.vx = -nx * 5.2 + f.vx * 0.25;
        beachBall.vz = -nz * 5.2 + f.vz * 0.25;
        f.squashX = 1.4; f.squashZ = 0.65;
        audio.playBounce(0.95, true);
        arena.spawnImpactBurst((f.x + beachBall.x) * 0.5, 0.9, (f.z + beachBall.z) * 0.5, '#ff5c6c', 18);
        arena.triggerShake(0.18, 0.16);
        if (crown.holderId === f.id) popCrownLoose(f, nx * 4, nz * 4);
      }
    }

    // Physical rolling spin on the 3D beach ball!
    arena.beachBallMesh.position.set(beachBall.x, beachBall.y, beachBall.z);
    arena.beachBallMesh.rotation.x += beachBall.vz * dt * 1.1;
    arena.beachBallMesh.rotation.z -= beachBall.vx * dt * 1.1;

    if (beachBall.life <= 0) {
      beachBall.active = false;
      arena.beachBallMesh.visible = false;
      arena.spawnConfettiBurst(beachBall.x, beachBall.y, beachBall.z, 24, 5.0);
    }
  }

  // 5. Physical 3D Golden Party Crown (Held vs. Bouncing Loose!)
  if (crown.lockoutTimer > 0) {
    crown.lockoutTimer = Math.max(0, crown.lockoutTimer - dt);
    if (crown.lockoutTimer <= 0) crown.lockoutId = -1;
  }

  if (crown.holderId !== -1) {
    const h = floaties[crown.holderId];
    if (!h || !h.active || h.falling) {
      crown.holderId = -1;
    } else {
      const rate = timeLeft <= 10.0 ? 80 : 40; // Double Crown points in Final 10s!
      h.score += rate * dt;
      crown.scoreAccum += dt;
      if (crown.scoreAccum >= 0.45) {
        crown.scoreAccum = 0;
        updateHUD();
      }
    }
  } else {
    // Loose Crown bounces with real 3D gravity on the raft!
    crown.vy -= 18 * dt;
    crown.x += crown.vx * dt;
    crown.y += crown.vy * dt;
    crown.z += crown.vz * dt;
    crown.vx *= 0.96;
    crown.vz *= 0.96;

    // Keep loose crown safely inside raft!
    const cd = Math.hypot(crown.x, crown.z);
    const maxR = Math.max(1.2, arenaRadius - 0.85);
    if (cd > maxR) {
      crown.x = (crown.x / cd) * maxR;
      crown.z = (crown.z / cd) * maxR;
      crown.vx *= -0.7;
      crown.vz *= -0.7;
    }
    if (crown.y < 0.72) {
      crown.y = 0.72;
      if (Math.abs(crown.vy) > 1.5) crown.vy = -crown.vy * 0.45;
      else crown.vy = 0;
    }

    // Grab check!
    for (let i = 0; i < floaties.length; i++) {
      const f = floaties[i];
      if (!f.active || f.falling || f.id === crown.lockoutId) continue;
      if (Math.hypot(f.x - crown.x, f.z - crown.z) < 1.18 && crown.y < 1.9) {
        crown.holderId = f.id;
        f.score += timeLeft <= 10.0 ? 200 : 100;
        f.squashX = 0.82; f.squashY = 1.32; f.squashZ = 0.82;
        audio.playCrownGrab();
        arena.spawnConfettiBurst(f.x, 1.8, f.z, 22, 4.6);
        spawnPop(new THREE.Vector3(f.x, 1.9, f.z), '👑!', '#ffe854', 1.25);
        updateHUD();
        break;
      }
    }
  }

  // 6. Collectible Golden Party Stars!
  for (let i = bonusStars.length - 1; i >= 0; i--) {
    const st = bonusStars[i];
    st.age += dt;
    st.mesh.rotation.y += dt * 3.5;
    st.mesh.position.y = 0.85 + Math.sin(elapsedSec * 4 + st.phase) * 0.16;
    for (let j = 0; j < floaties.length; j++) {
      const f = floaties[j];
      if (!f.active || f.falling) continue;
      if (Math.hypot(f.x - st.x, f.z - st.z) < 1.15) {
        const pts = timeLeft <= 10.0 ? 200 : 100;
        f.score += pts;
        audio.playStarPickup();
        arena.spawnImpactBurst(st.x, 0.9, st.z, '#ffea60', 14);
        spawnPop(new THREE.Vector3(st.x, 1.3, st.z), `+${pts}`, '#fff484', 1.05);
        arena.removeBonusStarMesh(st.mesh);
        bonusStars.splice(i, 1);
        updateHUD();
        break;
      }
    }
  }

  return { totalTiltX, totalTiltZ };
}

// =========================================================================
// SYNC 3D FLOATIE VISUALS, BLINKING EYES, CROWN SOCKET & PODIUM BOUNCE!
// =========================================================================
function syncVisuals(dt, elapsedSec) {
  for (let i = 0; i < floaties.length; i++) {
    const f = floaties[i];
    const vis = arena.floatieVisuals[i];
    if (!f.active) continue;

    // Expressive Blinking Eyes!
    f.blinkTimer -= dt;
    const isBlinking = f.blinkTimer < 0 && f.blinkTimer > -0.11;
    if (f.blinkTimer < -0.11) f.blinkTimer = 1.6 + Math.random() * 2.8;
    const eyeScaleY = isBlinking ? 0.12 : 1.0;
    vis.eyeL.scale.y = eyeScaleY;
    vis.eyeR.scale.y = eyeScaleY;

    if (state === 'ready') {
      // Lively idle rubber-duck bobbing & friendly circling on the sunlit raft!
      const bob = Math.sin(elapsedSec * 3.4 + i * 1.5) * 0.10;
      vis.root.position.set(f.x, 0.25 + Math.max(0, bob), f.z);
      vis.root.rotation.y = f.facing + Math.sin(elapsedSec * 1.5 + i) * 0.28;
      vis.bodyPivot.scale.set(1 + bob * 0.4, 1 - bob * 0.4, 1 + bob * 0.4);
      vis.bodyPivot.rotation.set(0, 0, Math.sin(elapsedSec * 2.2 + i) * 0.08);
      vis.crownGlowMat.opacity = 0;
    } else if (state === 'podium') {
      // Joyful Victory Hop on the 3D Winners' Podium!
      const isChamp = f.podiumSlot === 0;
      const hopPhase = Math.abs(Math.sin(elapsedSec * (isChamp ? 5.6 : 4.2) + f.podiumSlot));
      vis.root.position.set(f.x, f.y + hopPhase * (isChamp ? 0.45 : 0.22), f.z);
      vis.root.rotation.y = Math.sin(elapsedSec * 2.4 + f.podiumSlot) * 0.35;
      vis.bodyPivot.scale.set(1 - hopPhase * 0.1, 1 + hopPhase * 0.16, 1 - hopPhase * 0.1);
      vis.bodyPivot.rotation.set(0, 0, 0);
      vis.crownGlowMat.opacity = isChamp ? 0.72 : 0;
    } else {
      vis.root.position.set(f.x, f.y, f.z);
      vis.root.rotation.y = f.facing;
      vis.bodyPivot.scale.set(f.squashX, f.squashY, f.squashZ);

      if (f.falling) {
        // Hilarious airborne tumble!
        vis.bodyPivot.rotation.x += dt * 7.5;
        vis.bodyPivot.rotation.z += dt * 5.2;
        vis.dizzyGroup.rotation.y += dt * 8.0;
        vis.shadow.visible = false;
      } else {
        const tiltFwd = THREE.MathUtils.clamp(Math.hypot(f.vx, f.vz) * 0.025, 0, 0.22);
        vis.bodyPivot.rotation.set(tiltFwd, 0, Math.sin(elapsedSec * 6 + i) * 0.04);
        vis.shadow.visible = true;
      }

      // Highlight Crown Holder with warm pulsing golden halo!
      vis.crownGlowMat.opacity = crown.holderId === f.id ? (0.58 + Math.sin(elapsedSec * 8) * 0.18) : 0;
      // Show reload pulse ring on human player(s)
      vis.ringHalo.material.opacity = f.isHuman ? (f.cooldown > 0 ? 0.28 : 0.88) : 0.40;
    }
  }

  // Position & spin the 3D Golden Party Crown!
  if (crown.holderId !== -1) {
    const h = floaties[crown.holderId];
    const vis = arena.floatieVisuals[crown.holderId];
    arena.crownGroup.position.set(
      vis.root.position.x,
      vis.root.position.y + vis.crownHeight + Math.sin(elapsedSec * 6) * 0.08,
      vis.root.position.z
    );
    arena.crownGroup.rotation.y = elapsedSec * 2.8;
    arena.crownGroup.scale.setScalar(1.0);
  } else {
    arena.crownGroup.position.set(
      crown.x,
      crown.y + (crown.vy === 0 ? Math.sin(elapsedSec * 4.2) * 0.16 : 0),
      crown.z
    );
    arena.crownGroup.rotation.y = elapsedSec * 3.4;
    arena.crownGroup.scale.setScalar(1.22);
  }
}

// =========================================================================
// 2D RETINA OVERLAYS: SLINGSHOT AIM ARROW, ANIMATED GESTURE GUIDE & POPS
// =========================================================================
function draw2DFX(dt, elapsedSec) {
  fxCtx.clearRect(0, 0, stageW, stageH);

  if (flashAlpha > 0.005) {
    fxCtx.fillStyle = `rgba(${flashRgb}, ${flashAlpha})`;
    fxCtx.fillRect(0, 0, stageW, stageH);
    flashAlpha = Math.max(0, flashAlpha - dt * 1.8);
  }

  // 0. Crisp High-Contrast Split-Line in 2P Same-Screen Duel Mode!
  if (state === 'play' && playMode === '2p') {
    fxCtx.save();
    fxCtx.strokeStyle = 'rgba(10, 42, 74, 0.45)';
    fxCtx.lineWidth = 4.5;
    fxCtx.setLineDash([10, 10]);
    fxCtx.beginPath();
    fxCtx.moveTo(14, stageH * 0.5);
    fxCtx.lineTo(stageW - 14, stageH * 0.5);
    fxCtx.stroke();
    fxCtx.strokeStyle = 'rgba(255, 250, 224, 0.88)';
    fxCtx.lineWidth = 2.2;
    fxCtx.stroke();
    fxCtx.restore();
  }

  // 1. ZERO-TEXT ANIMATED SLINGSHOT PULL-BACK GUIDE (First 3.8s of 1P Play!)
  if (state === 'play' && playMode === '1p' && !tutorialDone && timeLeft > MATCH_DURATION - 4.5 && activeDrags.size === 0) {
    const p1 = floaties[0];
    if (p1.active && !p1.falling) {
      const pDuck = arena.projectToScreen(new THREE.Vector3(p1.x, 0.5, p1.z));
      const pCrown = arena.projectToScreen(new THREE.Vector3(crown.x, 0.6, crown.z));
      const sx = pDuck.nx * stageW;
      const sy = pDuck.ny * stageH;
      const cx = pCrown.nx * stageW;
      const cy = pCrown.ny * stageH;
      const dx = cx - sx;
      const dy = cy - sy;
      const len = Math.max(1, Math.hypot(dx, dy));
      const ux = dx / len;
      const uy = dy / len;

      // Animated pull-back dot pulling smoothly downward behind Sunny Duck!
      const pull = ((elapsedSec * 0.95) % 1);
      const easePull = Math.sin(pull * Math.PI);
      const gx = sx - ux * (20 + easePull * 62);
      const gy = sy - uy * (20 + easePull * 62);

      fxCtx.save();
      // Forward dashed aim ray toward Crown
      fxCtx.strokeStyle = 'rgba(255, 240, 120, 0.85)';
      fxCtx.lineWidth = 4;
      fxCtx.setLineDash([7, 7]);
      fxCtx.lineDashOffset = -elapsedSec * 55;
      fxCtx.beginPath();
      fxCtx.moveTo(sx, sy);
      fxCtx.lineTo(sx + ux * (40 + easePull * 70), sy + uy * (40 + easePull * 70));
      fxCtx.stroke();
      fxCtx.setLineDash([]);

      // Pull-back elastic band & glowing touch ring
      fxCtx.strokeStyle = 'rgba(255, 255, 255, 0.85)';
      fxCtx.lineWidth = 3;
      fxCtx.beginPath();
      fxCtx.moveTo(sx, sy);
      fxCtx.lineTo(gx, gy);
      fxCtx.stroke();

      fxCtx.fillStyle = '#fff9c4';
      fxCtx.beginPath();
      fxCtx.arc(gx, gy, 10, 0, Math.PI * 2);
      fxCtx.fill();
      fxCtx.strokeStyle = '#ff9818';
      fxCtx.lineWidth = 3;
      fxCtx.stroke();
      fxCtx.restore();
    }
  }

  // 2. LIVE ELASTIC SLINGSHOT AIMING ARROWS FOR EVERY ACTIVE HUMAN DRAG (Supports Simultaneous 2P!)
  for (const drag of activeDrags.values()) {
    const f = floaties[drag.playerId];
    if (!f || !f.active || f.falling) continue;
    const pullX = drag.startX - drag.curX;
    const pullY = drag.startY - drag.curY;
    const pullLen = Math.hypot(pullX, pullY);
    if (pullLen < 12) continue;

    const p01 = THREE.MathUtils.clamp(pullLen / 115, 0, 1);
    const ux = pullX / pullLen;
    const uy = pullY / pullLen;
    const sp = arena.projectToScreen(new THREE.Vector3(f.x, 0.55, f.z));
    const sx = sp.nx * stageW;
    const sy = sp.ny * stageH;
    const tipDist = 42 + p01 * 108;
    const tx = sx + ux * tipDist;
    const ty = sy + uy * tipDist;

    fxCtx.save();
    // Power ring around floatie
    fxCtx.strokeStyle = f.spec.uiHex;
    fxCtx.lineWidth = 3 + p01 * 3;
    fxCtx.beginPath();
    fxCtx.arc(sx, sy, 24 + p01 * 14, 0, Math.PI * 2);
    fxCtx.stroke();

    // Dotted launch trajectory arrow!
    fxCtx.strokeStyle = '#ffffff';
    fxCtx.lineWidth = 5;
    fxCtx.lineCap = 'round';
    fxCtx.setLineDash([8, 8]);
    fxCtx.lineDashOffset = -elapsedSec * 75;
    fxCtx.beginPath();
    fxCtx.moveTo(sx, sy);
    fxCtx.lineTo(tx, ty);
    fxCtx.stroke();
    fxCtx.setLineDash([]);

    // Bold arrowhead pointing toward impact!
    const ang = Math.atan2(uy, ux);
    fxCtx.translate(tx, ty);
    fxCtx.rotate(ang);
    fxCtx.fillStyle = p01 > 0.8 ? '#ff5468' : f.spec.uiHex;
    fxCtx.strokeStyle = '#ffffff';
    fxCtx.lineWidth = 2.5;
    fxCtx.beginPath();
    fxCtx.moveTo(14, 0);
    fxCtx.lineTo(-9, -10);
    fxCtx.lineTo(-4, 0);
    fxCtx.lineTo(-9, 10);
    fxCtx.closePath();
    fxCtx.fill();
    fxCtx.stroke();
    fxCtx.restore();
  }

  // 3. Comic Impact Shock Rings
  for (let i = impactRings2D.length - 1; i >= 0; i--) {
    const r = impactRings2D[i];
    r.life -= dt * 3.4;
    if (r.life <= 0) { impactRings2D.splice(i, 1); continue; }
    fxCtx.save();
    fxCtx.globalAlpha = r.life;
    fxCtx.strokeStyle = r.color;
    fxCtx.lineWidth = 4 * r.life;
    fxCtx.beginPath();
    fxCtx.arc(r.x, r.y, 12 + (1 - r.life) * 44, 0, Math.PI * 2);
    fxCtx.stroke();
    fxCtx.restore();
  }

  // 4. Snappy Micro Score & Crown Pops
  for (let i = floatingPops.length - 1; i >= 0; i--) {
    const f = floatingPops[i];
    f.age += dt;
    f.life -= dt * 1.3;
    if (f.life <= 0) { floatingPops.splice(i, 1); continue; }
    f.y -= dt * 48;
    const pop = f.age < 0.12 ? 0.55 + (f.age / 0.12) * 0.65 : Math.max(1.0, 1.2 - (f.age - 0.12) * 1.4);
    fxCtx.save();
    fxCtx.translate(f.x, f.y);
    fxCtx.scale(pop * f.scale, pop * f.scale);
    fxCtx.globalAlpha = Math.min(1, f.life * 1.6);
    fxCtx.textAlign = 'center';
    fxCtx.textBaseline = 'middle';
    fxCtx.font = '900 18px "Segoe UI", system-ui, sans-serif';
    fxCtx.strokeStyle = 'rgba(10, 32, 62, 0.92)';
    fxCtx.lineWidth = 5;
    fxCtx.strokeText(f.text, 0, 0);
    fxCtx.fillStyle = f.color;
    fxCtx.fillText(f.text, 0, 0);
    fxCtx.restore();
  }

  // 5. Final 5s Subtle Center Countdown Watermark
  if (state === 'play' && timeLeft > 0 && timeLeft <= 5.05) {
    const sec = Math.ceil(timeLeft);
    const frac = timeLeft - Math.floor(timeLeft);
    fxCtx.save();
    fxCtx.translate(stageW * 0.5, stageH * 0.45);
    fxCtx.scale(1 + frac * 0.3, 1 + frac * 0.3);
    fxCtx.globalAlpha = 0.28 + frac * 0.28;
    fxCtx.font = '900 96px "Segoe UI", system-ui, sans-serif';
    fxCtx.textAlign = 'center';
    fxCtx.textBaseline = 'middle';
    fxCtx.fillStyle = '#fff9c4';
    fxCtx.fillText(String(sec), 0, 0);
    fxCtx.restore();
  }
}

// =========================================================================
// MAIN ANIMATION LOOP
// =========================================================================
resetFloatiesForMode();

let prevNow = performance.now();
let slowFrames = 0;

function tick(now) {
  requestAnimationFrame(tick);
  const dt = Math.min(0.05, (now - prevNow) / 1000);
  prevNow = now;
  const elapsedSec = now / 1000;

  if (dt > 0.036) {
    slowFrames++;
    if (slowFrames > 24 && !adaptiveReduced) { adaptiveReduced = true; handleResize(); }
  } else if (slowFrames > 0) {
    slowFrames--;
  }

  if (eventBadgeTimer > 0) {
    eventBadgeTimer -= dt;
    if (eventBadgeTimer <= 0) eventBadgeEl.classList.remove('show');
  }

  let visualDt = dt;
  if (hitstopTimer > 0) {
    hitstopTimer -= dt;
    visualDt = dt * 0.14;
  }

  let tiltX = 0;
  let tiltZ = 0;

  if (state === 'play') {
    timeLeft = Math.max(0, timeLeft - dt);
    const wholeSec = Math.ceil(timeLeft);
    audio.updateMusic(dt, timeLeft <= 10);

    if (wholeSec < lastWholeSec) {
      lastWholeSec = wholeSec;
      updateHUD();
      if (wholeSec === 26 && !ballEventTriggered) triggerBeachBallEvent();
      if (wholeSec === 18 && !waveEventTriggered) triggerWaveEvent();
      if (wholeSec === 10 && !shrinkEventTriggered) triggerFinalShrinkEvent();
      if (wholeSec <= 5 && wholeSec >= 1) audio.playCountdownTick(wholeSec);
    }

    starSpawnTimer -= dt;
    if (starSpawnTimer <= 0) {
      starSpawnTimer = timeLeft <= 10 ? 2.4 : 4.2;
      spawnBonusStar();
    }

    const tilts = stepPhysics(visualDt, elapsedSec);
    tiltX = tilts.totalTiltX;
    tiltZ = tilts.totalTiltZ;

    if (timeLeft <= 0) {
      triggerPodiumFinish();
    }
  } else if (state === 'podium') {
    confettiCelebrationTimer -= dt;
    if (confettiCelebrationTimer <= 0) {
      confettiCelebrationTimer = 1.65;
      arena.spawnConfettiBurst((Math.random() - 0.5) * 3.5, 4.2, -0.4, 32, 5.5);
    }
  }

  syncVisuals(visualDt, elapsedSec);
  arena.update(visualDt, elapsedSec, {
    tiltX,
    tiltZ,
    arenaRadius,
    isPodium: state === 'podium',
    waveZ,
    waveActive,
  });

  renderer.render(arena.scene, arena.camera);
  draw2DFX(dt, elapsedSec);
}

requestAnimationFrame(tick);

window.__CROWN_SPLASH__ = {
  getState: () => ({
    state,
    playMode,
    timeLeft: Number(timeLeft.toFixed(1)),
    arenaRadius: Number(arenaRadius.toFixed(2)),
    crownHolder: crown.holderId,
    beachBallActive: beachBall.active,
    waveActive,
    scores: floaties.map((f) => ({ id: f.id, name: f.spec.name, score: Math.floor(f.score), kos: f.kos })),
    stageW,
    stageH,
  }),
};
