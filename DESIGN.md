# Z Music — Design System Specification

**Brand**: Z Music  
**Aesthetic Direction**: Studio Listening Room — tactile paper & obsidian surfaces, acid-lime instrumentation accent, hairline structural rules, monospace technical chrome, and zero decorative clutter.

---

## 1. Color System

All components consume semantic CSS custom properties defined in `src/index.css`.

| Token | Light Mode (`:root`) | Dark Mode (`.dark`) | Usage |
|---|---|---|---|
| `--p-bg` | `#fafaf8` | `#0c0c0b` | Page canvas & drawer background |
| `--p-fg` | `#111110` | `#f4f4f1` | Primary text & inverted primary CTA background |
| `--p-card` | `#ffffff` | `#141413` | Primary cards, list rows, modal sheets |
| `--p-card-deep` | `#f4f3ef` | `#0f0f0e` | Form inputs, recessed wells, artwork placeholders |
| `--p-surface` | `#ecebe6` | `#1f1f1d` | Hover states, active list rows, pill counters |
| `--p-muted` | `#666560` | `#989790` | Secondary copy, timestamps, inactive icons |
| `--p-border` | `rgba(17,17,16,0.10)` | `rgba(244,244,241,0.09)` | 1px structural dividers & card borders |
| `--p-rail` | `rgba(17,17,16,0.06)` | `rgba(244,244,241,0.055)` | Scrubber track & subtle rails |
| `--p-glass` | `rgba(250,250,248,0.78)` | `rgba(20,20,19,0.72)` | Floating navigation bar only |
| `--brand` | `#adfa1d` | `#adfa1d` | Raw acid-lime accent (selection, switches, live dots) |
| `--brand-text` | `#3f6212` | `#b8f542` | Accessible accent text & icon tint |

### Semantic Status Colors
- **Success / Public / Active**: `var(--brand-text)` with subtle `var(--brand)/15` fill.
- **Private / Locked**: `var(--p-muted)` with `var(--p-surface)` pill fill and lock icon.
- **Destructive / Error**: `text-red-500 dark:text-red-400` with `border-red-500/30 bg-red-500/10`.

---

## 2. Typography

| Role | Font Family | Size Range | Weight | Tracking |
|---|---|---|---|---|
| Hero Display | `TikTok Sans` | `36px–68px` | `600–700` | `-0.04em` |
| Section Heading | `TikTok Sans` | `22px–32px` | `600` | `-0.04em` |
| Card Title / Track Name | `TikTok Sans` | `14px–16px` | `500–600` | `-0.015em` |
| Body Copy / Bio / Inputs | `TikTok Sans` | `13px–14.5px` | `400` | `-0.01em` |
| Eyebrows / Labels / Badges | `IBM Plex Mono` | `10px–11.5px` | `400–500` | `+0.06em` (uppercase) |
| Timestamps / Counters | `IBM Plex Mono` | `10.5px–12px` | `400` | `0` (`tabular-nums`) |
| Closing Lyric Quote | `Reenie Beanie` | `28px–38px` | `400` | `0` |

---

## 3. Elevation, Borders & Radius

- **Borders**: 1px solid `var(--p-border)` defines all hierarchy. Avoid heavy drop shadows on inline cards.
- **Radii**:
  - Pills & primary buttons: `rounded-full`
  - Inputs & compact buttons: `rounded-xl` (`12px`)
  - Cards & list containers: `rounded-2xl` (`16px`)
  - Modals & profile hero frames: `rounded-2xl` to `rounded-3xl` (`16px–24px`)
- **Texture**: Global `.grain-overlay` at `opacity: 0.028` gives subtle studio warmth without reducing legibility.

---

## 4. Component Grammar

### Navigation Bar (Top Floating Pill)
- Centered glass pill (`.ui-glass`), sticky top, single row.
- Left: **Z Music** wordmark with acid-lime record dot.
- Center: View tabs (`Stage`, `Discover`, `Community`, `Profile`, and `Admin` when role permits).
- Right: Search trigger, Queue/Playlist drawer trigger (with count), Play/Pause compact control, Language toggle (`ID`/`EN`), Theme reveal toggle, and Account pill (Avatar + `@username` when signed in, or `Sign in` button when guest).

### Auth Modal (Sign In / Register)
- Centered `max-w-[440px]` card over `bg-black/60 backdrop-blur-sm`.
- Segmented tab bar (`Sign in` | `Create account`).
- Registration fields:
  1. Username (`@handle`, unique, lowercase)
  2. Full name
  3. Email (unique)
  4. Phone number
  5. Password (min 8 chars)
  6. Confirm password
- Inline field-level validation and clear server error banners.

### Profile Page (`/profile` & `/u/:username`)
- **Header Block**: Avatar (80px rounded-2xl with initials fallback), Full Name, `@username`, Role badge, Bio, Member since date, and live stats (`Playlists`, `Followers`, `Following`).
- **Owner Actions**: `Edit profile` toggle button, `New playlist` button, `Sign out` button.
- **Visitor Actions**: `Follow` / `Following` toggle button (requires sign-in).
- **Edit Profile Panel**: Inline collapsible form editing Full Name, Username, Phone, Bio, and Avatar URL with instant save feedback.
- **Playlists Grid**:
  - Each card shows title, description, track count, visibility badge (`Public` with Globe icon / `Private` with Lock icon), Play button, and (for owner) visibility toggle & delete controls.
  - Expandable track list inside each playlist with play and remove controls.
- **Connections & Activity Tabs**: Switch between `Playlists`, `Activity`, `Followers`, and `Following`.

### Community & Following Activity
- Two-column layout (responsive single column on mobile):
  - **Left / Main**: *Following Activity Feed* — chronological list of public playlist creations, updates, and track additions by followed users, with one-click play and profile links.
  - **Right / Sidebar**: *Listeners Directory* — search users by username or name, see their public playlist count, follow/unfollow, or open their profile.

### Admin Role & Module Manager (RBAC)
- Accessible only to users whose assigned role grants `roles` module access (and mirrored in Payload CMS Admin at `/admin`).
- Three focused tabs:
  1. **Roles & Permissions**: Select or create a role, toggle `Admin Panel Access`, and configure CRUD + `Manage All` switches per module (both core and custom modules).
  2. **Custom Modules**: Register new custom module slugs (`slug`, `label`, `category`, `description`) that immediately appear in the role permission matrix.
  3. **User Role Assignment**: Search users and assign any non-singleton role (enforcing the single Super Admin invariant).

---

## 5. Guest vs. Authenticated Access Matrix

| Capability | Guest (Unauthenticated) | Authenticated Customer | Super Admin |
|---|---|---|---|
| Browse charts, search & play tracks | Allowed | Allowed | Allowed |
| View public profiles & public playlists | Allowed | Allowed | Allowed |
| Create/edit/delete playlists | Prompt to sign in | Allowed (own) | Allowed (all) |
| Manage Play Queue | Prompt to sign in | Allowed (synced) | Allowed (synced) |
| Follow users & view Following Feed | Prompt to sign in | Allowed | Allowed |
| Manage Roles, Custom Modules & Assign Roles | Denied | Denied (unless role granted) | Full access |
