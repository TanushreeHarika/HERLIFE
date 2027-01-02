export type TrafficBand = 'slow' | 'moderate' | 'free_flowing' | 'closed' | 'unavailable';

export interface TomTomTrafficData {
  currentSpeed: number | null;
  freeFlowSpeed: number | null;
  currentTravelTime: number | null;
  freeFlowTravelTime: number | null;
  confidence: number | null;
  roadClosure: boolean | null;
  trafficRatio: number | null;
  band: TrafficBand;
  classification: string;
  contextNote: string;
  disclaimer: string;
  cached: boolean;
  cacheAgeSeconds: number;
  updatedAt: string;
}

export const DEFAULT_TRAFFIC_DISCLAIMER =
  'Traffic congestion is not pedestrian density or guaranteed safety. Do not judge a road as safe or unsafe based only on vehicle speed.';

const CLIENT_CACHE_TTL_MS = 90_000;
const clientCache = new Map<string, { expiresAt: number; data: TomTomTrafficData }>();

function clientCacheKey(lat: number, lng: number): string {
  return `${lat.toFixed(3)},${lng.toFixed(3)}`;
}

export function classifyTrafficRatio(
  currentSpeed: number | null,
  freeFlowSpeed: number | null,
  roadClosure: boolean | null,
): {
  trafficRatio: number | null;
  band: TrafficBand;
  classification: string;
} {
  if (roadClosure === true) {
    const ratio =
      currentSpeed !== null && freeFlowSpeed !== null && freeFlowSpeed > 0 && currentSpeed >= 0
        ? Math.max(0, Math.min(100, Number(((currentSpeed / freeFlowSpeed) * 100).toFixed(1))))
        : 0;
    return {
      trafficRatio: ratio,
      band: 'closed',
      classification: 'Road closure reported',
    };
  }

  if (
    currentSpeed === null ||
    freeFlowSpeed === null ||
    freeFlowSpeed <= 0 ||
    currentSpeed < 0 ||
    !Number.isFinite(currentSpeed) ||
    !Number.isFinite(freeFlowSpeed)
  ) {
    return {
      trafficRatio: null,
      band: 'unavailable',
      classification: 'Traffic ratio unavailable',
    };
  }

  const ratio = Math.max(0, Math.min(100, Number(((currentSpeed / freeFlowSpeed) * 100).toFixed(1))));

  if (ratio < 40) {
    return {
      trafficRatio: ratio,
      band: 'slow',
      classification: 'Significantly slower than normal',
    };
  }
  if (ratio < 70) {
    return {
      trafficRatio: ratio,
      band: 'moderate',
      classification: 'Moderate congestion',
    };
  }
  return {
    trafficRatio: ratio,
    band: 'free_flowing',
    classification: 'Relatively free-flowing traffic',
  };
}

export function formatTravelTime(seconds: number | null): string {
  if (seconds === null || !Number.isFinite(seconds) || seconds < 0) return '—';
  if (seconds < 60) return `${Math.round(seconds)}s`;
  const mins = Math.floor(seconds / 60);
  const secs = Math.round(seconds % 60);
  return secs > 0 ? `${mins}m ${secs}s` : `${mins}m`;
}

export function clearTrafficClientCache(): void {
  clientCache.clear();
}

/**
 * Fetches TomTom Traffic Flow data from our secure server endpoint (/api/traffic).
 * The frontend NEVER receives or sends the TOMTOM_API_KEY.
 */
export async function fetchTomTomTraffic(
  lat: number,
  lng: number,
  options?: { signal?: AbortSignal; forceRefresh?: boolean },
): Promise<TomTomTrafficData> {
  if (
    !Number.isFinite(lat) ||
    !Number.isFinite(lng) ||
    lat < -90 ||
    lat > 90 ||
    lng < -180 ||
    lng > 180
  ) {
    throw new Error('Invalid coordinates provided for traffic lookup.');
  }

  const ck = clientCacheKey(lat, lng);
  const now = Date.now();
  if (!options?.forceRefresh) {
    const cached = clientCache.get(ck);
    if (cached && cached.expiresAt > now) {
      return { ...cached.data, cached: true };
    }
  }

  const params = new URLSearchParams({
    lat: lat.toFixed(6),
    lng: lng.toFixed(6),
  });

  const res = await fetch(`/api/traffic?${params.toString()}`, {
    method: 'GET',
    headers: { Accept: 'application/json' },
    signal: options?.signal,
  });

  const contentType = res.headers.get('content-type') || '';
  if (!contentType.includes('application/json')) {
    throw new Error('Traffic API endpoint is unavailable in this environment.');
  }

  const json = (await res.json()) as TomTomTrafficData & { error?: string };
  if (!res.ok) {
    throw new Error(json.error || `Traffic request failed (${res.status}).`);
  }

  clientCache.set(ck, { expiresAt: now + CLIENT_CACHE_TTL_MS, data: json });
  return json;
}
