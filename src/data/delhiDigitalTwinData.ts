/**
 * Geographically grounded GIS dataset for the New Delhi 3D Digital Twin.
 * Projection centered on Central New Delhi (28.5820° N, 77.2200° E)
 * using East = +X and South = +Z (North = -Z).
 */

export const DELHI_ORIGIN = {
  centerLon: 77.22,
  centerLat: 28.582,
  cosLat: Math.cos((28.582 * Math.PI) / 180),
  scale: 36,
};

export function projectDelhiLonLat(lon: number, lat: number): { x: number; z: number } {
  const x = (lon - DELHI_ORIGIN.centerLon) * DELHI_ORIGIN.cosLat * DELHI_ORIGIN.scale;
  const z = -(lat - DELHI_ORIGIN.centerLat) * DELHI_ORIGIN.scale;
  return { x: Number(x.toFixed(3)), z: Number(z.toFixed(3)) };
}

export type DelhiLandmarkId =
  | 'india-gate'
  | 'rashtrapati-bhavan'
  | 'connaught-place'
  | 'lotus-temple'
  | 'qutub-minar';

export interface DelhiLandmark {
  id: DelhiLandmarkId;
  name: string;
  location: string;
  coordinatesLabel: string;
  lon: number;
  lat: number;
  district: string;
  summary: string;
  cameraOffset: [number, number, number];
}

export const DELHI_LANDMARKS: readonly DelhiLandmark[] = [
  {
    id: 'india-gate',
    name: 'INDIA GATE',
    location: 'New Delhi, India',
    coordinatesLabel: '28.6129° N, 77.2295° E',
    lon: 77.2295,
    lat: 28.6129,
    district: 'Kartavya Path · Central Vista',
    summary: 'A prominent national war memorial and ceremonial 42m sandstone arch anchoring the eastern end of Kartavya Path.',
    cameraOffset: [0.65, 1.35, 1.85],
  },
  {
    id: 'rashtrapati-bhavan',
    name: 'RASHTRAPATI BHAVAN',
    location: 'New Delhi, India',
    coordinatesLabel: '28.6143° N, 77.1995° E',
    lon: 77.1995,
    lat: 28.6143,
    district: 'Raisina Hill · Lutyens Core',
    summary: 'Official residence of the President of India crowning Raisina Hill at the western terminus of Kartavya Path.',
    cameraOffset: [-0.75, 1.4, 1.95],
  },
  {
    id: 'connaught-place',
    name: 'CONNAUGHT PLACE',
    location: 'New Delhi, India',
    coordinatesLabel: '28.6315° N, 77.2167° E',
    lon: 77.2167,
    lat: 28.6315,
    district: 'Rajiv Chowk · Commercial Hub',
    summary: 'Historic concentric Georgian colonnade and central commercial, transit, and financial interchange of New Delhi.',
    cameraOffset: [0.5, 1.5, 1.9],
  },
  {
    id: 'lotus-temple',
    name: 'LOTUS TEMPLE',
    location: 'New Delhi, India',
    coordinatesLabel: '28.5535° N, 77.2588° E',
    lon: 77.2588,
    lat: 28.5535,
    district: 'Kalkaji · South-East Delhi',
    summary: 'Iconic 27-petal expressionist marble House of Worship set amidst landscaped gardens near Nehru Place.',
    cameraOffset: [0.65, 1.3, 1.85],
  },
  {
    id: 'qutub-minar',
    name: 'QUTUB MINAR',
    location: 'New Delhi, India',
    coordinatesLabel: '28.5245° N, 77.1855° E',
    lon: 77.1855,
    lat: 28.5245,
    district: 'Mehrauli · South Delhi',
    summary: 'UNESCO World Heritage 72.5m fluted victory tower and surrounding historic stone complex in southern New Delhi.',
    cameraOffset: [-0.65, 1.45, 1.95],
  },
];

export interface DelhiNetworkPath {
  id: string;
  label: string;
  kind: 'road' | 'metro';
  points: ReadonlyArray<readonly [number, number]>;
}

/**
 * Major geographical roads and verified Delhi Metro transit corridors in [lon, lat].
 */
export const DELHI_NETWORK_PATHS: readonly DelhiNetworkPath[] = [
  {
    id: 'kartavya-path',
    label: 'Kartavya Path (Central Vista Axis)',
    kind: 'road',
    points: [
      [77.1995, 28.6143],
      [77.2090, 28.6139],
      [77.2190, 28.6134],
      [77.2295, 28.6129],
      [77.2375, 28.6124],
    ],
  },
  {
    id: 'janpath-corridor',
    label: 'Janpath Axis',
    kind: 'road',
    points: [
      [77.2167, 28.6315],
      [77.2185, 28.6225],
      [77.2195, 28.6134],
      [77.2188, 28.6010],
    ],
  },
  {
    id: 'barakhamba-ring',
    label: 'Connaught–Mandi House Corridor',
    kind: 'road',
    points: [
      [77.2167, 28.6315],
      [77.2265, 28.6295],
      [77.2345, 28.6255],
      [77.2375, 28.6124],
    ],
  },
  {
    id: 'aurobindo-mehrauli',
    label: 'Aurobindo–Mehrauli Corridor',
    kind: 'road',
    points: [
      [77.2140, 28.6005],
      [77.2085, 28.5780],
      [77.2025, 28.5540],
      [77.1930, 28.5360],
      [77.1855, 28.5245],
    ],
  },
  {
    id: 'ring-road-south',
    label: 'Ring Road South Arc',
    kind: 'road',
    points: [
      [77.1695, 28.5910],
      [77.1845, 28.5735],
      [77.2095, 28.5675],
      [77.2385, 28.5685],
      [77.2588, 28.5535],
      [77.2690, 28.5720],
    ],
  },
  {
    id: 'mathura-road',
    label: 'Mathura Road Eastern Corridor',
    kind: 'road',
    points: [
      [77.2415, 28.6345],
      [77.2395, 28.6140],
      [77.2470, 28.5890],
      [77.2565, 28.5690],
      [77.2665, 28.5415],
    ],
  },
  {
    id: 'metro-yellow-line',
    label: 'Delhi Metro Yellow Line Corridor',
    kind: 'metro',
    points: [
      [77.2215, 28.6510],
      [77.2167, 28.6315],
      [77.2115, 28.6152],
      [77.2110, 28.5965],
      [77.2070, 28.5675],
      [77.2055, 28.5435],
      [77.1855, 28.5245],
    ],
  },
  {
    id: 'metro-violet-line',
    label: 'Delhi Metro Violet Line Corridor',
    kind: 'metro',
    points: [
      [77.2360, 28.6425],
      [77.2342, 28.6256],
      [77.2275, 28.6042],
      [77.2390, 28.5820],
      [77.2450, 28.5665],
      [77.2588, 28.5505],
    ],
  },
];

/**
 * Approximated Yamuna River channel along eastern New Delhi in [lon, lat].
 */
export const YAMUNA_RIVER_COORDS: ReadonlyArray<readonly [number, number]> = [
  [77.248, 28.672],
  [77.252, 28.652],
  [77.259, 28.632],
  [77.267, 28.612],
  [77.274, 28.592],
  [77.282, 28.572],
  [77.289, 28.550],
  [77.295, 28.528],
];

export interface UrbanDistrictFootprint {
  x: number;
  z: number;
  w: number;
  d: number;
  h: number;
  rotY: number;
  tone: 'mid' | 'deep';
}

/**
 * Deterministically builds grounded architectural city blocks aligned along
 * real New Delhi sectors while keeping Kartavya Path vista and landmark plazas open.
 */
export function generateDelhiUrbanFootprints(compact: boolean): UrbanDistrictFootprint[] {
  const blocks: UrbanDistrictFootprint[] = [];
  const landmarkCenters = DELHI_LANDMARKS.map((l) => projectDelhiLonLat(l.lon, l.lat));

  const isClearOfCivicCorridors = (x: number, z: number): boolean => {
    // Preserve Kartavya Path grand vista corridor (-0.75..+0.42 in X, -1.28..-0.98 in Z)
    if (x > -0.78 && x < 0.45 && z > -1.3 && z < -0.96) return false;
    // Keep eastern Yamuna floodplain clear of buildings
    if (x > 1.38) return false;
    // Keep immediate landmark plazas clear
    for (const c of landmarkCenters) {
      if (Math.hypot(x - c.x, z - c.z) < 0.34) return false;
    }
    return true;
  };

  // Deterministic pseudo-random helper for repeatable architectural heights
  const hash = (seed: number): number => {
    const s = Math.sin(seed * 127.1 + 311.7) * 43758.5453123;
    return s - Math.floor(s);
  };

  // 1. Connaught Place radial Georgian blocks (ring around 28.6315° N, 77.2167° E)
  const cp = projectDelhiLonLat(77.2167, 28.6315);
  const cpSpokes = compact ? 10 : 14;
  for (let i = 0; i < cpSpokes; i++) {
    const angle = (i / cpSpokes) * Math.PI * 2;
    const r = 0.24;
    blocks.push({
      x: Number((cp.x + Math.cos(angle) * r).toFixed(3)),
      z: Number((cp.z + Math.sin(angle) * r).toFixed(3)),
      w: 0.085,
      d: 0.065,
      h: 0.14 + (i % 2) * 0.03,
      rotY: -angle,
      tone: 'mid',
    });
  }

  // 2. Named Urban District Grids (Lon/Lat centers -> realistic height profiles)
  const sectors: Array<{
    name: string;
    lon: number;
    lat: number;
    cols: number;
    rows: number;
    step: number;
    minH: number;
    maxH: number;
  }> = [
    // Barakhamba / KG Marg commercial high-rise cluster east of CP
    { name: 'barakhamba', lon: 77.2245, lat: 28.6275, cols: 4, rows: 3, step: 0.13, minH: 0.18, maxH: 0.42 },
    // Old Delhi / Paharganj dense northern urban fabric
    { name: 'old-delhi', lon: 77.216, lat: 28.652, cols: 6, rows: 3, step: 0.14, minH: 0.08, maxH: 0.2 },
    // ITO / Mandi House institutional enclave
    { name: 'ito', lon: 77.239, lat: 28.624, cols: 4, rows: 4, step: 0.14, minH: 0.14, maxH: 0.34 },
    // Lutyens Ministry & South Extension low/mid-density zone
    { name: 'lutyens-south', lon: 77.204, lat: 28.591, cols: 5, rows: 4, step: 0.16, minH: 0.09, maxH: 0.22 },
    // Chanakyapuri / Moti Bagh diplomatic sector
    { name: 'chanakyapuri', lon: 77.186, lat: 28.587, cols: 4, rows: 4, step: 0.16, minH: 0.08, maxH: 0.18 },
    // AIIMS / Hauz Khas / South Delhi commercial grid
    { name: 'hauz-khas', lon: 77.209, lat: 28.556, cols: 5, rows: 4, step: 0.15, minH: 0.1, maxH: 0.26 },
    // Nehru Place / Okhla tech & commercial cluster near Lotus Temple
    { name: 'nehru-place', lon: 77.251, lat: 28.549, cols: 4, rows: 4, step: 0.13, minH: 0.16, maxH: 0.38 },
    // Saket / Mehrauli border near Qutub Minar
    { name: 'saket', lon: 77.206, lat: 28.526, cols: 4, rows: 3, step: 0.15, minH: 0.12, maxH: 0.28 },
  ];

  let seedIdx = 1;
  sectors.forEach((sec) => {
    const center = projectDelhiLonLat(sec.lon, sec.lat);
    const colStride = compact ? Math.max(2, Math.ceil(sec.cols * 0.7)) : sec.cols;
    const rowStride = compact ? Math.max(2, Math.ceil(sec.rows * 0.7)) : sec.rows;

    for (let c = 0; c < colStride; c++) {
      for (let r = 0; r < rowStride; r++) {
        seedIdx++;
        const jitterX = (hash(seedIdx) - 0.5) * 0.04;
        const jitterZ = (hash(seedIdx + 19) - 0.5) * 0.04;
        const bx = center.x + (c - (colStride - 1) / 2) * sec.step + jitterX;
        const bz = center.z + (r - (rowStride - 1) / 2) * sec.step + jitterZ;

        if (!isClearOfCivicCorridors(bx, bz)) continue;

        const hRand = hash(seedIdx + 41);
        const w = 0.065 + hash(seedIdx + 7) * 0.045;
        const d = 0.065 + hash(seedIdx + 13) * 0.045;
        const h = sec.minH + hRand * (sec.maxH - sec.minH);

        blocks.push({
          x: Number(bx.toFixed(3)),
          z: Number(bz.toFixed(3)),
          w: Number(w.toFixed(3)),
          d: Number(d.toFixed(3)),
          h: Number(h.toFixed(3)),
          rotY: (hash(seedIdx + 29) - 0.5) * 0.12,
          tone: seedIdx % 3 === 0 ? 'deep' : 'mid',
        });
      }
    }
  });

  return blocks;
}
