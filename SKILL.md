# Z Music — Antislop Engineering, Copywriting & Design Skill

This document defines the non-negotiable engineering, typography, copywriting, and visual design standards for **Z Music**. Every file, component, API route, and UI string in this repository must adhere to these rules.

---

## 1. Core Antislop Philosophy

AI-generated "slop" manifests in three ways: bloated abstractions in code, hollow marketing hype in copy, and generic neon-gradient cards in UI. Z Music rejects all three in favor of **studio-grade precision**: quiet surfaces, honest hierarchy, sharp typography, and explicit data flow.

---

## 2. Coding Standards (Antislop Engineering)

### Architecture & Structure
- **Explicit boundaries**: Frontend lives in `src/` (Vite + React 19 + TypeScript); headless CMS and PostgreSQL persistence live in `cms/` (Payload CMS v3 + `@payloadcms/db-postgres`); YouTube Music proxy lives in `server/ytmPlugin.ts`.
- **Single source of truth for types**: Shared domain shapes (`AuthUser`, `UserProfile`, `RoleDefinition`, `ModulePermission`, `Playlist`, `PlaylistItem`, `ActivityEvent`) live in `src/types/` and mirror Payload CMS collection schemas.
- **No dead code or speculative wrappers**: Never leave unused props, commented-out blocks, placeholder `TODO` handlers, or one-line pass-through abstractions.
- **Strict TypeScript**: Zero `any` in application logic; handle network and validation errors explicitly with structured error messages.
- **Same-origin session cookies**: Frontend talks to Payload CMS through `/api/cms/*` (proxied to Payload `/api/*`), keeping `payload-token` HTTP-only cookies strictly first-party without CORS token leaks.

### Backend & RBAC Discipline
- **Server-side enforcement always**: Client UI gating (hiding buttons or showing auth modals) is a UX courtesy; every collection (`users`, `roles`, `modules`, `playlists`, `queues`, `follows`, `activities`) enforces ownership and role/module permissions in Payload access control and hooks.
- **Single Super Admin invariant**: Exactly one user may hold the `super-admin` role. Public registration always assigns `customer`. Attempting to assign `super-admin` to a second user is rejected at the database hook layer.
- **Private means private**: Playlists marked `visibility: 'private'` are filtered out at the query/access layer for all non-owners and never emit public activity feed entries.
- **Dynamic module permissions**: Roles reference both built-in and admin-defined custom modules (`modules` collection) with explicit `canRead`, `canCreate`, `canUpdate`, `canDelete`, and `canManageAll` flags.

---

## 3. Copywriting & Microcopy Standards (Antislop Typewriting)

### Voice & Tone
- **Direct, grounded, editorial**: Write like liner notes from an independent record label, not a SaaS pitch deck.
- **Banned vocabulary**: Never use words or phrases such as *"revolutionize"*, *"unleash"*, *"elevate your experience"*, *"seamless journey"*, *"next-gen"*, *"supercharge"*, *"crafted with passion"*, *"delve"*, or *"unlock the power of"*.
- **Action-first labels**: Buttons state the exact verb and object (`Sign in`, `Create playlist`, `Follow`, `Save profile`, `Make private`, `Add to queue`).
- **Honest empty & error states**: Tell the listener what happened and the single next action to take (e.g., *"No public playlists yet."* or *"Sign in to save playlists and manage your play queue."*).
- **Consistent bilingual parity**: Every user-facing string in `src/i18n/translations.ts` exists in both English (`en`) and Indonesian (`id`) with matching tone, conciseness, and structural rhythm.

### Typography Rhythm
- **Display & Headings**: `TikTok Sans`, tight tracking (`-0.04em`), lowercase or sentence case where stylistically anchored.
- **Body**: `TikTok Sans`, `-0.01em` tracking, clean 13px–15px sizing, high legibility.
- **Technical Metadata & Controls**: `IBM Plex Mono`, `10px–11.5px`, uppercase with `tracking-wider` for eyebrows, timestamps, counters, badges, and tabular readouts.
- **Editorial Signature**: `Reenie Beanie` reserved exclusively for closing lyric quotes—never for forms, buttons, or dashboards.

---

## 4. Visual Design Standards (Antislop UI)

### Surface & Color Discipline
- **Token-only styling**: Always use CSS variables (`--p-bg`, `--p-fg`, `--p-card`, `--p-card-deep`, `--p-surface`, `--p-muted`, `--p-border`, `--brand`, `--brand-text`). Never hardcode raw grays or random Tailwind palette colors (`indigo-500`, `purple-600`, etc.).
- **Single accent rule**: Acid-lime (`--brand: #adfa1d` / `--brand-text`) is the sole accent color. Use it sparingly for active states, playback indicators, live badges, and focus rings—never as full-bleed button backgrounds with poor contrast.
- **No decorative gradients**: Surfaces are flat, tactile paper/obsidian planes separated by 1px hairline borders (`var(--p-border)`).
- **Glassmorphism restraint**: `.ui-glass` is reserved for the floating top navigation bar and modal backdrops. Cards and panels remain solid `--p-card` / `--p-card-deep`.

### Layout & Interaction Pattern Parity
- **Unified drawer & modal grammar**: All overlays share the same `bg-black/60 backdrop-blur-sm` scrim, `rounded-2xl` / `border-[var(--p-border)]` container, `IBM Plex Mono` eyebrow header, and Escape-to-close behavior.
- **Consistent control geometry**:
  - Primary action buttons: `rounded-full bg-[var(--p-fg)] text-[var(--p-bg)] font-mono text-[11px]`
  - Secondary action buttons: `rounded-full border border-[var(--p-border)] bg-[var(--p-card)] text-[var(--p-fg)] font-mono text-[11px]`
  - Form inputs: `rounded-xl border border-[var(--p-border)] bg-[var(--p-card-deep)] px-3.5 text-[13.5px] text-[var(--p-fg)] focus:border-[var(--brand-text)] focus:outline-none`
- **Accessible motion**: Respect `prefers-reduced-motion: reduce`. Keep spring transitions brisk (`duration: 0.18`–`0.24` or `damping: 32, stiffness: 320`).
- **Dark & Light parity**: Every new screen (Auth, Profile, Community, Activity, Admin RBAC) must render cleanly in both `.dark` and `:root` light themes without contrast regressions.
