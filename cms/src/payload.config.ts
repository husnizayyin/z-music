import path from 'path';
import { fileURLToPath } from 'url';
import { buildConfig } from 'payload';
import { postgresAdapter } from '@payloadcms/db-postgres';
import { lexicalEditor } from '@payloadcms/richtext-lexical';
import sharp from 'sharp';
import { Users } from './collections/Users';
import { Roles } from './collections/Roles';
import { Modules } from './collections/Modules';
import { Playlists } from './collections/Playlists';
import { Queues } from './collections/Queues';
import { Follows } from './collections/Follows';
import { Activities } from './collections/Activities';
import { TelemetryEvents } from './collections/TelemetryEvents';
import { zmusicEndpoints } from './endpoints/zmusic';

const filename = fileURLToPath(import.meta.url);
const dirname = path.dirname(filename);

const frontendUrl = process.env.FRONTEND_URL || 'http://localhost:5173';
const serverUrl =
  process.env.NEXT_PUBLIC_SERVER_URL ||
  (process.env.VERCEL_PROJECT_PRODUCTION_URL
    ? `https://${process.env.VERCEL_PROJECT_PRODUCTION_URL}`
    : process.env.VERCEL_URL
      ? `https://${process.env.VERCEL_URL}`
      : 'http://localhost:3001');

const allowedOrigins = Array.from(
  new Set(
    [
      frontendUrl,
      serverUrl,
      process.env.VERCEL_URL ? `https://${process.env.VERCEL_URL}` : '',
      process.env.VERCEL_PROJECT_PRODUCTION_URL
        ? `https://${process.env.VERCEL_PROJECT_PRODUCTION_URL}`
        : '',
      'http://localhost:5173',
      'http://localhost:3001',
      'http://127.0.0.1:5173',
      'http://127.0.0.1:3001',
    ].filter(Boolean)
  )
);

const databaseUri =
  process.env.DATABASE_URI ||
  process.env.DATABASE_URL ||
  process.env.POSTGRES_URL ||
  '';

const payloadSecret = (process.env.PAYLOAD_SECRET || '').trim();
if (!payloadSecret && process.env.NODE_ENV === 'production') {
  throw new Error('PAYLOAD_SECRET environment variable must be set in production.');
}

export default buildConfig({
  serverURL: serverUrl,
  admin: {
    user: Users.slug,
    meta: {
      titleSuffix: ' — Z Music CMS',
    },
    importMap: {
      baseDir: path.resolve(dirname),
    },
    components: {
      beforeNavLinks: ['./components/analytics/AnalyticsNavLink#AnalyticsNavLink'],
      beforeDashboard: [
        './components/analytics/AnalyticsDashboardBanner#AnalyticsDashboardBanner',
      ],
      views: {
        analytics: {
          Component: './components/analytics/AnalyticsView#AnalyticsView',
          path: '/analytics',
          meta: {
            title: 'Telemetry Analytics',
          },
        },
      },
    },
  },
  cors: allowedOrigins,
  csrf: allowedOrigins,
  collections: [Users, Roles, Modules, Playlists, Queues, Follows, Activities, TelemetryEvents],
  endpoints: zmusicEndpoints,
  editor: lexicalEditor({}),
  secret: payloadSecret || 'zmusic-dev-only-secret-do-not-use-in-prod',
  typescript: {
    outputFile: path.resolve(dirname, 'payload-types.ts'),
  },
  db: postgresAdapter({
    push: process.env.NODE_ENV !== 'production',
    pool: {
      connectionString: databaseUri,
    },
  }),
  sharp,
});
