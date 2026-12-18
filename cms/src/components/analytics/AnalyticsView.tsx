import React from 'react';
import type { AdminViewServerProps } from 'payload';
import { DefaultTemplate } from '@payloadcms/next/templates';
import { computeRealtimeInsights } from '../../lib/telemetryInsights';
import { AnalyticsDashboardClient } from './AnalyticsDashboardClient';

export async function AnalyticsView({
  initPageResult,
  params,
  searchParams,
}: AdminViewServerProps) {
  const { req, permissions, visibleEntities } = initPageResult;

  if (!req.user) {
    return (
      <div style={{ padding: 32 }}>
        <h2>Unauthorized</h2>
        <p>Please log in to Payload Admin to view Z Music Telemetry Analytics.</p>
      </div>
    );
  }

  const initialData = await computeRealtimeInsights(req.payload, '28d');

  return (
    <DefaultTemplate
      i18n={req.i18n}
      locale={initPageResult.locale}
      params={params}
      payload={req.payload}
      permissions={permissions}
      searchParams={searchParams}
      user={req.user}
      visibleEntities={visibleEntities}
    >
      <AnalyticsDashboardClient initialData={initialData} />
    </DefaultTemplate>
  );
}
