import { useState, useEffect, useRef, useCallback } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import {
  MapPin,
  AlertTriangle,
  RefreshCw,
  Bell,
  BellOff,
  Share2,
  ShieldAlert,
  Navigation2,
  SlidersHorizontal,
  Activity,
  Satellite,
  Map as MapIcon,
  Plus,
  Minus,
  Crosshair,
} from 'lucide-react';
import { GlassCard } from '@/components/glass/GlassCard';
import { TrafficFlowPanel } from '@/components/safety/TrafficFlowPanel';
import {
  DEFAULT_COORDS,
  SAFETY_ZONE_RADIUS_METERS,
  buildDemoSafetyZone,
  buildUnavailableSafetyZone,
  fetchOverpassSafetyZone,
  haversineDistanceMeters,
  type HeatmapPoint,
  type SafetyZoneMode,
  type SafetyZoneResponse,
  type SafetyZoneStatus,
} from '@/features/safety/services/safetyZone';

// ─── Minimal Google Maps JS API types (no @types/google.maps required) ────────
interface LatLngLiteral {
  lat: number;
  lng: number;
}

interface GoogleMapsLatLng {
  lat(): number;
  lng(): number;
}

interface GoogleMapsPoint {
  x: number;
  y: number;
}

interface GoogleMapsProjection {
  fromLatLngToDivPixel(latLng: GoogleMapsLatLng): GoogleMapsPoint | null;
}

interface GoogleMapsPanes {
  overlayLayer: HTMLElement;
}

interface GoogleMapsMap {
  setCenter(latLng: LatLngLiteral): void;
  panTo(latLng: LatLngLiteral): void;
  setMapTypeId(mapTypeId: string): void;
  setOptions(options: Record<string, unknown>): void;
  getCenter(): GoogleMapsLatLng | undefined;
  getZoom(): number | undefined;
  addListener(eventName: string, handler: () => void): { remove(): void };
}

interface GoogleMapsOverlayViewInstance {
  onAdd(): void;
  draw(): void;
  onRemove(): void;
  setMap(map: GoogleMapsMap | null): void;
  getPanes(): GoogleMapsPanes | null;
  getProjection(): GoogleMapsProjection | null;
}

interface GoogleMapsNamespace {
  maps: {
    Map: new (el: HTMLElement, options: Record<string, unknown>) => GoogleMapsMap;
    LatLng: new (lat: number, lng: number) => GoogleMapsLatLng;
    Circle: new (options: Record<string, unknown>) => {
      setMap(map: GoogleMapsMap | null): void;
      setCenter(center: LatLngLiteral): void;
      setOptions(options: Record<string, unknown>): void;
    };
    Marker: new (options: Record<string, unknown>) => {
      setMap(map: GoogleMapsMap | null): void;
      setPosition(pos: LatLngLiteral): void;
      setOptions(options: Record<string, unknown>): void;
    };
    SymbolPath: { CIRCLE: number };
    OverlayView: new () => GoogleMapsOverlayViewInstance;
    event: { clearInstanceListeners(instance: unknown): void };
  };
}

declare global {
  interface Window {
    google?: GoogleMapsNamespace;
    gm_authFailure?: () => void;
    __herlifeMapsCallback?: () => void;
  }
}

export interface SafetyHeatmapProps {
  onShareLocation?: (coords: LatLngLiteral) => void;
  onTriggerSOS?: () => void;
  pollIntervalMs?: number;
}

const STATUS_STYLES: Record<
  SafetyZoneStatus,
  {
    label: string;
    badgeClass: string;
    dotClass: string;
    strokeColor: string;
    scoreColor: string;
    glowRgb: string;
    secondaryGlowRgb: string;
  }
> = {
  active: {
    label: 'Active Area',
    badgeClass: 'bg-emerald-50 text-emerald-700 border-emerald-200',
    dotClass: 'bg-emerald-500',
    strokeColor: '#16A34A',
    scoreColor: 'text-emerald-700',
    glowRgb: '34, 197, 94',
    secondaryGlowRgb: '234, 179, 8',
  },
  quiet: {
    label: 'Quiet Area',
    badgeClass: 'bg-amber-50 text-amber-800 border-amber-200',
    dotClass: 'bg-amber-500',
    strokeColor: '#D97706',
    scoreColor: 'text-amber-700',
    glowRgb: '245, 158, 11',
    secondaryGlowRgb: '251, 191, 36',
  },
  isolated: {
    label: 'Isolated Area',
    badgeClass: 'bg-rose-50 text-emergency border-emergency/30',
    dotClass: 'bg-emergency',
    strokeColor: '#CC0000',
    scoreColor: 'text-emergency',
    glowRgb: '225, 29, 72',
    secondaryGlowRgb: '204, 0, 0',
  },
  unavailable: {
    label: 'Data Unavailable',
    badgeClass: 'bg-petal-blush/50 text-deep-rose border-petal-blush',
    dotClass: 'bg-muted-mauve',
    strokeColor: '#780830',
    scoreColor: 'text-muted-mauve',
    glowRgb: '177, 117, 165',
    secondaryGlowRgb: '120, 8, 48',
  },
};

const HERLIFE_MAP_STYLE = [
  { elementType: 'geometry', stylers: [{ color: '#fdf5f8' }] },
  { elementType: 'labels.text.fill', stylers: [{ color: '#7a4b60' }] },
  { elementType: 'labels.text.stroke', stylers: [{ color: '#fff8fb' }] },
  { featureType: 'road', elementType: 'geometry', stylers: [{ color: '#ffffff' }] },
  { featureType: 'road', elementType: 'geometry.stroke', stylers: [{ color: '#f3d6e3' }] },
  { featureType: 'road.highway', elementType: 'geometry', stylers: [{ color: '#fbe6ef' }] },
  { featureType: 'water', elementType: 'geometry', stylers: [{ color: '#e6eff8' }] },
  { featureType: 'poi.park', elementType: 'geometry', stylers: [{ color: '#e7f4ea' }] },
  { featureType: 'poi.business', stylers: [{ visibility: 'off' }] },
];

const MAPS_SCRIPT_ID = 'herlife-google-maps-script';
const NOTIFICATION_COOLDOWN_MS = 5 * 60 * 1000;
const MIN_MOVEMENT_METERS = 50;
const TILE_SIZE = 256;

function getMapsClientKey(): string {
  const env = (import.meta as ImportMeta & { env: Record<string, string | undefined> }).env;
  return (env.VITE_GOOGLE_MAPS_KEY || env.NEXT_PUBLIC_GOOGLE_MAPS_KEY || '').trim();
}

let mapsLoadPromise: Promise<GoogleMapsNamespace> | null = null;

function loadGoogleMaps(apiKey: string): Promise<GoogleMapsNamespace> {
  if (window.google?.maps?.OverlayView) return Promise.resolve(window.google);
  if (mapsLoadPromise) return mapsLoadPromise;

  mapsLoadPromise = new Promise((resolve, reject) => {
    const existing = document.getElementById(MAPS_SCRIPT_ID);
    if (existing) {
      existing.addEventListener('load', () => {
        if (window.google?.maps) resolve(window.google);
        else reject(new Error('Google Maps unavailable after script load.'));
      });
      existing.addEventListener('error', () => reject(new Error('Google Maps failed to load.')));
      return;
    }

    window.__herlifeMapsCallback = () => {
      if (window.google?.maps) resolve(window.google);
      else reject(new Error('Google Maps failed to initialize.'));
    };

    const script = document.createElement('script');
    script.id = MAPS_SCRIPT_ID;
    script.async = true;
    script.defer = true;
    script.src = `https://maps.googleapis.com/maps/api/js?key=${encodeURIComponent(apiKey)}&v=weekly&callback=__herlifeMapsCallback`;
    script.onerror = () => {
      mapsLoadPromise = null;
      reject(new Error('Unable to load Google Maps JS API.'));
    };
    document.head.appendChild(script);
  });

  return mapsLoadPromise;
}

// ─── Web Mercator projection helpers for real satellite/OSM tiles ─────────────
function latLngToWorldPx(lat: number, lng: number, zoom: number): { x: number; y: number } {
  const scale = TILE_SIZE * Math.pow(2, zoom);
  const clampedLat = Math.max(-85.0511, Math.min(85.0511, lat));
  const sinLat = Math.sin((clampedLat * Math.PI) / 180);
  const x = ((lng + 180) / 360) * scale;
  const y = (0.5 - Math.log((1 + sinLat) / (1 - sinLat)) / (4 * Math.PI)) * scale;
  return { x, y };
}

function metersToPxAtLat(meters: number, lat: number, zoom: number): number {
  const metersPerPx = (156543.03392 * Math.cos((lat * Math.PI) / 180)) / Math.pow(2, zoom);
  return meters / Math.max(0.01, metersPerPx);
}

function worldPxToLatLng(wx: number, wy: number, zoom: number): LatLngLiteral {
  const scale = TILE_SIZE * Math.pow(2, zoom);
  const lng = (wx / scale) * 360 - 180;
  const n = Math.PI - (2 * Math.PI * wy) / scale;
  const lat = (180 / Math.PI) * Math.atan(0.5 * (Math.exp(n) - Math.exp(-n)));
  return { lat, lng };
}

function drawHeatmapBlob(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  radius: number,
  weight: number,
  status: SafetyZoneStatus,
  isSatellite = false,
) {
  if (status === 'unavailable') return;
  const style = STATUS_STYLES[status];
  const intensity = Math.max(0.22, Math.min(1, weight));
  const boost = isSatellite ? 1.25 : 1;
  const gradient = ctx.createRadialGradient(x, y, 0, x, y, radius);

  if (status === 'active') {
    const outerRgb = weight >= 0.72 ? style.glowRgb : style.secondaryGlowRgb;
    gradient.addColorStop(0, `rgba(${style.glowRgb}, ${Math.min(0.85, 0.52 * intensity * boost)})`);
    gradient.addColorStop(0.45, `rgba(${outerRgb}, ${Math.min(0.6, 0.34 * intensity * boost)})`);
    gradient.addColorStop(1, `rgba(${outerRgb}, 0)`);
  } else if (status === 'quiet') {
    gradient.addColorStop(0, `rgba(${style.glowRgb}, ${Math.min(0.85, 0.5 * intensity * boost)})`);
    gradient.addColorStop(0.55, `rgba(${style.secondaryGlowRgb}, ${Math.min(0.55, 0.28 * intensity * boost)})`);
    gradient.addColorStop(1, `rgba(${style.glowRgb}, 0)`);
  } else {
    gradient.addColorStop(0, `rgba(${style.secondaryGlowRgb}, ${Math.min(0.85, (0.48 + 0.2 * intensity) * boost)})`);
    gradient.addColorStop(0.5, `rgba(${style.glowRgb}, ${Math.min(0.6, 0.34 * intensity * boost)})`);
    gradient.addColorStop(1, `rgba(${style.glowRgb}, 0)`);
  }

  ctx.fillStyle = gradient;
  ctx.beginPath();
  ctx.arc(x, y, radius, 0, Math.PI * 2);
  ctx.fill();
}

// ─── Real Slippy Satellite + OSM Tile Map (zero API key required!) ────────────
function LiveSlippyTileMap({
  userCoords,
  points,
  status,
  mapView,
}: {
  userCoords: LatLngLiteral;
  points: HeatmapPoint[];
  status: SafetyZoneStatus;
  mapView: 'satellite' | 'map';
}) {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const [size, setSize] = useState({ width: 360, height: 320 });
  const [zoom, setZoom] = useState(15);
  const [viewCenter, setViewCenter] = useState<LatLngLiteral>(userCoords);
  const dragRef = useRef<{ startX: number; startY: number; startWorld: { x: number; y: number } } | null>(null);

  // Re-center when user GPS / manual coords change
  useEffect(() => {
    setViewCenter(userCoords);
  }, [userCoords.lat, userCoords.lng]);

  // Measure container responsively (MacBook + phone)
  useEffect(() => {
    const el = containerRef.current;
    if (!el) return;
    const measure = () => {
      setSize({
        width: Math.max(200, Math.floor(el.clientWidth)),
        height: Math.max(200, Math.floor(el.clientHeight)),
      });
    };
    measure();
    const ro = new ResizeObserver(measure);
    ro.observe(el);
    return () => ro.disconnect();
  }, []);

  // Draw real-world georeferenced 500m ring, heatmap blobs, and user marker on canvas overlay
  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    canvas.width = size.width * dpr;
    canvas.height = size.height * dpr;
    canvas.style.width = `${size.width}px`;
    canvas.style.height = `${size.height}px`;

    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.clearRect(0, 0, size.width, size.height);

    const isSat = mapView === 'satellite';
    const viewWorld = latLngToWorldPx(viewCenter.lat, viewCenter.lng, zoom);
    const toScreen = (lat: number, lng: number) => {
      const p = latLngToWorldPx(lat, lng, zoom);
      return {
        x: size.width / 2 + (p.x - viewWorld.x),
        y: size.height / 2 + (p.y - viewWorld.y),
      };
    };

    const userPx = toScreen(userCoords.lat, userCoords.lng);
    const radiusPx = metersToPxAtLat(SAFETY_ZONE_RADIUS_METERS, userCoords.lat, zoom);
    const style = STATUS_STYLES[status];

    // Faint wash inside 500m when isolated
    if (status === 'isolated') {
      const wash = ctx.createRadialGradient(userPx.x, userPx.y, 12, userPx.x, userPx.y, radiusPx);
      wash.addColorStop(0, isSat ? 'rgba(225, 29, 72, 0.25)' : 'rgba(204, 0, 0, 0.14)');
      wash.addColorStop(1, 'rgba(204, 0, 0, 0.04)');
      ctx.fillStyle = wash;
      ctx.beginPath();
      ctx.arc(userPx.x, userPx.y, radiusPx, 0, Math.PI * 2);
      ctx.fill();
    }

    // 500m radius monitoring circle
    ctx.save();
    ctx.setLineDash([6, 5]);
    ctx.strokeStyle = isSat ? '#FFFFFF' : style.strokeColor;
    ctx.globalAlpha = isSat ? 0.85 : 0.65;
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(userPx.x, userPx.y, radiusPx, 0, Math.PI * 2);
    ctx.stroke();
    ctx.restore();

    // Real weighted heatmap blobs anchored to exact lat/lng
    const zoomScale = Math.max(0.55, Math.min(1.6, Math.pow(1.25, zoom - 16)));
    for (const pt of points) {
      const p = toScreen(pt.lat, pt.lng);
      const baseRadius = status === 'isolated' ? 28 : status === 'quiet' ? 36 : 42;
      drawHeatmapBlob(ctx, p.x, p.y, (baseRadius + pt.weight * 24) * zoomScale, pt.weight, status, isSat);
    }

    // Crisp anchor dots for real mapped venues
    for (const pt of points) {
      if (pt.weight < 0.6) continue;
      const p = toScreen(pt.lat, pt.lng);
      ctx.fillStyle = isSat ? '#FFFFFF' : style.strokeColor;
      ctx.globalAlpha = 0.85;
      ctx.beginPath();
      ctx.arc(p.x, p.y, 3.2, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = style.strokeColor;
      ctx.lineWidth = 1.2;
      ctx.stroke();
    }
    ctx.globalAlpha = 1;

    // User location marker
    ctx.fillStyle = isSat ? 'rgba(248, 168, 204, 0.4)' : 'rgba(120, 8, 48, 0.18)';
    ctx.beginPath();
    ctx.arc(userPx.x, userPx.y, 16, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = '#FFFFFF';
    ctx.beginPath();
    ctx.arc(userPx.x, userPx.y, 8.5, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = isSat ? '#D84080' : '#780830';
    ctx.beginPath();
    ctx.arc(userPx.x, userPx.y, 5.5, 0, Math.PI * 2);
    ctx.fill();

    // Scale label below 500m ring
    ctx.font = '600 10px "DM Sans", sans-serif';
    ctx.textAlign = 'center';
    if (isSat) {
      ctx.fillStyle = 'rgba(0, 0, 0, 0.55)';
      ctx.fillRect(userPx.x - 32, userPx.y + radiusPx + 4, 64, 16);
      ctx.fillStyle = '#FFFFFF';
      ctx.fillText('500m zone', userPx.x, userPx.y + radiusPx + 15);
    } else {
      ctx.fillStyle = '#4A0818';
      ctx.fillText('500m zone', userPx.x, userPx.y + radiusPx + 14);
    }
  }, [size, zoom, viewCenter, userCoords, points, status, mapView]);

  // Calculate visible tiles for real Esri World Imagery (Satellite) / OpenStreetMap (Map)
  const worldCenter = latLngToWorldPx(viewCenter.lat, viewCenter.lng, zoom);
  const topLeftX = worldCenter.x - size.width / 2;
  const topLeftY = worldCenter.y - size.height / 2;
  const maxTileIdx = Math.pow(2, zoom) - 1;

  const minTileX = Math.floor(topLeftX / TILE_SIZE);
  const maxTileX = Math.floor((topLeftX + size.width) / TILE_SIZE);
  const minTileY = Math.max(0, Math.floor(topLeftY / TILE_SIZE));
  const maxTileY = Math.min(maxTileIdx, Math.floor((topLeftY + size.height) / TILE_SIZE));

  const tiles: Array<{ key: string; x: number; y: number; left: number; top: number; baseUrl: string; labelUrl?: string }> = [];
  for (let ty = minTileY; ty <= maxTileY; ty++) {
    for (let tx = minTileX; tx <= maxTileX; tx++) {
      const wrappedX = ((tx % (maxTileIdx + 1)) + (maxTileIdx + 1)) % (maxTileIdx + 1);
      const left = tx * TILE_SIZE - topLeftX;
      const top = ty * TILE_SIZE - topLeftY;
      if (mapView === 'satellite') {
        tiles.push({
          key: `sat-${zoom}-${tx}-${ty}`,
          x: wrappedX,
          y: ty,
          left,
          top,
          baseUrl: `https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/${zoom}/${ty}/${wrappedX}`,
          labelUrl: `https://server.arcgisonline.com/ArcGIS/rest/services/Reference/World_Boundaries_and_Places/MapServer/tile/${zoom}/${ty}/${wrappedX}`,
        });
      } else {
        tiles.push({
          key: `osm-${zoom}-${tx}-${ty}`,
          x: wrappedX,
          y: ty,
          left,
          top,
          baseUrl: `https://tile.openstreetmap.org/${zoom}/${wrappedX}/${ty}.png`,
        });
      }
    }
  }

  const handlePointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    if ((e.target as HTMLElement).closest('button')) return;
    e.currentTarget.setPointerCapture(e.pointerId);
    dragRef.current = {
      startX: e.clientX,
      startY: e.clientY,
      startWorld: latLngToWorldPx(viewCenter.lat, viewCenter.lng, zoom),
    };
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!dragRef.current) return;
    const dx = e.clientX - dragRef.current.startX;
    const dy = e.clientY - dragRef.current.startY;
    const nextCenter = worldPxToLatLng(
      dragRef.current.startWorld.x - dx,
      dragRef.current.startWorld.y - dy,
      zoom,
    );
    setViewCenter(nextCenter);
  };

  const handlePointerUp = () => {
    dragRef.current = null;
  };

  return (
    <div
      ref={containerRef}
      onPointerDown={handlePointerDown}
      onPointerMove={handlePointerMove}
      onPointerUp={handlePointerUp}
      onPointerCancel={handlePointerUp}
      className={`relative w-full h-full overflow-hidden select-none cursor-grab active:cursor-grabbing ${
        mapView === 'satellite' ? 'bg-[#1a2b25]' : 'bg-[#f6eef2]'
      }`}
      style={{ touchAction: 'none' }}
      aria-label={mapView === 'satellite' ? 'Interactive satellite safety map' : 'Interactive street safety map'}
    >
      {/* Real imagery tiles */}
      {tiles.map(t => (
        <div key={t.key} className="absolute pointer-events-none" style={{ left: t.left, top: t.top, width: TILE_SIZE, height: TILE_SIZE }}>
          <img
            src={t.baseUrl}
            alt=""
            draggable={false}
            className="w-full h-full block"
            style={{ width: TILE_SIZE, height: TILE_SIZE }}
          />
          {t.labelUrl && (
            <img
              src={t.labelUrl}
              alt=""
              draggable={false}
              className="w-full h-full block absolute inset-0"
              style={{ width: TILE_SIZE, height: TILE_SIZE }}
            />
          )}
        </div>
      ))}

      {/* Heatmap & 500m radius canvas overlay */}
      <canvas ref={canvasRef} className="absolute inset-0 pointer-events-none" />

      {/* Zoom + Recenter controls */}
      <div className="absolute right-2.5 sm:right-3 top-14 flex flex-col gap-1.5 z-10">
        <button
          type="button"
          onClick={() => setZoom(z => Math.min(18, z + 1))}
          className="w-9 h-9 sm:w-10 sm:h-10 rounded-full bg-white/95 backdrop-blur-md border border-petal-blush shadow-md flex items-center justify-center text-deep-rose hover:bg-white active:scale-95 transition-all"
          aria-label="Zoom in"
        >
          <Plus size={16} strokeWidth={2.4} />
        </button>
        <button
          type="button"
          onClick={() => setZoom(z => Math.max(13, z - 1))}
          className="w-9 h-9 sm:w-10 sm:h-10 rounded-full bg-white/95 backdrop-blur-md border border-petal-blush shadow-md flex items-center justify-center text-deep-rose hover:bg-white active:scale-95 transition-all"
          aria-label="Zoom out"
        >
          <Minus size={16} strokeWidth={2.4} />
        </button>
        <button
          type="button"
          onClick={() => {
            setViewCenter(userCoords);
            setZoom(15);
          }}
          className="w-9 h-9 sm:w-10 sm:h-10 rounded-full bg-white/95 backdrop-blur-md border border-petal-blush shadow-md flex items-center justify-center text-deep-rose hover:bg-white active:scale-95 transition-all"
          aria-label="Re-center on my location"
          title="Re-center on my location"
        >
          <Crosshair size={16} strokeWidth={2.2} />
        </button>
      </div>

      {/* Attribution */}
      <div className="absolute bottom-2 right-2 px-2 py-0.5 rounded-full bg-black/65 backdrop-blur-sm text-[9px] font-body font-medium text-white pointer-events-none z-10">
        {mapView === 'satellite' ? '© Esri, Maxar · © OSM' : '© OpenStreetMap'}
      </div>
    </div>
  );
}

// ─── Main Component ───────────────────────────────────────────────────────────
export function SafetyHeatmap({
  onShareLocation,
  onTriggerSOS,
  pollIntervalMs = 60_000,
}: SafetyHeatmapProps) {
  const [coords, setCoords] = useState<LatLngLiteral>(DEFAULT_COORDS);
  const [locationSource, setLocationSource] = useState<'gps' | 'manual' | 'default'>('default');
  const [geoError, setGeoError] = useState<string | null>(null);
  const [showManualInput, setShowManualInput] = useState(false);
  const [latInput, setLatInput] = useState(String(DEFAULT_COORDS.lat));
  const [lngInput, setLngInput] = useState(String(DEFAULT_COORDS.lng));

  const [mode, setMode] = useState<SafetyZoneMode>('live');
  const [mapView, setMapView] = useState<'satellite' | 'map'>('satellite');
  const [zoneData, setZoneData] = useState<SafetyZoneResponse>(() =>
    buildUnavailableSafetyZone('live', 'Fetching real area data around your location...'),
  );
  const [isLoading, setIsLoading] = useState(true);

  const [mapsReady, setMapsReady] = useState(false);
  const [mapsFailed, setMapsFailed] = useState(false);
  const [shareFeedback, setShareFeedback] = useState<string | null>(null);

  const [notifPermission, setNotifPermission] = useState<NotificationPermission | 'unsupported'>(() => {
    if (typeof window === 'undefined' || !('Notification' in window)) return 'unsupported';
    return Notification.permission;
  });

  const mapContainerRef = useRef<HTMLDivElement | null>(null);
  const mapRef = useRef<GoogleMapsMap | null>(null);
  const markerRef = useRef<{ setPosition(p: LatLngLiteral): void; setMap(m: GoogleMapsMap | null): void } | null>(null);
  const circleRef = useRef<{
    setCenter(p: LatLngLiteral): void;
    setOptions(o: Record<string, unknown>): void;
    setMap(m: GoogleMapsMap | null): void;
  } | null>(null);
  const overlayRef = useRef<GoogleMapsOverlayViewInstance | null>(null);
  const zoneRef = useRef<SafetyZoneResponse>(zoneData);
  const coordsRef = useRef<LatLngLiteral>(coords);
  const mapViewRef = useRef<'satellite' | 'map'>(mapView);
  const lastFetchedCoordsRef = useRef<LatLngLiteral | null>(null);
  const lastNotifiedRef = useRef<number>(0);
  const watchIdRef = useRef<number | null>(null);
  const abortRef = useRef<AbortController | null>(null);

  const apiKey = getMapsClientKey();
  const useGoogleMaps = Boolean(apiKey) && !mapsFailed;

  useEffect(() => {
    zoneRef.current = zoneData;
  }, [zoneData]);

  useEffect(() => {
    coordsRef.current = coords;
  }, [coords]);

  useEffect(() => {
    mapViewRef.current = mapView;
  }, [mapView]);

  // ── 1. Geolocation watchPosition with manual fallback ───────────────────────
  const startGeolocation = useCallback(() => {
    if (typeof navigator === 'undefined' || !('geolocation' in navigator)) {
      setGeoError('Geolocation is not supported on this device. Enter coordinates manually below.');
      setShowManualInput(true);
      return;
    }

    if (watchIdRef.current !== null) {
      navigator.geolocation.clearWatch(watchIdRef.current);
      watchIdRef.current = null;
    }

    setGeoError(null);
    watchIdRef.current = navigator.geolocation.watchPosition(
      pos => {
        const next: LatLngLiteral = {
          lat: Number(pos.coords.latitude.toFixed(6)),
          lng: Number(pos.coords.longitude.toFixed(6)),
        };
        setCoords(next);
        setLatInput(String(next.lat));
        setLngInput(String(next.lng));
        setLocationSource('gps');
        setGeoError(null);
      },
      err => {
        if (err.code === err.PERMISSION_DENIED) {
          setGeoError('Location permission denied. Enter your coordinates manually below.');
          setShowManualInput(true);
        } else {
          setGeoError('Could not lock GPS signal right now. Showing last/default coordinates.');
        }
      },
      { enableHighAccuracy: true, maximumAge: 15_000, timeout: 10_000 },
    );
  }, []);

  useEffect(() => {
    startGeolocation();
    return () => {
      if (watchIdRef.current !== null && 'geolocation' in navigator) {
        navigator.geolocation.clearWatch(watchIdRef.current);
      }
    };
  }, [startGeolocation]);

  // ── 2. Fetch real data: /api/safety-zone (Google) -> OpenStreetMap Overpass ─
  const fetchSafetyZone = useCallback(async (target: LatLngLiteral, activeMode: SafetyZoneMode) => {
    abortRef.current?.abort();
    const controller = new AbortController();
    abortRef.current = controller;

    if (activeMode === 'quiet' || activeMode === 'isolated') {
      lastFetchedCoordsRef.current = target;
      setZoneData(buildDemoSafetyZone(target.lat, target.lng, activeMode));
      setIsLoading(false);
      return;
    }

    setIsLoading(true);
    lastFetchedCoordsRef.current = target;

    // 1. Try server route (/api/safety-zone) if deployed with Google Maps Server Key
    try {
      const res = await fetch('/api/safety-zone', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ lat: target.lat, lng: target.lng, mode: 'live' }),
        signal: controller.signal,
      });

      const contentType = res.headers.get('content-type') || '';
      if (res.ok && contentType.includes('application/json')) {
        const data = (await res.json()) as SafetyZoneResponse;
        if (data.source === 'live-google' || data.source === 'live' || data.source === 'live-osm') {
          if (!controller.signal.aborted) {
            setZoneData(data);
            setIsLoading(false);
          }
          return;
        }
      }
    } catch (error) {
      if (error instanceof DOMException && error.name === 'AbortError') return;
    }

    // 2. Fetch REAL nearby venues & roads from OpenStreetMap Overpass API (no API key needed)
    try {
      const osmData = await fetchOverpassSafetyZone(target.lat, target.lng, controller.signal);
      if (!controller.signal.aborted) {
        setZoneData(osmData);
      }
    } catch (error) {
      if (error instanceof DOMException && error.name === 'AbortError') return;
      if (!controller.signal.aborted) {
        setZoneData(
          buildUnavailableSafetyZone(
            'live',
            'Could not reach live map data (OpenStreetMap). Check your internet connection and tap Refresh.',
          ),
        );
      }
    } finally {
      if (!controller.signal.aborted) {
        setIsLoading(false);
      }
    }
  }, []);

  useEffect(() => {
    void fetchSafetyZone(coordsRef.current, mode);
    return () => {
      abortRef.current?.abort();
    };
  }, [mode, fetchSafetyZone]);

  useEffect(() => {
    const prev = lastFetchedCoordsRef.current;
    if (!prev || haversineDistanceMeters(prev, coords) >= MIN_MOVEMENT_METERS) {
      void fetchSafetyZone(coords, mode);
    }
  }, [coords, mode, fetchSafetyZone]);

  useEffect(() => {
    const id = window.setInterval(() => {
      void fetchSafetyZone(coordsRef.current, mode);
    }, pollIntervalMs);
    return () => window.clearInterval(id);
  }, [mode, pollIntervalMs, fetchSafetyZone]);

  // ── 3. Debounced browser notification for isolated area ─────────────────────
  useEffect(() => {
    if (zoneData.status !== 'isolated') return;
    if (typeof window === 'undefined' || !('Notification' in window)) return;
    if (Notification.permission !== 'granted') return;

    const now = Date.now();
    if (now - lastNotifiedRef.current < NOTIFICATION_COOLDOWN_MS) return;

    lastNotifiedRef.current = now;
    try {
      new Notification('HERLIFE Safety Alert: Isolated Area', {
        body: 'Very low nearby activity detected within 500m. Consider sharing your location or staying on well-lit roads.',
        icon: '/icons/icon-192.png',
        tag: 'herlife-isolated-area',
      });
    } catch {
      // Ignore in restricted webviews
    }
  }, [zoneData.status]);

  const handleToggleNotifications = async () => {
    if (typeof window === 'undefined' || !('Notification' in window)) return;
    if (Notification.permission === 'default') {
      const result = await Notification.requestPermission();
      setNotifPermission(result);
    } else {
      setNotifPermission(Notification.permission);
    }
  };

  // ── 4. Optional Google Maps JS API upgrade when VITE_GOOGLE_MAPS_KEY is set ─
  useEffect(() => {
    if (!useGoogleMaps) return;
    let cancelled = false;

    const prevAuthFailure = window.gm_authFailure;
    window.gm_authFailure = () => {
      if (!cancelled) {
        setMapsFailed(true);
        setMapsReady(false);
      }
      prevAuthFailure?.();
    };

    loadGoogleMaps(apiKey)
      .then(() => {
        if (!cancelled) setMapsReady(true);
      })
      .catch(() => {
        if (!cancelled) setMapsFailed(true);
      });

    return () => {
      cancelled = true;
      window.gm_authFailure = prevAuthFailure;
    };
  }, [apiKey, useGoogleMaps]);

  useEffect(() => {
    if (!useGoogleMaps || !mapsReady || !mapContainerRef.current || !window.google?.maps) return;
    const g = window.google;

    if (!mapRef.current) {
      const initialIsSat = mapViewRef.current === 'satellite';
      const map = new g.maps.Map(mapContainerRef.current, {
        center: coordsRef.current,
        zoom: 15,
        mapTypeId: initialIsSat ? 'hybrid' : 'roadmap',
        disableDefaultUI: true,
        zoomControl: true,
        gestureHandling: 'cooperative',
        styles: initialIsSat ? [] : HERLIFE_MAP_STYLE,
      });

      const style = STATUS_STYLES[zoneRef.current.status];

      const circle = new g.maps.Circle({
        map,
        center: coordsRef.current,
        radius: SAFETY_ZONE_RADIUS_METERS,
        strokeColor: initialIsSat ? '#FFFFFF' : style.strokeColor,
        strokeOpacity: initialIsSat ? 0.7 : 0.45,
        strokeWeight: 1.8,
        fillColor: style.strokeColor,
        fillOpacity: 0.08,
        clickable: false,
      });

      const marker = new g.maps.Marker({
        map,
        position: coordsRef.current,
        title: 'Your location',
        icon: {
          path: g.maps.SymbolPath.CIRCLE,
          scale: 8,
          fillColor: '#D84080',
          fillOpacity: 1,
          strokeColor: '#FFFFFF',
          strokeWeight: 3,
        },
        zIndex: 100,
      });

      class CanvasHeatmapOverlay extends g.maps.OverlayView {
        private canvas: HTMLCanvasElement | null = null;

        onAdd() {
          const canvas = document.createElement('canvas');
          canvas.style.position = 'absolute';
          canvas.style.pointerEvents = 'none';
          this.canvas = canvas;
          this.getPanes()?.overlayLayer.appendChild(canvas);
        }

        draw() {
          const canvas = this.canvas;
          const projection = this.getProjection();
          const container = mapContainerRef.current;
          if (!canvas || !projection || !container) return;

          const width = container.clientWidth || 320;
          const height = container.clientHeight || 240;
          const dpr = Math.min(window.devicePixelRatio || 1, 2);

          const anchor = map.getCenter() ?? new g.maps.LatLng(coordsRef.current.lat, coordsRef.current.lng);
          const centerPx = projection.fromLatLngToDivPixel(anchor);
          if (!centerPx) return;

          const left = centerPx.x - width / 2;
          const top = centerPx.y - height / 2;
          canvas.style.left = `${left}px`;
          canvas.style.top = `${top}px`;
          canvas.style.width = `${width}px`;
          canvas.style.height = `${height}px`;
          canvas.width = width * dpr;
          canvas.height = height * dpr;

          const ctx = canvas.getContext('2d');
          if (!ctx) return;
          ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
          ctx.clearRect(0, 0, width, height);

          const currentZone = zoneRef.current;
          const zoom = map.getZoom() ?? 16;
          const zoomScale = Math.max(0.6, Math.min(1.8, Math.pow(1.22, zoom - 15)));
          const isSat = mapViewRef.current === 'satellite';

          for (const pt of currentZone.heatmapPoints) {
            const p = projection.fromLatLngToDivPixel(new g.maps.LatLng(pt.lat, pt.lng));
            if (!p) continue;
            const x = p.x - left;
            const y = p.y - top;
            const baseRadius = currentZone.status === 'isolated' ? 32 : currentZone.status === 'quiet' ? 40 : 48;
            drawHeatmapBlob(ctx, x, y, (baseRadius + pt.weight * 28) * zoomScale, pt.weight, currentZone.status, isSat);
          }
        }

        onRemove() {
          if (this.canvas && this.canvas.parentNode) {
            this.canvas.parentNode.removeChild(this.canvas);
          }
          this.canvas = null;
        }
      }

      const overlay = new CanvasHeatmapOverlay();
      overlay.setMap(map);

      mapRef.current = map;
      circleRef.current = circle;
      markerRef.current = marker;
      overlayRef.current = overlay;
    }

    return () => {
      if (overlayRef.current) {
        overlayRef.current.setMap(null);
        overlayRef.current = null;
      }
      if (circleRef.current) {
        circleRef.current.setMap(null);
        circleRef.current = null;
      }
      if (markerRef.current) {
        markerRef.current.setMap(null);
        markerRef.current = null;
      }
      if (mapRef.current) {
        g.maps.event.clearInstanceListeners(mapRef.current);
        mapRef.current = null;
      }
    };
  }, [useGoogleMaps, mapsReady]);

  useEffect(() => {
    if (!mapRef.current) return;
    const isSat = mapView === 'satellite';
    mapRef.current.setMapTypeId(isSat ? 'hybrid' : 'roadmap');
    mapRef.current.setOptions({ styles: isSat ? [] : HERLIFE_MAP_STYLE });
    circleRef.current?.setOptions({
      strokeColor: isSat ? '#FFFFFF' : STATUS_STYLES[zoneData.status].strokeColor,
      strokeOpacity: isSat ? 0.7 : 0.45,
      fillOpacity: zoneData.status === 'isolated' ? 0.12 : 0.06,
    });
    overlayRef.current?.draw();
  }, [mapView, zoneData.status]);

  useEffect(() => {
    if (!mapRef.current) return;
    mapRef.current.panTo(coords);
    markerRef.current?.setPosition(coords);

    const style = STATUS_STYLES[zoneData.status];
    const isSat = mapView === 'satellite';
    circleRef.current?.setCenter(coords);
    circleRef.current?.setOptions({
      strokeColor: isSat ? '#FFFFFF' : style.strokeColor,
      fillColor: style.strokeColor,
      fillOpacity: zoneData.status === 'isolated' ? 0.12 : 0.06,
    });
    overlayRef.current?.draw();
  }, [coords, zoneData, mapView]);

  const applyManualCoords = (e: React.FormEvent) => {
    e.preventDefault();
    const parsedLat = Number(latInput);
    const parsedLng = Number(lngInput);
    if (
      !Number.isFinite(parsedLat) ||
      !Number.isFinite(parsedLng) ||
      parsedLat < -90 ||
      parsedLat > 90 ||
      parsedLng < -180 ||
      parsedLng > 180
    ) {
      setGeoError('Please enter valid coordinates (Lat: -90 to 90, Lng: -180 to 180).');
      return;
    }
    const next = { lat: Number(parsedLat.toFixed(6)), lng: Number(parsedLng.toFixed(6)) };
    setGeoError(null);
    setLocationSource('manual');
    setCoords(next);
    void fetchSafetyZone(next, mode);
  };

  const handleShareClick = () => {
    onShareLocation?.(coords);
    setShareFeedback('Location link ready to share');
    window.setTimeout(() => setShareFeedback(null), 2600);
  };

  const statusStyle = STATUS_STYLES[zoneData.status];
  const updatedTimeLabel = new Date(zoneData.updatedAt).toLocaleTimeString([], {
    hour: '2-digit',
    minute: '2-digit',
  });

  const sourceLabel =
    zoneData.source === 'live-google' || zoneData.source === 'live'
      ? 'Live · Google'
      : zoneData.source === 'live-osm'
        ? 'Live · OSM'
        : zoneData.source === 'demo'
          ? 'Demo Mode'
          : 'Offline';

  const modeOptions: Array<{ value: SafetyZoneMode; label: string }> = [
    { value: 'live', label: 'Live' },
    { value: 'quiet', label: 'Quiet' },
    { value: 'isolated', label: 'Isolated' },
  ];

  return (
    <GlassCard padding="p-0" className="overflow-hidden">
      {/* Header */}
      <div className="p-4 sm:p-5 flex flex-col gap-3">
        <div className="flex items-start justify-between gap-3">
          <div className="min-w-0">
            <div className="flex items-center gap-2 flex-wrap">
              <Activity size={16} className="text-deep-rose flex-shrink-0" />
              <h2 className="font-heading font-700 text-base text-dark-peony leading-tight">
                Live Area Safety
              </h2>
              <span
                className={`inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-pill border text-[11px] font-body font-semibold ${statusStyle.badgeClass}`}
              >
                <span className={`w-1.5 h-1.5 rounded-full ${statusStyle.dotClass} animate-pulse-soft`} />
                {statusStyle.label}
              </span>
            </div>
            <p className="font-body text-xs text-muted-mauve mt-1">
              Real 500m scan · Updated {updatedTimeLabel}
            </p>
          </div>

          <div className="flex-shrink-0 text-right bg-petal-white/80 border border-petal-blush/50 rounded-2xl px-3 py-1.5">
            <div className={`font-heading font-800 text-lg leading-none ${statusStyle.scoreColor}`}>
              {zoneData.score === null ? '—' : zoneData.score}
              <span className="text-[10px] font-medium text-muted-mauve">/100</span>
            </div>
            <div className="font-body text-[9px] uppercase tracking-wider text-muted-mauve mt-0.5 whitespace-nowrap">
              {sourceLabel}
            </div>
          </div>
        </div>

        {/* Demo Mode Pill Switcher + quick icon actions */}
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2.5">
          <div className="flex items-center gap-1.5 min-w-0">
            <span className="font-body text-[11px] font-medium text-muted-mauve flex-shrink-0">
              Mode:
            </span>
            <div
              role="group"
              aria-label="Safety zone mode"
              className="flex flex-1 sm:flex-initial items-center p-0.5 rounded-pill bg-petal-blush/55 border border-petal-blush/70"
            >
              {modeOptions.map(opt => {
                const active = mode === opt.value;
                return (
                  <button
                    key={opt.value}
                    type="button"
                    onClick={() => setMode(opt.value)}
                    className={`flex-1 sm:flex-initial px-3 py-1 rounded-pill text-[11px] font-body font-semibold transition-all whitespace-nowrap ${
                      active
                        ? opt.value === 'isolated'
                          ? 'bg-emergency text-white shadow-sm'
                          : opt.value === 'quiet'
                            ? 'bg-amber-500 text-white shadow-sm'
                            : 'gradient-peony text-white shadow-sm'
                        : 'text-deep-rose/75 hover:text-deep-rose'
                    }`}
                  >
                    {opt.label}
                  </button>
                );
              })}
            </div>
          </div>

          <div className="flex items-center gap-2 self-end sm:self-auto">
            {notifPermission !== 'unsupported' && (
              <button
                type="button"
                onClick={handleToggleNotifications}
                title={
                  notifPermission === 'granted'
                    ? 'Browser alerts enabled for isolated areas'
                    : 'Enable browser alerts for isolated areas'
                }
                className={`w-9 h-9 rounded-full border flex items-center justify-center shadow-sm transition-all active:scale-95 ${
                  notifPermission === 'granted'
                    ? 'bg-petal-blush border-vivid-peony/40 text-deep-rose'
                    : 'bg-white border-petal-blush text-deep-rose/80 hover:bg-petal-blush/40'
                }`}
                aria-label="Toggle isolated area browser alerts"
              >
                {notifPermission === 'granted' ? <Bell size={15} /> : <BellOff size={15} />}
              </button>
            )}
            <button
              type="button"
              onClick={() => setShowManualInput(prev => !prev)}
              title="Set manual coordinates"
              className={`w-9 h-9 rounded-full border flex items-center justify-center shadow-sm transition-all active:scale-95 ${
                showManualInput
                  ? 'bg-petal-blush border-vivid-peony/40 text-deep-rose'
                  : 'bg-white border-petal-blush text-deep-rose/80 hover:bg-petal-blush/40'
              }`}
              aria-label="Toggle manual coordinates"
            >
              <SlidersHorizontal size={15} />
            </button>
            <button
              type="button"
              onClick={() => void fetchSafetyZone(coords, mode)}
              disabled={isLoading}
              title="Refresh safety zone"
              className="w-9 h-9 rounded-full border bg-white border-petal-blush shadow-sm flex items-center justify-center text-deep-rose hover:bg-petal-blush/40 active:scale-95 transition-all disabled:opacity-50"
              aria-label="Refresh safety zone data"
            >
              <RefreshCw size={15} className={isLoading ? 'animate-spin' : ''} />
            </button>
          </div>
        </div>

        {/* Isolated Area Alert Banner */}
        <AnimatePresence>
          {zoneData.status === 'isolated' && (
            <motion.div
              key="isolated-alert"
              initial={{ opacity: 0, y: -6, scale: 0.98 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              exit={{ opacity: 0, y: -6, scale: 0.98 }}
              transition={{ duration: 0.22 }}
              role="alert"
              className="p-3.5 rounded-card-sm bg-emergency/10 border border-emergency/30 flex flex-col gap-3"
            >
              <div className="flex items-start gap-2.5">
                <div className="w-8 h-8 rounded-full bg-emergency/15 flex items-center justify-center flex-shrink-0 mt-0.5">
                  <AlertTriangle size={16} className="text-emergency" />
                </div>
                <div className="min-w-0 flex-1">
                  <p className="font-heading font-700 text-xs sm:text-sm text-emergency leading-snug">
                    Low-activity area detected
                  </p>
                  <p className="font-body text-xs text-dark-peony/85 mt-0.5 leading-relaxed">
                    Few mapped venues and light road density nearby. Stay on well-lit main roads and consider sharing your live location.
                  </p>
                </div>
              </div>
              <div className="flex flex-col sm:flex-row gap-2">
                <button
                  type="button"
                  onClick={handleShareClick}
                  className="flex-1 inline-flex items-center justify-center gap-1.5 px-3.5 py-2 rounded-pill bg-petal-white border border-emergency/25 text-deep-rose font-body font-semibold text-xs hover:bg-petal-blush/50 transition-colors"
                >
                  <Share2 size={13} />
                  {shareFeedback ? 'Shared!' : 'Share Location'}
                </button>
                <button
                  type="button"
                  onClick={() => onTriggerSOS?.()}
                  className="flex-1 inline-flex items-center justify-center gap-1.5 px-3.5 py-2 rounded-pill bg-emergency text-white font-body font-semibold text-xs hover:opacity-95 transition-opacity"
                >
                  <ShieldAlert size={13} />
                  Open SOS
                </button>
              </div>
            </motion.div>
          )}
        </AnimatePresence>

        {/* Manual coordinates panel */}
        <AnimatePresence>
          {(geoError || showManualInput) && (
            <motion.div
              key="manual-coords"
              initial={{ opacity: 0, height: 0 }}
              animate={{ opacity: 1, height: 'auto' }}
              exit={{ opacity: 0, height: 0 }}
              className="overflow-hidden"
            >
              <form
                onSubmit={applyManualCoords}
                className="p-3 rounded-card-sm bg-petal-white/75 border border-petal-blush/60 flex flex-col gap-2.5"
              >
                {geoError && (
                  <p className="font-body text-[11px] text-rose-berry leading-relaxed">{geoError}</p>
                )}
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                  <label className="flex flex-col gap-1">
                    <span className="font-body text-[10px] font-semibold uppercase tracking-wider text-muted-mauve">
                      Latitude
                    </span>
                    <input
                      type="number"
                      step="any"
                      value={latInput}
                      onChange={e => setLatInput(e.target.value)}
                      className="w-full px-3 py-1.5 rounded-xl border border-petal-blush/70 bg-white/80 text-xs font-body text-dark-peony focus:outline-none focus:ring-2 focus:ring-vivid-peony/30"
                      placeholder="17.3447"
                    />
                  </label>
                  <label className="flex flex-col gap-1">
                    <span className="font-body text-[10px] font-semibold uppercase tracking-wider text-muted-mauve">
                      Longitude
                    </span>
                    <input
                      type="number"
                      step="any"
                      value={lngInput}
                      onChange={e => setLngInput(e.target.value)}
                      className="w-full px-3 py-1.5 rounded-xl border border-petal-blush/70 bg-white/80 text-xs font-body text-dark-peony focus:outline-none focus:ring-2 focus:ring-vivid-peony/30"
                      placeholder="78.7220"
                    />
                  </label>
                </div>
                <div className="flex flex-wrap items-center gap-2">
                  <button
                    type="submit"
                    className="flex-1 sm:flex-initial px-4 py-2 rounded-pill gradient-peony text-white text-xs font-body font-semibold shadow-sm active:scale-95 transition-transform whitespace-nowrap"
                  >
                    Apply Location
                  </button>
                  <button
                    type="button"
                    onClick={startGeolocation}
                    className="flex-1 sm:flex-initial inline-flex items-center justify-center gap-1.5 px-4 py-2 rounded-pill bg-white border border-petal-blush text-deep-rose text-xs font-body font-semibold shadow-sm hover:bg-petal-blush/40 active:scale-95 transition-all whitespace-nowrap"
                  >
                    <Navigation2 size={13} />
                    Retry GPS
                  </button>
                </div>
              </form>
            </motion.div>
          )}
        </AnimatePresence>
      </div>

      {/* Real Satellite / Map Viewport */}
      <div className="relative h-72 sm:h-80 lg:h-[440px] xl:h-[480px] w-full border-y border-petal-blush/50 bg-petal-white overflow-hidden">
        {useGoogleMaps ? (
          <div ref={mapContainerRef} className="w-full h-full" />
        ) : (
          <LiveSlippyTileMap
            userCoords={coords}
            points={zoneData.heatmapPoints}
            status={zoneData.status}
            mapView={mapView}
          />
        )}

        {/* Loading shimmer pill */}
        {isLoading && (
          <div className="absolute top-3 right-3 px-3 py-1.5 rounded-pill bg-white/95 backdrop-blur-md border border-petal-blush shadow-md flex items-center gap-1.5 z-10">
            <span className="w-2 h-2 rounded-full bg-vivid-peony animate-pulse" />
            <span className="font-body text-[11px] font-semibold text-deep-rose">Scanning</span>
          </div>
        )}

        {/* Coordinates chip */}
        <div className="absolute top-3 left-3 max-w-[66%] px-3 py-1.5 rounded-pill bg-white/95 backdrop-blur-md border border-petal-blush shadow-md flex items-center gap-1.5 z-10">
          <MapPin size={12} className="text-deep-rose flex-shrink-0" />
          <span className="font-body text-[11px] font-semibold text-dark-peony truncate">
            {coords.lat.toFixed(4)}, {coords.lng.toFixed(4)} ·{' '}
            {locationSource === 'gps' ? 'GPS' : locationSource === 'manual' ? 'Manual' : 'Default'}
          </span>
        </div>

        {/* Bottom-left Satellite / Map toggle */}
        <div
          role="group"
          aria-label="Map view style"
          className="absolute bottom-3 left-3 inline-flex items-center p-1 rounded-pill bg-white/95 backdrop-blur-md border border-petal-blush shadow-md z-10"
        >
          <button
            type="button"
            onClick={() => setMapView('satellite')}
            className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-pill text-[11px] sm:text-xs font-body font-semibold transition-all active:scale-95 ${
              mapView === 'satellite'
                ? 'gradient-peony text-white shadow-sm'
                : 'text-dark-peony hover:bg-petal-blush/40'
            }`}
          >
            <Satellite size={12} />
            Satellite
          </button>
          <button
            type="button"
            onClick={() => setMapView('map')}
            className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-pill text-[11px] sm:text-xs font-body font-semibold transition-all active:scale-95 ${
              mapView === 'map'
                ? 'gradient-peony text-white shadow-sm'
                : 'text-dark-peony hover:bg-petal-blush/40'
            }`}
          >
            <MapIcon size={12} />
            Map
          </button>
        </div>
      </div>

      {/* Footer: Legend, Real Findings, & Actual Nearby Places */}
      <div className="p-4 sm:p-5 flex flex-col gap-3">
        <div className="flex flex-wrap items-center gap-x-4 gap-y-1.5">
          <span className="inline-flex items-center gap-1.5 text-[11px] font-body text-muted-mauve">
            <span className="w-2.5 h-2.5 rounded-full bg-gradient-to-br from-emerald-500 to-yellow-400" />
            Active (60–100)
          </span>
          <span className="inline-flex items-center gap-1.5 text-[11px] font-body text-muted-mauve">
            <span className="w-2.5 h-2.5 rounded-full bg-amber-500" />
            Quiet (30–59)
          </span>
          <span className="inline-flex items-center gap-1.5 text-[11px] font-body text-muted-mauve">
            <span className="w-2.5 h-2.5 rounded-full bg-emergency" />
            Isolated (&lt;30)
          </span>
        </div>

        {/* Real reasons */}
        <ul className="flex flex-col gap-1.5 border-t border-petal-blush/35 pt-3">
          {zoneData.reasons.slice(0, 4).map((reason, idx) => (
            <li key={idx} className="flex items-start gap-2 font-body text-xs text-muted-mauve leading-relaxed">
              <span className={`w-1.5 h-1.5 rounded-full mt-1.5 flex-shrink-0 ${statusStyle.dotClass}`} />
              <span>{reason}</span>
            </li>
          ))}
        </ul>

        {/* Actual mapped places within 500m */}
        {zoneData.nearbyPlaces && zoneData.nearbyPlaces.length > 0 && (
          <div className="border-t border-petal-blush/35 pt-3 flex flex-col gap-2">
            <p className="font-heading font-600 text-[11px] uppercase tracking-wider text-muted-mauve">
              Mapped nearby ({zoneData.totalPlacesCount} within 500m)
            </p>
            <div className="flex flex-wrap gap-1.5">
              {zoneData.nearbyPlaces.map((place, i) => (
                <span
                  key={`${place.name}-${i}`}
                  className="inline-flex items-center gap-1 px-2.5 py-1 rounded-pill bg-petal-white/85 border border-petal-blush/60 font-body text-[11px] text-dark-peony"
                >
                  <MapPin size={10} className="text-deep-rose flex-shrink-0" />
                  <span className="font-medium">{place.name}</span>
                  <span className="text-muted-mauve">· {place.distanceMeters}m</span>
                </span>
              ))}
            </div>
          </div>
        )}

        {/* TomTom Traffic Flow Intelligence (server-proxied, key never exposed) */}
        <TrafficFlowPanel coords={coords} />

        {shareFeedback && zoneData.status !== 'isolated' && (
          <p className="font-body text-xs font-medium text-deep-rose">{shareFeedback}</p>
        )}
      </div>
    </GlassCard>
  );
}
