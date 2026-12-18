import type { PayloadRequest } from 'payload';

type GaParamValue = string | number | boolean;

const GA4_COLLECT_URL = 'https://www.google-analytics.com/mp/collect';

export const ALLOWED_CLIENT_TELEMETRY_EVENTS = new Set([
  'page_view',
  'visitor_session_start',
  'visit_duration',
  'song_listen_duration',
  'favorite_song_add',
  'favorite_song_remove',
  'song_play',
  'button_click',
  'playlist_created',
  'sign_up',
]);

function readHeader(req: PayloadRequest, name: string): string {
  try {
    const val = req.headers?.get?.(name);
    return val ? val.trim() : '';
  } catch {
    return '';
  }
}

function parseGaCookie(cookieHeader: string): string {
  const match = cookieHeader.match(/(?:^|;\s*)_ga=GA\d+\.\d+\.(\d+\.\d+)/);
  return match?.[1] || '';
}

export function extractGaClientId(req: PayloadRequest, explicitClientId?: string): string {
  if (explicitClientId && explicitClientId.trim()) {
    return explicitClientId.trim().slice(0, 64);
  }
  const fromHeader = readHeader(req, 'x-ga-client-id');
  if (fromHeader) return fromHeader.slice(0, 64);

  const fromCookie = parseGaCookie(readHeader(req, 'cookie'));
  if (fromCookie) return fromCookie;

  if (req.user?.id) {
    return `user.${String(req.user.id)}`;
  }
  return `srv.${Math.floor(Math.random() * 2147483647)}.${Math.floor(Date.now() / 1000)}`;
}

export function extractGeoContext(req: PayloadRequest): {
  country: string;
  region: string;
  city: string;
} {
  const country =
    readHeader(req, 'x-vercel-ip-country') ||
    readHeader(req, 'cf-ipcountry') ||
    readHeader(req, 'x-country-code') ||
    '';
  const region = readHeader(req, 'x-vercel-ip-country-region') || '';
  const city = readHeader(req, 'x-vercel-ip-city') || '';
  return { country, region, city };
}

function sanitizeParams(
  raw: Record<string, unknown>
): Record<string, GaParamValue> {
  const out: Record<string, GaParamValue> = {};
  for (const [key, val] of Object.entries(raw)) {
    if (!/^[a-zA-Z0-9_]{1,40}$/.test(key)) continue;
    if (typeof val === 'string' && val.length > 0) {
      out[key] = val.slice(0, 100);
    } else if (typeof val === 'number' && Number.isFinite(val)) {
      out[key] = val;
    } else if (typeof val === 'boolean') {
      out[key] = val;
    }
  }
  return out;
}

export async function sendGa4ServerEvent(
  req: PayloadRequest,
  input: {
    name: string;
    params?: Record<string, unknown>;
    userId?: string | number | null;
    clientId?: string;
    source?: 'backend' | 'web_beacon';
  }
): Promise<boolean> {
  const measurementId = (process.env.GA4_MEASUREMENT_ID || '').trim();
  const apiSecret = (process.env.GA4_API_SECRET || '').trim();
  if (!measurementId || !apiSecret) return false;

  const clientId = extractGaClientId(req, input.clientId);
  const geo = extractGeoContext(req);
  const params = sanitizeParams({
    engagement_time_msec: 100,
    ...(input.params || {}),
    access_country: geo.country || undefined,
    access_region: geo.region || undefined,
    access_city: geo.city || undefined,
    telemetry_source: input.source || 'backend',
  });

  const payload: Record<string, unknown> = {
    client_id: clientId,
    events: [
      {
        name: input.name,
        params,
      },
    ],
  };

  const resolvedUserId = input.userId ?? req.user?.id ?? null;
  if (resolvedUserId !== null && resolvedUserId !== undefined && String(resolvedUserId) !== '') {
    payload.user_id = String(resolvedUserId);
  }

  const url = `${GA4_COLLECT_URL}?measurement_id=${encodeURIComponent(measurementId)}&api_secret=${encodeURIComponent(apiSecret)}`;

  try {
    const res = await fetch(url, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
      signal: AbortSignal.timeout(4000),
    });
    return res.ok;
  } catch {
    return false;
  }
}
