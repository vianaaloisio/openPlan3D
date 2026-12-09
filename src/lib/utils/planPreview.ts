/**
 * Light-weight drawings of a floor for the home page: a flat 2D plan and an isometric "dollhouse"
 * view, both as plain shapes for an SVG. No WebGL and no stores, so a card can show any template.
 * Walls are drawn the way templates build them (straight, along the axes); other walls are
 * approximated by their bounding box in the 3D view.
 */
import type { Floor, Wall } from '$lib/models/types';
import { getFurnitureSize } from './furnitureCatalog';
import { furniturePlanBounds } from './furniturePlanBounds';
import { resolveRoomGeometry } from './roomDetection';

export interface PlanShape { points: string; fill: string; stroke?: string; strokeWidth?: number }
export interface PlanLine { x1: number; y1: number; x2: number; y2: number; stroke: string; width: number }
export interface PlanRect { x: number; y: number; width: number; height: number; rotation: number; fill: string; stroke: string }
export interface PlanDrawing2D { viewBox: string; rooms: PlanShape[]; walls: PlanLine[]; gaps: PlanLine[]; glass: PlanLine[]; furniture: PlanRect[] }
export interface PlanDrawing3D { viewBox: string; shapes: PlanShape[] }

const ROOM_FILLS = ['#eef2ff', '#ecfdf5', '#fff7ed', '#f0f9ff', '#fdf2f8', '#fefce8', '#f5f3ff', '#f0fdfa'];
const PAD = 60;

const pointOnWall = (w: Wall, position: number) =>
  ({ x: w.start.x + (w.end.x - w.start.x) * position, y: w.start.y + (w.end.y - w.start.y) * position });

function bounds(floor: Floor) {
  const xs = floor.walls.flatMap(w => [w.start.x, w.end.x]), ys = floor.walls.flatMap(w => [w.start.y, w.end.y]);
  if (!xs.length) return { minX: 0, minY: 0, maxX: 100, maxY: 100 };
  return { minX: Math.min(...xs), maxX: Math.max(...xs), minY: Math.min(...ys), maxY: Math.max(...ys) };
}

const fmt = (n: number) => Math.round(n * 10) / 10;

/** A segment of a wall's centre line, `from` to `to` cm along it. */
function segment(w: Wall, from: number, to: number) {
  const length = Math.hypot(w.end.x - w.start.x, w.end.y - w.start.y) || 1;
  const a = pointOnWall(w, from / length), b = pointOnWall(w, to / length);
  return { x1: a.x, y1: a.y, x2: b.x, y2: b.y };
}

export function drawPlan2D(floor: Floor): PlanDrawing2D {
  const b = bounds(floor);
  const viewBox = `${fmt(b.minX - PAD)} ${fmt(b.minY - PAD)} ${fmt(b.maxX - b.minX + PAD * 2)} ${fmt(b.maxY - b.minY + PAD * 2)}`;
  const rooms = resolveRoomGeometry(floor).map(({ polygon }, i) => ({
    points: polygon.map(p => `${fmt(p.x)},${fmt(p.y)}`).join(' '), fill: ROOM_FILLS[i % ROOM_FILLS.length],
  }));
  const walls = floor.walls.map(w => ({ x1: w.start.x, y1: w.start.y, x2: w.end.x, y2: w.end.y, stroke: '#334155', width: w.thickness }));
  const gaps: PlanLine[] = [], glass: PlanLine[] = [];
  for (const o of [...floor.doors, ...floor.windows]) {
    const w = floor.walls.find(x => x.id === o.wallId);
    if (!w) continue;
    const length = Math.hypot(w.end.x - w.start.x, w.end.y - w.start.y), centre = length * o.position;
    const s = segment(w, centre - o.width / 2, centre + o.width / 2);
    gaps.push({ ...s, stroke: '#ffffff', width: w.thickness + 1 });
    if ('sillHeight' in o) glass.push({ ...s, stroke: '#38bdf8', width: Math.max(3, w.thickness / 3) });
  }
  const furniture = floor.furniture.map(item => {
    const { width, depth } = getFurnitureSize(item);
    return { x: item.position.x - width / 2, y: item.position.y - depth / 2, width, height: depth, rotation: item.rotation || 0,
      fill: '#e2e8f0', stroke: '#94a3b8' };
  });
  return { viewBox, rooms, walls, gaps, glass, furniture };
}

// ── Isometric view ──

interface Box { minX: number; maxX: number; minY: number; maxY: number; minZ: number; maxZ: number; top: string; left: string; right: string }

const Z_SCALE = 0.5; // walls are drawn half height so the rooms stay visible
const project = (x: number, y: number, z: number): [number, number] => [(x - y) * 0.866, (x + y) * 0.5 - z * Z_SCALE];
const pts = (list: [number, number][]) => list.map(([x, y]) => `${fmt(x)},${fmt(y)}`).join(' ');

function boxesOf(floor: Floor): Box[] {
  const boxes: Box[] = [];
  const colours = { top: '#f8fafc', left: '#cbd5e1', right: '#e2e8f0' };
  for (const w of floor.walls) {
    const length = Math.hypot(w.end.x - w.start.x, w.end.y - w.start.y);
    if (!(length > 0)) continue;
    const height = Math.min(w.height ?? 280, 280);
    const cuts = [...floor.doors.map(d => ({ o: d, door: true })), ...floor.windows.map(x => ({ o: x, door: false }))]
      .filter(c => c.o.wallId === w.id)
      .map(c => ({ from: Math.max(0, length * c.o.position - c.o.width / 2), to: Math.min(length, length * c.o.position + c.o.width / 2),
        low: c.door ? 210 : ('sillHeight' in c.o ? c.o.sillHeight : 90), high: c.door ? height : ('sillHeight' in c.o ? c.o.sillHeight + c.o.height : 210) }))
      .sort((a, b) => a.from - b.from);
    const add = (from: number, to: number, z0: number, z1: number) => {
      if (to - from < 0.5 || z1 - z0 < 0.5) return;
      const s = segment(w, from, to), h = w.thickness / 2;
      const horizontal = Math.abs(s.y1 - s.y2) < Math.abs(s.x1 - s.x2);
      boxes.push({
        minX: Math.min(s.x1, s.x2) - (horizontal ? 0 : h), maxX: Math.max(s.x1, s.x2) + (horizontal ? 0 : h),
        minY: Math.min(s.y1, s.y2) - (horizontal ? h : 0), maxY: Math.max(s.y1, s.y2) + (horizontal ? h : 0), minZ: z0, maxZ: z1, ...colours,
      });
    };
    let at = 0;
    for (const c of cuts) {
      add(at, c.from, 0, height);
      if (c.low > 0) add(c.from, c.to, 0, c.low); // below a window
      if (c.high < height) add(c.from, c.to, c.high, height); // above a window or door
      at = Math.max(at, c.to);
    }
    add(at, length, 0, height);
  }
  for (const item of floor.furniture) {
    const bb = furniturePlanBounds(item), { height } = getFurnitureSize(item);
    boxes.push({ ...bb, minZ: 0, maxZ: Math.min(Math.max(height, 20), 200), top: '#a5b4fc', left: '#6366f1', right: '#818cf8' });
  }
  return boxes;
}

/** Back-to-front order for boxes that do not intersect: a box behind another along x, y or z goes first. */
function backToFront(boxes: Box[]): Box[] {
  const EPS = 0.5, before = (a: Box, b: Box) => a.maxX <= b.minX + EPS || a.maxY <= b.minY + EPS || a.maxZ <= b.minZ + EPS;
  const incoming = boxes.map(() => 0), after = boxes.map(() => [] as number[]);
  for (let i = 0; i < boxes.length; i++) for (let j = 0; j < boxes.length; j++) {
    if (i !== j && before(boxes[i], boxes[j]) && !before(boxes[j], boxes[i])) { after[i].push(j); incoming[j]++; }
  }
  const key = (b: Box) => b.minX + b.minY + b.minZ * 0.01;
  const ready = boxes.map((_, i) => i).filter(i => incoming[i] === 0), out: Box[] = [], done = new Set<number>();
  const take = (i: number) => { done.add(i); out.push(boxes[i]); for (const j of after[i]) if (--incoming[j] === 0) ready.push(j); };
  while (out.length < boxes.length) {
    if (!ready.length) { // a cycle: take the box nearest the back
      const rest = boxes.map((_, i) => i).filter(i => !done.has(i)).sort((a, b) => key(boxes[a]) - key(boxes[b]));
      take(rest[0]);
      continue;
    }
    ready.sort((a, b) => key(boxes[b]) - key(boxes[a]));
    take(ready.pop()!);
  }
  return out;
}

export function drawPlan3D(floor: Floor): PlanDrawing3D {
  const shapes: PlanShape[] = [];
  const faces = resolveRoomGeometry(floor);
  faces.forEach(({ polygon }, i) => shapes.push({ points: pts(polygon.map(p => project(p.x, p.y, 0))), fill: ROOM_FILLS[i % ROOM_FILLS.length] }));
  for (const b of backToFront(boxesOf(floor))) {
    const stroke = 'rgba(71,85,105,0.35)', strokeWidth = 0.8;
    shapes.push({ points: pts([project(b.maxX, b.minY, b.minZ), project(b.maxX, b.maxY, b.minZ), project(b.maxX, b.maxY, b.maxZ), project(b.maxX, b.minY, b.maxZ)]), fill: b.right, stroke, strokeWidth });
    shapes.push({ points: pts([project(b.minX, b.maxY, b.minZ), project(b.maxX, b.maxY, b.minZ), project(b.maxX, b.maxY, b.maxZ), project(b.minX, b.maxY, b.maxZ)]), fill: b.left, stroke, strokeWidth });
    shapes.push({ points: pts([project(b.minX, b.minY, b.maxZ), project(b.maxX, b.minY, b.maxZ), project(b.maxX, b.maxY, b.maxZ), project(b.minX, b.maxY, b.maxZ)]), fill: b.top, stroke, strokeWidth });
  }
  const all = shapes.flatMap(s => s.points.split(' ').map(p => p.split(',').map(Number)));
  const xs = all.map(p => p[0]), ys = all.map(p => p[1]);
  const minX = Math.min(...xs), minY = Math.min(...ys);
  return { viewBox: `${fmt(minX - 30)} ${fmt(minY - 30)} ${fmt(Math.max(...xs) - minX + 60)} ${fmt(Math.max(...ys) - minY + 60)}`, shapes };
}
