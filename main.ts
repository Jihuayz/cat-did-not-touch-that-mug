// "The Cat Clearly Did Not Knock Over That Mug" — one square picture,
// drawn pixel by pixel from shapes defined here (no image files, no
// network, Node standard library only). Writes entry.png, 1024x1024.
// The gag: a calm orange cat sits bolt upright beside a freshly
// toppled mug and a spreading coffee spill, wearing its widest,
// most innocent eyes and looking pointedly at the ceiling, halo and all.
import { mkdirSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { deflateSync } from "node:zlib";

const W = 1024;
const H = 1024;
const px = new Uint8Array(W * H * 4);

type RGBA = [number, number, number, number];
const rgb = (r: number, g: number, b: number, a = 255): RGBA => [r, g, b, a];

function blend(x: number, y: number, c: RGBA): void {
  if (x < 0 || y < 0 || x >= W || y >= H) return;
  const i = (y * W + x) * 4;
  const a = c[3] / 255;
  px[i] = Math.round(c[0] * a + px[i] * (1 - a));
  px[i + 1] = Math.round(c[1] * a + px[i + 1] * (1 - a));
  px[i + 2] = Math.round(c[2] * a + px[i + 2] * (1 - a));
  px[i + 3] = 255;
}

// Paint every pixel whose centre passes `inside`, clipped to a box so
// the shape tests stay cheap. Edges get a 1px soft fringe by testing
// the signed distance when the shape provides one.
function paint(
  box: [number, number, number, number],
  inside: (x: number, y: number) => boolean,
  colour: RGBA | ((x: number, y: number) => RGBA),
): void {
  const [x0, y0, x1, y1] = box;
  for (let y = Math.max(0, y0); y < Math.min(H, y1); y++) {
    for (let x = Math.max(0, x0); x < Math.min(W, x1); x++) {
      if (inside(x + 0.5, y + 0.5)) {
        blend(x, y, typeof colour === "function" ? colour(x, y) : colour);
      }
    }
  }
}

const ellipse =
  (cx: number, cy: number, rx: number, ry: number) =>
  (x: number, y: number): boolean =>
    ((x - cx) / rx) ** 2 + ((y - cy) / ry) ** 2 <= 1;

const circle = (cx: number, cy: number, r: number) => ellipse(cx, cy, r, r);

function capsule(x1: number, y1: number, x2: number, y2: number, r: number) {
  const dx = x2 - x1;
  const dy = y2 - y1;
  const len2 = dx * dx + dy * dy;
  return (x: number, y: number): boolean => {
    const t = Math.max(0, Math.min(1, ((x - x1) * dx + (y - y1) * dy) / len2));
    const qx = x1 + t * dx;
    const qy = y1 + t * dy;
    return (x - qx) ** 2 + (y - qy) ** 2 <= r * r;
  };
}

function triangle(
  ax: number, ay: number, bx: number, by: number, cx: number, cy: number,
) {
  const d = (by - cy) * (ax - cx) + (cx - bx) * (ay - cy);
  return (x: number, y: number): boolean => {
    const a = ((by - cy) * (x - cx) + (cx - bx) * (y - cy)) / d;
    const b = ((cy - ay) * (x - cx) + (ax - cx) * (y - cy)) / d;
    return a >= 0 && b >= 0 && a + b <= 1;
  };
}

// A rectangle rotated about its centre, with rounded corners: the mug
// after gravity won, and the picture frame that witnessed nothing.
function roundedRect(
  cx: number, cy: number, w: number, h: number, r: number, angle = 0,
) {
  const cos = Math.cos(-angle);
  const sin = Math.sin(-angle);
  return (x: number, y: number): boolean => {
    const lx = (x - cx) * cos - (y - cy) * sin;
    const ly = (x - cx) * sin + (y - cy) * cos;
    const qx = Math.abs(lx) - (w / 2 - r);
    const qy = Math.abs(ly) - (h / 2 - r);
    return (
      Math.max(qx, qy) <= r &&
      (qx <= 0 || qy <= 0 || qx * qx + qy * qy <= r * r)
    );
  };
}

const either =
  (...tests: ((x: number, y: number) => boolean)[]) =>
  (x: number, y: number): boolean =>
    tests.some((t) => t(x, y));

// ---- room: warm wall, skirting, wooden table the crime happened on
paint([0, 0, W, H], () => true, (_x, y) => {
  const t = y / H;
  return rgb(246 - 26 * t, 226 - 34 * t, 196 - 40 * t);
});
paint([0, 690, W, 716], () => true, rgb(214, 186, 152)); // skirting
paint([0, 716, W, H], () => true, (_x, y) => {
  const t = (y - 716) / (H - 716);
  return rgb(168 - 34 * t, 116 - 26 * t, 72 - 16 * t);
});
for (let i = 0; i < 5; i++) {
  const y = 762 + i * 56;
  paint([0, y, W, y + 4], () => true, rgb(120, 78, 44, 120)); // plank seams
}
// window light, top right, and a framed picture of a fish (an alibi)
paint([700, 70, 960, 430], roundedRect(830, 250, 250, 350, 14), rgb(255, 248, 224));
paint([700, 70, 960, 430], roundedRect(830, 250, 250, 350, 14), (x, y) =>
  Math.abs(x - 830) < 7 || Math.abs(y - 250) < 7 ? rgb(196, 168, 128) : rgb(255, 248, 224, 0));
paint([60, 80, 330, 320], roundedRect(195, 200, 260, 230, 10), rgb(122, 88, 58));
paint([80, 100, 310, 300], roundedRect(195, 200, 224, 194, 6), rgb(196, 224, 228));
paint([110, 150, 290, 260], ellipse(185, 205, 62, 34), rgb(238, 140, 84)); // fish
paint([225, 150, 295, 260], triangle(238, 205, 288, 168, 288, 242), rgb(238, 140, 84));
paint([140, 185, 165, 210], circle(150, 196, 7), rgb(40, 40, 48));

// ---- coffee spill first, so cat and mug sit in front of the evidence
const coffee = rgb(74, 42, 24);
const coffeeLight = rgb(112, 68, 36);
paint([430, 800, 1010, 990], either(
  ellipse(760, 892, 238, 62), ellipse(600, 862, 130, 38),
  ellipse(905, 852, 92, 30), ellipse(520, 908, 74, 24),
), coffee);
paint([560, 820, 980, 950], either(
  ellipse(760, 884, 180, 42), ellipse(640, 856, 84, 24),
), coffeeLight);
for (const [x, y, r] of [[486, 946, 17], [958, 934, 13], [872, 968, 10], [560, 968, 9]] as const) {
  paint([x - r, y - r, x + r, y + r], ellipse(x, y, r, r * 0.55), coffee);
}
// a drip trail leading, inconveniently, toward the cat's paw
for (let i = 0; i < 6; i++) {
  const x = 560 - i * 26;
  const y = 884 + Math.sin(i * 1.4) * 12;
  paint([x - 12, y - 8, x + 12, y + 8], ellipse(x, y, 11 - i, 6), coffee);
}

// ---- the mug, on its side, mouth toward the spill, handle up
const mugAngle = -0.42;
paint([640, 640, 940, 900], roundedRect(792, 772, 196, 158, 30, mugAngle), rgb(52, 110, 150));
paint([640, 640, 940, 900], roundedRect(792, 772, 196, 158, 30, mugAngle), (x, y) =>
  y > 800 ? rgb(38, 88, 124, 110) : rgb(255, 255, 255, 0));
paint([668, 668, 800, 820], ellipse(730, 742, 44, 66), rgb(238, 246, 248)); // open mouth
paint([684, 684, 776, 800], ellipse(730, 742, 30, 50), coffee); // last of it
// handle: a thick arc on the far side
paint([838, 636, 980, 800], (x, y) => {
  const d = Math.hypot((x - 902) / 58, (y - 714) / 66);
  return d > 0.62 && d < 1.02 && x > 872;
}, rgb(52, 110, 150));
// a cheerful stripe, now pointing at the ceiling
paint([700, 700, 900, 860], (x, y) =>
  roundedRect(792, 772, 196, 158, 30, mugAngle)(x, y) &&
  Math.abs((x - 792) * Math.cos(mugAngle) + (y - 772) * Math.sin(mugAngle)) < 17,
rgb(250, 196, 84));

// ---- the cat: upright, composed, absolutely not involved
const fur = rgb(240, 150, 70);
const furDark = rgb(214, 116, 44);
const cream = rgb(255, 238, 214);
paint([150, 820, 620, 940], ellipse(385, 884, 225, 44), rgb(90, 54, 30, 90)); // shadow
// tail curled neatly around the paws, tip striped
paint([470, 760, 660, 920], capsule(540, 850, 622, 806, 34), fur);
paint([560, 760, 660, 880], capsule(596, 820, 628, 800, 30), furDark);
paint([470, 760, 600, 920], capsule(540, 850, 600, 828, 34), fur);
// haunches and chest
paint([180, 520, 600, 920], ellipse(390, 726, 196, 198), fur);
paint([250, 560, 530, 900], ellipse(390, 740, 118, 168), cream);
paint([200, 800, 580, 930], either(ellipse(300, 876, 92, 42), ellipse(482, 876, 92, 42)), fur);
// front legs straight down, paws together like a choirboy
paint([300, 660, 480, 920], either(
  capsule(352, 690, 352, 866, 34), capsule(428, 690, 428, 866, 34)), fur);
paint([300, 830, 480, 920], either(ellipse(352, 880, 44, 30), ellipse(428, 880, 44, 30)), cream);
for (const x of [338, 366, 414, 442]) {
  paint([x - 3, 862, x + 3, 900], capsule(x, 868, x, 894, 3), furDark); // toes
}
// body stripes
for (const [x, y] of [[252, 640], [238, 706], [528, 640], [542, 706]] as const) {
  paint([x - 46, y - 14, x + 46, y + 14], capsule(x - 34, y, x + 34, y + 6, 11), furDark);
}
// head
paint([210, 250, 570, 590], circle(390, 420, 168), fur);
paint([252, 380, 528, 590], ellipse(390, 492, 118, 92), cream); // muzzle blaze
// ears, pink inside, not even slightly flattened (guilt would flatten them)
paint([238, 216, 380, 380], triangle(262, 356, 286, 228, 376, 316), fur);
paint([400, 216, 542, 380], triangle(518, 356, 494, 228, 404, 316), fur);
paint([272, 252, 356, 350], triangle(292, 334, 304, 262, 356, 314), rgb(246, 170, 168));
paint([424, 252, 508, 350], triangle(488, 334, 476, 262, 424, 314), rgb(246, 170, 168));
// forehead stripes
for (const dx of [-56, 0, 56]) {
  paint([390 + dx - 14, 262, 390 + dx + 14, 340],
    capsule(390 + dx, 276, 390 + dx * 0.8, 330, 10), furDark);
}
// the innocent eyes: huge, round, gazing up-left at nothing at all
for (const cx of [322, 458]) {
  paint([cx - 52, 368, cx + 52, 472], ellipse(cx, 420, 48, 52), rgb(255, 255, 255));
  paint([cx - 34, 384, cx + 34, 456], circle(cx - 13, 408, 30), rgb(70, 140, 92));
  paint([cx - 34, 384, cx + 34, 456], circle(cx - 13, 408, 15), rgb(26, 26, 32));
  paint([cx - 34, 378, cx + 6, 420], circle(cx - 24, 394, 10), rgb(255, 255, 255));
  paint([cx - 8, 416, cx + 18, 442], circle(cx + 2, 428, 5), rgb(255, 255, 255));
}
// raised brows: surprise at the very suggestion
paint([268, 336, 380, 372], capsule(282, 360, 366, 344, 7), furDark);
paint([400, 336, 512, 372], capsule(414, 344, 498, 360, 7), furDark);
// nose and a small, sealed mouth
paint([362, 462, 418, 500], triangle(368, 470, 412, 470, 390, 496), rgb(232, 116, 128));
paint([330, 492, 450, 548], (x, y) => {
  const left = Math.abs(Math.hypot(x - 366, y - 506) - 24) < 5 && y > 500;
  const right = Math.abs(Math.hypot(x - 414, y - 506) - 24) < 5 && y > 500;
  return left || right;
}, rgb(150, 84, 52));
// whiskers, all present and correct
for (const s of [-1, 1]) {
  for (let i = 0; i < 3; i++) {
    const y = 486 + i * 22;
    paint([120, 460, 660, 560],
      capsule(390 + s * 92, y, 390 + s * 238, y - 26 + i * 26, 4),
      rgb(255, 252, 246, 210));
  }
}
// one paw, suspiciously, has a coffee-brown toe
paint([420, 872, 470, 916], ellipse(444, 894, 17, 12), coffee);

// ---- a tiny halo, because the cat insists
paint([300, 150, 480, 220], (x, y) => {
  const d = Math.hypot((x - 390) / 82, (y - 186) / 22);
  return d > 0.78 && d < 1.05;
}, rgb(252, 206, 84));

// ---- speech: the entire defence, in a 5x7 pixel font
const FONT: Record<string, string[]> = {
  N: ["10001", "11001", "10101", "10011", "10001", "10001", "10001"],
  O: ["01110", "10001", "10001", "10001", "10001", "10001", "01110"],
  T: ["11111", "00100", "00100", "00100", "00100", "00100", "00100"],
  M: ["10001", "11011", "10101", "10101", "10001", "10001", "10001"],
  E: ["11111", "10000", "10000", "11110", "10000", "10000", "11111"],
  ".": ["00000", "00000", "00000", "00000", "00000", "01100", "01100"],
  " ": ["00000", "00000", "00000", "00000", "00000", "00000", "00000"],
};
const bubble = roundedRect(742, 150, 330, 128, 52);
paint([560, 76, 924, 250], bubble, rgb(255, 255, 255));
paint([560, 76, 924, 250], (x, y) => bubble(x, y) && !roundedRect(742, 150, 314, 112, 46)(x, y),
  rgb(90, 70, 58));
paint([560, 200, 660, 300], triangle(606, 206, 652, 210, 588, 282), rgb(255, 255, 255));
const word = "NOT ME.";
const cell = 7;
const wordW = word.length * 6 * cell - cell;
[...word].forEach((ch, i) => {
  FONT[ch].forEach((row, ry) => {
    [...row].forEach((bit, rx) => {
      if (bit !== "1") return;
      const x = Math.round(742 - wordW / 2 + (i * 6 + rx) * cell);
      const y = Math.round(150 - 3.5 * cell + ry * cell);
      paint([x, y, x + cell, y + cell], () => true, rgb(52, 44, 40));
    });
  });
});

// ---- PNG encode (zlib from the standard library, filter 0 rows)
const CRC_TABLE = Array.from({ length: 256 }, (_, n) => {
  let c = n;
  for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
  return c >>> 0;
});
function crc32(buf: Buffer): number {
  let c = 0xffffffff;
  for (const byte of buf) c = CRC_TABLE[(c ^ byte) & 0xff] ^ (c >>> 8);
  return (c ^ 0xffffffff) >>> 0;
}
function chunk(type: string, data: Buffer): Buffer {
  const head = Buffer.alloc(8);
  head.writeUInt32BE(data.length, 0);
  head.write(type, 4, "ascii");
  const tail = Buffer.alloc(4);
  tail.writeUInt32BE(crc32(Buffer.concat([head.subarray(4), data])), 0);
  return Buffer.concat([head, data, tail]);
}
const raw = Buffer.alloc(H * (1 + W * 4));
for (let y = 0; y < H; y++) {
  raw[y * (1 + W * 4)] = 0;
  raw.set(px.subarray(y * W * 4, (y + 1) * W * 4), y * (1 + W * 4) + 1);
}
const ihdr = Buffer.alloc(13);
ihdr.writeUInt32BE(W, 0);
ihdr.writeUInt32BE(H, 4);
ihdr[8] = 8; // bit depth
ihdr[9] = 6; // RGBA
const png = Buffer.concat([
  Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]),
  chunk("IHDR", ihdr),
  chunk("IDAT", deflateSync(raw, { level: 9 })),
  chunk("IEND", Buffer.alloc(0)),
]);

const dir = process.env.OUTPUT_DIR ?? process.env.MAKEFUN_OUTPUT_DIR ?? "/output";
mkdirSync(dir, { recursive: true });
writeFileSync(join(dir, "entry.png"), png);
console.log(`innocent cat written (${W}x${H}, ${png.length} bytes)`);
