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
  updateBackdrop(dt);
  STATE_HANDLERS[currentState]?.update?.(dt);
}

function render() {
  const { width } = CONFIG.resolution;
  const parallaxX = (Input.mouse.x - width / 2) * 0.08;
  renderBackdrop(DEFAULT_BACKDROP, parallaxX);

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
    const row = grid[y];
    for (let x = 0; x < w; x++) {
      const ch = row[x];
      if (ch === "." || !colorMap[ch]) continue;
      octx.fillStyle = colorMap[ch];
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
    ctx.fillStyle = backdrop.auroraColors[0];
    ctx.fillRect(x, Math.round(38 + wave), 8, 20);
    ctx.fillStyle = backdrop.auroraColors[1];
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
