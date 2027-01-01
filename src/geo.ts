/** Projection shared by the map baker (scripts/bake-map.ts) and the 3D board. */
export const BOUNDS = { west: 93.6, east: 142.6, north: 9.4, south: -14.4 };
export const UNIT = .385, DEPTH = 1.2;
export const BOARD_W = (BOUNDS.east - BOUNDS.west) * UNIT, BOARD_D = (BOUNDS.north - BOUNDS.south) * UNIT * DEPTH;
export const toBoard = (lon: number, lat: number): [number, number] => [(lon - (BOUNDS.west + BOUNDS.east) / 2) * UNIT, ((BOUNDS.north + BOUNDS.south) / 2 - lat) * UNIT * DEPTH];
/** id 255 = neighbouring country, 0 = open sea, territory n is stored as n+1. */
export const FOREIGN = 255;

/** Flag position and label position per territory, in degrees. Order matches core/map.ts. */
export const PLACES: { flag: [number, number]; label: [number, number] }[] = [
  { flag: [97.3, 3.9], label: [98.0, 7.3] }, { flag: [102.0, .6], label: [104.9, 3.0] }, { flag: [100.5, -.9], label: [97.3, -2.6] }, { flag: [104.0, -3.3], label: [100.3, -6.0] },
  { flag: [107.3, -7.0], label: [105.6, -9.6] }, { flag: [110.2, -7.2], label: [110.2, -10.2] }, { flag: [112.6, -7.7], label: [112.3, -4.9] }, { flag: [117.6, -8.6], label: [116.2, -11.1] },
  { flag: [110.7, .1], label: [109.4, 3.9] }, { flag: [115.4, -.6], label: [118.9, 4.6] }, { flag: [120.1, -3.5], label: [121.4, -7.0] }, { flag: [122.6, .7], label: [123.6, 3.6] },
  { flag: [121.3, -8.7], label: [122.6, -11.9] }, { flag: [129.3, -3.1], label: [130.6, -5.9] }, { flag: [127.75, 1.3], label: [129.5, 4.0] }, { flag: [132.6, -1.3], label: [133.6, 1.7] },
  { flag: [137.2, -3.3], label: [138.9, .5] }, { flag: [139.2, -6.6], label: [136.0, -9.6] },
];
