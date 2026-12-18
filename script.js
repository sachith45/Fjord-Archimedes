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

// --- Input Module ---
const Input = {
  held: new Set(),
  justPressed: new Set(),
  mouse: {
    x: 0,
    y: 0,
    down: false,
    justClicked: false,
  },

  isDown(code) {
    return this.held.has(code);
  },

  wasPressed(code) {
    return this.justPressed.has(code);
  },

  anyPressed(codes) {
    return codes.some((c) => this.justPressed.has(c));
  },

  endFrame() {
    this.justPressed.clear();
    this.mouse.justClicked = false;
  },
};

const PREVENT_SCROLL_KEYS = new Set(["ArrowUp", "ArrowDown", "ArrowLeft", "ArrowRight", "Space"]);

window.addEventListener("keydown", (e) => {
  if (PREVENT_SCROLL_KEYS.has(e.code)) {
    e.preventDefault();
  }
  if (!e.repeat && !Input.held.has(e.code)) {
    Input.justPressed.add(e.code);
  }
  Input.held.add(e.code);
});

window.addEventListener("keyup", (e) => {
  Input.held.delete(e.code);
});

window.addEventListener("blur", () => {
  Input.held.clear();
  Input.justPressed.clear();
  Input.mouse.down = false;
  Input.mouse.justClicked = false;
});

function updateMouseCoords(e) {
  const rect = canvas.getBoundingClientRect();
  if (rect.width === 0 || rect.height === 0) return;
  Input.mouse.x = ((e.clientX - rect.left) / rect.width) * CONFIG.resolution.width;
  Input.mouse.y = ((e.clientY - rect.top) / rect.height) * CONFIG.resolution.height;
}

canvas.addEventListener("mousemove", updateMouseCoords);
canvas.addEventListener("mousedown", (e) => {
  updateMouseCoords(e);
  Input.mouse.down = true;
  Input.mouse.justClicked = true;
});
window.addEventListener("mouseup", () => {
  Input.mouse.down = false;
});

// --- Eight-State Machine ---
const STATES = {
  TITLE: "TITLE",
  BRIEFING: "BRIEFING",
  PLAYING: "PLAYING",
  PAUSED: "PAUSED",
  LEVEL_CLEAR: "LEVEL_CLEAR",
  GAME_OVER: "GAME_OVER",
  VICTORY: "VICTORY",
  CREDITS: "CREDITS",
};

const STATE_HANDLERS = {
  [STATES.TITLE]: {
    label: "TITLE SCREEN",
    subtitle: "FJORD ARCHIMEDES — ARCTIC RIG ACTION",
    prompt: "PRESS SPACE OR CLICK TO CONTINUE",
    enter() {},
    exit() {},
    update() {
      if (Input.wasPressed("Space") || Input.mouse.justClicked) {
        setState(STATES.BRIEFING);
      }
    },
  },
  [STATES.BRIEFING]: {
    label: "MISSION BRIEFING",
    subtitle: "COLLECT WATER PARCELS • ALIGN SCREW-PUMPS • FILL CISTERNS",
    prompt: "PRESS SPACE OR ENTER TO LAUNCH",
    enter() {},
    exit() {},
    update() {
      if (Input.wasPressed("Space") || Input.wasPressed("Enter")) {
        setState(STATES.PLAYING);
      }
    },
  },
  [STATES.PLAYING]: {
    label: "PLAYING",
    subtitle: "P: PAUSE • L: LEVEL CLEAR • G: GAME OVER • V: VICTORY",
    prompt: "PRESS P TO PAUSE",
    enter() {},
    exit() {},
    update() {
      if (Input.wasPressed("KeyP")) setState(STATES.PAUSED);
      else if (Input.wasPressed("KeyL")) setState(STATES.LEVEL_CLEAR);
      else if (Input.wasPressed("KeyG")) setState(STATES.GAME_OVER);
      else if (Input.wasPressed("KeyV")) setState(STATES.VICTORY);
    },
  },
  [STATES.PAUSED]: {
    label: "PAUSED",
    subtitle: "SIMULATION SUSPENDED",
    prompt: "PRESS P TO RESUME • R TO RESTART",
    enter() {},
    exit() {},
    update() {
      if (Input.wasPressed("KeyP")) setState(STATES.PLAYING);
      else if (Input.wasPressed("KeyR")) setState(STATES.TITLE);
    },
  },
  [STATES.LEVEL_CLEAR]: {
    label: "LEVEL CLEAR",
    subtitle: "CISTERNS FILLED SUCCESSFULLY",
    prompt: "PRESS SPACE FOR NEXT SECTOR",
    enter() {},
    exit() {},
    update() {
      if (Input.wasPressed("Space")) setState(STATES.PLAYING);
    },
  },
  [STATES.GAME_OVER]: {
    label: "GAME OVER",
    subtitle: "RIG HULL SHATTERED BY CALVING ICEBERGS",
    prompt: "PRESS R TO RETRY",
    enter() {},
    exit() {},
    update() {
      if (Input.wasPressed("KeyR")) setState(STATES.PLAYING);
    },
  },
  [STATES.VICTORY]: {
    label: "VICTORY",
    subtitle: "ALL ARCTIC SECTORS RESTORED",
    prompt: "PRESS SPACE FOR CREDITS",
    enter() {},
    exit() {},
    update() {
      if (Input.wasPressed("Space")) setState(STATES.CREDITS);
    },
  },
  [STATES.CREDITS]: {
    label: "CREDITS",
    subtitle: "FJORD ARCHIMEDES • BUILT WITH HTML5 CANVAS 2D",
    prompt: "PRESS SPACE OR R TO RETURN TO TITLE",
    enter() {},
    exit() {},
    update() {
      if (Input.wasPressed("Space") || Input.wasPressed("KeyR")) {
        setState(STATES.TITLE);
      }
    },
  },
};

let currentState = STATES.TITLE;
let isTransitioning = false;

function setState(nextState) {
  if (!STATE_HANDLERS[nextState] || nextState === currentState || isTransitioning) {
    return false;
  }
  isTransitioning = true;
  STATE_HANDLERS[currentState]?.exit?.(nextState);
  const prevState = currentState;
  currentState = nextState;
  STATE_HANDLERS[currentState]?.enter?.(prevState);
  isTransitioning = false;
  return true;
}

function update(dt) {
  void dt;
  STATE_HANDLERS[currentState]?.update?.(dt);
}

function render() {
  const { width, height } = CONFIG.resolution;
  const skyGrad = ctx.createLinearGradient(0, 0, 0, height);
  skyGrad.addColorStop(0, CONFIG.palette.navy);
  skyGrad.addColorStop(1, CONFIG.palette.waterFoam);
  ctx.fillStyle = skyGrad;
  ctx.fillRect(0, 0, width, height);

  const handler = STATE_HANDLERS[currentState];
  ctx.fillStyle = "rgba(6, 16, 31, 0.72)";
  ctx.fillRect(140, 150, width - 280, 240);
  ctx.strokeStyle = CONFIG.palette.iceLight;
  ctx.lineWidth = 2;
  ctx.strokeRect(140, 150, width - 280, 240);

  ctx.textAlign = "center";
  ctx.fillStyle = CONFIG.palette.iceLight;
  ctx.font = "bold 34px monospace";
  ctx.fillText(handler.label, width / 2, 225);

  ctx.fillStyle = CONFIG.palette.snow;
  ctx.font = "16px monospace";
  ctx.fillText(handler.subtitle, width / 2, 275);

  ctx.fillStyle = CONFIG.palette.warning;
  ctx.font = "bold 16px monospace";
  ctx.fillText(handler.prompt, width / 2, 335);

  // Logical mouse coordinates readout
  ctx.textAlign = "left";
  ctx.fillStyle = CONFIG.palette.snow;
  ctx.font = "12px monospace";
  ctx.fillText(`STATE: ${currentState} | MOUSE: (${Math.round(Input.mouse.x)}, ${Math.round(Input.mouse.y)})`, 16, 26);
}

let lastTime = performance.now();
function loop(now) {
  const dt = Math.min(0.05, (now - lastTime) / 1000);
  lastTime = now;

  update(dt);
  render();
  Input.endFrame();

  requestAnimationFrame(loop);
}

requestAnimationFrame(loop);
