'use client';

import React, { useState } from 'react';
import type {
  AudienceSegmentItem,
  DailyTrendPoint,
  TrackedActionItem,
  ViewBreakdownItem,
} from '../../lib/telemetryInsights';

export function formatDuration(seconds: number): string {
  const safe = Math.max(0, Math.round(seconds));
  const hrs = Math.floor(safe / 3600);
  const mins = Math.floor((safe % 3600) / 60);
  const secs = safe % 60;
  if (hrs > 0) return `${hrs}h ${mins}m`;
  if (mins === 0) return `${secs}s`;
  return `${mins}m ${secs.toString().padStart(2, '0')}s`;
}

const BAR_COLORS = [
  '#10b981',
  '#3b82f6',
  '#8b5cf6',
  '#f59e0b',
  '#ec4899',
  '#06b6d4',
  '#64748b',
];

export function TrafficTrendChart({ data }: { data: DailyTrendPoint[] }) {
  const [hoverIdx, setHoverIdx] = useState<number | null>(null);

  if (!data.length) {
    return (
      <div
        style={{
          padding: '36px 0',
          textAlign: 'center',
          color: 'var(--ga-muted)',
          fontSize: 13,
        }}
      >
        No traffic trend data available for this period yet.
      </div>
    );
  }

  const W = 860;
  const H = 240;
  const padL = 44;
  const padR = 16;
  const padT = 18;
  const padB = 30;
  const plotW = W - padL - padR;
  const plotH = H - padT - padB;

  const maxY = Math.max(
    10,
    ...data.map((d) => Math.max(d.pageViews, d.activeUsers, d.events))
  );
  const niceMax = Math.ceil(maxY / 10) * 10;

  const xAt = (i: number) =>
    data.length === 1 ? padL + plotW / 2 : padL + (i / (data.length - 1)) * plotW;
  const yAt = (val: number) => padT + plotH - (val / niceMax) * plotH;

  const buildLine = (values: number[]) =>
    values
      .map((v, i) => `${i === 0 ? 'M' : 'L'} ${xAt(i).toFixed(1)} ${yAt(v).toFixed(1)}`)
      .join(' ');

  const buildArea = (values: number[]) => {
    const line = buildLine(values);
    const lastX = xAt(values.length - 1).toFixed(1);
    const firstX = xAt(0).toFixed(1);
    const baseY = (padT + plotH).toFixed(1);
    return `${line} L ${lastX} ${baseY} L ${firstX} ${baseY} Z`;
  };

  const primarySeries = data.map((d) => (d.pageViews > 0 ? d.pageViews : d.events));
  const viewsPath = buildLine(primarySeries);
  const viewsArea = buildArea(primarySeries);
  const usersPath = buildLine(data.map((d) => d.activeUsers));
  const usersArea = buildArea(data.map((d) => d.activeUsers));

  const yTicks = [0, 0.25, 0.5, 0.75, 1].map((t) => Math.round(niceMax * t));
  const xStep = Math.max(1, Math.ceil(data.length / 7));

  const hovered = hoverIdx !== null ? data[hoverIdx] : null;

  return (
    <div style={{ position: 'relative' }}>
      <div
        style={{
          display: 'flex',
          alignItems: 'center',
          gap: 16,
          marginBottom: 10,
          fontSize: 12,
          color: 'var(--ga-muted)',
          flexWrap: 'wrap',
        }}
      >
        <span style={{ display: 'inline-flex', alignItems: 'center', gap: 6 }}>
          <span style={{ width: 10, height: 3, borderRadius: 2, background: '#3b82f6' }} />
          Page Views &amp; Events
        </span>
        <span style={{ display: 'inline-flex', alignItems: 'center', gap: 6 }}>
          <span style={{ width: 10, height: 3, borderRadius: 2, background: '#10b981' }} />
          Active Listeners
        </span>
        {hovered && (
          <span style={{ marginLeft: 'auto', color: 'var(--ga-text)', fontWeight: 600 }}>
            {hovered.label}: {hovered.activeUsers.toLocaleString()} listeners ·{' '}
            {hovered.pageViews.toLocaleString()} views · {hovered.songPlays.toLocaleString()} plays ·
            avg {formatDuration(hovered.avgEngagementSeconds)}
          </span>
        )}
      </div>

      <svg
        viewBox={`0 0 ${W} ${H}`}
        style={{ width: '100%', height: 'auto', display: 'block' }}
        onMouseLeave={() => setHoverIdx(null)}
      >
        <defs>
          <linearGradient id="ga-views-fill" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor="#3b82f6" stopOpacity="0.22" />
            <stop offset="100%" stopColor="#3b82f6" stopOpacity="0" />
          </linearGradient>
          <linearGradient id="ga-users-fill" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor="#10b981" stopOpacity="0.28" />
            <stop offset="100%" stopColor="#10b981" stopOpacity="0" />
          </linearGradient>
        </defs>

        {yTicks.map((tick) => {
          const y = yAt(tick);
          return (
            <g key={tick}>
              <line
                x1={padL}
                x2={W - padR}
                y1={y}
                y2={y}
                stroke="var(--theme-elevation-150)"
                strokeDasharray="3 3"
              />
              <text
                x={padL - 8}
                y={y + 4}
                textAnchor="end"
                fontSize="10.5"
                fill="var(--theme-elevation-500)"
              >
                {tick}
              </text>
            </g>
          );
        })}

        <path d={viewsArea} fill="url(#ga-views-fill)" />
        <path
          d={viewsPath}
          fill="none"
          stroke="#3b82f6"
          strokeWidth="2.2"
          strokeLinejoin="round"
        />

        <path d={usersArea} fill="url(#ga-users-fill)" />
        <path
          d={usersPath}
          fill="none"
          stroke="#10b981"
          strokeWidth="2.4"
          strokeLinejoin="round"
        />

        {data.map((d, i) => {
          if (i % xStep !== 0 && i !== data.length - 1) return null;
          return (
            <text
              key={d.date}
              x={xAt(i)}
              y={H - 8}
              textAnchor="middle"
              fontSize="10.5"
              fill="var(--theme-elevation-500)"
            >
              {d.label}
            </text>
          );
        })}

        {hoverIdx !== null && hovered && (
          <g>
            <line
              x1={xAt(hoverIdx)}
              x2={xAt(hoverIdx)}
              y1={padT}
              y2={padT + plotH}
              stroke="var(--theme-elevation-400)"
              strokeDasharray="3 3"
            />
            <circle
              cx={xAt(hoverIdx)}
              cy={yAt(primarySeries[hoverIdx])}
              r="4.5"
              fill="#3b82f6"
              stroke="var(--theme-bg)"
              strokeWidth="2"
            />
            <circle
              cx={xAt(hoverIdx)}
              cy={yAt(hovered.activeUsers)}
              r="4.5"
              fill="#10b981"
              stroke="var(--theme-bg)"
              strokeWidth="2"
            />
          </g>
        )}

        {data.map((d, i) => {
          const colW = plotW / Math.max(1, data.length);
          return (
            <rect
              key={`hit-${d.date}`}
              x={xAt(i) - colW / 2}
              y={padT}
              width={colW}
              height={plotH}
              fill="transparent"
              onMouseEnter={() => setHoverIdx(i)}
            />
          );
        })}
      </svg>
    </div>
  );
}

export function ViewsBreakdownChart({
  views,
  sources,
}: {
  views: ViewBreakdownItem[];
  sources: ViewBreakdownItem[];
}) {
  const [mode, setMode] = useState<'view' | 'source'>('view');
  const list = mode === 'view' ? views : sources;

  if (!views.length && !sources.length) {
    return (
      <div
        style={{
          padding: '24px 0',
          textAlign: 'center',
          color: 'var(--ga-muted)',
          fontSize: 13,
        }}
      >
        No view or source data recorded for this period yet.
      </div>
    );
  }

  const maxEvents = Math.max(1, ...list.map((i) => i.events));

  return (
    <div>
      <div style={{ display: 'flex', justifyContent: 'flex-end', marginBottom: 14 }}>
        <div className="ga-segmented" role="tablist" aria-label="Traffic breakdown">
          <button
            type="button"
            role="tab"
            aria-selected={mode === 'view'}
            className={mode === 'view' ? 'is-active' : ''}
            onClick={() => setMode('view')}
          >
            By App View ({views.length})
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={mode === 'source'}
            className={mode === 'source' ? 'is-active' : ''}
            onClick={() => setMode('source')}
          >
            By Source ({sources.length})
          </button>
        </div>
      </div>

      <div className="ga-bar-list">
        {list.map((item, idx) => (
          <div key={item.name} className="ga-bar-row">
            <div className="ga-bar-meta">
              <span className="ga-bar-name">
                <span
                  style={{
                    width: 9,
                    height: 9,
                    borderRadius: 3,
                    background: BAR_COLORS[idx % BAR_COLORS.length],
                    flexShrink: 0,
                  }}
                />
                {item.name}
              </span>
              <span className="ga-bar-nums">
                <strong>{item.events.toLocaleString()}</strong> events ·{' '}
                {item.uniqueVisitors.toLocaleString()} listeners ({item.sharePct}%)
              </span>
            </div>
            <div className="ga-bar-track">
              <div
                className="ga-bar-fill"
                style={{
                  width: `${Math.max(3, (item.events / maxEvents) * 100)}%`,
                  background: BAR_COLORS[idx % BAR_COLORS.length],
                }}
              />
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}

export function NewVsReturningDonut({ items }: { items: AudienceSegmentItem[] }) {
  const newItem = items.find((i) => i.segment === 'New') || {
    segment: 'New' as const,
    users: 0,
    sessions: 0,
    sharePct: 0,
  };
  const retItem = items.find((i) => i.segment === 'Returning') || {
    segment: 'Returning' as const,
    users: 0,
    sessions: 0,
    sharePct: 0,
  };

  const totalUsers = newItem.users + retItem.users;
  const radius = 56;
  const circumference = 2 * Math.PI * radius;
  const newArc = totalUsers > 0 ? (newItem.users / totalUsers) * circumference : circumference;
  const retArc = totalUsers > 0 ? (retItem.users / totalUsers) * circumference : 0;

  return (
    <div className="ga-donut-wrap">
      <svg width="150" height="150" viewBox="0 0 150 150" style={{ flexShrink: 0 }}>
        <circle
          cx="75"
          cy="75"
          r={radius}
          fill="none"
          stroke="var(--theme-elevation-150)"
          strokeWidth="16"
        />
        {totalUsers > 0 && (
          <>
            <circle
              cx="75"
              cy="75"
              r={radius}
              fill="none"
              stroke="#3b82f6"
              strokeWidth="16"
              strokeDasharray={`${newArc} ${circumference}`}
              transform="rotate(-90 75 75)"
            />
            <circle
              cx="75"
              cy="75"
              r={radius}
              fill="none"
              stroke="#10b981"
              strokeWidth="16"
              strokeDasharray={`${retArc} ${circumference}`}
              strokeDashoffset={-newArc}
              transform="rotate(-90 75 75)"
            />
          </>
        )}
        <text
          x="75"
          y="72"
          textAnchor="middle"
          fontSize="22"
          fontWeight="700"
          fill="var(--theme-text)"
        >
          {totalUsers.toLocaleString()}
        </text>
        <text
          x="75"
          y="90"
          textAnchor="middle"
          fontSize="11"
          fill="var(--theme-elevation-500)"
        >
          Total Listeners
        </text>
      </svg>

      <div className="ga-donut-legend">
        <div className="ga-donut-item">
          <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
            <span className="ga-donut-swatch" style={{ background: '#3b82f6' }} />
            <div>
              <div style={{ fontWeight: 700, fontSize: 13 }}>New Listeners</div>
              <div style={{ fontSize: 11.5, color: 'var(--ga-muted)' }}>
                {newItem.sessions.toLocaleString()} sessions
              </div>
            </div>
          </div>
          <div style={{ textAlign: 'right' }}>
            <div style={{ fontWeight: 700, fontSize: 15 }}>{newItem.users.toLocaleString()}</div>
            <div style={{ fontSize: 11.5, color: '#60a5fa', fontWeight: 600 }}>
              {newItem.sharePct}%
            </div>
          </div>
        </div>

        <div className="ga-donut-item">
          <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
            <span className="ga-donut-swatch" style={{ background: '#10b981' }} />
            <div>
              <div style={{ fontWeight: 700, fontSize: 13 }}>Returning Listeners</div>
              <div style={{ fontSize: 11.5, color: 'var(--ga-muted)' }}>
                {retItem.sessions.toLocaleString()} sessions
              </div>
            </div>
          </div>
          <div style={{ textAlign: 'right' }}>
            <div style={{ fontWeight: 700, fontSize: 15 }}>{retItem.users.toLocaleString()}</div>
            <div style={{ fontSize: 11.5, color: '#10b981', fontWeight: 600 }}>
              {retItem.sharePct}%
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}

export function TrackedActionsBarList({ actions }: { actions: TrackedActionItem[] }) {
  if (!actions.length) {
    return (
      <div style={{ padding: '20px 0', color: 'var(--ga-muted)', fontSize: 13 }}>
        No tracked telemetry actions yet.
      </div>
    );
  }

  const maxCount = Math.max(1, ...actions.map((a) => a.count));

  return (
    <div className="ga-bar-list">
      {actions.map((action) => (
        <div key={action.eventName} className="ga-bar-row">
          <div className="ga-bar-meta">
            <span className="ga-bar-name">
              <span>{action.label}</span>
              {action.isKeyEvent && <span className="ga-badge--amber ga-badge">Key Event</span>}
            </span>
            <span className="ga-bar-nums">
              <strong>{action.count.toLocaleString()}</strong> events ·{' '}
              {action.uniqueUsers.toLocaleString()} users
            </span>
          </div>
          <div className="ga-bar-track">
            <div
              className="ga-bar-fill"
              style={{
                width: `${Math.max(3, (action.count / maxCount) * 100)}%`,
                background: action.isKeyEvent ? '#10b981' : '#3b82f6',
              }}
            />
          </div>
        </div>
      ))}
    </div>
  );
}
