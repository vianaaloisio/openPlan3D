import { describe, expect, it } from 'vitest';
import { houseTemplates } from '$lib/utils/houseTemplates';
import { drawPlan2D, drawPlan3D } from '$lib/utils/planPreview';

describe.each(houseTemplates.map(template => [template.name, template] as const))('%s preview', (_, template) => {
  const floor = template.create().floors[0];
  it('draws every wall, room and piece of furniture in 2D', () => {
    const drawing = drawPlan2D(floor);
    expect(drawing.walls).toHaveLength(floor.walls.length);
    expect(drawing.furniture).toHaveLength(floor.furniture.length);
    expect(drawing.rooms.length).toBeGreaterThan(0);
    expect(drawing.gaps).toHaveLength(floor.doors.length + floor.windows.length);
  });
  it('draws a finite isometric view', () => {
    const drawing = drawPlan3D(floor);
    expect(drawing.shapes.length).toBeGreaterThan(floor.walls.length);
    expect(drawing.viewBox.split(' ').every(n => Number.isFinite(Number(n)))).toBe(true);
    expect(drawing.shapes.every(s => !s.points.includes('NaN'))).toBe(true);
  });
});
