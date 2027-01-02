/**
 * Safety Zone API Route
 *
 * Accepts POST JSON: { lat: number, lng: number, mode?: "live" | "quiet" | "isolated" }
 *
 * Uses Web Standard Request/Response so it works with Next.js App Router,
 * Vercel Edge/Serverless runtimes, and Node 18+ HTTP adapters.
 *
 * Priority in `live` mode:
 *   1. Google Places API (New) + Routes API (TRAFFIC_AWARE) when GOOGLE_MAPS_SERVER_KEY is set
 *   2. Real OpenStreetMap Overpass API venues & roads within 500m (zero API key needed)
 *   3. Honest "unavailable" response if all live sources fail (never fabricates reassuring counts)
 */

type SafetyZoneMode = 'live' | 'quiet' | 'isolated';
type SafetyZoneStatus = 'active' | 'quiet' | 'isolated' | 'unavailable';
type SafetyZoneSource = 'live' | 'live-google' | 'live-osm' | 'demo' | 'unavailable';

interface HeatmapPoint {
  lat: number;
  lng: number;
  weight: number;
}

interface NearbyPlaceItem {
  name: string;
  category: string;
  distanceMeters: number;
  lat: number;
  lng: number;
}

interface SafetyZoneResponse {
  score: number | null;
  status: SafetyZoneStatus;
  reasons: string[];
  heatmapPoints: HeatmapPoint[];
  nearbyPlaces: NearbyPlaceItem[];
  mode: SafetyZoneMode;
  source: SafetyZoneSource;
  radiusMeters: number;
  openPlacesCount: number;
  totalPlacesCount: number;
  trafficRatio: number | null;
  updatedAt: string;
}

interface NearbyPlace {
  id?: string;
  displayName?: { text?: string };
  location?: { latitude?: number; longitude?: number };
  types?: string[];
  currentOpeningHours?: { openNow?: boolean };
  businessStatus?: string;
}

interface PlacesNearbyResult {
  places?: NearbyPlace[];
}

interface RoutesComputeResult {
  routes?: Array<{
    duration?: string;
    staticDuration?: string;
    distanceMeters?: number;
  }>;
}

interface OverpassElement {
  type: 'node' | 'way' | 'relation';
  lat?: number;
  lon?: number;
  center?: { lat: number; lon: number };
  tags?: Record<string, string>;
}

const RADIUS_METERS = 500;
const FETCH_TIMEOUT_MS = 6000;

const ESSENTIAL_TYPES = new Set([
  'police',
  'hospital',
  'pharmacy',
  'transit_station',
  'subway_station',
  'bus_station',
  'train_station',
  'gas_station',
  'convenience_store',
]);

const MAJOR_HIGHWAYS = new Set(['motorway', 'trunk', 'primary', 'secondary', 'tertiary']);

function getServerEnv(key: string): string | undefined {
  const proc = (globalThis as { process?: { env?: Record<string, string | undefined> } }).process;
  return proc?.env?.[key];
}

function classifyScore(score: number): 'active' | 'quiet' | 'isolated' {
  if (score >= 60) return 'active';
  if (score >= 30) return 'quiet';
  return 'isolated';
}

function metersToLatOffset(meters: number): number {
  return meters / 111_320;
}

function metersToLngOffset(meters: number, lat: number): number {
  const cosLat = Math.max(0.15, Math.cos((lat * Math.PI) / 180));
  return meters / (111_320 * cosLat);
}

function haversineMeters(lat1: number, lng1: number, lat2: number, lng2: number): number {
  const R = 6_371_000;
  const dLat = ((lat2 - lat1) * Math.PI) / 180;
  const dLng = ((lng2 - lng1) * Math.PI) / 180;
  const a =
    Math.sin(dLat / 2) * Math.sin(dLat / 2) +
    Math.cos((lat1 * Math.PI) / 180) *
      Math.cos((lat2 * Math.PI) / 180) *
      Math.sin(dLng / 2) *
      Math.sin(dLng / 2);
  return Math.round(2 * R * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a)));
}

function parseDurationSeconds(value?: string): number | null {
  if (!value) return null;
  const match = /^([0-9]+(?:\.[0-9]+)?)s$/.exec(value.trim());
  if (!match) return null;
  const seconds = Number(match[1]);
  return Number.isFinite(seconds) && seconds > 0 ? seconds : null;
}

function formatCategory(raw: string): string {
  return raw.replace(/_/g, ' ').replace(/\b\w/g, c => c.toUpperCase());
}

function buildDemoResponse(lat: number, lng: number, mode: 'quiet' | 'isolated'): SafetyZoneResponse {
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
      radiusMeters: RADIUS_METERS,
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
    radiusMeters: RADIUS_METERS,
    openPlacesCount: 0,
    totalPlacesCount: 0,
    trafficRatio: null,
    updatedAt,
  };
}

function buildUnavailableResponse(mode: SafetyZoneMode, reason: string): SafetyZoneResponse {
  return {
    score: null,
    status: 'unavailable',
    reasons: [reason, 'No safety score is shown instead of guessing your surroundings.'],
    heatmapPoints: [],
    nearbyPlaces: [],
    mode,
    source: 'unavailable',
    radiusMeters: RADIUS_METERS,
    openPlacesCount: 0,
    totalPlacesCount: 0,
    trafficRatio: null,
    updatedAt: new Date().toISOString(),
  };
}

async function fetchWithTimeout(url: string, init: RequestInit, timeoutMs = FETCH_TIMEOUT_MS): Promise<Response> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    return await fetch(url, { ...init, signal: controller.signal });
  } finally {
    clearTimeout(timer);
  }
}

async function fetchNearbyPlaces(lat: number, lng: number, apiKey: string): Promise<NearbyPlace[]> {
  const res = await fetchWithTimeout('https://places.googleapis.com/v1/places:searchNearby', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      'X-Goog-Api-Key': apiKey,
      'X-Goog-FieldMask':
        'places.id,places.displayName,places.location,places.types,places.currentOpeningHours.openNow,places.businessStatus',
    },
    body: JSON.stringify({
      includedTypes: [
        'restaurant',
        'cafe',
        'bakery',
        'bar',
        'store',
        'supermarket',
        'convenience_store',
        'pharmacy',
        'hospital',
        'police',
        'transit_station',
        'subway_station',
        'bus_station',
        'train_station',
        'bank',
        'atm',
        'gas_station',
        'shopping_mall',
        'gym',
        'lodging',
      ],
      maxResultCount: 20,
      rankPreference: 'POPULARITY',
      locationRestriction: {
        circle: {
          center: { latitude: lat, longitude: lng },
          radius: RADIUS_METERS,
        },
      },
    }),
  });

  if (!res.ok) throw new Error(`Places API error: ${res.status}`);
  const data = (await res.json()) as PlacesNearbyResult;
  return Array.isArray(data.places) ? data.places : [];
}

async function fetchTrafficRatio(lat: number, lng: number, apiKey: string): Promise<number | null> {
  const delta = 0.0022;
  const res = await fetchWithTimeout('https://routes.googleapis.com/directions/v2:computeRoutes', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      'X-Goog-Api-Key': apiKey,
      'X-Goog-FieldMask': 'routes.duration,routes.staticDuration,routes.distanceMeters',
    },
    body: JSON.stringify({
      origin: { location: { latLng: { latitude: lat - delta, longitude: lng - delta } } },
      destination: { location: { latLng: { latitude: lat + delta, longitude: lng + delta } } },
      travelMode: 'DRIVE',
      routingPreference: 'TRAFFIC_AWARE',
      computeAlternativeRoutes: false,
    }),
  });

  if (!res.ok) throw new Error(`Routes API error: ${res.status}`);
  const data = (await res.json()) as RoutesComputeResult;
  const route = data.routes?.[0];
  const duration = parseDurationSeconds(route?.duration);
  const staticDuration = parseDurationSeconds(route?.staticDuration);
  if (!duration || !staticDuration) return null;
  return Number((duration / staticDuration).toFixed(2));
}

async function fetchOverpassLive(lat: number, lng: number): Promise<SafetyZoneResponse> {
  const query = `
[out:json][timeout:10];
(
  node["amenity"~"^(restaurant|cafe|fast_food|bar|pub|pharmacy|hospital|clinic|doctors|police|bank|atm|fuel|bus_station|marketplace|community_centre|library|school|college|university)$"](around:${RADIUS_METERS},${lat},${lng});
  way["amenity"~"^(restaurant|cafe|fast_food|bar|pub|pharmacy|hospital|clinic|doctors|police|bank|atm|fuel|bus_station|marketplace|community_centre|library|school|college|university)$"](around:${RADIUS_METERS},${lat},${lng});
  node["shop"](around:${RADIUS_METERS},${lat},${lng});
  way["shop"](around:${RADIUS_METERS},${lat},${lng});
  node["highway"="bus_stop"](around:${RADIUS_METERS},${lat},${lng});
  node["public_transport"~"^(platform|stop_position|station)$"](around:${RADIUS_METERS},${lat},${lng});
  node["railway"~"^(station|halt|subway_entrance)$"](around:${RADIUS_METERS},${lat},${lng});
  way["highway"~"^(motorway|trunk|primary|secondary|tertiary|unclassified|residential)$"](around:${RADIUS_METERS},${lat},${lng});
);
out center tags 120;
`.trim();

  const res = await fetchWithTimeout(
    'https://overpass-api.de/api/interpreter',
    {
      method: 'POST',
      headers: { 'Content-Type': 'application/x-www-form-urlencoded;charset=UTF-8' },
      body: `data=${encodeURIComponent(query)}`,
    },
    9000,
  );

  if (!res.ok) throw new Error(`Overpass API error: ${res.status}`);
  const data = (await res.json()) as { elements?: OverpassElement[] };
  const elements = Array.isArray(data.elements) ? data.elements : [];

  const heatmapPoints: HeatmapPoint[] = [];
  const nearbyPlaces: NearbyPlaceItem[] = [];
  const seen = new Set<string>();
  let venueCount = 0;
  let essentialCount = 0;
  let majorRoads = 0;
  let localRoads = 0;

  for (const el of elements) {
    const tags = el.tags ?? {};
    const ptLat = el.lat ?? el.center?.lat;
    const ptLng = el.lon ?? el.center?.lon;
    if (typeof ptLat !== 'number' || typeof ptLng !== 'number') continue;

    if (el.type === 'way' && tags.highway && !tags.amenity && !tags.shop) {
      if (MAJOR_HIGHWAYS.has(tags.highway)) {
        majorRoads += 1;
        heatmapPoints.push({ lat: ptLat, lng: ptLng, weight: 0.55 });
      } else {
        localRoads += 1;
        if (localRoads <= 8) heatmapPoints.push({ lat: ptLat, lng: ptLng, weight: 0.3 });
      }
      continue;
    }

    const rawCat =
      tags.amenity ||
      tags.shop ||
      (tags.highway === 'bus_stop' ? 'bus_stop' : '') ||
      tags.public_transport ||
      tags.railway ||
      '';
    if (!rawCat) continue;

    const key = `${(tags.name || rawCat).toLowerCase()}-${ptLat.toFixed(4)}-${ptLng.toFixed(4)}`;
    if (seen.has(key)) continue;
    seen.add(key);

    venueCount += 1;
    const isEssential =
      ['police', 'hospital', 'clinic', 'doctors', 'pharmacy', 'fuel', 'bus_station'].includes(tags.amenity ?? '') ||
      ['convenience', 'supermarket', 'chemist'].includes(tags.shop ?? '') ||
      tags.highway === 'bus_stop' ||
      Boolean(tags.public_transport) ||
      Boolean(tags.railway);
    if (isEssential) essentialCount += 1;

    heatmapPoints.push({ lat: ptLat, lng: ptLng, weight: isEssential ? 0.9 : 0.7 });
    nearbyPlaces.push({
      name: tags.name || formatCategory(rawCat),
      category: formatCategory(rawCat),
      distanceMeters: haversineMeters(lat, lng, ptLat, ptLng),
      lat: ptLat,
      lng: ptLng,
    });
  }

  nearbyPlaces.sort((a, b) => a.distanceMeters - b.distanceMeters);
  const venueScore = Math.min(50, venueCount * 6.5);
  const essentialBonus = Math.min(15, essentialCount * 5);
  const roadScore = Math.min(35, majorRoads * 8 + localRoads * 3);
  const score = Math.max(0, Math.min(100, Math.round(venueScore + essentialBonus + roadScore)));

  const totalRoads = majorRoads + localRoads;
  const reasons: string[] = [
    venueCount === 0
      ? `No mapped shops, cafes, or amenities found within ${RADIUS_METERS}m (OpenStreetMap)`
      : `${venueCount} real mapped venue${venueCount === 1 ? '' : 's'} found within ${RADIUS_METERS}m (OpenStreetMap)`,
    ...(essentialCount > 0 ? [`${essentialCount} essential or transit point${essentialCount === 1 ? '' : 's'} nearby`] : []),
    totalRoads === 0
      ? `No mapped roads detected within ${RADIUS_METERS}m`
      : `${totalRoads} road segment${totalRoads === 1 ? '' : 's'} mapped (${majorRoads} main road${majorRoads === 1 ? '' : 's'})`,
    'Live open/closed hours & real-time traffic require GOOGLE_MAPS_SERVER_KEY.',
  ];

  return {
    score,
    status: classifyScore(score),
    reasons,
    heatmapPoints,
    nearbyPlaces: nearbyPlaces.slice(0, 6),
    mode: 'live',
    source: 'live-osm',
    radiusMeters: RADIUS_METERS,
    openPlacesCount: 0,
    totalPlacesCount: venueCount,
    trafficRatio: null,
    updatedAt: new Date().toISOString(),
  };
}

function jsonResponse(payload: unknown, status = 200): Response {
  return new Response(JSON.stringify(payload), {
    status,
    headers: {
      'Content-Type': 'application/json',
      'Cache-Control': 'no-store',
    },
  });
}

export async function POST(request: Request): Promise<Response> {
  let body: { lat?: unknown; lng?: unknown; mode?: unknown };
  try {
    body = (await request.json()) as { lat?: unknown; lng?: unknown; mode?: unknown };
  } catch {
    return jsonResponse({ error: 'Invalid JSON request body.' }, 400);
  }

  const lat = Number(body.lat);
  const lng = Number(body.lng);
  const rawMode = body.mode;
  const mode: SafetyZoneMode =
    rawMode === 'quiet' || rawMode === 'isolated' || rawMode === 'live' ? rawMode : 'live';

  if (!Number.isFinite(lat) || !Number.isFinite(lng) || lat < -90 || lat > 90 || lng < -180 || lng > 180) {
    return jsonResponse({ error: 'Valid lat (-90..90) and lng (-180..180) coordinates are required.' }, 400);
  }

  if (mode === 'quiet' || mode === 'isolated') {
    return jsonResponse(buildDemoResponse(lat, lng, mode));
  }

  const serverKey = getServerEnv('GOOGLE_MAPS_SERVER_KEY');
  if (serverKey) {
    const [placesSettled, trafficSettled] = await Promise.allSettled([
      fetchNearbyPlaces(lat, lng, serverKey),
      fetchTrafficRatio(lat, lng, serverKey),
    ]);

    const placesOk = placesSettled.status === 'fulfilled';
    const trafficOk = trafficSettled.status === 'fulfilled';

    if (placesOk || trafficOk) {
      const places = placesOk ? placesSettled.value : [];
      const trafficRatio = trafficOk ? trafficSettled.value : null;

      const operationalPlaces = places.filter(p => p.businessStatus !== 'CLOSED_PERMANENTLY');
      const openPlaces = operationalPlaces.filter(p => p.currentOpeningHours?.openNow === true);
      const unknownHoursPlaces = operationalPlaces.filter(p => typeof p.currentOpeningHours?.openNow !== 'boolean');
      const essentialCount = operationalPlaces.filter(p =>
        (p.types ?? []).some(t => ESSENTIAL_TYPES.has(t)),
      ).length;

      const effectiveOpenCount = openPlaces.length + unknownHoursPlaces.length * 0.45;
      const placesComponent = placesOk ? Math.min(58, effectiveOpenCount * 5.2) + Math.min(12, essentialCount * 4) : 35;

      let trafficComponent = 15;
      if (trafficRatio !== null) {
        if (trafficRatio >= 1.45) trafficComponent = 30;
        else if (trafficRatio >= 1.25) trafficComponent = 25;
        else if (trafficRatio >= 1.12) trafficComponent = 20;
        else if (trafficRatio >= 1.03) trafficComponent = 14;
        else trafficComponent = 8;
      }

      const score = Math.max(0, Math.min(100, Math.round(placesComponent + trafficComponent)));
      const status = classifyScore(score);

      const heatmapPoints: HeatmapPoint[] = operationalPlaces
        .filter(p => typeof p.location?.latitude === 'number' && typeof p.location?.longitude === 'number')
        .map(p => {
          const isOpen = p.currentOpeningHours?.openNow === true;
          const isEssential = (p.types ?? []).some(t => ESSENTIAL_TYPES.has(t));
          const weight = Math.min(1, Number(((isOpen ? 0.82 : 0.45) + (isEssential ? 0.16 : 0)).toFixed(2)));
          return { lat: p.location!.latitude!, lng: p.location!.longitude!, weight };
        });

      const nearbyPlaces: NearbyPlaceItem[] = operationalPlaces
        .filter(p => typeof p.location?.latitude === 'number' && typeof p.location?.longitude === 'number')
        .map(p => ({
          name: p.displayName?.text || 'Nearby place',
          category: formatCategory(p.types?.[0] || 'place'),
          distanceMeters: haversineMeters(lat, lng, p.location!.latitude!, p.location!.longitude!),
          lat: p.location!.latitude!,
          lng: p.location!.longitude!,
        }))
        .sort((a, b) => a.distanceMeters - b.distanceMeters)
        .slice(0, 6);

      const reasons: string[] = [];
      if (placesOk) {
        reasons.push(
          openPlaces.length > 0
            ? `${openPlaces.length} open venue${openPlaces.length === 1 ? '' : 's'} detected within ${RADIUS_METERS}m`
            : `${operationalPlaces.length} nearby place${operationalPlaces.length === 1 ? '' : 's'} found within ${RADIUS_METERS}m`,
        );
        if (essentialCount > 0) {
          reasons.push(`${essentialCount} transit or essential service${essentialCount === 1 ? '' : 's'} nearby`);
        }
      }
      if (trafficRatio !== null) {
        reasons.push(`Traffic-aware road activity ratio: ${trafficRatio}x baseline`);
      }

      return jsonResponse({
        score,
        status,
        reasons,
        heatmapPoints,
        nearbyPlaces,
        mode,
        source: 'live-google',
        radiusMeters: RADIUS_METERS,
        openPlacesCount: openPlaces.length,
        totalPlacesCount: operationalPlaces.length,
        trafficRatio,
        updatedAt: new Date().toISOString(),
      } satisfies SafetyZoneResponse);
    }
  }

  // Real OpenStreetMap fallback when Google server key is absent or fails
  try {
    const osmData = await fetchOverpassLive(lat, lng);
    return jsonResponse(osmData);
  } catch {
    return jsonResponse(
      buildUnavailableResponse(
        mode,
        'Could not reach Google Maps or OpenStreetMap right now. Check connection and retry.',
      ),
    );
  }
}
