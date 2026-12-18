import 'dotenv/config';
import { getPayload } from 'payload';
import config from './payload.config';

const CORE_MODULES = [
  {
    slug: 'playback',
    label: 'Music Playback',
    description: 'Stream songs, sync lyrics, and control listening room playback.',
    category: 'playback' as const,
    isSystem: true,
  },
  {
    slug: 'playlists',
    label: 'Playlists',
    description: 'Create, organize, and toggle public/private visibility on playlists.',
    category: 'core' as const,
    isSystem: true,
  },
  {
    slug: 'queue',
    label: 'Play Queue',
    description: 'Build, reorder, and persist play queues across sessions.',
    category: 'playback' as const,
    isSystem: true,
  },
  {
    slug: 'social_follow',
    label: 'Follow & Profiles',
    description: 'View other listeners and follow/unfollow their profiles.',
    category: 'social' as const,
    isSystem: true,
  },
  {
    slug: 'activity_feed',
    label: 'Activity Feed',
    description: 'Track public playlist updates from followed listeners.',
    category: 'social' as const,
    isSystem: true,
  },
  {
    slug: 'users',
    label: 'User Management',
    description: 'View, edit, and assign roles to Z Music accounts.',
    category: 'administration' as const,
    isSystem: true,
  },
  {
    slug: 'roles',
    label: 'Role Management',
    description: 'Create roles and configure per-module access matrices.',
    category: 'administration' as const,
    isSystem: true,
  },
  {
    slug: 'modules',
    label: 'Module Registry',
    description: 'Register custom application modules for role-based gating.',
    category: 'administration' as const,
    isSystem: true,
  },
  {
    slug: 'curated_editorial',
    label: 'Editorial Curation',
    description: 'Custom module for curated mixes and featured listening rooms.',
    category: 'custom' as const,
    isSystem: false,
  },
];

async function seed() {
  const payload = await getPayload({ config });

  console.log('[Z Music Seed] Seeding modules...');
  for (const mod of CORE_MODULES) {
    const existing = await payload.find({
      collection: 'modules',
      where: { slug: { equals: mod.slug } },
      limit: 1,
      overrideAccess: true,
    });
    if (existing.totalDocs === 0) {
      await payload.create({
        collection: 'modules',
        overrideAccess: true,
        data: { ...mod, isActive: true },
      });
    }
  }

  console.log('[Z Music Seed] Seeding roles...');
  const allModulesPerm = CORE_MODULES.map((m) => ({
    moduleSlug: m.slug,
    canRead: true,
    canCreate: true,
    canUpdate: true,
    canDelete: true,
    canManageAll: true,
  }));

  const customerPerms = [
    {
      moduleSlug: 'playback',
      canRead: true,
      canCreate: true,
      canUpdate: true,
      canDelete: false,
      canManageAll: false,
    },
    {
      moduleSlug: 'playlists',
      canRead: true,
      canCreate: true,
      canUpdate: true,
      canDelete: true,
      canManageAll: false,
    },
    {
      moduleSlug: 'queue',
      canRead: true,
      canCreate: true,
      canUpdate: true,
      canDelete: true,
      canManageAll: false,
    },
    {
      moduleSlug: 'social_follow',
      canRead: true,
      canCreate: true,
      canUpdate: false,
      canDelete: true,
      canManageAll: false,
    },
    {
      moduleSlug: 'activity_feed',
      canRead: true,
      canCreate: false,
      canUpdate: false,
      canDelete: false,
      canManageAll: false,
    },
  ];

  const curatorPerms = [
    ...customerPerms,
    {
      moduleSlug: 'curated_editorial',
      canRead: true,
      canCreate: true,
      canUpdate: true,
      canDelete: true,
      canManageAll: false,
    },
  ];

  const roleDefs = [
    {
      name: 'Super Admin',
      slug: 'super-admin',
      description: 'Sole owner with unrestricted access to Z Music CMS and RBAC.',
      isSystem: true,
      canAccessAdminPanel: true,
      modulePermissions: allModulesPerm,
    },
    {
      name: 'Customer',
      slug: 'customer',
      description: 'Standard listener with playlists, play queue, and social follow access.',
      isSystem: true,
      canAccessAdminPanel: false,
      modulePermissions: customerPerms,
    },
    {
      name: 'Curator',
      slug: 'curator',
      description: 'Listener with additional Editorial Curation module access.',
      isSystem: false,
      canAccessAdminPanel: false,
      modulePermissions: curatorPerms,
    },
  ];

  const roleMap: Record<string, number> = {};
  for (const r of roleDefs) {
    const existing = await payload.find({
      collection: 'roles',
      where: { slug: { equals: r.slug } },
      limit: 1,
      overrideAccess: true,
    });
    if (existing.docs[0]) {
      roleMap[r.slug] = existing.docs[0].id;
    } else {
      const created = await payload.create({
        collection: 'roles',
        overrideAccess: true,
        data: r,
      });
      roleMap[r.slug] = created.id;
    }
  }

  // Sole Super Admin account (loaded from environment variables — never hardcode real credentials)
  const adminEmail = (process.env.ADMIN_EMAIL || 'admin@zmusic.app').toLowerCase();
  const adminUsername = (process.env.ADMIN_USERNAME || 'admin').toLowerCase();
  const adminFullName = process.env.ADMIN_FULL_NAME || 'Z Music Admin';
  const adminPhone = process.env.ADMIN_PHONE || '+628110000001';
  const adminPassword = (process.env.ADMIN_PASSWORD || '').trim();
  if (!adminPassword) {
    throw new Error(
      '[Z Music Seed] ADMIN_PASSWORD environment variable is required. Set it in cms/.env before running seed.'
    );
  }

  const existingAdmin = await payload.find({
    collection: 'users',
    where: {
      or: [
        { role: { equals: roleMap['super-admin'] } },
        { email: { equals: adminEmail } },
        { username: { equals: adminUsername } },
      ],
    },
    limit: 1,
    overrideAccess: true,
  });

  let adminId: number;
  if (existingAdmin.docs[0]) {
    adminId = existingAdmin.docs[0].id;
    await payload.update({
      collection: 'users',
      id: adminId,
      overrideAccess: true,
      data: {
        email: adminEmail,
        username: adminUsername,
        fullName: adminFullName,
        phone: adminPhone,
        password: adminPassword,
        loginAttempts: 0,
        lockUntil: null,
      },
    });
    console.log(`[Z Music Seed] Updated Super Admin: @${adminUsername} (${adminEmail})`);
  } else {
    const createdAdmin = await payload.create({
      collection: 'users',
      overrideAccess: true,
      data: {
        email: adminEmail,
        username: adminUsername,
        fullName: adminFullName,
        phone: adminPhone,
        password: adminPassword,
        role: roleMap['super-admin'],
        bio: 'Founder & sole administrator of Z Music.',
      },
    });
    adminId = createdAdmin.id;
    console.log(`[Z Music Seed] Created Super Admin: @${adminUsername} (${adminEmail})`);
  }

  // Sample customers for immediate social discovery
  const sampleCustomers = [
    {
      email: 'nadia@zmusic.app',
      username: 'nadia',
      fullName: 'Nadia Pratama',
      phone: '+6281234567801',
      password: 'Customer#2026',
      bio: 'Late-night city pop, indie folk, and rainy commute playlists.',
      role: roleMap['customer'],
      playlist: {
        title: 'Midnight Jakarta',
        description: 'Quiet synths and slow guitars for after-hours drives.',
        visibility: 'public' as const,
        tracks: [
          {
            id: 'local-dunia-yang-nanti',
            source: 'local',
            title: 'Dunia Yang Nanti',
            artist: 'Hindia',
            album: 'Z Music Studio Room',
            durationSec: 215,
            durationText: '3:35',
          },
        ],
      },
    },
    {
      email: 'raka@zmusic.app',
      username: 'raka',
      fullName: 'Raka Mahendra',
      phone: '+6281234567802',
      password: 'Customer#2026',
      bio: 'Collecting acoustic sets and lyric-heavy records.',
      role: roleMap['curator'],
      playlist: {
        title: 'Morning Coffee & Acoustic',
        description: 'Warm stripped-down arrangements to start the day.',
        visibility: 'public' as const,
        tracks: [
          {
            id: 'local-dunia-yang-nanti',
            source: 'local',
            title: 'Dunia Yang Nanti',
            artist: 'Hindia',
            album: 'Z Music Studio Room',
            durationSec: 215,
            durationText: '3:35',
          },
        ],
      },
    },
  ];

  const customerIds: Record<string, number> = {};
  for (const c of sampleCustomers) {
    const found = await payload.find({
      collection: 'users',
      where: { username: { equals: c.username } },
      limit: 1,
      overrideAccess: true,
    });
    let uid: number;
    if (found.docs[0]) {
      uid = found.docs[0].id;
    } else {
      const created = await payload.create({
        collection: 'users',
        overrideAccess: true,
        data: {
          email: c.email,
          username: c.username,
          fullName: c.fullName,
          phone: c.phone,
          password: c.password,
          bio: c.bio,
          role: c.role,
        },
      });
      uid = created.id;
      console.log(`[Z Music Seed] Created sample customer: @${c.username}`);
    }
    customerIds[c.username] = uid;

    // Seed sample public playlist if user has none
    const existingPl = await payload.find({
      collection: 'playlists',
      where: { owner: { equals: uid } },
      limit: 1,
      overrideAccess: true,
    });
    if (existingPl.totalDocs === 0) {
      await payload.create({
        collection: 'playlists',
        overrideAccess: true,
        data: {
          title: c.playlist.title,
          description: c.playlist.description,
          visibility: c.playlist.visibility,
          owner: uid,
          tracks: c.playlist.tracks,
        },
      });
    }
  }

  // Seed follow relationship: admin follows nadia & raka
  for (const targetId of Object.values(customerIds)) {
    const pairKey = `${adminId}:${targetId}`;
    const existingFollow = await payload.find({
      collection: 'follows',
      where: { pairKey: { equals: pairKey } },
      limit: 1,
      overrideAccess: true,
    });
    if (existingFollow.totalDocs === 0) {
      await payload.create({
        collection: 'follows',
        overrideAccess: true,
        data: {
          follower: adminId,
          following: targetId,
          pairKey,
        },
      });
    }
  }

  console.log('[Z Music Seed] Complete!');
  process.exit(0);
}

seed().catch((err) => {
  console.error('[Z Music Seed] Error:', err);
  process.exit(1);
});
