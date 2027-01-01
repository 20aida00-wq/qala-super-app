'use client';

import React, { useEffect, useMemo, useRef, useState } from 'react';
import { LocateFixed, MapPin, Minus, Plus, Store as StoreIcon, Home, Bike } from 'lucide-react';

export interface MapMarker {
  id: string;
  lat: number;
  lng: number;
  kind: 'store' | 'client' | 'courier';
  label?: string;
  sublabel?: string;
  image?: string;
}

interface QalaRealMapProps {
  centerLat: number;
  centerLng: number;
  zoom?: number;
  heightClass?: string;
  mode: 'picker' | 'tracking';
  /** Delivery polygon coordinates [[lat, lng], ...] */
  polygon?: [number, number][];
  /** Center pin label & status in picker mode */
  pinLabel?: string;
  inZone?: boolean;
  /** Callback fired when user pans/drags the map and settles on a new center */
  onCenterChange?: (lat: number, lng: number) => void;
  /** Markers & route line in tracking mode */
  markers?: MapMarker[];
  routePoints?: [number, number][];
  /** Optional distance badge rendered near the midpoint of the route */
  routeBadge?: string;
  /** Edge-to-edge full-bleed map without border/rounding on mobile */
  fullBleed?: boolean;
  /** Show only a single recenter button instead of +/- zoom stack */
  compactControls?: boolean;
  /** Bottom offset class for floating controls & attribution */
  controlsBottomClass?: string;
}

const TILE_SIZE = 256;

function latLngToWorldPx(lat: number, lng: number, zoom: number) {
  const scale = TILE_SIZE * Math.pow(2, zoom);
  const sinLat = Math.sin((lat * Math.PI) / 180);
  const clampedSin = Math.min(0.9999, Math.max(-0.9999, sinLat));
  const x = ((lng + 180) / 360) * scale;
  const y = (0.5 - Math.log((1 + clampedSin) / (1 - clampedSin)) / (4 * Math.PI)) * scale;
  return { x, y };
}

function worldPxToLatLng(x: number, y: number, zoom: number) {
  const scale = TILE_SIZE * Math.pow(2, zoom);
  const lng = (x / scale) * 360 - 180;
  const n = Math.PI - (2 * Math.PI * y) / scale;
  const lat = (180 / Math.PI) * Math.atan(0.5 * (Math.exp(n) - Math.exp(-n)));
  return { lat: Number(lat.toFixed(6)), lng: Number(lng.toFixed(6)) };
}

// Official OpenStreetMap boundary of Abay (relation/7702357)
const ABAY_POLYGON: [number, number][] = [
  [49.6345647, 72.8450232],
  [49.6274162, 72.852272],
  [49.6236368, 72.8557019],
  [49.6199592, 72.8592702],
  [49.6159715, 72.8630861],
  [49.6060769, 72.8726845],
  [49.6079692, 72.8788117],
  [49.6118741, 72.8779634],
  [49.618609, 72.8759525],
  [49.6218459, 72.8660059],
  [49.6225965, 72.8727007],
  [49.6249059, 72.8865622],
  [49.629867, 72.8944391],
  [49.6311681, 72.8943354],
  [49.6339203, 72.8940615],
  [49.6377718, 72.8918815],
  [49.6384602, 72.8877409],
  [49.6392337, 72.8823635],
  [49.639698, 72.876356],
  [49.6417296, 72.8727809],
  [49.6428631, 72.8677951],
  [49.6440766, 72.8652669],
  [49.647969, 72.8620844],
  [49.6480605, 72.8581241],
  [49.6504727, 72.8528424],
  [49.649955, 72.8435333],
  [49.6462708, 72.8408886],
  [49.640532, 72.8410721],
];

/**
 * Interactive Slippy-Tile Street Map (CartoDB Positron Monochrome + OSM fallback)
 * tailored for Abay, Kazakhstan (49.6369, 72.8619) with smooth pan, zoom, and spring pins.
 */
export function QalaRealMap({
  centerLat,
  centerLng,
  zoom: initialZoom = 15,
  heightClass = 'h-[240px]',
  mode,
  polygon = ABAY_POLYGON,
  pinLabel,
  inZone = true,
  onCenterChange,
  markers = [],
  routePoints = [],
  routeBadge,
  fullBleed = false,
  compactControls = false,
  controlsBottomClass = 'bottom-3',
}: QalaRealMapProps) {
  const containerRef = useRef<HTMLDivElement>(null);
  const [size, setSize] = useState({ width: 540, height: 240 });
  const [zoom, setZoom] = useState(initialZoom);
  const [viewCenter, setViewCenter] = useState({ lat: centerLat, lng: centerLng });
  const latestViewCenterRef = useRef({ lat: centerLat, lng: centerLng });
  const [dragging, setDragging] = useState(false);
  const cartoApiKey = process.env.NEXT_PUBLIC_CARTO_API_KEY?.trim() || '';
  const [tileSourceIdx, setTileSourceIdx] = useState(cartoApiKey ? 0 : 1);
  const usingCarto = tileSourceIdx === 0 && Boolean(cartoApiKey);
  const dragState = useRef<{
    active: boolean;
    startX: number;
    startY: number;
    startWorldX: number;
    startWorldY: number;
  }>({ active: false, startX: 0, startY: 0, startWorldX: 0, startWorldY: 0 });
  const activePointersRef = useRef<Map<number, { x: number; y: number }>>(new Map());
  const pinchRef = useRef<{ startDist: number; startZoom: number } | null>(null);
  const wheelLockRef = useRef<number>(0);

  // Sync external center updates (e.g. clicking suggestion chip) smoothly
  useEffect(() => {
    if (!dragState.current.active) {
      const next = { lat: centerLat, lng: centerLng };
      latestViewCenterRef.current = next;
      queueMicrotask(() => setViewCenter(next));
    }
  }, [centerLat, centerLng]);

  useEffect(() => {
    const el = containerRef.current;
    if (!el) return;
    const updateSize = () => {
      const rect = el.getBoundingClientRect();
      if (rect.width > 0 && rect.height > 0) {
        setSize({ width: rect.width, height: rect.height });
      }
    };
    updateSize();
    const ro = new ResizeObserver(updateSize);
    ro.observe(el);
    return () => ro.disconnect();
  }, []);

  const centerWorld = useMemo(
    () => latLngToWorldPx(viewCenter.lat, viewCenter.lng, zoom),
    [viewCenter.lat, viewCenter.lng, zoom]
  );

  // Compute visible slippy map tiles
  const tiles = useMemo(() => {
    const topLeftX = centerWorld.x - size.width / 2;
    const topLeftY = centerWorld.y - size.height / 2;
    const minTileX = Math.floor(topLeftX / TILE_SIZE);
    const maxTileX = Math.floor((topLeftX + size.width) / TILE_SIZE);
    const minTileY = Math.floor(topLeftY / TILE_SIZE);
    const maxTileY = Math.floor((topLeftY + size.height) / TILE_SIZE);
    const maxIdx = Math.pow(2, zoom);

    const list: Array<{ x: number; y: number; left: number; top: number; url: string }> = [];
    for (let tx = minTileX; tx <= maxTileX; tx++) {
      for (let ty = minTileY; ty <= maxTileY; ty++) {
        if (ty < 0 || ty >= maxIdx) continue;
        const wrappedX = ((tx % maxIdx) + maxIdx) % maxIdx;
        const sub = ['a', 'b', 'c'][Math.abs(tx + ty) % 3];
        const url = usingCarto
          ? `https://${sub}.basemaps.cartocdn.com/light_all/${zoom}/${wrappedX}/${ty}.png?key=${encodeURIComponent(cartoApiKey)}`
          : `https://tile.openstreetmap.org/${zoom}/${wrappedX}/${ty}.png`;
        list.push({
          x: tx,
          y: ty,
          left: tx * TILE_SIZE - topLeftX,
          top: ty * TILE_SIZE - topLeftY,
          url,
        });
      }
    }
    return list;
  }, [centerWorld, size.width, size.height, zoom, usingCarto, cartoApiKey]);

  const toScreenPos = (lat: number, lng: number) => {
    const p = latLngToWorldPx(lat, lng, zoom);
    return {
      x: size.width / 2 + (p.x - centerWorld.x),
      y: size.height / 2 + (p.y - centerWorld.y),
    };
  };

  const polygonPointsStr = useMemo(() => {
    return polygon
      .map(([lat, lng]) => {
        const pt = toScreenPos(lat, lng);
        return `${pt.x.toFixed(1)},${pt.y.toFixed(1)}`;
      })
      .join(' ');
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [polygon, centerWorld, size]);

  const routePointsStr = useMemo(() => {
    return routePoints
      .map(([lat, lng]) => {
        const pt = toScreenPos(lat, lng);
        return `${pt.x.toFixed(1)},${pt.y.toFixed(1)}`;
      })
      .join(' ');
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [routePoints, centerWorld, size]);

  const handlePointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    if ((e.target as HTMLElement).closest('button, a')) return;
    try {
      e.currentTarget.setPointerCapture(e.pointerId);
    } catch {
      // ignore
    }
    activePointersRef.current.set(e.pointerId, { x: e.clientX, y: e.clientY });

    if (activePointersRef.current.size === 2) {
      const pts = Array.from(activePointersRef.current.values());
      const dist = Math.hypot(pts[0].x - pts[1].x, pts[0].y - pts[1].y);
      pinchRef.current = { startDist: Math.max(dist, 1), startZoom: zoom };
      dragState.current.active = false;
      setDragging(true);
      return;
    }

    if (activePointersRef.current.size === 1) {
      const cw = latLngToWorldPx(viewCenter.lat, viewCenter.lng, zoom);
      dragState.current = {
        active: true,
        startX: e.clientX,
        startY: e.clientY,
        startWorldX: cw.x,
        startWorldY: cw.y,
      };
      setDragging(true);
    }
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!activePointersRef.current.has(e.pointerId)) return;
    activePointersRef.current.set(e.pointerId, { x: e.clientX, y: e.clientY });

    if (activePointersRef.current.size >= 2 && pinchRef.current) {
      const pts = Array.from(activePointersRef.current.values());
      const dist = Math.hypot(pts[0].x - pts[1].x, pts[0].y - pts[1].y);
      const scale = dist / pinchRef.current.startDist;
      const nextZoom = Math.max(
        12,
        Math.min(18, Math.round(pinchRef.current.startZoom + Math.log2(Math.max(scale, 0.25))))
      );
      if (nextZoom !== zoom) {
        setZoom(nextZoom);
      }
      return;
    }

    if (!dragState.current.active) return;
    const dx = e.clientX - dragState.current.startX;
    const dy = e.clientY - dragState.current.startY;
    const next = worldPxToLatLng(
      dragState.current.startWorldX - dx,
      dragState.current.startWorldY - dy,
      zoom
    );
    latestViewCenterRef.current = next;
    setViewCenter(next);
  };

  const handlePointerUp = (e: React.PointerEvent<HTMLDivElement>) => {
    activePointersRef.current.delete(e.pointerId);
    if (activePointersRef.current.size < 2) {
      pinchRef.current = null;
    }

    if (activePointersRef.current.size === 1) {
      const [remaining] = Array.from(activePointersRef.current.values());
      const cw = latLngToWorldPx(latestViewCenterRef.current.lat, latestViewCenterRef.current.lng, zoom);
      dragState.current = {
        active: true,
        startX: remaining.x,
        startY: remaining.y,
        startWorldX: cw.x,
        startWorldY: cw.y,
      };
      return;
    }

    if (!dragState.current.active && !dragging) return;
    const wasDragging = dragState.current.active;
    dragState.current.active = false;
    setDragging(false);
    if (wasDragging) {
      onCenterChange?.(latestViewCenterRef.current.lat, latestViewCenterRef.current.lng);
    }
  };

  const handleWheel = (e: React.WheelEvent<HTMLDivElement>) => {
    const now = Date.now();
    if (now - wheelLockRef.current < 160) return;
    if (Math.abs(e.deltaY) < 4) return;
    wheelLockRef.current = now;
    const delta = e.deltaY < 0 ? 1 : -1;
    setZoom((z) => Math.max(12, Math.min(18, z + delta)));
  };

  const handleRecenter = () => {
    if (mode === 'picker' && navigator.geolocation) {
      navigator.geolocation.getCurrentPosition(
        (pos) => {
          const lat = Number(pos.coords.latitude.toFixed(6));
          const lng = Number(pos.coords.longitude.toFixed(6));
          setViewCenter({ lat, lng });
          onCenterChange?.(lat, lng);
        },
        () => {
          // Fallback to Abay center
          setViewCenter({ lat: 49.6369, lng: 72.8619 });
          onCenterChange?.(49.6369, 72.8619);
        },
        { timeout: 3000 }
      );
    } else {
      setViewCenter({ lat: centerLat, lng: centerLng });
    }
  };

  const ABAY_STREETS: Array<{ name: string; points: [number, number][]; labelAt?: [number, number]; width: number; primary?: boolean }> = [
    { name: 'пр. Абая', points: [[49.6372, 72.842], [49.6368, 72.8619], [49.6364, 72.883]], labelAt: [49.6370, 72.8545], width: 9, primary: true },
    { name: 'пр. Победы', points: [[49.6406, 72.844], [49.6402, 72.880]], labelAt: [49.6404, 72.8655], width: 7, primary: true },
    { name: 'ул. Курчатова', points: [[49.650, 72.8615], [49.6368, 72.8619], [49.624, 72.8622]], labelAt: [49.6392, 72.8623], width: 7, primary: true },
    { name: 'ул. Карагандинская', points: [[49.6334, 72.843], [49.6331, 72.878]], width: 6 },
    { name: 'ул. Ауэзова', points: [[49.648, 72.8565], [49.626, 72.8568]], width: 5 },
    { name: 'ул. Мира', points: [[49.648, 72.8680], [49.626, 72.8685]], width: 5 },
  ];

  const ABAY_BLOCKS: Array<[number, number, number, number]> = [
    [49.6398, 72.8573, 49.6376, 72.8610],
    [49.6398, 72.8624, 49.6376, 72.8675],
    [49.6362, 72.8573, 49.6338, 72.8610],
    [49.6362, 72.8624, 49.6338, 72.8675],
    [49.6435, 72.8573, 49.6410, 72.8610],
    [49.6435, 72.8624, 49.6410, 72.8675],
  ];

  return (
    <div
      ref={containerRef}
      onPointerDown={handlePointerDown}
      onPointerMove={handlePointerMove}
      onPointerUp={handlePointerUp}
      onPointerCancel={handlePointerUp}
      onWheel={handleWheel}
      className={`relative w-full ${heightClass} ${
        fullBleed
          ? 'rounded-none md:rounded-t-[28px] border-0'
          : 'rounded-[16px] border border-[#ECE6DE]'
      } bg-[#ECEEF1] overflow-hidden select-none touch-none ${
        dragging ? 'cursor-grabbing' : 'cursor-grab'
      }`}
    >
      {/* Geo-projected Vector Street Base Layer (instant crisp streets while raster tiles load or if offline) */}
      <svg
        className="absolute inset-0 w-full h-full pointer-events-none"
        viewBox={`0 0 ${size.width} ${size.height}`}
      >
        <rect width={size.width} height={size.height} fill="#ECEEF1" />
        {ABAY_BLOCKS.map(([lat1, lng1, lat2, lng2], i) => {
          const p1 = toScreenPos(lat1, lng1);
          const p2 = toScreenPos(lat2, lng2);
          const x = Math.min(p1.x, p2.x);
          const y = Math.min(p1.y, p2.y);
          const w = Math.abs(p2.x - p1.x);
          const h = Math.abs(p2.y - p1.y);
          return (
            <rect
              key={i}
              x={x}
              y={y}
              width={w}
              height={h}
              rx={6}
              fill={i === 1 ? '#E1ECE4' : '#E3E6EA'}
            />
          );
        })}
        {ABAY_STREETS.map((st) => {
          const pts = st.points.map(([la, ln]) => toScreenPos(la, ln));
          const d = pts.map((p, idx) => `${idx === 0 ? 'M' : 'L'} ${p.x.toFixed(1)} ${p.y.toFixed(1)}`).join(' ');
          const lbl = st.labelAt ? toScreenPos(st.labelAt[0], st.labelAt[1]) : pts[0];
          return (
            <g key={st.name}>
              <path d={d} fill="none" stroke="#FFFFFF" strokeWidth={st.width} strokeLinecap="round" />
              {st.primary && lbl && (
                <text
                  x={lbl.x + 6}
                  y={lbl.y - 6}
                  fill="#6F6A63"
                  fontSize="10.5"
                  fontWeight="600"
                >
                  {st.name}
                </text>
              )}
            </g>
          );
        })}
      </svg>

      {/* Real Slippy Map Tiles Layer (fades in smoothly when loaded; never shows broken-image icons) */}
      <div
        className="absolute inset-0 pointer-events-none"
        style={
          usingCarto
            ? undefined
            : { filter: 'grayscale(80%) contrast(0.95) brightness(1.04)' }
        }
      >
        {tiles.map((tile) => (
          <img
            key={`${zoom}-${tile.x}-${tile.y}-${tileSourceIdx}`}
            src={tile.url}
            alt=""
            draggable={false}
            referrerPolicy="strict-origin-when-cross-origin"
            onLoad={(e) => {
              e.currentTarget.style.opacity = '1';
            }}
            onError={(e) => {
              e.currentTarget.style.opacity = '0';
              e.currentTarget.style.display = 'none';
              if (usingCarto) setTileSourceIdx(1);
            }}
            style={{
              position: 'absolute',
              left: `${tile.left}px`,
              top: `${tile.top}px`,
              width: `${TILE_SIZE}px`,
              height: `${TILE_SIZE}px`,
              opacity: 0,
            }}
            className="max-w-none transition-opacity duration-300"
          />
        ))}
      </div>

      {/* Delivery Zone Polygon & Animated Route SVG Overlay */}
      <svg
        className="absolute inset-0 w-full h-full pointer-events-none z-10"
        viewBox={`0 0 ${size.width} ${size.height}`}
      >
        {polygon.length >= 3 && (
          <polygon
            points={polygonPointsStr}
            fill="rgba(20, 20, 20, 0.05)"
            stroke="#141414"
            strokeWidth="2"
            strokeDasharray="6 4"
            opacity="0.72"
          />
        )}
        {routePoints.length >= 2 && (
          <>
            <polyline
              points={routePointsStr}
              fill="none"
              stroke="#FFFFFF"
              strokeWidth="5"
              strokeLinecap="round"
              strokeLinejoin="round"
              opacity="0.85"
            />
            <polyline
              points={routePointsStr}
              fill="none"
              stroke="#141414"
              strokeWidth="2.5"
              strokeDasharray="7 6"
              strokeLinecap="round"
              strokeLinejoin="round"
              className="qala-route-dash"
            />
          </>
        )}
      </svg>

      {/* PICKER MODE: Fixed Center Uber/Yandex-Style Lifting Black Pin */}
      {mode === 'picker' && (
        <div className="absolute left-1/2 top-1/2 -translate-x-1/2 -translate-y-full pointer-events-none z-20 flex flex-col items-center">
          <div
            className={`px-3 py-1 rounded-full text-[12px] font-bold shadow-lg mb-1.5 whitespace-nowrap transition-[transform,opacity,background-color] duration-[260ms] ease-[cubic-bezier(0.32,0.72,0,1)] ${
              inZone ? 'bg-[#141414] text-[#FFFFFF]' : 'bg-[#DC2626] text-[#FFFFFF]'
            } ${dragging ? '-translate-y-2 scale-105 opacity-90' : 'translate-y-0 scale-100'}`}
          >
            {pinLabel || (inZone ? 'г. Абай • В зоне доставки' : 'Вне зоны доставки')}
          </div>

          <div
            className={`w-9 h-9 rounded-full flex items-center justify-center shadow-xl ring-4 ring-[#FFFFFF] transition-transform duration-[260ms] ease-[cubic-bezier(0.32,0.72,0,1)] ${
              inZone ? 'bg-[#141414] text-[#FFFFFF]' : 'bg-[#DC2626] text-[#FFFFFF]'
            } ${dragging ? '-translate-y-3 scale-110' : 'translate-y-0 scale-100'}`}
          >
            <MapPin size={18} strokeWidth={2} />
          </div>

          {/* Ground shadow that shrinks when pin lifts (GPU scale instead of width/height reflow) */}
          <span
            className={`mt-0.5 w-3.5 h-1.5 rounded-full bg-[#141414]/35 blur-[1.5px] transition-[transform,opacity] duration-[260ms] ease-[cubic-bezier(0.32,0.72,0,1)] ${
              dragging ? 'scale-50 opacity-40' : 'scale-100 opacity-80'
            }`}
          />
        </div>
      )}

      {/* TRACKING MODE: Store, Client Home & Smoothly Gliding Courier Marker */}
      {mode === 'tracking' && (() => {
        const projected = markers.map((m) => ({ m, pos: toScreenPos(m.lat, m.lng) }));
        const storeItem = projected.find((p) => p.m.kind === 'store');
        const clientItem = projected.find((p) => p.m.kind === 'client');
        const closePair =
          Boolean(storeItem && clientItem) &&
          Math.abs(storeItem!.pos.y - clientItem!.pos.y) < 76 &&
          Math.abs(storeItem!.pos.x - clientItem!.pos.x) < 165;
        const lowerId =
          closePair && storeItem && clientItem
            ? storeItem.pos.y >= clientItem.pos.y
              ? storeItem.m.id
              : clientItem.m.id
            : null;

        return projected.map(({ m, pos }) => {
          const isCourier = m.kind === 'courier';
          const isClient = m.kind === 'client';
          const labelBelow = m.id === lowerId;

          const labelEl = (m.label || m.sublabel) ? (
            <div
              className={`px-2.5 py-1 rounded-full shadow-sm text-center whitespace-nowrap max-w-[155px] truncate leading-tight ${
                labelBelow ? 'mt-1.5' : 'mb-1.5'
              } ${
                isCourier
                  ? 'bg-[#141414] text-[#FFFFFF]'
                  : 'bg-[#FFFFFF]/95 backdrop-blur-xs border border-[#ECE6DE] text-[#141414]'
              }`}
            >
              {m.label && <span className="text-[11px] font-bold">{m.label}</span>}
              {m.sublabel && !compactControls && (
                <p className="text-[10.5px] font-medium text-[#6F6A63] truncate">{m.sublabel}</p>
              )}
            </div>
          ) : null;

          return (
            <div
              key={m.id}
              style={{
                transform: `translate3d(${pos.x}px, ${pos.y}px, 0) translate(-50%, -50%)`,
              }}
              className={`absolute left-0 top-0 pointer-events-none flex flex-col items-center will-change-transform ${
                isCourier
                  ? dragging
                    ? 'z-30'
                    : 'z-30 transition-transform duration-1000 ease-linear'
                  : 'z-20'
              }`}
            >
              {!labelBelow && labelEl}

              <div className="relative flex items-center justify-center">
                {isCourier && (
                  <span className="absolute inset-0 rounded-full bg-[#16A34A]/35 animate-ping" />
                )}
                <div
                  className={`relative w-9 h-9 rounded-full flex items-center justify-center shadow-lg overflow-hidden ${
                    isCourier
                      ? 'bg-[#141414] text-[#FFFFFF] ring-4 ring-[#16A34A]/45'
                      : isClient
                      ? 'bg-[#141414] text-[#FFFFFF] ring-4 ring-[#FFFFFF]'
                      : 'bg-[#FFFFFF] text-[#141414] ring-3 ring-[#FFFFFF] border border-[#ECE6DE]'
                  }`}
                >
                  {isCourier ? (
                    <Bike size={17} strokeWidth={1.85} />
                  ) : isClient ? (
                    <Home size={15} strokeWidth={1.85} />
                  ) : m.image ? (
                    <img
                      src={m.image}
                      alt={m.label || ''}
                      loading="lazy"
                      decoding="async"
                      className="w-full h-full object-cover"
                    />
                  ) : (
                    <StoreIcon size={15} strokeWidth={1.85} />
                  )}
                </div>
              </div>

              {labelBelow && labelEl}
            </div>
          );
        });
      })()}

      {/* Route Distance Badge near midpoint */}
      {mode === 'tracking' && routeBadge && routePoints.length >= 2 && (() => {
        const p1 = toScreenPos(routePoints[0][0], routePoints[0][1]);
        const last = routePoints[routePoints.length - 1];
        const p2 = toScreenPos(last[0], last[1]);
        const distPx = Math.hypot(p2.x - p1.x, p2.y - p1.y);
        if (distPx < 85) return null;
        const midX = (p1.x + p2.x) / 2;
        const midY = (p1.y + p2.y) / 2;
        return (
          <div
            style={{ left: `${midX}px`, top: `${midY}px` }}
            className="absolute -translate-x-1/2 -translate-y-1/2 z-10 pointer-events-none px-2.5 py-0.5 rounded-full bg-[#FFFFFF]/95 border border-[#ECE6DE] shadow-sm text-[11px] font-semibold text-[#141414] whitespace-nowrap"
          >
            {routeBadge}
          </div>
        );
      })()}

      {/* Floating Map Controls (single recenter button in compactControls mode, full stack otherwise) */}
      <div className={`absolute right-3 ${controlsBottomClass} z-30 flex flex-col gap-1.5`}>
        <button
          type="button"
          onClick={handleRecenter}
          className="w-9 h-9 rounded-full bg-[#FFFFFF]/95 hover:bg-[#FFFFFF] border border-[#ECE6DE] shadow-md flex items-center justify-center text-[#141414] cursor-pointer active:scale-90 transition-transform"
          aria-label="Center map"
        >
          <LocateFixed size={16} strokeWidth={1.9} />
        </button>
        {!compactControls && (
          <>
            <button
              type="button"
              onClick={() => setZoom((z) => Math.min(17, z + 1))}
              className="w-9 h-9 rounded-full bg-[#FFFFFF]/95 hover:bg-[#FFFFFF] border border-[#ECE6DE] shadow-sm flex items-center justify-center text-[#141414] cursor-pointer active:scale-90 transition-transform"
              aria-label="Zoom in"
            >
              <Plus size={16} strokeWidth={2} />
            </button>
            <button
              type="button"
              onClick={() => setZoom((z) => Math.max(12, z - 1))}
              className="w-9 h-9 rounded-full bg-[#FFFFFF]/95 hover:bg-[#FFFFFF] border border-[#ECE6DE] shadow-sm flex items-center justify-center text-[#141414] cursor-pointer active:scale-90 transition-transform"
              aria-label="Zoom out"
            >
              <Minus size={16} strokeWidth={2} />
            </button>
          </>
        )}
      </div>

      {/* OpenStreetMap Attribution (ODbL compliant) */}
      <div
        onPointerDown={(e) => e.stopPropagation()}
        className={`absolute left-3 ${controlsBottomClass} z-20 px-2.5 py-1 rounded-full bg-[#FFFFFF]/90 backdrop-blur-xs border border-[#ECE6DE] text-[10px] font-medium text-[#6F6A63] shadow-xs whitespace-nowrap`}
      >
        <span>г. Абай • </span>
        <a
          href="https://www.openstreetmap.org/copyright"
          target="_blank"
          rel="noopener noreferrer"
          className="underline decoration-[#6F6A63]/40 hover:text-[#141414] transition-colors"
        >
          © OpenStreetMap
        </a>
        {usingCarto && <span> · CARTO</span>}
      </div>
    </div>
  );
}
