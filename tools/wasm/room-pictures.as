/*! Derived from adonis-singh/re4 (CC0-1.0): tools/motion/yz2.py, its description of the yz2 stream */
/*
 * The slow loops of a Resident Evil 4 room, which took the interpreter a minute and more a room
 * (AssemblyScript, built by tools/build-wasm.mjs): its archive unpacked, its textures decoded, its
 * picture from above, and its mesh. The pictures are what plugin/wind-waker/tools/render.ts and mesh.ts make of the
 * same room (painter.test.ts holds them to each other).
 *
 * Every buffer is one take() gave. reset() lets go of them all, and layer() of those taken since
 * the room was given.
 */

const HEAP: usize = (__heap_base + 15) & ~15;
let top: usize = HEAP;

/** Lets go of every buffer. */
export function reset(): void {
  top = HEAP;
  triangles = 0;
  count = 0;
  materials = 0;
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

function taken(bytes: i32): usize {
  const at = take(bytes);
  if (!at && bytes) unreachable();
  return at;
}

// ---- yz2: an adaptive range coder over a dictionary ----

/* unpack()'s answers (YZ2_FAULTS in yz2.ts) */
const OK = 0;
const ENDS_EARLY = 1;
const BAD_RUN = 2;

const MAIN_SYMBOLS = 0x500;
const SIDE_SYMBOLS = 0x100;
const COUNT_TOTAL = 0x8000;
const FULL_BITS = 15;
/* each byte value keeps the last runs that followed it */
const RING = 0x200;
const LITERAL = 0x400;
const KNOWN_LENGTH = 0x200;

/* how often each symbol came, and the shares the coder divides its range by; `at` is the symbol at
 * each count of the total, so finding one takes a single look */
@unmanaged class Counts {
  size: i32;
  total: i32;
  bits: i32;
  share: usize;
  start: usize;
  seen: usize;
  at: usize;
}

let runAt: usize = 0;
let runBytes: usize = 0;
let newest: usize = 0;

function counts(size: i32): Counts {
  const c = changetype<Counts>(taken(offsetof<Counts>()));
  const tables = taken(size * 6 + COUNT_TOTAL * 2);
  c.size = size;
  c.total = size;
  c.bits = 32 - clz(size);
  c.share = tables;
  c.start = tables + size * 2;
  c.seen = tables + size * 4;
  c.at = tables + size * 6;
  const each = COUNT_TOTAL / size;
  const over = COUNT_TOTAL % size;
  let sum = 0;
  for (let i = 0; i < size; i++) {
    store<u16>(c.seen + i * 2, 1);
    sum = deal(c, i, each + (i < over ? 1 : 0), sum);
  }
  return c;
}

@inline function deal(c: Counts, i: i32, n: i32, sum: i32): i32 {
  store<u16>(c.share + i * 2, <u16>n);
  store<u16>(c.start + i * 2, <u16>sum);
  for (let k = sum; k < sum + n; k++) store<u16>(c.at + k * 2, <u16>i);
  return sum + n;
}

/* counts a symbol; the shares are dealt again at each doubling, then each time the total fills */
function countOne(c: Counts, symbol: i32): void {
  const at = c.seen + symbol * 2;
  store<u16>(at, load<u16>(at) + 1);
  c.total++;
  let sum = 0;
  if (c.bits < FULL_BITS) {
    if (c.total != 1 << c.bits) return;
    const shift = FULL_BITS - c.bits;
    for (let i = 0; i < c.size; i++) sum = deal(c, i, <i32>load<u16>(c.seen + i * 2) << shift, sum);
    c.bits++;
    return;
  }
  if (c.total < COUNT_TOTAL) return;
  c.total = 0;
  for (let i = 0; i < c.size; i++) {
    const n = <i32>load<u16>(c.seen + i * 2);
    sum = deal(c, i, n, sum);
    const half = n > 1 ? n >> 1 : n;
    store<u16>(c.seen + i * 2, <u16>half);
    c.total += half;
  }
}

let packed: usize = 0;
let packedEnd: usize = 0;
let range: u32 = 0;
let code: u32 = 0;
let early: bool = false;

function nextByte(): u32 {
  if (packed >= packedEnd) {
    early = true;
    return 0;
  }
  return load<u8>(packed++);
}

function nextSymbol(c: Counts): i32 {
  while (range <= 0x800000) {
    code = (code << 8) | nextByte();
    range <<= 8;
  }
  const step = range >>> 14;
  const n = code / step;
  if (n >= <u32>COUNT_TOTAL) {
    early = true;
    return 0;
  }
  const symbol = <i32>load<u16>(c.at + n * 2);
  code -= step * load<u16>(c.start + symbol * 2);
  range = (step * load<u16>(c.share + symbol * 2)) >>> 1;
  countOne(c, symbol);
  return symbol;
}

/* a run's length, one more than itself: one symbol, or its number of bytes and then those */
function runLength(side: Counts): i32 {
  const first = nextSymbol(side);
  if (first > 2) return first - 1;
  let n: u32 = 0;
  for (let left = 4 - first; left > 0; left--) n = (n << 8) | nextSymbol(side);
  return <i32>n - 1;
}

/** Unpacks the coded bytes from `from` to `end` into the `size` bytes at `out`. */
export function unpack(from: usize, end: usize, out: usize, size: i32): i32 {
  packed = from;
  packedEnd = end;
  range = 0x80;
  early = false;
  code = nextByte();
  const main = counts(MAIN_SYMBOLS);
  const side = counts(SIDE_SYMBOLS);
  runAt = taken(256 * RING * 4);
  runBytes = taken(256 * RING * 4);
  newest = taken(256 * 2);
  memory.fill(runAt, 0xff, 256 * RING * 4);
  memory.fill(newest, 0, 256 * 2);
  let done = 0;
  /* the last byte a run was entered under */
  let entered = 0;
  while (done < size) {
    const symbol = nextSymbol(main);
    let length = 1;
    if (symbol >= LITERAL) {
      store<u8>(out + done++, <u8>symbol);
    } else {
      const before = <i32>load<u8>(out + entered);
      const slot = before * RING + ((symbol + load<u16>(newest + before * 2)) & (RING - 1));
      const run = load<i32>(runAt + slot * 4);
      length = symbol >= KNOWN_LENGTH ? load<i32>(runBytes + slot * 4) : runLength(side);
      if (early) return ENDS_EARLY;
      if (run < 0 || length <= 0 || length > size - done) return BAD_RUN;
      /* byte by byte: a run may overlap what it writes */
      for (let i = 0; i < length; i++) store<u8>(out + done + i, load<u8>(out + run + i));
      done += length;
    }
    if (early) return ENDS_EARLY;
    const last = done - 1;
    if (entered < last) {
      const before = <i32>load<u8>(out + entered);
      const n = <i32>load<u16>(newest + before * 2);
      store<i32>(runAt + (before * RING + n) * 4, entered + 1);
      store<i32>(runBytes + (before * RING + n) * 4, length);
      store<u16>(newest + before * 2, <u16>((n + 1) & (RING - 1)));
      entered = last;
    }
  }
  return OK;
}

// ---- the pictures as the disc has them (plugin/gamecube/bti.ts decodes every kind) ----

/* two 4 x 4 blocks across and down to a tile, each two colours and 2 bits a point */
const TILE = 8;
const TILE_BYTES = 32;

@inline function fromBigEndian(at: usize): u32 { return bswap<u16>(load<u16>(at)); }

/* a 5-6-5 colour as four bytes, red first */
function colourOf(v: u32): u32 {
  const r = (v >>> 11) & 31, g = (v >>> 5) & 63, b = v & 31;
  return ((r << 3) | (r >>> 2)) | (((g << 2) | (g >>> 4)) << 8) | (((b << 3) | (b >>> 2)) << 16) | 0xff000000;
}

/* a colour between two: five of one and three of the other, or the middle */
function between(p: u32, q: u32, isMiddle: bool): u32 {
  let out: u32 = 0xff000000;
  for (let shift: u32 = 0; shift < 24; shift += 8) {
    const a = <i32>((p >>> shift) & 255), b = <i32>((q >>> shift) & 255);
    out |= <u32>(isMiddle ? a + (b - a) / 2 : (a * 5 + b * 3) >> 3) << shift;
  }
  return out;
}

const FOUR = memory.data(16, 8);

/** Decodes a picture of 4-bit greys, or a compressed one, to the four bytes a point at `out`. */
export function decode(from: usize, isCompressed: i32, w: i32, h: i32, out: usize): void {
  for (let ty = 0; ty < h; ty += TILE) {
    for (let tx = 0; tx < w; tx += TILE, from += TILE_BYTES) {
      if (!isCompressed) {
        for (let i = 0; i < 64; i++) {
          const pair = <u32>load<u8>(from + (i >> 1));
          point(out, w, h, tx + (i & 7), ty + (i >> 3), ((i & 1 ? pair & 15 : pair >>> 4) * 0x11) * 0x01010101);
        }
        continue;
      }
      for (let block = 0; block < 4; block++) {
        const at = from + block * 8;
        const c0 = fromBigEndian(at), c1 = fromBigEndian(at + 2);
        const p = colourOf(c0), q = colourOf(c1);
        store<u32>(FOUR, p);
        store<u32>(FOUR + 4, q);
        store<u32>(FOUR + 8, between(p, q, c0 <= c1));
        store<u32>(FOUR + 12, c0 > c1 ? between(q, p, false) : between(p, q, true) & 0xffffff);
        for (let i = 0; i < 16; i++) {
          const which = (<i32>load<u8>(at + 4 + (i >> 2)) >>> (6 - (i & 3) * 2)) & 3;
          point(out, w, h, tx + (block & 1) * 4 + (i & 3), ty + (block >> 1) * 4 + (i >> 2), load<u32>(FOUR + which * 4));
        }
      }
    }
  }
}

@inline function point(out: usize, w: i32, h: i32, x: i32, y: i32, v: u32): void {
  if (x < w && y < h) store<u32>(out + (y * w + x) * 4, v);
}

// ---- the room: its triangles and its textures (the layout is painter.ts's) ----

/* three corners of x, y, z, u, v and alpha, then red, green, blue, the material, how it is drawn,
 * and which side; a 64-bit number each */
const CUTOUT_ALPHA = 128.0;
const TRIANGLE_BYTES = 24 * 8;
const CORNER_BYTES = 6 * 8;
const COLOUR = 18 * 8;
const MATERIAL = 21 * 8;
const KIND = 22 * 8;
const CULL = 23 * 8;
const CUTOUT = 1;
const TRANSLUCENT = 2;
const CULL_NONE = 0;
const CULL_FRONT = 1;

let triangles: usize = 0;
let count: i32 = 0;
/* a material: its picture's place, width and height, those of the copy seen from afar, its place in
 * the atlas (four 16-bit numbers), whether pick() found it in use, the brightest colour it is drawn in
 * there (0 to 255), and how bright its picture is on average (0 to 1) */
let materials: usize = 0;
let materialCount: i32 = 0;
let roomTop: usize = HEAP;
const MATERIAL_BYTES = 48;
const SEEN = 12;
const RECT = 24;
const USED = 32;
const BRIGHTEST = 36;
const AVERAGE = 40;

export function room(at: usize, many: i32, table: usize, tableCount: i32): void {
  triangles = at;
  count = many;
  materials = table;
  materialCount = tableCount;
  roomTop = top;
}

/** Lets go of all that was taken for another layer of the room. */
export function layer(): void {
  top = roomTop;
}

@inline function num(t: usize, at: i32): f64 { return load<f64>(t + at); }
@inline function corner(t: usize, k: i32, field: i32): f64 { return load<f64>(t + k * CORNER_BYTES + field * 8); }
@inline function materialOf(t: usize): i32 { return <i32>num(t, MATERIAL); }

let nx: f64 = 0;
let ny: f64 = 0;
let nz: f64 = 0;

/* the unit normal of the side a triangle shows (scenery.ts, shownNormal); false when it has no area */
function normal(t: usize): bool {
  const ux = corner(t, 2, 0) - corner(t, 0, 0);
  const uy = corner(t, 2, 1) - corner(t, 0, 1);
  const uz = corner(t, 2, 2) - corner(t, 0, 2);
  const vx = corner(t, 1, 0) - corner(t, 0, 0);
  const vy = corner(t, 1, 1) - corner(t, 0, 1);
  const vz = corner(t, 1, 2) - corner(t, 0, 2);
  const x = uy * vz - uz * vy;
  const y = uz * vx - ux * vz;
  const z = ux * vy - uy * vx;
  const length = Math.sqrt(x * x + y * y + z * z);
  if (length < 1e-6) return false;
  const cull = <i32>num(t, CULL);
  const by = (cull == CULL_FRONT || (cull == CULL_NONE && y < 0) ? -1.0 : 1.0) / length;
  nx = x * by;
  ny = y * by;
  nz = z * by;
  return true;
}

/* render.ts, sunlight */
function sunlight(): f64 {
  return max(0.5, min(1.08, 0.66 + 0.28 * max(0.0, ny) + 0.18 * (-nx * 0.55 - nz * 0.35)));
}

@inline function lowest(t: usize, field: i32): f64 { return min(corner(t, 0, field), min(corner(t, 1, field), corner(t, 2, field))); }
@inline function highest(t: usize, field: i32): f64 { return max(corner(t, 0, field), max(corner(t, 1, field), corner(t, 2, field))); }
@inline function inBand(t: usize, low: f64, high: f64): bool { return highest(t, 1) >= low && lowest(t, 1) < high; }

// ---- pictures made smaller ----

/* half the size, each point the mean of four, as the game's own smaller copies are made */
function halved(from: usize, w: i32, h: i32): usize {
  const width = max(1, w >> 1);
  const height = max(1, h >> 1);
  const out = taken(width * height * 4);
  for (let y = 0; y < height; y++) {
    const r0 = from + min(h - 1, y * 2) * w * 4;
    const r1 = from + min(h - 1, y * 2 + 1) * w * 4;
    for (let x = 0; x < width; x++) {
      const c0 = min(w - 1, x * 2) * 4;
      const c1 = min(w - 1, x * 2 + 1) * 4;
      for (let k = 0; k < 4; k++) {
        const sum = <i32>load<u8>(r0 + c0 + k) + load<u8>(r0 + c1 + k) + load<u8>(r1 + c0 + k) + load<u8>(r1 + c1 + k);
        store<u8>(out + (y * width + x) * 4 + k, <u8>((sum + 2) >> 2));
      }
    }
  }
  return out;
}

/* Each picture as small as the game would show it from as far away as the map is: it draws a far
 * surface from a smaller copy, and a map without them is a field of specks. */
function seeFrom(scale: f64): void {
  const sums = taken(materialCount * 16);
  memory.fill(sums, 0, materialCount * 16);
  for (let i = 0; i < count; i++) {
    const t = triangles + i * TRIANGLE_BYTES;
    const m = materialOf(t);
    if (m < 0) continue;
    /* the points of the picture it shows, for each point of the map it fills */
    const at = sums + m * 16;
    const u0 = corner(t, 0, 3);
    const v0 = corner(t, 0, 4);
    store<f64>(at, load<f64>(at) + Math.abs((corner(t, 1, 3) - u0) * (corner(t, 2, 4) - v0) - (corner(t, 2, 3) - u0) * (corner(t, 1, 4) - v0)));
    const ux = corner(t, 1, 0) - corner(t, 0, 0);
    const uy = corner(t, 1, 1) - corner(t, 0, 1);
    const uz = corner(t, 1, 2) - corner(t, 0, 2);
    const vx = corner(t, 2, 0) - corner(t, 0, 0);
    const vy = corner(t, 2, 1) - corner(t, 0, 1);
    const vz = corner(t, 2, 2) - corner(t, 0, 2);
    const x = uy * vz - uz * vy;
    const y = uz * vx - ux * vz;
    const z = ux * vy - uy * vx;
    store<f64>(at + 8, load<f64>(at + 8) + Math.sqrt(x * x + y * y + z * z));
  }
  for (let m = 0; m < materialCount; m++) {
    const at = materials + m * MATERIAL_BYTES;
    let picture = <usize>load<i32>(at);
    let w = load<i32>(at + 4);
    let h = load<i32>(at + 8);
    const area = load<f64>(sums + m * 16 + 8);
    let left = area == 0 ? 1 : Math.sqrt((load<f64>(sums + m * 16) * w * h) / (area * scale * scale));
    for (; left > Math.SQRT2 && w * h > 1; left /= 2) {
      picture = halved(picture, w, h);
      w = max(1, w >> 1);
      h = max(1, h >> 1);
    }
    store<i32>(at + SEEN, <i32>picture);
    store<i32>(at + SEEN + 4, w);
    store<i32>(at + SEEN + 8, h);
  }
}

// ---- a dark room made lighter ----

/* the curve: black stays black and white white, and the dark between is `gain` times as bright */
@inline function lit(v: f64, gain: f64): f64 { return (v * gain) / (1 + (gain - 1) * v); }

/* a picture's points through the curve, each first in so much of its colour (0 to 1) */
function light(from: usize, to: usize, points: i32, colour: f64, gain: f64): void {
  const curve = taken(256);
  for (let v = 0; v < 256; v++) store<u8>(curve + v, <u8>byteOf(255 * lit((v * colour) / 255, gain)));
  for (let i = 0; i < points * 4; i++) {
    const v = load<u8>(from + i);
    store<u8>(to + i, (i & 3) == 3 ? v : load<u8>(curve + v));
  }
}

/* how bright a picture's solid points are on average, 0 to 255 */
function averageOf(at: usize, points: i32): f64 {
  let sum = 0.0;
  let solid = 0;
  for (let p = at; p < at + points * 4; p += 4) {
    if (load<u8>(p + 3) < CUTOUT_ALPHA) continue;
    sum += 0.299 * load<u8>(p) + 0.587 * load<u8>(p + 1) + 0.114 * load<u8>(p + 2);
    solid++;
  }
  return solid == 0 ? 0 : sum / solid;
}

/* a gain is told as a whole number of these */
const GAIN_ONE = 1024;

/** Makes a map that is darker on average than `least` (0 to 255) as bright as that, and gives by what
 * gain, in 1024ths; one that isn't stays as it is, and its gain is 1. */
export function brighten(at: usize, points: i32, least: f64): i32 {
  const average = averageOf(at, points);
  if (average >= least || average == 0) return GAIN_ONE;
  const gain = <i32>Math.round((GAIN_ONE * least * (255 - average)) / (average * (255 - least)));
  /* paint() has let go of the picture already: the curve goes after it */
  const kept = top;
  top = max(top, at + <usize>points * 4);
  light(at, at, points, 1, <f64>gain / GAIN_ONE);
  top = kept;
  return gain;
}

/** A material's picture as pick() has it seen, shrunk by whole steps of two until it fits `most`, its
 * size as width x 65536 + height at `size` (mesh.ts, shrink). With a gain over 1 it is made lighter, in
 * the brightest colour it is drawn in: mesh() has the others from that. */
export function shrunk(m: i32, most: i32, size: usize, gain: f64): usize {
  const material = materials + m * MATERIAL_BYTES;
  const from = smaller(m, most, size);
  if (gain <= 1) return from;
  const points = (load<i32>(size) >>> 16) * (load<i32>(size) & 0xffff);
  store<f64>(material + AVERAGE, averageOf(from, points) / 255);
  const out = taken(points * 4);
  light(from, out, points, <f64>load<i32>(material + BRIGHTEST) / 255, gain);
  return out;
}

function smaller(m: i32, most: i32, size: usize): usize {
  const at = materials + m * MATERIAL_BYTES + SEEN;
  const from = <usize>load<i32>(at);
  const w = load<i32>(at + 4);
  const h = load<i32>(at + 8);
  let step = 1;
  while (w > most * step || h > most * step) step *= 2;
  const width = max(1, w / step);
  const height = max(1, h / step);
  store<i32>(size, (width << 16) | height);
  if (step == 1) return from;
  const out = taken(width * height * 4);
  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      for (let k = 0; k < 4; k++) {
        let sum = 0;
        for (let dy = 0; dy < min(step, h); dy++)
          for (let dx = 0; dx < min(step, w); dx++) sum += load<u8>(from + ((y * step + dy) * w + x * step + dx) * 4 + k);
        store<u8>(out + (y * width + x) * 4 + k, <u8>Math.floor(<f64>sum / (step * step) + 0.5));
      }
    }
  }
  return out;
}

// ---- the picture from above ----

const MIN_UP = 0.02;
const OVER_GROUND = 100.0;

let W: i32 = 0;
let H: i32 = 0;
let heights: usize = 0;
let rgba: usize = 0;
let near: usize = 0;
let m0: f64 = 0;
let m2: f64 = 0;
let m4: f64 = 0;
let m5: f64 = 0;

/* the points a triangle covers, a row at a time: beginCover sets these for the whole of it */
let ax: f64 = 0;
let ay: f64 = 0;
let bx: f64 = 0;
let by: f64 = 0;
let cx: f64 = 0;
let cy: f64 = 0;
let area: f64 = 0;
let left: i32 = 0;
let right: i32 = 0;
let first: i32 = 0;
let last: i32 = 0;

function beginCover(x0: f64, z0: f64, x1: f64, z1: f64, x2: f64, z2: f64): bool {
  ax = m0 * x0 + m2;
  ay = m4 * z0 + m5;
  bx = m0 * x1 + m2;
  by = m4 * z1 + m5;
  cx = m0 * x2 + m2;
  cy = m4 * z2 + m5;
  area = (bx - ax) * (cy - ay) - (cx - ax) * (by - ay);
  if (!(Math.abs(area) >= 1e-9)) return false;
  left = <i32>max(0.0, Math.floor(min(ax, min(bx, cx))));
  right = <i32>min(<f64>(W - 1), Math.ceil(max(ax, max(bx, cx))));
  first = <i32>max(0.0, Math.floor(min(ay, min(by, cy))));
  last = <i32>min(<f64>(H - 1), Math.ceil(max(ay, max(by, cy))));
  return true;
}

@inline function weight0(px: f64, py: f64): f64 { return ((bx - px) * (cy - py) - (cx - px) * (by - py)) / area; }
@inline function weight1(px: f64, py: f64): f64 { return ((cx - px) * (ay - py) - (ax - px) * (cy - py)) / area; }

/* the highest ground at each point; the ground is nine 64-bit numbers a triangle */
function groundHeights(ground: usize, many: i32): usize {
  const out = taken(W * H * 4);
  for (let i = 0; i < W * H; i++) store<f32>(out + i * 4, -Infinity);
  for (let i = 0; i < many; i++) {
    const g = ground + i * 72;
    if (!beginCover(load<f64>(g), load<f64>(g + 16), load<f64>(g + 24), load<f64>(g + 40), load<f64>(g + 48), load<f64>(g + 64))) continue;
    for (let y = first; y <= last; y++) {
      for (let x = left; x <= right; x++) {
        const w0 = weight0(x + 0.5, y + 0.5);
        const w1 = weight1(x + 0.5, y + 0.5);
        const w2 = 1 - w0 - w1;
        if (w0 < 0 || w1 < 0 || w2 < 0) continue;
        const high = load<f64>(g + 8) * w0 + load<f64>(g + 32) * w1 + load<f64>(g + 56) * w2;
        const at = out + (y * W + x) * 4;
        if (high > load<f32>(at)) store<f32>(at, <f32>high);
      }
    }
  }
  return out;
}

/* each value the highest within `reach` of it along its line (render.ts, grownLines) */
function grown(from: usize, reach: i32, step: i32, length: i32, lines: i32, lineStep: i32): usize {
  const window = 2 * reach + 1;
  const padded = length + 2 * reach;
  const out = taken(W * H * 4);
  const on = taken(padded * 4);
  const back = taken(padded * 4);
  for (let l = 0; l < lines; l++) {
    const line = l * lineStep;
    let high: f32 = -Infinity;
    for (let k = 0; k < padded; k++) {
      const v: f32 = k < reach || k >= reach + length ? -Infinity : load<f32>(from + (line + (k - reach) * step) * 4);
      if (k % window == 0 || v > high) high = v;
      store<f32>(on + k * 4, high);
    }
    for (let k = padded - 1; k >= 0; k--) {
      const v: f32 = k < reach || k >= reach + length ? -Infinity : load<f32>(from + (line + (k - reach) * step) * 4);
      if (k % window == window - 1 || v > high) high = v;
      store<f32>(back + k * 4, high);
    }
    for (let k = 0; k < length; k++) store<f32>(out + (line + k * step) * 4, max(load<f32>(back + k * 4), load<f32>(on + (k + 2 * reach) * 4)));
  }
  return out;
}

/* the rooms' pictures all repeat: the game sets it on every one as it draws */
@inline function texel(t: f64, size: i32): i32 {
  const i = <i32>(<i64>Math.floor(t * size) % size);
  return i < 0 ? i + size : i;
}

@inline function put(at: usize, v: f64): void { store<u8>(at, <u8>min(255.0, v)); }

function draw(t: usize): void {
  if (!normal(t) || ny < MIN_UP) return;
  const shade = sunlight() / 255;
  if (!beginCover(corner(t, 0, 0), corner(t, 0, 2), corner(t, 1, 0), corner(t, 1, 2), corner(t, 2, 0), corner(t, 2, 2))) return;
  const kind = <i32>num(t, KIND);
  const m = materialOf(t);
  const at = materials + m * MATERIAL_BYTES + SEEN;
  const picture: usize = m < 0 ? <usize>0 : <usize>load<i32>(at);
  const w = m < 0 ? 1 : load<i32>(at + 4);
  const h = m < 0 ? 1 : load<i32>(at + 8);
  const red = num(t, COLOUR) * shade;
  const green = num(t, COLOUR + 8) * shade;
  const blue = num(t, COLOUR + 16) * shade;
  for (let y = first; y <= last; y++) {
    for (let x = left; x <= right; x++) {
      const w0 = weight0(x + 0.5, y + 0.5);
      const w1 = weight1(x + 0.5, y + 0.5);
      const w2 = 1 - w0 - w1;
      if (w0 < 0 || w1 < 0 || w2 < 0) continue;
      const i = y * W + x;
      const high = corner(t, 0, 1) * w0 + corner(t, 1, 1) * w1 + corner(t, 2, 1) * w2;
      const ground = load<f32>(near + i * 4);
      if (ground == -Infinity || high > ground + OVER_GROUND) continue;
      const under = load<f32>(heights + i * 4);
      if (kind == TRANSLUCENT ? high < under - 1 : high <= under) continue;
      let r = 255.0;
      let g = 255.0;
      let b = 255.0;
      let a = 255.0;
      if (picture) {
        const tx = texel(corner(t, 0, 3) * w0 + corner(t, 1, 3) * w1 + corner(t, 2, 3) * w2, w);
        const ty = texel(corner(t, 0, 4) * w0 + corner(t, 1, 4) * w1 + corner(t, 2, 4) * w2, h);
        const p = picture + (ty * w + tx) * 4;
        r = load<u8>(p);
        g = load<u8>(p + 1);
        b = load<u8>(p + 2);
        a = load<u8>(p + 3);
      }
      if (kind == CUTOUT && a < CUTOUT_ALPHA) continue;
      r *= red;
      g *= green;
      b *= blue;
      const o = rgba + i * 4;
      if (kind != TRANSLUCENT) {
        put(o, r);
        put(o + 1, g);
        put(o + 2, b);
        store<u8>(o + 3, 255);
        store<f32>(heights + i * 4, <f32>high);
        continue;
      }
      /* straight-alpha "over": the surface on what's drawn under it */
      const as_ = (a / 255) * ((corner(t, 0, 5) * w0 + corner(t, 1, 5) * w1 + corner(t, 2, 5) * w2) / 255);
      const ad = <f64>load<u8>(o + 3) / 255;
      const ao = as_ + ad * (1 - as_);
      if (ao <= 0) continue;
      put(o, (r * as_ + load<u8>(o) * ad * (1 - as_)) / ao);
      put(o + 1, (g * as_ + load<u8>(o + 1) * ad * (1 - as_)) / ao);
      put(o + 2, (b * as_ + load<u8>(o + 2) * ad * (1 - as_)) / ao);
      put(o + 3, ao * 255);
    }
  }
}

/* the see-through ones from the lowest up, those as high as each other in the list's order */
function lowestFirst(list: usize, many: i32): usize {
  let from = list;
  let to = taken(many * 16);
  for (let run = 1; run < many; run *= 2) {
    for (let start = 0; start < many; start += 2 * run) {
      const middle = min(many, start + run);
      const end = min(many, start + 2 * run);
      let i = start;
      let j = middle;
      for (let k = start; k < end; k++) {
        const isFirst = i < middle && (j >= end || load<f64>(from + i * 16) <= load<f64>(from + j * 16));
        memory.copy(to + k * 16, from + (isFirst ? i++ : j++) * 16, 16);
      }
    }
    const was = from;
    from = to;
    to = was;
  }
  return from;
}

/* the ground's own height where there is ground, and the highest beside it elsewhere */
function besideGround(walkable: usize, reach: i32): usize {
  const out = grown(grown(walkable, reach, 1, W, H, W), reach, W, H, W, 1);
  for (let i = 0; i < W * H; i++) {
    const own = load<f32>(walkable + i * 4);
    if (own > -Infinity) store<f32>(out + i * 4, own);
  }
  return out;
}

/** The room from above, `w` by `h` points of 4 bytes; 0 when nothing in the band shows. A point is
 * (sx x + tx, sz z + tz); `reach` is how far past the ground it shows, in points. `under` says that
 * floors were taken off over this ground: what is left of them right beside it mustn't cover it. */
export function paint(w: i32, h: i32, sx: f64, tx: f64, sz: f64, tz: f64, ground: usize, groundCount: i32, reach: i32, floor: i32, low: f64, high: f64, under: i32): usize {
  W = w;
  H = h;
  m0 = sx;
  m2 = tx;
  m4 = sz;
  m5 = tz;
  const kept = top;
  rgba = taken(W * H * 4);
  memory.fill(rgba, 0, W * H * 4);
  heights = taken(W * H * 4);
  for (let i = 0; i < W * H; i++) store<f32>(heights + i * 4, -Infinity);
  const walkable = groundHeights(ground, groundCount);
  near = under ? besideGround(walkable, reach) : grown(grown(walkable, reach, 1, W, H, W), reach, W, H, W, 1);
  seeFrom(sx);
  const clear = taken(count * 16);
  let clears = 0;
  for (let i = 0; i < count; i++) {
    const t = triangles + i * TRIANGLE_BYTES;
    if (!inBand(t, low, high)) continue;
    if (<i32>num(t, KIND) != TRANSLUCENT) {
      draw(t);
      continue;
    }
    store<f64>(clear + clears * 16, (corner(t, 0, 1) + corner(t, 1, 1) + corner(t, 2, 1)) / 3);
    store<i32>(clear + clears * 16 + 8, <i32>t);
    clears++;
  }
  /* ground no model draws over takes a floor's colour: no hole where the player can walk */
  for (let i = 0; i < W * H; i++) {
    const y = load<f32>(walkable + i * 4);
    if (load<f32>(heights + i * 4) > -Infinity || y == -Infinity) continue;
    store<u32>(rgba + i * 4, <u32>floor | 0xff000000);
    store<f32>(heights + i * 4, y);
  }
  const sorted = lowestFirst(clear, clears);
  for (let i = 0; i < clears; i++) draw(<usize>load<i32>(sorted + i * 16 + 8));
  /* the picture is the first buffer after `kept`, and is read before anything else is asked for */
  top = kept;
  for (let i = 0; i < W * H; i++) if (load<u8>(rgba + i * 4 + 3)) return rgba;
  return 0;
}

// ---- the mesh ----

/* a face turned further down than this is a ceiling, which would hide the room under it */
const MAX_DOWN = -0.68;
const XLU_ALPHA_MIN = 48.0;
const XLU_ALPHA_MAX = 215.0;
const HEADER_BYTES = 32;
const VERTEX_BYTES = 36;

let picked: usize = 0;
let pickedCount: i32 = 0;
let pickedTop: usize = 0;

/* the grid a mesh's ground is laid out on, to tell what is over it */
const CEILING_ACROSS = 512;

/* whether this place on a triangle, by its corners' shares, is higher than what stands on the ground there */
@inline function isOver(t: usize, w0: f64, w1: f64, w2: f64): bool {
  const x = <i32>Math.floor((corner(t, 0, 0) * w0 + corner(t, 1, 0) * w1 + corner(t, 2, 0) * w2) * m0 + m2);
  const y = <i32>Math.floor((corner(t, 0, 2) * w0 + corner(t, 1, 2) * w1 + corner(t, 2, 2) * w2) * m4 + m5);
  if (x < 0 || y < 0 || x >= W || y >= H) return true;
  return corner(t, 0, 1) * w0 + corner(t, 1, 1) * w1 + corner(t, 2, 1) * w2 > load<f32>(near + (y * W + x) * 4) + OVER_GROUND;
}

/* its middle, and near each corner and the middle of each side */
function isOverhead(t: usize): bool {
  return isOver(t, 1.0 / 3, 1.0 / 3, 1.0 / 3) && isOver(t, 0.9, 0.05, 0.05) && isOver(t, 0.05, 0.9, 0.05) && isOver(t, 0.05, 0.05, 0.9)
    && isOver(t, 0.05, 0.475, 0.475) && isOver(t, 0.475, 0.05, 0.475) && isOver(t, 0.475, 0.475, 0.05);
}

/** The triangles a layer's mesh is made of: those in its frame and its band, near its ground (a map
 * shows no country beyond it). `scale` is the closest the mesh is looked at, in points for a unit: its
 * pictures are the copies seen from there. `under` is how far past the ground, in units, what stood on a
 * floor that was taken off is left out; 0 where none was. Gives how many. */
export function pick(x0: f64, x1: f64, z0: f64, z1: f64, low: f64, high: f64, ground: usize, groundCount: i32, square: f64, scale: f64, under: f64): i32 {
  seeFrom(scale);
  picked = taken(count * 4);
  pickedCount = 0;
  for (let m = 0; m < materialCount; m++) {
    store<i32>(materials + m * MATERIAL_BYTES + USED, 0);
    store<i32>(materials + m * MATERIAL_BYTES + BRIGHTEST, 0);
  }
  /* the squares the ground lies over, and those beside them */
  let gx0 = Infinity, gx1 = -Infinity, gz0 = Infinity, gz1 = -Infinity;
  for (let i = 0; i < groundCount * 3; i++) {
    const p = ground + i * 24;
    gx0 = min(gx0, load<f64>(p));
    gx1 = max(gx1, load<f64>(p));
    gz0 = min(gz0, load<f64>(p + 16));
    gz1 = max(gz1, load<f64>(p + 16));
  }
  const i0 = Math.floor(gx0 / square) - 1;
  const j0 = Math.floor(gz0 / square) - 1;
  const across = <i32>(Math.floor(gx1 / square) + 2 - i0);
  const down = <i32>(Math.floor(gz1 / square) + 2 - j0);
  const over = taken(across * down);
  memory.fill(over, 0, across * down);
  for (let i = 0; i < groundCount; i++) {
    const g = ground + i * 72;
    const c0 = <i32>(Math.floor(min(load<f64>(g), min(load<f64>(g + 24), load<f64>(g + 48))) / square) - i0);
    const c1 = <i32>(Math.floor(max(load<f64>(g), max(load<f64>(g + 24), load<f64>(g + 48))) / square) - i0);
    const r0 = <i32>(Math.floor(min(load<f64>(g + 16), min(load<f64>(g + 40), load<f64>(g + 64))) / square) - j0);
    const r1 = <i32>(Math.floor(max(load<f64>(g + 16), max(load<f64>(g + 40), load<f64>(g + 64))) / square) - j0);
    for (let r = r0 - 1; r <= r1 + 1; r++) for (let c = c0 - 1; c <= c1 + 1; c++) store<u8>(over + r * across + c, 1);
  }
  if (under > 0) {
    W = CEILING_ACROSS;
    H = CEILING_ACROSS;
    m0 = <f64>W / (x1 - x0);
    m2 = -x0 * m0;
    m4 = <f64>H / (z1 - z0);
    m5 = -z0 * m4;
    near = besideGround(groundHeights(ground, groundCount), <i32>Math.ceil(under * min(m0, m4)));
  }
  for (let i = 0; i < count; i++) {
    const t = triangles + i * TRIANGLE_BYTES;
    const tx0 = lowest(t, 0), tx1 = highest(t, 0), tz0 = lowest(t, 2), tz1 = highest(t, 2);
    if (tx1 < x0 || tx0 > x1 || tz1 < z0 || tz0 > z1 || !inBand(t, low, high)) continue;
    if (!normal(t) || (<i32>num(t, CULL) != CULL_NONE && ny < MAX_DOWN)) continue;
    const c0 = max(0.0, Math.floor(tx0 / square) - i0), c1 = min(<f64>(across - 1), Math.floor(tx1 / square) - i0);
    const r0 = max(0.0, Math.floor(tz0 / square) - j0), r1 = min(<f64>(down - 1), Math.floor(tz1 / square) - j0);
    let isNear = false;
    for (let r = r0; r <= r1 && !isNear; r++) for (let c = c0; c <= c1 && !isNear; c++) isNear = load<u8>(over + <i32>r * across + <i32>c) != 0;
    if (!isNear || (under > 0 && isOverhead(t))) continue;
    store<i32>(picked + pickedCount++ * 4, i);
    const m = materialOf(t);
    if (m < 0) continue;
    const at = materials + m * MATERIAL_BYTES;
    store<i32>(at + USED, 1);
    store<i32>(at + BRIGHTEST, max(load<i32>(at + BRIGHTEST), <i32>max(num(t, COLOUR), max(num(t, COLOUR + 8), num(t, COLOUR + 16)))));
  }
  pickedTop = top;
  return pickedCount;
}

/* a table of slots by the bytes they name: the slot of an entry like `key`, or a new one */
let table: usize = 0;
let tableMask: u32 = 0;

function emptyTable(entries: i32): void {
  let size: u32 = 1024;
  while (size < <u32>entries * 2) size *= 2;
  table = taken(size * 4);
  tableMask = size - 1;
  memory.fill(table, 0xff, size * 4);
}

/* where in the table the entry like the `bytes` at `key` is, or would go */
function slotOf(key: usize, entries: usize, stride: i32, bytes: i32): usize {
  let hash: u32 = 0x811c9dc5;
  for (let i = 0; i < bytes; i += 4) {
    hash = (hash ^ load<u32>(key + i)) * 0x01000193;
    hash ^= hash >>> 15;
  }
  let k = hash & tableMask;
  let entry = load<i32>(table + k * 4);
  while (entry >= 0 && memory.compare(entries + entry * stride, key, bytes) != 0) {
    k = (k + 1) & tableMask;
    entry = load<i32>(table + k * 4);
  }
  return table + k * 4;
}

let meshLength: i32 = 0;

/** How long the mesh made last is. */
export function meshBytes(): i32 { return meshLength; }

/* A piece's colour over a picture shrunk() made lighter. That picture is in the brightest of its pieces'
 * colours already, so this is how much darker this piece is, on the picture's average point. */
function colourOn(m: i32, colour: f64, gain: f64): f64 {
  if (gain <= 1) return colour;
  if (m < 0) return 255 * lit(colour / 255, gain);
  const at = materials + m * MATERIAL_BYTES;
  const brightest = <f64>load<i32>(at + BRIGHTEST);
  if (brightest == 0) return 0;
  const average = max(1.0 / 255, load<f64>(at + AVERAGE));
  return (255 * lit((colour / 255) * average, gain)) / lit((brightest / 255) * average, gain);
}

function byteOf(v: f64): u32 { return <u32>max(0.0, min(255.0, Math.floor(v + 0.5))); }

/**
 * The picked triangles as a GS3D mesh, version 2 (each vertex once). With a `grid`, corners in one
 * cube of that size become the first of them, and what then has no area, or is there already, is
 * left out: a tree of a thousand twigs weighs what one of fifty does. `steps` is how many shades of
 * sun there are: faces that share one share their corners. `gain` is what shrunk() made its pictures
 * lighter by.
 */
export function mesh(grid: f64, steps: f64, gain: f64): usize {
  top = pickedTop;
  const most = pickedCount * 3;
  /* each corner's place, by corner */
  const places = taken(most * 4);
  const spots = taken(most * 24);
  const cubes = taken(most * 12);
  let spotCount = 0;
  if (grid > 0) emptyTable(most);
  for (let i = 0; i < most; i++) {
    const p = triangles + load<i32>(picked + (i / 3) * 4) * TRIANGLE_BYTES + (i % 3) * CORNER_BYTES;
    if (grid > 0) {
      const cube = cubes + spotCount * 12;
      for (let k = 0; k < 3; k++) store<i32>(cube + k * 4, <i32>Math.floor(load<f64>(p + k * 8) / grid));
      const slot = slotOf(cube, cubes, 12, 12);
      const known = load<i32>(slot);
      store<i32>(places + i * 4, known < 0 ? spotCount : known);
      if (known >= 0) continue;
      store<i32>(slot, spotCount);
    } else store<i32>(places + i * 4, spotCount);
    memory.copy(spots + spotCount++ * 24, p, 24);
  }
  /* which triangles are left, and in which order they are written: the solid ones first */
  const left = taken(pickedCount);
  memory.fill(left, 1, pickedCount);
  if (grid > 0) {
    emptyTable(pickedCount);
    const faces = taken(pickedCount * 16);
    for (let i = 0; i < pickedCount; i++) {
      let a = load<i32>(places + i * 12), b = load<i32>(places + i * 12 + 4), c = load<i32>(places + i * 12 + 8);
      const isFlat = a == b || b == c || a == c;
      const low = min(a, min(b, c)), high = max(a, max(b, c));
      const face = faces + i * 16;
      store<i32>(face, low);
      store<i32>(face + 4, a + b + c - low - high);
      store<i32>(face + 8, high);
      store<i32>(face + 12, materialOf(triangles + load<i32>(picked + i * 4) * TRIANGLE_BYTES));
      const slot: usize = isFlat ? <usize>0 : slotOf(face, faces, 16, 16);
      if (isFlat || load<i32>(slot) >= 0) store<u8>(left + i, 0);
      else store<i32>(slot, i);
    }
  }
  const vertices = taken(HEADER_BYTES + most * VERTEX_BYTES) + HEADER_BYTES;
  const indices = taken(most * 4);
  emptyTable(most);
  let vertexCount = 0, indexCount = 0, solid = 0;
  let x0 = Infinity, x1 = -Infinity, y0 = Infinity, y1 = -Infinity, z0 = Infinity, z1 = -Infinity;
  for (let pass = 0; pass < 2; pass++) {
    for (let i = 0; i < pickedCount; i++) {
      const t = triangles + load<i32>(picked + i * 4) * TRIANGLE_BYTES;
      const isClear = <i32>num(t, KIND) == TRANSLUCENT;
      if (!load<u8>(left + i) || isClear != (pass == 1)) continue;
      normal(t);
      const sun = steps > 0 ? Math.floor(sunlight() * steps + 0.5) / steps : sunlight();
      const m = materialOf(t);
      const rect = materials + m * MATERIAL_BYTES + RECT;
      const red = byteOf(colourOn(m, num(t, COLOUR), gain) * sun), green = byteOf(colourOn(m, num(t, COLOUR + 8), gain) * sun), blue = byteOf(colourOn(m, num(t, COLOUR + 16), gain) * sun);
      for (let k = 0; k < 3; k++) {
        const spot = spots + load<i32>(places + (i * 3 + k) * 4) * 24;
        const x = load<f64>(spot), y = load<f64>(spot + 8), z = load<f64>(spot + 16);
        x0 = min(x0, x); x1 = max(x1, x); y0 = min(y0, y); y1 = max(y1, y); z0 = min(z0, z); z1 = max(z1, z);
        const v = vertices + vertexCount * VERTEX_BYTES;
        store<f32>(v, <f32>x);
        store<f32>(v + 4, <f32>y);
        store<f32>(v + 8, <f32>z);
        store<f32>(v + 12, m < 0 ? 0.5 : <f32>corner(t, k, 3));
        store<f32>(v + 16, m < 0 ? 0.5 : <f32>corner(t, k, 4));
        /* with no picture, the atlas's white corner */
        store<u64>(v + 20, m < 0 ? 0x0002000200010001 : load<u64>(rect));
        const alpha = isClear ? byteOf(max(XLU_ALPHA_MIN, min(XLU_ALPHA_MAX, corner(t, k, 5)))) : 255;
        store<u32>(v + 28, red | (green << 8) | (blue << 16) | (alpha << 24));
        /* the pictures repeat, which is the shader's 0 */
        store<u32>(v + 32, 0);
        const slot = slotOf(v, vertices, VERTEX_BYTES, VERTEX_BYTES);
        const known = load<i32>(slot);
        if (known < 0) store<i32>(slot, vertexCount);
        store<i32>(indices + indexCount++ * 4, known < 0 ? vertexCount++ : known);
      }
      if (!isClear) solid += 3;
    }
  }
  const out = vertices - HEADER_BYTES;
  const width = vertexCount > 65535 ? 4 : 2;
  store<u32>(out, 0x44335347);
  store<u32>(out + 4, 2);
  store<i32>(out + 8, solid);
  store<i32>(out + 12, indexCount - solid);
  store<i32>(out + 16, vertexCount);
  store<f32>(out + 20, <f32>(0.5 * (y0 + y1)));
  store<i32>(out + 24, width);
  store<i32>(out + 28, 0);
  /* the vertices were given room for all their copies: the indices close up to them */
  const base = vertices + vertexCount * VERTEX_BYTES;
  for (let i = 0; i < indexCount; i++) {
    const index = load<i32>(indices + i * 4);
    if (width == 2) store<u16>(base + i * 2, <u16>index);
    else store<i32>(base + i * 4, index);
  }
  meshLength = HEADER_BYTES + vertexCount * VERTEX_BYTES + indexCount * width;
  return indexCount == 0 ? 0 : out;
}
