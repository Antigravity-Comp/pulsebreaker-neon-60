// PULSEBREAKER 60 — Core 60-Second Arcade Physics, Pulse Shockwave, Graze & Combo Engine.

import {
  ARENA_BOUNDS,
  COMBO_TIERS,
  ESCALATION_PHASES_60S,
  GAME_DURATION_SECONDS,
  PLAYER_MAX_SHIELDS,
  RANK_THRESHOLDS,
} from './config.js';
import { createDeterministicPrng } from './prng.js';
import {
  spawnEscalatingWave,
  spawnOverdriveSentinel,
  spawnTelegraphedLaserSweep,
} from './spawner.js';

export function computeComboTier(chain) {
  let active = COMBO_TIERS[0];
  for (const tier of COMBO_TIERS) {
    if (chain >= tier.minChain) active = tier;
  }
  return active;
}

export function computeLetterRank(score) {
  for (const r of RANK_THRESHOLDS) {
    if (score >= r.minScore) return r;
  }
  return RANK_THRESHOLDS[RANK_THRESHOLDS.length - 1];
}

export function getPhaseForElapsed(elapsedSeconds) {
  const clamped = Math.max(0, Math.min(GAME_DURATION_SECONDS - 0.001, elapsedSeconds));
  for (const phase of ESCALATION_PHASES_60S) {
    if (clamped >= phase.startElapsed && clamped < phase.endElapsed) {
      return phase;
    }
  }
  return ESCALATION_PHASES_60S[ESCALATION_PHASES_60S.length - 1];
}

export function createRunState({ seed = 6042, bestScore = 0, mode = 'title' } = {}) {
  const rng = createDeterministicPrng(seed);
  const sim = {
    seed,
    rng,
    mode, // 'title' | 'playing' | 'gameover'
    elapsed: 0,
    timeRemaining: GAME_DURATION_SECONDS,
    phaseIndex: 0,
    phaseBannerTimer: 1.5,
    score: 0,
    bestScore,
    newRecord: false,
    comboChain: 0,
    comboTimer: 0,
    comboDuration: 3.4,
    multiplier: 1,
    comboColor: '#00f6ff',
    peakMultiplier: 1,
    hazardsShattered: 0,
    shardsCollected: 0,
    closeGrazes: 0,
    phasesCleared: 1,
    victory: false,
    endReason: '',
    entitySeq: 0,
    spawnTimer: 0.25,
    laserTimer: 2.2,
    sentinelSpawned: false,
    hitstopTimer: 0,
    shakePower: 0,
    shakeX: 0,
    shakeY: 0,
    flashAlpha: 0,
    flashColor: '#00f6ff',
    gridScroll: 0,
    player: {
      x: ARENA_BOUNDS.centerX,
      y: ARENA_BOUNDS.centerY + 70,
      vx: 0,
      vy: 0,
      aimX: 0,
      aimY: -1,
      radius: 20,
      shields: PLAYER_MAX_SHIELDS,
      maxShields: PLAYER_MAX_SHIELDS,
      invulnTimer: 0,
      dashTimer: 0,
      pulseCharge: 1.0, // 0..1 (1.0 = READY!)
      fireTimer: 0,
      trail: [],
    },
    bolts: [],
    hazards: [],
    orbs: [],
    lasers: [],
    shards: [],
    shockwaves: [],
    particles: [],
    popups: [],
  };

  if (mode === 'title') {
    seedTitleBackdropPreview(sim);
  }
  return sim;
}

function seedTitleBackdropPreview(sim) {
  // Populate live animated neon arena elements behind the Title hero card
  for (let i = 0; i < 6; i++) {
    const ang = (Math.PI * 2 * i) / 6 + 0.35;
    sim.hazards.push({
      id: ++sim.entitySeq,
      kind: i % 2 === 0 ? 'drone' : 'mine',
      x: ARENA_BOUNDS.centerX + Math.cos(ang) * 380,
      y: ARENA_BOUNDS.centerY + Math.sin(ang) * 215,
      vx: -Math.sin(ang) * 95,
      vy: Math.cos(ang) * 95,
      speed: 130,
      radius: i % 2 === 0 ? 19 : 23,
      hp: 2,
      maxHp: 2,
      spin: ang,
      spinRate: 2.2,
      spawnWarmup: 0,
      grazeCooldown: 0,
    });
  }
  for (let i = 0; i < 10; i++) {
    const ang = (Math.PI * 2 * i) / 10;
    sim.shards.push({
      id: ++sim.entitySeq,
      x: ARENA_BOUNDS.centerX + Math.cos(ang) * 255,
      y: ARENA_BOUNDS.centerY + Math.sin(ang) * 145,
      vx: 0,
      vy: 0,
      radius: 11,
      value: 150,
      tier: i % 3 === 0 ? 'lime' : 'gold',
      life: 99,
      pulse: i * 0.6,
    });
  }
}

export function startSixtySecondRun(sim, seed = 6042) {
  const next = createRunState({
    seed,
    bestScore: Math.max(sim.bestScore, sim.score),
    mode: 'playing',
  });
  Object.assign(sim, next);
  spawnEscalatingWave(sim, ESCALATION_PHASES_60S[0]);
  return sim;
}

function addBurstParticles(sim, x, y, color, count = 14, speedMax = 290) {
  for (let i = 0; i < count; i++) {
    if (sim.particles.length > 220) sim.particles.shift();
    const ang = (Math.PI * 2 * i) / count + sim.rng.range(-0.22, 0.22);
    const spd = sim.rng.range(65, speedMax);
    const life = sim.rng.range(0.28, 0.62);
    sim.particles.push({
      x,
      y,
      vx: Math.cos(ang) * spd,
      vy: Math.sin(ang) * spd,
      color,
      size: sim.rng.range(3.2, 6.8),
      life,
      maxLife: life,
    });
  }
}

function awardScoreAndCombo(sim, basePoints, x, y, labelPrefix = '', color = '#ffe600', chainAdd = 1) {
  const phase = getPhaseForElapsed(sim.elapsed);
  if (chainAdd > 0) {
    sim.comboChain += chainAdd;
    sim.comboTimer = sim.comboDuration;
    const tier = computeComboTier(sim.comboChain);
    sim.multiplier = tier.multiplier;
    sim.comboColor = tier.color;
    if (sim.multiplier > sim.peakMultiplier) {
      sim.peakMultiplier = sim.multiplier;
    }
  }
  const gained = Math.round(basePoints * sim.multiplier * phase.scoreBonusScale);
  sim.score += gained;
  if (sim.score > sim.bestScore) {
    sim.bestScore = sim.score;
    sim.newRecord = true;
  }
  if (labelPrefix !== null && sim.popups.length < 18) {
    const text = labelPrefix ? `${labelPrefix} +${gained.toLocaleString('en-US')}!` : `+${gained.toLocaleString('en-US')}`;
    sim.popups.push({
      x,
      y,
      text,
      color,
      size: gained >= 1200 ? 26 : 21,
      life: 0.85,
      maxLife: 0.85,
    });
  }
  return gained;
}

function shatterHazard(sim, hazard, byPulseNova, audio) {
  sim.hazardsShattered += 1;
  const isBoss = hazard.kind === 'sentinel';
  const basePts = isBoss ? 1500 : hazard.kind === 'mine' ? 280 : 180;
  const tag = isBoss ? 'SENTINEL CORE' : byPulseNova ? 'PULSE BREAK' : '';
  const burstColor = isBoss ? '#e879f9' : hazard.kind === 'mine' ? '#ff9d00' : '#ff1e7a';

  awardScoreAndCombo(sim, basePts, hazard.x, hazard.y - 12, tag, byPulseNova ? '#00f6ff' : '#ffe600', isBoss ? 4 : 1);
  addBurstParticles(sim, hazard.x, hazard.y, burstColor, isBoss ? 34 : 16, isBoss ? 380 : 280);
  sim.shockwaves.push({
    x: hazard.x,
    y: hazard.y,
    radius: 12,
    maxRadius: isBoss ? 190 : 76,
    color: burstColor,
    life: 0.30,
    maxLife: 0.30,
    lineWidth: isBoss ? 6 : 3.5,
  });

  // Drop magnetic score shards
  const shardDropCount = isBoss ? 10 : byPulseNova ? 3 : 2;
  for (let i = 0; i < shardDropCount; i++) {
    const ang = (Math.PI * 2 * i) / shardDropCount + sim.rng.range(-0.3, 0.3);
    const spd = sim.rng.range(70, 175);
    sim.shards.push({
      id: ++sim.entitySeq,
      x: hazard.x,
      y: hazard.y,
      vx: Math.cos(ang) * spd,
      vy: Math.sin(ang) * spd,
      radius: 11,
      value: byPulseNova ? 180 : 120,
      tier: byPulseNova || i === 0 ? 'lime' : 'gold',
      life: 9.0,
      pulse: sim.rng.range(0, 6.28),
    });
  }

  // Amber mines split into 4 telegraphed plasma orbs UNLESS cleanly vaporized by Pulse Nova!
  if (hazard.kind === 'mine' && !byPulseNova) {
    for (let k = 0; k < 4; k++) {
      const ang = Math.PI * 0.25 + (Math.PI * 0.5 * k);
      sim.orbs.push({
        id: ++sim.entitySeq,
        x: hazard.x,
        y: hazard.y,
        vx: Math.cos(ang) * 195,
        vy: Math.sin(ang) * 195,
        radius: 9,
        life: 3.4,
      });
    }
  }

  sim.hitstopTimer = Math.max(sim.hitstopTimer, isBoss ? 0.065 : 0.022);
  sim.shakePower = Math.max(sim.shakePower, isBoss ? 14 : byPulseNova ? 7.5 : 4.0);
  audio?.playEnemyShatterSfx(sim.multiplier);
}

export function firePulseShockwave(sim, audio) {
  const { player } = sim;
  if (sim.mode !== 'playing' || player.pulseCharge < 1.0) return false;

  player.pulseCharge = 0;
  player.dashTimer = 0.20;
  player.invulnTimer = Math.max(player.invulnTimer, 0.28);

  const dashSpeed = 760;
  player.vx = player.aimX * dashSpeed;
  player.vy = player.aimY * dashSpeed;

  const novaRadius = 238;
  sim.shockwaves.push({
    x: player.x,
    y: player.y,
    radius: 26,
    maxRadius: novaRadius,
    color: '#00f6ff',
    life: 0.38,
    maxLife: 0.38,
    lineWidth: 7,
  });
  sim.shockwaves.push({
    x: player.x,
    y: player.y,
    radius: 14,
    maxRadius: novaRadius * 0.78,
    color: '#e879f9',
    life: 0.32,
    maxLife: 0.32,
    lineWidth: 4,
  });

  // Vaporize nearby enemy orbs and damage/shatter hazards inside Nova radius
  sim.orbs = sim.orbs.filter((orb) => {
    const d = Math.hypot(orb.x - player.x, orb.y - player.y);
    if (d <= novaRadius) {
      addBurstParticles(sim, orb.x, orb.y, '#00f6ff', 5, 160);
      return false;
    }
    return true;
  });

  const survivors = [];
  for (const h of sim.hazards) {
    const d = Math.hypot(h.x - player.x, h.y - player.y);
    if (d <= novaRadius + h.radius) {
      h.hp -= 4;
      if (h.hp <= 0) {
        shatterHazard(sim, h, true, audio);
        continue;
      } else {
        awardScoreAndCombo(sim, 220, h.x, h.y - 20, 'NOVA HIT', '#00f6ff', 1);
      }
    }
    survivors.push(h);
  }
  sim.hazards = survivors;

  sim.flashColor = '#00f6ff';
  sim.flashAlpha = 0.22;
  sim.shakePower = Math.max(sim.shakePower, 9.5);
  audio?.playPulseBlastSfx();
  return true;
}

function damagePlayerShield(sim, audio) {
  const { player } = sim;
  if (player.invulnTimer > 0 || sim.mode !== 'playing') return;

  player.shields -= 1;
  player.invulnTimer = 1.35;
  sim.comboChain = 0;
  sim.comboTimer = 0;
  sim.multiplier = 1;
  sim.comboColor = '#00f6ff';
  sim.hitstopTimer = 0.075;
  sim.shakePower = 15;
  sim.flashColor = '#ff1e7a';
  sim.flashAlpha = 0.36;
  audio?.playShieldHitSfx();

  // Protective shield-burst clears immediate contact hazards so recovery feels fair
  sim.shockwaves.push({
    x: player.x,
    y: player.y,
    radius: 20,
    maxRadius: 185,
    color: '#ff1e7a',
    life: 0.36,
    maxLife: 0.36,
    lineWidth: 6,
  });
  addBurstParticles(sim, player.x, player.y, '#ff1e7a', 24, 340);

  if (player.shields <= 0) {
    finishSixtySecondRun(sim, false, 'CORE SHIELDS DEPLETED', audio);
  } else {
    sim.popups.push({
      x: player.x,
      y: player.y - 28,
      text: 'SHIELD BREACH • COMBO RESET',
      color: '#ff1e7a',
      size: 22,
      life: 1.1,
      maxLife: 1.1,
    });
    sim.orbs = [];
    sim.hazards = sim.hazards.filter(
      (h) => h.kind === 'sentinel' || Math.hypot(h.x - player.x, h.y - player.y) > 175,
    );
  }
}

function finishSixtySecondRun(sim, victory, reason, audio) {
  sim.mode = 'gameover';
  sim.victory = victory;
  sim.endReason = reason;
  if (victory) {
    const shieldBonus = sim.player.shields * 1500;
    sim.score += shieldBonus;
    if (sim.score > sim.bestScore) {
      sim.bestScore = sim.score;
      sim.newRecord = true;
    }
    sim.phasesCleared = 4;
  }
  audio?.playRunCompleteFanfare(victory);
}

function pointToSegmentDistance(px, py, x1, y1, x2, y2) {
  const dx = x2 - x1;
  const dy = y2 - y1;
  const lenSq = dx * dx + dy * dy;
  if (lenSq <= 0.0001) return Math.hypot(px - x1, py - y1);
  const t = Math.max(0, Math.min(1, ((px - x1) * dx + (py - y1) * dy) / lenSq));
  return Math.hypot(px - (x1 + t * dx), py - (y1 + t * dy));
}

export function updateFourPhaseEscalation(sim, dt, audio) {
  const phase = getPhaseForElapsed(sim.elapsed);
  if (phase.index !== sim.phaseIndex) {
    sim.phaseIndex = phase.index;
    sim.phasesCleared = Math.max(sim.phasesCleared, phase.index + 1);
    sim.phaseBannerTimer = 1.75;
    sim.popups.push({
      x: ARENA_BOUNDS.centerX,
      y: ARENA_BOUNDS.top + 64,
      text: phase.label,
      color: phase.accent,
      size: 28,
      life: 1.5,
      maxLife: 1.5,
    });
    if (phase.index === 3) {
      spawnOverdriveSentinel(sim);
    }
  }
  if (sim.phaseBannerTimer > 0) sim.phaseBannerTimer = Math.max(0, sim.phaseBannerTimer - dt);

  sim.spawnTimer -= dt;
  if (sim.spawnTimer <= 0 && sim.hazards.length < 24) {
    sim.spawnTimer = phase.spawnInterval;
    spawnEscalatingWave(sim, phase);
  }

  if (phase.laserInterval < 100) {
    sim.laserTimer -= dt;
    if (sim.laserTimer <= 0 && sim.lasers.length < 3) {
      sim.laserTimer = phase.laserInterval;
      spawnTelegraphedLaserSweep(sim, phase);
    }
  }

  audio?.stepProceduralBassline(dt, phase.bpm, phase.index);
}

export function resolveCollisionsAndCombos(sim, dt, audio) {
  const { player } = sim;

  // Bolts vs hazards
  const survivingBolts = [];
  for (const b of sim.bolts) {
    let hit = false;
    for (let i = 0; i < sim.hazards.length; i++) {
      const h = sim.hazards[i];
      if (Math.hypot(b.x - h.x, b.y - h.y) <= b.radius + h.radius) {
        h.hp -= 1;
        hit = true;
        addBurstParticles(sim, b.x, b.y, '#00f6ff', 5, 150);
        if (h.hp <= 0) {
          const dead = sim.hazards.splice(i, 1)[0];
          shatterHazard(sim, dead, false, audio);
        }
        break;
      }
    }
    if (!hit) survivingBolts.push(b);
  }
  sim.bolts = survivingBolts;

  // Hazards vs Player + Close Graze detection
  for (const h of sim.hazards) {
    if (h.grazeCooldown > 0) h.grazeCooldown = Math.max(0, h.grazeCooldown - dt);
    if (h.spawnWarmup > 0) continue;

    const dist = Math.hypot(h.x - player.x, h.y - player.y);
    const hitDist = h.radius + player.radius - 4;
    if (dist <= hitDist) {
      damagePlayerShield(sim, audio);
      break;
    } else if (dist <= hitDist + 38 && h.grazeCooldown <= 0) {
      h.grazeCooldown = 0.65;
      sim.closeGrazes += 1;
      player.pulseCharge = Math.min(1.0, player.pulseCharge + 0.16);
      awardScoreAndCombo(sim, 90, (player.x + h.x) * 0.5, (player.y + h.y) * 0.5 - 12, 'GRAZE', '#39ff88', 1);
      addBurstParticles(sim, (player.x + h.x) * 0.5, (player.y + h.y) * 0.5, '#39ff88', 6, 170);
      audio?.playGrazeSfx();
    }
  }

  // Enemy plasma orbs vs Player
  for (let i = sim.orbs.length - 1; i >= 0; i--) {
    const o = sim.orbs[i];
    const dist = Math.hypot(o.x - player.x, o.y - player.y);
    if (dist <= o.radius + player.radius - 3) {
      sim.orbs.splice(i, 1);
      damagePlayerShield(sim, audio);
      break;
    }
  }

  // Active lasers vs Player + Laser Graze
  for (const l of sim.lasers) {
    if (l.grazeCooldown > 0) l.grazeCooldown = Math.max(0, l.grazeCooldown - dt);
    if (l.telegraphLeft > 0) continue;
    const dist = pointToSegmentDistance(player.x, player.y, l.x1, l.y1, l.x2, l.y2);
    if (dist <= l.halfWidth + player.radius * 0.55) {
      damagePlayerShield(sim, audio);
      break;
    } else if (dist <= l.halfWidth + player.radius + 32 && l.grazeCooldown <= 0) {
      l.grazeCooldown = 0.45;
      sim.closeGrazes += 1;
      player.pulseCharge = Math.min(1.0, player.pulseCharge + 0.14);
      awardScoreAndCombo(sim, 110, player.x, player.y - 24, 'BEAM GRAZE', '#39ff88', 1);
      audio?.playGrazeSfx();
    }
  }

  // Magnetic Score Shards pickup
  const keptShards = [];
  for (const s of sim.shards) {
    const dx = player.x - s.x;
    const dy = player.y - s.y;
    const dist = Math.hypot(dx, dy);
    if (dist <= player.radius + s.radius + 8) {
      sim.shardsCollected += 1;
      player.pulseCharge = Math.min(1.0, player.pulseCharge + (s.tier === 'lime' ? 0.14 : 0.08));
      awardScoreAndCombo(
        sim,
        s.value,
        s.x,
        s.y - 10,
        s.tier === 'lime' ? '' : null,
        s.tier === 'lime' ? '#39ff88' : '#ffe600',
        1,
      );
      addBurstParticles(sim, s.x, s.y, s.tier === 'lime' ? '#39ff88' : '#ffe600', 6, 150);
      audio?.playShardComboSfx(sim.multiplier);
      continue;
    }
    if (dist < 195 && dist > 1) {
      const pull = (1 - dist / 195) * 760;
      s.vx += (dx / dist) * pull * dt;
      s.vy += (dy / dist) * pull * dt;
    }
    keptShards.push(s);
  }
  sim.shards = keptShards;
}

export function stepArcadeSimulation(sim, dt, inputState, triggers = {}, audio = null) {
  sim.gridScroll = (sim.gridScroll + dt * 48) % 64;

  // Title attract mode gentle orbit
  if (sim.mode === 'title') {
    sim.elapsed += dt;
    const t = sim.elapsed;
    sim.player.x = ARENA_BOUNDS.centerX + Math.cos(t * 1.15) * 185;
    sim.player.y = ARENA_BOUNDS.centerY + 40 + Math.sin(t * 2.3) * 72;
    sim.player.aimX = -Math.sin(t * 1.15);
    sim.player.aimY = Math.cos(t * 2.3);
    sim.player.trail.unshift({ x: sim.player.x, y: sim.player.y, life: 0.34 });
    if (sim.player.trail.length > 16) sim.player.trail.pop();
    for (const h of sim.hazards) {
      h.spin += h.spinRate * dt;
      h.x += h.vx * dt;
      h.y += h.vy * dt;
      if (h.x < ARENA_BOUNDS.left + 36 || h.x > ARENA_BOUNDS.right - 36) h.vx *= -1;
      if (h.y < ARENA_BOUNDS.top + 36 || h.y > ARENA_BOUNDS.bottom - 36) h.vy *= -1;
    }
    for (const s of sim.shards) s.pulse += dt * 4.5;
    if (triggers.startPressed) {
      startSixtySecondRun(sim, (sim.seed + 137) >>> 0);
    }
    return;
  }

  // Game Over wait for instant restart
  if (sim.mode === 'gameover') {
    for (const p of sim.particles) {
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.life = Math.max(0, p.life - dt);
    }
    sim.particles = sim.particles.filter((p) => p.life > 0);
    if (triggers.restartPressed || triggers.startPressed) {
      startSixtySecondRun(sim, (sim.seed + 251) >>> 0);
    }
    return;
  }

  // Hitstop freeze for tactile arcade impact
  if (sim.hitstopTimer > 0) {
    sim.hitstopTimer = Math.max(0, sim.hitstopTimer - dt);
    return;
  }

  // Advance 60-second sprint clock
  sim.elapsed += dt;
  sim.timeRemaining = Math.max(0, GAME_DURATION_SECONDS - sim.elapsed);
  if (sim.timeRemaining <= 0) {
    finishSixtySecondRun(sim, true, '60.0s SPRINT COMPLETE', audio);
    return;
  }

  // Screen shake & flash decay
  if (sim.shakePower > 0) {
    sim.shakePower = Math.max(0, sim.shakePower - dt * 36);
    sim.shakeX = sim.rng.range(-sim.shakePower, sim.shakePower);
    sim.shakeY = sim.rng.range(-sim.shakePower, sim.shakePower);
  } else {
    sim.shakeX = 0;
    sim.shakeY = 0;
  }
  if (sim.flashAlpha > 0) sim.flashAlpha = Math.max(0, sim.flashAlpha - dt * 1.4);

  // Combo decay
  if (sim.comboChain > 0) {
    sim.comboTimer -= dt;
    if (sim.comboTimer <= 0) {
      sim.comboChain = 0;
      sim.multiplier = 1;
      sim.comboColor = '#00f6ff';
    }
  }

  // Player steering (WASD / Arrows OR smooth pointer steering)
  const { player } = sim;
  if (player.invulnTimer > 0) player.invulnTimer = Math.max(0, player.invulnTimer - dt);
  if (player.dashTimer > 0) player.dashTimer = Math.max(0, player.dashTimer - dt);
  player.pulseCharge = Math.min(1.0, player.pulseCharge + dt * 0.28);

  let desiredX = inputState?.moveX ?? 0;
  let desiredY = inputState?.moveY ?? 0;
  if (desiredX === 0 && desiredY === 0 && inputState?.pointerSteering) {
    const pdx = inputState.pointerX - player.x;
    const pdy = inputState.pointerY - player.y;
    const pdist = Math.hypot(pdx, pdy);
    if (pdist > 8) {
      const scale = Math.min(1, pdist / 48);
      desiredX = (pdx / pdist) * scale;
      desiredY = (pdy / pdist) * scale;
    }
  }

  if (desiredX !== 0 || desiredY !== 0) {
    const mag = Math.hypot(desiredX, desiredY) || 1;
    player.aimX = desiredX / mag;
    player.aimY = desiredY / mag;
  }

  if (triggers.pulsePressed) {
    firePulseShockwave(sim, audio);
  }

  if (player.dashTimer <= 0) {
    const maxSpeed = 465;
    const accel = 14.5;
    player.vx += (desiredX * maxSpeed - player.vx) * Math.min(1, accel * dt);
    player.vy += (desiredY * maxSpeed - player.vy) * Math.min(1, accel * dt);
  }

  player.x = Math.max(ARENA_BOUNDS.left + player.radius + 6, Math.min(ARENA_BOUNDS.right - player.radius - 6, player.x + player.vx * dt));
  player.y = Math.max(ARENA_BOUNDS.top + player.radius + 6, Math.min(ARENA_BOUNDS.bottom - player.radius - 6, player.y + player.vy * dt));

  player.trail.unshift({ x: player.x, y: player.y, life: 0.28, dash: player.dashTimer > 0 });
  if (player.trail.length > 18) player.trail.pop();
  for (const tr of player.trail) tr.life = Math.max(0, tr.life - dt);

  // Auto-targeting plasma lances toward nearest threat
  player.fireTimer -= dt;
  const fireInterval = Math.max(0.095, 0.145 - sim.multiplier * 0.003);
  if (player.fireTimer <= 0 && sim.hazards.length > 0) {
    let nearest = null;
    let bestD = 620;
    for (const h of sim.hazards) {
      const d = Math.hypot(h.x - player.x, h.y - player.y);
      if (d < bestD) {
        bestD = d;
        nearest = h;
      }
    }
    if (nearest) {
      player.fireTimer = fireInterval;
      const ang = Math.atan2(nearest.y - player.y, nearest.x - player.x);
      const boltSpeed = 880;
      sim.bolts.push({
        x: player.x + Math.cos(ang) * 18,
        y: player.y + Math.sin(ang) * 18,
        vx: Math.cos(ang) * boltSpeed,
        vy: Math.sin(ang) * boltSpeed,
        angle: ang,
        radius: 6,
        life: 0.9,
      });
      audio?.playBoltSfx();
    }
  }

  // Update bolts
  sim.bolts = sim.bolts.filter((b) => {
    b.x += b.vx * dt;
    b.y += b.vy * dt;
    b.life -= dt;
    return (
      b.life > 0 &&
      b.x >= ARENA_BOUNDS.left &&
      b.x <= ARENA_BOUNDS.right &&
      b.y >= ARENA_BOUNDS.top &&
      b.y <= ARENA_BOUNDS.bottom
    );
  });

  // Update hazards
  for (const h of sim.hazards) {
    h.spin += h.spinRate * dt;
    if (h.spawnWarmup > 0) h.spawnWarmup = Math.max(0, h.spawnWarmup - dt);

    if (h.kind === 'drone') {
      const ang = Math.atan2(player.y - h.y, player.x - h.x);
      h.vx += (Math.cos(ang) * h.speed - h.vx) * Math.min(1, 4.5 * dt);
      h.vy += (Math.sin(ang) * h.speed - h.vy) * Math.min(1, 4.5 * dt);
      h.x += h.vx * dt;
      h.y += h.vy * dt;
    } else if (h.kind === 'mine') {
      h.x += h.vx * dt;
      h.y += h.vy * dt;
      if (h.x < ARENA_BOUNDS.left + h.radius + 6 || h.x > ARENA_BOUNDS.right - h.radius - 6) h.vx *= -1;
      if (h.y < ARENA_BOUNDS.top + h.radius + 6 || h.y > ARENA_BOUNDS.bottom - h.radius - 6) h.vy *= -1;
    } else if (h.kind === 'sentinel') {
      h.x += h.vx * dt;
      if (h.x < ARENA_BOUNDS.left + 140 || h.x > ARENA_BOUNDS.right - 140) h.vx *= -1;
      h.burstTimer -= dt;
      if (h.burstTimer <= 0) {
        h.burstTimer = 1.55;
        for (let k = 0; k < 8; k++) {
          const ang = h.spin + (Math.PI * 2 * k) / 8;
          sim.orbs.push({
            id: ++sim.entitySeq,
            x: h.x,
            y: h.y,
            vx: Math.cos(ang) * 205,
            vy: Math.sin(ang) * 205,
            radius: 9,
            life: 3.8,
          });
        }
      }
    }
  }

  // Update enemy plasma orbs
  sim.orbs = sim.orbs.filter((o) => {
    o.x += o.vx * dt;
    o.y += o.vy * dt;
    o.life -= dt;
    return (
      o.life > 0 &&
      o.x >= ARENA_BOUNDS.left &&
      o.x <= ARENA_BOUNDS.right &&
      o.y >= ARENA_BOUNDS.top &&
      o.y <= ARENA_BOUNDS.bottom
    );
  });

  // Update telegraphed laser sweeps
  sim.lasers = sim.lasers.filter((l) => {
    if (l.telegraphLeft > 0) {
      l.telegraphLeft -= dt;
      if (l.telegraphLeft <= 0 && !l.fired) {
        l.fired = true;
        sim.shakePower = Math.max(sim.shakePower, 6.5);
        audio?.playLaserFireSfx();
      }
      return true;
    }
    l.activeLeft -= dt;
    return l.activeLeft > 0;
  });

  // Update score shards
  sim.shards = sim.shards.filter((s) => {
    s.pulse += dt * 6;
    s.vx *= Math.pow(0.22, dt);
    s.vy *= Math.pow(0.22, dt);
    s.x = Math.max(ARENA_BOUNDS.left + 16, Math.min(ARENA_BOUNDS.right - 16, s.x + s.vx * dt));
    s.y = Math.max(ARENA_BOUNDS.top + 16, Math.min(ARENA_BOUNDS.bottom - 16, s.y + s.vy * dt));
    s.life -= dt;
    return s.life > 0;
  });

  // Update shockwaves, particles, and floating score popups
  sim.shockwaves = sim.shockwaves.filter((w) => {
    w.life -= dt;
    const progress = 1 - Math.max(0, w.life) / w.maxLife;
    w.radius = 18 + (w.maxRadius - 18) * (1 - Math.pow(1 - progress, 2.4));
    return w.life > 0;
  });

  sim.particles = sim.particles.filter((p) => {
    p.x += p.vx * dt;
    p.y += p.vy * dt;
    p.vx *= Math.pow(0.18, dt);
    p.vy *= Math.pow(0.18, dt);
    p.life -= dt;
    return p.life > 0;
  });

  sim.popups = sim.popups.filter((pop) => {
    pop.y -= 34 * dt;
    pop.life -= dt;
    return pop.life > 0;
  });

  updateFourPhaseEscalation(sim, dt, audio);
  resolveCollisionsAndCombos(sim, dt, audio);
}
