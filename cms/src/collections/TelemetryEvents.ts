import type { CollectionConfig } from 'payload';
import { reqHasPermission } from '../lib/rbac';

export const TelemetryEvents: CollectionConfig = {
  slug: 'telemetry-events',
  admin: {
    useAsTitle: 'eventName',
    defaultColumns: [
      'eventName',
      'clientId',
      'country',
      'trackTitle',
      'buttonName',
      'durationSeconds',
      'createdAt',
    ],
    group: 'Analytics',
  },
  access: {
    read: async ({ req }) =>
      (await reqHasPermission(req, 'roles', 'read')) ||
      (await reqHasPermission(req, 'analytics', 'read')),
    create: ({ req }) => reqHasPermission(req, 'roles', 'manageAll'),
    update: ({ req }) => reqHasPermission(req, 'roles', 'manageAll'),
    delete: ({ req }) => reqHasPermission(req, 'roles', 'manageAll'),
  },
  fields: [
    {
      name: 'eventName',
      type: 'text',
      required: true,
      index: true,
    },
    {
      name: 'clientId',
      type: 'text',
      required: true,
      index: true,
    },
    {
      name: 'user',
      type: 'relationship',
      relationTo: 'users',
      index: true,
    },
    {
      name: 'country',
      type: 'text',
      index: true,
    },
    {
      name: 'region',
      type: 'text',
    },
    {
      name: 'city',
      type: 'text',
    },
    {
      name: 'pagePath',
      type: 'text',
      index: true,
    },
    {
      name: 'activeView',
      type: 'text',
    },
    {
      name: 'buttonName',
      type: 'text',
      index: true,
    },
    {
      name: 'buttonLabel',
      type: 'text',
    },
    {
      name: 'buttonSection',
      type: 'text',
    },
    {
      name: 'trackId',
      type: 'text',
      index: true,
    },
    {
      name: 'videoId',
      type: 'text',
    },
    {
      name: 'trackTitle',
      type: 'text',
    },
    {
      name: 'trackArtist',
      type: 'text',
    },
    {
      name: 'playlistId',
      type: 'text',
    },
    {
      name: 'playlistName',
      type: 'text',
    },
    {
      name: 'durationSeconds',
      type: 'number',
      defaultValue: 0,
    },
    {
      name: 'source',
      type: 'select',
      defaultValue: 'web_beacon',
      options: [
        { label: 'Web Beacon', value: 'web_beacon' },
        { label: 'Backend', value: 'backend' },
      ],
    },
    {
      name: 'metadata',
      type: 'json',
    },
  ],
};
