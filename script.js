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
  LEVEL_SELECT: "LEVEL_SELECT",
  HOW_TO_PLAY: "HOW_TO_PLAY",
  BRIEFING: "BRIEFING",
  PLAYING: "PLAYING",
  PAUSED: "PAUSED",
  LEVEL_CLEAR: "LEVEL_CLEAR",
  GAME_OVER: "GAME_OVER",
};

const LEVEL_DATA = [
  {
    id: 1,
    name: "FROZEN INLET",
    objective: "Collect 4 water parcels from the lower channel and lift them to the upper cistern.",
    hazards: "Gentle calving icebergs drift across the mid-channel.",
    unlocked: true,
  },
  {
    id: 2,
    name: "GLACIER LOCK",
    objective: "Fill 2 upper cisterns (6 parcels total) using 3 Archimedes screw-pumps.",
    hazards: "Faster dual-lane icebergs and tighter glacier platforms.",
    unlocked: false,
  },
  {
    id: 3,
    name: "ABYSSAL CALVING",
    objective: "Deliver 9 water parcels across 3 cisterns before your hull shatters.",
    hazards: "Heavy multi-lane iceberg drift; manage Dash & Pump batteries carefully.",
    unlocked: false,
  },
  {
    id: 4,
    name: "POLAR VORTEX",
    objective: "Navigate shifting currents and align 4 chained screw-pumps.",
    hazards: "High-speed bergs and rapid battery drain in deep water.",
    unlocked: false,
  },
  {
    id: 5,
    name: "ARCHIMEDES PEAK",
    objective: "Restore the grand summit cistern under relentless calving.",
    hazards: "Dense iceberg waves and narrow floe passages.",
    unlocked: false,
  },
  {
    id: 3,
    name: "ABYSSAL CALVING",
    floe: { x: 480, y: 455 },
    pumps: [
      { id: "p1", x: 140, y: 310, tiltAngle: Math.PI / 2, direction: 1, active: true, cisternId: "c1" },
      { id: "p2", x: 370, y: 310, tiltAngle: -Math.PI / 2, direction: -1, active: true, cisternId: "c2" },
      { id: "p3", x: 590, y: 310, tiltAngle: Math.PI, direction: 1, active: true, cisternId: "c3" },
      { id: "p4", x: 820, y: 310, tiltAngle: Math.PI / 2, direction: -1, active: true, cisternId: "c4" },
    ],
    cisterns: [
      { id: "c1", x: 140, y: 195, required: 2, filled: 0 },
      { id: "c2", x: 370, y: 195, required: 2, filled: 0 },
      { id: "c3", x: 590, y: 195, required: 2, filled: 0 },
      { id: "c4", x: 820, y: 195, required: 2, filled: 0 },
    ],
    parcels: [
      { x: 140, y: 455 },
      { x: 380, y: 455 },
      { x: 580, y: 455 },
      { x: 820, y: 455 },
    ],
    rechargeStations: [
      { id: "rs1", x: 255, y: 455 },
      { id: "rs2", x: 705, y: 455 },
    ],
    icebergs: [
      { x: 260, y: 375, variant: "small", pattern: "horizontal", speed: 65, range: 110, dir: 1 },
      { x: 700, y: 375, variant: "large", pattern: "horizontal", speed: 55, range: 120, dir: -1 },
    ],
    loseOnHit: false,
    hasTutorial: false,
  },
];

const STORAGE_KEY = "fjord_archimedes_progress";
let progress = { unlocked: [1], bestScores: {} };
let gameOverReason = "BATTERIES DEPLETED — MACHINERY UNUSABLE";
let levelClearBatteryBonus = 0;
let levelClearTotalScore = 0;
let levelClearStars = 1;
let endScreenIndex = 0;

function loadProgress() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return;
    const parsed = JSON.parse(raw);
    if (parsed && Array.isArray(parsed.unlocked) && typeof parsed.bestScores === "object") {
      progress = parsed;
      for (const lvl of LEVEL_DATA) {
        if (progress.unlocked.includes(lvl.id)) {
          lvl.unlocked = true;
        }
      }
    }
  } catch {
    progress = { unlocked: [1], bestScores: {} };
  }
}

function saveProgress() {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(progress));
  } catch {
    // Ignore storage quota/privacy mode errors
  }
}

loadProgress();
let selectedLevelIndex = 0;
let menuIndex = 0;
const MENU_ITEMS = [
  { label: "PLAY", action: () => { selectedLevelIndex = 0; setState(STATES.BRIEFING); } },
  { label: "LEVEL SELECT", action: () => setState(STATES.LEVEL_SELECT) },
  { label: "HOW TO PLAY", action: () => setState(STATES.HOW_TO_PLAY) },
  {
    id: 3,
    name: "ABYSSAL CALVING",
    floe: { x: 480, y: 455 },
    pumps: [
      { id: "p1", x: 140, y: 310, tiltAngle: Math.PI / 2, direction: 1, active: true, cisternId: "c1" },
      { id: "p2", x: 370, y: 310, tiltAngle: -Math.PI / 2, direction: -1, active: true, cisternId: "c2" },
      { id: "p3", x: 590, y: 310, tiltAngle: Math.PI, direction: 1, active: true, cisternId: "c3" },
      { id: "p4", x: 820, y: 310, tiltAngle: Math.PI / 2, direction: -1, active: true, cisternId: "c4" },
    ],
    cisterns: [
      { id: "c1", x: 140, y: 195, required: 2, filled: 0 },
      { id: "c2", x: 370, y: 195, required: 2, filled: 0 },
      { id: "c3", x: 590, y: 195, required: 2, filled: 0 },
      { id: "c4", x: 820, y: 195, required: 2, filled: 0 },
    ],
    parcels: [
      { x: 140, y: 455 },
      { x: 380, y: 455 },
      { x: 580, y: 455 },
      { x: 820, y: 455 },
    ],
    rechargeStations: [
      { id: "rs1", x: 255, y: 455 },
      { id: "rs2", x: 705, y: 455 },
    ],
    icebergs: [
      { x: 260, y: 375, variant: "small", pattern: "horizontal", speed: 65, range: 110, dir: 1 },
      { x: 700, y: 375, variant: "large", pattern: "horizontal", speed: 55, range: 120, dir: -1 },
    ],
    loseOnHit: false,
    hasTutorial: false,
  },
];

function pointInRect(px, py, r) {
  return px >= r.x && px <= r.x + r.w && py >= r.y && py <= r.y + r.h;
}

const STATE_HANDLERS = {
  [STATES.TITLE]: {
    label: "FJORD ARCHIMEDES",
    enter() {},
    exit() {},
    update() {
      if (Input.anyPressed(CONFIG.keys.up)) menuIndex = (menuIndex + MENU_ITEMS.length - 1) % MENU_ITEMS.length;
      if (Input.anyPressed(CONFIG.keys.down)) menuIndex = (menuIndex + 1) % MENU_ITEMS.length;

      for (let i = 0; i < MENU_ITEMS.length; i++) {
        const rect = { x: 340, y: 230 + i * 62, w: 280, h: 46 };
        if (pointInRect(Input.mouse.x, Input.mouse.y, rect)) {
          menuIndex = i;
          if (Input.mouse.justClicked) {
            MENU_ITEMS[i].action();
            return;
          }
        }
      }

      if (Input.wasPressed("Space") || Input.wasPressed("Enter")) {
        MENU_ITEMS[menuIndex].action();
      }
    },
  },
  [STATES.LEVEL_SELECT]: {
    label: "SELECT SECTOR",
    enter() {},
    exit() {},
    update() {
      if (Input.anyPressed(CONFIG.keys.left)) selectedLevelIndex = (selectedLevelIndex + LEVEL_DATA.length - 1) % LEVEL_DATA.length;
      if (Input.anyPressed(CONFIG.keys.right)) selectedLevelIndex = (selectedLevelIndex + 1) % LEVEL_DATA.length;
      if (Input.wasPressed("Escape")) {
        setState(STATES.TITLE);
        return;
      }

      for (let i = 0; i < LEVEL_DATA.length; i++) {
        const rect = { x: 60 + i * 172, y: 165, w: 152, h: 210 };
        if (pointInRect(Input.mouse.x, Input.mouse.y, rect)) {
          selectedLevelIndex = i;
          if (Input.mouse.justClicked && LEVEL_DATA[i].unlocked) {
            setState(STATES.BRIEFING);
            return;
          }
        }
      }

      if ((Input.wasPressed("Space") || Input.wasPressed("Enter")) && LEVEL_DATA[selectedLevelIndex].unlocked) {
        setState(STATES.BRIEFING);
      }
    },
  },
  [STATES.HOW_TO_PLAY]: {
    label: "HOW TO PLAY",
    enter() {},
    exit() {},
    update() {
      if (Input.wasPressed("Space") || Input.wasPressed("Enter") || Input.wasPressed("Escape") || Input.mouse.justClicked) {
        setState(STATES.TITLE);
      }
    },
  },
  [STATES.BRIEFING]: {
    label: "MISSION BRIEFING",
    enter() {},
    exit() {},
    update() {
      const startBtn = { x: 360, y: 405, w: 240, h: 48 };
      if (
        Input.wasPressed("Space") ||
        Input.wasPressed("Enter") ||
        (Input.mouse.justClicked && pointInRect(Input.mouse.x, Input.mouse.y, startBtn))
      ) {
        setState(STATES.PLAYING);
      } else if (Input.wasPressed("Escape")) {
        setState(STATES.LEVEL_SELECT);
      }
    },
  },
  [STATES.PLAYING]: {
    label: "PLAYING",
    enter(prevState) {
      if (prevState !== STATES.PAUSED) {
        restartLevel();
      }
    },
    exit() {},
    update(dt) {
      const pauseBtn = { x: 816, y: 12, w: 62, h: 24 };
      const restartBtn = { x: 884, y: 12, w: 64, h: 24 };

      if (Input.wasPressed("KeyP") || (Input.mouse.justClicked && pointInRect(Input.mouse.x, Input.mouse.y, pauseBtn))) {
        setState(STATES.PAUSED);
        return;
      }
      if (Input.wasPressed("KeyR") || (Input.mouse.justClicked && pointInRect(Input.mouse.x, Input.mouse.y, restartBtn))) {
        restartLevel();
        return;
      }
      if (Input.wasPressed("KeyL")) {
        setState(STATES.LEVEL_CLEAR);
        return;
      }
      if (Input.wasPressed("KeyG")) {
        setState(STATES.GAME_OVER);
        return;
      }

      levelTimer += dt;
      updatePlayerRig(dt);
      updatePumps(dt);
      updateParcels(dt);
      updateHazards(dt);
      updateRechargeStations(dt);
      updateParticles(dt);
      updateFloatingTexts(dt);
      updateCamera(dt);
      updateTutorial();
    },
  },
  [STATES.PAUSED]: {
    label: "PAUSED",
    enter() {
      pauseMenuIndex = 0;
    },
    exit() {},
    update() {
      const pauseItems = [
        { label: "RESUME", action: () => setState(STATES.PLAYING) },
        { label: "RESTART", action: () => { restartLevel(); setState(STATES.PLAYING); } },
        { label: "MENU", action: () => setState(STATES.TITLE) },
        {
    id: 3,
    name: "ABYSSAL CALVING",
    floe: { x: 480, y: 455 },
    pumps: [
      { id: "p1", x: 140, y: 310, tiltAngle: Math.PI / 2, direction: 1, active: true, cisternId: "c1" },
      { id: "p2", x: 370, y: 310, tiltAngle: -Math.PI / 2, direction: -1, active: true, cisternId: "c2" },
      { id: "p3", x: 590, y: 310, tiltAngle: Math.PI, direction: 1, active: true, cisternId: "c3" },
      { id: "p4", x: 820, y: 310, tiltAngle: Math.PI / 2, direction: -1, active: true, cisternId: "c4" },
    ],
    cisterns: [
      { id: "c1", x: 140, y: 195, required: 2, filled: 0 },
      { id: "c2", x: 370, y: 195, required: 2, filled: 0 },
      { id: "c3", x: 590, y: 195, required: 2, filled: 0 },
      { id: "c4", x: 820, y: 195, required: 2, filled: 0 },
    ],
    parcels: [
      { x: 140, y: 455 },
      { x: 380, y: 455 },
      { x: 580, y: 455 },
      { x: 820, y: 455 },
    ],
    rechargeStations: [
      { id: "rs1", x: 255, y: 455 },
      { id: "rs2", x: 705, y: 455 },
    ],
    icebergs: [
      { x: 260, y: 375, variant: "small", pattern: "horizontal", speed: 65, range: 110, dir: 1 },
      { x: 700, y: 375, variant: "large", pattern: "horizontal", speed: 55, range: 120, dir: -1 },
    ],
    loseOnHit: false,
    hasTutorial: false,
  },
];

      if (Input.wasPressed("KeyP")) {
        setState(STATES.PLAYING);
        return;
      }
      if (Input.wasPressed("KeyR")) {
        restartLevel();
        setState(STATES.PLAYING);
        return;
      }
      if (Input.wasPressed("Escape")) {
        setState(STATES.TITLE);
        return;
      }
      if (Input.anyPressed(CONFIG.keys.up)) pauseMenuIndex = (pauseMenuIndex + 2) % 3;
      if (Input.anyPressed(CONFIG.keys.down)) pauseMenuIndex = (pauseMenuIndex + 1) % 3;

      for (let i = 0; i < pauseItems.length; i++) {
        const rect = { x: 360, y: 225 + i * 56, w: 240, h: 42 };
        if (pointInRect(Input.mouse.x, Input.mouse.y, rect)) {
          pauseMenuIndex = i;
          if (Input.mouse.justClicked) {
            pauseItems[i].action();
            return;
          }
        }
      }

      if (Input.wasPressed("Space") || Input.wasPressed("Enter")) {
        pauseItems[pauseMenuIndex].action();
      }
    },
  },
  [STATES.LEVEL_CLEAR]: {
    label: "SECTOR COMPLETE",
    enter() {
      endScreenIndex = 0;
      const lvl = LEVEL_DATA[selectedLevelIndex  {
    id: 3,
    name: "ABYSSAL CALVING",
    floe: { x: 480, y: 455 },
    pumps: [
      { id: "p1", x: 140, y: 310, tiltAngle: Math.PI / 2, direction: 1, active: true, cisternId: "c1" },
      { id: "p2", x: 370, y: 310, tiltAngle: -Math.PI / 2, direction: -1, active: true, cisternId: "c2" },
      { id: "p3", x: 590, y: 310, tiltAngle: Math.PI, direction: 1, active: true, cisternId: "c3" },
      { id: "p4", x: 820, y: 310, tiltAngle: Math.PI / 2, direction: -1, active: true, cisternId: "c4" },
    ],
    cisterns: [
      { id: "c1", x: 140, y: 195, required: 2, filled: 0 },
      { id: "c2", x: 370, y: 195, required: 2, filled: 0 },
      { id: "c3", x: 590, y: 195, required: 2, filled: 0 },
      { id: "c4", x: 820, y: 195, required: 2, filled: 0 },
    ],
    parcels: [
      { x: 140, y: 455 },
      { x: 380, y: 455 },
      { x: 580, y: 455 },
      { x: 820, y: 455 },
    ],
    rechargeStations: [
      { id: "rs1", x: 255, y: 455 },
      { id: "rs2", x: 705, y: 455 },
    ],
    icebergs: [
      { x: 260, y: 375, variant: "small", pattern: "horizontal", speed: 65, range: 110, dir: 1 },
      { x: 700, y: 375, variant: "large", pattern: "horizontal", speed: 55, range: 120, dir: -1 },
    ],
    loseOnHit: false,
    hasTutorial: false,
  },
];
      levelClearBatteryBonus = Math.round(getTotalPower() * 2);
      levelClearTotalScore = score + levelClearBatteryBonus;
      levelClearStars = levelClearTotalScore >= 450 ? 3 : levelClearTotalScore >= 250 ? 2 : 1;

      if (!progress.unlocked.includes(lvl.id)) progress.unlocked.push(lvl.id);
      if (selectedLevelIndex + 1 < LEVEL_DATA.length) {
        const nextLvl = LEVEL_DATA[selectedLevelIndex + 1  {
    id: 3,
    name: "ABYSSAL CALVING",
    floe: { x: 480, y: 455 },
    pumps: [
      { id: "p1", x: 140, y: 310, tiltAngle: Math.PI / 2, direction: 1, active: true, cisternId: "c1" },
      { id: "p2", x: 370, y: 310, tiltAngle: -Math.PI / 2, direction: -1, active: true, cisternId: "c2" },
      { id: "p3", x: 590, y: 310, tiltAngle: Math.PI, direction: 1, active: true, cisternId: "c3" },
      { id: "p4", x: 820, y: 310, tiltAngle: Math.PI / 2, direction: -1, active: true, cisternId: "c4" },
    ],
    cisterns: [
      { id: "c1", x: 140, y: 195, required: 2, filled: 0 },
      { id: "c2", x: 370, y: 195, required: 2, filled: 0 },
      { id: "c3", x: 590, y: 195, required: 2, filled: 0 },
      { id: "c4", x: 820, y: 195, required: 2, filled: 0 },
    ],
    parcels: [
      { x: 140, y: 455 },
      { x: 380, y: 455 },
      { x: 580, y: 455 },
      { x: 820, y: 455 },
    ],
    rechargeStations: [
      { id: "rs1", x: 255, y: 455 },
      { id: "rs2", x: 705, y: 455 },
    ],
    icebergs: [
      { x: 260, y: 375, variant: "small", pattern: "horizontal", speed: 65, range: 110, dir: 1 },
      { x: 700, y: 375, variant: "large", pattern: "horizontal", speed: 55, range: 120, dir: -1 },
    ],
    loseOnHit: false,
    hasTutorial: false,
  },
];
        nextLvl.unlocked = true;
        if (!progress.unlocked.includes(nextLvl.id)) progress.unlocked.push(nextLvl.id);
      }
      progress.bestScores[lvl.id] = Math.max(progress.bestScores[lvl.id] || 0, levelClearTotalScore);
      saveProgress();
    },
    exit() {},
    update() {
      const hasNext = selectedLevelIndex + 1 < LEVEL_DATA.length;
      const actions = [
        ...(hasNext ? [() => { selectedLevelIndex += 1; setState(STATES.BRIEFING); }] : []),
        () => { restartLevel(); setState(STATES.PLAYING); },
        () => setState(STATES.TITLE),
        {
    id: 3,
    name: "ABYSSAL CALVING",
    floe: { x: 480, y: 455 },
    pumps: [
      { id: "p1", x: 140, y: 310, tiltAngle: Math.PI / 2, direction: 1, active: true, cisternId: "c1" },
      { id: "p2", x: 370, y: 310, tiltAngle: -Math.PI / 2, direction: -1, active: true, cisternId: "c2" },
      { id: "p3", x: 590, y: 310, tiltAngle: Math.PI, direction: 1, active: true, cisternId: "c3" },
      { id: "p4", x: 820, y: 310, tiltAngle: Math.PI / 2, direction: -1, active: true, cisternId: "c4" },
    ],
    cisterns: [
      { id: "c1", x: 140, y: 195, required: 2, filled: 0 },
      { id: "c2", x: 370, y: 195, required: 2, filled: 0 },
      { id: "c3", x: 590, y: 195, required: 2, filled: 0 },
      { id: "c4", x: 820, y: 195, required: 2, filled: 0 },
    ],
    parcels: [
      { x: 140, y: 455 },
      { x: 380, y: 455 },
      { x: 580, y: 455 },
      { x: 820, y: 455 },
    ],
    rechargeStations: [
      { id: "rs1", x: 255, y: 455 },
      { id: "rs2", x: 705, y: 455 },
    ],
    icebergs: [
      { x: 260, y: 375, variant: "small", pattern: "horizontal", speed: 65, range: 110, dir: 1 },
      { x: 700, y: 375, variant: "large", pattern: "horizontal", speed: 55, range: 120, dir: -1 },
    ],
    loseOnHit: false,
    hasTutorial: false,
  },
];

      if (Input.anyPressed(CONFIG.keys.left)) endScreenIndex = (endScreenIndex + actions.length - 1) % actions.length;
      if (Input.anyPressed(CONFIG.keys.right)) endScreenIndex = (endScreenIndex + 1) % actions.length;

      const btnW = 150;
      const gap = 20;
      const startX = (CONFIG.resolution.width - (actions.length * btnW + (actions.length - 1) * gap)) / 2;
      for (let i = 0; i < actions.length; i++) {
        const rect = { x: startX + i * (btnW + gap), y: 400, w: btnW, h: 42 };
        if (pointInRect(Input.mouse.x, Input.mouse.y, rect)) {
          endScreenIndex = i;
          if (Input.mouse.justClicked) {
            actions[i]();
            return;
          }
        }
      }

      if (Input.wasPressed("Space") || Input.wasPressed("Enter")) {
        actions[endScreenIndex]();
      }
    },
  },
  [STATES.GAME_OVER]: {
    label: "RIG SHATTERED",
    enter() {
      endScreenIndex = 0;
    },
    exit() {},
    update() {
      const actions = [
        () => { restartLevel(); setState(STATES.PLAYING); },
        () => setState(STATES.TITLE),
        {
    id: 3,
    name: "ABYSSAL CALVING",
    floe: { x: 480, y: 455 },
    pumps: [
      { id: "p1", x: 140, y: 310, tiltAngle: Math.PI / 2, direction: 1, active: true, cisternId: "c1" },
      { id: "p2", x: 370, y: 310, tiltAngle: -Math.PI / 2, direction: -1, active: true, cisternId: "c2" },
      { id: "p3", x: 590, y: 310, tiltAngle: Math.PI, direction: 1, active: true, cisternId: "c3" },
      { id: "p4", x: 820, y: 310, tiltAngle: Math.PI / 2, direction: -1, active: true, cisternId: "c4" },
    ],
    cisterns: [
      { id: "c1", x: 140, y: 195, required: 2, filled: 0 },
      { id: "c2", x: 370, y: 195, required: 2, filled: 0 },
      { id: "c3", x: 590, y: 195, required: 2, filled: 0 },
      { id: "c4", x: 820, y: 195, required: 2, filled: 0 },
    ],
    parcels: [
      { x: 140, y: 455 },
      { x: 380, y: 455 },
      { x: 580, y: 455 },
      { x: 820, y: 455 },
    ],
    rechargeStations: [
      { id: "rs1", x: 255, y: 455 },
      { id: "rs2", x: 705, y: 455 },
    ],
    icebergs: [
      { x: 260, y: 375, variant: "small", pattern: "horizontal", speed: 65, range: 110, dir: 1 },
      { x: 700, y: 375, variant: "large", pattern: "horizontal", speed: 55, range: 120, dir: -1 },
    ],
    loseOnHit: false,
    hasTutorial: false,
  },
];
      if (Input.anyPressed(CONFIG.keys.left) || Input.anyPressed(CONFIG.keys.right)) {
        endScreenIndex = (endScreenIndex + 1) % actions.length;
      }
      for (let i = 0; i < actions.length; i++) {
        const rect = { x: 300 + i * 190, y: 360, w: 170, h: 44 };
        if (pointInRect(Input.mouse.x, Input.mouse.y, rect)) {
          endScreenIndex = i;
          if (Input.mouse.justClicked) {
            actions[i]();
            return;
          }
        }
      }
      if (Input.wasPressed("KeyR")) {
        restartLevel();
        setState(STATES.PLAYING);
      } else if (Input.wasPressed("Space") || Input.wasPressed("Enter")) {
        actions[endScreenIndex]();
      } else if (Input.wasPressed("Escape")) {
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
  updateBackdrop(dt);
  STATE_HANDLERS[currentState]?.update?.(dt);
}

function drawButton(x, y, w, h, label, active) {
  ctx.save();
  if (active) {
    ctx.shadowColor = CONFIG.palette.dashGlow;
    ctx.shadowBlur = 14;
  }
  ctx.fillStyle = active ? "rgba(27, 75, 114, 0.95)" : "rgba(8, 19, 38, 0.85)";
  ctx.fillRect(x, y, w, h);
  ctx.strokeStyle = active ? CONFIG.palette.dashGlow : CONFIG.palette.iceShadow;
  ctx.lineWidth = active ? 2.5 : 1.5;
  ctx.strokeRect(x, y, w, h);
  ctx.restore();

  ctx.textAlign = "center";
  ctx.fillStyle = active ? CONFIG.palette.snow : CONFIG.palette.iceLight;
  ctx.font = "bold 18px monospace";
  ctx.fillText(label, x + w / 2, y + h / 2 + 6);
}

function renderStateScreen() {
  const { width } = CONFIG.resolution;

  if (currentState === STATES.TITLE) {
    // Animated floating rig & title
    const bobY = Math.sin(backdropTime * 2.5) * 6;
    drawSprite(ctx, SPRITES.rig[Math.floor(backdropTime * 4) % 2], width / 2, 160 + bobY, {
      scale: 4,
      glow: CONFIG.palette.dashGlow,
      glowBlur: 10,
    });

    ctx.textAlign = "center";
    ctx.fillStyle = CONFIG.palette.snow;
    ctx.font = "bold 42px monospace";
    ctx.fillText("FJORD ARCHIMEDES", width / 2, 95);

    MENU_ITEMS.forEach((item, i) => {
      drawButton(340, 230 + i * 62, 280, 46, item.label, menuIndex === i);
    });
    return;
  }

  if (currentState === STATES.LEVEL_SELECT) {
    ctx.textAlign = "center";
    ctx.fillStyle = CONFIG.palette.iceLight;
    ctx.font = "bold 30px monospace";
    ctx.fillText("SELECT SECTOR", width / 2, 95);

    LEVEL_DATA.forEach((lvl, i) => {
      const x = 60 + i * 172;
      const y = 165;
      const w = 152;
      const h = 210;
      const selected = selectedLevelIndex === i;

      ctx.save();
      if (selected) {
        ctx.shadowColor = lvl.unlocked ? CONFIG.palette.dashGlow : CONFIG.palette.danger;
        ctx.shadowBlur = 14;
      }
      ctx.fillStyle = "rgba(8, 19, 38, 0.88)";
      ctx.fillRect(x, y, w, h);
      ctx.strokeStyle = selected ? (lvl.unlocked ? CONFIG.palette.dashGlow : CONFIG.palette.danger) : CONFIG.palette.iceShadow;
      ctx.lineWidth = selected ? 2.5 : 1.5;
      ctx.strokeRect(x, y, w, h);
      ctx.restore();

      ctx.textAlign = "center";
      ctx.fillStyle = lvl.unlocked ? CONFIG.palette.iceLight : CONFIG.palette.iceShadow;
      ctx.font = "bold 18px monospace";
      ctx.fillText(`SECTOR ${lvl.id}`, x + w / 2, y + 34);

      ctx.fillStyle = CONFIG.palette.snow;
      ctx.font = "12px monospace";
      ctx.fillText(lvl.name, x + w / 2, y + 58);

      if (lvl.unlocked) {
        drawSprite(ctx, SPRITES.cistern, x + w / 2, y + 115, { scale: 3.5, glow: CONFIG.palette.pumpGlow });
        ctx.fillStyle = CONFIG.palette.pumpGlow;
        ctx.font = "bold 12px monospace";
        ctx.fillText("UNLOCKED", x + w / 2, y + 168);
        const best = progress.bestScores[lvl.id] || 0;
        ctx.fillStyle = CONFIG.palette.warning;
        ctx.fillText(`BEST: ${best}`, x + w / 2, y + 188);
      } else {
        // Pixel lock icon
        ctx.fillStyle = CONFIG.palette.iceShadow;
        ctx.fillRect(x + w / 2 - 14, y + 115, 28, 22);
        ctx.strokeStyle = CONFIG.palette.iceShadow;
        ctx.lineWidth = 4;
        ctx.strokeRect(x + w / 2 - 8, y + 101, 16, 14);
        ctx.fillStyle = CONFIG.palette.danger;
        ctx.font = "bold 12px monospace";
        ctx.fillText("LOCKED", x + w / 2, y + 185);
      }
    });

    ctx.textAlign = "center";
    ctx.fillStyle = CONFIG.palette.warning;
    ctx.font = "14px monospace";
    ctx.fillText("ARROWS / CLICK TO CHOOSE • ENTER TO LAUNCH • ESC TO BACK", width / 2, 435);
    return;
  }

  if (currentState === STATES.HOW_TO_PLAY) {
    ctx.fillStyle = "rgba(6, 16, 31, 0.86)";
    ctx.fillRect(140, 100, width - 280, 330);
    ctx.strokeStyle = CONFIG.palette.iceLight;
    ctx.lineWidth = 2;
    ctx.strokeRect(140, 100, width - 280, 330);

    ctx.textAlign = "center";
    ctx.fillStyle = CONFIG.palette.iceLight;
    ctx.font = "bold 28px monospace";
    ctx.fillText("HOW TO PLAY", width / 2, 148);

    const lines = [
      "WASD / ARROWS : Pilot the glacier-floe rig",
      "SHIFT : High-speed dash (uses Dash Battery)",
      "E / Q : Rotate Archimedes screw-pump CW / CCW",
      "MOUSE CLICK : Select or activate a screw-pump",
      "P / R : Pause or Restart Sector",
      {
    id: 3,
    name: "ABYSSAL CALVING",
    floe: { x: 480, y: 455 },
    pumps: [
      { id: "p1", x: 140, y: 310, tiltAngle: Math.PI / 2, direction: 1, active: true, cisternId: "c1" },
      { id: "p2", x: 370, y: 310, tiltAngle: -Math.PI / 2, direction: -1, active: true, cisternId: "c2" },
      { id: "p3", x: 590, y: 310, tiltAngle: Math.PI, direction: 1, active: true, cisternId: "c3" },
      { id: "p4", x: 820, y: 310, tiltAngle: Math.PI / 2, direction: -1, active: true, cisternId: "c4" },
    ],
    cisterns: [
      { id: "c1", x: 140, y: 195, required: 2, filled: 0 },
      { id: "c2", x: 370, y: 195, required: 2, filled: 0 },
      { id: "c3", x: 590, y: 195, required: 2, filled: 0 },
      { id: "c4", x: 820, y: 195, required: 2, filled: 0 },
    ],
    parcels: [
      { x: 140, y: 455 },
      { x: 380, y: 455 },
      { x: 580, y: 455 },
      { x: 820, y: 455 },
    ],
    rechargeStations: [
      { id: "rs1", x: 255, y: 455 },
      { id: "rs2", x: 705, y: 455 },
    ],
    icebergs: [
      { x: 260, y: 375, variant: "small", pattern: "horizontal", speed: 65, range: 110, dir: 1 },
      { x: 700, y: 375, variant: "large", pattern: "horizontal", speed: 55, range: 120, dir: -1 },
    ],
    loseOnHit: false,
    hasTutorial: false,
  },
];
    ctx.fillStyle = CONFIG.palette.snow;
    ctx.font = "15px monospace";
    lines.forEach((line, idx) => ctx.fillText(line, width / 2, 200 + idx * 34));

    ctx.fillStyle = CONFIG.palette.warning;
    ctx.font = "bold 14px monospace";
    ctx.fillText("PRESS SPACE, ESC, OR CLICK TO RETURN", width / 2, 400);
    return;
  }

  if (currentState === STATES.BRIEFING) {
    const lvl = LEVEL_DATA[selectedLevelIndex  {
    id: 3,
    name: "ABYSSAL CALVING",
    floe: { x: 480, y: 455 },
    pumps: [
      { id: "p1", x: 140, y: 310, tiltAngle: Math.PI / 2, direction: 1, active: true, cisternId: "c1" },
      { id: "p2", x: 370, y: 310, tiltAngle: -Math.PI / 2, direction: -1, active: true, cisternId: "c2" },
      { id: "p3", x: 590, y: 310, tiltAngle: Math.PI, direction: 1, active: true, cisternId: "c3" },
      { id: "p4", x: 820, y: 310, tiltAngle: Math.PI / 2, direction: -1, active: true, cisternId: "c4" },
    ],
    cisterns: [
      { id: "c1", x: 140, y: 195, required: 2, filled: 0 },
      { id: "c2", x: 370, y: 195, required: 2, filled: 0 },
      { id: "c3", x: 590, y: 195, required: 2, filled: 0 },
      { id: "c4", x: 820, y: 195, required: 2, filled: 0 },
    ],
    parcels: [
      { x: 140, y: 455 },
      { x: 380, y: 455 },
      { x: 580, y: 455 },
      { x: 820, y: 455 },
    ],
    rechargeStations: [
      { id: "rs1", x: 255, y: 455 },
      { id: "rs2", x: 705, y: 455 },
    ],
    icebergs: [
      { x: 260, y: 375, variant: "small", pattern: "horizontal", speed: 65, range: 110, dir: 1 },
      { x: 700, y: 375, variant: "large", pattern: "horizontal", speed: 55, range: 120, dir: -1 },
    ],
    loseOnHit: false,
    hasTutorial: false,
  },
];
    ctx.fillStyle = "rgba(6, 16, 31, 0.88)";
    ctx.fillRect(120, 90, width - 240, 380);
    ctx.strokeStyle = CONFIG.palette.iceLight;
    ctx.lineWidth = 2;
    ctx.strokeRect(120, 90, width - 240, 380);

    ctx.textAlign = "center";
    ctx.fillStyle = CONFIG.palette.iceLight;
    ctx.font = "bold 28px monospace";
    ctx.fillText(`SECTOR ${lvl.id}: ${lvl.name}`, width / 2, 140);

    ctx.fillStyle = CONFIG.palette.pumpGlow;
    ctx.font = "bold 15px monospace";
    ctx.fillText("OBJECTIVE", width / 2, 185);
    ctx.fillStyle = CONFIG.palette.snow;
    ctx.font = "14px monospace";
    ctx.fillText(lvl.objective, width / 2, 210);

    ctx.fillStyle = CONFIG.palette.warning;
    ctx.font = "bold 15px monospace";
    ctx.fillText("HAZARD INTEL", width / 2, 255);
    ctx.fillStyle = CONFIG.palette.snow;
    ctx.font = "14px monospace";
    ctx.fillText(lvl.hazards, width / 2, 280);

    ctx.fillStyle = CONFIG.palette.dashGlow;
    ctx.font = "bold 15px monospace";
    ctx.fillText("CONTROLS REMINDER", width / 2, 325);
    ctx.fillStyle = CONFIG.palette.snow;
    ctx.font = "13px monospace";
    ctx.fillText("WASD/ARROWS: Move • SHIFT: Dash • E/Q: Rotate Pump • CLICK: Select", width / 2, 350);

    const startBtn = { x: 360, y: 405, w: 240, h: 48 };
    const hovered = pointInRect(Input.mouse.x, Input.mouse.y, startBtn);
    drawButton(startBtn.x, startBtn.y, startBtn.w, startBtn.h, "START MISSION", hovered || true);
    return;
  }

function renderHUD() {
  const { width } = CONFIG.resolution;
  const lvl = LEVEL_DATA[selectedLevelIndex  {
    id: 3,
    name: "ABYSSAL CALVING",
    floe: { x: 480, y: 455 },
    pumps: [
      { id: "p1", x: 140, y: 310, tiltAngle: Math.PI / 2, direction: 1, active: true, cisternId: "c1" },
      { id: "p2", x: 370, y: 310, tiltAngle: -Math.PI / 2, direction: -1, active: true, cisternId: "c2" },
      { id: "p3", x: 590, y: 310, tiltAngle: Math.PI, direction: 1, active: true, cisternId: "c3" },
      { id: "p4", x: 820, y: 310, tiltAngle: Math.PI / 2, direction: -1, active: true, cisternId: "c4" },
    ],
    cisterns: [
      { id: "c1", x: 140, y: 195, required: 2, filled: 0 },
      { id: "c2", x: 370, y: 195, required: 2, filled: 0 },
      { id: "c3", x: 590, y: 195, required: 2, filled: 0 },
      { id: "c4", x: 820, y: 195, required: 2, filled: 0 },
    ],
    parcels: [
      { x: 140, y: 455 },
      { x: 380, y: 455 },
      { x: 580, y: 455 },
      { x: 820, y: 455 },
    ],
    rechargeStations: [
      { id: "rs1", x: 255, y: 455 },
      { id: "rs2", x: 705, y: 455 },
    ],
    icebergs: [
      { x: 260, y: 375, variant: "small", pattern: "horizontal", speed: 65, range: 110, dir: 1 },
      { x: 700, y: 375, variant: "large", pattern: "horizontal", speed: 55, range: 120, dir: -1 },
    ],
    loseOnHit: false,
    hasTutorial: false,
  },
];
  const totalReq = cisterns.reduce((acc, c) => acc + c.required, 0);
  const fullCisterns = cisterns.filter((c) => c.filled >= c.required).length;
  const selPump = getSelectedPump();
  const mins = String(Math.floor(levelTimer / 60)).padStart(2, "0");
  const secs = String(Math.floor(levelTimer % 60)).padStart(2, "0");

  // Top HUD bar
  ctx.fillStyle = "rgba(6, 16, 31, 0.86)";
  ctx.fillRect(0, 0, width, 54);
  ctx.fillStyle = CONFIG.palette.iceShadow;
  ctx.fillRect(0, 54, width, 2);

  // Left: Level, Timer, Cistern Status
  ctx.textAlign = "left";
  ctx.fillStyle = CONFIG.palette.iceLight;
  ctx.font = "bold 13px monospace";
  ctx.fillText(`SEC ${lvl.id}: ${lvl.name}`, 14, 18);
  ctx.fillStyle = CONFIG.palette.snow;
  ctx.font = "12px monospace";
  ctx.fillText(`TIME ${mins}:${secs}  |  CISTERNS ${fullCisterns}/${cisterns.length}`, 14, 38);

  // Center: Score, Delivered, Pump Rotation Indicator
  ctx.textAlign = "center";
  ctx.fillStyle = CONFIG.palette.warning;
  ctx.font = "bold 13px monospace";
  ctx.fillText(`SCORE ${score}  |  DELIVERED ${deliveries}/${totalReq}`, 430, 18);

  if (selPump) {
    const deg = Math.round(((normalizeAngle(selPump.tiltAngle) * 180) / Math.PI + 360) % 360);
    const aligned = isPumpAligned(selPump);
    ctx.fillStyle = aligned ? CONFIG.palette.pumpGlow : CONFIG.palette.warning;
    ctx.font = "12px monospace";
    ctx.fillText(
      `PUMP ${selPump.id.toUpperCase()}: ${deg}° ${selPump.direction > 0 ? "CW" : "CCW"} (${aligned ? "ALIGNED" : "MISALIGNED"})`,
      430,
      38
    );
  }

  // Right: Two Independent Battery Meters, Dash Availability, Pause/Restart Buttons
  const bat1 = playerRig.battery1;
  const bat2 = playerRig.battery2;
  const dashReady = getTotalPower() >= CONFIG.battery.dashCost;

  ctx.textAlign = "right";
  ctx.fillStyle = getBatteryColor(bat1);
  ctx.font = "bold 11px monospace";
  ctx.fillText("BAT 1", 675, 17);
  ctx.fillStyle = CONFIG.palette.navy;
  ctx.fillRect(680, 8, 72, 11);
  ctx.fillStyle = getBatteryColor(bat1);
  ctx.fillRect(681, 9, Math.round(70 * (bat1 / 100)), 9);

  ctx.fillStyle = getBatteryColor(bat2);
  ctx.fillText("BAT 2", 675, 36);
  ctx.fillStyle = CONFIG.palette.navy;
  ctx.fillRect(680, 27, 72, 11);
  ctx.fillStyle = getBatteryColor(bat2);
  ctx.fillRect(681, 28, Math.round(70 * (bat2 / 100)), 9);

  ctx.textAlign = "left";
  if (playerRig.lowPowerFlash > 0 && Math.floor(backdropTime * 12) % 2 === 0) {
    ctx.fillStyle = CONFIG.palette.danger;
    ctx.font = "bold 10px monospace";
    ctx.fillText("LOW POWER!", 756, 17);
  } else {
    ctx.fillStyle = dashReady ? CONFIG.palette.dashGlow : CONFIG.palette.danger;
    ctx.font = "bold 10px monospace";
    ctx.fillText(dashReady ? "DASH RDY" : "NO DASH", 756, 17);
  }

  // Clickable Pause & Restart buttons
  const pauseBtn = { x: 816, y: 12, w: 62, h: 24 };
  const restartBtn = { x: 884, y: 12, w: 64, h: 24 };
  for (const [btn, label] of [[pauseBtn, "PAUSE"], [restartBtn, "RESET"]]) {
    const hover = pointInRect(Input.mouse.x, Input.mouse.y, btn);
    ctx.fillStyle = hover ? CONFIG.palette.iceShadow : CONFIG.palette.navy;
    ctx.fillRect(btn.x, btn.y, btn.w, btn.h);
    ctx.strokeStyle = CONFIG.palette.iceLight;
    ctx.lineWidth = 1;
    ctx.strokeRect(btn.x, btn.y, btn.w, btn.h);
    ctx.textAlign = "center";
    ctx.fillStyle = CONFIG.palette.snow;
    ctx.font = "bold 11px monospace";
    ctx.fillText(label, btn.x + btn.w / 2, btn.y + 16);
  }
}

  if (currentState === STATES.PLAYING) {
    ctx.save();
    const sx = shakeTimer > 0 ? (Math.random() - 0.5) * shakeIntensity * 2 : 0;
    const sy = shakeTimer > 0 ? (Math.random() - 0.5) * shakeIntensity * 2 : 0;
    ctx.translate(Math.round(-camX + sx), Math.round(-camY + sy));
    renderHazards();
    renderRechargeStations();
    renderCisternsAndParcels();
    renderPumps();
    renderPlayerRig();
    renderParticles();
    renderFloatingTexts();
    ctx.restore();
    renderHUD();
    renderTutorialBanner();
    return;
  }

  if (currentState === STATES.PAUSED) {
    renderCisternsAndParcels();
    renderPumps();
    renderPlayerRig();
    renderHUD();

    ctx.fillStyle = "rgba(6, 16, 31, 0.72)";
    ctx.fillRect(0, 0, width, CONFIG.resolution.height);
    ctx.textAlign = "center";
    ctx.fillStyle = CONFIG.palette.iceLight;
    ctx.font = "bold 36px monospace";
    ctx.fillText("PAUSED", width / 2, 175);

    const pauseLabels = ["RESUME (P)", "RESTART (R)", "MENU (ESC)"  {
    id: 3,
    name: "ABYSSAL CALVING",
    floe: { x: 480, y: 455 },
    pumps: [
      { id: "p1", x: 140, y: 310, tiltAngle: Math.PI / 2, direction: 1, active: true, cisternId: "c1" },
      { id: "p2", x: 370, y: 310, tiltAngle: -Math.PI / 2, direction: -1, active: true, cisternId: "c2" },
      { id: "p3", x: 590, y: 310, tiltAngle: Math.PI, direction: 1, active: true, cisternId: "c3" },
      { id: "p4", x: 820, y: 310, tiltAngle: Math.PI / 2, direction: -1, active: true, cisternId: "c4" },
    ],
    cisterns: [
      { id: "c1", x: 140, y: 195, required: 2, filled: 0 },
      { id: "c2", x: 370, y: 195, required: 2, filled: 0 },
      { id: "c3", x: 590, y: 195, required: 2, filled: 0 },
      { id: "c4", x: 820, y: 195, required: 2, filled: 0 },
    ],
    parcels: [
      { x: 140, y: 455 },
      { x: 380, y: 455 },
      { x: 580, y: 455 },
      { x: 820, y: 455 },
    ],
    rechargeStations: [
      { id: "rs1", x: 255, y: 455 },
      { id: "rs2", x: 705, y: 455 },
    ],
    icebergs: [
      { x: 260, y: 375, variant: "small", pattern: "horizontal", speed: 65, range: 110, dir: 1 },
      { x: 700, y: 375, variant: "large", pattern: "horizontal", speed: 55, range: 120, dir: -1 },
    ],
    loseOnHit: false,
    hasTutorial: false,
  },
];
    pauseLabels.forEach((lbl, i) => {
      drawButton(360, 225 + i * 56, 240, 42, lbl, pauseMenuIndex === i);
    });
    return;
  }

  if (currentState === STATES.LEVEL_CLEAR) {
    ctx.fillStyle = "rgba(6, 16, 31, 0.88)";
    ctx.fillRect(150, 80, width - 300, 390);
    ctx.strokeStyle = CONFIG.palette.pumpGlow;
    ctx.lineWidth = 2;
    ctx.strokeRect(150, 80, width - 300, 390);

    const mins = String(Math.floor(levelTimer / 60)).padStart(2, "0");
    const secs = String(Math.floor(levelTimer % 60)).padStart(2, "0");
    const stars = "★".repeat(levelClearStars) + "☆".repeat(3 - levelClearStars);

    ctx.textAlign = "center";
    ctx.fillStyle = CONFIG.palette.pumpGlow;
    ctx.font = "bold 30px monospace";
    ctx.fillText("SECTOR COMPLETE!", width / 2, 130);

    ctx.fillStyle = CONFIG.palette.warning;
    ctx.font = "bold 28px monospace";
    ctx.fillText(stars, width / 2, 175);

    ctx.fillStyle = CONFIG.palette.snow;
    ctx.font = "15px monospace";
    ctx.fillText(`DELIVERY SCORE: ${score}`, width / 2, 225);
    ctx.fillText(`BATTERY BONUS: +${levelClearBatteryBonus}`, width / 2, 255);
    ctx.fillText(`TIME: ${mins}:${secs}`, width / 2, 285);

    ctx.fillStyle = CONFIG.palette.iceLight;
    ctx.font = "bold 20px monospace";
    ctx.fillText(`TOTAL SCORE: ${levelClearTotalScore}`, width / 2, 330);

    const hasNext = selectedLevelIndex + 1 < LEVEL_DATA.length;
    const labels = [...(hasNext ? ["NEXT"] : []), "RETRY", "MENU"  {
    id: 3,
    name: "ABYSSAL CALVING",
    floe: { x: 480, y: 455 },
    pumps: [
      { id: "p1", x: 140, y: 310, tiltAngle: Math.PI / 2, direction: 1, active: true, cisternId: "c1" },
      { id: "p2", x: 370, y: 310, tiltAngle: -Math.PI / 2, direction: -1, active: true, cisternId: "c2" },
      { id: "p3", x: 590, y: 310, tiltAngle: Math.PI, direction: 1, active: true, cisternId: "c3" },
      { id: "p4", x: 820, y: 310, tiltAngle: Math.PI / 2, direction: -1, active: true, cisternId: "c4" },
    ],
    cisterns: [
      { id: "c1", x: 140, y: 195, required: 2, filled: 0 },
      { id: "c2", x: 370, y: 195, required: 2, filled: 0 },
      { id: "c3", x: 590, y: 195, required: 2, filled: 0 },
      { id: "c4", x: 820, y: 195, required: 2, filled: 0 },
    ],
    parcels: [
      { x: 140, y: 455 },
      { x: 380, y: 455 },
      { x: 580, y: 455 },
      { x: 820, y: 455 },
    ],
    rechargeStations: [
      { id: "rs1", x: 255, y: 455 },
      { id: "rs2", x: 705, y: 455 },
    ],
    icebergs: [
      { x: 260, y: 375, variant: "small", pattern: "horizontal", speed: 65, range: 110, dir: 1 },
      { x: 700, y: 375, variant: "large", pattern: "horizontal", speed: 55, range: 120, dir: -1 },
    ],
    loseOnHit: false,
    hasTutorial: false,
  },
];
    const btnW = 150;
    const gap = 20;
    const startX = (width - (labels.length * btnW + (labels.length - 1) * gap)) / 2;
    labels.forEach((lbl, i) => {
      drawButton(startX + i * (btnW + gap), 400, btnW, 42, lbl, endScreenIndex === i);
    });
    return;
  }

  if (currentState === STATES.GAME_OVER) {
    ctx.fillStyle = "rgba(6, 16, 31, 0.88)";
    ctx.fillRect(160, 120, width - 320, 310);
    ctx.strokeStyle = CONFIG.palette.danger;
    ctx.lineWidth = 2;
    ctx.strokeRect(160, 120, width - 320, 310);

    ctx.textAlign = "center";
    ctx.fillStyle = CONFIG.palette.danger;
    ctx.font = "bold 34px monospace";
    ctx.fillText("GAME OVER", width / 2, 185);

    ctx.fillStyle = CONFIG.palette.snow;
    ctx.font = "15px monospace";
    ctx.fillText(gameOverReason, width / 2, 245);

    const labels = ["RETRY (R)", "MENU"  {
    id: 3,
    name: "ABYSSAL CALVING",
    floe: { x: 480, y: 455 },
    pumps: [
      { id: "p1", x: 140, y: 310, tiltAngle: Math.PI / 2, direction: 1, active: true, cisternId: "c1" },
      { id: "p2", x: 370, y: 310, tiltAngle: -Math.PI / 2, direction: -1, active: true, cisternId: "c2" },
      { id: "p3", x: 590, y: 310, tiltAngle: Math.PI, direction: 1, active: true, cisternId: "c3" },
      { id: "p4", x: 820, y: 310, tiltAngle: Math.PI / 2, direction: -1, active: true, cisternId: "c4" },
    ],
    cisterns: [
      { id: "c1", x: 140, y: 195, required: 2, filled: 0 },
      { id: "c2", x: 370, y: 195, required: 2, filled: 0 },
      { id: "c3", x: 590, y: 195, required: 2, filled: 0 },
      { id: "c4", x: 820, y: 195, required: 2, filled: 0 },
    ],
    parcels: [
      { x: 140, y: 455 },
      { x: 380, y: 455 },
      { x: 580, y: 455 },
      { x: 820, y: 455 },
    ],
    rechargeStations: [
      { id: "rs1", x: 255, y: 455 },
      { id: "rs2", x: 705, y: 455 },
    ],
    icebergs: [
      { x: 260, y: 375, variant: "small", pattern: "horizontal", speed: 65, range: 110, dir: 1 },
      { x: 700, y: 375, variant: "large", pattern: "horizontal", speed: 55, range: 120, dir: -1 },
    ],
    loseOnHit: false,
    hasTutorial: false,
  },
];
    labels.forEach((lbl, i) => {
      drawButton(300 + i * 190, 360, 170, 44, lbl, endScreenIndex === i);
    });
    return;
  }
  const handler = STATE_HANDLERS[currentState  {
    id: 3,
    name: "ABYSSAL CALVING",
    floe: { x: 480, y: 455 },
    pumps: [
      { id: "p1", x: 140, y: 310, tiltAngle: Math.PI / 2, direction: 1, active: true, cisternId: "c1" },
      { id: "p2", x: 370, y: 310, tiltAngle: -Math.PI / 2, direction: -1, active: true, cisternId: "c2" },
      { id: "p3", x: 590, y: 310, tiltAngle: Math.PI, direction: 1, active: true, cisternId: "c3" },
      { id: "p4", x: 820, y: 310, tiltAngle: Math.PI / 2, direction: -1, active: true, cisternId: "c4" },
    ],
    cisterns: [
      { id: "c1", x: 140, y: 195, required: 2, filled: 0 },
      { id: "c2", x: 370, y: 195, required: 2, filled: 0 },
      { id: "c3", x: 590, y: 195, required: 2, filled: 0 },
      { id: "c4", x: 820, y: 195, required: 2, filled: 0 },
    ],
    parcels: [
      { x: 140, y: 455 },
      { x: 380, y: 455 },
      { x: 580, y: 455 },
      { x: 820, y: 455 },
    ],
    rechargeStations: [
      { id: "rs1", x: 255, y: 455 },
      { id: "rs2", x: 705, y: 455 },
    ],
    icebergs: [
      { x: 260, y: 375, variant: "small", pattern: "horizontal", speed: 65, range: 110, dir: 1 },
      { x: 700, y: 375, variant: "large", pattern: "horizontal", speed: 55, range: 120, dir: -1 },
    ],
    loseOnHit: false,
    hasTutorial: false,
  },
];
  ctx.fillStyle = "rgba(6, 16, 31, 0.72)";
  ctx.fillRect(180, 170, width - 360, 200);
  ctx.strokeStyle = CONFIG.palette.iceLight;
  ctx.lineWidth = 2;
  ctx.strokeRect(180, 170, width - 360, 200);

  ctx.textAlign = "center";
  ctx.fillStyle = CONFIG.palette.iceLight;
  ctx.font = "bold 32px monospace";
  ctx.fillText(handler.label, width / 2, 250);

  ctx.fillStyle = CONFIG.palette.warning;
  ctx.font = "bold 15px monospace";
  ctx.fillText("PRESS SPACE / P / R TO CONTINUE", width / 2, 315);
}

function render() {
  const { width } = CONFIG.resolution;
  const parallaxX = (Input.mouse.x - width / 2) * 0.08;
  renderBackdrop(DEFAULT_BACKDROP, parallaxX);
  renderStateScreen();

  // Logical mouse coordinates readout
  ctx.textAlign = "left";
  ctx.fillStyle = CONFIG.palette.snow;
  ctx.font = "12px monospace";
  ctx.fillText(`STATE: ${currentState} | MOUSE: (${Math.round(Input.mouse.x)}, ${Math.round(Input.mouse.y)}) | ~ / F1: SPRITES`, 16, 26);

  if (showSpriteDebug) {
    renderSpriteDebugOverlay();
  }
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

// --- Procedural Pixel-Art Sprite Generator ---
function createSpriteFromGrid(grid, colorMap) {
  const h = grid.length;
  const w = grid[0].length;
  const off = document.createElement("canvas");
  off.width = w;
  off.height = h;
  const octx = off.getContext("2d");
  octx.imageSmoothingEnabled = false;

  for (let y = 0; y < h; y++) {
    const row = grid[y  {
    id: 3,
    name: "ABYSSAL CALVING",
    floe: { x: 480, y: 455 },
    pumps: [
      { id: "p1", x: 140, y: 310, tiltAngle: Math.PI / 2, direction: 1, active: true, cisternId: "c1" },
      { id: "p2", x: 370, y: 310, tiltAngle: -Math.PI / 2, direction: -1, active: true, cisternId: "c2" },
      { id: "p3", x: 590, y: 310, tiltAngle: Math.PI, direction: 1, active: true, cisternId: "c3" },
      { id: "p4", x: 820, y: 310, tiltAngle: Math.PI / 2, direction: -1, active: true, cisternId: "c4" },
    ],
    cisterns: [
      { id: "c1", x: 140, y: 195, required: 2, filled: 0 },
      { id: "c2", x: 370, y: 195, required: 2, filled: 0 },
      { id: "c3", x: 590, y: 195, required: 2, filled: 0 },
      { id: "c4", x: 820, y: 195, required: 2, filled: 0 },
    ],
    parcels: [
      { x: 140, y: 455 },
      { x: 380, y: 455 },
      { x: 580, y: 455 },
      { x: 820, y: 455 },
    ],
    rechargeStations: [
      { id: "rs1", x: 255, y: 455 },
      { id: "rs2", x: 705, y: 455 },
    ],
    icebergs: [
      { x: 260, y: 375, variant: "small", pattern: "horizontal", speed: 65, range: 110, dir: 1 },
      { x: 700, y: 375, variant: "large", pattern: "horizontal", speed: 55, range: 120, dir: -1 },
    ],
    loseOnHit: false,
    hasTutorial: false,
  },
];
    for (let x = 0; x < w; x++) {
      const ch = row[x  {
    id: 3,
    name: "ABYSSAL CALVING",
    floe: { x: 480, y: 455 },
    pumps: [
      { id: "p1", x: 140, y: 310, tiltAngle: Math.PI / 2, direction: 1, active: true, cisternId: "c1" },
      { id: "p2", x: 370, y: 310, tiltAngle: -Math.PI / 2, direction: -1, active: true, cisternId: "c2" },
      { id: "p3", x: 590, y: 310, tiltAngle: Math.PI, direction: 1, active: true, cisternId: "c3" },
      { id: "p4", x: 820, y: 310, tiltAngle: Math.PI / 2, direction: -1, active: true, cisternId: "c4" },
    ],
    cisterns: [
      { id: "c1", x: 140, y: 195, required: 2, filled: 0 },
      { id: "c2", x: 370, y: 195, required: 2, filled: 0 },
      { id: "c3", x: 590, y: 195, required: 2, filled: 0 },
      { id: "c4", x: 820, y: 195, required: 2, filled: 0 },
    ],
    parcels: [
      { x: 140, y: 455 },
      { x: 380, y: 455 },
      { x: 580, y: 455 },
      { x: 820, y: 455 },
    ],
    rechargeStations: [
      { id: "rs1", x: 255, y: 455 },
      { id: "rs2", x: 705, y: 455 },
    ],
    icebergs: [
      { x: 260, y: 375, variant: "small", pattern: "horizontal", speed: 65, range: 110, dir: 1 },
      { x: 700, y: 375, variant: "large", pattern: "horizontal", speed: 55, range: 120, dir: -1 },
    ],
    loseOnHit: false,
    hasTutorial: false,
  },
];
      if (ch === "." || !colorMap[ch]) continue;
      octx.fillStyle = colorMap[ch  {
    id: 3,
    name: "ABYSSAL CALVING",
    floe: { x: 480, y: 455 },
    pumps: [
      { id: "p1", x: 140, y: 310, tiltAngle: Math.PI / 2, direction: 1, active: true, cisternId: "c1" },
      { id: "p2", x: 370, y: 310, tiltAngle: -Math.PI / 2, direction: -1, active: true, cisternId: "c2" },
      { id: "p3", x: 590, y: 310, tiltAngle: Math.PI, direction: 1, active: true, cisternId: "c3" },
      { id: "p4", x: 820, y: 310, tiltAngle: Math.PI / 2, direction: -1, active: true, cisternId: "c4" },
    ],
    cisterns: [
      { id: "c1", x: 140, y: 195, required: 2, filled: 0 },
      { id: "c2", x: 370, y: 195, required: 2, filled: 0 },
      { id: "c3", x: 590, y: 195, required: 2, filled: 0 },
      { id: "c4", x: 820, y: 195, required: 2, filled: 0 },
    ],
    parcels: [
      { x: 140, y: 455 },
      { x: 380, y: 455 },
      { x: 580, y: 455 },
      { x: 820, y: 455 },
    ],
    rechargeStations: [
      { id: "rs1", x: 255, y: 455 },
      { id: "rs2", x: 705, y: 455 },
    ],
    icebergs: [
      { x: 260, y: 375, variant: "small", pattern: "horizontal", speed: 65, range: 110, dir: 1 },
      { x: 700, y: 375, variant: "large", pattern: "horizontal", speed: 55, range: 120, dir: -1 },
    ],
    loseOnHit: false,
    hasTutorial: false,
  },
];
      octx.fillRect(x, y, 1, 1);
    }
  }
  return off;
}

const SPRITE_COLORS = {
  N: CONFIG.palette.navy,
  D: CONFIG.palette.iceShadow,
  M: CONFIG.palette.iceMid,
  L: CONFIG.palette.iceLight,
  W: CONFIG.palette.snow,
  B: CONFIG.palette.brassDark,
  C: CONFIG.palette.brassMid,
  G: CONFIG.palette.brassLight,
  P: CONFIG.palette.pumpGlow,
  Q: CONFIG.palette.dashGlow,
  R: CONFIG.palette.danger,
  Y: CONFIG.palette.warning,
  K: CONFIG.palette.mountainDark,
  S: CONFIG.palette.mountainSnow,
};

const SPRITES = {
  rig: [
    createSpriteFromGrid([
      "....WWWWWWWW....",
      "..WWLLLLLLLLWW..",
      ".WLLMMMMMMMMLLW.",
      "WLLMNNBBBBNNMLLW",
      "DLMMNBGGGGGNMMMD",
      "DLMMNBCGCCGNMMMD",
      "DDMMNNBBBBNNMMDD",
      ".DDMMMMMMMMMMDD.",
      "..DDDDDDDDDDDD..",
      "...QQ......PP...",
    ], SPRITE_COLORS),
    createSpriteFromGrid([
      "....WWWWWWWW....",
      "..WWLLLLLLLLWW..",
      ".WLLMMMMMMMMLLW.",
      "WLLMNNBBBBNNMLLW",
      "DLMMNBCCCCGNMMMD",
      "DLMMNBGGGGGNMMMD",
      "DDMMNNBBBBNNMMDD",
      ".DDMMMMMMMMMMDD.",
      "..DDDDDDDDDDDD..",
      "...PP......QQ...",
    ], SPRITE_COLORS),
  ],
  pump: [
    createSpriteFromGrid([
      ".....YY.....",
      "....YYYY....",
      "..BBBBBBBB..",
      ".BCCCCCCCCB.",
      ".BCGGGGGGCB.",
      ".BCNNNNNNCB.",
      ".BCGGGGGGCB.",
      ".BCNNNNNNCB.",
      ".BCGGGGGGCB.",
      "..BBBBBBBB..",
    ], SPRITE_COLORS),
    createSpriteFromGrid([
      ".....YY.....",
      "....YYYY....",
      "..BBBBBBBB..",
      ".BCCCCCCCCB.",
      ".BCNNNNNNCB.",
      ".BCGGGGGGCB.",
      ".BCNNNNNNCB.",
      ".BCGGGGGGCB.",
      ".BCNNNNNNCB.",
      "..BBBBBBBB..",
    ], SPRITE_COLORS),
    createSpriteFromGrid([
      ".....YY.....",
      "....YYYY....",
      "..BBBBBBBB..",
      ".BCCCCCCCCB.",
      ".BCGGNNNGCB.",
      ".BCGNNNNGCB.",
      ".BCGGGGGGCB.",
      ".BCGNNNNGCB.",
      ".BCGGNNNGCB.",
      "..BBBBBBBB..",
    ], SPRITE_COLORS),
    createSpriteFromGrid([
      ".....YY.....",
      "....YYYY....",
      "..BBBBBBBB..",
      ".BCCCCCCCCB.",
      ".BCGNNNNGCB.",
      ".BCGGGGGGCB.",
      ".BCGNNNNGCB.",
      ".BCGGGGGGCB.",
      ".BCGNNNNGCB.",
      "..BBBBBBBB..",
    ], SPRITE_COLORS),
  ],
  parcel: createSpriteFromGrid([
    "..LLLL..",
    ".LWWWWL.",
    "LWWLLWWL",
    "LWLMMLLW",
    "LMMMMMML",
    ".LMMMML.",
    "..LLLL..",
  ], SPRITE_COLORS),
  icebergSmall: createSpriteFromGrid([
    "....WW....",
    "...WWWW...",
    "..WWLLWW..",
    ".WLLMMLLW.",
    "DLMMMMMMLD",
    "DDMMMMMMDD",
    ".DDDDDDDD.",
  ], SPRITE_COLORS),
  icebergLarge: createSpriteFromGrid([
    "......WW........",
    ".....WWWW...WW..",
    "....WWLLWW.WWWW.",
    "..WWWLLLLWWLLWW.",
    ".WLLLMMMMMMLLMMW",
    "WLLMMMMMMMMMMMML",
    "DMMMMMMMMMMMMMMD",
    "DDMMMMMMMMMMMMDD",
    ".DDDDDDDDDDDDDD.",
  ], SPRITE_COLORS),
  battery: createSpriteFromGrid([
    "..BBBB..",
    ".BYYYYB.",
    "BQQQQQQB",
    "BQQLLQQB",
    "BQQQQQQB",
    "BQQLLQQB",
    "BQQQQQQB",
    ".BBBBBB.",
  ], SPRITE_COLORS),
  cistern: createSpriteFromGrid([
    "..BBBBBBBBBB..",
    ".BCCCCCCCCCCB.",
    "BCNNNNNNNNNNCB",
    "BCNLLLLLLLLNCB",
    "BCNLMMMMMMLNCB",
    "BCNLMMMMMMLNCB",
    "BCNNNNNNNNNNCB",
    ".BBBBBBBBBBBB.",
  ], SPRITE_COLORS),
  rechargeStation: createSpriteFromGrid([
    "...PPPPPP...",
    "..PWWWWWWP..",
    ".PWWQQQQWWP.",
    "BCCCCCCCCCCB",
    "BCGGGGGGGGCB",
    "BCCCCCCCCCCB",
    "DDDDDDDDDDDD",
  ], SPRITE_COLORS),
  mountain: createSpriteFromGrid([
    ".......SS.......",
    "......SSSS......",
    ".....SSWWSS.....",
    "....SSWWWWSS....",
    "...KKSSWWSSKK...",
    "..KKKKSSSSKKKK..",
    ".KKKKKKKKKKKKKK.",
    "KKKKKKKKKKKKKKKK",
  ], SPRITE_COLORS),
};

function drawSprite(targetCtx, sprite, x, y, options = {}) {
  const {
    scale = 1,
    rotation = 0,
    flipX = false,
    flipY = false,
    glow = null,
    glowBlur = 8,
  } = options;

  targetCtx.save();
  targetCtx.translate(Math.round(x), Math.round(y));
  if (rotation !== 0) targetCtx.rotate(rotation);
  targetCtx.scale(flipX ? -scale : scale, flipY ? -scale : scale);

  if (glow) {
    targetCtx.shadowColor = glow;
    targetCtx.shadowBlur = glowBlur;
  }

  targetCtx.drawImage(sprite, -sprite.width / 2, -sprite.height / 2);
  targetCtx.restore();
}

let showSpriteDebug = false;
window.addEventListener("keydown", (e) => {
  if (e.code === "Backquote" || e.code === "F1") {
    e.preventDefault();
    showSpriteDebug = !showSpriteDebug;
  }
});

function renderSpriteDebugOverlay() {
  const { width, height } = CONFIG.resolution;
  ctx.fillStyle = "rgba(6, 16, 31, 0.92)";
  ctx.fillRect(0, 0, width, height);

  ctx.textAlign = "left";
  ctx.fillStyle = CONFIG.palette.iceLight;
  ctx.font = "bold 16px monospace";
  ctx.fillText("DEBUG SPRITE SHEET (PRESS ` OR F1 TO CLOSE)", 24, 34);

  const entries = [
    ["rig[0]", SPRITES.rig[0]],
    ["rig[1]", SPRITES.rig[1]],
    ["pump[0]", SPRITES.pump[0]],
    ["pump[1]", SPRITES.pump[1]],
    ["pump[2]", SPRITES.pump[2]],
    ["pump[3]", SPRITES.pump[3]],
    ["parcel", SPRITES.parcel],
    ["icebergSmall", SPRITES.icebergSmall],
    ["icebergLarge", SPRITES.icebergLarge],
    ["battery", SPRITES.battery],
    ["cistern", SPRITES.cistern],
    ["rechargeStation", SPRITES.rechargeStation],
    ["mountain", SPRITES.mountain],
    {
    id: 3,
    name: "ABYSSAL CALVING",
    floe: { x: 480, y: 455 },
    pumps: [
      { id: "p1", x: 140, y: 310, tiltAngle: Math.PI / 2, direction: 1, active: true, cisternId: "c1" },
      { id: "p2", x: 370, y: 310, tiltAngle: -Math.PI / 2, direction: -1, active: true, cisternId: "c2" },
      { id: "p3", x: 590, y: 310, tiltAngle: Math.PI, direction: 1, active: true, cisternId: "c3" },
      { id: "p4", x: 820, y: 310, tiltAngle: Math.PI / 2, direction: -1, active: true, cisternId: "c4" },
    ],
    cisterns: [
      { id: "c1", x: 140, y: 195, required: 2, filled: 0 },
      { id: "c2", x: 370, y: 195, required: 2, filled: 0 },
      { id: "c3", x: 590, y: 195, required: 2, filled: 0 },
      { id: "c4", x: 820, y: 195, required: 2, filled: 0 },
    ],
    parcels: [
      { x: 140, y: 455 },
      { x: 380, y: 455 },
      { x: 580, y: 455 },
      { x: 820, y: 455 },
    ],
    rechargeStations: [
      { id: "rs1", x: 255, y: 455 },
      { id: "rs2", x: 705, y: 455 },
    ],
    icebergs: [
      { x: 260, y: 375, variant: "small", pattern: "horizontal", speed: 65, range: 110, dir: 1 },
      { x: 700, y: 375, variant: "large", pattern: "horizontal", speed: 55, range: 120, dir: -1 },
    ],
    loseOnHit: false,
    hasTutorial: false,
  },
];

  const cols = 5;
  const startX = 100;
  const startY = 105;
  const cellW = 180;
  const cellH = 130;

  entries.forEach(([name, sprite], i) => {
    const col = i % cols;
    const row = Math.floor(i / cols);
    const cx = startX + col * cellW;
    const cy = startY + row * cellH;

    drawSprite(ctx, sprite, cx, cy, { scale: 4, glow: CONFIG.palette.iceLight, glowBlur: 6 });

    ctx.textAlign = "center";
    ctx.fillStyle = CONFIG.palette.snow;
    ctx.font = "12px monospace";
    ctx.fillText(`${name} (${sprite.width}x${sprite.height})`, cx, cy + 44);
  });
}

// --- Data-Driven Icy Backdrop ---
const DEFAULT_BACKDROP = {
  skyTop: CONFIG.palette.abyss,
  skyMid: CONFIG.palette.navy,
  skyBottom: CONFIG.palette.deepWater,
  auroraColors: ["rgba(72, 181, 214, 0.14)", "rgba(125, 255, 179, 0.08)"],
  mountainLayers: [
    {
      parallax: 0.15,
      baseY: 165,
      color: CONFIG.palette.mountainDark,
      snowColor: CONFIG.palette.mountainSnow,
      peaks: [
        { x: 90, w: 220, h: 95 },
        { x: 310, w: 260, h: 115 },
        { x: 560, w: 240, h: 100 },
        { x: 820, w: 260, h: 110 },
      ],
    },
    {
      parallax: 0.35,
      baseY: 178,
      color: CONFIG.palette.mountainMid,
      snowColor: CONFIG.palette.snow,
      peaks: [
        { x: 40, w: 180, h: 72 },
        { x: 230, w: 200, h: 82 },
        { x: 450, w: 210, h: 76 },
        { x: 690, w: 220, h: 88 },
        { x: 910, w: 180, h: 70 },
      ],
    },
  ],
  waterTopY: 178,
  channels: [
    { x: 40, y: 410, w: 880, h: 92, speed: 36, dir: 1 },
  ],
};

const snowParticles = Array.from({ length: 70 }, () => ({
  x: Math.random() * CONFIG.resolution.width,
  y: Math.random() * CONFIG.resolution.height,
  vx: -10 - Math.random() * 14,
  vy: 18 + Math.random() * 22,
  size: Math.random() > 0.7 ? 2 : 1,
}));

let backdropTime = 0;

function updateBackdrop(dt) {
  backdropTime += dt;
  const { width, height } = CONFIG.resolution;
  for (const s of snowParticles) {
    s.x += s.vx * dt;
    s.y += s.vy * dt;
    if (s.x < 0) s.x = width;
    if (s.y > height) {
      s.y = 0;
      s.x = Math.random() * width;
    }
  }
}

function renderBackdrop(backdrop = DEFAULT_BACKDROP, parallaxX = 0) {
  const { width, height } = CONFIG.resolution;

  // 1. Gradient sky
  const skyGrad = ctx.createLinearGradient(0, 0, 0, backdrop.waterTopY);
  skyGrad.addColorStop(0, backdrop.skyTop);
  skyGrad.addColorStop(0.6, backdrop.skyMid);
  skyGrad.addColorStop(1, backdrop.skyBottom);
  ctx.fillStyle = skyGrad;
  ctx.fillRect(0, 0, width, backdrop.waterTopY);

  // Subtle aurora
  for (let x = 0; x < width; x += 8) {
    const wave = Math.sin(x * 0.018 + backdropTime * 0.85) * 10;
    ctx.fillStyle = backdrop.auroraColors[0  {
    id: 3,
    name: "ABYSSAL CALVING",
    floe: { x: 480, y: 455 },
    pumps: [
      { id: "p1", x: 140, y: 310, tiltAngle: Math.PI / 2, direction: 1, active: true, cisternId: "c1" },
      { id: "p2", x: 370, y: 310, tiltAngle: -Math.PI / 2, direction: -1, active: true, cisternId: "c2" },
      { id: "p3", x: 590, y: 310, tiltAngle: Math.PI, direction: 1, active: true, cisternId: "c3" },
      { id: "p4", x: 820, y: 310, tiltAngle: Math.PI / 2, direction: -1, active: true, cisternId: "c4" },
    ],
    cisterns: [
      { id: "c1", x: 140, y: 195, required: 2, filled: 0 },
      { id: "c2", x: 370, y: 195, required: 2, filled: 0 },
      { id: "c3", x: 590, y: 195, required: 2, filled: 0 },
      { id: "c4", x: 820, y: 195, required: 2, filled: 0 },
    ],
    parcels: [
      { x: 140, y: 455 },
      { x: 380, y: 455 },
      { x: 580, y: 455 },
      { x: 820, y: 455 },
    ],
    rechargeStations: [
      { id: "rs1", x: 255, y: 455 },
      { id: "rs2", x: 705, y: 455 },
    ],
    icebergs: [
      { x: 260, y: 375, variant: "small", pattern: "horizontal", speed: 65, range: 110, dir: 1 },
      { x: 700, y: 375, variant: "large", pattern: "horizontal", speed: 55, range: 120, dir: -1 },
    ],
    loseOnHit: false,
    hasTutorial: false,
  },
];
    ctx.fillRect(x, Math.round(38 + wave), 8, 20);
    ctx.fillStyle = backdrop.auroraColors[1  {
    id: 3,
    name: "ABYSSAL CALVING",
    floe: { x: 480, y: 455 },
    pumps: [
      { id: "p1", x: 140, y: 310, tiltAngle: Math.PI / 2, direction: 1, active: true, cisternId: "c1" },
      { id: "p2", x: 370, y: 310, tiltAngle: -Math.PI / 2, direction: -1, active: true, cisternId: "c2" },
      { id: "p3", x: 590, y: 310, tiltAngle: Math.PI, direction: 1, active: true, cisternId: "c3" },
      { id: "p4", x: 820, y: 310, tiltAngle: Math.PI / 2, direction: -1, active: true, cisternId: "c4" },
    ],
    cisterns: [
      { id: "c1", x: 140, y: 195, required: 2, filled: 0 },
      { id: "c2", x: 370, y: 195, required: 2, filled: 0 },
      { id: "c3", x: 590, y: 195, required: 2, filled: 0 },
      { id: "c4", x: 820, y: 195, required: 2, filled: 0 },
    ],
    parcels: [
      { x: 140, y: 455 },
      { x: 380, y: 455 },
      { x: 580, y: 455 },
      { x: 820, y: 455 },
    ],
    rechargeStations: [
      { id: "rs1", x: 255, y: 455 },
      { id: "rs2", x: 705, y: 455 },
    ],
    icebergs: [
      { x: 260, y: 375, variant: "small", pattern: "horizontal", speed: 65, range: 110, dir: 1 },
      { x: 700, y: 375, variant: "large", pattern: "horizontal", speed: 55, range: 120, dir: -1 },
    ],
    loseOnHit: false,
    hasTutorial: false,
  },
];
    ctx.fillRect(x, Math.round(46 + wave), 8, 10);
  }

  // 2. Layered snow-covered mountains with parallax
  for (const layer of backdrop.mountainLayers) {
    const shift = -(parallaxX * layer.parallax);
    for (const pk of layer.peaks) {
      const px = pk.x + shift;
      const half = pk.w / 2;
      const topY = layer.baseY - pk.h;

      ctx.fillStyle = layer.color;
      ctx.beginPath();
      ctx.moveTo(px - half, layer.baseY);
      ctx.lineTo(px, topY);
      ctx.lineTo(px + half, layer.baseY);
      ctx.closePath();
      ctx.fill();

      // Snow cap
      ctx.fillStyle = layer.snowColor;
      ctx.beginPath();
      ctx.moveTo(px, topY);
      ctx.lineTo(px - half * 0.28, topY + pk.h * 0.28);
      ctx.lineTo(px, topY + pk.h * 0.21);
      ctx.lineTo(px + half * 0.28, topY + pk.h * 0.28);
      ctx.closePath();
      ctx.fill();
    }
  }

  // 3. Fjord water & animated water channels
  ctx.fillStyle = CONFIG.palette.deepWater;
  ctx.fillRect(0, backdrop.waterTopY, width, height - backdrop.waterTopY);

  // Scrolling wave lines
  ctx.fillStyle = CONFIG.palette.midWater;
  for (let y = backdrop.waterTopY + 14; y < height; y += 22) {
    const offset = Math.floor((backdropTime * 22 + y * 3) % 64);
    for (let x = -offset; x < width; x += 64) {
      ctx.fillRect(x, y, 28, 2);
    }
  }

  // Data-driven channels
  for (const ch of backdrop.channels) {
    ctx.fillStyle = CONFIG.palette.channelWater;
    ctx.fillRect(ch.x, ch.y, ch.w, ch.h);

    ctx.fillStyle = CONFIG.palette.iceShadow;
    ctx.fillRect(ch.x, ch.y - 3, ch.w, 3);
    ctx.fillRect(ch.x, ch.y + ch.h, ch.w, 3);

    // Shimmer & scrolling wave lines inside channel
    const scroll = backdropTime * ch.speed * ch.dir;
    ctx.fillStyle = CONFIG.palette.waterFoam;
    for (let x = ch.x + 16; x < ch.x + ch.w - 16; x += 56) {
      const wx = ch.x + (((x - ch.x + scroll) % ch.w + ch.w) % ch.w);
      const wy = ch.y + ch.h / 2;
      ctx.fillRect(Math.floor(wx), Math.floor(wy - 4), 10, 2);
      ctx.fillRect(Math.floor(wx + 6 * ch.dir), Math.floor(wy + 4), 8, 2);
    }
  }

  // 4. Drifting snow particles
  ctx.fillStyle = "rgba(238, 248, 255, 0.65)";
  for (const s of snowParticles) {
    ctx.fillRect(Math.round(s.x), Math.round(s.y), s.size, s.size);
  }
}

// --- Player Rig Physics & Navigable Channels ---
const playerRig = {
  x: 480,
  y: 440,
  vx: 0,
  vy: 0,
  radius: 18,
  accel: 920,
  drag: 6.5,
  maxSpeed: 210,
  flipX: false,
  wakeTimer: 0,
  wake: [],
  battery1: 100,
  battery2: 100,
  dashTimer: 0,
  dashCooldown: 0,
  lowPowerFlash: 0,
};

function initPlayerRig() {
  playerRig.x = 480;
  playerRig.y = 440;
  playerRig.vx = 0;
  playerRig.vy = 0;
  playerRig.wake = [  {
    id: 3,
    name: "ABYSSAL CALVING",
    floe: { x: 480, y: 455 },
    pumps: [
      { id: "p1", x: 140, y: 310, tiltAngle: Math.PI / 2, direction: 1, active: true, cisternId: "c1" },
      { id: "p2", x: 370, y: 310, tiltAngle: -Math.PI / 2, direction: -1, active: true, cisternId: "c2" },
      { id: "p3", x: 590, y: 310, tiltAngle: Math.PI, direction: 1, active: true, cisternId: "c3" },
      { id: "p4", x: 820, y: 310, tiltAngle: Math.PI / 2, direction: -1, active: true, cisternId: "c4" },
    ],
    cisterns: [
      { id: "c1", x: 140, y: 195, required: 2, filled: 0 },
      { id: "c2", x: 370, y: 195, required: 2, filled: 0 },
      { id: "c3", x: 590, y: 195, required: 2, filled: 0 },
      { id: "c4", x: 820, y: 195, required: 2, filled: 0 },
    ],
    parcels: [
      { x: 140, y: 455 },
      { x: 380, y: 455 },
      { x: 580, y: 455 },
      { x: 820, y: 455 },
    ],
    rechargeStations: [
      { id: "rs1", x: 255, y: 455 },
      { id: "rs2", x: 705, y: 455 },
    ],
    icebergs: [
      { x: 260, y: 375, variant: "small", pattern: "horizontal", speed: 65, range: 110, dir: 1 },
      { x: 700, y: 375, variant: "large", pattern: "horizontal", speed: 55, range: 120, dir: -1 },
    ],
    loseOnHit: false,
    hasTutorial: false,
  },
];
  playerRig.battery1 = 100;
  playerRig.battery2 = 100;
  playerRig.dashTimer = 0;
  playerRig.dashCooldown = 0;
  playerRig.lowPowerFlash = 0;
}

function getTotalPower() {
  return playerRig.battery1 + playerRig.battery2;
}

function drainPower(amount) {
  if (getTotalPower() < amount) return false;
  if (playerRig.battery1 >= amount) {
    playerRig.battery1 -= amount;
  } else {
    const rem = amount - playerRig.battery1;
    playerRig.battery1 = 0;
    playerRig.battery2 = Math.max(0, playerRig.battery2 - rem);
  }
  return true;
}

function getBatteryColor(val) {
  if (val > 50) return CONFIG.palette.pumpGlow;
  if (val > 20) return CONFIG.palette.warning;
  return CONFIG.palette.danger;
}

function isInsideChannels(x, y, r, channels) {
  return channels.some(
    (ch) => x - r >= ch.x && x + r <= ch.x + ch.w && y - r >= ch.y && y + r <= ch.y + ch.h
  );
}

function clampToNearestChannel(x, y, r, channels) {
  let bestX = x;
  let bestY = y;
  let bestDist = Infinity;
  for (const ch of channels) {
    const cx = Math.max(ch.x + r, Math.min(ch.x + ch.w - r, x));
    const cy = Math.max(ch.y + r, Math.min(ch.y + ch.h - r, y));
    const d = Math.hypot(cx - x, cy - y);
    if (d < bestDist) {
      bestDist = d;
      bestX = cx;
      bestY = cy;
    }
  }
  return { x: bestX, y: bestY };
}

function updatePlayerRig(dt) {
  let ix = 0;
  let iy = 0;
  if (Input.anyPressed(CONFIG.keys.left) || CONFIG.keys.left.some((k) => Input.isDown(k))) ix -= 1;
  if (Input.anyPressed(CONFIG.keys.right) || CONFIG.keys.right.some((k) => Input.isDown(k))) ix += 1;
  if (Input.anyPressed(CONFIG.keys.up) || CONFIG.keys.up.some((k) => Input.isDown(k))) iy -= 1;
  if (Input.anyPressed(CONFIG.keys.down) || CONFIG.keys.down.some((k) => Input.isDown(k))) iy += 1;

  // Diagonal normalization
  if (ix !== 0 && iy !== 0) {
    const inv = 1 / Math.SQRT2;
    ix *= inv;
    iy *= inv;
  }

  if (ix !== 0) playerRig.flipX = ix < 0;

  if (playerRig.dashTimer > 0) playerRig.dashTimer -= dt;
  if (playerRig.dashCooldown > 0) playerRig.dashCooldown -= dt;
  if (playerRig.lowPowerFlash > 0) playerRig.lowPowerFlash -= dt;

  // Shift Dash
  if (Input.anyPressed(CONFIG.keys.dash) && playerRig.dashCooldown <= 0) {
    if (drainPower(CONFIG.battery.dashCost)) {
      playerRig.dashTimer = 0.2;
      playerRig.dashCooldown = 0.35;
      SFX.dash();
      emitParticleBurst("water_splash", playerRig.x, playerRig.y, 10);
    } else {
      playerRig.lowPowerFlash = 0.8;
      SFX.lowBattery();
    }
  }

  // Movement drains a trickle
  if (ix !== 0 || iy !== 0) {
    drainPower(4.5 * dt);
  }

  // Acceleration
  const activeMaxSpeed = playerRig.dashTimer > 0 ? 420 : playerRig.maxSpeed;
  const activeAccel = playerRig.dashTimer > 0 ? 2200 : playerRig.accel;
  playerRig.vx += ix * activeAccel * dt;
  playerRig.vy += iy * activeAccel * dt;

  // Exponential water drag when no input on axis
  const damping = Math.exp(-playerRig.drag * dt);
  if (ix === 0) playerRig.vx *= damping;
  if (iy === 0) playerRig.vy *= damping;

  // Speed cap
  const speed = Math.hypot(playerRig.vx, playerRig.vy);
  if (speed > activeMaxSpeed) {
    const scale = activeMaxSpeed / speed;
    playerRig.vx *= scale;
    playerRig.vy *= scale;
  }

  const channels = DEFAULT_BACKDROP.channels;

  // Smooth wall slide: resolve X then Y independently
  const nextX = playerRig.x + playerRig.vx * dt;
  if (isInsideChannels(nextX, playerRig.y, playerRig.radius, channels)) {
    playerRig.x = nextX;
  } else {
    const clamped = clampToNearestChannel(nextX, playerRig.y, playerRig.radius, channels);
    playerRig.x = clamped.x;
    playerRig.vx = 0;
  }

  const nextY = playerRig.y + playerRig.vy * dt;
  if (isInsideChannels(playerRig.x, nextY, playerRig.radius, channels)) {
    playerRig.y = nextY;
  } else {
    const clamped = clampToNearestChannel(playerRig.x, nextY, playerRig.radius, channels);
    playerRig.y = clamped.y;
    playerRig.vy = 0;
  }

  // Wake / trail effect
  if (speed > 24) {
    playerRig.wakeTimer -= dt;
    if (playerRig.wakeTimer <= 0) {
      playerRig.wakeTimer = 0.045;
      playerRig.wake.push({
        x: playerRig.x - (playerRig.vx / speed) * 14,
        y: playerRig.y + 8,
        life: 0.45,
        maxLife: 0.45,
        size: 6,
      });
    }
  }

  for (let i = playerRig.wake.length - 1; i >= 0; i--) {
    const w = playerRig.wake[i  {
    id: 3,
    name: "ABYSSAL CALVING",
    floe: { x: 480, y: 455 },
    pumps: [
      { id: "p1", x: 140, y: 310, tiltAngle: Math.PI / 2, direction: 1, active: true, cisternId: "c1" },
      { id: "p2", x: 370, y: 310, tiltAngle: -Math.PI / 2, direction: -1, active: true, cisternId: "c2" },
      { id: "p3", x: 590, y: 310, tiltAngle: Math.PI, direction: 1, active: true, cisternId: "c3" },
      { id: "p4", x: 820, y: 310, tiltAngle: Math.PI / 2, direction: -1, active: true, cisternId: "c4" },
    ],
    cisterns: [
      { id: "c1", x: 140, y: 195, required: 2, filled: 0 },
      { id: "c2", x: 370, y: 195, required: 2, filled: 0 },
      { id: "c3", x: 590, y: 195, required: 2, filled: 0 },
      { id: "c4", x: 820, y: 195, required: 2, filled: 0 },
    ],
    parcels: [
      { x: 140, y: 455 },
      { x: 380, y: 455 },
      { x: 580, y: 455 },
      { x: 820, y: 455 },
    ],
    rechargeStations: [
      { id: "rs1", x: 255, y: 455 },
      { id: "rs2", x: 705, y: 455 },
    ],
    icebergs: [
      { x: 260, y: 375, variant: "small", pattern: "horizontal", speed: 65, range: 110, dir: 1 },
      { x: 700, y: 375, variant: "large", pattern: "horizontal", speed: 55, range: 120, dir: -1 },
    ],
    loseOnHit: false,
    hasTutorial: false,
  },
];
    w.life -= dt;
    w.size += dt * 10;
    if (w.life <= 0) playerRig.wake.splice(i, 1);
  }
}

function renderPlayerRig() {
  // Wake trail
  for (const w of playerRig.wake) {
    const alpha = Math.max(0, w.life / w.maxLife) * 0.45;
    ctx.fillStyle = `rgba(140, 232, 255, ${alpha})`;
    ctx.fillRect(Math.round(w.x - w.size / 2), Math.round(w.y - 2), Math.round(w.size), 4);
  }

  // Gentle bobbing on water
  const bobY = Math.sin(backdropTime * 3.2) * 3;
  const frame = Math.floor(backdropTime * 5) % SPRITES.rig.length;
  drawSprite(ctx, SPRITES.rig[frame], playerRig.x, playerRig.y + bobY, {
    scale: 3,
    flipX: playerRig.flipX,
    glow: CONFIG.palette.dashGlow,
    glowBlur: 8,
  });
}

// --- Reusable Archimedes Screw-Pump System ---
function createPump({ id, x, y, tiltAngle = 0, direction = 1, active = true }) {
  return {
    id,
    x,
    y,
    tiltAngle,
    rotationPhase: 0,
    rotationSpeed: 6,
    direction, // 1 = forward, -1 = reverse
    active,
  };
}

let pumps = [  {
    id: 3,
    name: "ABYSSAL CALVING",
    floe: { x: 480, y: 455 },
    pumps: [
      { id: "p1", x: 140, y: 310, tiltAngle: Math.PI / 2, direction: 1, active: true, cisternId: "c1" },
      { id: "p2", x: 370, y: 310, tiltAngle: -Math.PI / 2, direction: -1, active: true, cisternId: "c2" },
      { id: "p3", x: 590, y: 310, tiltAngle: Math.PI, direction: 1, active: true, cisternId: "c3" },
      { id: "p4", x: 820, y: 310, tiltAngle: Math.PI / 2, direction: -1, active: true, cisternId: "c4" },
    ],
    cisterns: [
      { id: "c1", x: 140, y: 195, required: 2, filled: 0 },
      { id: "c2", x: 370, y: 195, required: 2, filled: 0 },
      { id: "c3", x: 590, y: 195, required: 2, filled: 0 },
      { id: "c4", x: 820, y: 195, required: 2, filled: 0 },
    ],
    parcels: [
      { x: 140, y: 455 },
      { x: 380, y: 455 },
      { x: 580, y: 455 },
      { x: 820, y: 455 },
    ],
    rechargeStations: [
      { id: "rs1", x: 255, y: 455 },
      { id: "rs2", x: 705, y: 455 },
    ],
    icebergs: [
      { x: 260, y: 375, variant: "small", pattern: "horizontal", speed: 65, range: 110, dir: 1 },
      { x: 700, y: 375, variant: "large", pattern: "horizontal", speed: 55, range: 120, dir: -1 },
    ],
    loseOnHit: false,
    hasTutorial: false,
  },
];
let selectedPumpId = null;

const LEVELS = [
  {
    id: 1,
    name: "FROZEN INLET",
    floe: { x: 480, y: 440 },
    pumps: [{ id: "p1", x: 480, y: 310, tiltAngle: Math.PI / 2, direction: 1, active: true }],
    cisterns: [{ id: "c1", x: 480, y: 195, required: 2, filled: 0 }],
    parcels: [{ x: 300, y: 455 }],
    icebergs: [],
    hasTutorial: true,
  },
  {
    id: 2,
    name: "GLACIER LOCK",
    floe: { x: 480, y: 440 },
    pumps: [
      { id: "p1", x: 320, y: 310, tiltAngle: Math.PI / 2, direction: 1, active: true },
      { id: "p2", x: 640, y: 310, tiltAngle: -Math.PI / 2, direction: -1, active: true },
    ],
    cisterns: [
      { id: "c1", x: 320, y: 195, required: 2, filled: 0 },
      { id: "c2", x: 640, y: 195, required: 2, filled: 0 },
    ],
    parcels: [{ x: 240, y: 455 }, { x: 720, y: 455 }],
    icebergs: [],
    hasTutorial: false,
  },
  {
    id: 3,
    name: "ABYSSAL CALVING",
    floe: { x: 480, y: 455 },
    pumps: [
      { id: "p1", x: 140, y: 310, tiltAngle: Math.PI / 2, direction: 1, active: true, cisternId: "c1" },
      { id: "p2", x: 370, y: 310, tiltAngle: -Math.PI / 2, direction: -1, active: true, cisternId: "c2" },
      { id: "p3", x: 590, y: 310, tiltAngle: Math.PI, direction: 1, active: true, cisternId: "c3" },
      { id: "p4", x: 820, y: 310, tiltAngle: Math.PI / 2, direction: -1, active: true, cisternId: "c4" },
    ],
    cisterns: [
      { id: "c1", x: 140, y: 195, required: 2, filled: 0 },
      { id: "c2", x: 370, y: 195, required: 2, filled: 0 },
      { id: "c3", x: 590, y: 195, required: 2, filled: 0 },
      { id: "c4", x: 820, y: 195, required: 2, filled: 0 },
    ],
    parcels: [
      { x: 140, y: 455 },
      { x: 380, y: 455 },
      { x: 580, y: 455 },
      { x: 820, y: 455 },
    ],
    rechargeStations: [
      { id: "rs1", x: 255, y: 455 },
      { id: "rs2", x: 705, y: 455 },
    ],
    icebergs: [
      { x: 260, y: 375, variant: "small", pattern: "horizontal", speed: 65, range: 110, dir: 1 },
      { x: 700, y: 375, variant: "large", pattern: "horizontal", speed: 55, range: 120, dir: -1 },
    ],
    loseOnHit: false,
    hasTutorial: false,
  },
];

let tutorialStep = 0;
const TUTORIAL_PROMPTS = [
  "Move with WASD",
  "Collect water",
  "Press E to rotate the pump",
  "Watch your battery — deliver to the cistern!",
  {
    id: 3,
    name: "ABYSSAL CALVING",
    floe: { x: 480, y: 455 },
    pumps: [
      { id: "p1", x: 140, y: 310, tiltAngle: Math.PI / 2, direction: 1, active: true, cisternId: "c1" },
      { id: "p2", x: 370, y: 310, tiltAngle: -Math.PI / 2, direction: -1, active: true, cisternId: "c2" },
      { id: "p3", x: 590, y: 310, tiltAngle: Math.PI, direction: 1, active: true, cisternId: "c3" },
      { id: "p4", x: 820, y: 310, tiltAngle: Math.PI / 2, direction: -1, active: true, cisternId: "c4" },
    ],
    cisterns: [
      { id: "c1", x: 140, y: 195, required: 2, filled: 0 },
      { id: "c2", x: 370, y: 195, required: 2, filled: 0 },
      { id: "c3", x: 590, y: 195, required: 2, filled: 0 },
      { id: "c4", x: 820, y: 195, required: 2, filled: 0 },
    ],
    parcels: [
      { x: 140, y: 455 },
      { x: 380, y: 455 },
      { x: 580, y: 455 },
      { x: 820, y: 455 },
    ],
    rechargeStations: [
      { id: "rs1", x: 255, y: 455 },
      { id: "rs2", x: 705, y: 455 },
    ],
    icebergs: [
      { x: 260, y: 375, variant: "small", pattern: "horizontal", speed: 65, range: 110, dir: 1 },
      { x: 700, y: 375, variant: "large", pattern: "horizontal", speed: 55, range: 120, dir: -1 },
    ],
    loseOnHit: false,
    hasTutorial: false,
  },
];

function updateTutorial() {
  const lvl = LEVELS[selectedLevelIndex  {
    id: 3,
    name: "ABYSSAL CALVING",
    floe: { x: 480, y: 455 },
    pumps: [
      { id: "p1", x: 140, y: 310, tiltAngle: Math.PI / 2, direction: 1, active: true, cisternId: "c1" },
      { id: "p2", x: 370, y: 310, tiltAngle: -Math.PI / 2, direction: -1, active: true, cisternId: "c2" },
      { id: "p3", x: 590, y: 310, tiltAngle: Math.PI, direction: 1, active: true, cisternId: "c3" },
      { id: "p4", x: 820, y: 310, tiltAngle: Math.PI / 2, direction: -1, active: true, cisternId: "c4" },
    ],
    cisterns: [
      { id: "c1", x: 140, y: 195, required: 2, filled: 0 },
      { id: "c2", x: 370, y: 195, required: 2, filled: 0 },
      { id: "c3", x: 590, y: 195, required: 2, filled: 0 },
      { id: "c4", x: 820, y: 195, required: 2, filled: 0 },
    ],
    parcels: [
      { x: 140, y: 455 },
      { x: 380, y: 455 },
      { x: 580, y: 455 },
      { x: 820, y: 455 },
    ],
    rechargeStations: [
      { id: "rs1", x: 255, y: 455 },
      { id: "rs2", x: 705, y: 455 },
    ],
    icebergs: [
      { x: 260, y: 375, variant: "small", pattern: "horizontal", speed: 65, range: 110, dir: 1 },
      { x: 700, y: 375, variant: "large", pattern: "horizontal", speed: 55, range: 120, dir: -1 },
    ],
    loseOnHit: false,
    hasTutorial: false,
  },
];
  if (!lvl || !lvl.hasTutorial) return;

  if (tutorialStep === 0 && Math.hypot(playerRig.vx, playerRig.vy) > 20) {
    tutorialStep = 1;
  } else if (tutorialStep === 1 && parcels.some((p) => p.state === PARCEL_STATES.CARRIED)) {
    tutorialStep = 2;
  } else if (tutorialStep === 2 && Input.anyPressed(CONFIG.keys.rotateCW)) {
    tutorialStep = 3;
  }
}

function renderTutorialBanner() {
  const lvl = LEVELS[selectedLevelIndex  {
    id: 3,
    name: "ABYSSAL CALVING",
    floe: { x: 480, y: 455 },
    pumps: [
      { id: "p1", x: 140, y: 310, tiltAngle: Math.PI / 2, direction: 1, active: true, cisternId: "c1" },
      { id: "p2", x: 370, y: 310, tiltAngle: -Math.PI / 2, direction: -1, active: true, cisternId: "c2" },
      { id: "p3", x: 590, y: 310, tiltAngle: Math.PI, direction: 1, active: true, cisternId: "c3" },
      { id: "p4", x: 820, y: 310, tiltAngle: Math.PI / 2, direction: -1, active: true, cisternId: "c4" },
    ],
    cisterns: [
      { id: "c1", x: 140, y: 195, required: 2, filled: 0 },
      { id: "c2", x: 370, y: 195, required: 2, filled: 0 },
      { id: "c3", x: 590, y: 195, required: 2, filled: 0 },
      { id: "c4", x: 820, y: 195, required: 2, filled: 0 },
    ],
    parcels: [
      { x: 140, y: 455 },
      { x: 380, y: 455 },
      { x: 580, y: 455 },
      { x: 820, y: 455 },
    ],
    rechargeStations: [
      { id: "rs1", x: 255, y: 455 },
      { id: "rs2", x: 705, y: 455 },
    ],
    icebergs: [
      { x: 260, y: 375, variant: "small", pattern: "horizontal", speed: 65, range: 110, dir: 1 },
      { x: 700, y: 375, variant: "large", pattern: "horizontal", speed: 55, range: 120, dir: -1 },
    ],
    loseOnHit: false,
    hasTutorial: false,
  },
];
  if (!lvl || !lvl.hasTutorial || tutorialStep >= TUTORIAL_PROMPTS.length) return;

  const { width } = CONFIG.resolution;
  const text = `TUTORIAL: ${TUTORIAL_PROMPTS[tutorialStep]}`;
  ctx.fillStyle = "rgba(6, 16, 31, 0.85)";
  ctx.fillRect(230, 64, width - 460, 32);
  ctx.strokeStyle = CONFIG.palette.warning;
  ctx.lineWidth = 1.5;
  ctx.strokeRect(230, 64, width - 460, 32);

  ctx.textAlign = "center";
  ctx.fillStyle = CONFIG.palette.warning;
  ctx.font = "bold 14px monospace";
  ctx.fillText(text, width / 2, 85);
}

let rechargeStations = [];

function initRechargeStations() {
  const lvl = LEVELS[selectedLevelIndex] || LEVELS[0];
  rechargeStations = lvl.rechargeStations || [];
}

function updateRechargeStations(dt) {
  for (const rs of rechargeStations) {
    if (Math.hypot(playerRig.x - rs.x, playerRig.y - rs.y) <= 44) {
      playerRig.battery1 = Math.min(100, playerRig.battery1 + 28 * dt);
      playerRig.battery2 = Math.min(100, playerRig.battery2 + 28 * dt);
    }
  }
}

function renderRechargeStations() {
  for (const rs of rechargeStations) {
    const docked = Math.hypot(playerRig.x - rs.x, playerRig.y - rs.y) <= 44;
    drawSprite(ctx, SPRITES.rechargeStation, rs.x, rs.y, {
      scale: 3.2,
      glow: docked ? CONFIG.palette.pumpGlow : CONFIG.palette.dashGlow,
      glowBlur: docked ? 14 : 6,
    });
    ctx.textAlign = "center";
    ctx.fillStyle = docked ? CONFIG.palette.pumpGlow : CONFIG.palette.snow;
    ctx.font = "bold 10px monospace";
    ctx.fillText(docked ? "CHARGING..." : "RECHARGE", rs.x, rs.y - 22);
  }
}

function initPumps() {
  const lvl = LEVELS[selectedLevelIndex] || LEVELS[0  {
    id: 3,
    name: "ABYSSAL CALVING",
    floe: { x: 480, y: 455 },
    pumps: [
      { id: "p1", x: 140, y: 310, tiltAngle: Math.PI / 2, direction: 1, active: true, cisternId: "c1" },
      { id: "p2", x: 370, y: 310, tiltAngle: -Math.PI / 2, direction: -1, active: true, cisternId: "c2" },
      { id: "p3", x: 590, y: 310, tiltAngle: Math.PI, direction: 1, active: true, cisternId: "c3" },
      { id: "p4", x: 820, y: 310, tiltAngle: Math.PI / 2, direction: -1, active: true, cisternId: "c4" },
    ],
    cisterns: [
      { id: "c1", x: 140, y: 195, required: 2, filled: 0 },
      { id: "c2", x: 370, y: 195, required: 2, filled: 0 },
      { id: "c3", x: 590, y: 195, required: 2, filled: 0 },
      { id: "c4", x: 820, y: 195, required: 2, filled: 0 },
    ],
    parcels: [
      { x: 140, y: 455 },
      { x: 380, y: 455 },
      { x: 580, y: 455 },
      { x: 820, y: 455 },
    ],
    rechargeStations: [
      { id: "rs1", x: 255, y: 455 },
      { id: "rs2", x: 705, y: 455 },
    ],
    icebergs: [
      { x: 260, y: 375, variant: "small", pattern: "horizontal", speed: 65, range: 110, dir: 1 },
      { x: 700, y: 375, variant: "large", pattern: "horizontal", speed: 55, range: 120, dir: -1 },
    ],
    loseOnHit: false,
    hasTutorial: false,
  },
];
  pumps = lvl.pumps.map((p) => createPump(p));
  selectedPumpId = pumps[0]?.id ?? null;
}

function getSelectedPump() {
  return pumps.find((p) => p.id === selectedPumpId) || pumps[0] || null;
}

function updatePump(pump, dt) {
  if (!pump.active) return;
  pump.rotationPhase += pump.direction * pump.rotationSpeed * dt;
}

function updatePumps(dt) {
  if (Input.wasPressed("Tab")) {
    const idx = pumps.findIndex((p) => p.id === selectedPumpId);
    if (pumps.length > 0) selectedPumpId = pumps[(idx + 1) % pumps.length].id;
  }
  for (let i = 0; i < pumps.length && i < 9; i++) {
    if (Input.wasPressed(`Digit${i + 1}`)) {
      selectedPumpId = pumps[i].id;
    }
  }

  if (Input.anyPressed(CONFIG.keys.rotateCW)) {
    const p = getSelectedPump();
    if (p) {
      p.tiltAngle += Math.PI / 2;
      p.direction = 1;
    }
  }
  if (Input.anyPressed(CONFIG.keys.rotateCCW)) {
    const p = getSelectedPump();
    if (p) {
      p.tiltAngle -= Math.PI / 2;
      p.direction = -1;
    }
  }

  if (Input.mouse.justClicked) {
    for (const p of pumps) {
      if (Math.hypot(Input.mouse.x - p.x, Input.mouse.y - p.y) <= 32) {
        if (selectedPumpId === p.id) {
          p.active = !p.active;
        } else {
          selectedPumpId = p.id;
        }
        break;
      }
    }
  }

  for (const p of pumps) {
    updatePump(p, dt);
    if (p.active) {
      drainPower(3.2 * dt);
    }
  }

  if (getTotalPower() <= 0) {
    gameOverReason = "BATTERIES DEPLETED — MACHINERY UNUSABLE";
    setState(STATES.GAME_OVER);
  }
}

function drawPump(pump, isSelected) {
  ctx.save();
  ctx.translate(Math.round(pump.x), Math.round(pump.y));

  // Selection reticle
  if (isSelected) {
    ctx.strokeStyle = CONFIG.palette.warning;
    ctx.lineWidth = 2;
    ctx.strokeRect(-26, -26, 52, 52);
  }

  ctx.rotate(pump.tiltAngle);

  // Outer brass housing
  ctx.fillStyle = CONFIG.palette.brassDark;
  ctx.fillRect(-16, -22, 32, 44);
  ctx.fillStyle = pump.active ? CONFIG.palette.brassMid : CONFIG.palette.navy;
  ctx.fillRect(-13, -19, 26, 38);

  // Animated spiral helix
  const phaseOffset = ((pump.rotationPhase % 10) + 10) % 10;
  ctx.fillStyle = pump.active ? CONFIG.palette.pumpGlow : CONFIG.palette.brassLight;
  for (let y = -16 + phaseOffset; y <= 16; y += 10) {
    ctx.fillRect(-10, Math.round(y), 20, 4);
  }

  // Pump rotation / direction indicator arrow
  ctx.fillStyle = pump.direction > 0 ? CONFIG.palette.pumpGlow : CONFIG.palette.warning;
  ctx.beginPath();
  ctx.moveTo(0, -30);
  ctx.lineTo(-7, -21);
  ctx.lineTo(7, -21);
  ctx.closePath();
  ctx.fill();

  ctx.restore();
}

function renderPumps() {
  for (const p of pumps) {
    drawPump(p, p.id === selectedPumpId);
  }
}

// --- Water Parcels & Cisterns ---
const PARCEL_STATES = {
  IN_CHANNEL: "IN_CHANNEL",
  CARRIED: "CARRIED",
  IN_PUMP: "IN_PUMP",
  DELIVERED: "DELIVERED",
  SPILLED: "SPILLED",
};

let cisterns = [  {
    id: 3,
    name: "ABYSSAL CALVING",
    floe: { x: 480, y: 455 },
    pumps: [
      { id: "p1", x: 140, y: 310, tiltAngle: Math.PI / 2, direction: 1, active: true, cisternId: "c1" },
      { id: "p2", x: 370, y: 310, tiltAngle: -Math.PI / 2, direction: -1, active: true, cisternId: "c2" },
      { id: "p3", x: 590, y: 310, tiltAngle: Math.PI, direction: 1, active: true, cisternId: "c3" },
      { id: "p4", x: 820, y: 310, tiltAngle: Math.PI / 2, direction: -1, active: true, cisternId: "c4" },
    ],
    cisterns: [
      { id: "c1", x: 140, y: 195, required: 2, filled: 0 },
      { id: "c2", x: 370, y: 195, required: 2, filled: 0 },
      { id: "c3", x: 590, y: 195, required: 2, filled: 0 },
      { id: "c4", x: 820, y: 195, required: 2, filled: 0 },
    ],
    parcels: [
      { x: 140, y: 455 },
      { x: 380, y: 455 },
      { x: 580, y: 455 },
      { x: 820, y: 455 },
    ],
    rechargeStations: [
      { id: "rs1", x: 255, y: 455 },
      { id: "rs2", x: 705, y: 455 },
    ],
    icebergs: [
      { x: 260, y: 375, variant: "small", pattern: "horizontal", speed: 65, range: 110, dir: 1 },
      { x: 700, y: 375, variant: "large", pattern: "horizontal", speed: 55, range: 120, dir: -1 },
    ],
    loseOnHit: false,
    hasTutorial: false,
  },
];
let parcels = [  {
    id: 3,
    name: "ABYSSAL CALVING",
    floe: { x: 480, y: 455 },
    pumps: [
      { id: "p1", x: 140, y: 310, tiltAngle: Math.PI / 2, direction: 1, active: true, cisternId: "c1" },
      { id: "p2", x: 370, y: 310, tiltAngle: -Math.PI / 2, direction: -1, active: true, cisternId: "c2" },
      { id: "p3", x: 590, y: 310, tiltAngle: Math.PI, direction: 1, active: true, cisternId: "c3" },
      { id: "p4", x: 820, y: 310, tiltAngle: Math.PI / 2, direction: -1, active: true, cisternId: "c4" },
    ],
    cisterns: [
      { id: "c1", x: 140, y: 195, required: 2, filled: 0 },
      { id: "c2", x: 370, y: 195, required: 2, filled: 0 },
      { id: "c3", x: 590, y: 195, required: 2, filled: 0 },
      { id: "c4", x: 820, y: 195, required: 2, filled: 0 },
    ],
    parcels: [
      { x: 140, y: 455 },
      { x: 380, y: 455 },
      { x: 580, y: 455 },
      { x: 820, y: 455 },
    ],
    rechargeStations: [
      { id: "rs1", x: 255, y: 455 },
      { id: "rs2", x: 705, y: 455 },
    ],
    icebergs: [
      { x: 260, y: 375, variant: "small", pattern: "horizontal", speed: 65, range: 110, dir: 1 },
      { x: 700, y: 375, variant: "large", pattern: "horizontal", speed: 55, range: 120, dir: -1 },
    ],
    loseOnHit: false,
    hasTutorial: false,
  },
];
let score = 0;
let deliveries = 0;
let consecutiveDeliveries = 0;
let levelTimer = 0;
let pauseMenuIndex = 0;

function restartLevel() {
  levelTimer = 0;
  initPlayerRig();
  initPumps();
  initCisternsAndParcels();
  initIcebergsAndZones();
  initRechargeStations();
}

function normalizeAngle(a) {
  let res = a % (Math.PI * 2);
  if (res > Math.PI) res -= Math.PI * 2;
  if (res < -Math.PI) res += Math.PI * 2;
  return res;
}

function isPumpAligned(pump) {
  return pump.active && pump.direction === 1 && Math.abs(normalizeAngle(pump.tiltAngle)) <= 0.35;
}

function initCisternsAndParcels() {
  const lvl = LEVELS[selectedLevelIndex] || LEVELS[0  {
    id: 3,
    name: "ABYSSAL CALVING",
    floe: { x: 480, y: 455 },
    pumps: [
      { id: "p1", x: 140, y: 310, tiltAngle: Math.PI / 2, direction: 1, active: true, cisternId: "c1" },
      { id: "p2", x: 370, y: 310, tiltAngle: -Math.PI / 2, direction: -1, active: true, cisternId: "c2" },
      { id: "p3", x: 590, y: 310, tiltAngle: Math.PI, direction: 1, active: true, cisternId: "c3" },
      { id: "p4", x: 820, y: 310, tiltAngle: Math.PI / 2, direction: -1, active: true, cisternId: "c4" },
    ],
    cisterns: [
      { id: "c1", x: 140, y: 195, required: 2, filled: 0 },
      { id: "c2", x: 370, y: 195, required: 2, filled: 0 },
      { id: "c3", x: 590, y: 195, required: 2, filled: 0 },
      { id: "c4", x: 820, y: 195, required: 2, filled: 0 },
    ],
    parcels: [
      { x: 140, y: 455 },
      { x: 380, y: 455 },
      { x: 580, y: 455 },
      { x: 820, y: 455 },
    ],
    rechargeStations: [
      { id: "rs1", x: 255, y: 455 },
      { id: "rs2", x: 705, y: 455 },
    ],
    icebergs: [
      { x: 260, y: 375, variant: "small", pattern: "horizontal", speed: 65, range: 110, dir: 1 },
      { x: 700, y: 375, variant: "large", pattern: "horizontal", speed: 55, range: 120, dir: -1 },
    ],
    loseOnHit: false,
    hasTutorial: false,
  },
];
  deliveries = 0;
  consecutiveDeliveries = 0;
  levelComplete = false;
  tutorialStep = 0;
  cisterns = lvl.cisterns.map((c) => ({ ...c }));
  parcels = lvl.parcels.map((p) => createParcel(p.x, p.y));
}

function createParcel(x, y) {
  return {
    x,
    y,
    vx: 0,
    vy: 0,
    state: PARCEL_STATES.IN_CHANNEL,
    pumpId: null,
    progress: 0,
  };
}

function updateParcels(dt) {
  const ch = DEFAULT_BACKDROP.channels[0  {
    id: 3,
    name: "ABYSSAL CALVING",
    floe: { x: 480, y: 455 },
    pumps: [
      { id: "p1", x: 140, y: 310, tiltAngle: Math.PI / 2, direction: 1, active: true, cisternId: "c1" },
      { id: "p2", x: 370, y: 310, tiltAngle: -Math.PI / 2, direction: -1, active: true, cisternId: "c2" },
      { id: "p3", x: 590, y: 310, tiltAngle: Math.PI, direction: 1, active: true, cisternId: "c3" },
      { id: "p4", x: 820, y: 310, tiltAngle: Math.PI / 2, direction: -1, active: true, cisternId: "c4" },
    ],
    cisterns: [
      { id: "c1", x: 140, y: 195, required: 2, filled: 0 },
      { id: "c2", x: 370, y: 195, required: 2, filled: 0 },
      { id: "c3", x: 590, y: 195, required: 2, filled: 0 },
      { id: "c4", x: 820, y: 195, required: 2, filled: 0 },
    ],
    parcels: [
      { x: 140, y: 455 },
      { x: 380, y: 455 },
      { x: 580, y: 455 },
      { x: 820, y: 455 },
    ],
    rechargeStations: [
      { id: "rs1", x: 255, y: 455 },
      { id: "rs2", x: 705, y: 455 },
    ],
    icebergs: [
      { x: 260, y: 375, variant: "small", pattern: "horizontal", speed: 65, range: 110, dir: 1 },
      { x: 700, y: 375, variant: "large", pattern: "horizontal", speed: 55, range: 120, dir: -1 },
    ],
    loseOnHit: false,
    hasTutorial: false,
  },
];
  const carryingAny = parcels.some((p) => p.state === PARCEL_STATES.CARRIED);

  for (const p of parcels) {
    if (p.state === PARCEL_STATES.IN_CHANNEL) {
      p.x += ch.speed * ch.dir * 0.45 * dt;
      if (p.x > ch.x + ch.w - 20) p.x = ch.x + 20;
      if (p.x < ch.x + 20) p.x = ch.x + ch.w - 20;

      if (!carryingAny && Math.hypot(p.x - playerRig.x, p.y - playerRig.y) <= 30) {
        p.state = PARCEL_STATES.CARRIED;
      }
    } else if (p.state === PARCEL_STATES.CARRIED) {
      p.x = playerRig.x;
      p.y = playerRig.y - 24;

      // Check entry into any pump
      for (const pump of pumps) {
        if (Math.hypot(p.x - pump.x, p.y - pump.y) <= 52) {
          p.state = PARCEL_STATES.IN_PUMP;
          p.pumpId = pump.id;
          p.progress = 0;
          break;
        }
      }
    } else if (p.state === PARCEL_STATES.IN_PUMP) {
      const pump = pumps.find((pm) => pm.id === p.pumpId);
      if (!pump || !isPumpAligned(pump)) {
        // Failed alignment: spill parcel back toward channel
        p.state = PARCEL_STATES.SPILLED;
        p.vx = (Math.random() - 0.5) * 90;
        p.vy = 110;
        consecutiveDeliveries = 0;
        continue;
      }

      p.progress += dt * 0.85;
      const startY = pump.y + 22;
      const endY = pump.y - 75;
      p.y = startY + (endY - startY) * p.progress;
      p.x = pump.x + Math.sin(p.progress * Math.PI * 4) * 8;

      if (p.progress >= 1) {
        p.state = PARCEL_STATES.DELIVERED;
        const cistern = cisterns.find((c) => Math.abs(c.x - pump.x) < 40);
        if (cistern && cistern.filled < cistern.required) {
          cistern.filled += 1;
          deliveries += 1;
          consecutiveDeliveries += 1;
          const pts = 100 + (consecutiveDeliveries - 1) * 25;
          score += pts;
          SFX.delivery();
          emitParticleBurst("delivery_sparkle", cistern.x, cistern.y, 18);
          spawnFloatingText(cistern.x, cistern.y - 20, `+${pts}`);
        }
        // Respawn a new parcel in channel if more are needed
        if (cisterns.some((c) => c.filled < c.required)) {
          parcels.push(createParcel(ch.x + 40 + Math.random() * (ch.w - 80), ch.y + ch.h / 2));
        }
      }
    } else if (p.state === PARCEL_STATES.SPILLED) {
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.vy += 180 * dt;
      if (p.y >= ch.y + ch.h / 2) {
        p.y = ch.y + ch.h / 2;
        p.vx = 0;
        p.vy = 0;
        p.state = PARCEL_STATES.IN_CHANNEL;
      }
    }
  }

  // Check level clear
  if (cisterns.length > 0 && cisterns.every((c) => c.filled >= c.required)) {
    levelComplete = true;
    setState(STATES.LEVEL_CLEAR);
  }
}

function renderCisternsAndParcels() {
  // Cisterns with rising water level & completion glow
  for (const c of cisterns) {
    const complete = c.filled >= c.required;
    drawSprite(ctx, SPRITES.cistern, c.x, c.y, {
      scale: 3.5,
      glow: complete ? CONFIG.palette.pumpGlow : CONFIG.palette.iceLight,
      glowBlur: complete ? 16 : 6,
    });

    // Rising water level gauge inside cistern
    const ratio = Math.min(1, c.filled / c.required);
    const gaugeW = 28;
    const gaugeH = 14;
    const fillH = Math.round(gaugeH * ratio);
    ctx.fillStyle = CONFIG.palette.navy;
    ctx.fillRect(c.x - gaugeW / 2, c.y - gaugeH / 2, gaugeW, gaugeH);
    if (fillH > 0) {
      ctx.fillStyle = complete ? CONFIG.palette.pumpGlow : CONFIG.palette.iceLight;
      ctx.fillRect(c.x - gaugeW / 2, c.y + gaugeH / 2 - fillH, gaugeW, fillH);
    }

    ctx.textAlign = "center";
    ctx.fillStyle = complete ? CONFIG.palette.pumpGlow : CONFIG.palette.snow;
    ctx.font = "bold 13px monospace";
    ctx.fillText(`${c.filled}/${c.required}`, c.x, c.y - 24);
  }

  // Delivery & Score HUD
  ctx.textAlign = "right";
  ctx.fillStyle = CONFIG.palette.snow;
  ctx.font = "bold 14px monospace";
  const totalReq = cisterns.reduce((acc, c) => acc + c.required, 0);
  ctx.fillText(`DELIVERED: ${deliveries}/${totalReq}  |  STREAK: x${consecutiveDeliveries}  |  SCORE: ${score}`, CONFIG.resolution.width - 18, 26);

  // Parcels
  for (const p of parcels) {
    if (p.state === PARCEL_STATES.DELIVERED) continue;
    const glow =
      p.state === PARCEL_STATES.SPILLED
        ? CONFIG.palette.danger
        : p.state === PARCEL_STATES.IN_PUMP
          ? CONFIG.palette.pumpGlow
          : CONFIG.palette.iceLight;
    drawSprite(ctx, SPRITES.parcel, p.x, p.y, { scale: 2.5, glow, glowBlur: 6 });
  }
}

// --- Reusable Icebergs, Pixel-Mask Collision & Danger Zones ---
const spriteMasks = new WeakMap();

function getSpriteMask(sprite) {
  if (spriteMasks.has(sprite)) return spriteMasks.get(sprite);
  const octx = sprite.getContext("2d");
  const data = octx.getImageData(0, 0, sprite.width, sprite.height).data;
  const mask = new Uint8Array(sprite.width * sprite.height);
  for (let i = 0; i < mask.length; i++) {
    mask[i] = data[i * 4 + 3] > 20 ? 1 : 0;
  }
  spriteMasks.set(sprite, mask);
  return mask;
}

function createIceberg({ x, y, variant = "small", pattern = "horizontal", speed = 60, range = 140, dir = 1 }) {
  const sprite = variant === "large" ? SPRITES.icebergLarge : SPRITES.icebergSmall;
  const scale = 3;
  return {
    originX: x,
    originY: y,
    x,
    y,
    variant,
    pattern,
    speed,
    range,
    dir,
    phase: 0,
    sprite,
    scale,
    w: sprite.width * scale,
    h: sprite.height * scale,
  };
}

let icebergs = [  {
    id: 3,
    name: "ABYSSAL CALVING",
    floe: { x: 480, y: 455 },
    pumps: [
      { id: "p1", x: 140, y: 310, tiltAngle: Math.PI / 2, direction: 1, active: true, cisternId: "c1" },
      { id: "p2", x: 370, y: 310, tiltAngle: -Math.PI / 2, direction: -1, active: true, cisternId: "c2" },
      { id: "p3", x: 590, y: 310, tiltAngle: Math.PI, direction: 1, active: true, cisternId: "c3" },
      { id: "p4", x: 820, y: 310, tiltAngle: Math.PI / 2, direction: -1, active: true, cisternId: "c4" },
    ],
    cisterns: [
      { id: "c1", x: 140, y: 195, required: 2, filled: 0 },
      { id: "c2", x: 370, y: 195, required: 2, filled: 0 },
      { id: "c3", x: 590, y: 195, required: 2, filled: 0 },
      { id: "c4", x: 820, y: 195, required: 2, filled: 0 },
    ],
    parcels: [
      { x: 140, y: 455 },
      { x: 380, y: 455 },
      { x: 580, y: 455 },
      { x: 820, y: 455 },
    ],
    rechargeStations: [
      { id: "rs1", x: 255, y: 455 },
      { id: "rs2", x: 705, y: 455 },
    ],
    icebergs: [
      { x: 260, y: 375, variant: "small", pattern: "horizontal", speed: 65, range: 110, dir: 1 },
      { x: 700, y: 375, variant: "large", pattern: "horizontal", speed: 55, range: 120, dir: -1 },
    ],
    loseOnHit: false,
    hasTutorial: false,
  },
];
let dangerZones = [  {
    id: 3,
    name: "ABYSSAL CALVING",
    floe: { x: 480, y: 455 },
    pumps: [
      { id: "p1", x: 140, y: 310, tiltAngle: Math.PI / 2, direction: 1, active: true, cisternId: "c1" },
      { id: "p2", x: 370, y: 310, tiltAngle: -Math.PI / 2, direction: -1, active: true, cisternId: "c2" },
      { id: "p3", x: 590, y: 310, tiltAngle: Math.PI, direction: 1, active: true, cisternId: "c3" },
      { id: "p4", x: 820, y: 310, tiltAngle: Math.PI / 2, direction: -1, active: true, cisternId: "c4" },
    ],
    cisterns: [
      { id: "c1", x: 140, y: 195, required: 2, filled: 0 },
      { id: "c2", x: 370, y: 195, required: 2, filled: 0 },
      { id: "c3", x: 590, y: 195, required: 2, filled: 0 },
      { id: "c4", x: 820, y: 195, required: 2, filled: 0 },
    ],
    parcels: [
      { x: 140, y: 455 },
      { x: 380, y: 455 },
      { x: 580, y: 455 },
      { x: 820, y: 455 },
    ],
    rechargeStations: [
      { id: "rs1", x: 255, y: 455 },
      { id: "rs2", x: 705, y: 455 },
    ],
    icebergs: [
      { x: 260, y: 375, variant: "small", pattern: "horizontal", speed: 65, range: 110, dir: 1 },
      { x: 700, y: 375, variant: "large", pattern: "horizontal", speed: 55, range: 120, dir: -1 },
    ],
    loseOnHit: false,
    hasTutorial: false,
  },
];
let shakeTimer = 0;
let shakeIntensity = 0;

function initIcebergsAndZones() {
  const lvl = LEVELS[selectedLevelIndex] || LEVELS[0  {
    id: 3,
    name: "ABYSSAL CALVING",
    floe: { x: 480, y: 455 },
    pumps: [
      { id: "p1", x: 140, y: 310, tiltAngle: Math.PI / 2, direction: 1, active: true, cisternId: "c1" },
      { id: "p2", x: 370, y: 310, tiltAngle: -Math.PI / 2, direction: -1, active: true, cisternId: "c2" },
      { id: "p3", x: 590, y: 310, tiltAngle: Math.PI, direction: 1, active: true, cisternId: "c3" },
      { id: "p4", x: 820, y: 310, tiltAngle: Math.PI / 2, direction: -1, active: true, cisternId: "c4" },
    ],
    cisterns: [
      { id: "c1", x: 140, y: 195, required: 2, filled: 0 },
      { id: "c2", x: 370, y: 195, required: 2, filled: 0 },
      { id: "c3", x: 590, y: 195, required: 2, filled: 0 },
      { id: "c4", x: 820, y: 195, required: 2, filled: 0 },
    ],
    parcels: [
      { x: 140, y: 455 },
      { x: 380, y: 455 },
      { x: 580, y: 455 },
      { x: 820, y: 455 },
    ],
    rechargeStations: [
      { id: "rs1", x: 255, y: 455 },
      { id: "rs2", x: 705, y: 455 },
    ],
    icebergs: [
      { x: 260, y: 375, variant: "small", pattern: "horizontal", speed: 65, range: 110, dir: 1 },
      { x: 700, y: 375, variant: "large", pattern: "horizontal", speed: 55, range: 120, dir: -1 },
    ],
    loseOnHit: false,
    hasTutorial: false,
  },
];
  icebergs = (lvl.icebergs || []).map((b) => createIceberg(b));
  dangerZones = lvl.dangerZones || [  {
    id: 3,
    name: "ABYSSAL CALVING",
    floe: { x: 480, y: 455 },
    pumps: [
      { id: "p1", x: 140, y: 310, tiltAngle: Math.PI / 2, direction: 1, active: true, cisternId: "c1" },
      { id: "p2", x: 370, y: 310, tiltAngle: -Math.PI / 2, direction: -1, active: true, cisternId: "c2" },
      { id: "p3", x: 590, y: 310, tiltAngle: Math.PI, direction: 1, active: true, cisternId: "c3" },
      { id: "p4", x: 820, y: 310, tiltAngle: Math.PI / 2, direction: -1, active: true, cisternId: "c4" },
    ],
    cisterns: [
      { id: "c1", x: 140, y: 195, required: 2, filled: 0 },
      { id: "c2", x: 370, y: 195, required: 2, filled: 0 },
      { id: "c3", x: 590, y: 195, required: 2, filled: 0 },
      { id: "c4", x: 820, y: 195, required: 2, filled: 0 },
    ],
    parcels: [
      { x: 140, y: 455 },
      { x: 380, y: 455 },
      { x: 580, y: 455 },
      { x: 820, y: 455 },
    ],
    rechargeStations: [
      { id: "rs1", x: 255, y: 455 },
      { id: "rs2", x: 705, y: 455 },
    ],
    icebergs: [
      { x: 260, y: 375, variant: "small", pattern: "horizontal", speed: 65, range: 110, dir: 1 },
      { x: 700, y: 375, variant: "large", pattern: "horizontal", speed: 55, range: 120, dir: -1 },
    ],
    loseOnHit: false,
    hasTutorial: false,
  },
];
  shakeTimer = 0;
  shakeIntensity = 0;
}

function updateIceberg(berg, dt) {
  berg.phase += dt * (berg.speed / Math.max(40, berg.range));
  if (berg.pattern === "horizontal") {
    berg.x = berg.originX + Math.sin(berg.phase) * berg.range * berg.dir;
  } else if (berg.pattern === "vertical") {
    berg.y = berg.originY + Math.sin(berg.phase) * berg.range * berg.dir;
  } else if (berg.pattern === "loop") {
    berg.x = berg.originX + Math.cos(berg.phase) * berg.range;
    berg.y = berg.originY + Math.sin(berg.phase) * (berg.range * 0.45);
  }
}

function drawIceberg(berg) {
  const bobY = Math.sin(backdropTime * 2.4 + berg.originX * 0.05) * 2.5;
  drawSprite(ctx, berg.sprite, berg.x, berg.y + bobY, {
    scale: berg.scale,
    glow: CONFIG.palette.iceLight,
    glowBlur: 5,
  });
}

function checkIcebergCollision(rig, berg) {
  const rigSprite = SPRITES.rig[0  {
    id: 3,
    name: "ABYSSAL CALVING",
    floe: { x: 480, y: 455 },
    pumps: [
      { id: "p1", x: 140, y: 310, tiltAngle: Math.PI / 2, direction: 1, active: true, cisternId: "c1" },
      { id: "p2", x: 370, y: 310, tiltAngle: -Math.PI / 2, direction: -1, active: true, cisternId: "c2" },
      { id: "p3", x: 590, y: 310, tiltAngle: Math.PI, direction: 1, active: true, cisternId: "c3" },
      { id: "p4", x: 820, y: 310, tiltAngle: Math.PI / 2, direction: -1, active: true, cisternId: "c4" },
    ],
    cisterns: [
      { id: "c1", x: 140, y: 195, required: 2, filled: 0 },
      { id: "c2", x: 370, y: 195, required: 2, filled: 0 },
      { id: "c3", x: 590, y: 195, required: 2, filled: 0 },
      { id: "c4", x: 820, y: 195, required: 2, filled: 0 },
    ],
    parcels: [
      { x: 140, y: 455 },
      { x: 380, y: 455 },
      { x: 580, y: 455 },
      { x: 820, y: 455 },
    ],
    rechargeStations: [
      { id: "rs1", x: 255, y: 455 },
      { id: "rs2", x: 705, y: 455 },
    ],
    icebergs: [
      { x: 260, y: 375, variant: "small", pattern: "horizontal", speed: 65, range: 110, dir: 1 },
      { x: 700, y: 375, variant: "large", pattern: "horizontal", speed: 55, range: 120, dir: -1 },
    ],
    loseOnHit: false,
    hasTutorial: false,
  },
];
  const rigW = rigSprite.width * 3;
  const rigH = rigSprite.height * 3;

  const rLeft = rig.x - rigW / 2;
  const rTop = rig.y - rigH / 2;
  const bLeft = berg.x - berg.w / 2;
  const bTop = berg.y - berg.h / 2;

  // 1. AABB Broad-Phase
  const overlapLeft = Math.max(rLeft, bLeft);
  const overlapTop = Math.max(rTop, bTop);
  const overlapRight = Math.min(rLeft + rigW, bLeft + berg.w);
  const overlapBottom = Math.min(rTop + rigH, bTop + berg.h);
  if (overlapLeft >= overlapRight || overlapTop >= overlapBottom) return false;

  // 2. Pixel-Mask Narrow-Phase
  const rigMask = getSpriteMask(rigSprite);
  const bergMask = getSpriteMask(berg.sprite);

  for (let py = Math.floor(overlapTop); py < overlapBottom; py += 2) {
    for (let px = Math.floor(overlapLeft); px < overlapRight; px += 2) {
      const rx = Math.floor((px - rLeft) / 3);
      const ry = Math.floor((py - rTop) / 3);
      const bx = Math.floor((px - bLeft) / berg.scale);
      const by = Math.floor((py - bTop) / berg.scale);
      if (
        rx >= 0 && rx < rigSprite.width && ry >= 0 && ry < rigSprite.height &&
        bx >= 0 && bx < berg.sprite.width && by >= 0 && by < berg.sprite.height
      ) {
        if (rigMask[ry * rigSprite.width + rx] && bergMask[by * berg.sprite.width + bx]) {
          return true;
        }
      }
    }
  }
  return false;
}

function updateHazards(dt) {
  if (shakeTimer > 0) shakeTimer -= dt;
  const lvl = LEVELS[selectedLevelIndex] || LEVELS[0  {
    id: 3,
    name: "ABYSSAL CALVING",
    floe: { x: 480, y: 455 },
    pumps: [
      { id: "p1", x: 140, y: 310, tiltAngle: Math.PI / 2, direction: 1, active: true, cisternId: "c1" },
      { id: "p2", x: 370, y: 310, tiltAngle: -Math.PI / 2, direction: -1, active: true, cisternId: "c2" },
      { id: "p3", x: 590, y: 310, tiltAngle: Math.PI, direction: 1, active: true, cisternId: "c3" },
      { id: "p4", x: 820, y: 310, tiltAngle: Math.PI / 2, direction: -1, active: true, cisternId: "c4" },
    ],
    cisterns: [
      { id: "c1", x: 140, y: 195, required: 2, filled: 0 },
      { id: "c2", x: 370, y: 195, required: 2, filled: 0 },
      { id: "c3", x: 590, y: 195, required: 2, filled: 0 },
      { id: "c4", x: 820, y: 195, required: 2, filled: 0 },
    ],
    parcels: [
      { x: 140, y: 455 },
      { x: 380, y: 455 },
      { x: 580, y: 455 },
      { x: 820, y: 455 },
    ],
    rechargeStations: [
      { id: "rs1", x: 255, y: 455 },
      { id: "rs2", x: 705, y: 455 },
    ],
    icebergs: [
      { x: 260, y: 375, variant: "small", pattern: "horizontal", speed: 65, range: 110, dir: 1 },
      { x: 700, y: 375, variant: "large", pattern: "horizontal", speed: 55, range: 120, dir: -1 },
    ],
    loseOnHit: false,
    hasTutorial: false,
  },
];

  // Dangerous water zones
  for (const dz of dangerZones) {
    if (pointInRect(playerRig.x, playerRig.y, dz)) {
      gameOverReason = "SWEPT INTO ABYSSAL WATER ZONE";
      setState(STATES.GAME_OVER);
      return;
    }
  }

  for (const berg of icebergs) {
    updateIceberg(berg, dt);
    if (checkIcebergCollision(playerRig, berg)) {
      const dx = playerRig.x - berg.x || 1;
      const dy = playerRig.y - berg.y || 1;
      const len = Math.hypot(dx, dy);
      playerRig.vx = (dx / len) * 260;
      playerRig.vy = (dy / len) * 260;
      shakeTimer = 0.28;
      shakeIntensity = 6;

      if (lvl.loseOnHit) {
        gameOverReason = "HULL SHATTERED BY CALVING ICEBERG";
        setState(STATES.GAME_OVER);
        return;
      } else {
        drainPower(25);
      }
    }
  }
}

function renderHazards() {
  for (const dz of dangerZones) {
    ctx.fillStyle = "rgba(255, 94, 108, 0.25)";
    ctx.fillRect(dz.x, dz.y, dz.w, dz.h);
    ctx.strokeStyle = CONFIG.palette.danger;
    ctx.lineWidth = 1.5;
    ctx.strokeRect(dz.x, dz.y, dz.w, dz.h);
  }
  for (const berg of icebergs) {
    drawIceberg(berg);
  }
}

// --- Pooled Particle System (400 slots) & Floating Score Text ---
const PARTICLE_POOL_SIZE = 400;
const particlePool = Array.from({ length: PARTICLE_POOL_SIZE }, () => ({
  active: false,
  x: 0,
  y: 0,
  vx: 0,
  vy: 0,
  life: 0,
  maxLife: 1,
  size: 2,
  color: "#eef8ff",
  gravity: 0,
}));

function spawnParticle(x, y, vx, vy, life, size, color, gravity = 0) {
  for (let i = 0; i < PARTICLE_POOL_SIZE; i++) {
    const p = particlePool[i  {
    id: 3,
    name: "ABYSSAL CALVING",
    floe: { x: 480, y: 455 },
    pumps: [
      { id: "p1", x: 140, y: 310, tiltAngle: Math.PI / 2, direction: 1, active: true, cisternId: "c1" },
      { id: "p2", x: 370, y: 310, tiltAngle: -Math.PI / 2, direction: -1, active: true, cisternId: "c2" },
      { id: "p3", x: 590, y: 310, tiltAngle: Math.PI, direction: 1, active: true, cisternId: "c3" },
      { id: "p4", x: 820, y: 310, tiltAngle: Math.PI / 2, direction: -1, active: true, cisternId: "c4" },
    ],
    cisterns: [
      { id: "c1", x: 140, y: 195, required: 2, filled: 0 },
      { id: "c2", x: 370, y: 195, required: 2, filled: 0 },
      { id: "c3", x: 590, y: 195, required: 2, filled: 0 },
      { id: "c4", x: 820, y: 195, required: 2, filled: 0 },
    ],
    parcels: [
      { x: 140, y: 455 },
      { x: 380, y: 455 },
      { x: 580, y: 455 },
      { x: 820, y: 455 },
    ],
    rechargeStations: [
      { id: "rs1", x: 255, y: 455 },
      { id: "rs2", x: 705, y: 455 },
    ],
    icebergs: [
      { x: 260, y: 375, variant: "small", pattern: "horizontal", speed: 65, range: 110, dir: 1 },
      { x: 700, y: 375, variant: "large", pattern: "horizontal", speed: 55, range: 120, dir: -1 },
    ],
    loseOnHit: false,
    hasTutorial: false,
  },
];
    if (!p.active) {
      p.active = true;
      p.x = x;
      p.y = y;
      p.vx = vx;
      p.vy = vy;
      p.life = life;
      p.maxLife = life;
      p.size = size;
      p.color = color;
      p.gravity = gravity;
      return;
    }
  }
}

function emitParticleBurst(type, x, y, count = 12) {
  const presets = {
    water_splash: { color: CONFIG.palette.iceLight, speed: 90, gravity: 180, size: 3 },
    ice_shards: { color: CONFIG.palette.snow, speed: 140, gravity: 220, size: 3 },
    snow_puffs: { color: CONFIG.palette.snow, speed: 45, gravity: -15, size: 2 },
    pump_sparks: { color: CONFIG.palette.warning, speed: 110, gravity: 90, size: 2 },
    delivery_sparkle: { color: CONFIG.palette.pumpGlow, speed: 120, gravity: -30, size: 3 },
  };
  const cfg = presets[type] || presets.water_splash;
  for (let i = 0; i < count; i++) {
    const ang = Math.random() * Math.PI * 2;
    const spd = cfg.speed * (0.4 + Math.random() * 0.8);
    spawnParticle(x, y, Math.cos(ang) * spd, Math.sin(ang) * spd, 0.35 + Math.random() * 0.35, cfg.size, cfg.color, cfg.gravity);
  }
}

function updateParticles(dt) {
  for (let i = 0; i < PARTICLE_POOL_SIZE; i++) {
    const p = particlePool[i  {
    id: 3,
    name: "ABYSSAL CALVING",
    floe: { x: 480, y: 455 },
    pumps: [
      { id: "p1", x: 140, y: 310, tiltAngle: Math.PI / 2, direction: 1, active: true, cisternId: "c1" },
      { id: "p2", x: 370, y: 310, tiltAngle: -Math.PI / 2, direction: -1, active: true, cisternId: "c2" },
      { id: "p3", x: 590, y: 310, tiltAngle: Math.PI, direction: 1, active: true, cisternId: "c3" },
      { id: "p4", x: 820, y: 310, tiltAngle: Math.PI / 2, direction: -1, active: true, cisternId: "c4" },
    ],
    cisterns: [
      { id: "c1", x: 140, y: 195, required: 2, filled: 0 },
      { id: "c2", x: 370, y: 195, required: 2, filled: 0 },
      { id: "c3", x: 590, y: 195, required: 2, filled: 0 },
      { id: "c4", x: 820, y: 195, required: 2, filled: 0 },
    ],
    parcels: [
      { x: 140, y: 455 },
      { x: 380, y: 455 },
      { x: 580, y: 455 },
      { x: 820, y: 455 },
    ],
    rechargeStations: [
      { id: "rs1", x: 255, y: 455 },
      { id: "rs2", x: 705, y: 455 },
    ],
    icebergs: [
      { x: 260, y: 375, variant: "small", pattern: "horizontal", speed: 65, range: 110, dir: 1 },
      { x: 700, y: 375, variant: "large", pattern: "horizontal", speed: 55, range: 120, dir: -1 },
    ],
    loseOnHit: false,
    hasTutorial: false,
  },
];
    if (!p.active) continue;
    p.x += p.vx * dt;
    p.y += p.vy * dt;
    p.vy += p.gravity * dt;
    p.life -= dt;
    if (p.life <= 0) p.active = false;
  }
}

function renderParticles() {
  for (let i = 0; i < PARTICLE_POOL_SIZE; i++) {
    const p = particlePool[i  {
    id: 3,
    name: "ABYSSAL CALVING",
    floe: { x: 480, y: 455 },
    pumps: [
      { id: "p1", x: 140, y: 310, tiltAngle: Math.PI / 2, direction: 1, active: true, cisternId: "c1" },
      { id: "p2", x: 370, y: 310, tiltAngle: -Math.PI / 2, direction: -1, active: true, cisternId: "c2" },
      { id: "p3", x: 590, y: 310, tiltAngle: Math.PI, direction: 1, active: true, cisternId: "c3" },
      { id: "p4", x: 820, y: 310, tiltAngle: Math.PI / 2, direction: -1, active: true, cisternId: "c4" },
    ],
    cisterns: [
      { id: "c1", x: 140, y: 195, required: 2, filled: 0 },
      { id: "c2", x: 370, y: 195, required: 2, filled: 0 },
      { id: "c3", x: 590, y: 195, required: 2, filled: 0 },
      { id: "c4", x: 820, y: 195, required: 2, filled: 0 },
    ],
    parcels: [
      { x: 140, y: 455 },
      { x: 380, y: 455 },
      { x: 580, y: 455 },
      { x: 820, y: 455 },
    ],
    rechargeStations: [
      { id: "rs1", x: 255, y: 455 },
      { id: "rs2", x: 705, y: 455 },
    ],
    icebergs: [
      { x: 260, y: 375, variant: "small", pattern: "horizontal", speed: 65, range: 110, dir: 1 },
      { x: 700, y: 375, variant: "large", pattern: "horizontal", speed: 55, range: 120, dir: -1 },
    ],
    loseOnHit: false,
    hasTutorial: false,
  },
];
    if (!p.active) continue;
    ctx.globalAlpha = Math.max(0, p.life / p.maxLife);
    ctx.fillStyle = p.color;
    ctx.fillRect(Math.round(p.x), Math.round(p.y), p.size, p.size);
  }
  ctx.globalAlpha = 1;
}

const floatingTexts = [  {
    id: 3,
    name: "ABYSSAL CALVING",
    floe: { x: 480, y: 455 },
    pumps: [
      { id: "p1", x: 140, y: 310, tiltAngle: Math.PI / 2, direction: 1, active: true, cisternId: "c1" },
      { id: "p2", x: 370, y: 310, tiltAngle: -Math.PI / 2, direction: -1, active: true, cisternId: "c2" },
      { id: "p3", x: 590, y: 310, tiltAngle: Math.PI, direction: 1, active: true, cisternId: "c3" },
      { id: "p4", x: 820, y: 310, tiltAngle: Math.PI / 2, direction: -1, active: true, cisternId: "c4" },
    ],
    cisterns: [
      { id: "c1", x: 140, y: 195, required: 2, filled: 0 },
      { id: "c2", x: 370, y: 195, required: 2, filled: 0 },
      { id: "c3", x: 590, y: 195, required: 2, filled: 0 },
      { id: "c4", x: 820, y: 195, required: 2, filled: 0 },
    ],
    parcels: [
      { x: 140, y: 455 },
      { x: 380, y: 455 },
      { x: 580, y: 455 },
      { x: 820, y: 455 },
    ],
    rechargeStations: [
      { id: "rs1", x: 255, y: 455 },
      { id: "rs2", x: 705, y: 455 },
    ],
    icebergs: [
      { x: 260, y: 375, variant: "small", pattern: "horizontal", speed: 65, range: 110, dir: 1 },
      { x: 700, y: 375, variant: "large", pattern: "horizontal", speed: 55, range: 120, dir: -1 },
    ],
    loseOnHit: false,
    hasTutorial: false,
  },
];
function spawnFloatingText(x, y, text, color = CONFIG.palette.pumpGlow) {
  floatingTexts.push({ x, y, text, color, life: 1.0, maxLife: 1.0 });
}

function updateFloatingTexts(dt) {
  for (let i = floatingTexts.length - 1; i >= 0; i--) {
    const ft = floatingTexts[i  {
    id: 3,
    name: "ABYSSAL CALVING",
    floe: { x: 480, y: 455 },
    pumps: [
      { id: "p1", x: 140, y: 310, tiltAngle: Math.PI / 2, direction: 1, active: true, cisternId: "c1" },
      { id: "p2", x: 370, y: 310, tiltAngle: -Math.PI / 2, direction: -1, active: true, cisternId: "c2" },
      { id: "p3", x: 590, y: 310, tiltAngle: Math.PI, direction: 1, active: true, cisternId: "c3" },
      { id: "p4", x: 820, y: 310, tiltAngle: Math.PI / 2, direction: -1, active: true, cisternId: "c4" },
    ],
    cisterns: [
      { id: "c1", x: 140, y: 195, required: 2, filled: 0 },
      { id: "c2", x: 370, y: 195, required: 2, filled: 0 },
      { id: "c3", x: 590, y: 195, required: 2, filled: 0 },
      { id: "c4", x: 820, y: 195, required: 2, filled: 0 },
    ],
    parcels: [
      { x: 140, y: 455 },
      { x: 380, y: 455 },
      { x: 580, y: 455 },
      { x: 820, y: 455 },
    ],
    rechargeStations: [
      { id: "rs1", x: 255, y: 455 },
      { id: "rs2", x: 705, y: 455 },
    ],
    icebergs: [
      { x: 260, y: 375, variant: "small", pattern: "horizontal", speed: 65, range: 110, dir: 1 },
      { x: 700, y: 375, variant: "large", pattern: "horizontal", speed: 55, range: 120, dir: -1 },
    ],
    loseOnHit: false,
    hasTutorial: false,
  },
];
    ft.y -= 28 * dt;
    ft.life -= dt;
    if (ft.life <= 0) floatingTexts.splice(i, 1);
  }
}

function renderFloatingTexts() {
  ctx.textAlign = "center";
  ctx.font = "bold 14px monospace";
  for (const ft of floatingTexts) {
    ctx.globalAlpha = Math.max(0, ft.life / ft.maxLife);
    ctx.fillStyle = ft.color;
    ctx.fillText(ft.text, Math.round(ft.x), Math.round(ft.y));
  }
  ctx.globalAlpha = 1;
}

// --- Camera Easing ---
let camX = 0;
let camY = 0;
function updateCamera(dt) {
  const targetX = (playerRig.x - CONFIG.resolution.width / 2) * 0.06;
  const targetY = (playerRig.y - CONFIG.resolution.height / 2) * 0.04;
  const ease = Math.min(1, dt * 6);
  camX += (targetX - camX) * ease;
  camY += (targetY - camY) * ease;
}

// --- WebAudio Synthesizer + Mute Toggle ---
const SFX = {
  ctx: null,
  muted: false,
  ensure() {
    if (!this.ctx) {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (AC) this.ctx = new AC();
    }
    if (this.ctx && this.ctx.state === "suspended") this.ctx.resume().catch(() => {});
  },
  tone(freq, dur, type = "square", vol = 0.06, slideTo = null) {
    if (this.muted) return;
    this.ensure();
    if (!this.ctx) return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, now);
    if (slideTo) osc.frequency.exponentialRampToValueAtTime(Math.max(20, slideTo), now + dur);
    gain.gain.setValueAtTime(vol, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + dur);
    osc.connect(gain);
    gain.connect(this.ctx.destination);
    osc.start(now);
    osc.stop(now + dur);
  },
  splash() { this.tone(380, 0.1, "sine", 0.06, 620); },
  dash() { this.tone(300, 0.15, "sawtooth", 0.06, 110); },
  pumpHum() { this.tone(160, 0.08, "triangle", 0.05, 220); },
  lowBattery() { this.tone(180, 0.14, "square", 0.06, 120); },
  delivery() { this.tone(523, 0.12, "triangle", 0.07, 880); },
  collision() { this.tone(120, 0.22, "sawtooth", 0.09, 45); },
};

window.addEventListener("keydown", (e) => {
  if (e.code === "KeyM") {
    SFX.muted = !SFX.muted;
  }
});
