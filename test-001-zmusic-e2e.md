# E2E Test Scenario: Z Music Full-Stack Verification (`test-001-zmusic-e2e`)

**Application**: Z Music (Vite React Frontend + Payload CMS v3 Headless Backend + Neon PostgreSQL)  
**Frontend URL**: `http://localhost:5173`  
**Payload CMS Admin URL**: `http://localhost:3001/admin`  
**Language**: English  
**Seeded Accounts**:
- Sole Super Admin: `<ADMIN_USERNAME>` / `<ADMIN_EMAIL>` / `<ADMIN_PASSWORD from cms/.env>`
- Sample Customer 1: `nadia` / `nadia@zmusic.app` / `Customer#2026`
- Sample Customer 2 (Curator): `raka` / `raka@zmusic.app` / `Customer#2026`

---

## Pre-Flight Checklist

1. Ensure Payload CMS backend is running on port `3001` (`npm run dev:cms`).
2. Ensure Z Music Vite frontend is running on port `5173` (`npm run dev`).
3. Ensure database seed has been executed (`npm run seed:cms`).

---

## Phase 1: Rebrand & Guest Listening Room

1. Open `http://localhost:5173` in a fresh unauthenticated browser context.
2. Verify `<title>` contains `Z Music`.
3. Verify the floating top navigation displays **Z Music**, `Stage`, `Discover`, `Community`, `Search`, `Playlist`, `Play`, and `Sign in` (and does NOT show `Admin` or `Profile`).
4. Verify a guest can browse charts and trigger track playback without being forced to log in.

---

## Phase 2: Guest Gating on Playlists & Play Queue

1. While still unauthenticated, click the `Playlist` button in the top navigation.
2. Verify the slide-over drawer displays the **Account required** gate with a `Sign in / Create account` CTA (no playlist creation or queue editing is exposed to guests).
3. Close the drawer, open `Discover` or `Search`, and click `+ Queue` or `+ Playlist` on any track.
4. Verify the **Z Music · Account** authentication modal opens automatically with the gate notice.

---

## Phase 3: Customer Registration & Session Persistence

1. In the auth modal, switch to the **Create account** tab.
2. Test validation: enter mismatched `Password` and `Confirm Password`, submit, and verify an inline error message appears.
3. Fill in valid registration details with a unique timestamped suffix (e.g., `e2e_user_<ts>`):
   - **Username**: `e2e_user_<ts>`
   - **Full Name**: `Alya Kusuma`
   - **Email**: `e2e_<ts>@zmusic.app`
   - **Phone Number**: `+6281299990001`
   - **Password**: `Listener#2026`
   - **Confirm Password**: `Listener#2026`
4. Submit the form and verify:
   - Modal closes cleanly.
   - Top navigation now shows `@e2e_user_<ts>` and `Profile` (and still does NOT show `Admin`).
5. Reload the page (`F5`) and verify the Payload HTTP-only session persists (`@e2e_user_<ts>` remains signed in).

---

## Phase 4: Profile Page (View, Edit, Public & Private Playlists)

1. Click `@e2e_user_<ts>` in the top navigation to open the **Profile** page.
2. Verify full name, `@username`, role badge (`Customer`), email, phone, and stats (`Playlists`, `Followers`, `Following`) render accurately.
3. Click **Edit profile**, update `Full Name` to `Alya Kusuma Wardani` and `Bio` to `Collecting nocturnal synth and acoustic tracks.`, then click **Save profile**.
4. Verify the updated name and bio persist after a page reload.
5. Click **New playlist**, create a **Public** playlist named `Late Night Commute`, and verify it appears with the `Public` badge.
6. Create a second **Private** playlist named `Secret Drafts`, and verify it appears with the `Private` badge.
7. Toggle `Secret Drafts` visibility or verify the `Make public` / `Make private` control works cleanly.
8. Open the `Playlist` drawer and verify both playlists appear and tracks can be added to **Play Queue** and persisted across reload.

---

## Phase 5: Social Profiles, Follow & Activity Feed

1. Click **Community** in the top navigation.
2. In the **Listeners** directory, search for `nadia` and click **Follow** on `@nadia`.
3. Click `@nadia` to open Nadia's public profile (`/u/nadia`).
4. Verify Nadia's public playlist (`Midnight Jakarta`) is visible, while private fields (`email`, `phone`) are NOT shown.
5. Return to **Community** and switch the Activity Feed to **Following**.
6. Verify `@nadia`'s public playlist activity appears in the feed with a working **Play** action.
7. Sign out from your profile and sign in as `@nadia` (`nadia` / `Customer#2026`).
8. Navigate to `/u/e2e_user_<ts>` and verify:
   - `Late Night Commute` (`Public`) IS visible.
   - `Secret Drafts` (`Private`) is NOT visible.
   - Private contact info (`email`, `phone`) is NOT visible.

---

## Phase 6: Sole Super Admin & Dynamic Role/Module RBAC

1. Sign out of `@nadia` and sign in as the sole Super Admin (`<ADMIN_USERNAME>` / `<ADMIN_PASSWORD from cms/.env>`).
2. Verify the **Admin** link appears in the top navigation and click it.
3. Verify the **Role & Module Access Control** console loads with 3 tabs: `Roles`, `Custom Modules`, and `Assign Roles`.
4. **Custom Module**: Switch to `Custom Modules`, register a new custom module (`slug: live_radio`, `label: Live Radio Studio`, `category: custom`), and verify it appears in the list.
5. **Custom Role & Module Matrix**: Switch to `Roles`, create a new role (`name: Radio Host`, `slug: radio-host`), enable `Read` and `Create` on the `live_radio` custom module, and click **Save permissions**.
6. **Assign Role**: Switch to `Assign Roles`, locate `@e2e_user_<ts>`, assign the `Radio Host` role, and verify the confirmation notice appears.
7. **Single Super Admin Invariant**: Verify `@husnizayn` is locked as `Super Admin (Sole Owner)` and `Super Admin` cannot be assigned to other users.
8. **Payload CMS Admin Panel**: Open `http://localhost:3001/admin` and verify Payload CMS Admin loads cleanly with collections (`Users`, `Roles`, `Modules`, `Playlists`, `Queues`, `Follows`, `Activities`).

---

## Phase 7: Backend API & Database Verification

1. Verify `GET /api/cms/zmusic/auth/me` returns `{ user: null }` without cookies.
2. Verify `POST /api/cms/zmusic/playlists` returns `401` without authentication.
3. Verify `PUT /api/cms/zmusic/queue` returns `401` without authentication.
4. Verify `GET /api/cms/zmusic/users/e2e_user_<ts>` omits `email`, `phone`, and private playlists when requested unauthenticated.
5. Verify PostgreSQL tables in Neon contain the created user, playlists, follow edge, custom module, and custom role.
