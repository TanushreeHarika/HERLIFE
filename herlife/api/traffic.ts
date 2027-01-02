/**
 * Shared TomTom Traffic Flow API Handler + Vercel Serverless Endpoint
 *
 * Route: GET /api/traffic?lat=<lat>&lng=<lng>
 *        POST /api/traffic  { lat: number, lng: number }
 *
 * Security:
 * - Reads TOMTOM_API_KEY strictly on the server side (never sent to frontend,
 *   never logged, never included in error messages).
 * - Uses in-memory rounded-coordinate caching (~110m grid, 90s TTL) to avoid
 *   unnecessary TomTom API requests.
 * - Uses a 6s AbortController timeout.
 *
 * Note on Safety:
 * Traffic speed/congestion is NOT pedestrian density and must never be used
 * alone to label a road "safe" or "unsafe".
 */

export type TrafficBand = 'slow' | 'moderate' | 'free_flowing' | 'closed' | 'unavailable';

export interface TrafficFlowPayload {
  currentSpeed: number | null;
  freeFlowSpeed: number | null;
  currentTravelTime: number | null;
  freeFlowTravelTime: number | null;
  confidence: number | null;
  roadClosure: boolean | null;
  trafficRatio: number | null; // (currentSpeed / freeFlowSpeed) * 100
  band: TrafficBand;
  classification: string;
  contextNote: string;
  disclaimer: string;
  cached: boolean;
  cacheAgeSeconds: number;
  updatedAt: string;
}

export interface TrafficHandlerResult {
  status: number;
  body: TrafficFlowPayload | { error: string };
  cacheControl: string;
}

interface TomTomFlowSegmentData {
  currentSpeed?: unknown;
  freeFlowSpeed?: unknown;
  currentTravelTime?: unknown;
  freeFlowTravelTime?: unknown;
  confidence?: unknown;
  roadClosure?: unknown;
}

interface TomTomApiResponse {
  flowSegmentData?: TomTomFlowSegmentData;
}

interface CacheEntry {
  expiresAt: number;
  storedAt: number;
  payload: TrafficFlowPayload;
}

const TOMTOM_ENDPOINT = 'https://api.tomtom.com/traffic/services/4/flowSegmentData/absolute/10/json';
const CACHE_TTL_MS = 90_000; // 90 seconds
const MAX_CACHE_ENTRIES = 200;
const FETCH_TIMEOUT_MS = 6_000;

export const TRAFFIC_DISCLAIMER =
  'Traffic congestion is not pedestrian density or guaranteed safety. Do not judge a road as safe or unsafe based only on vehicle speed.';

const cache = new Map<string, CacheEntry>();

function toFiniteNumber(value: unknown): number | null {
  if (typeof value !== 'number' || !Number.isFinite(value)) return null;
  return value;
}

function getServerEnv(key: string): string | undefined {
  const proc = (globalThis as { process?: { env?: Record<string, string | undefined> } }).process;
  return proc?.env?.[key];
}

function cacheKey(lat: number, lng: number): string {
  // Round to 3 decimal places (~110m grid) for practical caching
  return `${lat.toFixed(3)},${lng.toFixed(3)}`;
}

function pruneCache(now: number) {
  for (const [k, entry] of cache.entries()) {
    if (entry.expiresAt <= now) cache.delete(k);
  }
  while (cache.size > MAX_CACHE_ENTRIES) {
    const oldestKey = cache.keys().next().value;
    if (oldestKey === undefined) break;
    cache.delete(oldestKey);
  }
}

export function classifyTrafficRatio(
  currentSpeed: number | null,
  freeFlowSpeed: number | null,
  roadClosure: boolean | null,
): {
  trafficRatio: number | null;
  band: TrafficBand;
  classification: string;
  contextNote: string;
} {
  if (roadClosure === true) {
    return {
      trafficRatio: currentSpeed !== null && freeFlowSpeed && freeFlowSpeed > 0
        ? Math.max(0, Math.min(100, Number(((currentSpeed / freeFlowSpeed) * 100).toFixed(1))))
        : 0,
      band: 'closed',
      classification: 'Road closure reported',
      contextNote:
        'A road closure is reported here. Closed segments may have very little vehicle activity or unexpected detours.',
    };
  }

  if (
    currentSpeed === null ||
    freeFlowSpeed === null ||
    freeFlowSpeed <= 0 ||
    currentSpeed < 0
  ) {
    return {
      trafficRatio: null,
      band: 'unavailable',
      classification: 'Traffic ratio unavailable',
      contextNote:
        'Speed data is incomplete for this road segment, so no traffic ratio could be calculated.',
    };
  }

  const rawRatio = (currentSpeed / freeFlowSpeed) * 100;
  const trafficRatio = Math.max(0, Math.min(100, Number(rawRatio.toFixed(1))));

  if (trafficRatio < 40) {
    return {
      trafficRatio,
      band: 'slow',
      classification: 'Significantly slower than normal',
      contextNote:
        'Heavy slowdown or standstill traffic detected. More vehicles are moving slowly nearby, though congestion alone does not guarantee personal safety.',
    };
  }

  if (trafficRatio < 70) {
    return {
      trafficRatio,
      band: 'moderate',
      classification: 'Moderate congestion',
      contextNote:
        'Steady, moderate road flow. Combine this with nearby open venues and lighting rather than relying on traffic alone.',
    };
  }

  return {
    trafficRatio,
    band: 'free_flowing',
    classification: 'Relatively free-flowing traffic',
    contextNote:
      'Roads are flowing near normal speed. Free-flowing corridors often mean fewer stopped vehicles or sparser surrounding activity — stay mindful, especially at night.',
  };
}

export async function handleTrafficRequest(
  rawLat: unknown,
  rawLng: unknown,
  apiKey?: string,
): Promise<TrafficHandlerResult> {
  const lat = typeof rawLat === 'string' && rawLat.trim() === '' ? NaN : Number(rawLat);
  const lng = typeof rawLng === 'string' && rawLng.trim() === '' ? NaN : Number(rawLng);

  if (
    !Number.isFinite(lat) ||
    !Number.isFinite(lng) ||
    lat < -90 ||
    lat > 90 ||
    lng < -180 ||
    lng > 180
  ) {
    return {
      status: 400,
      body: { error: 'Valid latitude (-90 to 90) and longitude (-180 to 180) are required.' },
      cacheControl: 'no-store',
    };
  }

  const key = (apiKey ?? getServerEnv('TOMTOM_API_KEY') ?? '').trim();
  if (!key) {
    return {
      status: 503,
      body: { error: 'TomTom API key is not configured on the server.' },
      cacheControl: 'no-store',
    };
  }

  const now = Date.now();
  const ck = cacheKey(lat, lng);
  const cachedEntry = cache.get(ck);
  if (cachedEntry && cachedEntry.expiresAt > now) {
    const cacheAgeSeconds = Math.max(0, Math.round((now - cachedEntry.storedAt) / 1000));
    return {
      status: 200,
      body: {
        ...cachedEntry.payload,
        cached: true,
        cacheAgeSeconds,
      },
      cacheControl: 'public, max-age=60, s-maxage=90',
    };
  }

  const url = `${TOMTOM_ENDPOINT}?point=${encodeURIComponent(`${lat.toFixed(6)},${lng.toFixed(6)}`)}&key=${encodeURIComponent(key)}`;
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), FETCH_TIMEOUT_MS);

  try {
    const upstream = await fetch(url, {
      method: 'GET',
      headers: { Accept: 'application/json' },
      signal: controller.signal,
    });

    if (upstream.status === 401 || upstream.status === 403) {
      return {
        status: 502,
        body: { error: 'TomTom API key was rejected. Verify TOMTOM_API_KEY in server environment.' },
        cacheControl: 'no-store',
      };
    }

    if (upstream.status === 429) {
      return {
        status: 429,
        body: { error: 'TomTom traffic rate limit reached. Please try again shortly.' },
        cacheControl: 'no-store',
      };
    }

    if (!upstream.ok) {
      return {
        status: 502,
        body: { error: `TomTom Traffic API returned status ${upstream.status}.` },
        cacheControl: 'no-store',
      };
    }

    const raw = (await upstream.json()) as TomTomApiResponse;
    const seg = raw?.flowSegmentData;
    if (!seg || typeof seg !== 'object') {
      return {
        status: 404,
        body: { error: 'No traffic flow segment data available for this location.' },
        cacheControl: 'no-store',
      };
    }

    const currentSpeed = toFiniteNumber(seg.currentSpeed);
    const freeFlowSpeed = toFiniteNumber(seg.freeFlowSpeed);
    const currentTravelTime = toFiniteNumber(seg.currentTravelTime);
    const freeFlowTravelTime = toFiniteNumber(seg.freeFlowTravelTime);
    const confidence = toFiniteNumber(seg.confidence);
    const roadClosure = typeof seg.roadClosure === 'boolean' ? seg.roadClosure : null;

    const classification = classifyTrafficRatio(currentSpeed, freeFlowSpeed, roadClosure);

    const payload: TrafficFlowPayload = {
      currentSpeed,
      freeFlowSpeed,
      currentTravelTime,
      freeFlowTravelTime,
      confidence,
      roadClosure,
      trafficRatio: classification.trafficRatio,
      band: classification.band,
      classification: classification.classification,
      contextNote: classification.contextNote,
      disclaimer: TRAFFIC_DISCLAIMER,
      cached: false,
      cacheAgeSeconds: 0,
      updatedAt: new Date().toISOString(),
    };

    pruneCache(now);
    cache.set(ck, {
      storedAt: now,
      expiresAt: now + CACHE_TTL_MS,
      payload,
    });

    return {
      status: 200,
      body: payload,
      cacheControl: 'public, max-age=60, s-maxage=90',
    };
  } catch (err) {
    if (err instanceof Error && err.name === 'AbortError') {
      return {
        status: 504,
        body: { error: 'TomTom Traffic API request timed out. Please retry.' },
        cacheControl: 'no-store',
      };
    }
    return {
      status: 502,
      body: { error: 'Unable to reach TomTom Traffic API right now.' },
      cacheControl: 'no-store',
    };
  } finally {
    clearTimeout(timer);
  }
}

function toWebResponse(result: TrafficHandlerResult): Response {
  return new Response(JSON.stringify(result.body), {
    status: result.status,
    headers: {
      'Content-Type': 'application/json',
      'Cache-Control': result.cacheControl,
    },
  });
}

export async function GET(request: Request): Promise<Response> {
  const { searchParams } = new URL(request.url);
  const result = await handleTrafficRequest(searchParams.get('lat'), searchParams.get('lng'));
  return toWebResponse(result);
}

export async function POST(request: Request): Promise<Response> {
  let body: { lat?: unknown; lng?: unknown };
  try {
    body = (await request.json()) as { lat?: unknown; lng?: unknown };
  } catch {
    return toWebResponse({
      status: 400,
      body: { error: 'Invalid JSON request body.' },
      cacheControl: 'no-store',
    });
  }
  const result = await handleTrafficRequest(body.lat, body.lng);
  return toWebResponse(result);
}
