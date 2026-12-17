import type { CollectionConfig } from 'payload';
import { reqHasPermission } from '../lib/rbac';

export const Roles: CollectionConfig = {
  slug: 'roles',
  admin: {
    useAsTitle: 'name',
    defaultColumns: ['name', 'slug', 'canAccessAdminPanel', 'isSystem'],
    group: 'Access Control',
  },
  access: {
    read: () => true,
    create: ({ req }) => reqHasPermission(req, 'roles', 'create'),
    update: ({ req }) => reqHasPermission(req, 'roles', 'update'),
    delete: ({ req }) => reqHasPermission(req, 'roles', 'delete'),
  },
  fields: [
    {
      name: 'name',
      type: 'text',
      required: true,
    },
    {
      name: 'slug',
      type: 'text',
      required: true,
      unique: true,
      index: true,
      validate: (value: unknown) => {
        if (typeof value !== 'string' || !/^[a-z0-9_-]{2,48}$/.test(value.trim())) {
          return 'Role slug must be 2-48 lowercase letters, numbers, underscores, or hyphens.';
        }
        return true;
      },
    },
    {
      name: 'description',
      type: 'textarea',
    },
    {
      name: 'isSystem',
      type: 'checkbox',
      defaultValue: false,
      admin: {
        description: 'System roles (super-admin, customer) are protected from deletion.',
      },
    },
    {
      name: 'canAccessAdminPanel',
      type: 'checkbox',
      defaultValue: false,
      admin: {
        description: 'Allows users with this role to sign into the Payload CMS backend.',
      },
    },
    {
      name: 'modulePermissions',
      type: 'array',
      label: 'Module Permissions',
      admin: {
        description: 'Assign granular CRUD access for built-in or custom modules.',
      },
      fields: [
        {
          name: 'moduleSlug',
          type: 'text',
          required: true,
          admin: {
            description: 'Module slug (e.g. playlists, queue, social_follow, roles, or a custom module slug).',
          },
        },
        {
          type: 'row',
          fields: [
            { name: 'canRead', type: 'checkbox', defaultValue: true },
            { name: 'canCreate', type: 'checkbox', defaultValue: false },
            { name: 'canUpdate', type: 'checkbox', defaultValue: false },
            { name: 'canDelete', type: 'checkbox', defaultValue: false },
            { name: 'canManageAll', type: 'checkbox', defaultValue: false },
          ],
        },
      ],
    },
  ],
  hooks: {
    beforeValidate: [
      ({ data }) => {
        if (data?.slug && typeof data.slug === 'string') {
          data.slug = data.slug.trim().toLowerCase();
        }
        if (Array.isArray(data?.modulePermissions)) {
          data.modulePermissions = data.modulePermissions
            .filter((row) => row && typeof row.moduleSlug === 'string' && row.moduleSlug.trim())
            .map((row) => ({
              ...row,
              moduleSlug: row.moduleSlug.trim().toLowerCase(),
            }));
        }
        return data;
      },
    ],
    beforeDelete: [
      async ({ req, id }) => {
        const doc = await req.payload.findByID({
          collection: 'roles',
          id,
          overrideAccess: true,
        });
        if (doc?.isSystem) {
          throw new Error('System roles cannot be deleted.');
        }
      },
    ],
  },
};
