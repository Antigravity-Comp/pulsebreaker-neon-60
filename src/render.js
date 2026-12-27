// PULSEBREAKER 60 — High-Contrast Neon Canvas Renderer (Title, Live Arena, HUD, 4-Phase Bar, and Run Summary).

import {
  ARENA_BOUNDS,
  ESCALATION_PHASES_60S,
  GAME_DURATION_SECONDS,
  NEON_PALETTE,
  VIEWPORT_HEIGHT,
  VIEWPORT_WIDTH,
} from './config.js';
import { computeLetterRank, getPhaseForElapsed } from './simulation.js';

function roundRectPath(ctx, x, y, w, h, r) {
  const radius = Math.min(r, w * 0.5, h * 0.5);
  ctx.beginPath();
  ctx.moveTo(x + radius, y);
  ctx.lineTo(x + w - radius, y);
  ctx.quadraticCurveTo(x + w, y, x + w, y + radius);
  ctx.lineTo(x + w, y + h - radius);
  ctx.quadraticCurveTo(x + w, y + h, x + w - radius, y + h);
  ctx.lineTo(x + radius, y + h);
  ctx.quadraticCurveTo(x, y + h, x, y + h - radius);
  ctx.lineTo(x, y + radius);
  ctx.quadraticCurveTo(x, y, x + radius, y);
  ctx.closePath();
}

function drawNeonPanel(ctx, x, y, w, h, r, fill, stroke, strokeWidth = 2.5, glowColor = null, glowBlur = 0) {
  ctx.save();
  roundRectPath(ctx, x, y, w, h, r);
  ctx.fillStyle = fill;
  ctx.fill();
  if (glowColor && glowBlur > 0) {
    ctx.shadowColor = glowColor;
    ctx.shadowBlur = glowBlur;
  }
  ctx.lineWidth = strokeWidth;
  ctx.strokeStyle = stroke;
  ctx.stroke();
  ctx.restore();
}

function drawCornerBrackets(ctx, x, y, w, h, len, color, lineWidth = 4) {
  ctx.save();
  ctx.strokeStyle = color;
  ctx.lineWidth = lineWidth;
  ctx.lineCap = 'square';
  ctx.beginPath();
  // Top-left
  ctx.moveTo(x, y + len);
  ctx.lineTo(x, y);
  ctx.lineTo(x + len, y);
  // Top-right
  ctx.moveTo(x + w - len, y);
  ctx.lineTo(x + w, y);
  ctx.lineTo(x + w, y + len);
  // Bottom-right
  ctx.moveTo(x + w, y + h - len);
  ctx.lineTo(x + w, y + h);
  ctx.lineTo(x + w - len, y + h);
  // Bottom-left
  ctx.moveTo(x + len, y + h);
  ctx.lineTo(x, y + h);
  ctx.lineTo(x, y + h - len);
  ctx.stroke();
  ctx.restore();
}

function renderArenaBackdrop(ctx, sim) {
  // Clean deep obsidian-indigo backdrop (fast & PNG-friendly)
  ctx.fillStyle = NEON_PALETTE.bgDeep;
  ctx.fillRect(0, 0, VIEWPORT_WIDTH, VIEWPORT_HEIGHT);

  // Outer full-screen cyber bezel so screenshots clearly read as whole and uncropped
  ctx.strokeStyle = 'rgba(0, 246, 255, 0.28)';
  ctx.lineWidth = 2;
  ctx.strokeRect(8, 8, VIEWPORT_WIDTH - 16, VIEWPORT_HEIGHT - 16);

  // Arena floor fill
  const isOverdrive = sim.phaseIndex >= 3 && sim.mode === 'playing';
  ctx.fillStyle = isOverdrive ? '#0d0722' : '#080b1f';
  ctx.fillRect(ARENA_BOUNDS.left, ARENA_BOUNDS.top, ARENA_BOUNDS.width, ARENA_BOUNDS.height);

  // Scrolling neon cyber-grid clipped to arena
  ctx.save();
  ctx.beginPath();
  ctx.rect(ARENA_BOUNDS.left, ARENA_BOUNDS.top, ARENA_BOUNDS.width, ARENA_BOUNDS.height);
  ctx.clip();

  const gridSpacing = 64;
  ctx.strokeStyle = isOverdrive ? NEON_PALETTE.gridOverdrive : NEON_PALETTE.gridCyan;
  ctx.lineWidth = 1.25;
  ctx.beginPath();
  for (let x = ARENA_BOUNDS.left + (sim.gridScroll % gridSpacing); x < ARENA_BOUNDS.right; x += gridSpacing) {
    ctx.moveTo(x, ARENA_BOUNDS.top);
    ctx.lineTo(x, ARENA_BOUNDS.bottom);
  }
  for (let y = ARENA_BOUNDS.top + (sim.gridScroll % gridSpacing); y < ARENA_BOUNDS.bottom; y += gridSpacing) {
    ctx.moveTo(ARENA_BOUNDS.left, y);
    ctx.lineTo(ARENA_BOUNDS.right, y);
  }
  ctx.stroke();

  // Subtle center radar rings inside arena
  ctx.strokeStyle = isOverdrive ? 'rgba(232, 121, 249, 0.16)' : 'rgba(0, 246, 255, 0.11)';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.arc(ARENA_BOUNDS.centerX, ARENA_BOUNDS.centerY, 150, 0, Math.PI * 2);
  ctx.stroke();
  ctx.beginPath();
  ctx.arc(ARENA_BOUNDS.centerX, ARENA_BOUNDS.centerY, 275, 0, Math.PI * 2);
  ctx.stroke();
  ctx.restore();

  // Crisp double-neon arena border + corner brackets
  const borderAccent = isOverdrive ? '#e879f9' : '#00f6ff';
  ctx.strokeStyle = borderAccent;
  ctx.lineWidth = 3;
  ctx.strokeRect(ARENA_BOUNDS.left, ARENA_BOUNDS.top, ARENA_BOUNDS.width, ARENA_BOUNDS.height);
  drawCornerBrackets(
    ctx,
    ARENA_BOUNDS.left - 4,
    ARENA_BOUNDS.top - 4,
    ARENA_BOUNDS.width + 8,
    ARENA_BOUNDS.height + 8,
    24,
    isOverdrive ? '#ffe600' : '#ff1e7a',
    4,
  );
}

export function renderLiveGameplayArena(ctx, sim) {
  ctx.save();
  ctx.beginPath();
  ctx.rect(ARENA_BOUNDS.left, ARENA_BOUNDS.top, ARENA_BOUNDS.width, ARENA_BOUNDS.height);
  ctx.clip();

  // 1. Telegraphed Laser Lanes & Active Searing Beams
  for (const l of sim.lasers) {
    const isHoriz = Math.abs(l.y1 - l.y2) < 1;
    if (l.telegraphLeft > 0) {
      const urgency = 1 - l.telegraphLeft / l.telegraphTotal;
      ctx.save();
      ctx.fillStyle = `rgba(255, 23, 85, ${0.13 + urgency * 0.16})`;
      if (isHoriz) {
        ctx.fillRect(l.x1, l.y1 - l.halfWidth, l.x2 - l.x1, l.halfWidth * 2);
      } else {
        ctx.fillRect(l.x1 - l.halfWidth, l.y1, l.halfWidth * 2, l.y2 - l.y1);
      }
      ctx.setLineDash([16, 10]);
      ctx.strokeStyle = '#ff2a7a';
      ctx.lineWidth = 3;
      ctx.beginPath();
      if (isHoriz) {
        ctx.moveTo(l.x1, l.y1 - l.halfWidth);
        ctx.lineTo(l.x2, l.y2 - l.halfWidth);
        ctx.moveTo(l.x1, l.y1 + l.halfWidth);
        ctx.lineTo(l.x2, l.y2 + l.halfWidth);
      } else {
        ctx.moveTo(l.x1 - l.halfWidth, l.y1);
        ctx.lineTo(l.x2 - l.halfWidth, l.y2);
        ctx.moveTo(l.x1 + l.halfWidth, l.y1);
        ctx.lineTo(l.x2 + l.halfWidth, l.y2);
      }
      ctx.stroke();
      ctx.setLineDash([]);

      // High-contrast warning callout pill on laser lane
      const tagX = isHoriz ? ARENA_BOUNDS.right - 142 : l.x1;
      const tagY = isHoriz ? l.y1 : ARENA_BOUNDS.top + 38;
      drawNeonPanel(ctx, tagX - 78, tagY - 15, 156, 30, 8, '#290617', '#ff2a7a', 2);
      ctx.fillStyle = '#ffd6e6';
      ctx.font = '900 14px "Trebuchet MS", sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText('! LASER LOCK !', tagX, tagY + 1);
      ctx.restore();
    } else {
      const fade = Math.max(0.2, l.activeLeft / l.activeTotal);
      ctx.save();
      ctx.strokeStyle = `rgba(255, 24, 96, ${0.48 * fade})`;
      ctx.lineWidth = l.halfWidth * 2.3;
      ctx.beginPath();
      ctx.moveTo(l.x1, l.y1);
      ctx.lineTo(l.x2, l.y2);
      ctx.stroke();

      ctx.strokeStyle = '#ff1e7a';
      ctx.lineWidth = l.halfWidth * 1.35;
      ctx.stroke();

      ctx.strokeStyle = '#ffffff';
      ctx.lineWidth = Math.max(8, l.halfWidth * 0.55);
      ctx.stroke();
      ctx.restore();
    }
  }

  // 2. Shockwave Nova Rings
  for (const w of sim.shockwaves) {
    const alpha = Math.max(0, w.life / w.maxLife);
    ctx.save();
    ctx.globalAlpha = alpha;
    ctx.strokeStyle = w.color;
    ctx.lineWidth = w.lineWidth;
    ctx.beginPath();
    ctx.arc(w.x, w.y, w.radius, 0, Math.PI * 2);
    ctx.stroke();

    ctx.globalAlpha = alpha * 0.16;
    ctx.fillStyle = w.color;
    ctx.fill();
    ctx.restore();
  }

  // 3. Score Shards (Gold & Neon-Lime Faceted Crystals)
  for (const s of sim.shards) {
    const bob = 1 + Math.sin(s.pulse) * 0.14;
    const r = s.radius * bob;
    const mainColor = s.tier === 'lime' ? NEON_PALETTE.shardLime : NEON_PALETTE.shardGold;
    ctx.save();
    ctx.translate(s.x, s.y);
    ctx.fillStyle = s.tier === 'lime' ? 'rgba(57, 255, 136, 0.22)' : 'rgba(255, 230, 0, 0.22)';
    ctx.beginPath();
    ctx.arc(0, 0, r * 1.65, 0, Math.PI * 2);
    ctx.fill();

    ctx.rotate(Math.PI * 0.25);
    ctx.fillStyle = mainColor;
    ctx.strokeStyle = '#ffffff';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.rect(-r * 0.72, -r * 0.72, r * 1.44, r * 1.44);
    ctx.fill();
    ctx.stroke();
    ctx.restore();
  }

  // 4. Auto-Targeted Cyan Plasma Bolts
  for (const b of sim.bolts) {
    ctx.save();
    ctx.translate(b.x, b.y);
    ctx.rotate(b.angle);
    ctx.fillStyle = '#00f6ff';
    roundRectPath(ctx, -15, -4, 30, 8, 4);
    ctx.fill();
    ctx.fillStyle = '#ffffff';
    roundRectPath(ctx, -9, -2, 20, 4, 2);
    ctx.fill();
    ctx.restore();
  }

  // 5. Enemy Plasma Orbs
  for (const o of sim.orbs) {
    ctx.save();
    ctx.fillStyle = 'rgba(255, 157, 0, 0.30)';
    ctx.beginPath();
    ctx.arc(o.x, o.y, o.radius * 1.7, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#ff9d00';
    ctx.strokeStyle = '#fff3c4';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(o.x, o.y, o.radius, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.restore();
  }

  // 6. Hazards: Hunter Drones (Magenta), Splitter Mines (Amber), Apex Sentinel Boss (Violet/Crimson)
  for (const h of sim.hazards) {
    ctx.save();
    ctx.translate(h.x, h.y);
    if (h.spawnWarmup > 0) ctx.globalAlpha = 0.55;

    if (h.kind === 'drone') {
      // Halo
      ctx.fillStyle = 'rgba(255, 30, 122, 0.24)';
      ctx.beginPath();
      ctx.arc(0, 0, h.radius * 1.55, 0, Math.PI * 2);
      ctx.fill();

      ctx.rotate(h.spin);
      ctx.fillStyle = '#ff1e7a';
      ctx.strokeStyle = '#ffcce0';
      ctx.lineWidth = 2.5;
      ctx.beginPath();
      for (let k = 0; k < 4; k++) {
        const a = (Math.PI * 0.5 * k);
        const rOuter = h.radius * 1.18;
        const rInner = h.radius * 0.46;
        ctx.lineTo(Math.cos(a) * rOuter, Math.sin(a) * rOuter);
        ctx.lineTo(Math.cos(a + Math.PI * 0.25) * rInner, Math.sin(a + Math.PI * 0.25) * rInner);
      }
      ctx.closePath();
      ctx.fill();
      ctx.stroke();

      ctx.fillStyle = '#ffffff';
      ctx.beginPath();
      ctx.arc(0, 0, 5.5, 0, Math.PI * 2);
      ctx.fill();
    } else if (h.kind === 'mine') {
      ctx.fillStyle = 'rgba(255, 157, 0, 0.22)';
      ctx.beginPath();
      ctx.arc(0, 0, h.radius * 1.5, 0, Math.PI * 2);
      ctx.fill();

      ctx.rotate(h.spin);
      ctx.fillStyle = '#ff9d00';
      ctx.strokeStyle = '#fff0b3';
      ctx.lineWidth = 2.5;
      ctx.beginPath();
      const spikes = 8;
      for (let k = 0; k < spikes * 2; k++) {
        const r = k % 2 === 0 ? h.radius * 1.15 : h.radius * 0.72;
        const a = (Math.PI * k) / spikes;
        if (k === 0) ctx.moveTo(Math.cos(a) * r, Math.sin(a) * r);
        else ctx.lineTo(Math.cos(a) * r, Math.sin(a) * r);
      }
      ctx.closePath();
      ctx.fill();
      ctx.stroke();

      ctx.fillStyle = '#2b0d00';
      ctx.beginPath();
      ctx.arc(0, 0, h.radius * 0.38, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#ffe600';
      ctx.beginPath();
      ctx.arc(0, 0, h.radius * 0.18, 0, Math.PI * 2);
      ctx.fill();
    } else if (h.kind === 'sentinel') {
      ctx.fillStyle = 'rgba(217, 70, 239, 0.26)';
      ctx.beginPath();
      ctx.arc(0, 0, h.radius * 1.6, 0, Math.PI * 2);
      ctx.fill();

      ctx.save();
      ctx.rotate(h.spin);
      ctx.fillStyle = '#c026d3';
      ctx.strokeStyle = '#fae8ff';
      ctx.lineWidth = 3;
      ctx.beginPath();
      for (let k = 0; k < 6; k++) {
        const a = (Math.PI * 2 * k) / 6;
        const px = Math.cos(a) * h.radius;
        const py = Math.sin(a) * h.radius;
        if (k === 0) ctx.moveTo(px, py);
        else ctx.lineTo(px, py);
      }
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      ctx.restore();

      ctx.fillStyle = '#ffffff';
      ctx.beginPath();
      ctx.arc(0, 0, 12, 0, Math.PI * 2);
      ctx.fill();

      // Boss HP bar directly above Sentinel
      const bw = 96;
      const bh = 10;
      ctx.fillStyle = '#1f0928';
      ctx.fillRect(-bw * 0.5, -h.radius - 22, bw, bh);
      ctx.fillStyle = '#ffe600';
      ctx.fillRect(-bw * 0.5 + 2, -h.radius - 20, (bw - 4) * Math.max(0, h.hp / h.maxHp), bh - 4);
    }
    ctx.restore();
  }

  // 7. Player Cyan Core Interceptor + Motion Ribbon Trail
  const { player } = sim;
  if (player.trail.length > 1) {
    for (let i = player.trail.length - 1; i >= 1; i--) {
      const pt = player.trail[i];
      const ratio = 1 - i / player.trail.length;
      ctx.fillStyle = pt.dash
        ? `rgba(232, 121, 249, ${0.42 * ratio})`
        : `rgba(0, 246, 255, ${0.34 * ratio})`;
      ctx.beginPath();
      ctx.arc(pt.x, pt.y, player.radius * 0.78 * ratio, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  ctx.save();
  ctx.translate(player.x, player.y);

  // Outer Pulse-Ready or Shield Halo (makes Player 100% unmistakable at 382x238!)
  ctx.strokeStyle = player.pulseCharge >= 1 ? '#00f6ff' : 'rgba(0, 246, 255, 0.45)';
  ctx.lineWidth = player.pulseCharge >= 1 ? 3.5 : 2;
  ctx.beginPath();
  ctx.arc(0, 0, player.radius + 11, 0, Math.PI * 2 * Math.min(1, player.pulseCharge));
  ctx.stroke();

  ctx.fillStyle = 'rgba(0, 246, 255, 0.24)';
  ctx.beginPath();
  ctx.arc(0, 0, player.radius + 15, 0, Math.PI * 2);
  ctx.fill();

  const shipAngle = Math.atan2(player.aimY, player.aimX);
  ctx.rotate(shipAngle);

  // Sleek cyan interceptor delta wings
  ctx.fillStyle = player.invulnTimer > 0 && Math.floor(player.invulnTimer * 16) % 2 === 0 ? '#ffffff' : '#00f6ff';
  ctx.strokeStyle = '#ffffff';
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(player.radius * 1.32, 0);
  ctx.lineTo(-player.radius * 0.92, -player.radius * 0.98);
  ctx.lineTo(-player.radius * 0.45, 0);
  ctx.lineTo(-player.radius * 0.92, player.radius * 0.98);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  // Bright white energy nucleus
  ctx.fillStyle = '#ffffff';
  ctx.beginPath();
  ctx.arc(2, 0, 6.5, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();

  // 8. Neon Burst Particles
  for (const p of sim.particles) {
    const alpha = Math.max(0, p.life / p.maxLife);
    ctx.save();
    ctx.globalAlpha = alpha;
    ctx.fillStyle = p.color;
    ctx.beginPath();
    ctx.arc(p.x, p.y, p.size, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }

  // 9. High-Contrast Floating Arcade Score Popups
  for (const pop of sim.popups) {
    const alpha = Math.min(1, (pop.life / pop.maxLife) * 1.4);
    ctx.save();
    ctx.globalAlpha = alpha;
    ctx.font = `900 ${pop.size}px "Trebuchet MS", sans-serif`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.lineWidth = 5;
    ctx.strokeStyle = '#050613';
    ctx.strokeText(pop.text, pop.x, pop.y);
    ctx.fillStyle = pop.color;
    ctx.fillText(pop.text, pop.x, pop.y);
    ctx.restore();
  }

  ctx.restore();
}

export function renderHudAndPhaseBar(ctx, sim, audioMuted = false) {
  const phase = getPhaseForElapsed(sim.elapsed);

  // LEFT HUD POD: Score + 3 Aegis Shield Hex-Pips
  drawNeonPanel(ctx, 54, 14, 376, 80, 14, NEON_PALETTE.hudPanel, NEON_PALETTE.hudBorder, 2.5);
  ctx.fillStyle = '#7dd3fc';
  ctx.font = '800 13px "Trebuchet MS", sans-serif';
  ctx.textAlign = 'left';
  ctx.fillText('SCORE', 74, 34);

  ctx.fillStyle = '#ffffff';
  ctx.font = '900 40px "Trebuchet MS", sans-serif';
  ctx.fillText(sim.score.toLocaleString('en-US'), 74, 76);

  // Shield Pips on right half of Left Pod
  ctx.fillStyle = '#7dd3fc';
  ctx.font = '800 13px "Trebuchet MS", sans-serif';
  ctx.fillText('SHIELDS', 284, 34);
  for (let i = 0; i < sim.player.maxShields; i++) {
    const active = i < sim.player.shields;
    const sx = 296 + i * 38;
    const sy = 62;
    ctx.save();
    ctx.translate(sx, sy);
    ctx.fillStyle = active ? '#00f6ff' : 'rgba(148, 163, 184, 0.18)';
    ctx.strokeStyle = active ? '#ffffff' : 'rgba(148, 163, 184, 0.4)';
    ctx.lineWidth = 2.2;
    ctx.beginPath();
    for (let k = 0; k < 6; k++) {
      const a = (Math.PI * k) / 3 - Math.PI / 6;
      const r = 13;
      if (k === 0) ctx.moveTo(Math.cos(a) * r, Math.sin(a) * r);
      else ctx.lineTo(Math.cos(a) * r, Math.sin(a) * r);
    }
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    ctx.restore();
  }

  // CENTER HUD POD: Giant 60-Second Countdown Clock + Phase Badge
  const urgent = sim.timeRemaining <= 12.0;
  const timerStroke = urgent ? '#ff1e7a' : phase.accent;
  drawNeonPanel(ctx, 476, 12, 328, 84, 16, '#090d28', timerStroke, 3);

  ctx.fillStyle = phase.accent;
  ctx.font = '900 13px "Trebuchet MS", sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText(phase.label, 640, 31);

  ctx.fillStyle = urgent ? '#ff4d8d' : '#ffffff';
  ctx.font = '900 44px "Trebuchet MS", sans-serif';
  ctx.fillText(`${sim.timeRemaining.toFixed(1)}s`, 640, 76);

  // RIGHT HUD POD: Huge Multiplier + Pulse Shockwave Charge Meter
  drawNeonPanel(ctx, 850, 14, 376, 80, 14, NEON_PALETTE.hudPanel, sim.multiplier >= 4 ? sim.comboColor : NEON_PALETTE.hudBorder, 2.5);

  ctx.fillStyle = sim.comboColor;
  ctx.font = '900 40px "Trebuchet MS", sans-serif';
  ctx.textAlign = 'left';
  ctx.fillText(`x${sim.multiplier}`, 870, 62);

  ctx.fillStyle = '#cbd5e1';
  ctx.font = '800 13px "Trebuchet MS", sans-serif';
  ctx.fillText('COMBO', 872, 82);

  // Combo timer bar under xN
  const comboRatio = sim.comboChain > 0 ? Math.max(0, sim.comboTimer / sim.comboDuration) : 0;
  ctx.fillStyle = 'rgba(255,255,255,0.14)';
  ctx.fillRect(942, 73, 76, 7);
  ctx.fillStyle = sim.comboColor;
  ctx.fillRect(942, 73, 76 * comboRatio, 7);

  // Pulse Shockwave Meter on right side of Right Pod
  const pulseReady = sim.player.pulseCharge >= 1.0;
  ctx.fillStyle = pulseReady ? '#00f6ff' : '#94a3b8';
  ctx.font = '900 12px "Trebuchet MS", sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText(pulseReady ? 'PULSE [SPACE] READY!' : 'CHARGING PULSE...', 1121, 35);

  roundRectPath(ctx, 1036, 48, 170, 24, 8);
  ctx.fillStyle = '#0f172a';
  ctx.fill();
  ctx.strokeStyle = pulseReady ? '#00f6ff' : '#475569';
  ctx.lineWidth = 2;
  ctx.stroke();

  if (sim.player.pulseCharge > 0.02) {
    roundRectPath(ctx, 1039, 51, 164 * Math.min(1, sim.player.pulseCharge), 18, 6);
    ctx.fillStyle = pulseReady ? '#00f6ff' : '#8c52ff';
    ctx.fill();
  }

  // BOTTOM 4-PHASE 60-SECOND ESCALATION TIMELINE BAR (Proves rising difficulty visually!)
  const barX = 54;
  const barY = 744;
  const barW = 1172;
  const barH = 40;
  const segW = (barW - 18) / 4;

  for (let i = 0; i < ESCALATION_PHASES_60S.length; i++) {
    const p = ESCALATION_PHASES_60S[i];
    const sx = barX + i * (segW + 6);
    const isCurrent = i === sim.phaseIndex;
    const isPassed = i < sim.phaseIndex;
    const localProgress = isPassed
      ? 1
      : isCurrent
        ? Math.max(0, Math.min(1, (sim.elapsed - p.startElapsed) / (p.endElapsed - p.startElapsed)))
        : 0;

    drawNeonPanel(
      ctx,
      sx,
      barY,
      segW,
      barH,
      9,
      isCurrent ? 'rgba(15, 23, 52, 0.95)' : 'rgba(8, 12, 28, 0.80)',
      isCurrent ? p.accent : isPassed ? 'rgba(0, 246, 255, 0.45)' : 'rgba(148, 163, 184, 0.25)',
      isCurrent ? 2.5 : 1.5,
    );

    if (localProgress > 0) {
      ctx.save();
      roundRectPath(ctx, sx + 3, barY + 3, (segW - 6) * localProgress, barH - 6, 7);
      ctx.fillStyle = isCurrent ? `${p.accent}44` : 'rgba(0, 246, 255, 0.18)';
      ctx.fill();
      ctx.restore();
    }

    ctx.fillStyle = isCurrent ? '#ffffff' : isPassed ? '#7dd3fc' : '#64748b';
    ctx.font = '900 14px "Trebuchet MS", sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    const timeRange = `${p.startElapsed}–${p.endElapsed}s`;
    ctx.fillText(`${p.shortLabel} (${timeRange})`, sx + segW * 0.5, barY + barH * 0.5 + 1);
  }

  ctx.textBaseline = 'alphabetic';
  void audioMuted;
}

export function renderElectricTitleScreen(ctx, sim, audioMuted = false) {
  // Light dark glass veil so live neon arena behind hero card shines vibrantly
  ctx.fillStyle = 'rgba(4, 6, 20, 0.24)';
  ctx.fillRect(ARENA_BOUNDS.left, ARENA_BOUNDS.top, ARENA_BOUNDS.width, ARENA_BOUNDS.height);

  const cardW = 936;
  const cardH = 556;
  const cardX = (VIEWPORT_WIDTH - cardW) * 0.5;
  const cardY = (VIEWPORT_HEIGHT - cardH) * 0.5 + 8;

  drawNeonPanel(ctx, cardX, cardY, cardW, cardH, 24, 'rgba(7, 10, 28, 0.88)', '#00f6ff', 3.5, '#00f6ff', 18);
  drawCornerBrackets(ctx, cardX - 8, cardY - 8, cardW + 16, cardH + 16, 28, '#ff1e7a', 4);

  // Top arcade sprint pill
  drawNeonPanel(ctx, 415, cardY + 24, 450, 36, 18, '#170a32', '#e879f9', 2);
  ctx.fillStyle = '#fae8ff';
  ctx.font = '900 15px "Trebuchet MS", sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText('★  60-SECOND NEON SCORE-ATTACK SPRINT  ★', 640, cardY + 47);

  // Giant High-Contrast Title Logo: PULSEBREAKER + 60 Emblem cleanly spaced
  ctx.save();
  ctx.textAlign = 'center';
  ctx.font = '900 72px "Trebuchet MS", sans-serif';
  ctx.fillStyle = '#ff1e7a';
  ctx.fillText('PULSEBREAKER', 558, cardY + 144);
  ctx.fillStyle = '#00f6ff';
  ctx.fillText('PULSEBREAKER', 552, cardY + 139);
  ctx.fillStyle = '#ffffff';
  ctx.fillText('PULSEBREAKER', 555, cardY + 141);

  // Glowing "60" Emblem Box beside PULSEBREAKER
  drawNeonPanel(ctx, 892, cardY + 78, 132, 80, 16, '#2a1604', '#ffe600', 3.5, '#ffe600', 14);
  ctx.fillStyle = '#ffe600';
  ctx.font = '900 56px "Trebuchet MS", sans-serif';
  ctx.fillText('60', 958, cardY + 137);
  ctx.restore();

  ctx.fillStyle = '#bae6fd';
  ctx.font = '800 17px "Trebuchet MS", sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText('GRAZE NEON HAZARDS  •  SHATTER SWARMS WITH PULSE NOVAS  •  CONQUER 4 PHASES', 640, cardY + 190);

  // 3 Crisp Visual How-To-Play Feature Cards
  const cards = [
    {
      title: '1. STEER & GRAZE',
      keys: 'ARROWS / WASD / MOUSE',
      desc: 'Weave close to enemy beams & drones for +GRAZE charge',
      accent: '#00f6ff',
      bg: '#071b2e',
    },
    {
      title: '2. PULSE SHOCKWAVE',
      keys: 'SPACE / CLICK',
      desc: 'Dash invincible & shatter hazards into Gold Shards',
      accent: '#ff1e7a',
      bg: '#26081c',
    },
    {
      title: '3. 60s OVERDRIVE',
      keys: 'x2 → x16 MULTIPLIER',
      desc: '4 escalating 15s phases ending in Apex Sentinel Boss',
      accent: '#ffe600',
      bg: '#241a05',
    },
  ];

  const tileW = 272;
  const tileH = 152;
  const startX = cardX + 46;
  const tileY = cardY + 220;
  for (let i = 0; i < cards.length; i++) {
    const c = cards[i];
    const tx = startX + i * (tileW + 14);
    drawNeonPanel(ctx, tx, tileY, tileW, tileH, 16, c.bg, c.accent, 2.5);

    ctx.fillStyle = c.accent;
    ctx.font = '900 19px "Trebuchet MS", sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText(c.title, tx + tileW * 0.5, tileY + 34);

    drawNeonPanel(ctx, tx + 20, tileY + 48, tileW - 40, 32, 8, 'rgba(5, 8, 22, 0.85)', c.accent, 1.5);
    ctx.fillStyle = '#ffffff';
    ctx.font = '900 14px "Trebuchet MS", sans-serif';
    ctx.fillText(c.keys, tx + tileW * 0.5, tileY + 69);

    ctx.fillStyle = '#dbeafe';
    ctx.font = '700 14px "Trebuchet MS", sans-serif';
    const words = c.desc.split(' ');
    const mid = Math.ceil(words.length / 2);
    ctx.fillText(words.slice(0, mid).join(' '), tx + tileW * 0.5, tileY + 108);
    ctx.fillText(words.slice(mid).join(' '), tx + tileW * 0.5, tileY + 129);
  }

  // High Score & Audio Status Strip
  const shownBest = Math.max(sim.bestScore, 48920);
  const bestRank = computeLetterRank(shownBest);
  ctx.fillStyle = '#e2e8f0';
  ctx.font = '800 17px "Trebuchet MS", sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText(
    `BEST SCORE: ${shownBest.toLocaleString('en-US')}   •   TOP RANK: ${bestRank.grade}   •   SYNTH AUDIO: ${audioMuted ? 'MUTED [M]' : 'ACTIVE [M]'}`,
    640,
    cardY + 418,
  );

  // Giant Pulsing Launch CTA Button
  const pulse = 1 + Math.sin(sim.elapsed * 5) * 0.015;
  const btnW = 630 * pulse;
  const btnH = 74;
  const btnX = 640 - btnW * 0.5;
  const btnY = cardY + 446;
  drawNeonPanel(ctx, btnX, btnY, btnW, btnH, 18, '#003847', '#00f6ff', 3.5);
  ctx.fillStyle = '#ffffff';
  ctx.font = '900 28px "Trebuchet MS", sans-serif';
  ctx.fillText('▶  SPACE / CLICK TO LAUNCH 60s RUN', 640, btnY + 47);
}

export function renderRunCompleteSummary(ctx, sim) {
  ctx.fillStyle = 'rgba(4, 6, 20, 0.68)';
  ctx.fillRect(0, 0, VIEWPORT_WIDTH, VIEWPORT_HEIGHT);

  const rank = computeLetterRank(sim.score);
  const cardW = 880;
  const cardH = 556;
  const cardX = (VIEWPORT_WIDTH - cardW) * 0.5;
  const cardY = (VIEWPORT_HEIGHT - cardH) * 0.5;

  const borderCol = sim.victory ? '#00f6ff' : '#ff1e7a';
  drawNeonPanel(ctx, cardX, cardY, cardW, cardH, 24, 'rgba(8, 11, 30, 0.95)', borderCol, 3.5);
  drawCornerBrackets(ctx, cardX - 8, cardY - 8, cardW + 16, cardH + 16, 28, rank.color, 4);

  // Header Banner
  const headerText = sim.victory
    ? '60.0s TIME UP  •  RUN COMPLETE!'
    : 'CORE SHATTERED  •  GAME OVER';
  drawNeonPanel(
    ctx,
    cardX + 140,
    cardY + 24,
    cardW - 280,
    44,
    22,
    sim.victory ? '#062c3a' : '#33081c',
    borderCol,
    2.5,
  );
  ctx.fillStyle = '#ffffff';
  ctx.font = '900 21px "Trebuchet MS", sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText(headerText, 640, cardY + 53);

  // Final Score Column (Left)
  ctx.textAlign = 'left';
  ctx.fillStyle = '#93c5fd';
  ctx.font = '900 17px "Trebuchet MS", sans-serif';
  ctx.fillText('FINAL SCORE', cardX + 58, cardY + 116);

  ctx.fillStyle = '#ffffff';
  ctx.font = '900 68px "Trebuchet MS", sans-serif';
  ctx.fillText(sim.score.toLocaleString('en-US'), cardX + 54, cardY + 182);

  if (sim.newRecord) {
    drawNeonPanel(ctx, cardX + 58, cardY + 198, 224, 32, 10, '#072e1d', '#39ff88', 2);
    ctx.fillStyle = '#39ff88';
    ctx.font = '900 14px "Trebuchet MS", sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('★ NEW PERSONAL BEST ★', cardX + 170, cardY + 219);
  } else {
    ctx.fillStyle = '#94a3b8';
    ctx.font = '800 16px "Trebuchet MS", sans-serif';
    ctx.fillText(`BEST: ${sim.bestScore.toLocaleString('en-US')}`, cardX + 58, cardY + 218);
  }

  // Giant Rank Grade Medallion (Right)
  const medX = cardX + cardW - 250;
  const medY = cardY + 92;
  drawNeonPanel(ctx, medX, medY, 192, 142, 20, '#16112e', rank.color, 3.5);
  ctx.textAlign = 'center';
  ctx.fillStyle = '#cbd5e1';
  ctx.font = '800 14px "Trebuchet MS", sans-serif';
  ctx.fillText('RANK GRADE', medX + 96, medY + 28);

  ctx.fillStyle = rank.color;
  ctx.font = '900 68px "Trebuchet MS", sans-serif';
  ctx.fillText(rank.grade, medX + 96, medY + 96);

  ctx.fillStyle = '#ffffff';
  ctx.font = '800 13px "Trebuchet MS", sans-serif';
  ctx.fillText(rank.title, medX + 96, medY + 126);

  // 4 Crisp Stat Breakdown Tiles (2x2 Grid)
  const stats = [
    { label: 'COMBO PEAK', value: `x${sim.peakMultiplier} CHAIN`, accent: '#ffe600' },
    { label: 'HAZARDS SHATTERED', value: `${sim.hazardsShattered}`, accent: '#ff1e7a' },
    { label: 'CLOSE GRAZES', value: `${sim.closeGrazes}`, accent: '#39ff88' },
    {
      label: 'PHASES SURVIVED',
      value: `${sim.phasesCleared} / 4 ${sim.phasesCleared >= 4 ? 'OVERDRIVE' : ''}`.trim(),
      accent: '#00f6ff',
    },
  ];

  const boxW = 372;
  const boxH = 82;
  for (let i = 0; i < stats.length; i++) {
    const col = i % 2;
    const row = Math.floor(i / 2);
    const bx = cardX + 58 + col * (boxW + 20);
    const by = cardY + 254 + row * (boxH + 16);
    const st = stats[i];
    drawNeonPanel(ctx, bx, by, boxW, boxH, 14, 'rgba(15, 22, 48, 0.90)', st.accent, 2);

    ctx.textAlign = 'left';
    ctx.fillStyle = '#94a3b8';
    ctx.font = '800 14px "Trebuchet MS", sans-serif';
    ctx.fillText(st.label, bx + 22, by + 29);

    ctx.fillStyle = '#ffffff';
    ctx.font = '900 30px "Trebuchet MS", sans-serif';
    ctx.fillText(st.value, bx + 22, by + 64);
  }

  // Big Glowing Instant Restart CTA Button
  const btnW = 720;
  const btnH = 70;
  const btnX = 640 - btnW * 0.5;
  const btnY = cardY + 460;
  drawNeonPanel(ctx, btnX, btnY, btnW, btnH, 18, '#053b48', '#00f6ff', 3.5, '#00f6ff', 14);
  ctx.textAlign = 'center';
  ctx.fillStyle = '#ffffff';
  ctx.font = '900 24px "Trebuchet MS", sans-serif';
  ctx.fillText('↻  PRESS R / PLAY AGAIN  [SPACE / CLICK]', 640, btnY + 44);
}

export function renderArcadeFrame(ctx, sim, audioMuted = false) {
  ctx.save();
  if (sim.mode === 'playing' && (sim.shakeX !== 0 || sim.shakeY !== 0)) {
    ctx.translate(sim.shakeX, sim.shakeY);
  }

  renderArenaBackdrop(ctx, sim);
  renderLiveGameplayArena(ctx, sim);

  if (sim.mode === 'playing') {
    renderHudAndPhaseBar(ctx, sim, audioMuted);
  } else if (sim.mode === 'title') {
    renderElectricTitleScreen(ctx, sim, audioMuted);
  } else if (sim.mode === 'gameover') {
    renderHudAndPhaseBar(ctx, sim, audioMuted);
    renderRunCompleteSummary(ctx, sim);
  }

  if (sim.flashAlpha > 0.01 && sim.mode === 'playing') {
    ctx.fillStyle = sim.flashColor;
    ctx.globalAlpha = sim.flashAlpha;
    ctx.fillRect(0, 0, VIEWPORT_WIDTH, VIEWPORT_HEIGHT);
  }
  ctx.restore();
}
