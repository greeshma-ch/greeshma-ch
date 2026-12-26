import sharp from 'sharp';

/**
 * Interpolate between two hex colors (#RRGGBB).
 */
function lerpHex(hexA, hexB, t) {
  const a = parseInt(hexA.slice(1), 16);
  const b = parseInt(hexB.slice(1), 16);
  const r = Math.round(((a >> 16) & 255) * (1 - t) + ((b >> 16) & 255) * t);
  const g = Math.round(((a >> 8) & 255) * (1 - t) + ((b >> 8) & 255) * t);
  const bl = Math.round((a & 255) * (1 - t) + (b & 255) * t);
  return `#${((1 << 24) | (r << 16) | (g << 8) | bl).toString(16).slice(1).toUpperCase()}`;
}

/**
 * Derive 7 accent shades (index 0..6) from the theme's 4 active square colors.
 * Light mode: index 0 = lightest, index 6 = darkest.
 * Dark mode: index 0 = darkest, index 6 = brightest.
 */
export function deriveSevenShades(theme, mode = 'light') {
  const [, s1, s2, s3, s4] = theme.squares;
  if (mode === 'dark') {
    // Softened warm rose/burgundy ramp for dark mode so the portrait reads gently without neon glare
    const softTop = lerpHex(s4, theme.text, 0.45);
    const softMid = lerpHex(s3, theme.secondaryText, 0.3);
    const softLow = lerpHex(theme.squares[0], s1, 0.65);
    return [
      softLow,
      s1,
      lerpHex(s1, s2, 0.5),
      s2,
      lerpHex(s2, softMid, 0.55),
      lerpHex(softMid, softTop, 0.5),
      softTop
    ];
  }
  return [
    s1,
    lerpHex(s1, s2, 0.5),
    s2,
    lerpHex(s2, s3, 0.5),
    s3,
    lerpHex(s3, s4, 0.5),
    s4
  ];
}

/**
 * Read avatar image, crop to face region, resize to 40x40,
 * and quantize into 0 (plain background) or 1..7 (foreground luminance levels).
 */
export async function avatarToGrid(avatarPath, size = 40) {
  const image = sharp(avatarPath);
  const meta = await image.metadata();
  const w = meta.width || 512;
  const h = meta.height || 512;

  // Crop square centered on the face/head region
  const cropSize = Math.round(Math.min(w * 0.78, h * 0.62));
  const left = Math.max(0, Math.round((w - cropSize) / 2));
  const top = Math.max(0, Math.round(h * 0.04));

  const { data } = await image
    .extract({
      left,
      top,
      width: Math.min(cropSize, w - left),
      height: Math.min(cropSize, h - top)
    })
    .resize(size, size, { fit: 'cover' })
    .greyscale()
    .raw()
    .toBuffer({ resolveWithObject: true });

  const grid = [];
  for (let y = 0; y < size; y++) {
    const row = [];
    for (let x = 0; x < size; x++) {
      const luma = data[y * size + x];
      if (luma >= 226) {
        row.push(0); // Plain background & white-edge anti-aliasing -> empty square
      } else {
        // Map 15..225 into 7 levels (1 = brightest skin, 7 = darkest hair/eyes)
        const norm = Math.max(0, Math.min(1, (225 - luma) / (225 - 18)));
        const level = Math.min(7, Math.max(1, Math.floor(norm * 7) + 1));
        row.push(level);
      }
    }
    grid.push(row);
  }

  // Suppress 1px anti-aliased light halo pixels on the outer silhouette next to background
  const cleaned = grid.map((row) => [...row]);
  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      if (grid[y][x] >= 1 && grid[y][x] <= 3) {
        const neighbors = [
          grid[y - 1]?.[x],
          grid[y + 1]?.[x],
          grid[y]?.[x - 1],
          grid[y]?.[x + 1]
        ];
        if (neighbors.includes(0)) {
          cleaned[y][x] = 0;
        }
      }
    }
  }
  return cleaned;
}

/**
 * 5x7 pixel font glyphs (each string is 7 rows of 5 bits).
 */
const FONT_5X7 = {
  A: ['01110', '10001', '10001', '11111', '10001', '10001', '10001'],
  B: ['11110', '10001', '10001', '11110', '10001', '10001', '11110'],
  C: ['01110', '10001', '10000', '10000', '10000', '10001', '01110'],
  D: ['11110', '10001', '10001', '10001', '10001', '10001', '11110'],
  E: ['11111', '10000', '10000', '11110', '10000', '10000', '11111'],
  F: ['11111', '10000', '10000', '11110', '10000', '10000', '10000'],
  G: ['01110', '10001', '10000', '10111', '10001', '10001', '01110'],
  H: ['10001', '10001', '10001', '11111', '10001', '10001', '10001'],
  I: ['01110', '00100', '00100', '00100', '00100', '00100', '01110'],
  J: ['00111', '00010', '00010', '00010', '10010', '10010', '01100'],
  K: ['10001', '10010', '10100', '11000', '10100', '10010', '10001'],
  L: ['10000', '10000', '10000', '10000', '10000', '10000', '11111'],
  M: ['10001', '11011', '10101', '10101', '10001', '10001', '10001'],
  N: ['10001', '11001', '10101', '10011', '10001', '10001', '10001'],
  O: ['01110', '10001', '10001', '10001', '10001', '10001', '01110'],
  P: ['11110', '10001', '10001', '11110', '10000', '10000', '10000'],
  Q: ['01110', '10001', '10001', '10001', '10101', '10010', '01101'],
  R: ['11110', '10001', '10001', '11110', '10100', '10010', '10001'],
  S: ['01111', '10000', '10000', '01110', '00001', '00001', '11110'],
  T: ['11111', '00100', '00100', '00100', '00100', '00100', '00100'],
  U: ['10001', '10001', '10001', '10001', '10001', '10001', '01110'],
  V: ['10001', '10001', '10001', '10001', '10001', '01010', '00100'],
  W: ['10001', '10001', '10001', '10101', '10101', '11011', '10001'],
  X: ['10001', '10001', '01010', '00100', '01010', '10001', '10001'],
  Y: ['10001', '10001', '01010', '00100', '00100', '00100', '00100'],
  Z: ['11111', '00001', '00010', '00100', '01000', '10000', '11111'],
  a: ['00000', '00000', '01110', '00001', '01111', '10001', '01111'],
  b: ['10000', '10000', '11110', '10001', '10001', '10001', '11110'],
  c: ['00000', '00000', '01110', '10000', '10000', '10001', '01110'],
  d: ['00001', '00001', '01111', '10001', '10001', '10001', '01111'],
  e: ['00000', '00000', '01110', '10001', '11111', '10000', '01110'],
  f: ['00110', '01001', '01000', '11100', '01000', '01000', '01000'],
  g: ['00000', '01111', '10001', '10001', '01111', '00001', '01110'],
  h: ['10000', '10000', '11110', '10001', '10001', '10001', '10001'],
  i: ['00100', '00000', '01100', '00100', '00100', '00100', '01110'],
  j: ['00010', '00000', '00110', '00010', '00010', '10010', '01100'],
  k: ['10000', '10000', '10010', '10100', '11000', '10100', '10010'],
  l: ['01100', '00100', '00100', '00100', '00100', '00100', '01110'],
  m: ['00000', '00000', '11010', '10101', '10101', '10001', '10001'],
  n: ['00000', '00000', '11110', '10001', '10001', '10001', '10001'],
  o: ['00000', '00000', '01110', '10001', '10001', '10001', '01110'],
  p: ['00000', '11110', '10001', '10001', '11110', '10000', '10000'],
  q: ['00000', '01111', '10001', '10001', '01111', '00001', '00001'],
  r: ['00000', '00000', '10110', '11001', '10000', '10000', '10000'],
  s: ['00000', '00000', '01111', '10000', '01110', '00001', '11110'],
  t: ['01000', '01000', '11100', '01000', '01000', '01001', '00110'],
  u: ['00000', '00000', '10001', '10001', '10001', '10011', '01101'],
  v: ['00000', '00000', '10001', '10001', '10001', '01010', '00100'],
  w: ['00000', '00000', '10001', '10001', '10101', '11011', '10001'],
  x: ['00000', '00000', '10001', '01010', '00100', '01010', '10001'],
  y: ['00000', '10001', '10001', '01111', '00001', '10001', '01110'],
  z: ['00000', '00000', '11111', '00010', '00100', '01000', '11111'],
  '-': ['00000', '00000', '00000', '11111', '00000', '00000', '00000'],
  '.': ['00000', '00000', '00000', '00000', '00000', '01100', '01100'],
  ' ': ['00000', '00000', '00000', '00000', '00000', '00000', '00000']
};

/**
 * Convert a string into a 2D boolean grid [row][col] using the 5x7 pixel font.
 */
export function textToPixelGrid(text) {
  const chars = [...text];
  const rows = 7;
  const grid = Array.from({ length: rows }, () => []);

  chars.forEach((ch, idx) => {
    const glyph = FONT_5X7[ch] || FONT_5X7[' '];
    for (let r = 0; r < rows; r++) {
      for (let c = 0; c < 5; c++) {
        grid[r].push(glyph[r][c] === '1');
      }
      if (idx < chars.length - 1) {
        grid[r].push(false); // 1-col spacing between letters
      }
    }
  });
  return grid;
}
