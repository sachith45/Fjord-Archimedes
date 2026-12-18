import { PALETTE } from "./palette.js";

function pumpIsAligned(pump, tolerance) {
  const difference = ((pump.angle - pump.targetAngle + 6) % 4) - 2;
  return Math.abs(difference) <= tolerance;
}

export class Renderer {
  constructor(ctx, width, height) {
    this.ctx = ctx;
    this.w = width;
    this.h = height;
    this.ctx.imageSmoothingEnabled = false;
  }

  render(state) {
    const ctx = this.ctx;
    ctx.clearRect(0, 0, this.w, this.h);

    this.drawSkyAndMountains(state.time);
    this.drawWater(state.time, state.level.channels, state.calvingEvent);
    this.drawCisternPipes(state);
    this.drawPlatforms(state.level.platforms);
    this.drawCisterns(state.level.cisterns, state.time);
    this.drawPumps(state);
    this.drawParcels(state.parcels, state.time);
    this.drawLiftingParcels(state.liftingParcels);
    this.drawIcebergs(state.icebergs, state.time);
    this.drawCalvingEvent(state.calvingEvent, state.level.channels, state.time);
    this.drawPlayer(state.player, state.time);
    this.drawParticles(state.particles);
    this.drawSnow(state.snow);
    if (state.mode === "victory" && state.victoryTimer < 8) {
      this.drawVictoryAnimation(state);
    }
    this.drawHUD(state);

    if (state.mode === "title") {
      this.drawOverlay("FJORD ARCHIMEDES", "PILOT THE GLACIER RIG • LIFT WATER TO CISTERNS", "PRESS SPACE OR CLICK TO LAUNCH");
    } else if (state.mode === "paused") {
      this.drawOverlay("PAUSED", "PRESS P TO RESUME", "R TO RESTART LEVEL");
    } else if (state.mode === "level_clear") {
      this.drawOverlay("CISTERNS FILLED!", `SECTOR ${state.level.id}: ${state.level.name} COMPLETE`, "PRESS SPACE OR CLICK FOR NEXT SECTOR");
    } else if (state.mode === "victory") {
      if (state.victoryTimer >= 8) {
        this.drawFinalScoreScreen(state);
      }
    } else if (state.mode === "gameover") {
      this.drawOverlay("RIG SHATTERED", state.gameOverReason ?? "CALVING ICEBERGS OVERWHELMED THE HULL", "PRESS R TO RESTART");
    }
  }

  drawSkyAndMountains(time) {
    const ctx = this.ctx;
    // Deep Arctic sky
    ctx.fillStyle = PALETTE.abyss;
    ctx.fillRect(0, 0, this.w, 60);

    // Subtle aurora band
    for (let x = 0; x < this.w; x += 4) {
      const wave = Math.sin(x * 0.03 + time * 0.9) * 4;
      ctx.fillStyle = "rgba(72, 181, 214, 0.14)";
      ctx.fillRect(x, Math.round(14 + wave), 4, 10);
      ctx.fillStyle = "rgba(125, 255, 179, 0.08)";
      ctx.fillRect(x, Math.round(18 + wave), 4, 5);
    }

    // Distant snow-covered mountains
    const peaks = [
      [0, 56, 45, 20, 95, 56],
      [70, 56, 125, 14, 185, 56],
      [155, 56, 220, 22, 285, 56],
      [255, 56, 315, 12, 380, 56],
      [350, 56, 420, 18, 480, 56],
    ];

    for (const [x1, y1, px, py, x2, y2] of peaks) {
      ctx.fillStyle = PALETTE.mountainDark;
      ctx.beginPath();
      ctx.moveTo(x1, y1);
      ctx.lineTo(px, py);
      ctx.lineTo(x2, y2);
      ctx.closePath();
      ctx.fill();

      // Snow cap
      ctx.fillStyle = PALETTE.mountainSnow;
      ctx.beginPath();
      ctx.moveTo(px, py);
      ctx.lineTo(px - 12, py + 12);
      ctx.lineTo(px + 2, py + 9);
      ctx.lineTo(px + 13, py + 13);
      ctx.closePath();
      ctx.fill();
    }

    // Upper glacier shelf
    ctx.fillStyle = PALETTE.iceShadow;
    ctx.fillRect(0, 54, this.w, 28);
    ctx.fillStyle = PALETTE.iceMid;
    ctx.fillRect(0, 54, this.w, 4);
    ctx.fillStyle = PALETTE.snow;
    ctx.fillRect(0, 52, this.w, 3);
  }

  drawWater(time, channels, calvingEvent) {
    const ctx = this.ctx;
    // Main fjord water
    ctx.fillStyle = PALETTE.deepWater;
    ctx.fillRect(0, 82, this.w, this.h - 82);

    // Subtle horizontal water ripples
    ctx.fillStyle = PALETTE.midWater;
    for (let y = 90; y < this.h; y += 14) {
      const offset = Math.floor((time * 12 + y * 3) % 32);
      for (let x = -offset; x < this.w; x += 32) {
        ctx.fillRect(x, y, 14, 2);
      }
    }

    // Lower water channels
    for (let index = 0; index < channels.length; index++) {
      const ch = channels[index];
      const blocked = calvingEvent?.phase === "blocking" && calvingEvent.channelIndex === index;
      ctx.fillStyle = blocked ? PALETTE.deepWater : PALETTE.channelWater;
      ctx.fillRect(ch.x, ch.y, ch.w, ch.h);

      // Channel borders
      ctx.fillStyle = PALETTE.iceShadow;
      ctx.fillRect(ch.x, ch.y - 2, ch.w, 2);
      ctx.fillRect(ch.x, ch.y + ch.h, ch.w, 2);

      // Animated current chevrons
      if (blocked) {
        ctx.fillStyle = PALETTE.danger;
        ctx.font = "bold 7px monospace";
        ctx.textAlign = "center";
        ctx.fillText("ROUTE BLOCKED", ch.x + ch.w / 2, ch.y + ch.h - 5);
        continue;
      }

      ctx.fillStyle = PALETTE.waterFoam;
      const speed = ch.dir * 26;
      for (let x = ch.x + 12; x < ch.x + ch.w - 12; x += 36) {
        const cx = ch.x + (((x - ch.x + time * speed) % ch.w + ch.w) % ch.w);
        const cy = ch.y + Math.floor(ch.h / 2);
        ctx.fillRect(Math.floor(cx), cy - 2, 2, 2);
        ctx.fillRect(Math.floor(cx + ch.dir * 2), cy, 2, 2);
        ctx.fillRect(Math.floor(cx), cy + 2, 2, 2);
      }
    }
  }

  drawPlatforms(platforms) {
    const ctx = this.ctx;
    for (const p of platforms) {
      // Underwater shadow
      ctx.fillStyle = PALETTE.abyss;
      ctx.fillRect(p.x + 2, p.y + p.h, p.w - 4, 4);

      // Ice block body
      ctx.fillStyle = PALETTE.iceShadow;
      ctx.fillRect(p.x, p.y, p.w, p.h);
      ctx.fillStyle = PALETTE.iceMid;
      ctx.fillRect(p.x + 2, p.y + 2, p.w - 4, p.h - 6);
      // Snow cap
      ctx.fillStyle = PALETTE.snow;
      ctx.fillRect(p.x, p.y, p.w, 4);
    }
  }

  drawCisternPipes(state) {
    const ctx = this.ctx;
    for (const pump of state.level.pumps) {
      const aligned = pumpIsAligned(pump, state.level.pumpAlignmentTolerance ?? 0);
      const nextPump = pump.nextPumpId
        ? state.level.pumps.find((candidate) => candidate.id === pump.nextPumpId)
        : null;
      const cistern = nextPump
        ? null
        : state.level.cisterns.find((candidate) => candidate.id === pump.cisternId);
      if (!nextPump && !cistern) continue;

      ctx.strokeStyle = pump.activeTimer > 0
        ? PALETTE.pumpGlow
        : aligned ? PALETTE.iceLight : PALETTE.iceShadow;
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.moveTo(pump.x, pump.y - 12);
      if (nextPump) {
        ctx.lineTo(nextPump.x, nextPump.y - 12);
      } else {
        ctx.lineTo(pump.x, cistern.y + 16);
        ctx.lineTo(cistern.x, cistern.y + 16);
      }
      ctx.stroke();
    }
  }

  drawCisterns(cisterns, time) {
    const ctx = this.ctx;
    for (const c of cisterns) {
      const x = c.x - 18;
      const y = c.y - 14;
      // Structure frame
      ctx.fillStyle = c.locked ? PALETTE.abyss : PALETTE.navy;
      ctx.fillRect(x, y, 36, 26);
      ctx.fillStyle = c.locked ? PALETTE.navy : PALETTE.brassDark;
      ctx.fillRect(x + 2, y + 2, 32, 22);
      ctx.fillStyle = c.locked ? PALETTE.iceShadow : PALETTE.brassMid;
      ctx.fillRect(x + 2, y + 2, 32, 3);

      // Water fill gauge
      const ratio = Math.min(1, c.filled / c.required);
      const fillH = Math.floor(16 * ratio);
      ctx.fillStyle = PALETTE.deepWater;
      ctx.fillRect(x + 6, y + 6, 24, 16);
      if (fillH > 0) {
        ctx.fillStyle = ratio >= 1 ? PALETTE.pumpGlow : PALETTE.iceLight;
        ctx.fillRect(x + 6, y + 22 - fillH, 24, fillH);
      }

      // Label
      ctx.fillStyle = c.locked ? PALETTE.iceShadow : PALETTE.snow;
      ctx.font = "bold 8px monospace";
      ctx.textAlign = "center";
      ctx.fillText(c.locked ? "LOCK" : `${c.filled}/${c.required}`, c.x, y - 3);

      if (ratio >= 1 && Math.floor(time * 4) % 2 === 0) {
        ctx.fillStyle = PALETTE.pumpGlow;
        ctx.fillRect(c.x - 2, y - 11, 4, 4);
      }
    }
  }

  drawPumps(state) {
    const ctx = this.ctx;
    for (const pump of state.level.pumps) {
      const isSelected = state.selectedPumpId === pump.id;
      const aligned = pumpIsAligned(pump, state.level.pumpAlignmentTolerance ?? 0);

      // Selection reticle
      if (isSelected) {
        ctx.strokeStyle = PALETTE.warning;
        ctx.lineWidth = 1;
        ctx.strokeRect(pump.x - 16, pump.y - 16, 32, 32);
      }

      // Pump housing
      ctx.fillStyle = PALETTE.brassDark;
      ctx.fillRect(pump.x - 10, pump.y - 10, 20, 20);
      ctx.fillStyle = aligned ? PALETTE.pumpGlow : PALETTE.brassMid;
      ctx.fillRect(pump.x - 8, pump.y - 8, 16, 16);

      // Rotating Archimedes screw-blade visual
      ctx.save();
      ctx.translate(pump.x, pump.y);
      ctx.rotate((pump.angle * Math.PI) / 2);

      // Screw shaft
      ctx.fillStyle = PALETTE.navy;
      ctx.fillRect(-3, -11, 6, 22);

      // Helical threads
      const phase = Math.floor((state.time * (pump.activeTimer > 0 ? 14 : 4)) % 6);
      ctx.fillStyle = aligned ? PALETTE.snow : PALETTE.brassLight;
      for (let ty = -9 + phase; ty <= 7; ty += 6) {
        ctx.fillRect(-6, ty, 12, 2);
      }

      // Direction arrow (points UP in local space)
      ctx.fillStyle = aligned ? PALETTE.pumpGlow : PALETTE.warning;
      ctx.fillRect(-2, -14, 4, 3);
      ctx.fillRect(-4, -12, 8, 2);
      ctx.restore();
    }
  }

  drawParcels(parcels, time) {
    const ctx = this.ctx;
    for (const p of parcels) {
      const bob = Math.round(Math.sin(time * 4 + p.x * 0.1) * 1.5);
      ctx.fillStyle = PALETTE.iceLight;
      ctx.fillRect(Math.round(p.x) - 5, Math.round(p.y) - 5 + bob, 10, 10);
      ctx.fillStyle = PALETTE.snow;
      ctx.fillRect(Math.round(p.x) - 3, Math.round(p.y) - 3 + bob, 4, 4);
    }
  }

  drawLiftingParcels(lifting) {
    const ctx = this.ctx;
    for (const lp of lifting) {
      ctx.fillStyle = PALETTE.pumpGlow;
      ctx.fillRect(Math.round(lp.x) - 4, Math.round(lp.y) - 4, 8, 8);
      ctx.fillStyle = PALETTE.snow;
      ctx.fillRect(Math.round(lp.x) - 2, Math.round(lp.y) - 2, 4, 4);
    }
  }

  drawIcebergs(icebergs, time) {
    const ctx = this.ctx;
    for (const berg of icebergs) {
      const x = Math.round(berg.x);
      const y = Math.round(berg.y);
      const w = berg.w;
      const h = berg.h;

      // Wake ripple
      ctx.fillStyle = "rgba(140, 232, 255, 0.25)";
      const wakeX = berg.dir > 0 ? x - 6 : x + w;
      ctx.fillRect(wakeX, y + h - 4, 6, 3);

      // Iceberg body
      ctx.fillStyle = PALETTE.iceShadow;
      ctx.fillRect(x, y + 4, w, h - 4);
      ctx.fillStyle = PALETTE.iceMid;
      ctx.fillRect(x + 2, y + 2, w - 4, h - 6);
      ctx.fillStyle = PALETTE.snow;
      ctx.fillRect(x + 4, y, w - 8, 5);

      // Jagged top
      ctx.fillStyle = PALETTE.snow;
      ctx.fillRect(x + Math.floor(w * 0.3), y - 3, 6, 3);

      // Danger glint
      if (Math.floor(time * 3) % 2 === 0) {
        ctx.fillStyle = PALETTE.danger;
        ctx.fillRect(x + Math.floor(w / 2) - 1, y + Math.floor(h / 2), 2, 2);
      }

    }
  }

  drawCalvingEvent(event, channels, time) {
    if (!event || event.phase !== "warning") return;
    const ch = channels[event.channelIndex];
    if (!ch) return;

    const ctx = this.ctx;
    const centerX = ch.x + ch.w / 2;
    const centerY = ch.y + ch.h / 2;
    const flash = Math.floor(time * 8) % 2 === 0;
    ctx.strokeStyle = flash ? PALETTE.snow : PALETTE.danger;
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(centerX - 18, centerY - 5);
    ctx.lineTo(centerX - 5, centerY + 2);
    ctx.lineTo(centerX + 2, centerY - 6);
    ctx.lineTo(centerX + 8, centerY + 5);
    ctx.lineTo(centerX + 20, centerY - 2);
    ctx.stroke();
    ctx.fillStyle = PALETTE.warning;
    ctx.font = "bold 7px monospace";
    ctx.textAlign = "center";
    ctx.fillText("ICE CRACK - REROUTE", centerX, ch.y - 4);
  }

  drawPlayer(player, time) {
    const ctx = this.ctx;
    // Dash afterimages
    for (const ghost of player.afterimages) {
      ctx.fillStyle = `rgba(82, 247, 255, ${ghost.alpha * 0.45})`;
      ctx.fillRect(Math.round(ghost.x) - 10, Math.round(ghost.y) - 8, 20, 16);
    }

    if (player.invulnTimer > 0 && Math.floor(time * 16) % 2 === 0) {
      return;
    }

    const px = Math.round(player.x);
    const py = Math.round(player.y);

    // Floating glacier-floe rig base
    ctx.fillStyle = PALETTE.iceShadow;
    ctx.fillRect(px - 12, py - 6, 24, 14);
    ctx.fillStyle = PALETTE.iceLight;
    ctx.fillRect(px - 10, py - 8, 20, 12);
    ctx.fillStyle = PALETTE.snow;
    ctx.fillRect(px - 10, py - 8, 20, 3);

    // Rig cabin & mini-screw
    ctx.fillStyle = PALETTE.brassDark;
    ctx.fillRect(px - 5, py - 5, 10, 8);
    ctx.fillStyle = PALETTE.brassLight;
    ctx.fillRect(px - 3, py - 4, 6, 4);

    // Dual-battery glow indicators on rig
    ctx.fillStyle = player.dashBattery > 20 ? PALETTE.dashGlow : PALETTE.danger;
    ctx.fillRect(px - 9, py - 2, 3, 4);
    ctx.fillStyle = player.pumpBattery > 20 ? PALETTE.pumpGlow : PALETTE.danger;
    ctx.fillRect(px + 6, py - 2, 3, 4);

    // Carried water parcel
    if (player.carrying) {
      ctx.fillStyle = PALETTE.iceLight;
      ctx.fillRect(px - 4, py - 15, 8, 7);
      ctx.fillStyle = PALETTE.snow;
      ctx.fillRect(px - 2, py - 13, 3, 3);
    }
  }

  drawParticles(particles) {
    const ctx = this.ctx;
    for (const p of particles) {
      ctx.fillStyle = p.color;
      ctx.fillRect(Math.round(p.x), Math.round(p.y), p.size, p.size);
    }
  }

  drawSnow(snow) {
    const ctx = this.ctx;
    ctx.fillStyle = "rgba(238, 248, 255, 0.55)";
    for (const s of snow) {
      ctx.fillRect(Math.round(s.x), Math.round(s.y), 1, 1);
    }
  }

  drawHUD(state) {
    const ctx = this.ctx;
    // Top HUD bar
    ctx.fillStyle = "rgba(6, 16, 31, 0.78)";
    ctx.fillRect(0, 0, this.w, 24);
    ctx.fillStyle = PALETTE.iceShadow;
    ctx.fillRect(0, 24, this.w, 1);

    // Level & Hull
    ctx.fillStyle = PALETTE.snow;
    ctx.font = "bold 8px monospace";
    ctx.textAlign = "left";
    ctx.fillText(`SEC ${state.level.id}: ${state.level.name}`, 8, 10);

    // Hull pips
    ctx.fillStyle = PALETTE.iceLight;
    ctx.fillText("HULL", 8, 20);
    for (let i = 0; i < state.player.maxHp; i++) {
      ctx.fillStyle = i < state.player.hp ? PALETTE.iceLight : PALETTE.navy;
      ctx.fillRect(34 + i * 10, 14, 8, 6);
    }

    // Dual-Battery System (Top Right)
    // Dash Battery
    ctx.textAlign = "right";
    ctx.fillStyle = PALETTE.dashGlow;
    ctx.fillText("DASH", 406, 10);
    ctx.fillStyle = PALETTE.navy;
    ctx.fillRect(410, 4, 62, 7);
    ctx.fillStyle = state.player.dashBattery > 20 ? PALETTE.dashGlow : PALETTE.danger;
    ctx.fillRect(411, 5, Math.floor(60 * (state.player.dashBattery / 100)), 5);

    // Pump Battery
    ctx.fillStyle = PALETTE.pumpGlow;
    ctx.fillText("PUMP", 406, 20);
    ctx.fillStyle = PALETTE.navy;
    ctx.fillRect(410, 14, 62, 7);
    ctx.fillStyle = state.player.pumpBattery > 20 ? PALETTE.pumpGlow : PALETTE.danger;
    ctx.fillRect(411, 15, Math.floor(60 * (state.player.pumpBattery / 100)), 5);

    // Score center
    ctx.textAlign = "center";
    ctx.fillStyle = PALETTE.warning;
    ctx.fillText(`SCORE ${state.score}`, 240, 15);

    if (state.finalCountdown !== null) {
      ctx.fillStyle = state.finalCountdown < 12 ? PALETTE.danger : PALETTE.warning;
      ctx.textAlign = "center";
      ctx.fillText(`FINAL CISTERN ${Math.ceil(state.finalCountdown)}s`, 240, 35);
    }
  }

  drawVictoryAnimation(state) {
    const ctx = this.ctx;
    const time = state.victoryTimer;
    const fade = Math.max(0, 1 - time / 8);
    const aurora = ctx.createLinearGradient(0, 0, this.w, 60);
    aurora.addColorStop(0, `rgba(82, 247, 255, ${0.08 + fade * 0.24})`);
    aurora.addColorStop(0.5, `rgba(125, 255, 179, ${0.14 + fade * 0.3})`);
    aurora.addColorStop(1, `rgba(82, 247, 255, ${0.08 + fade * 0.24})`);
    ctx.fillStyle = aurora;
    ctx.fillRect(0, 0, this.w, 62);

    for (const [burstTime, centerX, centerY, color] of [
      [0.4, 82, 100, PALETTE.iceLight],
      [1.7, 240, 84, PALETTE.warning],
      [3.1, 396, 104, PALETTE.pumpGlow],
      [4.6, 160, 115, PALETTE.dashGlow],
      [5.8, 320, 95, PALETTE.warning],
    ]) {
      const age = time - burstTime;
      if (age < 0 || age > 1.4) continue;
      const radius = 4 + age * 28;
      const alpha = 1 - age / 1.4;
      ctx.globalAlpha = alpha;
      ctx.strokeStyle = color;
      ctx.lineWidth = 1;
      for (let ray = 0; ray < 14; ray++) {
        const angle = (ray / 14) * Math.PI * 2;
        const inner = radius * 0.45;
        ctx.beginPath();
        ctx.moveTo(centerX + Math.cos(angle) * inner, centerY + Math.sin(angle) * inner);
        ctx.lineTo(centerX + Math.cos(angle) * radius, centerY + Math.sin(angle) * radius);
        ctx.stroke();
      }
    }
    ctx.globalAlpha = 1;

    const cistern = state.level.cisterns.find(
      (candidate) => candidate.id === state.level.finalCistern?.id,
    );
    if (cistern) {
      const rimY = cistern.y - 14;
      ctx.fillStyle = "rgba(72, 181, 214, 0.85)";
      ctx.fillRect(cistern.x - 2, 20, 4, Math.max(0, rimY - 20));
      ctx.fillRect(cistern.x - 10, 20, 3, Math.max(0, rimY - 20));
      ctx.fillRect(cistern.x + 7, 20, 3, Math.max(0, rimY - 20));
      for (let drop = 0; drop < 5; drop++) {
        const dropY = 20 + ((time * 58 + drop * 9) % Math.max(1, rimY - 20));
        const dropX = cistern.x + ((drop % 3) - 1) * 7;
        ctx.fillStyle = drop % 2 ? PALETTE.iceLight : PALETTE.snow;
        ctx.fillRect(Math.round(dropX), Math.round(dropY), 3, 5);
      }
      ctx.fillStyle = PALETTE.iceLight;
      ctx.fillRect(cistern.x - 14, rimY - 2, 28, 2);
    }

    ctx.fillStyle = "rgba(6, 16, 31, 0.42)";
    ctx.fillRect(0, 0, this.w, this.h);
    ctx.textAlign = "center";
    ctx.fillStyle = PALETTE.iceLight;
    ctx.font = "bold 19px monospace";
    ctx.fillText("FJORD RESTORED!", this.w / 2, 172);
    ctx.fillStyle = PALETTE.snow;
    ctx.font = "9px monospace";
    ctx.fillText("THE FINAL CISTERN OVERFLOWS", this.w / 2, 190);
  }

  drawFinalScoreScreen(state) {
    const ctx = this.ctx;
    ctx.fillStyle = "rgba(6, 16, 31, 0.88)";
    ctx.fillRect(0, 0, this.w, this.h);

    const rank = state.score >= 11000
      ? "ARCHIMEDES LEGEND"
      : state.score >= 9000
        ? "MASTER ENGINEER"
        : state.score >= 7000
          ? "FJORD SAVIOR"
          : "GLACIER SURVIVOR";
    ctx.textAlign = "center";
    ctx.fillStyle = PALETTE.iceLight;
    ctx.font = "bold 18px monospace";
    ctx.fillText("FINAL VICTORY", this.w / 2, 70);
    ctx.fillStyle = PALETTE.warning;
    ctx.font = "bold 12px monospace";
    ctx.fillText(rank, this.w / 2, 108);
    ctx.fillStyle = PALETTE.snow;
    ctx.font = "10px monospace";
    ctx.fillText(`TOTAL SCORE  ${state.score}`, this.w / 2, 135);

    ctx.fillStyle = PALETTE.iceShadow;
    ctx.fillRect(this.w / 2 - 68, 166, 136, 30);
    ctx.strokeStyle = PALETTE.iceLight;
    ctx.strokeRect(this.w / 2 - 68, 166, 136, 30);
    ctx.fillStyle = PALETTE.snow;
    ctx.font = "bold 11px monospace";
    ctx.fillText("PLAY AGAIN", this.w / 2, 185);
    ctx.fillStyle = PALETTE.iceLight;
    ctx.font = "8px monospace";
    ctx.fillText("PRESS SPACE OR CLICK", this.w / 2, 218);
  }

  drawOverlay(title, subtitle, prompt) {
    const ctx = this.ctx;
    ctx.fillStyle = "rgba(6, 16, 31, 0.78)";
    ctx.fillRect(0, 0, this.w, this.h);

    ctx.textAlign = "center";
    ctx.fillStyle = PALETTE.iceLight;
    ctx.font = "bold 20px monospace";
    ctx.fillText(title, this.w / 2, this.h / 2 - 20);

    ctx.fillStyle = PALETTE.snow;
    ctx.font = "9px monospace";
    ctx.fillText(subtitle, this.w / 2, this.h / 2 + 4);

    ctx.fillStyle = PALETTE.warning;
    ctx.font = "bold 9px monospace";
    ctx.fillText(prompt, this.w / 2, this.h / 2 + 28);
  }
}
