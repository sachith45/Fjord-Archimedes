export const CONFIG = {
  resolution: {
    width: 960,
    height: 540,
  },
  palette: {
    abyss: "#06101f",
    navy: "#081326",
    deepWater: "#0d223f",
    midWater: "#13355c",
    channelWater: "#1b4b72",
    waterFoam: "#48b5d6",
    iceShadow: "#2b6a94",
    iceMid: "#48b5d6",
    iceLight: "#8ce8ff",
    snow: "#eef8ff",
    mountainDark: "#10233d",
    mountainMid: "#1b3a61",
    mountainSnow: "#cbeeff",
    brassDark: "#6e4520",
    brassMid: "#b57a36",
    brassLight: "#e6b86a",
    dashGlow: "#52f7ff",
    pumpGlow: "#7dffb3",
    danger: "#ff5e6c",
    warning: "#ffd166",
  },
  speeds: {
    rigMove: 98,
    rigDash: 225,
    dashDuration: 0.18,
    dashInvuln: 0.22,
    parcelDrift: 14,
    parcelLift: 1.8,
  },
  battery: {
    max: 100,
    dashCost: 35,
    dashRechargeRate: 22,
    pumpCost: 25,
    pumpRechargeRate: 16,
    lowThreshold: 20,
  },
  pump: {
    selectRadius: 22,
    deliverRadius: 44,
    autoDeliverRadius: 24,
    directions: 4,
    activeGlowDuration: 0.8,
  },
  keys: {
    up: ["KeyW", "ArrowUp"],
    down: ["KeyS", "ArrowDown"],
    left: ["KeyA", "ArrowLeft"],
    right: ["KeyD", "ArrowRight"],
    rotateCW: ["KeyE"],
    rotateCCW: ["KeyQ"],
    dash: ["ShiftLeft", "ShiftRight"],
    pause: ["KeyP"],
    restart: ["KeyR"],
    confirm: ["Space"],
  },
};

const canvas = document.getElementById("gameCanvas");
const ctx = canvas.getContext("2d");

function resizeCanvas() {
  const dpr = Math.min(window.devicePixelRatio || 1, 2);
  const targetRatio = CONFIG.resolution.width / CONFIG.resolution.height;
  const maxW = window.innerWidth * 0.92;
  const maxH = window.innerHeight * 0.82;

  let displayW = maxW;
  let displayH = displayW / targetRatio;
  if (displayH > maxH) {
    displayH = maxH;
    displayW = displayH * targetRatio;
  }

  canvas.style.width = `${Math.floor(displayW)}px`;
  canvas.style.height = `${Math.floor(displayH)}px`;
  canvas.width = Math.floor(CONFIG.resolution.width * dpr);
  canvas.height = Math.floor(CONFIG.resolution.height * dpr);

  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  ctx.imageSmoothingEnabled = false;
}

window.addEventListener("resize", resizeCanvas);
resizeCanvas();

function update(dt) {
  // Game state update (dt clamped to max 0.05s)
  void dt;
}

function render() {
  const { width, height } = CONFIG.resolution;
  const skyGrad = ctx.createLinearGradient(0, 0, 0, height);
  skyGrad.addColorStop(0, CONFIG.palette.navy);
  skyGrad.addColorStop(1, CONFIG.palette.waterFoam);
  ctx.fillStyle = skyGrad;
  ctx.fillRect(0, 0, width, height);
}

let lastTime = performance.now();
function loop(now) {
  const dt = Math.min(0.05, (now - lastTime) / 1000);
  lastTime = now;

  update(dt);
  render();

  requestAnimationFrame(loop);
}

requestAnimationFrame(loop);
