import type { CollectionConfig } from 'payload';
import { extractId, reqHasPermission } from '../lib/rbac';

export const Follows: CollectionConfig = {
  slug: 'follows',
  admin: {
    useAsTitle: 'pairKey',
    defaultColumns: ['follower', 'following', 'createdAt'],
    group: 'Social',
  },
  access: {
    read: () => true,
    create: async ({ req }) => {
      if (!req.user) return false;
      return reqHasPermission(req, 'social_follow', 'create');
    },
    update: () => false,
    delete: async ({ req }) => {
      if (!req.user) return false;
      if (await reqHasPermission(req, 'social_follow', 'manageAll')) return true;
      return { follower: { equals: req.user.id } };
    },
  },
  fields: [
    {
      name: 'follower',
      type: 'relationship',
      relationTo: 'users',
      required: true,
      index: true,
    },
    {
      name: 'following',
      type: 'relationship',
      relationTo: 'users',
      required: true,
      index: true,
    },
    {
      name: 'pairKey',
      type: 'text',
      required: true,
      unique: true,
      index: true,
    },
  ],
  hooks: {
    beforeValidate: [
      ({ data, req }) => {
        if (!data) return data;
        if (req.user && !data.follower) {
          data.follower = req.user.id;
        }
        const followerId = extractId(data.follower);
        const followingId = extractId(data.following);
        if (followerId && followingId) {
          if (String(followerId) === String(followingId)) {
            throw new Error('You cannot follow your own account.');
          }
          data.pairKey = `${followerId}:${followingId}`;
        }
        return data;
      },
    ],
    afterChange: [
      async ({ doc, operation, req }) => {
        if (operation !== 'create') return doc;
        const followerId = extractId(doc.follower);
        const followingId = extractId(doc.following);
        if (followerId && followingId) {
          await req.payload.create({
            collection: 'activities',
            req,
            overrideAccess: true,
            data: {
              actor: followerId,
              type: 'user_followed',
              targetUser: followingId,
              visibility: 'public',
            },
          });
        }
        return doc;
      },
    ],
  },
};
