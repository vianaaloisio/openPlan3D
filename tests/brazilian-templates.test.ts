import { afterEach, describe, expect, it } from 'vitest';
import { locale } from '$lib/i18n';
import { brazilianTemplates } from '$lib/utils/houseTemplatesBrazil';
import { readProject } from '$lib/utils/projectValidation';
import { resolveRooms } from '$lib/utils/roomDetection';
import { nameRooms, makeFloor, rectWalls } from '$lib/utils/templateBuilders';

afterEach(() => { void locale.set('en'); });

const names = (create: () => ReturnType<typeof brazilianTemplates[number]['create']>) =>
  resolveRooms(readProject(create()).floors[0]).map(room => room.name).sort();

describe('Brazilian templates name their rooms', () => {
  it('in Portuguese when the interface is in Portuguese', async () => {
    await locale.set('pt');
    const [starter, family, country] = brazilianTemplates.map(template => names(template.create));
    expect(starter).toEqual(['Banheiro', 'Quarto', 'Quarto', 'Sala de estar']);
    expect(family).toEqual(['Banheiro', 'Banheiro', 'Corredor', 'Lavanderia', 'Quarto', 'Quarto', 'Quarto', 'Sala de estar']);
    expect(country).toEqual(['Banheiro', 'Lavanderia', 'Quarto', 'Quarto', 'Sala de estar']);
  });

  it('in English when the interface is in English', () => {
    expect(names(brazilianTemplates[0].create)).toEqual(['Bathroom', 'Bedroom', 'Bedroom', 'Living Room']);
  });

  it.each(brazilianTemplates.map(template => [template.name, template.create] as const))('%s leaves no room unnamed', (_, create) => {
    const floor = readProject(create()).floors[0];
    expect(floor.rooms).toHaveLength(resolveRooms(floor).length);
  });
});

it('refuses a label that is in no room', () => {
  expect(() => nameRooms(makeFloor(rectWalls(0, 0, 300, 300), [], []), [[500, 500, 'bedroom']])).toThrow('No room at (500, 500)');
});
