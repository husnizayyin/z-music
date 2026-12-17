import type { CollectionConfig, Where } from 'payload';
import { extractId, reqHasPermission } from '../lib/rbac';

interface StoredTrack {
  id: string;
  title?: string;
  artist?: string;
  thumbnail?: string;
  videoId?: string;
}

export const Playlists: CollectionConfig = {
  slug: 'playlists',
  admin: {
    useAsTitle: 'title',
    defaultColumns: ['title', 'owner', 'visibility', 'trackCount', 'updatedAt'],
    group: 'Music',
  },
  access: {
    read: async ({ req }): Promise<boolean | Where> => {
      if (req.user && (await reqHasPermission(req, 'playlists', 'manageAll'))) {
        return true;
      }
      if (req.user) {
        return {
          or: [
            { visibility: { equals: 'public' } },
            { owner: { equals: req.user.id } },
          ],
        };
      }
      return { visibility: { equals: 'public' } };
    },
    create: async ({ req }) => {
      if (!req.user) return false;
      return reqHasPermission(req, 'playlists', 'create');
    },
    update: async ({ req }) => {
      if (!req.user) return false;
      if (await reqHasPermission(req, 'playlists', 'manageAll')) return true;
      if (!(await reqHasPermission(req, 'playlists', 'update'))) return false;
      return { owner: { equals: req.user.id } };
    },
    delete: async ({ req }) => {
      if (!req.user) return false;
      if (await reqHasPermission(req, 'playlists', 'manageAll')) return true;
      if (!(await reqHasPermission(req, 'playlists', 'delete'))) return false;
      return { owner: { equals: req.user.id } };
    },
  },
  fields: [
    {
      name: 'title',
      type: 'text',
      required: true,
    },
    {
      name: 'description',
      type: 'textarea',
    },
    {
      name: 'owner',
      type: 'relationship',
      relationTo: 'users',
      required: true,
      index: true,
    },
    {
      name: 'visibility',
      type: 'select',
      required: true,
      defaultValue: 'public',
      index: true,
      options: [
        { label: 'Public', value: 'public' },
        { label: 'Private', value: 'private' },
      ],
    },
    {
      name: 'tracks',
      type: 'json',
      defaultValue: [],
    },
    {
      name: 'trackCount',
      type: 'number',
      defaultValue: 0,
    },
  ],
  hooks: {
    beforeValidate: [
      async ({ data, req, operation }) => {
        if (!data) return data;
        if (operation === 'create' && req.user) {
          const canManageAll = await reqHasPermission(req, 'playlists', 'manageAll');
          if (!canManageAll || !data.owner) {
            data.owner = req.user.id;
          }
        }
        return data;
      },
    ],
    beforeChange: [
      ({ data, originalDoc }) => {
        if (!data) return data;
        const tracks = Array.isArray(data.tracks)
          ? data.tracks
          : Array.isArray(originalDoc?.tracks)
            ? originalDoc.tracks
            : [];
        data.trackCount = tracks.length;
        return data;
      },
    ],
    afterChange: [
      async ({ doc, previousDoc, operation, req }) => {
        const ownerId = extractId(doc.owner);
        if (!ownerId) return doc;

        // If playlist became private, hide any previous public activities for it
        if (doc.visibility === 'private') {
          if (previousDoc?.visibility === 'public') {
            await req.payload.delete({
              collection: 'activities',
              req,
              where: {
                playlist: { equals: doc.id },
              },
              overrideAccess: true,
            });
          }
          return doc;
        }

        // Public playlist activity logging
        if (operation === 'create') {
          await req.payload.create({
            collection: 'activities',
            req,
            overrideAccess: true,
            data: {
              actor: ownerId,
              type: 'playlist_created',
              playlist: doc.id,
              playlistTitle: doc.title,
              visibility: 'public',
            },
          });
          return doc;
        }

        if (operation === 'update') {
          const prevTracks: StoredTrack[] = Array.isArray(previousDoc?.tracks)
            ? previousDoc.tracks
            : [];
          const nextTracks: StoredTrack[] = Array.isArray(doc.tracks) ? doc.tracks : [];
          const prevIds = new Set(prevTracks.map((t) => t.id));
          const addedTracks = nextTracks.filter((t) => !prevIds.has(t.id));

          if (addedTracks.length > 0) {
            const latest = addedTracks[addedTracks.length - 1];
            await req.payload.create({
              collection: 'activities',
              req,
              overrideAccess: true,
              data: {
                actor: ownerId,
                type: 'track_added',
                playlist: doc.id,
                playlistTitle: doc.title,
                trackTitle: latest.title || '',
                trackArtist: latest.artist || '',
                trackThumbnail: latest.thumbnail || '',
                trackVideoId: latest.videoId || '',
                visibility: 'public',
              },
            });
          } else {
            await req.payload.create({
              collection: 'activities',
              req,
              overrideAccess: true,
              data: {
                actor: ownerId,
                type: 'playlist_updated',
                playlist: doc.id,
                playlistTitle: doc.title,
                visibility: 'public',
              },
            });
          }
        }

        return doc;
      },
    ],
    afterDelete: [
      async ({ doc, req }) => {
        await req.payload.delete({
          collection: 'activities',
          req,
          where: {
            playlist: { equals: doc.id },
          },
          overrideAccess: true,
        });
      },
    ],
  },
};
