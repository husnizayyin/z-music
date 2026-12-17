import type { CollectionConfig } from 'payload';
import {
  CUSTOMER_SLUG,
  SUPER_ADMIN_SLUG,
  extractId,
  reqHasPermission,
  resolveUserRole,
} from '../lib/rbac';

export const Users: CollectionConfig = {
  slug: 'users',
  auth: {
    tokenExpiration: 60 * 60 * 24 * 7, // 7 days
    cookies: {
      sameSite: 'Lax',
      secure: process.env.NODE_ENV === 'production',
    },
  },
  admin: {
    useAsTitle: 'username',
    defaultColumns: ['username', 'fullName', 'email', 'phone', 'role'],
    group: 'Access Control',
  },
  access: {
    admin: async ({ req }) => {
      if (!req.user) return false;
      const role = await resolveUserRole(
        req.payload,
        req.user as unknown as Record<string, unknown>
      );
      return Boolean(role?.slug === SUPER_ADMIN_SLUG || role?.canAccessAdminPanel);
    },
    read: async ({ req }) => {
      if (!req.user) return false;
      if (await reqHasPermission(req, 'users', 'manageAll')) return true;
      if (await reqHasPermission(req, 'users', 'read')) return true;
      return { id: { equals: req.user.id } };
    },
    create: async ({ req }) => {
      if (!req.user) return false;
      return reqHasPermission(req, 'users', 'create');
    },
    update: async ({ req }) => {
      if (!req.user) return false;
      if (await reqHasPermission(req, 'users', 'manageAll')) return true;
      return { id: { equals: req.user.id } };
    },
    delete: async ({ req }) => {
      if (!req.user) return false;
      return reqHasPermission(req, 'users', 'delete');
    },
  },
  fields: [
    {
      name: 'username',
      type: 'text',
      required: true,
      unique: true,
      index: true,
      validate: (value: unknown) => {
        if (typeof value !== 'string' || !/^[a-z0-9_.]{3,30}$/.test(value.trim().toLowerCase())) {
          return 'Username must be 3-30 characters using lowercase letters, numbers, dots, or underscores.';
        }
        return true;
      },
    },
    {
      name: 'fullName',
      type: 'text',
      required: true,
      label: 'Full Name',
    },
    {
      name: 'phone',
      type: 'text',
      required: true,
      label: 'Phone Number',
      validate: (value: unknown) => {
        if (typeof value !== 'string' || !/^\+?[0-9\s\-()]{8,20}$/.test(value.trim())) {
          return 'Please enter a valid phone number (8-20 digits).';
        }
        return true;
      },
    },
    {
      name: 'bio',
      type: 'textarea',
      maxLength: 280,
    },
    {
      name: 'avatarUrl',
      type: 'text',
      label: 'Avatar URL',
    },
    {
      name: 'role',
      type: 'relationship',
      relationTo: 'roles',
      required: true,
      hasMany: false,
      saveToJWT: true,
      index: true,
    },
  ],
  hooks: {
    beforeValidate: [
      async ({ data, req, operation }) => {
        if (!data) return data;
        if (typeof data.username === 'string') {
          data.username = data.username.trim().toLowerCase();
        }
        if (typeof data.email === 'string') {
          data.email = data.email.trim().toLowerCase();
        }
        if (typeof data.fullName === 'string') {
          data.fullName = data.fullName.trim();
        }
        if (typeof data.phone === 'string') {
          data.phone = data.phone.trim();
        }

        if (operation === 'create' && !data.role) {
          const customerRoles = await req.payload.find({
            collection: 'roles',
            where: { slug: { equals: CUSTOMER_SLUG } },
            limit: 1,
            overrideAccess: true,
          });
          if (customerRoles.docs[0]) {
            data.role = customerRoles.docs[0].id;
          }
        }
        return data;
      },
    ],
    beforeChange: [
      async ({ data, req, originalDoc, operation }) => {
        if (!data) return data;

        // Prevent non-admin users from escalating their own role
        if (operation === 'update' && req.user && data.role !== undefined) {
          const canManageUsers = await reqHasPermission(req, 'users', 'manageAll');
          const origRoleId = extractId(originalDoc?.role);
          const nextRoleId = extractId(data.role);
          if (!canManageUsers && String(nextRoleId) !== String(origRoleId)) {
            data.role = origRoleId;
          }
        }

        // Enforce single Super Admin invariant
        const targetRoleId = extractId(data.role ?? originalDoc?.role);
        if (targetRoleId) {
          const targetRole = await req.payload.findByID({
            collection: 'roles',
            id: targetRoleId,
            depth: 0,
            overrideAccess: true,
          });
          if (targetRole?.slug === SUPER_ADMIN_SLUG) {
            const existingAdmins = await req.payload.find({
              collection: 'users',
              where: {
                role: { equals: targetRoleId },
              },
              limit: 5,
              overrideAccess: true,
            });
            const otherAdmin = existingAdmins.docs.find(
              (u) => String(u.id) !== String(originalDoc?.id ?? '')
            );
            if (otherAdmin) {
              throw new Error(
                'Only one Super Admin account is permitted in Z Music.'
              );
            }
          }
        }

        return data;
      },
    ],
    beforeDelete: [
      async ({ req, id }) => {
        const user = await req.payload.findByID({
          collection: 'users',
          id,
          depth: 1,
          overrideAccess: true,
        });
        const role = await resolveUserRole(
          req.payload,
          user as unknown as Record<string, unknown>
        );
        if (role?.slug === SUPER_ADMIN_SLUG) {
          throw new Error('The sole Super Admin account cannot be deleted.');
        }
      },
    ],
  },
};
