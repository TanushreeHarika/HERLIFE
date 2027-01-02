export type SafetyZoneMode = 'live' | 'quiet' | 'isolated';
export type SafetyZoneStatus = 'active' | 'quiet' | 'isolated' | 'unavailable';
export type SafetyZoneSource = 'live' | 'live-google' | 'live-osm' | 'demo' | 'unavailable';

export interface HeatmapPoint {
  lat: number;
  lng: number;
  weight: number;
}

export interface NearbyPlaceItem {
  name: string;
  category: string;
  distanceMeters: number;
  lat: number;
  lng: number;
}

export interface SafetyZoneResponse {
  score: number | null;
  status: SafetyZoneStatus;
  reasons: string[];
  heatmapPoints: HeatmapPoint[];
  nearbyPlaces?: NearbyPlaceItem[];
  mode: SafetyZoneMode;
  source: SafetyZoneSource;
  radiusMeters: number;
  openPlacesCount: number;
  totalPlacesCount: number;
  trafficRatio: number | null;
  updatedAt: string;
}

export const SAFETY_ZONE_RADIUS_METERS = 500;

export const DEFAULT_COORDS = {
  lat: 17.3447,
  lng: 78.722,
};

const OVERPASS_ENDPOINTS = [
  'https://overpass-api.de/api/interpreter',
  'https://overpass.kumi.systems/api/interpreter',
];

const ESSENTIAL_AMENITIES = new Set([
  'police',
  'hospital',
  'clinic',
  'doctors',
  'pharmacy',
  'fuel',
  'bus_station',
]);

const ESSENTIAL_SHOPS = new Set(['convenience', 'supermarket', 'chemist', 'department_store']);

const MAJOR_HIGHWAYS = new Set(['motorway', 'trunk', 'primary', 'secondary', 'tertiary']);

function metersToLatOffset(meters: number): number {
  return meters / 111_320;
}

function metersToLngOffset(meters: number, lat: number): number {
  const cosLat = Math.max(0.15, Math.cos((lat * Math.PI) / 180));
  return meters / (111_320 * cosLat);
}

export function classifySafetyScore(score: number): 'active' | 'quiet' | 'isolated' {
  if (score >= 60) return 'active';
  if (score >= 30) return 'quiet';
  return 'isolated';
}

export function haversineDistanceMeters(
  a: { lat: number; lng: number },
  b: { lat: number; lng: number },
): number {
  const R = 6_371_000;
  const dLat = ((b.lat - a.lat) * Math.PI) / 180;
  const dLng = ((b.lng - a.lng) * Math.PI) / 180;
  const lat1 = (a.lat * Math.PI) / 180;
  const lat2 = (b.lat * Math.PI) / 180;
  const sinDLat = Math.sin(dLat / 2);
  const sinDLng = Math.sin(dLng / 2);
  const h = sinDLat * sinDLat + Math.cos(lat1) * Math.cos(lat2) * sinDLng * sinDLng;
  return 2 * R * Math.atan2(Math.sqrt(h), Math.sqrt(1 - h));
}

function formatCategoryLabel(raw: string): string {
  return raw
    .replace(/_/g, ' ')
    .replace(/\b\w/g, c => c.toUpperCase());
}

/**
 * Generates deterministic DEMO data only when the user explicitly selects
 * Demo Mode ("Quiet" or "Isolated"). Never fabricates fake live venue counts.
 */
export function buildDemoSafetyZone(
  lat: number,
  lng: number,
  mode: 'quiet' | 'isolated',
): SafetyZoneResponse {
  const updatedAt = new Date().toISOString();

  if (mode === 'isolated') {
    const offsets = [
      { dLat: 310, dLng: -260, w: 0.24 },
      { dLat: -280, dLng: 290, w: 0.18 },
      { dLat: 190, dLng: 340, w: 0.14 },
    ];
    return {
      score: 16,
      status: 'isolated',
      reasons: [
        'Simulated demo: very few open places within 500m',
        'Simulated demo: minimal road activity nearby',
        'Simulated demo: no active transit hubs in range',
      ],
      heatmapPoints: offsets.map(o => ({
        lat: lat + metersToLatOffset(o.dLat),
        lng: lng + metersToLngOffset(o.dLng, lat),
        weight: o.w,
      })),
      nearbyPlaces: [],
      mode,
      source: 'demo',
      radiusMeters: SAFETY_ZONE_RADIUS_METERS,
      openPlacesCount: 0,
      totalPlacesCount: 0,
      trafficRatio: null,
      updatedAt,
    };
  }

  const offsets = [
    { dLat: 120, dLng: 95, w: 0.48 },
    { dLat: -165, dLng: -110, w: 0.42 },
    { dLat: 240, dLng: -175, w: 0.36 },
    { dLat: -95, dLng: 245, w: 0.39 },
    { dLat: 45, dLng: -290, w: 0.32 },
  ];
  return {
    score: 43,
    status: 'quiet',
    reasons: [
      'Simulated demo: limited open venues within 500m',
      'Simulated demo: light road activity nearby',
      'Stay on well-lit main streets if walking alone',
    ],
    heatmapPoints: offsets.map(o => ({
      lat: lat + metersToLatOffset(o.dLat),
      lng: lng + metersToLngOffset(o.dLng, lat),
      weight: o.w,
    })),
    nearbyPlaces: [],
    mode,
    source: 'demo',
    radiusMeters: SAFETY_ZONE_RADIUS_METERS,
    openPlacesCount: 0,
    totalPlacesCount: 0,
    trafficRatio: null,
    updatedAt,
  };
}

/**
 * Honest unavailable state when live data providers cannot be reached.
 * Does NOT fabricate fake safety scores or fake venue counts.
 */
export function buildUnavailableSafetyZone(
  mode: SafetyZoneMode,
  reason = 'Live venue data could not be loaded. Check your connection and tap Refresh.',
): SafetyZoneResponse {
  return {
    score: null,
    status: 'unavailable',
    reasons: [
      reason,
      'No safety score is shown instead of guessing your surroundings.',
    ],
    heatmapPoints: [],
    nearbyPlaces: [],
    mode,
    source: 'unavailable',
    radiusMeters: SAFETY_ZONE_RADIUS_METERS,
    openPlacesCount: 0,
    totalPlacesCount: 0,
    trafficRatio: null,
    updatedAt: new Date().toISOString(),
  };
}

interface OverpassElement {
  type: 'node' | 'way' | 'relation';
  id: number;
  lat?: number;
  lon?: number;
  center?: { lat: number; lon: number };
  tags?: Record<string, string>;
}

interface OverpassResponse {
  elements?: OverpassElement[];
}

/**
 * Fetches REAL nearby venues, transit stops, and road segments within 500m
 * from OpenStreetMap's public Overpass API (no API key required).
 */
export async function fetchOverpassSafetyZone(
  lat: number,
  lng: number,
  signal?: AbortSignal,
): Promise<SafetyZoneResponse> {
  const r = SAFETY_ZONE_RADIUS_METERS;
  const query = `
[out:json][timeout:10];
(
  node["amenity"~"^(restaurant|cafe|fast_food|bar|pub|pharmacy|hospital|clinic|doctors|police|bank|atm|fuel|bus_station|marketplace|community_centre|library|school|college|university)$"](around:${r},${lat},${lng});
  way["amenity"~"^(restaurant|cafe|fast_food|bar|pub|pharmacy|hospital|clinic|doctors|police|bank|atm|fuel|bus_station|marketplace|community_centre|library|school|college|university)$"](around:${r},${lat},${lng});
  node["shop"](around:${r},${lat},${lng});
  way["shop"](around:${r},${lat},${lng});
  node["highway"="bus_stop"](around:${r},${lat},${lng});
  node["public_transport"~"^(platform|stop_position|station)$"](around:${r},${lat},${lng});
  node["railway"~"^(station|halt|subway_entrance)$"](around:${r},${lat},${lng});
  way["highway"~"^(motorway|trunk|primary|secondary|tertiary|unclassified|residential)$"](around:${r},${lat},${lng});
);
out center tags 120;
`.trim();

  let payload: OverpassResponse | null = null;
  let lastError: unknown = null;

  for (const endpoint of OVERPASS_ENDPOINTS) {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 9000);
    const onParentAbort = () => controller.abort();
    signal?.addEventListener('abort', onParentAbort);

    try {
      const res = await fetch(endpoint, {
        method: 'POST',
        headers: { 'Content-Type': 'application/x-www-form-urlencoded;charset=UTF-8' },
        body: `data=${encodeURIComponent(query)}`,
        signal: controller.signal,
      });
      if (!res.ok) {
        lastError = new Error(`Overpass HTTP ${res.status}`);
        continue;
      }
      payload = (await res.json()) as OverpassResponse;
      break;
    } catch (err) {
      if (signal?.aborted) throw err;
      lastError = err;
    } finally {
      clearTimeout(timer);
      signal?.removeEventListener('abort', onParentAbort);
    }
  }

  if (!payload || !Array.isArray(payload.elements)) {
    throw lastError instanceof Error ? lastError : new Error('Overpass API unavailable');
  }

  const heatmapPoints: HeatmapPoint[] = [];
  const nearbyPlaces: NearbyPlaceItem[] = [];
  const seenKeys = new Set<string>();

  let venueCount = 0;
  let essentialCount = 0;
  let majorRoadCount = 0;
  let localRoadCount = 0;

  for (const el of payload.elements) {
    const tags = el.tags ?? {};
    const ptLat = el.lat ?? el.center?.lat;
    const ptLng = el.lon ?? el.center?.lon;
    if (typeof ptLat !== 'number' || typeof ptLng !== 'number') continue;

    // Road segments act as a real road connectivity / activity proxy
    if (el.type === 'way' && tags.highway && !tags.amenity && !tags.shop) {
      if (MAJOR_HIGHWAYS.has(tags.highway)) {
        majorRoadCount += 1;
        heatmapPoints.push({ lat: ptLat, lng: ptLng, weight: 0.55 });
      } else {
        localRoadCount += 1;
        if (localRoadCount <= 8) {
          heatmapPoints.push({ lat: ptLat, lng: ptLng, weight: 0.3 });
        }
      }
      continue;
    }

    const rawCategory =
      tags.amenity ||
      tags.shop ||
      (tags.highway === 'bus_stop' ? 'bus_stop' : '') ||
      tags.public_transport ||
      tags.railway ||
      '';

    if (!rawCategory) continue;

    // Deduplicate same-name or nearly identical coords
    const nameKey = `${(tags.name || rawCategory).toLowerCase()}-${ptLat.toFixed(4)}-${ptLng.toFixed(4)}`;
    if (seenKeys.has(nameKey)) continue;
    seenKeys.add(nameKey);

    venueCount += 1;

    const isEssential =
      ESSENTIAL_AMENITIES.has(tags.amenity ?? '') ||
      ESSENTIAL_SHOPS.has(tags.shop ?? '') ||
      tags.highway === 'bus_stop' ||
      Boolean(tags.public_transport) ||
      Boolean(tags.railway);

    if (isEssential) essentialCount += 1;

    const weight = isEssential ? 0.9 : 0.7;
    heatmapPoints.push({ lat: ptLat, lng: ptLng, weight });

    const dist = Math.round(haversineDistanceMeters({ lat, lng }, { lat: ptLat, lng: ptLng }));
    nearbyPlaces.push({
      name: tags.name || formatCategoryLabel(rawCategory),
      category: formatCategoryLabel(rawCategory),
      distanceMeters: dist,
      lat: ptLat,
      lng: ptLng,
    });
  }

  nearbyPlaces.sort((a, b) => a.distanceMeters - b.distanceMeters);

  // Honest scoring strictly from actual mapped venues + road segments in 500m
  const venueScore = Math.min(50, venueCount * 6.5);
  const essentialBonus = Math.min(15, essentialCount * 5);
  const roadScore = Math.min(35, majorRoadCount * 8 + localRoadCount * 3);
  const score = Math.max(0, Math.min(100, Math.round(venueScore + essentialBonus + roadScore)));
  const status = classifySafetyScore(score);

  const totalRoads = majorRoadCount + localRoadCount;
  const reasons: string[] = [];

  if (venueCount === 0) {
    reasons.push(`No mapped shops, cafes, or amenities found within ${r}m (OpenStreetMap)`);
  } else {
    reasons.push(
      `${venueCount} real mapped venue${venueCount === 1 ? '' : 's'} found within ${r}m (OpenStreetMap)`,
    );
  }

  if (essentialCount > 0) {
    reasons.push(
      `${essentialCount} essential or transit point${essentialCount === 1 ? '' : 's'} nearby (hospital, police, pharmacy, shop, or stop)`,
    );
  }

  if (totalRoads === 0) {
    reasons.push(`No mapped roads detected within ${r}m`);
  } else if (majorRoadCount > 0) {
    reasons.push(
      `${totalRoads} road segment${totalRoads === 1 ? '' : 's'} mapped (${majorRoadCount} main road${majorRoadCount === 1 ? '' : 's'})`,
    );
  } else {
    reasons.push(`${totalRoads} local/residential road segment${totalRoads === 1 ? '' : 's'} mapped within ${r}m`);
  }

  reasons.push('Live open/closed hours & real-time traffic require Google Maps API keys.');

  return {
    score,
    status,
    reasons,
    heatmapPoints,
    nearbyPlaces: nearbyPlaces.slice(0, 6),
    mode: 'live',
    source: 'live-osm',
    radiusMeters: r,
    openPlacesCount: 0,
    totalPlacesCount: venueCount,
    trafficRatio: null,
    updatedAt: new Date().toISOString(),
  };
}
