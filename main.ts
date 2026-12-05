// The World in One Day — Saturday 5 December 2026.
// A program that draws a newspaper front page summing up 5 December 2026's world news
// and writes it to /output/entry.png (plus a text summary to /output/entry.txt).
// Pure Node 22 standard library: a hand-built 5x7 bitmap font, a raster canvas, and a
// hand-rolled PNG encoder. No network, no dependencies, deterministic output:
// every run writes the same bytes.
//
// Outside the grader's container, MAKEFUN_OUTPUT_DIR stands in for /output:
//   mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts

import { mkdirSync, writeFileSync } from 'node:fs';
import { deflateSync } from 'node:zlib';
import { join } from 'node:path';

const OUT = process.env.MAKEFUN_OUTPUT_DIR ?? '/output';
const W = 1024;
const H = 1024;

// ---- colours ----
const PAPER: RGB = [248, 243, 230];
const INK: RGB = [26, 26, 26];
const RED: RGB = [176, 42, 32];
const GREY: RGB = [96, 89, 76];
const RULE: RGB = [186, 175, 156];

type RGB = [number, number, number];

// ---- 5x7 bitmap font: each glyph is 7 rows of 5 bits, '#' on, '.' off ----
// Written from scratch for this entry: capitals, lowercase, digits, punctuation.
const GLYPHS: Record<string, string[]> = {
  A: ['01110', '10001', '10001', '11111', '10001', '10001', '10001'],
  B: ['11110', '10001', '10001', '11110', '10001', '10001', '11110'],
  C: ['01110', '10001', '10000', '10000', '10000', '10001', '01110'],
  D: ['11110', '10001', '10001', '10001', '10001', '10001', '11110'],
  E: ['11111', '10000', '10000', '11110', '10000', '10000', '11111'],
  F: ['11111', '10000', '10000', '11110', '10000', '10000', '10000'],
  G: ['01110', '10001', '10000', '10111', '10001', '10001', '01111'],
  H: ['10001', '10001', '10001', '11111', '10001', '10001', '10001'],
  I: ['01110', '00100', '00100', '00100', '00100', '00100', '01110'],
  J: ['00111', '00010', '00010', '00010', '00010', '10010', '01100'],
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
  W: ['10001', '10001', '10001', '10101', '10101', '10101', '01010'],
  X: ['10001', '10001', '01010', '00100', '01010', '10001', '10001'],
  Y: ['10001', '10001', '01010', '00100', '00100', '00100', '00100'],
  Z: ['11111', '00001', '00010', '00100', '01000', '10000', '11111'],
  a: ['00000', '00000', '01110', '00001', '01111', '10001', '01111'],
  b: ['10000', '10000', '11110', '10001', '10001', '10001', '11110'],
  c: ['00000', '00000', '01110', '10000', '10000', '10001', '01110'],
  d: ['00001', '00001', '01111', '10001', '10001', '10001', '01111'],
  e: ['00000', '00000', '01110', '10001', '11111', '10000', '01110'],
  f: ['00110', '01001', '01000', '11110', '01000', '01000', '01000'],
  g: ['00000', '00000', '01110', '10001', '10001', '01111', '01110'],
  h: ['10000', '10000', '11110', '10001', '10001', '10001', '10001'],
  i: ['00100', '00000', '01100', '00100', '00100', '00100', '01110'],
  j: ['00010', '00000', '00110', '00010', '00010', '10010', '01100'],
  k: ['10000', '10000', '10010', '10100', '11000', '10100', '10010'],
  l: ['01100', '00100', '00100', '00100', '00100', '00100', '01110'],
  m: ['00000', '00000', '11010', '10101', '10101', '10101', '10101'],
  n: ['00000', '00000', '11110', '10001', '10001', '10001', '10001'],
  o: ['00000', '00000', '01110', '10001', '10001', '10001', '01110'],
  p: ['00000', '00000', '11110', '10001', '10001', '11110', '10000'],
  q: ['00000', '00000', '01111', '10001', '10001', '01111', '00001'],
  r: ['00000', '00000', '10110', '11001', '10000', '10000', '10000'],
  s: ['00000', '00000', '01111', '10000', '01110', '00001', '11110'],
  t: ['01000', '01000', '11100', '01000', '01000', '01000', '00110'],
  u: ['00000', '00000', '10001', '10001', '10001', '10011', '01101'],
  v: ['00000', '00000', '10001', '10001', '10001', '01010', '00100'],
  w: ['00000', '00000', '10001', '10101', '10101', '10101', '01010'],
  x: ['00000', '00000', '10001', '01010', '00100', '01010', '10001'],
  y: ['00000', '00000', '10001', '10001', '01111', '00001', '01110'],
  z: ['00000', '00000', '11111', '00010', '00100', '01000', '11111'],
  '0': ['01110', '10001', '10011', '10101', '11001', '10001', '01110'],
  '1': ['00100', '01100', '00100', '00100', '00100', '00100', '01110'],
  '2': ['01110', '10001', '00001', '00110', '01000', '10000', '11111'],
  '3': ['11111', '00010', '00100', '00010', '00001', '10001', '01110'],
  '4': ['00010', '00110', '01010', '10010', '11111', '00010', '00010'],
  '5': ['11111', '10000', '11110', '00001', '00001', '10001', '01110'],
  '6': ['00110', '01000', '10000', '11110', '10001', '10001', '01110'],
  '7': ['11111', '00001', '00010', '00100', '01000', '01000', '01000'],
  '8': ['01110', '10001', '10001', '01110', '10001', '10001', '01110'],
  '9': ['01110', '10001', '10001', '01111', '00001', '00010', '01100'],
  ' ': ['00000', '00000', '00000', '00000', '00000', '00000', '00000'],
  '.': ['00000', '00000', '00000', '00000', '00000', '01100', '01100'],
  ',': ['00000', '00000', '00000', '00000', '01100', '00100', '01000'],
  ':': ['00000', '01100', '01100', '00000', '01100', '01100', '00000'],
  ';': ['00000', '01100', '01100', '00000', '01100', '00100', '01000'],
  "'": ['00100', '00100', '01000', '00000', '00000', '00000', '00000'],
  '!': ['00100', '00100', '00100', '00100', '00100', '00000', '00100'],
  '?': ['01110', '10001', '00001', '00110', '00100', '00000', '00100'],
  '-': ['00000', '00000', '00000', '11111', '00000', '00000', '00000'],
  '(': ['00010', '00100', '01000', '01000', '01000', '00100', '00010'],
  ')': ['01000', '00100', '00010', '00010', '00010', '00100', '01000'],
  '/': ['00001', '00010', '00010', '00100', '01000', '01000', '10000'],
  '%': ['11001', '11010', '00010', '00100', '01000', '01011', '10011'],
  '&': ['01100', '10010', '10100', '01000', '10101', '10010', '01101'],
  '+': ['00000', '00100', '00100', '11111', '00100', '00100', '00000'],
  '=': ['00000', '00000', '11111', '00000', '11111', '00000', '00000'],
  '"': ['01010', '01010', '01010', '00000', '00000', '00000', '00000'],
  '•': ['00000', '00000', '01100', '01100', '00000', '00000', '00000'],
};

const BLANK = ['00000', '00000', '00000', '00000', '00000', '00000', '00000'];

// ---- raster canvas ----
const px = new Uint8Array(W * H * 3);
function fill(c: RGB): void {
  for (let i = 0; i < W * H; i++) {
    px[i * 3] = c[0];
    px[i * 3 + 1] = c[1];
    px[i * 3 + 2] = c[2];
  }
}
function rect(x: number, y: number, w: number, h: number, c: RGB): void {
  const x0 = Math.max(0, x);
  const y0 = Math.max(0, y);
  const x1 = Math.min(W, x + w);
  const y1 = Math.min(H, y + h);
  for (let yy = y0; yy < y1; yy++) {
    for (let xx = x0; xx < x1; xx++) {
      const i = (yy * W + xx) * 3;
      px[i] = c[0];
      px[i + 1] = c[1];
      px[i + 2] = c[2];
    }
  }
}
function setPix(x: number, y: number, c: RGB): void {
  if (x < 0 || x >= W || y < 0 || y >= H) return;
  const i = (y * W + x) * 3;
  px[i] = c[0];
  px[i + 1] = c[1];
  px[i + 2] = c[2];
}

// ---- text ----
function textWidth(s: string, scale: number): number {
  return s.length * 6 * scale;
}
function drawGlyph(ch: string, x: number, y: number, scale: number, c: RGB, bold: boolean): void {
  const g = GLYPHS[ch] ?? BLANK;
  for (let r = 0; r < 7; r++) {
    const row = g[r]!;
    for (let col = 0; col < 5; col++) {
      if (row[col] === '1') {
        for (let dy = 0; dy < scale; dy++) {
          for (let dx = 0; dx < scale; dx++) {
            setPix(x + col * scale + dx, y + r * scale + dy, c);
            if (bold) setPix(x + col * scale + dx + 1, y + r * scale + dy, c);
          }
        }
      }
    }
  }
}
function drawText(s: string, x: number, y: number, scale: number, c: RGB, bold = false): void {
  let cx = x;
  for (const ch of s) {
    drawGlyph(ch, cx, y, scale, c, bold);
    cx += 6 * scale;
  }
}
function drawCentred(s: string, y: number, scale: number, c: RGB, bold = false): void {
  drawText(s, Math.round((W - textWidth(s, scale)) / 2), y, scale, c, bold);
}
function wrapText(s: string, scale: number, maxWidth: number): string[] {
  const lines: string[] = [];
  let line = '';
  for (const word of s.split(' ')) {
    const trial = line === '' ? word : `${line} ${word}`;
    if (textWidth(trial, scale) <= maxWidth) {
      line = trial;
    } else {
      if (line !== '') lines.push(line);
      line = word;
    }
  }
  if (line !== '') lines.push(line);
  return lines;
}
function drawPara(s: string, x: number, y: number, scale: number, maxWidth: number, c: RGB, leading: number, bold = false): number {
  const lines = wrapText(s, scale, maxWidth);
  for (const ln of lines) {
    drawText(ln, x, y, scale, c, bold);
    y += 7 * scale + leading;
  }
  return y;
}

// ---- PNG encoder (colour type 2, 8-bit, filter 0 on every row) ----
const CRC_TABLE: number[] = (() => {
  const t: number[] = [];
  for (let n = 0; n < 256; n++) {
    let c = n;
    for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
    t.push(c >>> 0);
  }
  return t;
})();
function crc32(b: Buffer): number {
  let c = 0xffffffff;
  for (const v of b) c = CRC_TABLE[(c ^ v) & 0xff]! ^ (c >>> 8);
  return (c ^ 0xffffffff) >>> 0;
}
function chunk(type: string, data: Buffer): Buffer {
  const out = Buffer.alloc(12 + data.length);
  out.writeUInt32BE(data.length, 0);
  out.write(type, 4, 'ascii');
  data.copy(out, 8);
  out.writeUInt32BE(crc32(Buffer.concat([Buffer.from(type, 'ascii'), data])), 8 + data.length);
  return out;
}
function encodePng(): Buffer {
  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(W, 0);
  ihdr.writeUInt32BE(H, 4);
  ihdr[8] = 8; // bit depth
  ihdr[9] = 2; // colour type RGB
  ihdr[10] = 0;
  ihdr[11] = 0;
  ihdr[12] = 0;
  const raw = Buffer.alloc(H * (1 + W * 3));
  for (let y = 0; y < H; y++) {
    raw[y * (1 + W * 3)] = 0;
    raw.set(px.subarray(y * W * 3, (y + 1) * W * 3), y * (1 + W * 3) + 1);
  }
  const idat = deflateSync(raw, { level: 9 });
  return Buffer.concat([
    Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]),
    chunk('IHDR', ihdr),
    chunk('IDAT', idat),
    chunk('IEND', Buffer.alloc(0)),
  ]);
}

// ---- the day's news (researched live, 5 December 2026) ----
const TITLE = 'The World in One Day — Saturday 5 December 2026';
const LEAD_HEADLINE = 'RUSSIAN DRONE STRIKES KILL 25 ACROSS UKRAINE';
const LEAD_DECK =
  "German embassy hit in Kyiv as drones strike the capital's historic centre; six die in a strike on a Kharkiv bus station. Berlin summons Moscow's envoy.";
const STORIES: { kicker: string; headline: string; body: string }[] = [
  {
    kicker: 'RUSSIA',
    headline: 'BLAST AT SAROV NUCLEAR CENTRE KILLS FIVE',
    body: "Explosion at Russia's top nuclear-weapons research site kills five. Officials say there is no radiation risk.",
  },
  {
    kicker: 'INDONESIA',
    headline: 'PAPUA UNREST DEATH TOLL RISES TO 62',
    body: 'Violence after an independence anniversary leaves 62 dead, police say, as unrest spreads across the province.',
  },
  {
    kicker: 'INDIA',
    headline: "INDIA'S CENTRAL BANK LIFTS KEY RATE TO 6%",
    body: 'The Reserve Bank raises its repo rate by 50 basis points in a bid to tame inflation.',
  },
  {
    kicker: 'UNITED STATES',
    headline: 'BOLTON SENTENCED TO SIX MONTHS IN PRISON',
    body: 'The ex-Trump adviser is jailed over classified files. The Supreme Court lets a Fort Hood execution proceed.',
  },
];
const ALSO: string[] = [
  'Kim Jong Un ends his first state visit to China',
  'Cuba condemns a military jet over Havana',
  'Gukesh draws Game 9; Sindarov keeps a two-point chess lead',
  'Winter rains flood displacement camps in Gaza',
  'El Nino is set to persist into 2027, the WMO warns',
];

// ---- layout ----
function drawPage(): void {
  fill(PAPER);
  const M = 40;
  const CW = W - 2 * M;

  // Masthead.
  rect(M, 30, CW, 5, RED);
  drawCentred('THE WORLD IN ONE DAY', 44, 6, INK, true);
  rect(M, 96, CW, 2, INK);
  drawCentred('SATURDAY, 5 DECEMBER 2026  •  WORLD SOIL DAY', 110, 2, GREY);
  rect(M, 134, CW, 1, RULE);

  // Lead story.
  let y = 154;
  drawText('UKRAINE', M, y, 2, RED, true);
  y += 26;
  y = drawPara(LEAD_HEADLINE, M, y, 4, CW, INK, 8, true);
  y += 8;
  y = drawPara(LEAD_DECK, M, y, 2, CW, INK, 6);
  y += 14;
  rect(M, y, CW, 2, INK);
  y += 18;

  // Two-by-two grid of secondary stories.
  const cellW = Math.floor((CW - 40) / 2);
  const rowH = 196;
  for (let i = 0; i < STORIES.length; i++) {
    const s = STORIES[i]!;
    const col = i % 2;
    const row = Math.floor(i / 2);
    const x = M + col * (cellW + 40);
    const cy = y + row * rowH;
    if (col === 1) rect(x - 20, cy, 1, rowH - 16, RULE);
    drawText(s.kicker, x, cy, 2, RED, true);
    let sy = cy + 26;
    sy = drawPara(s.headline, x, sy, 3, cellW, INK, 6, true);
    sy += 4;
    drawPara(s.body, x, sy, 2, cellW, INK, 5);
  }
  y += 2 * rowH + 4;
  rect(M, y, CW, 2, INK);
  y += 16;

  // Also in the news.
  drawText('ALSO IN THE NEWS', M, y, 2, RED, true);
  y += 26;
  for (const item of ALSO) {
    drawText('•  ' + item, M, y, 2, INK);
    y += 22;
  }
  y += 8;
  rect(M, y, CW, 1, RULE);
  y += 12;
  drawCentred('Sources: BBC, Al Jazeera, Reuters, The Hindu, The Times of India', y, 2, GREY);
}

function summaryText(): string {
  const lines: string[] = [TITLE, ''];
  lines.push(`LEAD — ${LEAD_HEADLINE}`);
  lines.push(LEAD_DECK);
  lines.push('');
  for (const s of STORIES) {
    lines.push(`${s.kicker} — ${s.headline}`);
    lines.push(s.body);
    lines.push('');
  }
  lines.push('ALSO IN THE NEWS:');
  for (const item of ALSO) lines.push(`- ${item}`);
  lines.push('');
  lines.push('Sources: BBC, Al Jazeera, Reuters, The Hindu, The Times of India');
  return lines.join('\n') + '\n';
}

function main(): void {
  drawPage();
  const png = encodePng();
  mkdirSync(OUT, { recursive: true });
  writeFileSync(join(OUT, 'entry.png'), png);
  const text = summaryText();
  writeFileSync(join(OUT, 'entry.txt'), text);
  console.log(text);
  console.log(`Wrote ${join(OUT, 'entry.png')} (${png.length} bytes, ${W}x${H})`);
  if (png.length > 1048576) console.error('picture cap: entry.png is over 1 MiB');
}

main();
