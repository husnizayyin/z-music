'use client';

import React from 'react';
import Link from 'next/link';
import { ArrowUpRight, BarChart3 } from 'lucide-react';
import './analytics.css';

export function AnalyticsDashboardBanner() {
  return (
    <div className="ga-dashboard-cta">
      <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
        <div
          style={{
            width: 38,
            height: 38,
            borderRadius: 10,
            background: 'rgba(16, 185, 129, 0.14)',
            color: '#10b981',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            flexShrink: 0,
          }}
        >
          <BarChart3 size={19} />
        </div>
        <div>
          <div style={{ fontWeight: 700, fontSize: 14 }}>Z Music Telemetry &amp; Analytics</div>
          <div style={{ fontSize: 12.5, color: 'var(--theme-elevation-500)' }}>
            Live listener activity, song plays, button clicks, top pages, and global visitor locations.
          </div>
        </div>
      </div>

      <Link href="/admin/analytics" className="ga-dashboard-cta-btn">
        <span>Open Analytics</span>
        <ArrowUpRight size={14} />
      </Link>
    </div>
  );
}
