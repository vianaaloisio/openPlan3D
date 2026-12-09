import type { Project } from '$lib/models/types';
import { door, furniture, makeFloor, makeProject, nameRooms, rectWalls, wall, win, type HouseTemplate } from './templateBuilders';

/**
 * Homes as they are commonly built in Brazil: masonry walls 15 cm thick, 2.80 m ceilings, sliding
 * windows in living spaces, small high windows in bathrooms (60 × 60 cm, sill at 1.50 m), a kitchen
 * open to the living room and a laundry area (área de serviço) with its own door to the yard.
 * tests/house-template-layout.test.ts holds them to the same layout rules as every template.
 */

const bathWindow = (w: Parameters<typeof win>[0], at: number) => win(w, at, 'sliding', 60, 60, 150);

// ─── Casa popular: 2 bedrooms, 1 bathroom, living room with kitchen (48 m², 800 × 600) ───
function createStarterHome(): Project {
  const [top, right, bottom, left] = rectWalls(0, 0, 800, 600);
  // Bedroom 1, bathroom and bedroom 2 along the top, 3 m deep; living room and kitchen below.
  const bed1Right = wall(300, 0, 300, 300);
  const bathRight = wall(460, 0, 460, 300);
  const middle = wall(0, 300, 800, 300);

  const walls = [top, right, bottom, left, bed1Right, bathRight, middle];

  const doors = [
    door(bottom, 420),                            // front door, into the living room
    door(middle, 240, 'single', 80, true),        // bedroom 1
    door(middle, 380, 'single', 70, true),        // bathroom
    door(middle, 520, 'single', 80, true),        // bedroom 2
  ];

  const windows = [
    win(top, 150, 'sliding', 120),                // bedroom 1
    bathWindow(top, 380),                         // bathroom
    win(top, 630, 'sliding', 120),                // bedroom 2
    win(left, 450, 'sliding', 120),               // living room
    win(bottom, 620, 'sliding', 150),             // dining
    win(right, 485, 'sliding', 100),              // kitchen, over the sink
  ];

  const fur = [
    furniture('bed_queen', 95, 115, 90),
    furniture('wardrobe', 255, 75, 90),
    furniture('toilet', 330, 45),
    furniture('sink_b', 400, 40),
    furniture('shower', 400, 160),
    furniture('bed_queen', 710, 115, 90),
    furniture('wardrobe', 505, 75, 90),
    furniture('sofa', 190, 545),
    furniture('coffee_table', 190, 450),
    furniture('dining_table', 560, 500),
    furniture('fridge', 755, 350),
    furniture('stove', 755, 420),
    furniture('sink_k', 765, 485, 90),
  ];

  const floor = nameRooms(makeFloor(walls, doors, windows, fur), [
    [150, 150, 'bedroom'], [380, 150, 'bathroom'], [630, 150, 'bedroom'], [400, 450, 'livingRoom'],
  ]);
  return makeProject('Brazilian Starter Home', floor);
}

// ─── 3 bedrooms with en-suite, open kitchen, laundry area (99 m², 1100 × 900) ───
function createFamilyHome(): Project {
  const [top, right, bottom, left] = rectWalls(0, 0, 1100, 900);
  // Bedrooms along the top, 3.8 m deep: the master suite (with its bathroom in the corner), 2 and 3.
  const suiteRight = wall(380, 0, 380, 380);
  const bed2Right = wall(720, 0, 720, 380);
  const bedroomsBottom = wall(0, 380, 1100, 380);
  const ensuiteLeft = wall(220, 0, 220, 220);
  const ensuiteBottom = wall(220, 220, 380, 220);
  // A 1.2 m hallway under the bedrooms; living room and open kitchen below it, then the shared
  // bathroom and the laundry area in the bottom-right corner.
  const hallBottom = wall(0, 500, 1100, 500);
  const serviceLeft = wall(820, 500, 820, 900);
  const serviceTop = wall(820, 700, 1100, 700);

  const walls = [top, right, bottom, left, suiteRight, bed2Right, bedroomsBottom, ensuiteLeft, ensuiteBottom,
    hallBottom, serviceLeft, serviceTop];

  const doors = [
    door(bottom, 450),                              // front door, into the living room
    door(hallBottom, 100, 'single', 80),            // living room to hallway
    door(bedroomsBottom, 150, 'single', 80, true),  // master suite
    door(ensuiteBottom, 310, 'single', 70, true),   // en-suite
    door(bedroomsBottom, 450, 'single', 80, true),  // bedroom 2
    door(bedroomsBottom, 790, 'single', 80, true),  // bedroom 3
    door(hallBottom, 960, 'single', 70),            // shared bathroom
    door(serviceLeft, 800, 'single', 80),           // kitchen to laundry
    door(bottom, 960, 'single', 80),                // laundry to the yard
  ];

  const windows = [
    win(top, 110, 'sliding', 120),                // master suite
    bathWindow(top, 327),                         // en-suite
    win(top, 550, 'sliding', 120),                // bedroom 2
    win(top, 910, 'sliding', 120),                // bedroom 3
    win(left, 440, 'sliding', 60),                // hallway
    win(left, 700, 'sliding', 150),               // living room
    win(bottom, 620, 'sliding', 150),             // dining
    bathWindow(right, 600),                       // shared bathroom
    win(right, 800, 'sliding', 100),              // laundry
  ];

  const fur = [
    furniture('bed_queen', 85, 150, 90),
    furniture('wardrobe', 300, 340),
    furniture('toilet', 250, 50),
    furniture('shower', 327, 60),
    furniture('sink_b', 252, 115, 90),
    furniture('bed_queen', 630, 130, 90),
    furniture('wardrobe', 420, 100, 90),
    furniture('bed_queen', 1010, 130, 90),
    furniture('wardrobe', 760, 100, 90),
    furniture('sofa', 270, 720),
    furniture('coffee_table', 270, 610),
    furniture('dining_table', 620, 700),
    furniture('fridge', 775, 545),
    furniture('stove', 780, 615),
    furniture('sink_k', 788, 685, 90),
    furniture('toilet', 1060, 655),
    furniture('shower', 875, 647),
    furniture('sink_b', 1065, 560, 90),
    furniture('washer_dryer', 1060, 745),
    furniture('sink_k', 960, 735),
  ];

  const floor = nameRooms(makeFloor(walls, doors, windows, fur), [
    [100, 300, 'bedroom'], [300, 100, 'bathroom'], [550, 200, 'bedroom'], [900, 200, 'bedroom'],
    [550, 440, 'hallway'], [400, 700, 'livingRoom'], [960, 600, 'bathroom'], [960, 800, 'laundryRoom'],
  ]);
  return makeProject('Brazilian Family Home', floor);
}

// ─── Country house: 2 bedrooms, open kitchen with a glass door to the front (70 m², 1000 × 700) ───
function createCountryHouse(): Project {
  const [top, right, bottom, left] = rectWalls(0, 0, 1000, 700);
  // Bedroom 1, bathroom and bedroom 2 along the back, 3.5 m deep; living room with the kitchen and
  // the laundry area along the front, opened to it by a wide glass door.
  const bed1Right = wall(370, 0, 370, 350);
  const bathRight = wall(550, 0, 550, 350);
  const middle = wall(0, 350, 1000, 350);
  const serviceLeft = wall(750, 350, 750, 700);

  const walls = [top, right, bottom, left, bed1Right, bathRight, middle, serviceLeft];

  const doors = [
    door(bottom, 450, 'sliding', 200),            // glass door into the living room
    door(middle, 300, 'single', 80, true),        // bedroom 1
    door(middle, 460, 'single', 70, true),        // bathroom
    door(middle, 620, 'single', 80, true),        // bedroom 2
    door(serviceLeft, 525, 'single', 80),         // kitchen to laundry
    door(right, 600, 'single', 80),               // laundry to the yard
  ];

  const windows = [
    win(top, 180, 'sliding', 150),                // bedroom 1
    bathWindow(top, 460),                         // bathroom
    win(top, 775, 'sliding', 150),                // bedroom 2
    win(right, 175, 'sliding', 100),              // bedroom 2, side
    win(left, 525, 'sliding', 150),               // living room
    win(bottom, 150, 'sliding', 150),             // dining
    win(bottom, 650, 'sliding', 120),             // kitchen
    win(bottom, 875, 'sliding', 100),             // laundry
  ];

  const fur = [
    furniture('bed_queen', 95, 140, 90),
    furniture('wardrobe', 330, 100, 90),
    furniture('toilet', 400, 50),
    furniture('shower', 495, 60),
    furniture('sink_b', 401, 160, 90),
    furniture('bed_queen', 900, 140, 90),
    furniture('wardrobe', 595, 100, 90),
    furniture('fridge', 45, 395),
    furniture('stove', 40, 465),
    furniture('sink_k', 32, 535, 90),
    furniture('counter', 195, 470),
    furniture('dining_table', 200, 600),
    furniture('sofa', 520, 520),
    furniture('washer_dryer', 960, 395),
    furniture('sink_k', 880, 381),
  ];

  const floor = nameRooms(makeFloor(walls, doors, windows, fur), [
    [185, 175, 'bedroom'], [460, 175, 'bathroom'], [775, 175, 'bedroom'], [375, 525, 'livingRoom'], [875, 525, 'laundryRoom'],
  ]);
  return makeProject('Brazilian Country House', floor);
}

export const brazilianTemplates: HouseTemplate[] = [
  {
    name: 'Brazilian Starter Home',
    description: '2 bedrooms, bathroom, living room with kitchen',
    icon: '🏠',
    area: '~48m²',
    tags: ['house', 'small', 'brazil'],
    create: createStarterHome,
  },
  {
    name: 'Brazilian Family Home',
    description: '3 bedrooms (1 en-suite), 2 bathrooms, open kitchen, laundry area',
    icon: '🏡',
    area: '~99m²',
    tags: ['house', 'family', 'brazil'],
    create: createFamilyHome,
  },
  {
    name: 'Brazilian Country House',
    description: '2 bedrooms, bathroom, open kitchen, laundry area, wide glass front door',
    icon: '🌳',
    area: '~70m²',
    tags: ['house', 'country', 'brazil'],
    create: createCountryHouse,
  },
];
