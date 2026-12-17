import type { CollectionConfig } from 'payload';
import { reqHasPermission } from '../lib/rbac';

export const Queues: CollectionConfig = {
  slug: 'queues',
  admin: {
    useAsTitle: 'id',
    defaultColumns: ['owner', 'autoNext', 'updatedAt'],
    group: 'Music',
  },
  access: {
    read: async ({ req }) => {
      if (!req.user) return false;
      if (await reqHasPermission(req, 'queue', 'manageAll')) return true;
      if (!(await reqHasPermission(req, 'queue', 'read'))) return false;
      return { owner: { equals: req.user.id } };
    },
    create: async ({ req }) => {
      if (!req.user) return false;
      return reqHasPermission(req, 'queue', 'create');
    },
    update: async ({ req }) => {
      if (!req.user) return false;
      if (await reqHasPermission(req, 'queue', 'manageAll')) return true;
      if (!(await reqHasPermission(req, 'queue', 'update'))) return false;
      return { owner: { equals: req.user.id } };
    },
    delete: async ({ req }) => {
      if (!req.user) return false;
      if (await reqHasPermission(req, 'queue', 'manageAll')) return true;
      return { owner: { equals: req.user.id } };
    },
  },
  fields: [
    {
      name: 'owner',
      type: 'relationship',
      relationTo: 'users',
      required: true,
      unique: true,
      index: true,
    },
    {
      name: 'items',
      type: 'json',
      defaultValue: [],
    },
    {
      name: 'autoNext',
      type: 'checkbox',
      defaultValue: true,
    },
  ],
};
