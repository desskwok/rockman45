// One-shot real-code test: extract buildCellXYCache/cellXY from index.html and measure
import fs from 'fs';

const src = fs.readFileSync('index.html', 'utf-8');
const start = src.indexOf('function buildCellXYCache');
const end = src.indexOf('function placeProj');
if (start < 0 || end < 0) throw new Error('anchors not found');
const block = src.slice(start, end);

// ---- constants from file ----
const ROWS = 3, COLS = 6;

// ---- rect read counter + mock DOM ----
let rectReads = 0;
const CELL = 50, GAPX = 6, GAPY = 6;
const wrapRect = { left: 100, top: 40 };
function cellRect(c, r) {
  rectReads++;
  return { left: wrapRect.left + c * (CELL + GAPX), top: wrapRect.top + r * (CELL + GAPY), width: CELL, height: CELL };
}
const cells = [];
for (let r = 0; r < ROWS; r++) {
  cells[r] = [];
  for (let c = 0; c < COLS; c++) cells[r][c] = { _c: c, _r: r, getBoundingClientRect: () => cellRect(c, r) };
}
const gridWrap = { getBoundingClientRect: () => { rectReads++; return { left: wrapRect.left, top: wrapRect.top, width: COLS*(CELL+GAPX), height: ROWS*(CELL+GAPY) }; } };
const grid = { clientWidth: COLS * (CELL + GAPX), clientHeight: ROWS * (CELL + GAPY) };
function $(id) { return id === 'grid-wrap' ? gridWrap : (id === 'grid' ? grid : null); }
function cellSize() { return { w: grid.clientWidth / COLS, h: grid.clientHeight / ROWS }; }
let _cellXYCache = null;

// real functions from file (Function body pulls _cellXYCache as sloppy global)
const factory = new Function('ROWS', 'COLS', 'cells', '$', 'cellSize',
  block + '\nreturn { buildCellXYCache: buildCellXYCache, cellXY: cellXY };');
const api = factory(ROWS, COLS, cells, $, cellSize);
const buildCellXYCache = api.buildCellXYCache;
const cellXY = api.cellXY;

// build cache once (this itself reads rects)
buildCellXYCache();
const buildReads = rectReads;
console.log('cache build rect reads =', buildReads, '(_cellXYCache built =', !!_cellXYCache + ')');

// ---- Test A: rect reads during 60 frames x 5 projectiles ----
rectReads = 0;
const projs = [
  { c: 2.0, r: 1 }, { c: 2.37, r: 1 }, { c: 3.61, r: 0 }, { c: 4.9, r: 2 }, { c: 5.8, r: 1 }
];
for (let f = 0; f < 60; f++) {
  for (const p of projs) {
    p.c += 0.09; // float drift
    cellXY(p.c, p.r); // placeProj calls this
  }
}
console.log('rect reads over 60f x 5 projs =', rectReads, '(expect 0)');

// ---- Test B: c=2.37 same center as c=2.0 (<2px) ----
const a = cellXY(2.0, 1);
const b = cellXY(2.37, 1);
const dx = Math.abs(a.x - b.x), dy = Math.abs(a.y - b.y);
console.log('cellXY(2.0,1)=', a, ' cellXY(2.37,1)=', b);
console.log('diff px =', dx.toFixed(4), dy.toFixed(4), '(expect <2)');

// ---- Test C: clamp beyond grid (c=6.2 -> col5; c=-0.4 -> col0) ----
const hi = cellXY(6.2, 1), last = cellXY(5, 1);
const lo = cellXY(-0.4, 1), first = cellXY(0, 1);
console.log('clamp hi match last:', hi.x === last.x && hi.y === last.y);
console.log('clamp lo match first:', lo.x === first.x && lo.y === first.y);

// ---- Test D: fx integer c path identical (integer c/r) ----
const fxi = cellXY(4, 2);
console.log('fx int path cellXY(4,2)=', fxi);

const pass = rectReads === 0 && dx < 2 && dy < 2 && hi.x === last.x && lo.x === first.x;
console.log(pass ? 'PASS' : 'FAIL');
process.exit(pass ? 0 : 1);
