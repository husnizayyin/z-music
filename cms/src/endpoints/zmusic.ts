import type { Endpoint, PayloadRequest } from 'payload';
import {
  CUSTOMER_SLUG,
  SUPER_ADMIN_SLUG,
  extractId,
  reqHasPermission,
  resolveUserRole,
  type PopulatedRole,
} from '../lib/rbac';
import { ALLOWED_CLIENT_TELEMETRY_EVENTS } from '../lib/ga4';
import {
  computeRealtimeInsights,
  parseInsightsRange,
  recordTelemetryEvent,
  subscribeTelemetryUpdates,
} from '../lib/telemetryInsights';

function json(data: unknown, status = 200, headers?: Record<string, string>): Response {
  return new Response(JSON.stringify(data), {
    status,
    headers: {
      'Content-Type': 'application/json',
      ...(headers || {}),
    },
  });
}

async function readBody(req: PayloadRequest): Promise<Record<string, unknown>> {
  try {
    if (typeof req.json === 'function') {
      return (await req.json()) as Record<string, unknown>;
    }
  } catch {
    // ignore
  }
  return {};
}

function makeCookieHeader(token: string, maxAgeSeconds = 60 * 60 * 24 * 7): string {
  const secureFlag = process.env.NODE_ENV === 'production' ? '; Secure' : '';
  return `payload-token=${encodeURIComponent(token)}; Path=/; HttpOnly; SameSite=Lax; Max-Age=${maxAgeSeconds}${secureFlag}`;
}

function clearCookieHeader(): string {
  const secureFlag = process.env.NODE_ENV === 'production' ? '; Secure' : '';
  return `payload-token=; Path=/; HttpOnly; SameSite=Lax; Max-Age=0${secureFlag}`;
}

function sanitizeUser(
  user: Record<string, unknown>,
  role: PopulatedRole | null,
  includePrivate: boolean
) {
  const base: Record<string, unknown> = {
    id: user.id,
    username: user.username,
    fullName: user.fullName,
    bio: user.bio || '',
    avatarUrl: user.avatarUrl || '',
    createdAt: user.createdAt,
    role: role
      ? {
          id: role.id,
          name: role.name,
          slug: role.slug,
          canAccessAdminPanel: Boolean(role.canAccessAdminPanel),
          modulePermissions: role.modulePermissions || [],
        }
      : null,
  };
  if (includePrivate) {
    base.email = user.email;
    base.phone = user.phone;
  }
  return base;
}

async function getUserStats(req: PayloadRequest, userId: string | number) {
  const [followers, following, publicPlaylists, allPlaylists] = await Promise.all([
    req.payload.count({
      collection: 'follows',
      where: { following: { equals: userId } },
      overrideAccess: true,
    }),
    req.payload.count({
      collection: 'follows',
      where: { follower: { equals: userId } },
      overrideAccess: true,
    }),
    req.payload.count({
      collection: 'playlists',
      where: {
        and: [{ owner: { equals: userId } }, { visibility: { equals: 'public' } }],
      },
      overrideAccess: true,
    }),
    req.payload.count({
      collection: 'playlists',
      where: { owner: { equals: userId } },
      overrideAccess: true,
    }),
  ]);
  return {
    followerCount: followers.totalDocs,
    followingCount: following.totalDocs,
    publicPlaylistCount: publicPlaylists.totalDocs,
    totalPlaylistCount: allPlaylists.totalDocs,
  };
}

export const zmusicEndpoints: Endpoint[] = [
  // 1. Customer Registration
  {
    path: '/zmusic/auth/register',
    method: 'post',
    handler: async (req) => {
      const body = await readBody(req);
      const username = String(body.username ?? '').trim().toLowerCase();
      const fullName = String(body.fullName ?? '').trim();
      const email = String(body.email ?? '').trim().toLowerCase();
      const phone = String(body.phone ?? '').trim();
      const password = String(body.password ?? '');
      const confirmPassword = String(body.confirmPassword ?? '');

      if (!/^[a-z0-9_.]{3,30}$/.test(username)) {
        return json(
          {
            error:
              'Username must be 3-30 characters using lowercase letters, numbers, dots, or underscores.',
          },
          400
        );
      }
      if (fullName.length < 2) {
        return json({ error: 'Full name must be at least 2 characters.' }, 400);
      }
      if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
        return json({ error: 'Please enter a valid email address.' }, 400);
      }
      if (!/^\+?[0-9\s\-()]{8,20}$/.test(phone)) {
        return json({ error: 'Please enter a valid phone number (8-20 digits).' }, 400);
      }
      if (password.length < 8) {
        return json({ error: 'Password must be at least 8 characters.' }, 400);
      }
      if (password !== confirmPassword) {
        return json({ error: 'Password and confirm password do not match.' }, 400);
      }

      // Check uniqueness explicitly for friendly messages
      const [existingUsername, existingEmail] = await Promise.all([
        req.payload.find({
          collection: 'users',
          where: { username: { equals: username } },
          limit: 1,
          overrideAccess: true,
        }),
        req.payload.find({
          collection: 'users',
          where: { email: { equals: email } },
          limit: 1,
          overrideAccess: true,
        }),
      ]);

      if (existingUsername.totalDocs > 0) {
        return json({ error: `Username "@${username}" is already taken.` }, 409);
      }
      if (existingEmail.totalDocs > 0) {
        return json({ error: 'An account with this email already exists.' }, 409);
      }

      // Always assign the customer role for public registration
      const customerRoles = await req.payload.find({
        collection: 'roles',
        where: { slug: { equals: CUSTOMER_SLUG } },
        limit: 1,
        overrideAccess: true,
      });
      const customerRole = customerRoles.docs[0];
      if (!customerRole) {
        return json({ error: 'Customer role is not configured. Run database seed.' }, 500);
      }

      try {
        await req.payload.create({
          collection: 'users',
          overrideAccess: true,
          data: {
            username,
            fullName,
            email,
            phone,
            password,
            role: customerRole.id,
            bio: '',
            avatarUrl: '',
          },
        });

        const loginResult = await req.payload.login({
          collection: 'users',
          data: { email, password },
          req,
        });

        if (!loginResult.user) {
          return json({ error: 'Authentication failed.' }, 401);
        }
        const role = await resolveUserRole(
          req.payload,
          loginResult.user as unknown as Record<string, unknown>
        );
        const stats = await getUserStats(req, loginResult.user.id);

        void recordTelemetryEvent(req, {
          name: 'sign_up',
          userId: loginResult.user.id,
          source: 'backend',
          forwardToGa4: true,
          params: {
            method: 'email_password',
            value: 1,
          },
        });

        return json(
          {
            user: {
              ...sanitizeUser(
                loginResult.user as unknown as Record<string, unknown>,
                role,
                true
              ),
              ...stats,
            },
          },
          201,
          loginResult.token
            ? { 'Set-Cookie': makeCookieHeader(loginResult.token) }
            : undefined
        );
      } catch (err) {
        const message = err instanceof Error ? err.message : 'Registration failed.';
        return json({ error: message }, 400);
      }
    },
  },

  // 2. Login (supports Email OR Username)
  {
    path: '/zmusic/auth/login',
    method: 'post',
    handler: async (req) => {
      const body = await readBody(req);
      const identifier = String(body.identifier ?? body.email ?? '').trim().toLowerCase();
      const password = String(body.password ?? '');

      if (!identifier || !password) {
        return json({ error: 'Username or email and password are required.' }, 400);
      }

      let email = identifier;
      if (!identifier.includes('@')) {
        const found = await req.payload.find({
          collection: 'users',
          where: { username: { equals: identifier } },
          limit: 1,
          overrideAccess: true,
        });
        if (!found.docs[0]) {
          return json({ error: 'Invalid username/email or password.' }, 401);
        }
        email = String(found.docs[0].email);
      }

      try {
        const loginResult = await req.payload.login({
          collection: 'users',
          data: { email, password },
          req,
        });

        if (!loginResult.user) {
          return json({ error: 'Authentication failed.' }, 401);
        }
        const role = await resolveUserRole(
          req.payload,
          loginResult.user as unknown as Record<string, unknown>
        );
        const stats = await getUserStats(req, loginResult.user.id);

        void recordTelemetryEvent(req, {
          name: 'sign_up',
          userId: loginResult.user.id,
          source: 'backend',
          forwardToGa4: true,
          params: {
            method: 'email_password',
            value: 1,
          },
        });

        return json(
          {
            user: {
              ...sanitizeUser(
                loginResult.user as unknown as Record<string, unknown>,
                role,
                true
              ),
              ...stats,
            },
          },
          200,
          loginResult.token
            ? { 'Set-Cookie': makeCookieHeader(loginResult.token) }
            : undefined
        );
      } catch {
        return json({ error: 'Invalid username/email or password.' }, 401);
      }
    },
  },

  // 3. Logout
  {
    path: '/zmusic/auth/logout',
    method: 'post',
    handler: async () => {
      return json({ ok: true }, 200, { 'Set-Cookie': clearCookieHeader() });
    },
  },

  // 4. Current Session User
  {
    path: '/zmusic/auth/me',
    method: 'get',
    handler: async (req) => {
      if (!req.user) {
        return json({ user: null }, 200);
      }
      const freshUser = await req.payload.findByID({
        collection: 'users',
        id: req.user.id,
        depth: 1,
        overrideAccess: true,
      });
      const role = await resolveUserRole(
        req.payload,
        freshUser as unknown as Record<string, unknown>
      );
      const stats = await getUserStats(req, freshUser.id);

      return json({
        user: {
          ...sanitizeUser(freshUser as unknown as Record<string, unknown>, role, true),
          ...stats,
        },
      });
    },
  },

  // 5. Update Own Profile
  {
    path: '/zmusic/profile',
    method: 'patch',
    handler: async (req) => {
      if (!req.user) {
        return json({ error: 'Authentication required.' }, 401);
      }
      const body = await readBody(req);
      const updateData: Record<string, unknown> = {};

      if (body.fullName !== undefined) {
        const fullName = String(body.fullName).trim();
        if (fullName.length < 2) {
          return json({ error: 'Full name must be at least 2 characters.' }, 400);
        }
        updateData.fullName = fullName;
      }

      if (body.username !== undefined) {
        const username = String(body.username).trim().toLowerCase();
        if (!/^[a-z0-9_.]{3,30}$/.test(username)) {
          return json(
            {
              error:
                'Username must be 3-30 characters using lowercase letters, numbers, dots, or underscores.',
            },
            400
          );
        }
        const conflict = await req.payload.find({
          collection: 'users',
          where: {
            and: [
              { username: { equals: username } },
              { id: { not_equals: req.user.id } },
            ],
          },
          limit: 1,
          overrideAccess: true,
        });
        if (conflict.totalDocs > 0) {
          return json({ error: `Username "@${username}" is already taken.` }, 409);
        }
        updateData.username = username;
      }

      if (body.phone !== undefined) {
        const phone = String(body.phone).trim();
        if (!/^\+?[0-9\s\-()]{8,20}$/.test(phone)) {
          return json({ error: 'Please enter a valid phone number.' }, 400);
        }
        updateData.phone = phone;
      }

      if (body.bio !== undefined) {
        updateData.bio = String(body.bio).slice(0, 280);
      }

      if (body.avatarUrl !== undefined) {
        updateData.avatarUrl = String(body.avatarUrl).trim();
      }

      if (body.password) {
        const password = String(body.password);
        const confirmPassword = String(body.confirmPassword ?? '');
        if (password.length < 8) {
          return json({ error: 'New password must be at least 8 characters.' }, 400);
        }
        if (password !== confirmPassword) {
          return json({ error: 'Password confirmation does not match.' }, 400);
        }
        updateData.password = password;
      }

      const updated = await req.payload.update({
        collection: 'users',
        id: req.user.id,
        data: updateData,
        depth: 1,
        overrideAccess: true,
      });

      const role = await resolveUserRole(
        req.payload,
        updated as unknown as Record<string, unknown>
      );
      const stats = await getUserStats(req, updated.id);

      return json({
        user: {
          ...sanitizeUser(updated as unknown as Record<string, unknown>, role, true),
          ...stats,
        },
      });
    },
  },

  // 6. Public Users Directory (for Community & Follow)
  {
    path: '/zmusic/users',
    method: 'get',
    handler: async (req) => {
      const url = new URL(req.url || 'http://localhost');
      const q = (url.searchParams.get('q') || '').trim().toLowerCase();

      const allUsers = await req.payload.find({
        collection: 'users',
        limit: 100,
        depth: 1,
        sort: '-createdAt',
        overrideAccess: true,
      });

      const myFollowingIds = new Set<string>();
      if (req.user) {
        const follows = await req.payload.find({
          collection: 'follows',
          where: { follower: { equals: req.user.id } },
          limit: 500,
          depth: 0,
          overrideAccess: true,
        });
        for (const f of follows.docs) {
          const targetId = extractId(f.following);
          if (targetId !== null) myFollowingIds.add(String(targetId));
        }
      }

      const filtered = allUsers.docs.filter((u) => {
        if (!q) return true;
        const uname = String(u.username || '').toLowerCase();
        const fname = String(u.fullName || '').toLowerCase();
        return uname.includes(q) || fname.includes(q);
      });

      const profiles = await Promise.all(
        filtered.map(async (u) => {
          const role = await resolveUserRole(
            req.payload,
            u as unknown as Record<string, unknown>
          );
          const stats = await getUserStats(req, u.id);
          return {
            ...sanitizeUser(u as unknown as Record<string, unknown>, role, false),
            ...stats,
            isFollowing: myFollowingIds.has(String(u.id)),
            isOwnProfile: Boolean(req.user && String(req.user.id) === String(u.id)),
          };
        })
      );

      return json({ users: profiles });
    },
  },

  // 7. User Profile by Username (with Playlists, Followers, Following, Activities)
  {
    path: '/zmusic/users/:username',
    method: 'get',
    handler: async (req) => {
      const username = String(req.routeParams?.username || '').trim().toLowerCase();
      if (!username) return json({ error: 'Username is required.' }, 400);

      const found = await req.payload.find({
        collection: 'users',
        where: { username: { equals: username } },
        limit: 1,
        depth: 1,
        overrideAccess: true,
      });
      const profileUser = found.docs[0];
      if (!profileUser) {
        return json({ error: 'User not found.' }, 404);
      }

      const isOwnProfile = Boolean(
        req.user && String(req.user.id) === String(profileUser.id)
      );
      const canManageAll = req.user
        ? await reqHasPermission(req, 'users', 'manageAll')
        : false;
      const includePrivate = isOwnProfile || canManageAll;

      const role = await resolveUserRole(
        req.payload,
        profileUser as unknown as Record<string, unknown>
      );
      const stats = await getUserStats(req, profileUser.id);

      // Playlists: owner/admin sees public + private; visitors see public only
      const playlistsRes = await req.payload.find({
        collection: 'playlists',
        where: includePrivate
          ? { owner: { equals: profileUser.id } }
          : {
              and: [
                { owner: { equals: profileUser.id } },
                { visibility: { equals: 'public' } },
              ],
            },
        sort: '-updatedAt',
        limit: 100,
        depth: 0,
        overrideAccess: true,
      });

      // Followers & Following lists
      const [followerRows, followingRows, activitiesRes] = await Promise.all([
        req.payload.find({
          collection: 'follows',
          where: { following: { equals: profileUser.id } },
          depth: 1,
          limit: 100,
          overrideAccess: true,
        }),
        req.payload.find({
          collection: 'follows',
          where: { follower: { equals: profileUser.id } },
          depth: 1,
          limit: 100,
          overrideAccess: true,
        }),
        req.payload.find({
          collection: 'activities',
          where: {
            and: [
              { actor: { equals: profileUser.id } },
              { visibility: { equals: 'public' } },
            ],
          },
          sort: '-createdAt',
          limit: 30,
          depth: 1,
          overrideAccess: true,
        }),
      ]);

      let isFollowing = false;
      if (req.user && !isOwnProfile) {
        const check = await req.payload.find({
          collection: 'follows',
          where: {
            pairKey: { equals: `${req.user.id}:${profileUser.id}` },
          },
          limit: 1,
          overrideAccess: true,
        });
        isFollowing = check.totalDocs > 0;
      }

      const mapMiniUser = (raw: unknown) => {
        if (!raw || typeof raw !== 'object') return null;
        const u = raw as Record<string, unknown>;
        return {
          id: u.id,
          username: u.username,
          fullName: u.fullName,
          avatarUrl: u.avatarUrl || '',
          bio: u.bio || '',
        };
      };

      return json({
        profile: {
          ...sanitizeUser(
            profileUser as unknown as Record<string, unknown>,
            role,
            includePrivate
          ),
          ...stats,
          isOwnProfile,
          isFollowing,
        },
        playlists: playlistsRes.docs.map((p) => ({
          id: String(p.id),
          name: p.title,
          description: p.description || '',
          visibility: p.visibility || 'public',
          ownerId: String(extractId(p.owner) ?? ''),
          items: Array.isArray(p.tracks) ? p.tracks : [],
          trackCount: typeof p.trackCount === 'number' ? p.trackCount : 0,
          updatedAt: p.updatedAt,
          createdAt: p.createdAt,
        })),
        followers: followerRows.docs
          .map((r) => mapMiniUser(r.follower))
          .filter(Boolean),
        following: followingRows.docs
          .map((r) => mapMiniUser(r.following))
          .filter(Boolean),
        activities: activitiesRes.docs.map((a) => ({
          id: String(a.id),
          type: a.type,
          actor: mapMiniUser(a.actor),
          targetUser: mapMiniUser(a.targetUser),
          playlistId: extractId(a.playlist) ? String(extractId(a.playlist)) : null,
          playlistTitle: a.playlistTitle || '',
          trackTitle: a.trackTitle || '',
          trackArtist: a.trackArtist || '',
          trackThumbnail: a.trackThumbnail || '',
          trackVideoId: a.trackVideoId || '',
          createdAt: a.createdAt,
        })),
      });
    },
  },

  // 8. Follow / Unfollow a User
  {
    path: '/zmusic/follow/:userId',
    method: 'post',
    handler: async (req) => {
      if (!req.user) {
        return json({ error: 'Sign in to follow other listeners.' }, 401);
      }
      if (!(await reqHasPermission(req, 'social_follow', 'create'))) {
        return json({ error: 'Your role does not permit following users.' }, 403);
      }
      const targetId = String(req.routeParams?.userId || '').trim();
      if (!targetId || targetId === String(req.user.id)) {
        return json({ error: 'Cannot follow this user.' }, 400);
      }

      const pairKey = `${req.user.id}:${targetId}`;
      const existing = await req.payload.find({
        collection: 'follows',
        where: { pairKey: { equals: pairKey } },
        limit: 1,
        overrideAccess: true,
      });

      if (existing.totalDocs === 0) {
        await req.payload.create({
          collection: 'follows',
          overrideAccess: true,
          data: {
            follower: req.user.id,
            following: Number(targetId),
            pairKey,
          },
        });
      }

      return json({ following: true });
    },
  },
  {
    path: '/zmusic/follow/:userId',
    method: 'delete',
    handler: async (req) => {
      if (!req.user) {
        return json({ error: 'Authentication required.' }, 401);
      }
      const targetId = String(req.routeParams?.userId || '').trim();
      const pairKey = `${req.user.id}:${targetId}`;
      await req.payload.delete({
        collection: 'follows',
        where: { pairKey: { equals: pairKey } },
        overrideAccess: true,
      });
      return json({ following: false });
    },
  },

  // 9. Activity Feed (Following or Global)
  {
    path: '/zmusic/feed',
    method: 'get',
    handler: async (req) => {
      const url = new URL(req.url || 'http://localhost');
      const scope = url.searchParams.get('scope') || 'following';

      let actorFilter: Record<string, unknown> = { visibility: { equals: 'public' } };

      if (scope === 'following') {
        if (!req.user) {
          return json({ activities: [], requiresAuth: true });
        }
        const follows = await req.payload.find({
          collection: 'follows',
          where: { follower: { equals: req.user.id } },
          limit: 500,
          depth: 0,
          overrideAccess: true,
        });
        const followedIds = follows.docs
          .map((f) => extractId(f.following))
          .filter((id): id is number => id !== null);

        if (followedIds.length === 0) {
          return json({ activities: [], emptyFollowing: true });
        }

        actorFilter = {
          and: [
            { visibility: { equals: 'public' } },
            { actor: { in: followedIds } },
          ],
        };
      }

      const activitiesRes = await req.payload.find({
        collection: 'activities',
        where: actorFilter as never,
        sort: '-createdAt',
        limit: 40,
        depth: 2,
        overrideAccess: true,
      });

      const mapMiniUser = (raw: unknown) => {
        if (!raw || typeof raw !== 'object') return null;
        const u = raw as Record<string, unknown>;
        return {
          id: u.id,
          username: u.username,
          fullName: u.fullName,
          avatarUrl: u.avatarUrl || '',
        };
      };

      return json({
        activities: activitiesRes.docs.map((a) => {
          const playlistObj =
            a.playlist && typeof a.playlist === 'object'
              ? (a.playlist as unknown as Record<string, unknown>)
              : null;
          return {
            id: String(a.id),
            type: a.type,
            actor: mapMiniUser(a.actor),
            targetUser: mapMiniUser(a.targetUser),
            playlistId: extractId(a.playlist) ? String(extractId(a.playlist)) : null,
            playlistTitle: a.playlistTitle || (playlistObj?.title as string) || '',
            playlistTracks: Array.isArray(playlistObj?.tracks) ? playlistObj.tracks : [],
            trackTitle: a.trackTitle || '',
            trackArtist: a.trackArtist || '',
            trackThumbnail: a.trackThumbnail || '',
            trackVideoId: a.trackVideoId || '',
            createdAt: a.createdAt,
          };
        }),
      });
    },
  },

  // 10. Authenticated User Playlists CRUD (convenience & strict formatting)
  {
    path: '/zmusic/playlists',
    method: 'get',
    handler: async (req) => {
      if (!req.user) {
        return json({ error: 'Sign in to access your playlists.' }, 401);
      }
      const res = await req.payload.find({
        collection: 'playlists',
        where: { owner: { equals: req.user.id } },
        sort: '-updatedAt',
        limit: 100,
        depth: 0,
        overrideAccess: true,
      });
      return json({
        playlists: res.docs.map((p) => ({
          id: String(p.id),
          name: p.title,
          description: p.description || '',
          visibility: p.visibility || 'public',
          ownerId: String(extractId(p.owner) ?? ''),
          items: Array.isArray(p.tracks) ? p.tracks : [],
          trackCount: typeof p.trackCount === 'number' ? p.trackCount : 0,
          updatedAt: p.updatedAt,
          createdAt: p.createdAt,
        })),
      });
    },
  },
  {
    path: '/zmusic/playlists',
    method: 'post',
    handler: async (req) => {
      if (!req.user) {
        return json({ error: 'Sign in to create a playlist.' }, 401);
      }
      if (!(await reqHasPermission(req, 'playlists', 'create'))) {
        return json({ error: 'Your role does not permit creating playlists.' }, 403);
      }
      const body = await readBody(req);
      const title = String(body.name ?? body.title ?? '').trim();
      const description = String(body.description ?? '').trim();
      const visibility = body.visibility === 'private' ? 'private' : 'public';
      const tracks = Array.isArray(body.items) ? body.items : [];

      if (!title) {
        return json({ error: 'Playlist name is required.' }, 400);
      }

      const created = await req.payload.create({
        collection: 'playlists',
        req,
        data: {
          title,
          description,
          visibility,
          owner: req.user.id,
          tracks,
        },
      });

      void recordTelemetryEvent(req, {
        name: 'playlist_created',
        userId: req.user.id,
        source: 'backend',
        forwardToGa4: true,
        params: {
          playlist_id: String(created.id),
          playlist_name: created.title,
          visibility: created.visibility || 'public',
          initial_track_count: tracks.length,
          value: 1,
        },
      });

      if (tracks.length > 0) {
        const firstTrack = tracks[0] as Record<string, unknown>;
        void recordTelemetryEvent(req, {
          name: 'favorite_song_add',
          userId: req.user.id,
          source: 'backend',
          forwardToGa4: true,
          params: {
            track_id: String(firstTrack.id || ''),
            video_id: String(firstTrack.videoId || ''),
            track_title: String(firstTrack.title || ''),
            track_artist: String(firstTrack.artist || ''),
            playlist_id: String(created.id),
            playlist_name: created.title,
            is_favorites_playlist: String(created.title || '').toLowerCase().includes('favorite'),
            value: 1,
          },
        });
      }

      return json(
        {
          playlist: {
            id: String(created.id),
            name: created.title,
            description: created.description || '',
            visibility: created.visibility || 'public',
            ownerId: String(extractId(created.owner) ?? ''),
            items: Array.isArray(created.tracks) ? created.tracks : [],
            trackCount: typeof created.trackCount === 'number' ? created.trackCount : 0,
            updatedAt: created.updatedAt,
            createdAt: created.createdAt,
          },
        },
        201
      );
    },
  },
  {
    path: '/zmusic/playlists/:id',
    method: 'patch',
    handler: async (req) => {
      if (!req.user) {
        return json({ error: 'Sign in to update playlists.' }, 401);
      }
      const id = String(req.routeParams?.id || '');
      const existing = await req.payload.findByID({
        collection: 'playlists',
        id,
        depth: 0,
        overrideAccess: true,
      });
      if (!existing) return json({ error: 'Playlist not found.' }, 404);

      const isOwner = String(extractId(existing.owner)) === String(req.user.id);
      const canManageAll = await reqHasPermission(req, 'playlists', 'manageAll');
      if (!isOwner && !canManageAll) {
        return json({ error: 'You do not have permission to edit this playlist.' }, 403);
      }

      const body = await readBody(req);
      const updateData: Record<string, unknown> = {};
      if (body.name !== undefined || body.title !== undefined) {
        updateData.title = String(body.name ?? body.title).trim();
      }
      if (body.description !== undefined) {
        updateData.description = String(body.description).trim();
      }
      if (body.visibility === 'public' || body.visibility === 'private') {
        updateData.visibility = body.visibility;
      }
      if (Array.isArray(body.items)) {
        updateData.tracks = body.items;
      }

      const updated = await req.payload.update({
        collection: 'playlists',
        id,
        req,
        data: updateData,
      });

      if (Array.isArray(body.items)) {
        const prevTracks = Array.isArray(existing.tracks)
          ? (existing.tracks as Record<string, unknown>[])
          : [];
        const prevIds = new Set(prevTracks.map((t) => String(t.id || '')));
        const addedTracks = (body.items as Record<string, unknown>[]).filter(
          (t) => t && !prevIds.has(String(t.id || ''))
        );
        for (const track of addedTracks.slice(0, 5)) {
          void recordTelemetryEvent(req, {
            name: 'favorite_song_add',
            userId: req.user.id,
            source: 'backend',
            forwardToGa4: true,
            params: {
              track_id: String(track.id || ''),
              video_id: String(track.videoId || ''),
              track_title: String(track.title || ''),
              track_artist: String(track.artist || ''),
              playlist_id: String(updated.id),
              playlist_name: updated.title,
              is_favorites_playlist: String(updated.title || '').toLowerCase().includes('favorite'),
              value: 1,
            },
          });
        }
      }

      return json({
        playlist: {
          id: String(updated.id),
          name: updated.title,
          description: updated.description || '',
          visibility: updated.visibility || 'public',
          ownerId: String(extractId(updated.owner) ?? ''),
          items: Array.isArray(updated.tracks) ? updated.tracks : [],
          trackCount: typeof updated.trackCount === 'number' ? updated.trackCount : 0,
          updatedAt: updated.updatedAt,
          createdAt: updated.createdAt,
        },
      });
    },
  },
  {
    path: '/zmusic/playlists/:id',
    method: 'delete',
    handler: async (req) => {
      if (!req.user) {
        return json({ error: 'Sign in to delete playlists.' }, 401);
      }
      const id = String(req.routeParams?.id || '');
      const existing = await req.payload.findByID({
        collection: 'playlists',
        id,
        depth: 0,
        overrideAccess: true,
      });
      if (!existing) return json({ error: 'Playlist not found.' }, 404);

      const isOwner = String(extractId(existing.owner)) === String(req.user.id);
      const canManageAll = await reqHasPermission(req, 'playlists', 'manageAll');
      if (!isOwner && !canManageAll) {
        return json({ error: 'You do not have permission to delete this playlist.' }, 403);
      }

      await req.payload.delete({
        collection: 'playlists',
        id,
        req,
      });

      return json({ deleted: true });
    },
  },

  // 11. Authenticated Play Queue Persistence
  {
    path: '/zmusic/queue',
    method: 'get',
    handler: async (req) => {
      if (!req.user) {
        return json({ error: 'Sign in to access your play queue.' }, 401);
      }
      if (!(await reqHasPermission(req, 'queue', 'read'))) {
        return json({ error: 'Your role does not have access to play queue.' }, 403);
      }
      const existing = await req.payload.find({
        collection: 'queues',
        where: { owner: { equals: req.user.id } },
        limit: 1,
        overrideAccess: true,
      });
      const doc = existing.docs[0];
      return json({
        items: Array.isArray(doc?.items) ? doc.items : [],
        autoNext: doc?.autoNext ?? true,
      });
    },
  },
  {
    path: '/zmusic/queue',
    method: 'put',
    handler: async (req) => {
      if (!req.user) {
        return json({ error: 'Sign in to manage your play queue.' }, 401);
      }
      if (!(await reqHasPermission(req, 'queue', 'update'))) {
        return json({ error: 'Your role does not permit updating the play queue.' }, 403);
      }
      const body = await readBody(req);
      const items = Array.isArray(body.items) ? body.items : [];
      const autoNext = typeof body.autoNext === 'boolean' ? body.autoNext : true;

      const existing = await req.payload.find({
        collection: 'queues',
        where: { owner: { equals: req.user.id } },
        limit: 1,
        overrideAccess: true,
      });

      if (existing.docs[0]) {
        await req.payload.update({
          collection: 'queues',
          id: existing.docs[0].id,
          overrideAccess: true,
          data: { items, autoNext },
        });
      } else {
        await req.payload.create({
          collection: 'queues',
          overrideAccess: true,
          data: { owner: req.user.id, items, autoNext },
        });
      }

      return json({ items, autoNext });
    },
  },

  // 12. Admin RBAC Overview (Roles + Modules + Users)
  {
    path: '/zmusic/admin/rbac',
    method: 'get',
    handler: async (req) => {
      if (!req.user) return json({ error: 'Authentication required.' }, 401);
      const canReadRoles = await reqHasPermission(req, 'roles', 'read');
      if (!canReadRoles) {
        return json({ error: 'Admin role management access required.' }, 403);
      }

      const [rolesRes, modulesRes, usersRes] = await Promise.all([
        req.payload.find({
          collection: 'roles',
          limit: 100,
          sort: 'name',
          overrideAccess: true,
        }),
        req.payload.find({
          collection: 'modules',
          limit: 100,
          sort: 'category',
          overrideAccess: true,
        }),
        req.payload.find({
          collection: 'users',
          limit: 200,
          depth: 1,
          sort: '-createdAt',
          overrideAccess: true,
        }),
      ]);

      return json({
        roles: rolesRes.docs,
        modules: modulesRes.docs,
        users: usersRes.docs.map((u) => {
          const r =
            u.role && typeof u.role === 'object'
              ? (u.role as unknown as PopulatedRole)
              : null;
          return {
            id: u.id,
            username: u.username,
            fullName: u.fullName,
            email: u.email,
            phone: u.phone,
            roleId: extractId(u.role),
            roleName: r?.name || '',
            roleSlug: r?.slug || '',
            createdAt: u.createdAt,
          };
        }),
      });
    },
  },

  // 13. Admin Create / Update / Delete Role
  {
    path: '/zmusic/admin/roles',
    method: 'post',
    handler: async (req) => {
      if (!req.user || !(await reqHasPermission(req, 'roles', 'create'))) {
        return json({ error: 'Forbidden.' }, 403);
      }
      const body = await readBody(req);
      try {
        const created = await req.payload.create({
          collection: 'roles',
          req,
          data: {
            name: String(body.name || '').trim(),
            slug: String(body.slug || '').trim().toLowerCase(),
            description: String(body.description || '').trim(),
            canAccessAdminPanel: Boolean(body.canAccessAdminPanel),
            isSystem: false,
            modulePermissions: Array.isArray(body.modulePermissions)
              ? body.modulePermissions
              : [],
          },
        });
        return json({ role: created }, 201);
      } catch (err) {
        return json(
          { error: err instanceof Error ? err.message : 'Failed to create role.' },
          400
        );
      }
    },
  },
  {
    path: '/zmusic/admin/roles/:id',
    method: 'patch',
    handler: async (req) => {
      if (!req.user || !(await reqHasPermission(req, 'roles', 'update'))) {
        return json({ error: 'Forbidden.' }, 403);
      }
      const id = String(req.routeParams?.id || '');
      const body = await readBody(req);
      try {
        const updated = await req.payload.update({
          collection: 'roles',
          id,
          req,
          data: {
            ...(body.name !== undefined ? { name: String(body.name).trim() } : {}),
            ...(body.description !== undefined
              ? { description: String(body.description).trim() }
              : {}),
            ...(body.canAccessAdminPanel !== undefined
              ? { canAccessAdminPanel: Boolean(body.canAccessAdminPanel) }
              : {}),
            ...(Array.isArray(body.modulePermissions)
              ? { modulePermissions: body.modulePermissions }
              : {}),
          },
        });
        return json({ role: updated });
      } catch (err) {
        return json(
          { error: err instanceof Error ? err.message : 'Failed to update role.' },
          400
        );
      }
    },
  },
  {
    path: '/zmusic/admin/roles/:id',
    method: 'delete',
    handler: async (req) => {
      if (!req.user || !(await reqHasPermission(req, 'roles', 'delete'))) {
        return json({ error: 'Forbidden.' }, 403);
      }
      const id = String(req.routeParams?.id || '');
      try {
        await req.payload.delete({ collection: 'roles', id, req });
        return json({ deleted: true });
      } catch (err) {
        return json(
          { error: err instanceof Error ? err.message : 'Failed to delete role.' },
          400
        );
      }
    },
  },

  // 14. Admin Create / Delete Custom Module
  {
    path: '/zmusic/admin/modules',
    method: 'post',
    handler: async (req) => {
      if (!req.user || !(await reqHasPermission(req, 'modules', 'create'))) {
        return json({ error: 'Forbidden.' }, 403);
      }
      const body = await readBody(req);
      try {
        const created = await req.payload.create({
          collection: 'modules',
          req,
          data: {
            slug: String(body.slug || '').trim().toLowerCase(),
            label: String(body.label || '').trim(),
            description: String(body.description || '').trim(),
            category: String(body.category || 'custom') as
              | 'core'
              | 'playback'
              | 'social'
              | 'administration'
              | 'custom',
            isSystem: false,
            isActive: true,
          },
        });
        return json({ module: created }, 201);
      } catch (err) {
        return json(
          { error: err instanceof Error ? err.message : 'Failed to create module.' },
          400
        );
      }
    },
  },
  {
    path: '/zmusic/admin/modules/:id',
    method: 'delete',
    handler: async (req) => {
      if (!req.user || !(await reqHasPermission(req, 'modules', 'delete'))) {
        return json({ error: 'Forbidden.' }, 403);
      }
      const id = String(req.routeParams?.id || '');
      try {
        await req.payload.delete({ collection: 'modules', id, req });
        return json({ deleted: true });
      } catch (err) {
        return json(
          { error: err instanceof Error ? err.message : 'Failed to delete module.' },
          400
        );
      }
    },
  },

  // 15. Admin Assign Role to User
  {
    path: '/zmusic/admin/users/:id/role',
    method: 'patch',
    handler: async (req) => {
      if (!req.user || !(await reqHasPermission(req, 'users', 'manageAll'))) {
        return json({ error: 'Forbidden.' }, 403);
      }
      const userId = String(req.routeParams?.id || '');
      const body = await readBody(req);
      const roleId = body.roleId;
      if (!roleId) return json({ error: 'roleId is required.' }, 400);

      // Guard: prevent removing super-admin from the sole super-admin
      const targetUser = await req.payload.findByID({
        collection: 'users',
        id: userId,
        depth: 1,
        overrideAccess: true,
      });
      const currentRole = await resolveUserRole(
        req.payload,
        targetUser as unknown as Record<string, unknown>
      );
      if (currentRole?.slug === SUPER_ADMIN_SLUG && String(roleId) !== String(currentRole.id)) {
        return json(
          { error: 'The sole Super Admin account cannot be demoted.' },
          400
        );
      }

      try {
        const updated = await req.payload.update({
          collection: 'users',
          id: userId,
          req,
          depth: 1,
          data: {
            role: Number(roleId),
          },
        });
        const newRole = await resolveUserRole(
          req.payload,
          updated as unknown as Record<string, unknown>
        );
        return json({
          user: {
            id: updated.id,
            username: updated.username,
            fullName: updated.fullName,
            roleId: newRole?.id ?? null,
            roleName: newRole?.name ?? '',
            roleSlug: newRole?.slug ?? '',
          },
        });
      } catch (err) {
        return json(
          { error: err instanceof Error ? err.message : 'Failed to assign role.' },
          400
        );
      }
    },
  },
  // Web GA4 telemetry relay for unload beacons and server geo enrichment
  {
    path: '/zmusic/telemetry',
    method: 'post',
    handler: async (req) => {
      const body = await readBody(req);
      const name = String(body.name ?? '').trim();
      if (!ALLOWED_CLIENT_TELEMETRY_EVENTS.has(name)) {
        return json({ error: 'Unsupported telemetry event.' }, 400);
      }
      const clientId = typeof body.clientId === 'string' ? body.clientId : undefined;
      const userId =
        req.user?.id ??
        (typeof body.userId === 'string' || typeof body.userId === 'number'
          ? body.userId
          : null);
      const params =
        body.params && typeof body.params === 'object' && !Array.isArray(body.params)
          ? (body.params as Record<string, unknown>)
          : {};
      const forwardToGa4 = body.forwardToGa4 !== false;

      const result = await recordTelemetryEvent(req, {
        name,
        params,
        userId,
        clientId,
        source: 'web_beacon',
        forwardToGa4,
      });

      return json({ ok: true, ...result }, 202);
    },
  },
  // Realtime analytics insights snapshot (mirrors GA4 metrics from live backend telemetry)
  {
    path: '/zmusic/analytics/insights',
    method: 'get',
    handler: async (req) => {
      if (!req.user) {
        return json({ error: 'Authentication required.' }, 401);
      }
      const allowed =
        (await reqHasPermission(req, 'roles', 'read')) ||
        (await reqHasPermission(req, 'analytics', 'read'));
      if (!allowed) {
        return json({ error: 'You do not have permission to view analytics insights.' }, 403);
      }

      const url = new URL(req.url || 'http://localhost');
      const range = parseInsightsRange(url.searchParams.get('range'));
      const insights = await computeRealtimeInsights(req.payload, range);
      return json(insights, 200, { 'Cache-Control': 'no-store' });
    },
  },
  // Realtime SSE stream for live telemetry insights updates
  {
    path: '/zmusic/analytics/stream',
    method: 'get',
    handler: async (req) => {
      if (!req.user) {
        return json({ error: 'Authentication required.' }, 401);
      }
      const allowed =
        (await reqHasPermission(req, 'roles', 'read')) ||
        (await reqHasPermission(req, 'analytics', 'read'));
      if (!allowed) {
        return json({ error: 'You do not have permission to stream analytics insights.' }, 403);
      }

      const url = new URL(req.url || 'http://localhost');
      const range = parseInsightsRange(url.searchParams.get('range'));
      const encoder = new TextEncoder();

      let unsubscribe: (() => void) | null = null;
      let debounceTimer: ReturnType<typeof setTimeout> | null = null;
      let keepAliveTimer: ReturnType<typeof setInterval> | null = null;
      let closed = false;

      const cleanup = () => {
        if (closed) return;
        closed = true;
        if (unsubscribe) unsubscribe();
        if (debounceTimer) clearTimeout(debounceTimer);
        if (keepAliveTimer) clearInterval(keepAliveTimer);
      };

      const stream = new ReadableStream({
        async start(controller) {
          const pushSnapshot = async () => {
            if (closed) return;
            try {
              const snapshot = await computeRealtimeInsights(req.payload, range);
              controller.enqueue(
                encoder.encode(`event: insights\ndata: ${JSON.stringify(snapshot)}\n\n`)
              );
            } catch {
              // Ignore transient query errors on live stream.
            }
          };

          await pushSnapshot();

          unsubscribe = subscribeTelemetryUpdates(() => {
            if (closed || debounceTimer) return;
            debounceTimer = setTimeout(() => {
              debounceTimer = null;
              void pushSnapshot();
            }, 1200);
          });

          keepAliveTimer = setInterval(() => {
            if (closed) return;
            try {
              controller.enqueue(encoder.encode(': keepalive\n\n'));
            } catch {
              cleanup();
            }
          }, 20_000);
        },
        cancel() {
          cleanup();
        },
      });

      return new Response(stream, {
        status: 200,
        headers: {
          'Content-Type': 'text/event-stream',
          'Cache-Control': 'no-cache, no-transform',
          Connection: 'keep-alive',
        },
      });
    },
  },
];
