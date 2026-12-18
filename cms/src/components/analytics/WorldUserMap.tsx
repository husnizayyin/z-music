'use client';

import React, { useMemo, useState } from 'react';
import { geoNaturalEarth1, geoPath, type GeoPermissibleObjects } from 'd3-geo';
import { feature } from 'topojson-client';
import { Globe, RotateCcw } from 'lucide-react';
import worldAtlas from 'world-atlas/countries-110m.json';
import type { CityInsightItem, CountryInsightItem } from '../../lib/telemetryInsights';
import { COUNTRY_COORDS, countryCodeToFlag, ISO2_TO_NUMERIC } from '../../lib/geoCoords';

interface WorldUserMapProps {
  countries: CountryInsightItem[];
  cities: CityInsightItem[];
  selectedCountryId: string | null;
  onSelectCountry: (countryId: string | null) => void;
}

const MAP_WIDTH = 920;
const MAP_HEIGHT = 460;
const WORLD_VIEWBOX = `0 0 ${MAP_WIDTH} ${MAP_HEIGHT}`;

interface TooltipState {
  xPct: number;
  yPct: number;
  title: string;
  subtitle: string;
  users: number;
  sessions: number;
  sharePct: number;
}

function buildAspectViewBox(cx: number, cy: number, rawW: number, rawH: number): string {
  const aspect = MAP_WIDTH / MAP_HEIGHT;
  const minW = 150;
  let w = Math.max(minW, rawW);
  let h = w / aspect;

  if (h < rawH) {
    h = rawH;
    w = h * aspect;
  }

  w = Math.min(MAP_WIDTH, w);
  h = Math.min(MAP_HEIGHT, h);

  let x = cx - w / 2;
  let y = cy - h / 2;

  x = Math.max(0, Math.min(MAP_WIDTH - w, x));
  y = Math.max(0, Math.min(MAP_HEIGHT - h, y));

  return `${x.toFixed(1)} ${y.toFixed(1)} ${w.toFixed(1)} ${h.toFixed(1)}`;
}

export function WorldUserMap({
  countries,
  cities,
  selectedCountryId,
  onSelectCountry,
}: WorldUserMapProps) {
  const [tooltip, setTooltip] = useState<TooltipState | null>(null);

  const { projection, countryPaths, boundsByNumericId } = useMemo(() => {
    const topo = worldAtlas as unknown as Parameters<typeof feature>[0] & {
      objects: { countries: Parameters<typeof feature>[1] };
    };
    const geo = feature(topo, topo.objects.countries) as unknown as GeoPermissibleObjects & {
      features: Array<
        GeoPermissibleObjects & { id?: string | number; properties?: { name?: string } }
      >;
    };
    const proj = geoNaturalEarth1().fitExtent(
      [
        [14, 14],
        [MAP_WIDTH - 14, MAP_HEIGHT - 14],
      ],
      geo
    );
    const pathGen = geoPath(proj);
    const boundsMap = new Map<string, [[number, number], [number, number]]>();
    const paths: Array<{ id: string; name: string; d: string }> = geo.features.map((f) => {
      const id = String(f.id ?? '').padStart(3, '0');
      boundsMap.set(id, pathGen.bounds(f));
      return {
        id,
        name: f.properties?.name || 'Unknown',
        d: pathGen(f) || '',
      };
    });
    return { projection: proj, countryPaths: paths, boundsByNumericId: boundsMap };
  }, []);

  const countryByNumericId = useMemo(() => {
    const map = new Map<string, CountryInsightItem>();
    for (const c of countries) {
      const numeric = ISO2_TO_NUMERIC[c.countryId.toUpperCase()];
      if (numeric) {
        map.set(numeric, c);
      }
    }
    return map;
  }, [countries]);

  const selectedCountry = useMemo(
    () =>
      selectedCountryId
        ? countries.find((c) => c.countryId.toUpperCase() === selectedCountryId.toUpperCase()) ??
          null
        : null,
    [countries, selectedCountryId]
  );

  const currentViewBox = useMemo(() => {
    if (!selectedCountryId) return WORLD_VIEWBOX;
    const code = selectedCountryId.toUpperCase();
    const numeric = ISO2_TO_NUMERIC[code];
    const bounds = numeric ? boundsByNumericId.get(numeric) : undefined;

    if (bounds) {
      const [[x0, y0], [x1, y1]] = bounds;
      const bw = x1 - x0;
      const bh = y1 - y0;
      if (Number.isFinite(bw) && Number.isFinite(bh) && bw > 0 && bw < MAP_WIDTH * 0.55) {
        return buildAspectViewBox((x0 + x1) / 2, (y0 + y1) / 2, bw * 1.65, bh * 1.65);
      }
    }

    const center = COUNTRY_COORDS[code];
    if (center) {
      const projected = projection(center);
      if (projected) {
        return buildAspectViewBox(projected[0], projected[1], 280, 140);
      }
    }

    return WORLD_VIEWBOX;
  }, [selectedCountryId, boundsByNumericId, projection]);

  const maxCountryUsers = useMemo(
    () => Math.max(1, ...countries.map((c) => c.activeUsers)),
    [countries]
  );

  const cityMarkers = useMemo(() => {
    const maxCityUsers = Math.max(1, ...cities.map((c) => c.activeUsers));
    return cities
      .map((city) => {
        if (!city.coords) return null;
        const projected = projection(city.coords);
        if (!projected) return null;
        const [x, y] = projected;
        const ratio = city.activeUsers / maxCityUsers;
        const radius = 3.2 + Math.sqrt(ratio) * 6.5;
        return {
          ...city,
          x,
          y,
          radius,
          isTop: ratio >= 0.35,
        };
      })
      .filter((m): m is NonNullable<typeof m> => m !== null);
  }, [cities, projection]);

  const [vbX, vbY, vbW, vbH] = currentViewBox.split(' ').map(Number);

  const toOverlayPercent = (svgX: number, svgY: number) => ({
    xPct: ((svgX - vbX) / vbW) * 100,
    yPct: ((svgY - vbY) / vbH) * 100,
  });

  const markerScale = vbW / MAP_WIDTH;
  const selectedNumericId = selectedCountryId
    ? ISO2_TO_NUMERIC[selectedCountryId.toUpperCase()] ?? null
    : null;

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
      <div
        style={{
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          gap: 10,
          flexWrap: 'wrap',
          minHeight: 32,
        }}
      >
        <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
          {selectedCountry ? (
            <>
              <span className="ga-badge ga-badge--live">
                {countryCodeToFlag(selectedCountry.countryId)} {selectedCountry.countryName}
              </span>
              <button
                type="button"
                className="ga-btn"
                style={{ padding: '5px 11px' }}
                onClick={() => {
                  onSelectCountry(null);
                  setTooltip(null);
                }}
              >
                <RotateCcw size={12} />
                <span>Worldwide</span>
              </button>
            </>
          ) : (
            <span
              style={{
                display: 'inline-flex',
                alignItems: 'center',
                gap: 6,
                fontSize: 12,
                color: 'var(--ga-muted)',
              }}
            >
              <Globe size={13} color="#10b981" />
              <span>Worldwide · Click any country to zoom in</span>
            </span>
          )}
        </div>

        <span style={{ fontSize: 11.5, color: 'var(--ga-muted)' }}>
          {cityMarkers.length} cities · {countries.filter((c) => c.countryId !== 'UNKNOWN').length}{' '}
          countries
        </span>
      </div>

      <div className="ga-map-stage" onMouseLeave={() => setTooltip(null)}>
        <svg
          viewBox={currentViewBox}
          className="ga-map-svg"
          role="img"
          aria-label="World map showing active listener locations by country and city"
        >
          <defs>
            <radialGradient id="ga-dot-glow" cx="50%" cy="50%" r="50%">
              <stop offset="0%" stopColor="#10b981" stopOpacity="0.55" />
              <stop offset="100%" stopColor="#10b981" stopOpacity="0" />
            </radialGradient>
          </defs>

          <g>
            {countryPaths.map((c) => {
              const stat = countryByNumericId.get(c.id);
              const isSelected = selectedNumericId === c.id;
              const intensity = stat ? 0.16 + (stat.activeUsers / maxCountryUsers) * 0.45 : 0;
              return (
                <path
                  key={c.id + c.name}
                  d={c.d}
                  fill={
                    isSelected
                      ? 'rgba(16, 185, 129, 0.48)'
                      : stat
                        ? `rgba(16, 185, 129, ${intensity.toFixed(2)})`
                        : 'var(--theme-elevation-100)'
                  }
                  stroke={isSelected ? '#10b981' : 'var(--theme-elevation-200)'}
                  strokeWidth={(isSelected ? 1.25 : 0.55) * markerScale}
                  style={{ cursor: stat ? 'pointer' : 'default', transition: 'fill 0.2s ease' }}
                  onClick={() => {
                    if (!stat) return;
                    const nextId = isSelected ? null : stat.countryId;
                    onSelectCountry(nextId);
                    setTooltip(null);
                  }}
                  onMouseEnter={(e) => {
                    if (!stat) return;
                    const rect = e.currentTarget.ownerSVGElement?.getBoundingClientRect();
                    if (!rect) return;
                    setTooltip({
                      xPct: ((e.clientX - rect.left) / rect.width) * 100,
                      yPct: ((e.clientY - rect.top) / rect.height) * 100,
                      title: `${countryCodeToFlag(stat.countryId)} ${stat.countryName}`,
                      subtitle: isSelected ? 'Click to return to Worldwide' : 'Click to zoom in',
                      users: stat.activeUsers,
                      sessions: stat.sessions,
                      sharePct: stat.sharePct,
                    });
                  }}
                />
              );
            })}
          </g>

          <g>
            {cityMarkers.map((marker) => {
              const r = marker.radius * markerScale;
              const dimmed =
                selectedCountryId &&
                marker.countryId.toUpperCase() !== selectedCountryId.toUpperCase();
              return (
                <g
                  key={`${marker.city}-${marker.countryId}`}
                  transform={`translate(${marker.x}, ${marker.y})`}
                  style={{ cursor: 'pointer', opacity: dimmed ? 0.28 : 1 }}
                  onClick={() => {
                    onSelectCountry(marker.countryId);
                    setTooltip(null);
                  }}
                  onMouseEnter={() => {
                    const pos = toOverlayPercent(marker.x, marker.y);
                    setTooltip({
                      ...pos,
                      title: `${countryCodeToFlag(marker.countryId)} ${marker.city}`,
                      subtitle: marker.country,
                      users: marker.activeUsers,
                      sessions: marker.sessions,
                      sharePct: marker.sharePct,
                    });
                  }}
                >
                  <circle r={r * 2.4} fill="url(#ga-dot-glow)" />
                  {marker.isTop && (
                    <circle
                      r={r * 1.45}
                      fill="none"
                      stroke="#10b981"
                      strokeOpacity="0.45"
                      strokeWidth={1.1 * markerScale}
                    />
                  )}
                  <circle
                    r={r}
                    fill="#10b981"
                    stroke="var(--theme-bg)"
                    strokeWidth={1.2 * markerScale}
                  />
                </g>
              );
            })}
          </g>
        </svg>

        {tooltip && (
          <div
            className="ga-map-tooltip"
            style={{
              left: `${Math.min(88, Math.max(12, tooltip.xPct))}%`,
              top: `${Math.min(90, Math.max(18, tooltip.yPct))}%`,
            }}
          >
            <div style={{ fontWeight: 700, fontSize: 13 }}>{tooltip.title}</div>
            <div style={{ opacity: 0.72, fontSize: 11, marginBottom: 6 }}>{tooltip.subtitle}</div>
            <div style={{ display: 'flex', justifyContent: 'space-between', gap: 14 }}>
              <span style={{ opacity: 0.75 }}>Active Users</span>
              <strong>{tooltip.users.toLocaleString()}</strong>
            </div>
            <div style={{ display: 'flex', justifyContent: 'space-between', gap: 14 }}>
              <span style={{ opacity: 0.75 }}>Sessions</span>
              <strong>{tooltip.sessions.toLocaleString()}</strong>
            </div>
            <div style={{ display: 'flex', justifyContent: 'space-between', gap: 14 }}>
              <span style={{ opacity: 0.75 }}>Share</span>
              <strong>{tooltip.sharePct}%</strong>
            </div>
          </div>
        )}

        <div className="ga-map-footer">
          <div style={{ display: 'flex', alignItems: 'center', gap: 14, flexWrap: 'wrap' }}>
            <span style={{ display: 'inline-flex', alignItems: 'center', gap: 6 }}>
              <span
                style={{
                  width: 9,
                  height: 9,
                  borderRadius: '50%',
                  background: '#10b981',
                  display: 'inline-block',
                }}
              />
              User dots (sized by active users)
            </span>
            <span style={{ display: 'inline-flex', alignItems: 'center', gap: 6 }}>
              <span
                style={{
                  width: 12,
                  height: 9,
                  borderRadius: 2,
                  background: 'rgba(16, 185, 129, 0.4)',
                  display: 'inline-block',
                }}
              />
              Country traffic intensity
            </span>
          </div>
          <span>Hover a dot or country for details</span>
        </div>
      </div>
    </div>
  );
}
