import type { CollectionConfig } from 'payload';
import { reqHasPermission } from '../lib/rbac';

export const Modules: CollectionConfig = {
  slug: 'modules',
  admin: {
    useAsTitle: 'label',
    defaultColumns: ['label', 'slug', 'category', 'isSystem', 'isActive'],
    group: 'Access Control',
  },
  access: {
    read: () => true,
    create: ({ req }) => reqHasPermission(req, 'modules', 'create'),
    update: ({ req }) => reqHasPermission(req, 'modules', 'update'),
    delete: ({ req }) => reqHasPermission(req, 'modules', 'delete'),
  },
  fields: [
    {
      name: 'slug',
      type: 'text',
      required: true,
      unique: true,
      index: true,
      validate: (value: unknown) => {
        if (typeof value !== 'string' || !/^[a-z0-9_-]{2,48}$/.test(value.trim())) {
          return 'Module slug must be 2-48 lowercase letters, numbers, underscores, or hyphens.';
        }
        return true;
      },
    },
    {
      name: 'label',
      type: 'text',
      required: true,
    },
    {
      name: 'description',
      type: 'textarea',
    },
    {
      name: 'category',
      type: 'select',
      required: true,
      defaultValue: 'custom',
      options: [
        { label: 'Core', value: 'core' },
        { label: 'Playback', value: 'playback' },
        { label: 'Social', value: 'social' },
        { label: 'Administration', value: 'administration' },
        { label: 'Custom', value: 'custom' },
      ],
    },
    {
      name: 'isSystem',
      type: 'checkbox',
      defaultValue: false,
      admin: {
        description: 'System modules are built into Z Music and cannot be deleted.',
      },
    },
    {
      name: 'isActive',
      type: 'checkbox',
      defaultValue: true,
    },
  ],
  hooks: {
    beforeValidate: [
      ({ data }) => {
        if (data?.slug && typeof data.slug === 'string') {
          data.slug = data.slug.trim().toLowerCase();
        }
        return data;
      },
    ],
    beforeDelete: [
      async ({ req, id }) => {
        const doc = await req.payload.findByID({
          collection: 'modules',
          id,
          overrideAccess: true,
        });
        if (doc?.isSystem) {
          throw new Error('System modules cannot be deleted.');
        }
      },
    ],
  },
};
