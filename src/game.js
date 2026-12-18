import { LEVELS } from "./levels.js";
import { Renderer } from "./renderer.js";
import { PALETTE } from "./palette.js";
import { sfx } from "./audio.js";

const canvas = document.getElementById("gameCanvas");
const ctx = canvas.getContext("2d");
const WIDTH = canvas.width;
const HEIGHT = canvas.height;

const renderer = new Renderer(ctx, WIDTH, HEIGHT);

const keys = new Set();

function cloneLevel(index) {
  const src = LEVELS[index];
  return {
    ...src,
    cisterns: src.cisterns.map((c) => ({ ...c })),
    pumps: src.pumps.map((p) => ({ ...p })),
    platforms: src.platforms.map((pl) => ({ ...pl })),
    channels: src.channels.map((ch) => ({ ...ch })),
    icebergLanes: src.icebergLanes.map((l) => ({ ...l, timer: 1.5 + Math.random() * 2 })),
    calving: src.calving ? { ...src.calving, timer: src.calving.initialDelay } : null,
  };
}

function createSnow() {
  const snow = [];
  for (let i = 0; i < 45; i++) {
    snow.push({
      x: Math.random() * WIDTH,
      y: Math.random() * HEIGHT,
      vx: -6 - Math.random() * 8,
      vy: 12 + Math.random() * 14,
    });
  }
  return snow;
}

const state = {
  mode: "title", // title | playing | paused | level_clear | victory | gameover
  levelIndex: 0,
  level: cloneLevel(0),
  time: 0,
  score: 0,
  selectedPumpId: null,
  player: {
    x: 240,
    y: 215,
    vx: 0,
    vy: 0,
    hp: 3,
    maxHp: 3,
    dashBattery: 100,
    pumpBattery: 100,
    dashTimer: 0,
    invulnTimer: 0,
    carrying: false,
    afterimages: [],
  },
  parcels: [],
  liftingParcels: [],
  icebergs: [],
  calvingEvent: null,
  nextParcelChannel: 0,
  finalCountdown: null,
  victoryTimer: 0,
  gameOverReason: null,
  particles: [],
  snow: createSnow(),
};

function loadLevel(index, keepScore = true) {
  state.levelIndex = index;
  state.level = cloneLevel(index);
  state.selectedPumpId = state.level.pumps[0]?.id ?? null;
  state.player.x = state.level.playerStart.x;
  state.player.y = state.level.playerStart.y;
  state.player.vx = 0;
  state.player.vy = 0;
  state.player.hp = state.player.maxHp;
  state.player.dashBattery = state.level.initialDashBattery ?? 100;
  state.player.pumpBattery = state.level.initialPumpBattery ?? 100;
  state.player.dashTimer = 0;
  state.player.invulnTimer = 0;
  state.player.carrying = false;
  state.player.afterimages = [];
  state.parcels = [];
  state.liftingParcels = [];
  state.icebergs = [];
  state.calvingEvent = null;
  state.nextParcelChannel = 0;
  state.finalCountdown = null;
  state.victoryTimer = 0;
  state.gameOverReason = null;
  state.particles = [];
  if (!keepScore) state.score = 0;

  for (let i = 0; i < state.level.maxParcels; i++) {
    spawnParcel();
  }
}

function spawnParcel() {
  const channels = state.level.channels;
  if (channels.length === 0) return;
  let channelIndex = -1;
  for (let offset = 0; offset < channels.length; offset++) {
    const candidate = (state.nextParcelChannel + offset) % channels.length;
    if (!isChannelBlocked(candidate)) {
      channelIndex = candidate;
      break;
    }
  }
  if (channelIndex === -1) return;
  const ch = channels[channelIndex];
  state.nextParcelChannel = (channelIndex + 1) % channels.length;
  state.parcels.push({
    x: ch.x + 20 + Math.random() * (ch.w - 40),
    y: ch.y + 8 + Math.random() * (ch.h - 16),
    dir: ch.dir,
    channelIndex,
  });
}

function isChannelBlocked(channelIndex) {
  return (
    state.calvingEvent?.phase === "blocking" &&
    state.calvingEvent.channelIndex === channelIndex
  );
}

function isPumpAligned(pump) {
  const difference = ((pump.angle - pump.targetAngle + 6) % 4) - 2;
  return Math.abs(difference) <= (state.level.pumpAlignmentTolerance ?? 0);
}

function spawnParticles(x, y, color, count = 8) {
  for (let i = 0; i < count; i++) {
    const angle = Math.random() * Math.PI * 2;
    const speed = 20 + Math.random() * 45;
    state.particles.push({
      x,
      y,
      vx: Math.cos(angle) * speed,
      vy: Math.sin(angle) * speed,
      life: 0.35 + Math.random() * 0.25,
      size: Math.random() > 0.5 ? 2 : 1,
      color,
    });
  }
}

function getTargetPump() {
  // Prefer selected pump, otherwise nearest pump
  let pump = state.level.pumps.find((p) => p.id === state.selectedPumpId);
  if (pump) return pump;
  let best = null;
  let bestDist = Infinity;
  for (const p of state.level.pumps) {
    const d = Math.hypot(p.x - state.player.x, p.y - state.player.y);
    if (d < bestDist) {
      bestDist = d;
      best = p;
    }
  }
  return best;
}

function rotatePump(delta) {
  const pump = getTargetPump();
  if (!pump) return;
  pump.angle = (pump.angle + delta + 4) % 4;
  sfx.rotate();
  spawnParticles(pump.x, pump.y, PALETTE.warning, 4);
}

function activatePump(pump) {
  if (!pump) return;
  if (!isPumpAligned(pump)) {
    // Rotate toward alignment if not aligned yet
    pump.angle = (pump.angle + 1) % 4;
    sfx.rotate();
    return;
  }
  if (state.player.carrying && state.player.pumpBattery >= 25) {
    const dist = Math.hypot(pump.x - state.player.x, pump.y - state.player.y);
    if (dist <= 44) {
      deliverToPump(pump);
    }
  } else {
    pump.activeTimer = 0.5;
    sfx.pumpActivate();
  }
}

function deliverToPump(pump) {
  if (!state.player.carrying || state.player.pumpBattery < 25 || pump.inputAllowed === false) return;

  const route = [];
  const visited = new Set();
  let outputPump = pump;
  while (outputPump) {
    if (visited.has(outputPump.id)) return;
    visited.add(outputPump.id);
    route.push(outputPump);
    if (!outputPump.nextPumpId) break;
    outputPump = state.level.pumps.find((candidate) => candidate.id === outputPump.nextPumpId);
    if (!outputPump) return;
  }

  const cistern = state.level.cisterns.find((c) => c.id === outputPump.cisternId);
  if (!cistern || cistern.locked || cistern.filled >= cistern.required) return;

  state.player.carrying = false;
  state.player.pumpBattery = Math.max(0, state.player.pumpBattery - 25);
  pump.activeTimer = 0.8;
  sfx.pumpActivate();
  spawnParticles(pump.x, pump.y, PALETTE.pumpGlow, 10);

  state.liftingParcels.push({
    x: pump.x,
    y: pump.y - 10,
    route: [
      ...route.slice(1).map((output) => ({
        x: output.x,
        y: output.y - 10,
        pumpId: output.id,
      })),
      { x: cistern.x, y: cistern.y + 8 },
    ],
    routeIndex: 0,
    segmentProgress: 0,
    segmentStartX: pump.x,
    segmentStartY: pump.y - 10,
    cisternId: cistern.id,
  });
}

function triggerDash() {
  const p = state.player;
  if (p.dashTimer > 0 || p.dashBattery < 35) return;
  p.dashBattery -= 35;
  p.dashTimer = 0.18;
  p.invulnTimer = Math.max(p.invulnTimer, 0.22);
  sfx.dash();
  spawnParticles(p.x, p.y, PALETTE.dashGlow, 8);
}

window.addEventListener("keydown", (e) => {
  const code = e.code;
  if (["ArrowUp", "ArrowDown", "ArrowLeft", "ArrowRight", "Space"].includes(code)) {
    e.preventDefault();
  }
  keys.add(code);

  if (code === "KeyP" && (state.mode === "playing" || state.mode === "paused")) {
    state.mode = state.mode === "playing" ? "paused" : "playing";
    return;
  }

  if (code === "KeyR") {
    if (state.mode === "victory" || state.mode === "gameover") {
      loadLevel(0, false);
      state.mode = "playing";
    } else if (state.mode === "playing" || state.mode === "paused") {
      loadLevel(state.levelIndex, true);
      state.mode = "playing";
    }
    return;
  }

  if (code === "Space") {
    if (state.mode === "title") {
      loadLevel(0, false);
      state.mode = "playing";
    } else if (state.mode === "level_clear") {
      if (state.levelIndex + 1 < LEVELS.length) {
        loadLevel(state.levelIndex + 1, true);
        state.mode = "playing";
      } else {
        state.mode = "victory";
      }
    } else if (state.mode === "victory" && state.victoryTimer >= 8) {
      loadLevel(0, false);
      state.mode = "playing";
    }
    return;
  }

  if (state.mode !== "playing") return;

  if (code === "KeyE") rotatePump(1);
  if (code === "KeyQ") rotatePump(-1);
  if (code === "ShiftLeft" || code === "ShiftRight") triggerDash();
});

window.addEventListener("keyup", (e) => {
  keys.delete(e.code);
});

canvas.addEventListener("click", (e) => {
  if (state.mode === "title") {
    loadLevel(0, false);
    state.mode = "playing";
    return;
  }
  if (state.mode === "level_clear") {
    if (state.levelIndex + 1 < LEVELS.length) {
      loadLevel(state.levelIndex + 1, true);
      state.mode = "playing";
    } else {
      state.mode = "victory";
    }
    return;
  }
  if (state.mode === "victory" && state.victoryTimer >= 8) {
    loadLevel(0, false);
    state.mode = "playing";
    return;
  }
  if (state.mode !== "playing") return;

  const rect = canvas.getBoundingClientRect();
  const mx = ((e.clientX - rect.left) / rect.width) * WIDTH;
  const my = ((e.clientY - rect.top) / rect.height) * HEIGHT;

  for (const pump of state.level.pumps) {
    if (Math.hypot(mx - pump.x, my - pump.y) <= 22) {
      if (state.selectedPumpId === pump.id) {
        activatePump(pump);
      } else {
        state.selectedPumpId = pump.id;
        sfx.rotate();
      }
      return;
    }
  }
});

function update(dt) {
  state.time += dt;

  // Always animate snow
  for (const s of state.snow) {
    s.x += s.vx * dt;
    s.y += s.vy * dt;
    if (s.x < 0) s.x = WIDTH;
    if (s.y > HEIGHT) {
      s.y = 0;
      s.x = Math.random() * WIDTH;
    }
  }

  if (state.mode === "victory") {
    state.victoryTimer += dt;
    return;
  }
  if (state.mode !== "playing") return;

  const p = state.player;

  // Dual-battery recharge
  p.dashBattery = Math.min(100, p.dashBattery + (state.level.dashBatteryRecharge ?? 22) * dt);
  p.pumpBattery = Math.min(100, p.pumpBattery + (state.level.pumpBatteryRecharge ?? 16) * dt);
  if (state.finalCountdown !== null) {
    state.finalCountdown -= dt;
    if (state.finalCountdown <= 0) {
      state.finalCountdown = 0;
      state.gameOverReason = "FINAL CISTERN SEALED - COUNTDOWN EXPIRED";
      state.mode = "gameover";
      return;
    }
  }

  if (p.invulnTimer > 0) p.invulnTimer -= dt;
  if (p.dashTimer > 0) {
    p.dashTimer -= dt;
    p.afterimages.push({ x: p.x, y: p.y, alpha: 1 });
  }
  for (let i = p.afterimages.length - 1; i >= 0; i--) {
    p.afterimages[i].alpha -= dt * 5;
    if (p.afterimages[i].alpha <= 0) p.afterimages.splice(i, 1);
  }

  // Movement input
  let ix = 0;
  let iy = 0;
  if (keys.has("KeyW") || keys.has("ArrowUp")) iy -= 1;
  if (keys.has("KeyS") || keys.has("ArrowDown")) iy += 1;
  if (keys.has("KeyA") || keys.has("ArrowLeft")) ix -= 1;
  if (keys.has("KeyD") || keys.has("ArrowRight")) ix += 1;

  if (ix !== 0 && iy !== 0) {
    const inv = 1 / Math.SQRT2;
    ix *= inv;
    iy *= inv;
  }

  const speed = p.dashTimer > 0 ? 225 : 98;
  p.vx = ix * speed;
  p.vy = iy * speed;

  p.x = Math.max(16, Math.min(WIDTH - 16, p.x + p.vx * dt));
  p.y = Math.max(92, Math.min(HEIGHT - 12, p.y + p.vy * dt));

  // Collect water parcels from lower channels
  if (!p.carrying) {
    for (let i = state.parcels.length - 1; i >= 0; i--) {
      const parcel = state.parcels[i];
      if (!isChannelBlocked(parcel.channelIndex) && Math.hypot(parcel.x - p.x, parcel.y - p.y) < 16) {
        p.carrying = true;
        state.parcels.splice(i, 1);
        sfx.pickup();
        spawnParticles(p.x, p.y, PALETTE.iceLight, 6);
        setTimeout(() => {
          if (state.mode === "playing" && state.parcels.length < state.level.maxParcels) {
            spawnParcel();
          }
        }, 1200);
        break;
      }
    }
  }

  // Drift parcels in channels
  for (const parcel of state.parcels) {
    if (isChannelBlocked(parcel.channelIndex)) continue;
    const channel = state.level.channels[parcel.channelIndex] ?? state.level.channels[0];
    parcel.x += parcel.dir * 14 * dt;
    if (parcel.x < channel.x + 4) parcel.x = channel.x + channel.w - 8;
    if (parcel.x > channel.x + channel.w - 8) parcel.x = channel.x + 4;
  }

  // Auto-deliver when rig touches an aligned pump while carrying
  if (p.carrying) {
    for (const pump of state.level.pumps) {
      if (isPumpAligned(pump) && Math.hypot(pump.x - p.x, pump.y - p.y) < 24) {
        deliverToPump(pump);
        break;
      }
    }
  }

  // Update pumps
  for (const pump of state.level.pumps) {
    if (pump.activeTimer > 0) pump.activeTimer -= dt;
    if (pump.targetDrift) {
      pump.targetAngle = (pump.targetAngle + pump.targetDrift * dt + 4) % 4;
    }
  }

  // Update lifting parcels
  for (let i = state.liftingParcels.length - 1; i >= 0; i--) {
    const lp = state.liftingParcels[i];
    const waypoint = lp.route[lp.routeIndex];
    lp.segmentProgress += dt * 1.8;
    const progress = Math.min(1, lp.segmentProgress);
    lp.x = lp.segmentStartX + (waypoint.x - lp.segmentStartX) * progress;
    lp.y = lp.segmentStartY + (waypoint.y - lp.segmentStartY) * progress;
    if (lp.segmentProgress >= 1) {
      if (waypoint.pumpId) {
        const outputPump = state.level.pumps.find((pump) => pump.id === waypoint.pumpId);
        if (outputPump) {
          outputPump.activeTimer = 0.8;
          spawnParticles(outputPump.x, outputPump.y, PALETTE.pumpGlow, 6);
        }
      }
      lp.routeIndex += 1;
      lp.segmentProgress = 0;
      lp.segmentStartX = waypoint.x;
      lp.segmentStartY = waypoint.y;
    }
    if (lp.routeIndex >= lp.route.length) {
      const cistern = state.level.cisterns.find((c) => c.id === lp.cisternId);
      if (cistern && cistern.filled < cistern.required) {
        cistern.filled += 1;
        state.score += 100;
        sfx.deliver();
        spawnParticles(cistern.x, cistern.y, PALETTE.pumpGlow, 12);
        updateFinalCisternGate();
      }
      state.liftingParcels.splice(i, 1);
    }
  }

  // Check level clear
  if (state.level.cisterns.every((c) => c.filled >= c.required)) {
    state.score += 250 * state.level.id;
    sfx.levelClear();
    if (state.level.finalCistern) {
      state.victoryTimer = 0;
      state.mode = "victory";
    } else {
      state.mode = "level_clear";
    }
    return;
  }

  // Spawn & update calving icebergs
  updateCalving(dt);
  for (const lane of state.level.icebergLanes) {
    lane.timer -= dt;
    if (lane.timer <= 0) {
      lane.timer = lane.interval + Math.random() * 1.5;
      const w = lane.size === "large"
        ? 46 + Math.floor(Math.random() * 14)
        : 22 + Math.floor(Math.random() * 14);
      const h = lane.size === "large"
        ? 26 + Math.floor(Math.random() * 8)
        : 14 + Math.floor(Math.random() * 6);
      state.icebergs.push({
        x: lane.dir > 0 ? -w : WIDTH,
        y: lane.y,
        w,
        h,
        dir: lane.dir,
        speed: lane.speed,
      });
    }
  }

  for (let i = state.icebergs.length - 1; i >= 0; i--) {
    const b = state.icebergs[i];
    if (b.type === "calving") {
      const channel = state.level.channels[b.channelIndex];
      b.x = Math.max(channel.x, Math.min(channel.x + channel.w - b.w, b.x + b.dir * b.speed * dt));
    } else {
      b.x += b.dir * b.speed * dt;
    }
    if (b.type !== "calving" && (b.x < -50 || b.x > WIDTH + 50)) {
      state.icebergs.splice(i, 1);
      continue;
    }

    // Collision with player rig
    if (
      p.invulnTimer <= 0 &&
      p.x + 10 > b.x &&
      p.x - 10 < b.x + b.w &&
      p.y + 6 > b.y &&
      p.y - 6 < b.y + b.h
    ) {
      p.hp -= 1;
      p.invulnTimer = 1.1;
      p.y = Math.min(HEIGHT - 16, p.y + 18);
      sfx.hit();
      spawnParticles(p.x, p.y, PALETTE.danger, 12);
      if (p.hp <= 0) {
        state.gameOverReason = "CALVING ICEBERGS OVERWHELMED THE HULL";
        state.mode = "gameover";
        return;
      }
    }
  }

  // Update particles
  for (let i = state.particles.length - 1; i >= 0; i--) {
    const pt = state.particles[i];
    pt.x += pt.vx * dt;
    pt.y += pt.vy * dt;
    pt.life -= dt;
    if (pt.life <= 0) state.particles.splice(i, 1);
  }
}

function updateFinalCisternGate() {
  const gate = state.level.finalCistern;
  if (!gate || state.finalCountdown !== null) return;
  const prerequisitesComplete = gate.prerequisites.every((id) => {
    const cistern = state.level.cisterns.find((candidate) => candidate.id === id);
    return cistern && cistern.filled >= cistern.required;
  });
  if (!prerequisitesComplete) return;

  const finalCistern = state.level.cisterns.find((cistern) => cistern.id === gate.id);
  if (finalCistern) finalCistern.locked = false;
  state.finalCountdown = gate.countdown;
}

function updateCalving(dt) {
  const config = state.level.calving;
  if (!config) return;

  if (!state.calvingEvent) {
    config.timer -= dt;
    if (config.timer > 0) return;

    const openChannels = state.level.channels
      .map((channel, index) => index)
      .filter((index) => !isChannelBlocked(index));
    if (openChannels.length <= 1) {
      config.timer = 1;
      return;
    }

    const channelIndex = openChannels[Math.floor(Math.random() * openChannels.length)];
    state.calvingEvent = {
      phase: "warning",
      channelIndex,
      timer: config.warningDuration,
    };
    return;
  }

  const event = state.calvingEvent;
  event.timer -= dt;
  if (event.phase === "warning" && event.timer <= 0) {
    const channel = state.level.channels[event.channelIndex];
    const width = channel.w * 0.55;
    state.icebergs.push({
      type: "calving",
      channelIndex: event.channelIndex,
      x: channel.x + (channel.w - width) / 2,
      y: channel.y - 7,
      w: width,
      h: channel.h + 14,
      dir: 1,
      speed: config.driftSpeed,
    });
    event.phase = "blocking";
    event.timer = config.blockedDuration;
  } else if (event.phase === "blocking" && event.timer <= 0) {
    const icebergIndex = state.icebergs.findIndex(
      (berg) => berg.type === "calving" && berg.channelIndex === event.channelIndex,
    );
    if (icebergIndex !== -1) {
      const berg = state.icebergs[icebergIndex];
      spawnParticles(berg.x + berg.w / 2, berg.y + berg.h / 2, PALETTE.iceLight, 18);
      state.icebergs.splice(icebergIndex, 1);
    }
    state.calvingEvent = null;
    config.timer = config.interval;
  }
}

let lastTime = performance.now();
function loop(now) {
  const dt = Math.min(0.05, (now - lastTime) / 1000);
  lastTime = now;
  update(dt);
  renderer.render(state);
  requestAnimationFrame(loop);
}

requestAnimationFrame(loop);
