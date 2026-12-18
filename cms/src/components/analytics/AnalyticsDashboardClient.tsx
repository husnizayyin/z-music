'use client';

import React, { useCallback, useEffect, useState } from 'react';
import {
  Activity,
  BarChart3,
  Clock,
  ExternalLink,
  Eye,
  RefreshCw,
  Target,
  Users,
} from 'lucide-react';
import type {
  InsightsRange,
  TelemetryInsightsResponse,
} from '../../lib/telemetryInsights';
import { countryCodeToFlag } from '../../lib/geoCoords';
import {
  formatDuration,
  NewVsReturningDonut,
  TrackedActionsBarList,
  TrafficTrendChart,
  ViewsBreakdownChart,
} from './AnalyticsCharts';
import { WorldUserMap } from './WorldUserMap';
import './analytics.css';

interface AnalyticsDashboardClientProps {
  initialData: TelemetryInsightsResponse;
}

const RANGE_OPTIONS: ReadonlyArray<{ value: InsightsRange; label: string }> = [
  { value: '24h', label: '24h' },
  { value: '7d', label: '7 Days' },
  { value: '28d', label: '28 Days' },
  { value: '90d', label: '90 Days' },
];

export function AnalyticsDashboardClient({ initialData }: AnalyticsDashboardClientProps) {
  const [data, setData] = useState<TelemetryInsightsResponse>(initialData);
  const [range, setRange] = useState<InsightsRange>(initialData.range);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [regionTab, setRegionTab] = useState<'countries' | 'cities'>('countries');
  const [selectedCountryId, setSelectedCountryId] = useState<string | null>(null);

  const fetchAnalytics = useCallback(async (nextRange: InsightsRange) => {
    setLoading(true);
    setError(null);
    try {
      const params = new URLSearchParams({ range: nextRange });
      const res = await fetch(`/api/zmusic/analytics/insights?${params.toString()}`, {
        cache: 'no-store',
        credentials: 'include',
      });
      const json = await res.json();
      if (!res.ok) {
        throw new Error(json?.error || 'Failed to load telemetry analytics.');
      }
      setData(json as TelemetryInsightsResponse);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to load telemetry analytics.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    setData(initialData);
  }, [initialData]);

  // Live SSE auto-refresh when new telemetry events arrive
  useEffect(() => {
    if (typeof EventSource === 'undefined') return;
    const es = new EventSource(`/api/zmusic/analytics/stream?range=${encodeURIComponent(range)}`);
    const handleSnapshot = (ev: MessageEvent) => {
      try {
        const parsed = JSON.parse(ev.data) as TelemetryInsightsResponse;
        if (parsed && parsed.visitors) {
          setData(parsed);
        }
      } catch {
        // Ignore malformed SSE payload
      }
    };
    es.addEventListener('insights', handleSnapshot as EventListener);
    es.onmessage = handleSnapshot;
    return () => {
      es.close();
    };
  }, [range]);

  const handleRangeChange = (nextRange: InsightsRange) => {
    setRange(nextRange);
    void fetchAnalytics(nextRange);
  };

  const validCountries = data.countries.filter((c) => c.countryId !== 'UNKNOWN');
  const displayCountries = validCountries.length > 0 ? validCountries : data.countries;
  const maxCountryUsers = Math.max(1, ...displayCountries.map((c) => c.activeUsers));
  const maxCityUsers = Math.max(1, ...data.cities.map((c) => c.activeUsers));

  // Merge top played & listen duration for the right-hand table
  const songSummaryMap = new Map<
    string,
    { title: string; artist: string; plays: number; listenSeconds: number }
  >();
  for (const p of data.favoriteSongs.topPlayed) {
    songSummaryMap.set(p.trackId, {
      title: p.title,
      artist: p.artist,
      plays: p.plays,
      listenSeconds: 0,
    });
  }
  for (const l of data.songListeningDuration.topListenedSongs) {
    const existing = songSummaryMap.get(l.trackId);
    if (existing) {
      existing.listenSeconds = l.listenSeconds;
    } else {
      songSummaryMap.set(l.trackId, {
        title: l.title,
        artist: l.artist,
        plays: 0,
        listenSeconds: l.listenSeconds,
      });
    }
  }
  const topSongs = Array.from(songSummaryMap.values())
    .sort((a, b) => b.plays - a.plays || b.listenSeconds - a.listenSeconds)
    .slice(0, 10);

  return (
    <div className="ga-dash">
      {/* Header */}
      <div className="ga-header">
        <div>
          <div className="ga-title-row">
            <h1 className="ga-title">Google Analytics &amp; Telemetry</h1>
            <span className="ga-badge ga-badge--live">
              <span className="ga-pulse-dot" />
              Live
            </span>
            <span className="ga-badge">
              <Activity size={13} color="#10b981" />
              {data.visitors.activeRealtime5m} active now
            </span>
          </div>
          <p className="ga-subtitle">
            Z Music real-time overview: listener activity, song plays, button clicks, key events, and global visitor locations.
          </p>
        </div>

        <div className="ga-controls">
          {data.ga4.propertyId && (
            <a
              href={`https://analytics.google.com/analytics/web/#/analysis/p${data.ga4.propertyId}`}
              target="_blank"
              rel="noopener noreferrer"
              className="ga-btn"
              style={{ textDecoration: 'none' }}
            >
              <ExternalLink size={13} />
              <span>GA4 Explore</span>
            </a>
          )}
          <div className="ga-segmented" role="tablist" aria-label="Date range">
            {RANGE_OPTIONS.map((opt) => (
              <button
                key={opt.value}
                type="button"
                role="tab"
                aria-selected={range === opt.value}
                className={range === opt.value ? 'is-active' : ''}
                onClick={() => handleRangeChange(opt.value)}
                disabled={loading}
              >
                {opt.label}
              </button>
            ))}
          </div>

          <button
            type="button"
            className="ga-btn"
            onClick={() => void fetchAnalytics(range)}
            disabled={loading}
          >
            <RefreshCw size={13} className={loading ? 'ga-spin' : ''} />
            <span>{loading ? 'Loading...' : 'Refresh'}</span>
          </button>
        </div>
      </div>

      {error && (
        <div className="ga-banner ga-banner--error">
          <strong>Unable to Load Analytics:</strong> {error}
        </div>
      )}

      {/* KPI Summary Row */}
      <div className="ga-kpi-grid">
        <div className="ga-card">
          <div className="ga-kpi-label">
            <span>Active Listeners</span>
            <Users size={15} />
          </div>
          <div className="ga-kpi-value">
            {data.visitors.uniqueVisitors.toLocaleString()}
          </div>
          <div className="ga-kpi-footer">
            <span>{data.visitors.totalSessions.toLocaleString()} sessions</span>
            <span className="ga-delta ga-delta--up">
              {data.visitors.activeRealtime30m} in 30m
            </span>
          </div>
        </div>

        <div className="ga-card">
          <div className="ga-kpi-label">
            <span>Listening Duration</span>
            <Clock size={15} />
          </div>
          <div className="ga-kpi-value">{data.songListeningDuration.formattedTotal}</div>
          <div className="ga-kpi-footer">
            <span>Avg visit {data.visitDuration.formattedAveragePerVisitor} / listener</span>
            <span className="ga-delta ga-delta--up">
              {data.songListeningDuration.totalSongPlays} plays
            </span>
          </div>
        </div>

        <div className="ga-card">
          <div className="ga-kpi-label">
            <span>Views per Listener</span>
            <Eye size={15} />
          </div>
          <div className="ga-kpi-value">{data.visitors.viewsPerVisitor.toFixed(2)}</div>
          <div className="ga-kpi-footer">
            <span>{data.visitors.totalPageViews.toLocaleString()} total page views</span>
            <span className="ga-delta ga-delta--flat">
              {data.totalEvents.toLocaleString()} events
            </span>
          </div>
        </div>

        <div className="ga-card">
          <div className="ga-kpi-label">
            <span>Key Events &amp; Growth</span>
            <Target size={15} color="#10b981" />
          </div>
          <div className="ga-kpi-value" style={{ color: '#10b981' }}>
            {data.totalKeyEvents.toLocaleString()}
          </div>
          <div className="ga-kpi-footer">
            <span>
              {data.favoriteSongs.totalFavoriteAdds} favs · {data.playlists.createdInRange} playlists ·{' '}
              {data.registrations.newUsersInRange} signups
            </span>
          </div>
        </div>
      </div>

      {/* Traffic Trend Chart */}
      <div className="ga-card">
        <div className="ga-card-head">
          <div>
            <div className="ga-card-kicker">Traffic Trend</div>
            <h3 className="ga-card-title">
              {range === '24h'
                ? 'Hourly Active Listeners & Page Views'
                : 'Daily Active Listeners & Page Views'}
            </h3>
            <p className="ga-card-desc">
              Hover over the chart to inspect active listeners, page views, song plays, and average engagement time.
            </p>
          </div>
          <BarChart3 size={18} color="var(--theme-elevation-500)" />
        </div>
        <TrafficTrendChart data={data.dailyTrend} />
      </div>

      {/* Views Breakdown + New vs Returning */}
      <div className="ga-grid-2">
        <div className="ga-card">
          <div className="ga-card-head">
            <div>
              <div className="ga-card-kicker">Usage Distribution</div>
              <h3 className="ga-card-title">App Views &amp; Telemetry Sources</h3>
              <p className="ga-card-desc">
                Where listeners spend time across Stage, Discover, Search, Community, and Profile.
              </p>
            </div>
          </div>
          <ViewsBreakdownChart views={data.activeViews} sources={data.telemetrySources} />
        </div>

        <div className="ga-card">
          <div className="ga-card-head">
            <div>
              <div className="ga-card-kicker">Audience</div>
              <h3 className="ga-card-title">New vs Returning Listeners</h3>
              <p className="ga-card-desc">
                First-time visitors compared to returning listeners ({data.registrations.totalRegisteredUsers}{' '}
                registered accounts total).
              </p>
            </div>
          </div>
          <NewVsReturningDonut items={data.audienceSegments} />
        </div>
      </div>

      {/* Geography: Interactive World Map + Countries/Cities List */}
      <div className="ga-card">
        <div className="ga-card-head">
          <div>
            <div className="ga-card-kicker">Geography</div>
            <h3 className="ga-card-title">Visitor Locations</h3>
            <p className="ga-card-desc">
              Global distribution of active listeners by country and city.
            </p>
          </div>
        </div>

        <div className="ga-grid-map">
          <WorldUserMap
            countries={validCountries}
            cities={data.cities}
            selectedCountryId={selectedCountryId}
            onSelectCountry={setSelectedCountryId}
          />

          <div className="ga-region-panel">
            <div className="ga-segmented" role="tablist" aria-label="Region list">
              <button
                type="button"
                role="tab"
                aria-selected={regionTab === 'countries'}
                className={regionTab === 'countries' ? 'is-active' : ''}
                onClick={() => setRegionTab('countries')}
              >
                Countries ({displayCountries.length})
              </button>
              <button
                type="button"
                role="tab"
                aria-selected={regionTab === 'cities'}
                className={regionTab === 'cities' ? 'is-active' : ''}
                onClick={() => setRegionTab('cities')}
              >
                Cities ({data.cities.length})
              </button>
            </div>

            <div className="ga-region-list">
              {regionTab === 'countries' ? (
                displayCountries.length > 0 ? (
                  displayCountries.map((c) => {
                    const isSelected =
                      selectedCountryId?.toUpperCase() === c.countryId.toUpperCase();
                    return (
                      <div
                        key={c.countryId}
                        className="ga-bar-row"
                        style={{
                          cursor: c.countryId !== 'UNKNOWN' ? 'pointer' : 'default',
                          opacity: selectedCountryId && !isSelected ? 0.55 : 1,
                        }}
                        onClick={() => {
                          if (c.countryId === 'UNKNOWN') return;
                          setSelectedCountryId(isSelected ? null : c.countryId);
                        }}
                      >
                        <div className="ga-bar-meta">
                          <span className="ga-bar-name">
                            <span>{countryCodeToFlag(c.countryId)}</span>
                            <span>{c.countryName}</span>
                          </span>
                          <span className="ga-bar-nums">
                            <strong>{c.activeUsers.toLocaleString()}</strong> ({c.sharePct}%)
                          </span>
                        </div>
                        <div className="ga-bar-track">
                          <div
                            className="ga-bar-fill"
                            style={{
                              width: `${Math.max(4, (c.activeUsers / maxCountryUsers) * 100)}%`,
                              background: '#10b981',
                            }}
                          />
                        </div>
                      </div>
                    );
                  })
                ) : (
                  <div style={{ fontSize: 13, color: 'var(--ga-muted)' }}>
                    No country data yet.
                  </div>
                )
              ) : data.cities.length > 0 ? (
                data.cities.map((city) => (
                  <div
                    key={`${city.city}-${city.countryId}`}
                    className="ga-bar-row"
                    style={{ cursor: 'pointer' }}
                    onClick={() => setSelectedCountryId(city.countryId)}
                  >
                    <div className="ga-bar-meta">
                      <span className="ga-bar-name">
                        <span>{countryCodeToFlag(city.countryId)}</span>
                        <span>{city.city}</span>
                      </span>
                      <span className="ga-bar-nums">
                        <strong>{city.activeUsers.toLocaleString()}</strong> ({city.sharePct}%)
                      </span>
                    </div>
                    <div className="ga-bar-track">
                      <div
                        className="ga-bar-fill"
                        style={{
                          width: `${Math.max(4, (city.activeUsers / maxCityUsers) * 100)}%`,
                          background: '#10b981',
                        }}
                      />
                    </div>
                  </div>
                ))
              ) : (
                <div style={{ fontSize: 13, color: 'var(--ga-muted)' }}>No city data yet.</div>
              )}
            </div>
          </div>
        </div>
      </div>

      {/* Key Events & Interactions */}
      <div className="ga-card">
        <div className="ga-card-head">
          <div>
            <div className="ga-card-kicker">Product Key Events &amp; Interactions</div>
            <h3 className="ga-card-title">Plays, Favorites, Playlists &amp; Button Clicks</h3>
            <p className="ga-card-desc">
              Core Z Music listener actions alongside tracked UI clicks and top played tracks.
            </p>
          </div>
        </div>

        {/* 4 Key Event Mini Cards */}
        <div className="ga-kpi-grid" style={{ marginBottom: 16 }}>
          <div className="ga-subcard">
            <div className="ga-kpi-label">
              <span>Song Plays</span>
              <span className="ga-badge ga-badge--key">Key Event</span>
            </div>
            <div className="ga-kpi-value" style={{ fontSize: 24 }}>
              {data.songListeningDuration.totalSongPlays.toLocaleString()}
            </div>
          </div>

          <div className="ga-subcard">
            <div className="ga-kpi-label">
              <span>Favorite Adds</span>
              <span className="ga-badge ga-badge--blue">Key Event</span>
            </div>
            <div className="ga-kpi-value" style={{ fontSize: 24 }}>
              {data.favoriteSongs.totalFavoriteAdds.toLocaleString()}
            </div>
          </div>

          <div className="ga-subcard">
            <div className="ga-kpi-label">
              <span>Playlists Created</span>
              <span className="ga-badge ga-badge--violet">Key Event</span>
            </div>
            <div className="ga-kpi-value" style={{ fontSize: 24 }}>
              {data.playlists.createdInRange.toLocaleString()}
            </div>
          </div>

          <div className="ga-subcard">
            <div className="ga-kpi-label">
              <span>Account Sign Ups</span>
              <span className="ga-badge ga-badge--amber">Key Event</span>
            </div>
            <div className="ga-kpi-value" style={{ fontSize: 24 }}>
              {data.registrations.newUsersInRange.toLocaleString()}
            </div>
          </div>
        </div>

        {/* Button Clicks Highlight Banner */}
        <div className="ga-share-hero">
          <div>
            <div
              style={{
                fontSize: 11,
                fontWeight: 700,
                letterSpacing: '0.08em',
                color: '#10b981',
                textTransform: 'uppercase',
              }}
            >
              Button Clicks
            </div>
            <div style={{ fontSize: 22, fontWeight: 700, marginTop: 2 }}>
              {data.buttonClicks.totalClicks.toLocaleString()} button clicks
            </div>
            <div style={{ fontSize: 12, color: 'var(--ga-muted)' }}>
              Across {data.buttonClicks.uniqueButtons.toLocaleString()} unique interactive controls
            </div>
          </div>

          <div className="ga-pill-grid">
            {data.buttonClicks.byButton.slice(0, 6).map((btn) => (
              <span key={btn.buttonName} className="ga-method-pill">
                <span>{btn.buttonLabel || btn.buttonName}</span>
                <strong>{btn.count.toLocaleString()}</strong>
              </span>
            ))}
          </div>
        </div>

        {/* Tracked Actions + Top Played Songs */}
        <div className="ga-grid-2" style={{ marginBottom: 0 }}>
          <div>
            <h4 style={{ margin: '0 0 12px', fontSize: 14, fontWeight: 700 }}>Tracked Actions</h4>
            <TrackedActionsBarList actions={data.trackedActions} />
          </div>

          <div>
            <h4 style={{ margin: '0 0 12px', fontSize: 14, fontWeight: 700 }}>
              Top Played &amp; Listened Songs
            </h4>
            {topSongs.length > 0 ? (
              <div className="ga-table-wrap">
                <table className="ga-table">
                  <thead>
                    <tr>
                      <th>Track</th>
                      <th className="ga-num">Plays</th>
                      <th className="ga-num">Listen Time</th>
                    </tr>
                  </thead>
                  <tbody>
                    {topSongs.map((song, idx) => (
                      <tr key={`${song.title}-${idx}`}>
                        <td>
                          <div style={{ fontWeight: 600 }}>{song.title}</div>
                          <div style={{ fontSize: 11.5, color: 'var(--ga-muted)' }}>
                            {song.artist}
                          </div>
                        </td>
                        <td className="ga-num" style={{ color: '#10b981', fontWeight: 700 }}>
                          {song.plays.toLocaleString()}
                        </td>
                        <td className="ga-num">{formatDuration(song.listenSeconds)}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            ) : (
              <div style={{ padding: '20px 0', color: 'var(--ga-muted)', fontSize: 13 }}>
                No song plays recorded in this range yet.
              </div>
            )}
          </div>
        </div>
      </div>

      {/* Top Pages & Views Table */}
      <div className="ga-card">
        <div className="ga-card-head">
          <div>
            <div className="ga-card-kicker">Engagement</div>
            <h3 className="ga-card-title">Top Pages &amp; Views</h3>
            <p className="ga-card-desc">
              Most visited paths with active listeners, event volume, and average engagement duration.
            </p>
          </div>
        </div>

        {data.topPages.length > 0 ? (
          <div className="ga-table-wrap">
            <table className="ga-table">
              <thead>
                <tr>
                  <th>Page</th>
                  <th className="ga-num">Page Views</th>
                  <th className="ga-num">Active Listeners</th>
                  <th className="ga-num">Events</th>
                  <th className="ga-num">Avg Engagement</th>
                </tr>
              </thead>
              <tbody>
                {data.topPages.map((page) => (
                  <tr key={page.path}>
                    <td>
                      <div style={{ fontWeight: 600, textTransform: 'capitalize' }}>
                        {page.view}
                      </div>
                      <div className="ga-path">{page.path}</div>
                    </td>
                    <td className="ga-num" style={{ fontWeight: 700 }}>
                      {page.pageViews.toLocaleString()}
                    </td>
                    <td className="ga-num">{page.activeUsers.toLocaleString()}</td>
                    <td className="ga-num" style={{ color: '#10b981', fontWeight: 600 }}>
                      {page.events.toLocaleString()}
                    </td>
                    <td className="ga-num">{formatDuration(page.avgDurationSeconds)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ) : (
          <div style={{ padding: '20px 0', color: 'var(--ga-muted)', fontSize: 13 }}>
            No page views recorded in this range yet.
          </div>
        )}
      </div>
    </div>
  );
}
