import type { CollectionConfig } from 'payload';
import { reqHasPermission } from '../lib/rbac';

export const Activities: CollectionConfig = {
  slug: 'activities',
  admin: {
    useAsTitle: 'type',
    defaultColumns: ['actor', 'type', 'playlistTitle', 'trackTitle', 'createdAt'],
    group: 'Social',
  },
  access: {
    read: () => ({ visibility: { equals: 'public' } }),
    create: ({ req }) => reqHasPermission(req, 'activity_feed', 'manageAll'),
    update: ({ req }) => reqHasPermission(req, 'activity_feed', 'manageAll'),
    delete: ({ req }) => reqHasPermission(req, 'activity_feed', 'manageAll'),
  },
  fields: [
    {
      name: 'actor',
      type: 'relationship',
      relationTo: 'users',
      required: true,
      index: true,
    },
    {
      name: 'type',
      type: 'select',
      required: true,
      options: [
        { label: 'Playlist Created', value: 'playlist_created' },
        { label: 'Playlist Updated', value: 'playlist_updated' },
        { label: 'Track Added', value: 'track_added' },
        { label: 'User Followed', value: 'user_followed' },
      ],
    },
    {
      name: 'playlist',
      type: 'relationship',
      relationTo: 'playlists',
    },
    {
      name: 'playlistTitle',
      type: 'text',
    },
    {
      name: 'targetUser',
      type: 'relationship',
      relationTo: 'users',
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
      name: 'trackThumbnail',
      type: 'text',
    },
    {
      name: 'trackVideoId',
      type: 'text',
    },
    {
      name: 'visibility',
      type: 'select',
      defaultValue: 'public',
      options: [
        { label: 'Public', value: 'public' },
        { label: 'Private', value: 'private' },
      ],
    },
  ],
};
