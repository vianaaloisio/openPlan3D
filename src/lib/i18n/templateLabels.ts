import type { TranslationKey } from './index';

// Presentation only: factory names and generated project data stay unchanged.
export const templateLabels: Record<string, { name: TranslationKey; description: TranslationKey }> = {
  "Studio Apartment": { name: 'templates.studio.name', description: 'templates.studio.description' },
  "1-Bedroom Apartment": { name: 'templates.one.name', description: 'templates.one.description' },
  "2-Bedroom House": { name: 'templates.two.name', description: 'templates.two.description' },
  "Open Concept Home": { name: 'templates.open.name', description: 'templates.open.description' },
  "Brazilian Starter Home": { name: 'templates.brStarter.name', description: 'templates.brStarter.description' },
  "Brazilian Family Home": { name: 'templates.brFamily.name', description: 'templates.brFamily.description' },
  "Brazilian Country House": { name: 'templates.brCountry.name', description: 'templates.brCountry.description' },
  "L-Shaped House": { name: 'templates.l.name', description: 'templates.l.description' },
};
