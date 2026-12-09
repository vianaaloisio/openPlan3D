/** Building blocks for the shipped house templates (houseTemplates.ts, houseTemplatesBrazil.ts). All coordinates in cm. */
import type { Project, Floor, Wall, Door, Window, FurnitureItem } from '$lib/models/types';
import type { RoomTypeKey } from '$lib/i18n/roomTypeNames';
import { roomTypeName, templateProjectName } from './defaultNames';
import { pointInPolygon } from './hitTesting';
import { resolveRoomGeometry } from './roomDetection';
import { defaultFloorName } from './floors';

function uid(): string {
  return Math.random().toString(36).slice(2, 10);
}

export interface HouseTemplate {
  name: string;
  description: string;
  icon: string;
  area: string;
  tags: string[];
  create: () => Project;
}

/** `name` is the template's own (English) name; the plan is named as the template is listed, in the interface language. */
export function makeProject(name: string, floor: Floor): Project {
  return {
    id: uid(),
    name: templateProjectName(name),
    floors: [floor],
    activeFloorId: floor.id,
    createdAt: new Date(),
    updatedAt: new Date(),
  };
}

export function makeFloor(walls: Wall[], doors: Door[], windows: Window[], furniture: FurnitureItem[] = []): Floor {
  const id = uid();
  return {
    id,
    name: defaultFloorName(0),
    level: 0,
    walls,
    rooms: [],
    doors,
    windows,
    furniture,
    stairs: [],
    columns: [],
    guides: [],
    measurements: [],
    annotations: [],
    textAnnotations: [],
    groups: [],
  };
}

// Helper: create a rectangular room from walls, returning wall IDs for door/window placement
// All coordinates in cm. Origin top-left.
export function rectWalls(x: number, y: number, w: number, h: number, thickness = 15, height = 280): Wall[] {
  const tl = { x, y };
  const tr = { x: x + w, y };
  const br = { x: x + w, y: y + h };
  const bl = { x, y: y + h };
  return [
    { id: uid(), start: tl, end: tr, thickness, height, startHeight: height, endHeight: height, color: '#444444' }, // top
    { id: uid(), start: tr, end: br, thickness, height, startHeight: height, endHeight: height, color: '#444444' }, // right
    { id: uid(), start: br, end: bl, thickness, height, startHeight: height, endHeight: height, color: '#444444' }, // bottom
    { id: uid(), start: bl, end: tl, thickness, height, startHeight: height, endHeight: height, color: '#444444' }, // left
  ];
}

export function wall(x1: number, y1: number, x2: number, y2: number, thickness = 15, height = 280): Wall {
  return { id: uid(), start: { x: x1, y: y1 }, end: { x: x2, y: y2 }, thickness, height, startHeight: height, endHeight: height, color: '#444444' };
}

/**
 * Doors and windows are placed by the plan coordinate of their centre: x on a wall that runs left to
 * right, y on one that runs top to bottom, whichever way the wall was drawn. (A fraction of the wall's
 * length counts from the wall's start, which put several openings at the wrong end of walls drawn
 * right to left.) tests/house-template-layout.test.ts holds every template to the layout rules.
 */
function along(w: Wall, at: number): number {
  const horizontal = w.start.y === w.end.y;
  const from = horizontal ? w.start.x : w.start.y, to = horizontal ? w.end.x : w.end.y;
  return (at - from) / (to - from);
}

/** `inward` turns the leaf to the other face of the wall, for a door that should open into its room. */
export function door(w: Wall, at: number, type: Door['type'] = 'single', width = 90, inward = false): Door {
  return { id: uid(), wallId: w.id, position: along(w, at), width, height: 210, type, swingDirection: 'left', flipSide: inward };
}

/** `height` and `sill` default to a living-space window; a bathroom's sits higher and is smaller. */
export function win(w: Wall, at: number, type: Window['type'] = 'standard', width = 120, height = 120, sill = 90): Window {
  return { id: uid(), wallId: w.id, position: along(w, at), width, height, sillHeight: sill, type };
}

export function furniture(catalogId: string, x: number, y: number, rotation = 0): FurnitureItem {
  return { id: uid(), catalogId, position: { x, y }, rotation, scale: { x: 1, y: 1, z: 1 } };
}

/**
 * Names the rooms the editor detects on the floor, each by a point inside it, in the interface
 * language: "Quarto", "Banheiro"... A name of a room type also gives the room that type's tint
 * and floor pattern. Throws when a point is in no room, so a template cannot ship a stray label.
 */
export function nameRooms(floor: Floor, labels: [x: number, y: number, type: RoomTypeKey][]): Floor {
  const faces = resolveRoomGeometry(floor);
  floor.rooms = labels.map(([x, y, type]) => {
    const face = faces.filter(f => pointInPolygon({ x, y }, f.polygon)).sort((a, b) => a.room.area - b.room.area)[0];
    if (!face) throw new Error(`No room at (${x}, ${y})`);
    return { ...face.room, name: roomTypeName(type) };
  });
  return floor;
}
