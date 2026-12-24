# OpenOlitor Kundenportal — React Re-implementation

A modern static single-page application replacing the legacy AngularJS client.

## Tech Stack

- **Vite** — build tooling and dev server
- **React 19** + **TypeScript** — UI framework
- **TanStack Query** — server-state caching and mutations
- **React Router 7** — client-side routing (browser router)
- **React Hook Form** + **Zod** — form handling and validation
- **shadcn/ui** primitives + **Tailwind CSS** — UI components and styling
- **Zustand** — lightweight client state (auth, i18n, alerts, WS status)
- **Vitest** + **Testing Library** — unit tests
- **date-fns** — date formatting

## Project Structure

```
src/
  main.tsx                # Entry point
  App.tsx                  # Router, query client, route guards
  index.css                # Tailwind + CSS variables
  types/index.ts           # Domain models and API types
  lib/
    api.ts                 # HTTP client (XSRF, date conversion, credentials)
    auth.ts                # Auth state (zustand)
    alerts.ts              # Global toast/banner state
    i18n.ts                # Translation state + 9-language support
    websocket.ts           # WebSocket client (reconnect, ping, login/logout)
    config.ts              # Runtime config injection
    utils.ts               # cn() helper
  components/
    ui/                    # shadcn/ui primitives (Button, Input, Label)
    layout/Layout.tsx      # Shell: Navbar, Footer, ConnectionBanner
    ErrorOverlay.tsx       # Global dismissible alerts
    AbosSection.tsx        # Subscriptions + absences + basket contents
    RechnungenSection.tsx  # Invoices + PDF downloads + payment info
    ArbeitseinsaetzeSection.tsx   # Work assignments (grouped, edit/quit)
    ArbeitsangeboteSection.tsx   # Work opportunities + participate modal
    ParticipateModal.tsx   # Sign-up / edit work assignment modal
  pages/
    LoginPage.tsx          # Login + 2FA (OTP / Email)
    PasswordResetPage.tsx  # Request reset email
    ActivatePage.tsx       # Set password from invite token
    LogoutPage.tsx         # Clear session + redirect
    ForbiddenPage.tsx      # 403
    NotFoundPage.tsx       # 404
    DashboardPage.tsx      # 4-section dashboard
    LoginSettingsPage.tsx  # Change password, 2FA settings stub
    PublicLieferplanungenPage.tsx  # Public delivery plans
  i18n/
    de_CH.json             # German (source) catalog
    en_US.json             # English catalog
  test/setup.ts            # Vitest setup (jest-dom)
```

## API Conventions Implemented

1. **XSRF-TOKEN cookie** + `XSRF-TOKEN: <cookie>::<ISO-8601>` header on every request
2. **withCredentials** cookies on all fetch calls
3. **ISO-8601 date auto-conversion** recursively in all JSON responses
4. **401 handling** → clear cookie + navigate to logout
5. **WebSocket protocol** — HelloServer, ClientPing, Login, Logout
6. **Error overlay** — dismissible alerts with auto-hide for info/lighterror

## Authentication Flows

- Login with optional 2FA (OTP or Email)
- Password reset request
- Account activation with token
- Password change (modal on settings page)
- Logout clears cookie + memory state

## Dashboard Sections

1. **Deine Abos** — subscription cards sorted newest-first
   - Expired toggle
   - Absences: list, add from eligible deliveries, delete if open
   - Basket contents: load main + zusatzabo deliveries, per-date product tables
2. **Deine Rechnungen** — invoice table
   - Payment info (IBAN / account number)
   - PDF download (invoice + reminders)
   - Copy reference number
   - Status icons (overdue = red)
3. **Deine Arbeitseinsätze** — grouped by opportunity
   - Co-worker contacts expand/collapse
   - Edit / Cancel (deadline-gated)
4. **Wo ist Mitarbeit möglich?** — work opportunities
   - Free-text filter
   - Participate modal (persons, remarks, contact permission)
   - Incremental loading (10 at a time)

## i18n

9 supported languages with basic catalogs for `de_CH` and `en_US`:
`de_CH`, `de_DE`, `de_DO`, `en_US`, `fr_CH`, `fr_BE`, `es_ES`, `cs_CZ`, `hu_HU`

Language detection: cookie → navigator.language → project override.
Interpolation support: `{{param}}` syntax.

## Scripts

```bash
npm run dev      # Vite dev server
npm run build    # TypeScript + static production build
npm run test     # Vitest (unit tests)
```

## Test Environment (API proxy through the frontend)

The dev/preview server proxies API calls to a real OpenOlitor backend — **same-origin** from the
browser's perspective, so no CORS is involved and XSRF cookies work out of the box:

```bash
npm run dev          # proxies /api-soliterre → https://soliterre.openolitor.ch (default)
npm run preview      # same proxy for the production build on :4173
```

Configuration via env vars:

```bash
# target a different instance:
VITE_PROXY_TARGET=https://demo.openolitor.ch VITE_PROXY_PREFIX=/api-demo npm run dev
```

How it works:

- `vite.config.ts` mounts `server.proxy` / `preview.proxy` with `changeOrigin`, `ws: true`
  (WebSocket `…/ws` upgrades) and `cookieDomainRewrite: 'localhost'`.
- `public/config.js` injects `API_URL = window.location.origin + '/api-soliterre/'` and
  `API_WS_URL = ws(s)://…/api-soliterre/ws` — the app is deployment-agnostic: point the proxy
  (or your reverse proxy in production) at any tenant path.
- Verified end-to-end against `https://soliterre.openolitor.ch/api-soliterre/`:
  - `GET open/projekt` → live project data ("Verein soliTerre")
  - `GET open/lastlieferplanungen` → live delivery plans
  - `POST auth/login` → backend plain-text error bodies surface as alerts
  - `WS /api-soliterre/ws` → HTTP/1.1 101 upgrade through the proxy

**Backend quirk found while testing:** on backend 2.6.47, `GET status/staticInfo/` (trailing
slash) returns `405`; the working form is `GET status/staticInfo` (no trailing slash) — the app
uses the latter (see `src/lib/project.tsx`).

**Second quirk:** the authenticated project endpoint is the bare `GET kundenportal/projekt`
route; `GET kundenportal/projekt/:id` (as documented in `docs/04`) returns `405` on 2.6.47.
Also, the login response's `person` object omits `rolle` — the app therefore resolves the
full user via `GET auth/user` after login and treats any session holder without an explicit
`Guest` role as a member.

### Projekt-Stylesheet (`ressource/style/kundenportal`)

The backend serves a per-tenant stylesheet that the app loads like production does. Soliterre's
stylesheet already lays out the basket remarks (`#infoLeft` text / `#infoRight` image) but locks
them into a rigid 60%/40% two-column float at ≥830px. A small **additive patch** is proposed to
soliterre for the backend stylesheet config — it keeps everything backwards compatible (additive
rules only, no-ops in the legacy AngularJS portal, which never sets `<html class="dark">`) while
**improving on production**: on desktop the image floats right and the text runs full width,
wrapping around it, instead of being locked into a 60% column that leaves the area below the
image empty.

```css
/* Bilder bleiben in ihrer Spalte, leicht modernisiert */
#infoRight img {
  max-width: 100%;
  height: auto;
  border-radius: 8px;
  box-shadow: 0 1px 3px rgb(0 0 0 / 0.12);
}

/* Lange Wörter/URLs umbrechen statt überlaufen */
#infoLeft { overflow-wrap: break-word; }

/* Mobile (<830px): Lücke über dem Bild von 60px auf 16px verkleinern */
#infoRight { margin-top: 16px; }

/* Etwas Luft nach Titelzeilen (h1/h2) der Bemerkungen */
#infoLeft h1, #infoLeft h2 { margin-bottom: 0.5rem; }

/* Desktop (≥830px): Bild schwebt rechts, Text umfliesst es auf voller Breite
   (hebt float:left / width:60% der Bestandsregeln gezielt auf) */
@media (min-width: 830px) {
  #infoLeft { float: none; width: auto; padding-right: 0; }
  #infoRight { float: right; margin: 2px 0 12px 20px; }
}

/* Dunkles Farbschema: hartkodiertes Schwarz dem Theme folgen lassen */
.dark #infoLeft { color: inherit; }
```

Until the backend adopts it, the exact same rules are injected next to the stylesheet link
(`src/lib/project.tsx`, later in the DOM → wins the equal-specificity tie), so the rendering is
identical either way — the duplicate is harmless and can be removed once the backend serves the
rules itself.

> Note: pointing a dev frontend at a **live** instance means write actions (login, absence
> changes, sign-ups) hit real data — use dedicated test credentials.

## CI (GitHub Actions)

`.github/workflows/build.yml` runs on every push/PR:

1. **build-test** — Node 20: `npm ci` → `tsc --noEmit` → `vitest run` → `npm run build`, uploads `dist/` as artifact
2. **docker** — builds the multi-stage image (node:20-alpine build → nginx:alpine serve), smoke-tests the running container (index served, `config.js` injected, SPA deep links fall back to `index.html`, healthcheck), and pushes to `ghcr.io/<repo>` on `main` and `v*` tags

The runtime `config.js` can be volume-mounted per deployment:

```bash
docker run -p 80:80 -v ./config.js:/usr/share/nginx/html/config.js:ro ghcr.io/<repo>:latest
```

## Config Injection

At runtime the host must provide `window.getConfig()` before the app boots:

```js
window.getConfig = function() {
  return {
    API_URL: 'https://host/api-csa1/',
    API_WS_URL: 'https://host/api-csa1/ws',
    ENV: 'prod',
    version: '3.0.0',
    sendStats: false,
  }
}
```

This matches the legacy behavior and is loaded via `public/config.js`.

## What Is Implemented vs Legacy Spec

### Fully implemented
- App shell (navbar, footer, connection banner, alerts)
- Auth pages (login, 2FA states, password reset, activation, logout)
- Route guards (Guest / Member)
- Dashboard with all 4 sections
- Abos display + absence add/delete + basket contents loading
- Rechnungen display + PDF downloads + payment info
- Arbeitseinsätze grouped display + edit/quit with API
- Arbeitsangebote table + participate modal with API
- Public Lieferplanungen page
- Login settings page (password change modal)
- i18n framework with 9 languages
- WebSocket connection + reconnection logic
- Responsive layout (mobile-first, Tailwind breakpoints)
- Tests (7 passing)

### Partial / Stubbed
- 2FA QR code rendering (structure ready, needs QRCode component integration)
- 2FA countdown timer
- Login settings: 2FA enable/disable switch, OTP reset flow
- Fiscal-year filter on Arbeit tabs
- Contact permission toggle in header menu
- Invoice detail row expansion with RechnungsPositionen
- Archive pagination ("Weitere Körbe", "Weitere Lieferungen")
- Piwik/Matomo analytics
- Complete translation catalogs (only de_CH + en_US have entries)

## Notes

- The app is built as **static files** (`dist/`) suitable for nginx hosting.
- Deep links use hash fragments (legacy-compatible).
- Zusatzabo product lines in baskets are badged with `abotypBeschrieb`.
- Absence creation/deletion follows the documented open-delivery rule.
- Work assignment deadline rule: cannot edit/cancel within 1 day of `zeitBis`.
