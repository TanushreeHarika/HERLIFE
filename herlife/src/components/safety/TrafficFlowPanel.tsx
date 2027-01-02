import { useState, useEffect, useRef, useCallback } from 'react';
import { Car, Clock, Gauge, Info, RefreshCw, ShieldAlert } from 'lucide-react';
import {
  DEFAULT_TRAFFIC_DISCLAIMER,
  fetchTomTomTraffic,
  formatTravelTime,
  type TomTomTrafficData,
  type TrafficBand,
} from '@/features/safety/services/tomtomTraffic';
import { haversineDistanceMeters } from '@/features/safety/services/safetyZone';

interface TrafficFlowPanelProps {
  coords: { lat: number; lng: number };
}

const BAND_STYLES: Record<
  TrafficBand,
  {
    badge: string;
    bar: string;
    accent: string;
  }
> = {
  slow: {
    badge: 'bg-amber-50 text-amber-800 border-amber-200',
    bar: 'bg-amber-500',
    accent: 'text-amber-700',
  },
  moderate: {
    badge: 'bg-petal-blush/70 text-deep-rose border-pale-pink/70',
    bar: 'bg-vivid-peony',
    accent: 'text-deep-rose',
  },
  free_flowing: {
    badge: 'bg-white/90 text-dark-peony border-petal-blush',
    bar: 'bg-wine-rose',
    accent: 'text-dark-peony',
  },
  closed: {
    badge: 'bg-rose-50 text-emergency border-emergency/30',
    bar: 'bg-emergency',
    accent: 'text-emergency',
  },
  unavailable: {
    badge: 'bg-petal-blush/45 text-muted-mauve border-petal-blush',
    bar: 'bg-muted-mauve/40',
    accent: 'text-muted-mauve',
  },
};

const MIN_TRAFFIC_REFETCH_METERS = 100;

export function TrafficFlowPanel({ coords }: TrafficFlowPanelProps) {
  const [data, setData] = useState<TomTomTrafficData | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  const lastFetchedRef = useRef<{ lat: number; lng: number } | null>(null);
  const abortRef = useRef<AbortController | null>(null);

  const loadTraffic = useCallback(async (target: { lat: number; lng: number }, force = false) => {
    abortRef.current?.abort();
    const controller = new AbortController();
    abortRef.current = controller;

    setLoading(true);
    setError(null);
    lastFetchedRef.current = target;

    try {
      const result = await fetchTomTomTraffic(target.lat, target.lng, {
        signal: controller.signal,
        forceRefresh: force,
      });
      if (!controller.signal.aborted) {
        setData(result);
      }
    } catch (err) {
      if (err instanceof DOMException && err.name === 'AbortError') return;
      if (!controller.signal.aborted) {
        setError(err instanceof Error ? err.message : 'Unable to load road traffic flow.');
      }
    } finally {
      if (!controller.signal.aborted) {
        setLoading(false);
      }
    }
  }, []);

  useEffect(() => {
    const prev = lastFetchedRef.current;
    if (!prev || haversineDistanceMeters(prev, coords) >= MIN_TRAFFIC_REFETCH_METERS) {
      void loadTraffic(coords);
    }
    return () => {
      abortRef.current?.abort();
    };
  }, [coords, loadTraffic]);

  const band: TrafficBand = data?.band ?? 'unavailable';
  const style = BAND_STYLES[band];
  const confidencePct =
    data?.confidence !== null && data?.confidence !== undefined
      ? `${Math.round(data.confidence <= 1 ? data.confidence * 100 : data.confidence)}%`
      : '—';

  return (
    <section
      aria-label="Road traffic flow indicator"
      className="border-t border-petal-blush/40 pt-3.5 flex flex-col gap-3"
    >
      {/* Header row */}
      <div className="flex items-center justify-between gap-2">
        <div className="flex items-center gap-2 min-w-0 flex-wrap">
          <span className="w-6 h-6 rounded-lg bg-petal-blush/70 flex items-center justify-center flex-shrink-0">
            <Car size={13} className="text-deep-rose" />
          </span>
          <span className="font-heading font-700 text-xs text-dark-peony">
            Road Traffic Flow
          </span>
          <span className="px-2 py-0.5 rounded-pill bg-petal-white/90 border border-petal-blush/60 font-body text-[9px] font-semibold uppercase tracking-wider text-muted-mauve">
            {data ? (data.cached ? 'TomTom · Cached' : 'TomTom · Live') : 'TomTom'}
          </span>
        </div>
        <button
          type="button"
          onClick={() => void loadTraffic(coords, true)}
          disabled={loading}
          className="w-8 h-8 rounded-full border border-petal-blush bg-white/95 shadow-sm flex items-center justify-center text-deep-rose hover:bg-petal-blush/40 active:scale-95 transition-all disabled:opacity-50 flex-shrink-0"
          aria-label="Refresh road traffic flow"
          title="Refresh road traffic flow"
        >
          <RefreshCw size={13} className={loading ? 'animate-spin' : ''} />
        </button>
      </div>

      {/* Error state */}
      {error && !loading && (
        <div className="p-3 rounded-card-sm bg-petal-white/80 border border-petal-blush/60 flex items-start gap-2">
          <Info size={14} className="text-muted-mauve flex-shrink-0 mt-0.5" />
          <div className="min-w-0 flex-1">
            <p className="font-body text-xs text-dark-peony leading-relaxed">{error}</p>
            <p className="font-body text-[10px] text-muted-mauve mt-0.5">
              Traffic data is an optional road-flow signal and does not affect your SOS or venue scan.
            </p>
          </div>
        </div>
      )}

      {/* Loading skeleton */}
      {loading && !data && (
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-2" aria-label="Loading traffic flow">
          {[0, 1, 2, 3].map(i => (
            <div key={i} className="h-14 rounded-xl bg-petal-blush/35 animate-pulse" />
          ))}
        </div>
      )}

      {/* Traffic intelligence data */}
      {data && (
        <div className="flex flex-col gap-2.5">
          {/* Ratio + classification bar */}
          <div className="p-3 rounded-card-sm bg-petal-white/75 border border-petal-blush/55 flex flex-col gap-2">
            <div className="flex items-center justify-between gap-2 flex-wrap">
              <span
                className={`inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-pill border text-[11px] font-body font-semibold ${style.badge}`}
              >
                {data.roadClosure === true && <ShieldAlert size={11} />}
                {data.classification}
              </span>
              <span className={`font-heading font-800 text-sm tabular-nums ${style.accent}`}>
                {data.trafficRatio !== null ? `${data.trafficRatio.toFixed(0)}%` : '—'}
                <span className="font-body font-medium text-[10px] text-muted-mauve ml-1">
                  of free-flow
                </span>
              </span>
            </div>

            <div className="h-2 rounded-full bg-petal-blush/55 overflow-hidden">
              <div
                className={`h-full rounded-full transition-all duration-500 ${style.bar}`}
                style={{ width: `${data.trafficRatio !== null ? Math.max(4, Math.min(100, data.trafficRatio)) : 0}%` }}
              />
            </div>

            <div className="flex items-center justify-between text-[9px] font-body text-muted-mauve">
              <span>0–40% Slower</span>
              <span>40–70% Moderate</span>
              <span>70–100% Free-flow</span>
            </div>
          </div>

          {/* Metrics grid (2x2 on phone, 4x1 on MacBook/tablet) */}
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
            <div className="p-2.5 rounded-xl bg-petal-white/75 border border-petal-blush/50">
              <div className="flex items-center gap-1 text-[10px] font-body text-muted-mauve">
                <Gauge size={10} />
                Current
              </div>
              <p className="font-heading font-700 text-sm text-dark-peony mt-0.5 tabular-nums">
                {data.currentSpeed !== null ? `${data.currentSpeed} km/h` : '—'}
              </p>
            </div>

            <div className="p-2.5 rounded-xl bg-petal-white/75 border border-petal-blush/50">
              <div className="flex items-center gap-1 text-[10px] font-body text-muted-mauve">
                <Gauge size={10} />
                Free-flow
              </div>
              <p className="font-heading font-700 text-sm text-dark-peony mt-0.5 tabular-nums">
                {data.freeFlowSpeed !== null ? `${data.freeFlowSpeed} km/h` : '—'}
              </p>
            </div>

            <div className="p-2.5 rounded-xl bg-petal-white/75 border border-petal-blush/50">
              <div className="flex items-center gap-1 text-[10px] font-body text-muted-mauve">
                <Clock size={10} />
                Travel time
              </div>
              <p className="font-heading font-700 text-sm text-dark-peony mt-0.5 tabular-nums">
                {formatTravelTime(data.currentTravelTime)}
                <span className="font-body text-[10px] font-normal text-muted-mauve">
                  {' '}
                  / {formatTravelTime(data.freeFlowTravelTime)}
                </span>
              </p>
            </div>

            <div className="p-2.5 rounded-xl bg-petal-white/75 border border-petal-blush/50">
              <div className="flex items-center gap-1 text-[10px] font-body text-muted-mauve">
                Confidence
              </div>
              <p className="font-heading font-700 text-sm text-dark-peony mt-0.5 tabular-nums">
                {confidencePct}
                <span
                  className={`ml-1.5 text-[10px] font-body font-semibold ${
                    data.roadClosure === true ? 'text-emergency' : 'text-muted-mauve'
                  }`}
                >
                  {data.roadClosure === true ? 'Closed' : data.roadClosure === false ? 'Open' : ''}
                </span>
              </p>
            </div>
          </div>

          {/* Context note */}
          <p className="font-body text-[11px] text-dark-peony/80 leading-relaxed">
            {data.contextNote}
          </p>
        </div>
      )}

      {/* Explicit non-safety disclaimer */}
      <div className="p-2.5 rounded-xl bg-petal-blush/35 border border-petal-blush/50 flex items-start gap-2">
        <Info size={12} className="text-deep-rose flex-shrink-0 mt-0.5" />
        <p className="font-body text-[10px] text-muted-mauve leading-relaxed">
          {data?.disclaimer || DEFAULT_TRAFFIC_DISCLAIMER}
        </p>
      </div>
    </section>
  );
}
