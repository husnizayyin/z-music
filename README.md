# Z Music

Studio-grade listening room with synchronized lyrics, atmospheric WebGL scenes, headless **Payload CMS v3** session & RBAC backend, and **Neon PostgreSQL** persistence.

## Architecture

- **Frontend (`src/`)**: Vite + React 19 + TypeScript + Tailwind CSS + Framer Motion + Three.js
- **YouTube Music Bridge (`server/ytmPlugin.ts`)**: Search, regional charts, and synced lyrics proxy (`/api/ytm/*`)
- **Headless CMS & Auth Backend (`cms/`)**: Payload CMS v3 + Next.js App Router + `@payloadcms/db-postgres` (proxied same-origin via `/api/cms/*`)
- **Database**: Neon PostgreSQL (`DATABASE_URI` in `cms/.env`)

## Key Features

- **Session & Auth (Payload CMS)**: HTTP-only `payload-token` cookie sessions, username or email login, and customer registration (`username`, `fullName`, `email`, `phone`, `password`, `confirmPassword`).
- **Guest vs. Account Access**: Guests can browse charts and play songs; creating playlists, saving tracks, managing the Play Queue, and following listeners require a Z Music account.
- **Profile Page (`/profile` & `/u/:username`)**: View and edit account details, manage playlists with **Public / Private** visibility, and inspect followers, following, and activity.
- **Community & Following Activity (`/community`)**: Discover listeners, follow/unfollow accounts, and monitor public playlist updates from people you follow.
- **Dynamic Role & Custom Module RBAC (`/admin` & `http://localhost:3001/admin`)**: Sole Super Admin invariant, custom role creation, custom module registration, granular CRUD + `Manage All` matrix per module, and user role assignment.

## Documentation

- [SKILL.md](SKILL.md) — Antislop coding, copywriting, and visual design standards
- [DESIGN.md](DESIGN.md) — Z Music design system tokens, typography, and component grammar
- [test-001-zmusic-e2e.md](test-001-zmusic-e2e.md) — End-to-end verification scenario for `e2e-runtest`

## Running Locally

```bash
# 1. Seed Neon PostgreSQL (modules, roles, sole Super Admin, sample customers)
npm run seed:cms

# 2. Start Payload CMS backend (port 3001)
npm run dev:cms

# 3. Start Z Music frontend (port 5173)
npm run dev
```

- **App**: `http://localhost:5173`
- **Payload CMS Admin**: `http://localhost:3001/admin`
