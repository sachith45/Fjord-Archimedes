export const LEVELS = [
  {
    id: 1,
    name: "FROZEN INLET",
    subtitle: "Align the screw-pumps (E/Q) and lift 4 water parcels to the cistern.",
    playerStart: { x: 240, y: 215 },
    cisterns: [
      { id: "c1", x: 240, y: 68, required: 4, filled: 0 },
    ],
    pumps: [
      { id: "p1", x: 150, y: 145, angle: 1, targetAngle: 0, cisternId: "c1", activeTimer: 0 },
      { id: "p2", x: 330, y: 145, angle: 3, targetAngle: 0, cisternId: "c1", activeTimer: 0 },
    ],
    platforms: [
      { x: 120, y: 132, w: 60, h: 26 },
      { x: 300, y: 132, w: 60, h: 26 },
    ],
    channels: [
      { x: 20, y: 215, w: 440, h: 36, dir: 1 },
    ],
    icebergLanes: [
      { y: 105, dir: 1, speed: 28, interval: 5.5 },
      { y: 182, dir: -1, speed: 34, interval: 6.2 },
    ],
    maxParcels: 4,
  },
  {
    id: 2,
    name: "GLACIER LOCK",
    subtitle: "Two cisterns! Watch for faster calving icebergs.",
    playerStart: { x: 240, y: 222 },
    cisterns: [
      { id: "c1", x: 145, y: 68, required: 3, filled: 0 },
      { id: "c2", x: 335, y: 68, required: 3, filled: 0 },
    ],
    pumps: [
      { id: "p1", x: 145, y: 146, angle: 2, targetAngle: 0, cisternId: "c1", activeTimer: 0 },
      { id: "p2", x: 240, y: 146, angle: 1, targetAngle: 0, cisternId: "c1", activeTimer: 0 },
      { id: "p3", x: 335, y: 146, angle: 3, targetAngle: 0, cisternId: "c2", activeTimer: 0 },
    ],
    platforms: [
      { x: 115, y: 133, w: 60, h: 26 },
      { x: 210, y: 133, w: 60, h: 26 },
      { x: 305, y: 133, w: 60, h: 26 },
    ],
    channels: [
      { x: 20, y: 215, w: 440, h: 36, dir: -1 },
    ],
    icebergLanes: [
      { y: 102, dir: -1, speed: 38, interval: 4.4 },
      { y: 182, dir: 1, speed: 44, interval: 4.8 },
    ],
    maxParcels: 5,
  },
  {
    id: 3,
    name: "ABYSSAL CALVING",
    subtitle: "Heavy iceberg drift. Keep both batteries charged!",
    playerStart: { x: 240, y: 225 },
    cisterns: [
      { id: "c1", x: 100, y: 68, required: 3, filled: 0 },
      { id: "c2", x: 240, y: 68, required: 3, filled: 0 },
      { id: "c3", x: 380, y: 68, required: 3, filled: 0 },
    ],
    pumps: [
      { id: "p1", x: 100, y: 146, angle: 1, targetAngle: 0, cisternId: "c1", activeTimer: 0 },
      { id: "p2", x: 195, y: 146, angle: 2, targetAngle: 0, cisternId: "c2", activeTimer: 0 },
      { id: "p3", x: 285, y: 146, angle: 3, targetAngle: 0, cisternId: "c2", activeTimer: 0 },
      { id: "p4", x: 380, y: 146, angle: 2, targetAngle: 0, cisternId: "c3", activeTimer: 0 },
    ],
    platforms: [
      { x: 72, y: 133, w: 56, h: 26 },
      { x: 167, y: 133, w: 56, h: 26 },
      { x: 257, y: 133, w: 56, h: 26 },
      { x: 352, y: 133, w: 56, h: 26 },
    ],
    channels: [
      { x: 20, y: 215, w: 440, h: 36, dir: 1 },
    ],
    icebergLanes: [
      { y: 100, dir: 1, speed: 46, interval: 3.8 },
      { y: 178, dir: -1, speed: 52, interval: 4.0 },
      { y: 205, dir: 1, speed: 34, interval: 6.0 },
    ],
    maxParcels: 6,
  },
];
