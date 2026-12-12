/**
 * Accurate geographic boundary polygon of India (mainland + island contours)
 * in [longitude, latitude] decimal degrees, used both to extrude the solid
 * Three.js 3D relief geometry and as a lightweight SVG fallback on low-power devices.
 */

export const INDIA_MAINLAND_COORDS: ReadonlyArray<readonly [number, number]> = [
  // Western Gujarat coast -> Gulf of Kutch -> Rajasthan -> Punjab
  [68.98, 22.85],
  [68.45, 23.22],
  [68.18, 23.72],
  [68.82, 24.08],
  [70.35, 24.48],
  [71.15, 24.68],
  [70.92, 25.45],
  [69.62, 26.82],
  [70.38, 27.95],
  [71.85, 28.42],
  [73.25, 29.88],
  [74.02, 30.88],
  [74.52, 31.82],
  [75.15, 32.55],
  // Jammu & Kashmir & Ladakh crown
  [73.92, 33.42],
  [73.76, 34.45],
  [74.38, 35.48],
  [75.42, 36.68],
  [76.85, 36.98],
  [77.88, 35.62],
  [78.92, 34.92],
  [79.68, 33.45],
  [78.82, 32.42],
  // Himachal, Uttarakhand, Nepal-adjacent border arc
  [78.42, 31.38],
  [79.95, 30.88],
  [80.98, 29.95],
  [80.12, 28.88],
  [81.35, 27.92],
  [83.12, 27.48],
  [84.95, 27.18],
  [87.98, 26.68],
  // Sikkim notch
  [88.08, 27.85],
  [88.88, 27.92],
  [88.95, 26.95],
  // Bhutan-adjacent northern Assam -> Arunachal Pradesh
  [89.85, 26.78],
  [91.95, 26.85],
  [92.05, 27.75],
  [93.62, 28.58],
  [95.48, 29.22],
  [97.35, 28.18],
  [96.75, 27.22],
  // Nagaland -> Manipur -> Mizoram -> Tripura -> Meghalaya
  [95.25, 26.55],
  [94.75, 24.75],
  [93.92, 23.62],
  [93.15, 22.02],
  [92.62, 22.75],
  [92.18, 23.85],
  [91.22, 23.22],
  [91.42, 24.48],
  [92.42, 24.95],
  [90.02, 25.25],
  [89.85, 26.05],
  [88.62, 25.35],
  [88.25, 24.15],
  [88.95, 22.42],
  // Sundarbans -> Odisha -> Andhra Pradesh -> Tamil Nadu (East Coast)
  [88.12, 21.65],
  [87.05, 21.48],
  [86.95, 20.42],
  [85.82, 19.82],
  [84.62, 18.85],
  [83.35, 17.68],
  [82.28, 16.72],
  [81.08, 15.82],
  [80.12, 14.92],
  [80.32, 13.08],
  [79.88, 11.75],
  [79.88, 10.28],
  [79.15, 9.28],
  [78.18, 8.72],
  // Southern tip Kanyakumari
  [77.55, 8.08],
  // Kerala -> Karnataka -> Goa -> Maharashtra (West Coast)
  [76.82, 8.62],
  [76.22, 9.95],
  [75.55, 11.45],
  [74.85, 12.88],
  [74.42, 14.48],
  [73.78, 15.52],
  [73.25, 16.98],
  [72.82, 19.05],
  [72.78, 20.55],
  // Gulf of Khambhat & Kathiawar (Saurashtra) Peninsula -> Gulf of Kutch
  [72.62, 21.92],
  [72.18, 21.65],
  [70.95, 20.72],
  [69.58, 21.65],
  [69.05, 22.35],
  [70.18, 22.92],
  [69.72, 22.98],
];

export const ANDAMAN_ISLANDS_COORDS: ReadonlyArray<readonly [number, number]> = [
  [92.65, 13.52],
  [93.02, 13.12],
  [92.88, 11.65],
  [92.55, 10.75],
  [92.35, 11.95],
];

export interface IndiaConnectivityNode {
  id: string;
  code: string;
  cityLabel: string;
  regionTag: string;
  lon: number;
  lat: number;
  topologyRole: string;
  architectureNote: string;
}

export interface IndiaConnectivityRoute {
  id: string;
  from: string;
  to: string;
}

/**
 * Illustrative national technology & cloud topology nodes inside India.
 * Clearly presented as an illustrative engineering architecture visualization,
 * not physical office claims.
 */
export const INDIA_ILLUSTRATIVE_NODES: readonly IndiaConnectivityNode[] = [
  {
    id: 'del',
    code: 'IN-N1',
    cityLabel: 'Northern Cloud Zone (NCR)',
    regionTag: 'NORTHERN GOVERNANCE CORRIDOR',
    lon: 77.21,
    lat: 28.61,
    topologyRole: 'High-Throughput Enterprise Core & Identity Plane',
    architectureNote: 'Illustrative northern relay demonstrating resilient multi-AZ control traffic.',
  },
  {
    id: 'mum',
    code: 'IN-W1',
    cityLabel: 'Western Gateway (Mumbai)',
    regionTag: 'SUBSEA FIBER & FINTECH EDGE',
    lon: 72.88,
    lat: 19.08,
    topologyRole: 'Low-Latency Financial Ingestion & International Peering',
    architectureNote: 'Illustrative coastal interconnect routing international traffic cleanly inland.',
  },
  {
    id: 'blr',
    code: 'IN-S1',
    cityLabel: 'Deccan Compute Core (Bengaluru)',
    regionTag: 'APPLIED AI & PLATFORM MESH',
    lon: 77.59,
    lat: 12.97,
    topologyRole: 'Domain-Tuned AI Inference & Core Engineering Telemetry',
    architectureNote: 'Illustrative southern platform hub coordinating semantic retrieval pipelines.',
  },
  {
    id: 'hyd',
    code: 'IN-C1',
    cityLabel: 'Central Data Ring (Hyderabad)',
    regionTag: 'DISTRIBUTED STORAGE FABRIC',
    lon: 78.49,
    lat: 17.38,
    topologyRole: 'Active-Active State Replication & Disaster Failover',
    architectureNote: 'Illustrative central quorum ensuring zero-downtime regional continuity.',
  },
  {
    id: 'che',
    code: 'IN-SE1',
    cityLabel: 'Coromandel Edge (Chennai)',
    regionTag: 'EASTERN GATEWAY RELAY',
    lon: 80.27,
    lat: 13.08,
    topologyRole: 'Edge Security Perimeter & Maritime Backbone',
    architectureNote: 'Illustrative southeastern transit node completing the peninsular triangle.',
  },
  {
    id: 'kol',
    code: 'IN-E1',
    cityLabel: 'Eastern Industrial Node (Kolkata)',
    regionTag: 'EASTERN TELEMETRY ZONE',
    lon: 88.36,
    lat: 22.57,
    topologyRole: 'Regional Observability Collector & Event Stream Router',
    architectureNote: 'Illustrative eastern node extending real-time telemetry across eastern grids.',
  },
];

export const INDIA_ILLUSTRATIVE_ROUTES: readonly IndiaConnectivityRoute[] = [
  { id: 'del-mum', from: 'del', to: 'mum' },
  { id: 'del-hyd', from: 'del', to: 'hyd' },
  { id: 'del-kol', from: 'del', to: 'kol' },
  { id: 'mum-hyd', from: 'mum', to: 'hyd' },
  { id: 'mum-blr', from: 'mum', to: 'blr' },
  { id: 'hyd-blr', from: 'hyd', to: 'blr' },
  { id: 'hyd-che', from: 'hyd', to: 'che' },
  { id: 'blr-che', from: 'blr', to: 'che' },
  { id: 'kol-hyd', from: 'kol', to: 'hyd' },
  { id: 'kol-che', from: 'kol', to: 'che' },
];

export const NEW_DELHI_COORDS = {
  latitude: 28.6139,
  longitude: 77.2090,
  label: 'NEW DELHI, INDIA',
} as const;

export const INDIA_PROJECTION = {
  centerLon: 82.0,
  centerLat: 22.5,
  cosLat: Math.cos((22.5 * Math.PI) / 180),
  scale: 0.145,
};

export function projectIndiaLonLat(lon: number, lat: number): { x: number; y: number } {
  const x = (lon - INDIA_PROJECTION.centerLon) * INDIA_PROJECTION.cosLat * INDIA_PROJECTION.scale;
  const y = (lat - INDIA_PROJECTION.centerLat) * INDIA_PROJECTION.scale;
  return { x, y };
}
