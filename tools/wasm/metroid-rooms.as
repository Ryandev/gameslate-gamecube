/*
 * The slow loops of the two Metroid Primes' rooms, which took the interpreter some ten seconds a room
 * (AssemblyScript, built by tools/build-wasm.mjs): its packed bytes unpacked, its textures decoded,
 * and its picture from above laid on its floor's.
 *
 * Every buffer is one take() gave.
 */

let top: usize = (__heap_base + 15) & ~15;

/** Where the next buffer goes: what release() takes, to let go of those from it on. */
export function here(): usize {
  return top;
}

export function release(at: usize): void {
  top = at;
}

/** Moves what lies at `from` down to `base`, a here() of before, and lets go of all after it. */
export function settle(base: usize, from: usize, bytes: i32): void {
  memory.copy(base, from, bytes);
  top = base;
  take(bytes);
}

/** A buffer of so many bytes, holding anything; 0 when there is no room. */
export function take(bytes: i32): usize {
  if (bytes < 0) return 0;
  const at = top;
  const end = (at + <usize>bytes + 15) & ~15;
  const want = <i32>((end + 65535) >>> 16);
  const have = memory.size();
  if (want > have && memory.grow(want - have) < 0) return 0;
  top = end;
  return at;
}

/** A buffer of so many bytes, all 0: a floor's picture is 60 MB, which the sandbox would first make itself. */
export function blank(bytes: i32): usize {
  const at = take(bytes);
  if (at) memory.fill(at, 0, bytes);
  return at;
}

function taken(bytes: i32): usize {
  const at = take(bytes);
  if (!at) unreachable();
  return at;
}

// ---- LZO1X: our own reading of the format, from no LZO source (the library is GPL) ----

/* unpack()'s answers (FAULTS in rooms/unpack.ts) */
const OK = 0;
const ENDS_EARLY = 1;
const PAST_SIZE = 2;
const BEFORE_START = 3;
const RUNS_OFF = 4;

const LITERALS_AFTER = 3;
const FIRST_RUN_BIAS = 17;
const FAR = 0x4000;
const NEAR_AFTER_RUN = 0x801;
/* a first byte or a run longer than this is followed as a run is */
const RUN = 4;

let from: usize = 0;
let fromEnd: usize = 0;
let to: usize = 0;
let toEnd: usize = 0;
let fault: i32 = OK;

function byte(): i32 {
  if (from >= fromEnd) {
    fault = ENDS_EARLY;
    return 1;
  }
  return load<u8>(from++);
}

/* a length that didn't fit its bits: a zero byte is 255 more, the first other byte ends it */
function long(low: i32, base: i32): i32 {
  if (low != 0) return low;
  let sum = base;
  let b = byte();
  for (; b == 0; b = byte()) sum += 255;
  return sum + b;
}

function pair(): i32 {
  const low = byte();
  return low | (byte() << 8);
}

function plain(count: i32): i32 {
  if (<usize>count > fromEnd - from) fault = fault || ENDS_EARLY;
  else if (<usize>count > toEnd - to) fault = fault || PAST_SIZE;
  if (fault) return count;
  memory.copy(to, from, count);
  from += count;
  to += count;
  return count;
}

/*
 * One stream: instructions, each a run of plain bytes, or a copy of bytes already unpacked with up
 * to three plain bytes after it. What a byte under 16 means depends on what came before it.
 */
function unpackStream(): void {
  const start = to;
  let before = 0;
  if (from < fromEnd && <i32>load<u8>(from) > FIRST_RUN_BIAS) before = plain(byte() - FIRST_RUN_BIAS);
  while (!fault) {
    const code = byte();
    if (fault) return;
    if (code < 16 && before == 0) {
      before = plain(long(code, 15) + 3);
      continue;
    }
    let length: i32, distance: i32, after: i32;
    if (code >= 64) {
      length = (code >> 5) + 1;
      distance = ((code >> 2) & 7) + (byte() << 3) + 1;
      after = code & LITERALS_AFTER;
    } else if (code >= 16) {
      const far = code < 32;
      length = (far ? long(code & 7, 7) : long(code & 31, 31)) + 2;
      const p = pair();
      distance = far ? FAR + ((code & 8) << 11) + (p >> 2) : (p >> 2) + 1;
      after = p & LITERALS_AFTER;
      /* the end's own mark: a far copy from exactly where the far ones start */
      if (far && distance == FAR) return;
    } else {
      const near = (code >> 2) + (byte() << 2);
      length = before >= RUN ? 3 : 2;
      distance = near + (before >= RUN ? NEAR_AFTER_RUN : 1);
      after = code & LITERALS_AFTER;
    }
    if (fault) return;
    if (<usize>distance > to - start) fault = BEFORE_START;
    else if (<usize>length > toEnd - to) fault = PAST_SIZE;
    if (fault) return;
    /* a byte at a time: a copy may run into what it writes */
    for (const end = to + length; to < end; to++) store<u8>(to, load<u8>(to - distance));
    before = plain(after);
  }
}

/** A packed resource: chunks, each a 16-bit size and a stream, or plain bytes where the size is negative. */
export function unpack(packed: usize, bytes: i32, out: usize, size: i32): i32 {
  const end = packed + bytes;
  fault = OK;
  from = packed;
  to = out;
  toEnd = out + size;
  while (to < toEnd) {
    if (from + 2 > end) return RUNS_OFF;
    const length = <i32>bswap<i16>(load<i16>(from));
    from += 2;
    const chunk = <usize>abs(length);
    if (chunk == 0 || chunk > end - from) return RUNS_OFF;
    const next = from + chunk;
    fromEnd = next;
    if (length < 0) plain(<i32>chunk);
    else unpackStream();
    if (fault) return fault;
    from = next;
  }
  return OK;
}

// ---- raw DEFLATE (RFC 1951) ----
/*! Derived from puff.c in madler/zlib (zlib licence, Copyright (C) 2002-2013 Mark Adler), altered; see THIRD_PARTY_NOTICES.md */

/* inflate()'s own answers, after unpack()'s (FAULTS in rooms/unpack.ts) */
const BAD_CODE = 5;
const BAD_STORED = 6;

const MAX_BITS = 15;
const END_OF_BLOCK = 256;
const FIXED_LITERALS = 288;
const DISTANCES = 30;
const LENGTHS = 29;
const LENGTH_BASE: usize = memory.data<u16>([3, 4, 5, 6, 7, 8, 9, 10, 11, 13, 15, 17, 19, 23, 27, 31, 35, 43, 51, 59, 67, 83, 99, 115, 131, 163, 195, 227, 258]);
const LENGTH_EXTRA: usize = memory.data<u8>([0, 0, 0, 0, 0, 0, 0, 0, 1, 1, 1, 1, 2, 2, 2, 2, 3, 3, 3, 3, 4, 4, 4, 4, 5, 5, 5, 5, 0]);
const DISTANCE_BASE: usize = memory.data<u16>([1, 2, 3, 4, 5, 7, 9, 13, 17, 25, 33, 49, 65, 97, 129, 193, 257, 385, 513, 769, 1025, 1537, 2049, 3073, 4097, 6145, 8193, 12289, 16385, 24577]);
const DISTANCE_EXTRA: usize = memory.data<u8>([0, 0, 0, 0, 1, 1, 2, 2, 3, 3, 4, 4, 5, 5, 6, 6, 7, 7, 8, 8, 9, 9, 10, 10, 11, 11, 12, 12, 13, 13]);
/* the order the code-length code's own lengths are sent in */
const LENGTHS_ORDER: usize = memory.data<u8>([16, 17, 18, 0, 8, 7, 9, 6, 10, 5, 11, 4, 12, 3, 13, 2, 14, 1, 15]);

/* a code: how many codes there are of each length, then the symbols in the codes' order */
const SYMBOLS_AT = (MAX_BITS + 1) * 2;
const literals: usize = memory.data(SYMBOLS_AT + FIXED_LITERALS * 2);
const distances: usize = memory.data(SYMBOLS_AT + 32 * 2);
const lengths: usize = memory.data(FIXED_LITERALS + 32);
const offsets: usize = memory.data((MAX_BITS + 2) * 2);

let bitBuffer: u32 = 0;
let bitCount: i32 = 0;

function bits(need: i32): i32 {
  let value = bitBuffer;
  while (bitCount < need) {
    value |= <u32>byte() << bitCount;
    bitCount += 8;
  }
  bitBuffer = value >> need;
  bitCount -= need;
  return value & ((1 << need) - 1);
}

/* `complete`: refuse a code that leaves codes unused, which only a distance code of one symbol may */
function readCode(code: usize, from: usize, count: i32, complete: bool): void {
  memory.fill(code, 0, SYMBOLS_AT);
  for (let i = 0; i < count; i++) {
    const at = code + (<usize>load<u8>(from + i) << 1);
    store<u16>(at, load<u16>(at) + 1);
  }
  let left = 1;
  for (let length = 1; length <= MAX_BITS; length++) {
    left = (left << 1) - <i32>load<u16>(code + (length << 1));
    if (left < 0) {
      fault = fault || BAD_CODE;
      return;
    }
  }
  if (complete && left > 0 && count - <i32>load<u16>(code) > 1) {
    fault = fault || BAD_CODE;
    return;
  }
  store<u16>(offsets, 0, 2);
  for (let length = 1; length <= MAX_BITS; length++) store<u16>(offsets + (length << 1), load<u16>(offsets + (length << 1)) + load<u16>(code + (length << 1)), 2);
  for (let i = 0; i < count; i++) {
    const length = <usize>load<u8>(from + i);
    if (length == 0) continue;
    const at = load<u16>(offsets + (length << 1));
    store<u16>(code + SYMBOLS_AT + (<usize>at << 1), <u16>i);
    store<u16>(offsets + (length << 1), at + 1);
  }
}

function decode(code: usize): i32 {
  let value = 0;
  let first = 0;
  let index = 0;
  for (let length = 1; length <= MAX_BITS; length++) {
    value |= bits(1);
    const count = <i32>load<u16>(code + (length << 1));
    if (value - count < first) return load<u16>(code + SYMBOLS_AT + ((index + value - first) << 1));
    index += count;
    first = (first + count) << 1;
    value <<= 1;
  }
  fault = fault || BAD_CODE;
  return END_OF_BLOCK;
}

function storedBlock(): void {
  bitBuffer = 0;
  bitCount = 0;
  const length = pair();
  if ((length ^ 0xffff) != pair()) fault = fault || BAD_STORED;
  else plain(length);
}

/* the codes of a block that names its own */
function readCodes(): void {
  const literalCount = bits(5) + 257;
  const distanceCount = bits(5) + 1;
  const lengthCount = bits(4) + 4;
  if (literalCount > 286 || distanceCount > DISTANCES) {
    fault = fault || BAD_CODE;
    return;
  }
  memory.fill(lengths, 0, 19);
  for (let i = 0; i < lengthCount; i++) store<u8>(lengths + load<u8>(LENGTHS_ORDER + i), <u8>bits(3));
  readCode(literals, lengths, 19, true);
  const total = literalCount + distanceCount;
  for (let i = 0; i < total && !fault; ) {
    const symbol = decode(literals);
    if (symbol < 16) {
      store<u8>(lengths + i++, <u8>symbol);
      continue;
    }
    if (symbol == 16 && i == 0) fault = fault || BAD_CODE;
    if (fault) return;
    const last: u8 = symbol == 16 ? load<u8>(lengths + i - 1) : 0;
    const again = symbol == 16 ? 3 + bits(2) : symbol == 17 ? 3 + bits(3) : 11 + bits(7);
    if (i + again > total) {
      fault = fault || BAD_CODE;
      return;
    }
    memory.fill(lengths + i, last, again);
    i += again;
  }
  if (load<u8>(lengths + END_OF_BLOCK) == 0) fault = fault || BAD_CODE;
  if (fault) return;
  readCode(distances, lengths + literalCount, distanceCount, true);
  readCode(literals, lengths, literalCount, true);
}

function fixedCodes(): void {
  memory.fill(lengths, 8, 144);
  memory.fill(lengths + 144, 9, 112);
  memory.fill(lengths + 256, 7, 24);
  memory.fill(lengths + 280, 8, 8);
  readCode(literals, lengths, FIXED_LITERALS, true);
  memory.fill(lengths, 5, DISTANCES);
  readCode(distances, lengths, DISTANCES, false);
}

function codedBlock(start: usize): void {
  while (!fault) {
    const symbol = decode(literals);
    if (fault || symbol == END_OF_BLOCK) return;
    if (symbol < END_OF_BLOCK) {
      if (to >= toEnd) fault = PAST_SIZE;
      else store<u8>(to++, <u8>symbol);
      continue;
    }
    const no = symbol - END_OF_BLOCK - 1;
    if (no >= LENGTHS) {
      fault = BAD_CODE;
      return;
    }
    const length = <i32>load<u16>(LENGTH_BASE + (no << 1)) + bits(load<u8>(LENGTH_EXTRA + no));
    const far = decode(distances);
    if (far >= DISTANCES) fault = fault || BAD_CODE;
    if (fault) return;
    const back = <i32>load<u16>(DISTANCE_BASE + (far << 1)) + bits(load<u8>(DISTANCE_EXTRA + far));
    if (<usize>back > to - start) fault = fault || BEFORE_START;
    else if (<usize>length > toEnd - to) fault = fault || PAST_SIZE;
    if (fault) return;
    for (const end = to + length; to < end; to++) store<u8>(to, load<u8>(to - back));
  }
}

/** A stream unpacked into `out`, which it fills. */
export function inflate(packed: usize, bytes: i32, out: usize, size: i32): i32 {
  fault = OK;
  from = packed;
  fromEnd = packed + bytes;
  to = out;
  toEnd = out + size;
  bitBuffer = 0;
  bitCount = 0;
  let last = 0;
  while (!last && !fault) {
    last = bits(1);
    const kind = bits(2);
    if (kind == 0) storedBlock();
    else if (kind == 3) fault = fault || BAD_CODE;
    else {
      if (kind == 1) fixedCodes();
      else readCodes();
      codedBlock(out);
    }
  }
  if (fault) return fault;
  return to == toEnd ? OK : ENDS_EARLY;
}

// ---- the console's compressed texture (CMPR) ----

const colours: usize = memory.data(16);

/* a colour's 5, 6 and 5 bits as a texel */
function end(v: u32): u32 {
  const r = v >> 11;
  const g = (v >> 5) & 0x3f;
  const b = v & 0x1f;
  return 0xff000000 | (((b << 3) | (b >> 2)) << 16) | (((g << 2) | (g >> 4)) << 8) | ((r << 3) | (r >> 2));
}

function blockColours(at: usize): void {
  const first = <u32>bswap<u16>(load<u16>(at));
  const second = <u32>bswap<u16>(load<u16>(at, 2));
  store<u32>(colours, end(first));
  store<u32>(colours, end(second), 4);
  const four = first > second;
  for (let c: usize = 0; c < 3; c++) {
    const p = <i32>load<u8>(colours + c);
    const q = <i32>load<u8>(colours + c, 4);
    store<u8>(colours + c, four ? (p * 5 + q * 3) >> 3 : p + (q - p) / 2, 8);
    store<u8>(colours + c, four ? (q * 5 + p * 3) >> 3 : p + (q - p) / 2, 12);
  }
  store<u8>(colours, 255, 11);
  store<u8>(colours, four ? 255 : 0, 15);
}

/** Its texels, four bytes each, into `out`. */
export function cmpr(data: usize, width: i32, height: i32, out: usize): void {
  let at = data;
  for (let tileY = 0; tileY < height; tileY += 8) {
    for (let tileX = 0; tileX < width; tileX += 8) {
      for (let block = 0; block < 4; block++, at += 8) {
        blockColours(at);
        const x0 = tileX + (block & 1) * 4;
        const y0 = tileY + (block >> 1) * 4;
        const across = min(4, width - x0);
        for (let y = 0; y < 4 && y0 + y < height; y++) {
          const bits = <u32>load<u8>(at + y, 4);
          const row = out + <usize>((y0 + y) * width + x0) * 4;
          for (let x = 0; x < across; x++) store<u32>(row + x * 4, load<u32>(colours + (((bits >> (6 - x * 2)) & 3) << 2)));
        }
      }
    }
  }
}

// ---- a room from straight above ----

const NOWHERE: f32 = -1e9;
/* a corner's values: x, y, height, then where it is in its light, its surface and its glow */
const VALUES = 9;
const CORNER_BYTES: usize = VALUES * 4;
const TRIANGLE_BYTES: usize = CORNER_BYTES * 3;
const HOLE_ALPHA = 128;

let width = 0;
let height = 0;
let scale: f64 = 0;
let left: f64 = 0;
let above: f64 = 0;
let under: usize = 0;
let heights: usize = 0;
let shown: usize = 0;
let shares: usize = 0;

/** The room's window: its size, and px = x · scale + left, py = above − y · scale in it. */
export function room(w: i32, h: i32, pixelsAMetre: f64, x: f64, y: f64): void {
  width = w;
  height = h;
  scale = pixelsAMetre;
  left = x;
  above = y;
  const size = w * h;
  under = taken(size * 4);
  heights = taken(size * 4);
  shown = taken(size * 4);
  shares = taken(size * 8);
  for (let i: usize = 0; i < <usize>size; i++) {
    store<f32>(under + i * 4, NOWHERE);
    store<f32>(heights + i * 4, NOWHERE);
    store<i32>(shown + i * 4, -1);
  }
}

/* the triangle being filled: its row's and column's bounds, and what the shares of its second and third corner grow by */
let x0 = 0;
let x1 = 0;
let y0 = 0;
let y1 = 0;
let ax: f64 = 0;
let ay: f64 = 0;
let bx: f64 = 0;
let by: f64 = 0;
let cx: f64 = 0;
let cy: f64 = 0;
let area: f64 = 0;

function place(a: usize, b: usize, c: usize): bool {
  const x = <f64>load<f32>(a);
  const y = <f64>load<f32>(a, 4);
  ax = x * scale + left;
  ay = above - y * scale;
  bx = (<f64>load<f32>(b) - x) * scale;
  by = (y - <f64>load<f32>(b, 4)) * scale;
  cx = (<f64>load<f32>(c) - x) * scale;
  cy = (y - <f64>load<f32>(c, 4)) * scale;
  area = bx * cy - cx * by;
  if (area == 0) return false;
  x0 = <i32>max(0, ceil(min(0, min(bx, cx)) + ax - 0.5));
  x1 = <i32>min(<f64>(width - 1), floor(max(0, max(bx, cx)) + ax - 0.5));
  y0 = <i32>max(0, ceil(min(0, min(by, cy)) + ay - 0.5));
  y1 = <i32>min(<f64>(height - 1), floor(max(0, max(by, cy)) + ay - 0.5));
  return x0 <= x1;
}

/** The highest ground at each pixel, and as high as that so far round it: what may show there. */
export function ground(points: usize, corners: usize, count: i32, reach: i32): usize {
  for (let t = 0; t < count; t += 3) {
    const at = corners + <usize>t * 2;
    const a = points + <usize>load<u16>(at) * 12;
    const b = points + <usize>load<u16>(at, 2) * 12;
    const c = points + <usize>load<u16>(at, 4) * 12;
    if (!place(a, b, c)) continue;
    const z = load<f32>(a, 8);
    const up = <f64>(load<f32>(b, 8) - z);
    const vp = <f64>(load<f32>(c, 8) - z);
    for (let y = y0; y <= y1; y++) {
      const py = <f64>y + 0.5 - ay;
      for (let x = x0; x <= x1; x++) {
        const px = <f64>x + 0.5 - ax;
        const second = (px * cy - cx * py) / area;
        const third = (bx * py - px * by) / area;
        if (second < 0 || third < 0 || second + third > 1) continue;
        const h = <f32>(<f64>z + up * second + vp * third);
        const p = under + <usize>(y * width + x) * 4;
        if (h > load<f32>(p)) store<f32>(p, h);
      }
    }
  }
  if (reach == 0) return under;
  const spare = taken(width * height * 4);
  grow(under, spare, 1, width, height, width, reach);
  grow(spare, under, width, height, width, 1, reach);
  return under;
}

function grow(src: usize, dst: usize, step: i32, length: i32, lines: i32, line: i32, reach: i32): void {
  for (let i = 0; i < width * height; i++) store<f32>(dst + <usize>i * 4, NOWHERE);
  for (let l = 0; l < lines; l++) {
    for (let k = 0; k < length; k++) {
      const h = load<f32>(src + <usize>(l * line + k * step) * 4);
      if (h == NOWHERE) continue;
      const last = min(length - 1, k + reach);
      for (let d = max(0, k - reach); d <= last; d++) {
        const p = dst + <usize>(l * line + d * step) * 4;
        if (h > load<f32>(p)) store<f32>(p, h);
      }
    }
  }
}

/* a material: whether it is drawn (0 no, 1 whole, 2 with holes), then its light, surface and glow, each its texels, width and height (no texels: none) */
@unmanaged class Material {
  look: i32;
  light: usize;
  lightWidth: i32;
  lightHeight: i32;
  surface: usize;
  surfaceWidth: i32;
  surfaceHeight: i32;
  glow: usize;
  glowWidth: i32;
  glowHeight: i32;
}

function across(at: usize, second: f64, third: f64): f64 {
  const first = <f64>load<f32>(at);
  return first + (<f64>load<f32>(at, CORNER_BYTES) - first) * second + (<f64>load<f32>(at, CORNER_BYTES * 2) - first) * third;
}

/* nearest, and round again past its edge */
function texel(pixels: usize, w: i32, h: i32, u: f64, v: f64): usize {
  const x = min(w - 1, <i32>((u - floor(u)) * <f64>w));
  const y = min(h - 1, <i32>((v - floor(v)) * <f64>h));
  return pixels + <usize>(y * w + x) * 4;
}

/** The highest shape at each pixel, among those no higher than `over` above the ground there. */
export function shapes(corners: usize, materialOf: usize, count: i32, materials: usize, over: f64): void {
  for (let t = 0; t < count; t++) {
    const material = changetype<Material>(materials + <usize>load<u16>(materialOf + <usize>t * 2) * offsetof<Material>());
    if (material.look == 0) continue;
    const a = corners + <usize>t * TRIANGLE_BYTES;
    if (!place(a, a + CORNER_BYTES, a + CORNER_BYTES * 2)) continue;
    const holes = material.look == 2 && material.surface != 0;
    for (let y = y0; y <= y1; y++) {
      const py = <f64>y + 0.5 - ay;
      for (let x = x0; x <= x1; x++) {
        const px = <f64>x + 0.5 - ax;
        const second = (px * cy - cx * py) / area;
        const third = (bx * py - px * by) / area;
        if (second < 0 || third < 0 || second + third > 1) continue;
        const p = <usize>(y * width + x) * 4;
        const h = across(a + 8, second, third);
        if (h <= <f64>load<f32>(heights + p) || h > <f64>load<f32>(under + p) + over) continue;
        if (holes && <i32>load<u8>(texel(material.surface, material.surfaceWidth, material.surfaceHeight, across(a + 20, second, third), across(a + 24, second, third)), 3) < HOLE_ALPHA) continue;
        store<f32>(heights + p, <f32>h);
        store<i32>(shown + p, t);
        store<f32>(shares + p * 2, <f32>second);
        store<f32>(shares + p * 2, <f32>third, 4);
      }
    }
  }
}

// ---- what stands on a floor, and what shows on it: the window at a pixel a metre ----

const THOUSAND = 1000;

/* a triangle of three corners at `stride` bytes each, by the places its three heights are at */
let slopeB: f64 = 0;
let slopeC: f64 = 0;
let base: f64 = 0;
function rise(a: usize, b: usize, c: usize): void {
  base = <f64>load<f32>(a, 8);
  slopeB = <f64>load<f32>(b, 8) - base;
  slopeC = <f64>load<f32>(c, 8) - base;
}
/* the triangle's height at a pixel's middle, NOWHERE beside it */
function heightAt(x: i32, y: i32): f64 {
  const px = <f64>x + 0.5 - ax;
  const py = <f64>y + 0.5 - ay;
  const second = (px * cy - cx * py) / area;
  const third = (bx * py - px * by) / area;
  return second < 0 || third < 0 || second + third > 1 ? <f64>NOWHERE : base + slopeB * second + slopeC * third;
}

const corner = (points: usize, corners: usize, i: i32): usize => points + <usize>load<u16>(corners + <usize>i * 2) * 12;

/** After ground() of a thing: how much of its top has none of these triangles higher than `below` under it, in thousandths. */
export function standsAlone(points: usize, corners: usize, count: i32, below: f64): i32 {
  const size = width * height;
  const held = taken(size);
  memory.fill(held, 0, size);
  for (let t = 0; t < count; t += 3) {
    const a = corner(points, corners, t);
    const b = corner(points, corners, t + 1);
    const c = corner(points, corners, t + 2);
    if (!place(a, b, c)) continue;
    rise(a, b, c);
    for (let y = y0; y <= y1; y++) {
      for (let x = x0; x <= x1; x++) {
        const i = <usize>(y * width + x);
        const top = load<f32>(under + i * 4);
        if (top != NOWHERE && heightAt(x, y) > <f64>top - below) store<u8>(held + i, 1);
      }
    }
  }
  let all = 0;
  let alone = 0;
  for (let i: usize = 0; i < <usize>size; i++) {
    if (load<f32>(under + i * 4) == NOWHERE) continue;
    all++;
    if (!load<u8>(held + i)) alone++;
  }
  return all ? (alone * THOUSAND) / all : 0;
}

/* ground with no shape within `below` of it */
const isBare = (i: usize, below: f64): bool => load<f32>(under + i * 4) != NOWHERE && <f64>load<f32>(heights + i * 4) < <f64>load<f32>(under + i * 4) - below;

/** After ground() and shapes(): how much of a thing's shapes lie on ground nothing shows on, in thousandths. */
export function onBare(corners: usize, count: i32, near: f64): i32 {
  let all: f64 = 0;
  let bare: f64 = 0;
  for (let t = 0; t < count; t++) {
    const a = corners + <usize>t * TRIANGLE_BYTES;
    if (!place(a, a + CORNER_BYTES, a + CORNER_BYTES * 2)) continue;
    /* its whole size, for the window cuts what lies outside the room */
    all += abs(area) / 2;
    rise(a, a + CORNER_BYTES, a + CORNER_BYTES * 2);
    for (let y = y0; y <= y1; y++) {
      for (let x = x0; x <= x1; x++) {
        const i = <usize>(y * width + x);
        if (isBare(i, near) && abs(heightAt(x, y) - <f64>load<f32>(under + i * 4)) <= near) bare++;
      }
    }
  }
  return all > 0 ? <i32>((bare * THOUSAND) / all) : 0;
}

/**
 * A byte a triangle of the ground: 0 for one with more than `most` pixels nothing shows on, and
 * more of those than of the others.
 */
export function showing(points: usize, corners: usize, count: i32, below: f64, most: i32): usize {
  const out = taken(count / 3);
  for (let t = 0; t < count; t += 3) {
    const a = corner(points, corners, t);
    const b = corner(points, corners, t + 1);
    const c = corner(points, corners, t + 2);
    let bare = 0;
    let shows = 0;
    if (place(a, b, c)) {
      rise(a, b, c);
      for (let y = y0; y <= y1; y++) {
        for (let x = x0; x <= x1; x++) {
          const h = heightAt(x, y);
          if (h == <f64>NOWHERE) continue;
          const i = <usize>(y * width + x);
          /* ground under other ground is neither here nor there */
          if (h < <f64>load<f32>(under + i * 4) - below) continue;
          if (isBare(i, below)) bare++;
          else shows++;
        }
      }
    }
    store<u8>(out + <usize>(t / 3), bare > most && bare > shows ? 0 : 1);
  }
  return out;
}

/* a light picture between its four nearest: it has a texel every metre or so, and the console draws no squares of it */
let litX = 0;
let litY = 0;
let partX: f64 = 0;
let partY: f64 = 0;
function lightPlace(w: i32, h: i32, u: f64, v: f64): void {
  const x = max(0, min(<f64>w - 1.001, (u - floor(u)) * <f64>w - 0.5));
  const y = max(0, min(<f64>h - 1.001, (v - floor(v)) * <f64>h - 0.5));
  litX = <i32>x;
  litY = <i32>y;
  partX = x - floor(x);
  partY = y - floor(y);
}

/**
 * The room's colours, the game's own: its light times its surface, plus its glow, then the app's
 * lift (256 bytes). What isn't drawn stays clear.
 */
export function paint(corners: usize, materialOf: usize, materials: usize, lift: usize): usize {
  const size = width * height;
  const out = taken(size * 4);
  memory.fill(out, 0, size * 4);
  for (let i: usize = 0; i < <usize>size; i++) {
    const t = load<i32>(shown + i * 4);
    if (t < 0) continue;
    const m = changetype<Material>(materials + <usize>load<u16>(materialOf + <usize>t * 2) * offsetof<Material>());
    const a = corners + <usize>t * TRIANGLE_BYTES;
    const second = <f64>load<f32>(shares + i * 8);
    const third = <f64>load<f32>(shares + i * 8, 4);
    if (m.light) lightPlace(m.lightWidth, m.lightHeight, across(a + 12, second, third), across(a + 16, second, third));
    const own = m.surface ? texel(m.surface, m.surfaceWidth, m.surfaceHeight, across(a + 20, second, third), across(a + 24, second, third)) : 0;
    const glows = m.glow ? texel(m.glow, m.glowWidth, m.glowHeight, across(a + 28, second, third), across(a + 32, second, third)) : 0;
    const right: usize = m.lightWidth > 1 ? 4 : 0;
    const down: usize = m.lightHeight > 1 ? <usize>m.lightWidth * 4 : 0;
    const lamp = m.light + <usize>(litY * m.lightWidth + litX) * 4;
    for (let c: usize = 0; c < 3; c++) {
      let lit: f64 = 1;
      if (m.light) {
        const high = <f64>load<u8>(lamp + c) * (1 - partX) + <f64>load<u8>(lamp + right + c) * partX;
        const low = <f64>load<u8>(lamp + down + c) * (1 - partX) + <f64>load<u8>(lamp + down + right + c) * partX;
        lit = (high * (1 - partY) + low * partY) / 255;
      }
      const colour = (own ? <f64>load<u8>(own + c) : 255) * lit + (glows ? <f64>load<u8>(glows + c) : 0);
      store<u8>(out + i * 4 + c, load<u8>(lift + <usize>min(255, colour + 0.5)));
    }
    store<u8>(out + i * 4, 255, 3);
  }
  return out;
}

/** The room laid on a floor's picture where nothing of a higher rank is, and whose each pixel is now. */
export function lay(view: usize, atX: i32, atY: i32, pixels: usize, owner: usize, across: i32, rank: i32): void {
  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      const colour = load<u32>(view + <usize>(y * width + x) * 4);
      if (colour == 0) continue;
      const p = <usize>((atY + y) * across + atX + x);
      if (<i32>load<u8>(owner + p) > rank) continue;
      store<u8>(owner + p, rank);
      store<u32>(pixels + p * 4, colour);
    }
  }
}

/** Every `step`th pixel of a picture, each way. */
export function smaller(pixels: usize, w: i32, h: i32, step: i32): usize {
  const out = taken(((w + step - 1) / step) * ((h + step - 1) / step) * 4);
  let at = out;
  for (let y = 0; y < h; y += step) {
    for (let x = 0; x < w; x += step, at += 4) store<u32>(at, load<u32>(pixels + <usize>(y * w + x) * 4));
  }
  return out;
}

// ---- the outline of one room's part of a floor's picture ----

let squares: usize = 0;
let columns = 0;
let rows = 0;
let numbers = 0;

export function traced(): i32 {
  return numbers;
}

/* a square: 1 the room's, 2 its top edge already in a loop */
function isOurs(x: i32, y: i32): bool {
  return x >= 0 && y >= 0 && x < columns && y < rows && (load<u8>(squares + <usize>(y * columns + x)) & 1) != 0;
}

/**
 * The outlines of the pixels owned by `rank`, looked at in squares of `step`: numbers, a loop each
 * its corners' count and then their squares' x and y. An edge keeps the room on its right, so outer
 * edges run one way and holes the other. The loops' numbers are traced() long.
 */
export function trace(owner: usize, w: i32, h: i32, step: i32, rank: i32): usize {
  columns = w / step;
  rows = h / step;
  squares = taken(columns * rows);
  for (let y = 0; y < rows; y++) {
    for (let x = 0; x < columns; x++) store<u8>(squares + <usize>(y * columns + x), <i32>load<u8>(owner + <usize>(y * step * w + x * step)) == rank ? 1 : 0);
  }
  /* the last buffer, so it grows as it needs */
  const out = here();
  numbers = 0;
  for (let y = 0; y < rows; y++) {
    for (let x = 0; x < columns; x++) {
      if (load<u8>(squares + <usize>(y * columns + x)) == 1 && !isOurs(x, y - 1)) follow(out, x, y);
    }
  }
  return out;
}

function number(value: i32): void {
  if (top + 4 > <usize>memory.size() << 16 && memory.grow(16) < 0) unreachable();
  store<i32>(top, value);
  top += 4;
  numbers++;
}

/* right, down, left, up; and the squares ahead of a corner on either hand, by which way it was come to */
const RIGHT = 0;
const aheadRight = (x: i32, y: i32, way: i32): bool => isOurs(way == 1 || way == 2 ? x - 1 : x, way >= 2 ? y - 1 : y);
const aheadLeft = (x: i32, y: i32, way: i32): bool => isOurs(way >= 2 ? x - 1 : x, way == 0 || way == 3 ? y - 1 : y);

function follow(out: usize, startX: i32, startY: i32): void {
  const countAt = <usize>numbers * 4;
  let corners = 1;
  number(0);
  number(startX);
  number(startY);
  let x = startX;
  let y = startY;
  let way = RIGHT;
  while (true) {
    if (way == RIGHT) {
      const p = squares + <usize>(y * columns + x);
      store<u8>(p, load<u8>(p) | 2);
    }
    x += way == 0 ? 1 : way == 2 ? -1 : 0;
    y += way == 1 ? 1 : way == 3 ? -1 : 0;
    const next = !aheadRight(x, y, way) ? (way + 1) & 3 : aheadLeft(x, y, way) ? (way + 3) & 3 : way;
    if (x == startX && y == startY && next == RIGHT) break;
    if (next != way) {
      number(x);
      number(y);
      corners++;
    }
    way = next;
  }
  store<i32>(out + countAt, corners);
}

// ---- a room's shapes, out of the game's lists ----

/* a list of numbers: where it is, how many, and how they are kept (NUMBERS in rooms/room-model.ts) */
const NUMBERS_BYTES: usize = 12;
const BIG_FLOATS = 1;
const HALVES = 2;

/* whole numbers of this machine's, where they lie or, packed in two bytes (1 is 0x8000), in a place of their own */
function turn(numbers: usize): void {
  const at = <usize>load<u32>(numbers);
  const count = <usize>load<u32>(numbers, 4);
  const kept = load<i32>(numbers, 8);
  if (kept == BIG_FLOATS) for (let i: usize = 0; i < count; i++) store<u32>(at + i * 4, bswap(load<u32>(at + i * 4)));
  if (kept != HALVES) return;
  const out = taken(<i32>count * 4);
  for (let i: usize = 0; i < count; i++) store<f32>(out + i * 4, <f32>(<f64>bswap<u16>(load<u16>(at + i * 2)) / 32768));
  store<u32>(numbers, <u32>out);
}

const TRIANGLES = 0x90;
const STRIP = 0x98;
const FAN = 0xa0;
const PAINTS: usize = 3;

let gathered: usize = 0;
let gatheredOf: usize = 0;
let gatheredCount: i32 = 0;

let list: usize = 0;
let stride: usize = 0;
let position: usize = 0;
let places: usize = 0;
let placeCount: u32 = 0;
let paints: usize = 0;

/* one corner: its place, then its three paints' coordinates; outside its lists a number is 0 */
function fillCorner(no: i32, to: usize): void {
  const at = list + <usize>no * stride;
  memory.fill(to, 0, CORNER_BYTES);
  const p = <u32>bswap<u16>(load<u16>(at + position));
  if (p < placeCount) memory.copy(to, places + <usize>p * 12, 12);
  for (let i: usize = 0; i < PAINTS; i++) {
    const paint = paints + i * 12;
    const from = <usize>load<u32>(paint);
    if (!from) continue;
    const c = <u32>bswap<u16>(load<u16>(at + load<u32>(paint, 8)));
    if (c < load<u32>(paint, 4)) store<u64>(to + 12 + i * 8, load<u64>(from + <usize>c * 8));
  }
}

/* kept when it faces the sky: a ceiling faces down, and the game doesn't draw a back */
function gatherTriangle(a: i32, b: i32, c: i32, material: i32): void {
  const to = gathered + <usize>gatheredCount * TRIANGLE_BYTES;
  fillCorner(a, to);
  fillCorner(b, to + CORNER_BYTES);
  fillCorner(c, to + 2 * CORNER_BYTES);
  const x = <f64>load<f32>(to);
  const y = <f64>load<f32>(to, 4);
  const p = to + CORNER_BYTES;
  const q = p + CORNER_BYTES;
  if ((<f64>load<f32>(p) - x) * (<f64>load<f32>(q, 4) - y) - (<f64>load<f32>(q) - x) * (<f64>load<f32>(p, 4) - y) <= 0) return;
  store<u16>(gatheredOf + (<usize>gatheredCount << 1), <u16>material);
  gatheredCount++;
}

/* a surface: its lists, their bytes, a corner's bytes, where its place's number is, the places, its material, then its paints (addSurface in rooms/room-model.ts) */
const SURFACE_BYTES: usize = 60;

/* one surface's triangles added; false when its lists make no sense */
function addSurface(from: usize, bytes: usize, material: i32): bool {
  const end = from + bytes;
  while (from + 3 <= end) {
    const command = <i32>load<u8>(from) & 0xf8;
    if (command == 0) {
      from++;
      continue;
    }
    const corners = <i32>bswap<u16>(load<u16>(from, 1));
    list = from + 3;
    from = list + <usize>corners * stride;
    if (from > end) return false;
    if (command == TRIANGLES) for (let i = 0; i + 2 < corners; i += 3) gatherTriangle(i, i + 1, i + 2, material);
    else if (command == STRIP) for (let i = 0; i + 2 < corners; i++) gatherTriangle(i, i & 1 ? i + 2 : i + 1, i & 1 ? i + 1 : i + 2, material);
    else if (command == FAN) for (let i = 1; i + 1 < corners; i++) gatherTriangle(0, i, i + 1, material);
    else return false;
  }
  return true;
}

/**
 * A room's or a thing's triangles that face the sky, all in one call, for the sandbox takes its
 * time over each. Every place in the tables counts from `data`. The answer is three numbers:
 * how many triangles (under 0, the surface that made no sense), where their corners are, and their materials.
 */
export function gather(data: usize, numbers: usize, numberCount: i32, surfaces: usize, surfaceCount: i32, most: i32): usize {
  const out = taken(12);
  for (let i: usize = 0; i < <usize>numberCount; i++) {
    const at = numbers + i * NUMBERS_BYTES;
    store<u32>(at, load<u32>(at) + <u32>data);
    turn(at);
  }
  gathered = taken(most * <i32>TRIANGLE_BYTES);
  gatheredOf = taken(most * 2);
  gatheredCount = 0;
  store<u32>(out, <u32>gathered, 4);
  store<u32>(out, <u32>gatheredOf, 8);
  for (let i = 0; i < surfaceCount; i++) {
    const row = surfaces + <usize>i * SURFACE_BYTES;
    stride = <usize>load<u32>(row, 8);
    position = <usize>load<u32>(row, 12);
    const points = numbers + <usize>load<u32>(row, 16) * NUMBERS_BYTES;
    places = <usize>load<u32>(points);
    placeCount = load<u32>(points, 4) / 3;
    paints = row + 24;
    /* a paint names its list of coordinates: from here on, where it is and how many pairs */
    for (let j: usize = 0; j < PAINTS; j++) {
      const paint = paints + j * 12;
      const no = load<i32>(paint);
      const from = numbers + <usize>max(no, 0) * NUMBERS_BYTES;
      store<u32>(paint, no < 0 ? 0 : load<u32>(from));
      store<u32>(paint, no < 0 ? 0 : load<u32>(from, 4) / 2, 4);
    }
    if (addSurface(data + <usize>load<u32>(row), <usize>load<u32>(row, 4), load<i32>(row, 20))) continue;
    store<i32>(out, -1 - i);
    return out;
  }
  store<i32>(out, gatheredCount);
  return out;
}

// ---- the ground she can stand on ----

/* a floor over a square of the grid: its height, the next one there, its square, and whether she gets there */
const FLOOR_BYTES: usize = 32;
const NO_FLOOR = -1;

let grid: usize = 0;
let gridLeft = 0;
let gridBottom = 0;
let gridAcross = 0;
let gridUp = 0;
let square: f64 = 0;
let sameFloor: f64 = 0;
let floors: usize = 0;
let floorCount = 0;
let anyReached = false;

const squareOf = (v: f64): i32 => <i32>floor(v / square);

/* the floor of this height there; made if it's new, in the first pass */
function floorAt(x: i32, y: i32, z: f64, make: bool): i32 {
  const head = grid + (<usize>((y - gridBottom) * gridAcross + x - gridLeft) << 2);
  let link = head;
  for (let no = load<i32>(head); no != NO_FLOOR; no = load<i32>(link)) {
    const at = floors + <usize>no * FLOOR_BYTES;
    if (Math.abs(load<f64>(at) - z) < sameFloor) return no;
    link = at + 8;
  }
  if (!make) return NO_FLOOR;
  const at = floors + <usize>floorCount * FLOOR_BYTES;
  taken(<i32>FLOOR_BYTES);
  store<f64>(at, z);
  store<i32>(at, NO_FLOOR, 8);
  store<i32>(at, x, 12);
  store<i32>(at, y, 16);
  store<i32>(at, 0, 20);
  store<i32>(link, floorCount);
  return floorCount++;
}

function touch(x: i32, y: i32, z: f64, make: bool): void {
  const no = floorAt(x, y, z, make);
  if (!make && load<i32>(floors + <usize>no * FLOOR_BYTES, 20)) anyReached = true;
}

/* the floors a triangle is part of: made in the first pass, asked whether she gets to one in the last. False when it doesn't turn up */
function floorsUnder(points: usize, corners: usize, up: f64, make: bool): bool {
  const a = points + <usize>load<u16>(corners) * 12;
  const b = points + <usize>load<u16>(corners, 2) * 12;
  const c = points + <usize>load<u16>(corners, 4) * 12;
  const x = <f64>load<f32>(a);
  const y = <f64>load<f32>(a, 4);
  const z = <f64>load<f32>(a, 8);
  const ux = <f64>load<f32>(b) - x;
  const uy = <f64>load<f32>(b, 4) - y;
  const uz = <f64>load<f32>(b, 8) - z;
  const vx = <f64>load<f32>(c) - x;
  const vy = <f64>load<f32>(c, 4) - y;
  const vz = <f64>load<f32>(c, 8) - z;
  const nx = uy * vz - uz * vy;
  const ny = uz * vx - ux * vz;
  const nz = ux * vy - uy * vx;
  if (nz <= 0 || nz < up * Math.sqrt(nx * nx + ny * ny + nz * nz)) return false;
  /* its middle, which a thin one has where it covers no square's */
  touch(squareOf(x + (ux + vx) / 3), squareOf(y + (uy + vy) / 3), z + (uz + vz) / 3, make);
  const lastX = squareOf(x + max(0, max(ux, vx)));
  const lastY = squareOf(y + max(0, max(uy, vy)));
  for (let sx = squareOf(x + min(0, min(ux, vx))); sx <= lastX; sx++) {
    for (let sy = squareOf(y + min(0, min(uy, vy))); sy <= lastY; sy++) {
      const px = (<f64>sx + 0.5) * square - x;
      const py = (<f64>sy + 0.5) * square - y;
      const second = (px * vy - vx * py) / nz;
      const third = (ux * py - px * uy) / nz;
      if (second >= 0 && third >= 0 && second + third <= 1) touch(sx, sy, z + uz * second + vz * third, make);
    }
  }
  return true;
}

const cellAt = (x: i32, y: i32): i32 => (x < gridLeft || y < gridBottom || x >= gridLeft + gridAcross || y >= gridBottom + gridUp ? NO_FLOOR : load<i32>(grid + (<usize>((y - gridBottom) * gridAcross + x - gridLeft) << 2)));

/* the floors to go on from: each one's number, in a list that ends where the memory does */
function reachFrom(no: i32, up: f64, across: i32, fall: f64): void {
  const open = here();
  store<i32>(floors + <usize>no * FLOOR_BYTES, 1, 20);
  store<i32>(taken(4), no);
  while (here() > open) {
    const last = here() - 16;
    const at = floors + <usize>load<i32>(last) * FLOOR_BYTES;
    release(last);
    const height = load<f64>(at);
    const x = load<i32>(at, 12);
    const y = load<i32>(at, 16);
    for (let dx = -across; dx <= across; dx++) {
      for (let dy = -across; dy <= across; dy++) {
        for (let next = cellAt(x + dx, y + dy); next != NO_FLOOR; next = load<i32>(floors + <usize>next * FLOOR_BYTES, 8)) {
          const to = floors + <usize>next * FLOOR_BYTES;
          const z = load<f64>(to);
          if (load<i32>(to, 20) || z > height + up || z < height - fall) continue;
          store<i32>(to, 1, 20);
          store<i32>(taken(4), next);
        }
      }
    }
  }
}

/* the highest floor under a place, from the nearest squares round it that have one */
function floorUnder(place: usize, over: f64, look: i32): i32 {
  const x = squareOf(load<f64>(place));
  const y = squareOf(load<f64>(place, 8));
  const z = load<f64>(place, 16);
  for (let far = 1; far <= look; far++) {
    let best = NO_FLOOR;
    let bestAt: f64 = 0;
    for (let sx = x - far; sx <= x + far; sx++) {
      for (let sy = y - far; sy <= y + far; sy++) {
        for (let no = cellAt(sx, sy); no != NO_FLOOR; no = load<i32>(floors + <usize>no * FLOOR_BYTES, 8)) {
          const height = load<f64>(floors + <usize>no * FLOOR_BYTES);
          if (height >= z + sameFloor || height <= z - over || (best != NO_FLOOR && height <= bestAt)) continue;
          best = no;
          bestAt = height;
        }
      }
    }
    if (best != NO_FLOOR) return best;
  }
  return NO_FLOOR;
}

/**
 * Which of a collision's triangles she can stand on and gets to from the known places: a byte each.
 * `rules` are eight numbers, in ground.ts's order.
 */
export function reached(points: usize, corners: usize, count: i32, known: usize, knownCount: i32, rules: usize): usize {
  const kept = taken(count / 3);
  square = load<f64>(rules);
  sameFloor = load<f64>(rules, 8);
  const up = load<f64>(rules, 16);
  const jumpUp = load<f64>(rules, 24);
  const jumpAcross = <i32>load<f64>(rules, 32);
  const fall = load<f64>(rules, 40);
  const over = load<f64>(rules, 48);
  const look = <i32>load<f64>(rules, 56);
  let west = Infinity;
  let south = Infinity;
  let east = -Infinity;
  let north = -Infinity;
  for (let i: usize = 0; i < <usize>count; i++) {
    const p = points + <usize>load<u16>(corners + i * 2) * 12;
    west = min(west, <f64>load<f32>(p));
    east = max(east, <f64>load<f32>(p));
    south = min(south, <f64>load<f32>(p, 4));
    north = max(north, <f64>load<f32>(p, 4));
  }
  if (count == 0) return kept;
  /* a square more on each side, for a middle that comes out past its own corner's */
  gridLeft = squareOf(west) - 1;
  gridBottom = squareOf(south) - 1;
  gridAcross = squareOf(east) - gridLeft + 2;
  gridUp = squareOf(north) - gridBottom + 2;
  grid = taken(gridAcross * gridUp * 4);
  memory.fill(grid, 0xff, <usize>(gridAcross * gridUp * 4));
  floors = here();
  floorCount = 0;
  for (let i: usize = 0; i < <usize>count; i += 3) floorsUnder(points, corners + i * 2, up, true);
  let from = 0;
  for (let i = 0; i < knownCount; i++) {
    const no = floorUnder(known + <usize>i * 24, over, look);
    if (no == NO_FLOOR) continue;
    from++;
    if (!load<i32>(floors + <usize>no * FLOOR_BYTES, 20)) reachFrom(no, jumpUp, jumpAcross, fall);
  }
  for (let i: usize = 0; i < <usize>count; i += 3) {
    anyReached = from == 0;
    const turnsUp = floorsUnder(points, corners + i * 2, up, false);
    store<u8>(kept + i / 3, turnsUp && anyReached ? 1 : 0);
  }
  return kept;
}
