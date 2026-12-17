# Lyrics Showcase

An atmospheric, editorial-grade interactive lyrics experience built with **React 19**, **TypeScript**, **Three.js**, **Framer Motion**, and **Tailwind CSS**. Originally crafted around Raim Laode's *"Dunia Yang Nanti"* as a bundled offline flagship track, **Lyrics Showcase** combines kinetic per-character typography, real-time WebGL and Canvas 2D weather physics, a dual-engine audio player, persistent playlists and queues, and a custom server-side **YouTube Music + LRCLIB** middleware pipeline capable of searching, playing, and synchronizing lyrics for virtually any song.

![React](https://img.shields.io/badge/React-19.1-149eca?style=flat-square&logo=react&logoColor=white)
![TypeScript](https://img.shields.io/badge/TypeScript-5.7-3178c6?style=flat-square&logo=typescript&logoColor=white)
![Vite](https://img.shields.io/badge/Vite-6.2-646cff?style=flat-square&logo=vite&logoColor=white)
![Three.js](https://img.shields.io/badge/Three.js-0.174-000000?style=flat-square&logo=threedotjs&logoColor=white)
![Tailwind CSS](https://img.shields.io/badge/Tailwind_CSS-3.4-06b6d4?style=flat-square&logo=tailwindcss&logoColor=white)
![Framer Motion](https://img.shields.io/badge/Framer_Motion-12.4-0055ff?style=flat-square&logo=framer&logoColor=white)

---

## Table of Contents

- [Overview](#overview)
- [Key Features](#key-features)
- [Tech Stack](#tech-stack)
- [System Architecture](#system-architecture)
- [Directory Structure](#directory-structure)
- [Getting Started](#getting-started)
  - [Prerequisites](#prerequisites)
  - [Installation](#installation)
  - [Development Server](#development-server)
  - [Production Build & Preview](#production-build--preview)
  - [Deployment Considerations](#deployment-considerations)
- [Deep Dive: Core Subsystems](#deep-dive-core-subsystems)
  - [1. Atmospheric Rendering Engine (`HeroAtmosphere`)](#1-atmospheric-rendering-engine-heroatmosphere)
  - [2. Kinetic Vapor-In Typography (`VaporText`)](#2-kinetic-vapor-in-typography-vaportext)
  - [3. Dual-Engine Audio Player (`useMusicPlayer`)](#3-dual-engine-audio-player-usemusicplayer)
  - [4. Four-Tier Accurate Lyrics Resolution (`ytmPlugin`)](#4-four-tier-accurate-lyrics-resolution-ytmplugin)
  - [5. Design System, Motion Craft & Accessibility](#5-design-system-motion-craft--accessibility)
- [API Reference (Vite Middleware)](#api-reference-vite-middleware)
  - [`GET /api/ytm/search`](#get-apiytmsearch)
  - [`GET /api/ytm/track`](#get-apiytmtrack)
  - [`GET /api/ytm/lyrics`](#get-apiytmlyrics)
- [Keyboard Shortcuts & Interactive Controls](#keyboard-shortcuts--interactive-controls)
- [State Persistence & Data Models](#state-persistence--data-models)
- [Customization Guide](#customization-guide)
- [Troubleshooting & Known Limitations](#troubleshooting--known-limitations)
- [Credits & Acknowledgments](#credits--acknowledgments)

---

## Overview

Most web-based lyric viewers treat lyrics as static blocks of text or basic scrolling lists. **Lyrics Showcase** reimagines lyric consumption as a full-viewport, sensory-driven editorial stage. Every active line materializes character-by-character from a soft vaporous blur into sharp typographic focus, framed by reactive atmospheric environments that shift automatically with the emotional arc of the song—from an undulating WebGL **Aurora** during an intro or verse, to interactive **Rain** with umbrella cursor physics during a chorus, to drifting **Snow** across a reflective bridge, and finally volumetric **God Rays** illuminating the outro.

Out of the box, the application ships with a verified, hand-timed local MP3 asset (*Dunia Yang Nanti* by Raim Laode, complete with curated lyric snippets and section-mapped moods) so the experience works immediately even without network playback. At the same time, pressing `⌘K` / `Ctrl+K` opens an integrated **YouTube Music Catalog** modal backed by a custom Vite server middleware. Users can search by song title or artist, paste any YouTube or YouTube Music URL (including `youtu.be`, `music.youtube.com`, `shorts`, or raw 11-character video IDs), queue tracks into a persistent **Next to Play** list, organize custom playlists, and automatically resolve the most accurate synchronized or native lyrics available.

---

## Key Features

- **Kinetic Per-Character Vapor-In Stage**: Every lyric line animates into view character-by-character with subtle horizontal drift (`--vapor-x`), vertical rise, scale contraction (`1.32 → 1.0`), and Gaussian blur dissolution (`12px → 0px`), while simultaneously displaying subtle previous and upcoming context lines.
- **Four Interactive Atmospheric Scenes**:
  - **Aurora** *(Three.js WebGL GLSL Shader)*: Layered value-noise curtains with theme-aware color palettes and pointer-reactive hem lift.
  - **Rain** *(Canvas 2D Physics)*: Slanted rainfall droplets that deflect around the user's cursor like an invisible umbrella and trigger a 64-bin 1D shallow-water ripple wave simulation along the bottom edge.
  - **Snow** *(Canvas 2D Physics)*: Gently drifting snowflakes with radial cursor wind repulsion and gradual snowdrift accumulation with neighbor diffusion at the base of the viewport.
  - **God Rays** *(Three.js WebGL GLSL Shader)*: Volumetric light shafts radiating from a pointer-tracked origin paired with procedurally twinkling floating dust motes.
- **Auto Mood Synchronization**: Automatically transitions the background weather scene to match the `mood` assigned to each lyric section, with one-click manual overrides via the bottom-center pill switcher or by clicking directly on the hero canvas.
- **Idle Auto-Preview Mode**: Before the user initiates audio playback, the hero stage cycles through curated highlight lines every `3.8` seconds (with a pause/resume toggle), ensuring the landing experience feels alive immediately on load.
- **Dual-Engine Audio Architecture**: Transparently orchestrates both a native HTML5 `<audio>` element (for bundled offline MP3 tracks) and a lazily loaded, offscreen **YouTube IFrame Player API** instance (for streaming YouTube Music catalog tracks), synchronized via a `requestAnimationFrame` polling loop.
- **YouTube Music Search & Direct Link Resolution**: Queries YouTube Music's `WEB_REMIX` InnerTube endpoint filtered strictly for songs, or resolves direct YouTube URLs/IDs via YouTube's oEmbed endpoint. Includes one-click **Quick Picks** chips and session-scoped recent tracks.
- **Four-Tier Accurate Lyrics Pipeline**: Combines exact LRCLIB lookups, strict token-overlap & duration-scored LRCLIB searches, native YouTube Music `MPLYt` lyrics extraction (100% bound to the exact `videoId`), and plain-text timeline distribution as a final fallback.
- **Real-Time Sync Offset Fine-Tuner**: Allows listeners to nudge lyric timing forward or backward from `-5.0s` to `+5.0s` in `0.5s` increments (with one-click reset to `0.0s`) whenever an alternate audio upload differs slightly from an LRC timestamp.
- **Curated Lyric Snippets & Full Synchronized Timeline**: Highlights memorable stanzas as interactive jump cards (auto-generated for YouTube tracks or hand-curated for the flagship track) and renders the entire song grouped by musical sections with live active-line indicators.
- **Playlists & Persistent "Next to Play" Queue**: Slide-over drawer with two tabs (`Next to Play` and `Daftar Playlist`), queue reordering (move up/down, remove, clear), automatic progression to the next queued track upon song completion, custom playlist creation/deletion, and automatic `localStorage` persistence.
- **Radial View-Transition Theme Switcher**: Toggles between dark and light themes using the browser's native **View Transitions API** (`document.startViewTransition`) with a radial `clip-path: circle(...)` expansion originating directly from the exact `(x, y)` click coordinates of the theme button.
- **Handwritten Closing Quote Footer**: Renders each track's closing quote in the `Reenie Beanie` cursive typeface revealed via a smooth horizontal `clip-path` wipe animation (`hw-wipe`).

---

## Tech Stack

| Layer | Technology | Version | Purpose |
| :--- | :--- | :--- | :--- |
| **UI Framework** | React & React DOM | `^19.1.0` | Component architecture, hooks, and concurrent rendering |
| **Language** | TypeScript | `^5.7.2` | Strict static typing (`strict: true`, `noUnusedLocals`, `noUnusedParameters`) |
| **Build Tool & Dev Server** | Vite | `^6.2.0` | Fast HMR, asset bundling, and custom server middleware hosting |
| **WebGL Graphics** | Three.js | `^0.174.0` | Fullscreen orthographic GLSL fragment shaders for Aurora and God Rays |
| **UI Motion** | Framer Motion | `^12.4.7` | Modal transitions, slide-over spring drawer, card hover physics, active indicators |
| **Styling** | Tailwind CSS + PostCSS | `^3.4.17` | Utility-first layout, class-based dark mode, CSS custom property tokens |
| **Icons** | Lucide React | `^0.468.0` | Crisp geometric UI icons across controls, weather pills, and drawers |
| **Typography** | Google Fonts | — | `TikTok Sans` (UI/display), `IBM Plex Mono` (metadata/timestamps), `Reenie Beanie` (closing quote) |
| **External Data APIs** | YouTube Music InnerTube, YouTube oEmbed, YouTube IFrame API, LRCLIB | — | Song search, metadata resolution, audio streaming, and synced/plain lyrics |

---

## System Architecture

Lyrics Showcase is structured as a single-page React application paired with a lightweight, zero-dependency Node HTTP middleware embedded directly inside Vite (`server/ytmPlugin.ts`). Running the search and lyrics resolution logic inside Vite's server layer solves two critical constraints: it eliminates browser CORS restrictions when querying `music.youtube.com` and `lrclib.net`, and it lets the server send authentic `WEB_REMIX` headers while performing heavy candidate scoring before returning a clean, typed `ParsedLyricLine[]` timeline to the frontend.

```text
┌──────────────────────────────────────────────────────────────────────────────┐
│                            Browser (React 19 SPA)                            │
│                                                                              │
│  ┌─────────────────────┐  ┌──────────────────────────┐  ┌─────────────────┐  │
│  │   App.tsx (Stage)   │  │   HeroAtmosphere.tsx     │  │   VaporText     │  │
│  │  - Theme Transitions│  │  - Three.js GLSL Shaders │  │  - Per-char CSS │  │
│  │  - Sync Offset (+/-)│  │  - Canvas 2D Physics     │  │    vapor-in     │  │
│  │  - Snippets & Full  │  │  - IntersectionObserver  │  └─────────────────┘  │
│  │    Lyric Timeline   │  └──────────────────────────┘                       │
│  └──────────┬──────────┘                                                     │
│             │                                                                │
│  ┌──────────▼──────────┐  ┌──────────────────────────┐  ┌─────────────────┐  │
│  │  useMusicPlayer.ts  │  │  YouTubeMusicSearch.tsx  │  │ PlaylistDrawer  │  │
│  │  - HTML5 <audio>    │  │  - Search & Quick Picks  │  │  - Next Queue   │  │
│  │  - YT IFrame Player │  │  - URL / Video ID Parser │  │  - Playlists    │  │
│  │  - RAF Time Polling │  │  - Recent Tracks         │  │  - localStorage │  │
│  └──────────┬──────────┘  └────────────┬─────────────┘  └─────────────────┘  │
└─────────────┼──────────────────────────┼─────────────────────────────────────┘
              │ YouTube IFrame API       │ HTTP JSON (/api/ytm/*)
              ▼                          ▼
   ┌────────────────────┐   ┌──────────────────────────────────────────────────┐
   │  youtube.com       │   │     Vite Server Middleware (server/ytmPlugin.ts) │
   │  /iframe_api       │   │  - GET /api/ytm/search  -> YTM InnerTube search  │
   │  (Audio Stream)    │   │  - GET /api/ytm/track   -> YouTube oEmbed API    │
   └────────────────────┘   │  - GET /api/ytm/lyrics  -> 4-Tier Lyrics Engine  │
                            └──────────────┬────────────────────────┬──────────┘
                                           │                        │
                                           ▼                        ▼
                              ┌────────────────────────┐  ┌────────────────────┐
                              │  music.youtube.com     │  │    lrclib.net      │
                              │  /youtubei/v1/search   │  │  /api/get          │
                              │  /youtubei/v1/next     │  │  /api/search       │
                              │  /youtubei/v1/browse   │  │  (Synced & Plain)  │
                              └────────────────────────┘  └────────────────────┘
```

---

## Directory Structure

```text
lyrics_showcase/
├── index.html                           # HTML entry, dark-mode default, SVG vinyl favicon, Google Fonts
├── package.json                         # Project metadata, scripts, and dependency manifest
├── postcss.config.js                    # PostCSS configuration (Tailwind CSS + Autoprefixer)
├── tailwind.config.js                   # Tailwind darkMode ('class') and custom font families
├── tsconfig.json                        # Strict TypeScript compiler configuration (ES2022, bundler)
├── vite.config.ts                       # Vite config registering React plugin, ytmApiPlugin, and audio assets
├── server/
│   └── ytmPlugin.ts                     # Vite middleware: YTM search, oEmbed resolver, & 4-tier lyrics engine
└── src/
    ├── main.tsx                         # React 19 StrictMode root mount
    ├── index.css                        # Design system CSS variables, signature keyframes, glassmorphism, a11y
    ├── vite-env.d.ts                    # Vite client & asset module type declarations
    ├── App.tsx                          # Main orchestrator: nav, hero stage, player dock, snippets, timeline, footer
    ├── assets/
    │   └── dunia-yang-nanti.mp3         # Bundled offline flagship audio track (Raim Laode)
    ├── components/
    │   ├── HeroAtmosphere.tsx           # Three.js WebGL shaders (Aurora, God Rays) + Canvas 2D (Rain, Snow)
    │   ├── PlaylistDrawer.tsx           # Slide-over drawer for Next to Play queue & custom playlists
    │   ├── SectionDividerTicks.tsx      # Architectural hairline divider aligned to the 1200px layout rail
    │   ├── VaporText.tsx                # Per-character staggered vapor-in kinetic text renderer
    │   └── YouTubeMusicSearch.tsx       # Command-palette style search modal with Quick Picks & recents
    ├── data/
    │   └── lyrics.ts                    # Verified timeline, metadata, curated snippets, and time formatter
    ├── hooks/
    │   └── useMusicPlayer.ts            # Unified dual-engine playback hook (HTML5 Audio + YouTube IFrame API)
    └── types/
        └── music.ts                     # Shared TypeScript interfaces, auto-snippet builder, YouTube URL parser
```

---

## Getting Started

### Prerequisites

Ensure your development environment meets the following requirements:

- **Node.js** `v18.0.0` or higher (Node `v20+` recommended, as the Vite server middleware relies on the native global `fetch` API).
- **pnpm** (recommended—`pnpm-lock.yaml` is tracked in the repository) or **npm**.
- An active internet connection for Google Fonts, YouTube Music search/streaming, and LRCLIB lyric resolution. The bundled local MP3 (*Dunia Yang Nanti*) plays offline without external API calls.

### Installation

Clone the repository and install dependencies:

```bash
git clone <your-repository-url>
cd lyrics_showcase
pnpm install
```

*(Alternatively, if you prefer npm: `npm install`)*

### Development Server

Start the Vite development server (which automatically mounts the `/api/ytm/*` middleware):

```bash
pnpm dev
```

Vite will launch the application locally (by default at `http://localhost:5173`). Hot Module Replacement (HMR) is enabled for all React components, shaders, and CSS files.

### Production Build & Preview

Type-check the codebase with `tsc -b` and bundle optimized production assets into `dist/`:

```bash
pnpm build
```

Preview the production bundle locally with the `/api/ytm/*` middleware still active (registered via `configurePreviewServer` in `server/ytmPlugin.ts`):

```bash
pnpm preview
```

### Deployment Considerations

Because `server/ytmPlugin.ts` attaches its HTTP routes through Vite's `configureServer` and `configurePreviewServer` hooks, running `pnpm preview` or a custom Node server works seamlessly with full YouTube Music search and lyrics fetching.

If you deploy the compiled `dist/` directory to a **static-only host** (such as GitHub Pages or an S3 bucket without a backend), the bundled local track (*Dunia Yang Nanti*) will continue to function fully, while requests to `/api/ytm/search`, `/api/ytm/track`, and `/api/ytm/lyrics` will return `404` unless you expose those three handlers as serverless functions (for example, Vercel Functions under `api/ytm/*.ts`, Cloudflare Workers, or a lightweight Express/Fastify proxy). The handler functions inside `server/ytmPlugin.ts` use standard Fetch API calls and Node `IncomingMessage`/`ServerResponse` types, making them straightforward to extract into standalone serverless routes.

---

## Deep Dive: Core Subsystems

### 1. Atmospheric Rendering Engine (`HeroAtmosphere`)

Located in `src/components/HeroAtmosphere.tsx`, `HeroAtmosphere` renders a full-bleed background canvas behind the lyric stage (`z-0`, `pointer-events-none`) and dynamically swaps between two rendering backends depending on the active `WeatherScene`:

- **WebGL Backend (`aurora` & `godrays`)**:
  - Creates a `THREE.WebGLRenderer` with `alpha: true`, `antialias: false`, and `powerPreference: "high-performance"`.
  - Caps device pixel ratio at `Math.min(window.devicePixelRatio || 1, 1.5)` to keep GPU fill-rate costs low on high-DPI displays.
  - Renders a single fullscreen `PlaneGeometry(2, 2)` through an `OrthographicCamera(-1, 1, 1, -1, 0, 1)` with three shader uniforms: `uTime`, `uPointer` (smoothly interpolated with `lerp(..., 0.06)`), and `uDark` (`1.0` in dark mode, `0.0` in light mode).
  - **Aurora Fragment Shader**: Evaluates dual-frequency procedural value noise to form undulating atmospheric curtains and Gaussian light bands. Pointer proximity produces an exponential `hemLift` (`exp(-pointerDist * 3.5) * 0.14`) that gently elevates the aurora curtain beneath the cursor.
  - **God Rays Fragment Shader**: Projects dual sinusoidal angular beams from an upper-right origin shifted subtly by cursor X position, modulated by exponential distance falloff and overlaid with a `42 × 26` procedural grid of softly twinkling dust motes.
  - Properly disposes geometries, shader materials, and WebGL contexts on scene unmount or switch to prevent GPU memory leaks.

- **Canvas 2D Physics Backend (`rain` & `snow`)**:
  - Automatically adapts particle density to viewport width: **95** raindrops on desktop (**45** on mobile `< 768px`) and **80** snowflakes on desktop (**40** on mobile).
  - **Rain Umbrella Physics & Water Ripples**: When a droplet enters a `72px` radius above the cursor (`dy < 10`), it is deflected outward horizontally and nudged upward, mimicking droplets glancing off an invisible umbrella. When droplets strike the bottom edge, they inject velocity into a **64-bin** 1D shallow-water heightfield (`heights` and `vels` `Float32Array` buffers) that propagates damped spring ripples across the floor of the viewport.
  - **Snow Wind & Drift Accumulation**: Snowflakes within `90px` of the cursor experience radial repulsion proportional to `(1 - dist / 90) * 2.4`. Upon landing, particles accumulate in a 64-bin snowdrift array capped at `26px` height and smoothed each frame with neighbor diffusion (`0.96` self + `0.02` left/right).

- **Viewport-Aware Performance**: An `IntersectionObserver` (`threshold: 0.02`) tracks whether the hero section is visible. As soon as the user scrolls down to the curated snippets or full lyrics timeline, the animation loop short-circuits without issuing WebGL draw calls or Canvas 2D paints.

### 2. Kinetic Vapor-In Typography (`VaporText`)

Located in `src/components/VaporText.tsx`, `VaporText` breaks each lyric line into word wrappers (`whitespace-nowrap` to prevent awkward mid-word line breaks) and individual character spans. Each character receives:

- A deterministic horizontal drift offset `--vapor-x: (((idx % 5) - 2) * 0.04)em`, creating organic lateral dispersion.
- A staggered `animationDelay` (`idx * staggerMs`, defaulting to `26ms` per character).
- The `.animate-vapor-in` keyframe (`900ms cubic-bezier(0.22, 1, 0.36, 1)`), transitioning from `opacity: 0; filter: blur(12px); transform: translate(var(--vapor-x), 0.35em) scale(1.32)` to crisp, untransformed focus.
- Full screen-reader accessibility via `aria-label={text}` on the parent wrapper and `aria-hidden="true"` on individual character spans so assistive technologies read the complete sentence cleanly rather than spelling out individual letters.

### 3. Dual-Engine Audio Player (`useMusicPlayer`)

Located in `src/hooks/useMusicPlayer.ts`, `useMusicPlayer` abstracts away the differences between local MP3 playback and remote YouTube streaming behind a single cohesive interface (`togglePlay`, `seekTo`, `currentTime`, `duration`, `isPlaying`, `isBuffering`, `isMuted`, `isLooping`, `playbackError`).

- **Lazy YouTube IFrame API Injection**: The `https://www.youtube.com/iframe_api` script is only injected once on demand when the user first selects a YouTube Music track, cached via a module-level singleton promise (`ytApiPromise`).
- **Offscreen Player Mount**: The YouTube player mounts inside a `200×200` offscreen container (`-right-[260px] -bottom-[260px] opacity-0 pointer-events-none`) configured with `controls: 0`, `disablekb: 1`, `playsinline: 1`, and `origin: window.location.origin`.
- **High-Frequency Time Synchronization**: While `isPlaying` is `true`, a `requestAnimationFrame` loop polls `audioRef.current.currentTime` (for local assets) or `ytPlayerRef.current.getCurrentTime()` (for YouTube tracks), delivering 60fps scrubber updates and tight lyric line transitions.
- **Embed Restriction Handling**: If a copyright holder disables third-party embedding for a specific YouTube upload (error codes `101` or `150`), the hook surfaces a clear, actionable banner inside the hero stage prompting the user to pick an Official Lyric or alternate audio upload from the search modal.
- **Seamless Queue Continuation**: When a track ends and `isLooping` is disabled, `onTrackEnded` triggers `playNextInQueue()`, automatically popping the top item from the persistent queue, fetching its lyrics, and starting playback.

### 4. Four-Tier Accurate Lyrics Resolution (`ytmPlugin`)

Located in `server/ytmPlugin.ts`, `fetchAccurateLyrics()` executes a strict, progressive four-tier waterfall designed to maximize timestamp accuracy while preventing false-positive lyric mismatches (such as karaoke covers, slowed/sped-up edits, or similarly named songs by different artists):

1. **Tier 1 — LRCLIB Exact Match (`lrclib-exact`)**:
   - Strips noisy parenthetical tags (`(feat. ...)`, `(Official Lyric Video)`, `[Remastered]`, `- Topic`) via `cleanTrackString()`.
   - Queries `https://lrclib.net/api/get` with exact `track_name`, `artist_name`, and rounded `duration`.
   - If `syncedLyrics` is returned, it immediately parses the LRC timestamps into a structured timeline.

2. **Tier 2 — LRCLIB Strict-Scored Search (`lrclib-synced`)**:
   - Queries `https://lrclib.net/api/search` using structured parameters first, then a combined `q` fallback.
   - Evaluates every returned candidate with `scoreLrcCandidate()`, which normalizes Unicode diacritics and computes:
     - **Bidirectional Title Token Overlap**: `titleScore = recall * 0.7 + precision * 0.3`. Candidates with `titleRecall < 0.65` are immediately rejected.
     - **Artist Verification**: Requires at least one normalized artist token to match against the candidate's artist or title tokens.
     - **Duration Proximity**: Rejects any candidate whose duration differs by more than `20` seconds from the requested track, awarding up to `+25` points for matches within `±3` seconds.
     - **Variant Penalty**: Subtracts `35` points if the candidate contains `karaoke`, `sped up`, `slowed`, `remix`, `instrumental`, or `cover` when the requested track does not.
   - Only accepts candidates scoring `>= 65`, prioritizing synced LRC entries (`+25` bonus).

3. **Tier 3 — YouTube Music Native Lyrics (`ytm-native`)**:
   - If no high-confidence synced LRC exists, the middleware queries `https://music.youtube.com/youtubei/v1/next` using the exact 11-character `videoId`, extracts the `MPLYt...` lyrics browse ID, and fetches the lyrics text directly from `https://music.youtube.com/youtubei/v1/browse`.
   - Because this lookup is bound strictly to `videoId`, it guarantees 100% track accuracy for songs present in YouTube Music's own lyric database.

4. **Tier 4 — Strict-Matched LRCLIB Plain Lyrics (`lrclib-plain`) & Instrumental Fallback (`none`)**:
   - Falls back to the highest-scoring `plainLyrics` candidate from Tier 2 if available, distributing lines evenly across the usable song duration (after a short intro offset) via `parsePlainLyricsToTimeline()`.
   - If all four tiers yield no text (e.g., pure instrumentals), returns a single `Now Playing` instrumental placeholder so the audio player and atmospheric visuals remain fully operational.

Every resolved timeline automatically assigns progressive musical section labels (`Intro`, `Verse 1`, `Pre-Chorus`, `Chorus`, `Bridge`, `Chorus II`, `Outro`), atmospheric moods (`aurora` → `rain` → `snow` → `godrays`), highlight markers, and auto-generated curated snippets via `buildCuratedSnippets()`.

### 5. Design System, Motion Craft & Accessibility

Defined in `src/index.css` and `tailwind.config.js`, the visual system draws inspiration from minimal editorial architecture (`husnizayn.com`):

- **Semantic CSS Tokens**: Light and dark palettes are driven by CSS variables (`--p-bg`, `--p-fg`, `--p-card`, `--p-card-deep`, `--p-surface`, `--p-muted`, `--p-border`, `--p-rail`, `--brand: #adfa1d`, `--brand-text`), paired with a `1200px` vertical rail framing every section.
- **Liquid-Glass Dose Cap (`.ui-glass`)**: Heavy `backdrop-filter: blur(40px) saturate(2)` glassmorphism with specular inset borders is intentionally restricted to the floating top navigation pill so content cards remain sharp and legible.
- **View Transitions Radial Reveal**: Clicking the theme toggle stores the pointer's `clientX` and `clientY` in `--theme-x` and `--theme-y`, then triggers `document.startViewTransition()` to expand the new theme radially from the button (`circle(0px)` → `circle(150vmax)` over `0.65s`).
- **Reduced Motion Compliance**: A dedicated `@media (prefers-reduced-motion: reduce)` block disables smooth scrolling, vapor-in animations, equalizer pulses, handwritten clip-path wipes, and view transitions; `App.tsx` also pauses idle auto-preview rotation, and `HeroAtmosphere.tsx` freezes shader time (`uTime = 1.0`) when reduced motion is preferred.

---

## API Reference (Vite Middleware)

All endpoints are served under `/api/ytm/*` with `Content-Type: application/json; charset=utf-8` and `Cache-Control: no-store`.

### `GET /api/ytm/search`

Searches YouTube Music's song catalog using the `WEB_REMIX` InnerTube API.

- **Query Parameters**:
  - `q` *(string, required)* — Song title, artist name, or search phrase.
- **Response (`200 OK`)**:
  ```json
  {
    "results": [
      {
        "videoId": "M2QKS9tte9g",
        "title": "Komang",
        "artist": "Raim Laode",
        "album": "Komang",
        "durationSec": 223,
        "durationText": "3:43",
        "thumbnail": "https://lh3.googleusercontent.com/...=w240-h240"
      }
    ]
  }
  ```
- **Example**:
  ```bash
  curl "http://localhost:5173/api/ytm/search?q=Raim+Laode+Komang"
  ```

### `GET /api/ytm/track`

Resolves metadata for a direct YouTube or YouTube Music video ID using YouTube's oEmbed API (splitting `"Artist - Title"` patterns and stripping `- Topic` suffixes).

- **Query Parameters**:
  - `videoId` *(string, required)* — 11-character YouTube video ID (`^[a-zA-Z0-9_-]{11}$`).
- **Responses**:
  - `200 OK`: `{ "track": { ...YtmTrackResult } }`
  - `400 Bad Request`: `{ "error": "Invalid YouTube video ID" }`
  - `404 Not Found`: `{ "error": "Track not found" }`
- **Example**:
  ```bash
  curl "http://localhost:5173/api/ytm/track?videoId=awWKxGftWh4"
  ```

### `GET /api/ytm/lyrics`

Runs the 4-tier accurate lyrics pipeline and returns a ready-to-render lyric timeline.

- **Query Parameters**:
  - `title` *(string, required)* — Track title.
  - `artist` *(string, optional)* — Artist name (strongly recommended for accurate LRCLIB matching).
  - `duration` *(number, optional)* — Track duration in seconds (used for Tier 1 exact match and Tier 2 duration proximity scoring).
  - `videoId` *(string, optional)* — 11-character YouTube video ID (enables Tier 3 native YouTube Music lyrics fallback).
- **Response (`200 OK`)**:
  ```json
  {
    "synced": true,
    "source": "lrclib-exact",
    "lines": [
      {
        "id": "intro",
        "time": 0,
        "endTime": 12.6,
        "text": "Dunia Yang Nanti — Raim Laode",
        "section": "Intro",
        "mood": "aurora",
        "isInstrumental": true
      },
      {
        "id": "lrc-0",
        "time": 12.6,
        "endTime": 16.5,
        "text": "Waktu bawa kita",
        "section": "Verse 1",
        "mood": "aurora",
        "highlight": false
      }
    ]
  }
  ```
- **Possible `source` values**: `'lrclib-exact'`, `'lrclib-synced'`, `'ytm-native'`, `'lrclib-plain'`, `'none'`.

---

## Keyboard Shortcuts & Interactive Controls

| Input / Shortcut | Context | Action |
| :--- | :--- | :--- |
| `⌘K` / `Ctrl+K` | Global | Toggle the YouTube Music Search modal |
| `Space` | Main stage (modals closed) | Play / Pause the active track |
| `ArrowRight` (`→`) | Main stage (modals closed) | Jump forward to the next lyric line (or next preview line) |
| `ArrowLeft` (`←`) | Main stage (modals closed) | Jump backward to the previous lyric line (or previous preview line) |
| `Escape` | Search modal / Playlist drawer | Close the active overlay |
| **Click Hero Background** | Hero stage empty space | Disable Auto Mood and cycle through Aurora → Rain → Snow → God Rays |
| **Click Any Lyric Line** | Full Lyrics Timeline | Seek immediately to that timestamp (offset-adjusted) and begin playback |
| **Click Curated Snippet** | Potongan Lirik Pilihan | Seek to the stanza's timestamp, start playback, and smooth-scroll to `#stage` |
| **Sync `−` / `+` / Reset** | Lyrics Timeline Header | Adjust lyric synchronization from `-5.0s` to `+5.0s` in `0.5s` steps (click value to reset to `0.0s`) |

---

## State Persistence & Data Models

User playlists and the upcoming playback queue are automatically serialized to `localStorage` on every change:

| Storage Key | Type | Default Seed |
| :--- | :--- | :--- |
| `lyrics_showcase_playlists_v1` | `Playlist[]` | Two starter playlists: **Pilihan Indonesia** *(system playlist, non-deletable, 4 Indonesian tracks)* and **Favorit Saya** *(user playlist)* |
| `lyrics_showcase_queue_v1` | `PlaylistItem[]` | Pre-populated with 3 starter YouTube Music tracks (*Komang*, *Hati-Hati di Jalan*, *Bertaut*) |

Session-only state (such as `recentTracks` capped at 8 items, `syncOffset`, `weatherScene`, and `autoMood`) resets cleanly on page reload.

---

## Customization Guide

### Replacing the Default Offline Flagship Track

1. Place your `.mp3`, `.m4a`, or `.ogg` audio file inside `src/assets/`.
2. Update the import path in `src/App.tsx`:
   ```ts
   import songAudio from './assets/your-song.mp3';
   ```
3. Update `SONG_META`, `LYRICS_TIMELINE`, and `CURATED_SNIPPETS` in `src/data/lyrics.ts` with your track's title, artist, duration (in seconds), timestamps, and section moods.

### Customizing Quick Pick Search Chips

Edit the `QUICK_PICKS` array in `src/components/YouTubeMusicSearch.tsx` to feature any artists, genres, or tracks you want accessible with a single click inside the search modal.

### Adding a New Atmospheric Scene

1. Extend the `WeatherScene` union type in `src/components/HeroAtmosphere.tsx` (e.g., `"aurora" | "rain" | "snow" | "godrays" | "starfield"`).
2. Add the corresponding WebGL fragment shader or Canvas 2D simulation branch in `HeroAtmosphere.tsx`.
3. Register the scene's label, description, and Lucide icon in `WEATHER_ORDER` and `WEATHER_META` inside `src/App.tsx`.

### Adjusting Brand Colors & Fonts

- **Colors & Tokens**: Modify `:root` and `.dark` custom properties in `src/index.css` (notably `--brand` and `--brand-text`, which default to electric acid-lime `#adfa1d` in dark mode and deep olive `#3f6212` in light mode for WCAG contrast).
- **Fonts**: Update the Google Fonts `<link>` in `index.html` and the `fontFamily` definitions in `tailwind.config.js`.

---

## Troubleshooting & Known Limitations

- **YouTube Error `101` or `150` (Embed Disabled)**: Some official music videos restrict playback inside embedded third-party players. When this occurs, Lyrics Showcase displays an amber alert banner with a **"Cari Versi Lain"** button—select an *Official Lyric Video*, *Audio*, or Topic upload of the same song instead.
- **Lyrics Slightly Ahead or Behind Audio**: Different YouTube uploads of a song can have longer or shorter silent intros than the studio master timed on LRCLIB. Use the **Sync** pill (`-5.0s` to `+5.0s`) in the Full Lyrics header to align lines on the fly without interrupting playback.
- **Unsynced (`YouTube Music Lyrics` / `Plain Lyrics`) Tracks**: When a song has no timestamped `.lrc` entry on LRCLIB, the middleware distributes plain lyrics evenly across the track duration. You can still click any line to jump or switch to manual line stepping with `←` / `→`.
- **Unofficial YouTube Music InnerTube Endpoint**: The search and native lyrics endpoints communicate with `music.youtube.com/youtubei/v1/*` using `WEB_REMIX` client context (`hl: 'id'`, `gl: 'ID'`). If YouTube changes its internal response schema or rate-limits requests, `server/ytmPlugin.ts` may require updating `clientVersion` or shelf parser paths.
- **WebGL Unavailable**: On environments without hardware acceleration or WebGL support, `HeroAtmosphere` catches renderer initialization errors gracefully so the lyric stage, audio playback, and Canvas 2D scenes (`Rain` and `Snow`) continue working without crashing.

---

## Credits & Acknowledgments

- **Flagship Track**: *"Dunia Yang Nanti"* by **Raim Laode** (included as a local showcase asset with verified synchronized lyrics).
- **Lyrics Database**: Powered by [LRCLIB](https://lrclib.net/) and YouTube Music native lyrics.
- **Audio Streaming & Catalog**: Powered by YouTube Music & the YouTube IFrame Player API.
- **Design System Inspiration**: Editorial layout grid, kinetic vapor-in typography, radial theme transition, and atmospheric shader direction inspired by [husnizayn.com](https://husnizayn.com).
- **Open-Source Libraries**: Built with [React](https://react.dev/), [Vite](https://vite.dev/), [Three.js](https://threejs.org/), [Framer Motion](https://www.framer.com/motion/), [Tailwind CSS](https://tailwindcss.com/), and [Lucide Icons](https://lucide.dev/).
