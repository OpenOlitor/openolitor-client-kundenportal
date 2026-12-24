# 02 — Technical Architecture

This chapter describes how the current application is built and how it behaves at runtime —
**platform-agnostic**: everything described here as "what the app must do" is binding for the
re-implementation; the AngularJS-specific mechanics are described only to explain behaviour.

## 2.1 Big picture

```
┌────────────────────────────┐         HTTPS REST (JSON)          ┌──────────────────────┐
│  Kundenportal SPA          │ ─────────────────────────────────► │  OpenOlitor backend  │
│  (static files, any host)  │   cookie: XSRF-TOKEN (+header)     │  (unchanged)         │
│                            │                                     │                      │
│  WebSocket client ◄────────┼────────── ws(s) push events ────────│  …/ws endpoint       │
└────────────────────────────┘                                     └──────────────────────┘
        │
        ├── config injected at startup (environments/config.js → global getConfig())
        ├── optional project branding: logo + custom CSS fetched from API
        └── optional Piwik/Matomo analytics
```

- The SPA is a set of **static files** served by nginx (Docker image copies `client-kundenportal-dist/`
  into the nginx html root, port 80). There is no server-side rendering; deep links use the URL
  fragment (`#/dashboard`).
- The **API base URL** (`API_URL`, e.g. `https://host/api-csa1/`) is **per deployment** and
  includes the tenant path (`api-csa1`). All REST paths in this documentation are appended to it
  verbatim (it ends with `/`).
- The **WebSocket URL** (`API_WS_URL`, e.g. `…/api-csa1/ws`) is separate config; the client
  translates `http(s)://` → `ws(s)://`.

## 2.2 Startup sequence (binding behaviour)

1. **Load config.** A `getConfig()` function must exist globally before the app boots and return:
   `API_URL`, `API_WS_URL`, `ENV` (`dev` | `test` | `prod`), `version`, `sendStats` (boolean).
   Build-time constant `BUILD_NR` is injected into the bundle by the build (placeholder
   `@@BUILD_NR` replaced by Grunt in the current build).
2. **Boot the app** (module `openolitor-kundenportal` in the legacy code). The root layout is
   rendered immediately with a loading placeholder — *"Wir sind gleich bereit…"* — until config
   is available.
3. **Load project branding** — as soon as config is available:
   - Append `<link rel="stylesheet" href="{API_URL}ressource/style/kundenportal">` to `<head>`
     (project-specific CSS, loaded once at startup).
   - The header logo `<object data="{API_URL}open/projekt/1/logo" type="image/png">` falls back
     to a bundled default logo if loading fails.
4. **Start server-info fetch**: `GET {API_URL}status/staticInfo/` → shown in the footer version
   tooltip (server version + build).
5. **Start the WebSocket client** (≈1 s after boot, see 2.5).
6. **Resolve the session** (see 05): if an `XSRF-TOKEN` cookie exists, validate it via
   `GET auth/user`; otherwise the user is `Guest`.
7. **Resolve the project**: guests get `GET open/projekt`, logged-in users get
   `GET kundenportal/projekt/:id`. The project object is kept globally (currency, language,
   feature flags…). The language is initialised (cookie → navigator language → project
   language, see 08).
8. **Route guard** runs on every navigation (see 05 §route guarding).

## 2.3 Configuration surface (binding)

| Config key | Type | Meaning |
|-----------|------|---------|
| `API_URL` | string | REST base URL incl. trailing slash and tenant path, e.g. `https://host/api-csa1/`. |
| `API_WS_URL` | string | WebSocket endpoint, e.g. `https://host/api-csa1/ws`. |
| `ENV` | string | `dev` / `test` / `prod`. Drives login-page banners: `test` shows a hint banner + "Testumgebung" subtitle; `dev` shows "Entwicklungsumgebung"; `test` also disables the submit buttons of the password-set and password-change forms. |
| `version` | string | UI version (footer tooltip). |
| `sendStats` | boolean | Enables Piwik/Matomo tracking component (`https://stats.openolitor.ch/piwik.js`, tracker `piwik.php`, site id `32`). |
| `BUILD_NR` | string | Build number, injected at build time; footer tooltip + WebSocket `HelloServer` payload. |

## 2.4 HTTP layer conventions (binding)

- All requests carry cookies (`withCredentials`).
- Every request with an existing `XSRF-TOKEN` cookie gets the header
  `XSRF-TOKEN: <cookie-value>::<ISO-8601 UTC timestamp of "now">` (the "::"-enhanced token;
  backend validates the freshness). Requests without a token are sent without the header.
- Response body dates: **any** JSON string property matching ISO-8601
  `YYYY-MM-DDThh:mm:ss[.sss][Z|±hh:mm]` must be converted to a native date *before* use —
  apply this recursively to every response (the legacy app pushes a global response
  transformer). The re-implementation must produce equivalent date values.
- Error bodies of failed calls are plain text messages (human-readable, German source strings
  run through translation) — the UI shows them in alert banners.
- `401` on any request ⇒ clear all alerts and navigate to `#/logout` (which logs out and returns
  to the login page). This is the global session-expiry handling.
- Exceptions thrown in the UI are displayed as error alerts (global error handler).

## 2.5 Live updates (WebSocket) — binding behaviour

The client opens **one** WebSocket to `API_WS_URL` and uses it as a global event bus.

**Client → server messages** (JSON, one object per frame, shape `{"type": …, …payload}`):

| Message | Payload | When |
|---------|---------|------|
| `HelloServer` | `client: "angularClient_<BUILD_NR>"` | directly after connect |
| `ClientPing` | `time: <epoch millis>` | every 90 s (keep-alive) |
| `Login` | `token: <session token>` | whenever the session token appears/changes |
| `Logout` | — | whenever the session token is removed |

**Server → client messages:** JSON objects with a `type` field. The portal reacts to:

| Event type | Payload | Used for |
|-----------|---------|----------|
| `EntityCreated` | `entity: <name>`, `data: <entity object>` | Absences (Abwesenheit), work assignments (Arbeitseinsatz), project changes |
| `EntityModified` | same | Work assignments, project changes |
| `EntityDeleted` | `entity`, `data` | Absences, work assignments |

Unknown event types are ignored by consumers (they are still broadcast internally).

**Connection handling:**
- On close: emit a "closed" state (with human-readable close-code reason), show a connection
  banner **only after 10 s** of being disconnected; retry connect **every 5 s** until success.
- On (re)connect: emit "open" state, clear banner, re-send `HelloServer`, restart ping timer,
  and (re)send `Login` if a token exists.
- The footer shows a connection indicator (online/offline icon, title = close reason).

## 2.6 Internal event bus

The legacy app implements a tiny publish/subscribe (`msgBus`) on the root scope:
`emitMsg({type, …})` / `onMsg(type, handler)` with automatic unsubscribe on scope destruction.
Used for: WebSocket events, language-change notifications (`ChangeLang`), connection state
(`WebSocketOpen` / `WebSocketClosed`), and cross-component notifications
(`ArbeitseinsatzListLoaded`). A re-implementation can use any equivalent mechanism; the
*observable effects* (UI updates on WS events) are what matters.

## 2.7 Service inventory (responsibilities to reproduce)

| Responsibility | Legacy name | Notes |
|----------------|-------------|-------|
| Session/auth | `ooAuthService` | see 05 — **origin: openolitor-core** (10) |
| WS client | `ooClientMessageService` | see 2.5 — **origin: openolitor-core** (10) |
| Project resolution + caching | `ProjektService` | caches project; invalidates display on Projekt WS events (triggers $apply in legacy = re-render) |
| Server info | `ServerService` + `ServerModel` | fetch once at startup, expose statically — origin: openolitor-core |
| Alerts (toasts/banners) | `alertService` | global list on root scope; types `error`, `lighterror`, `info`, `warning`; `info` auto-removes after 1 s, `lighterror` after 3 s; `removeAllAlerts` on logout/expiry — origin: openolitor-core; rendered by the **error overlay** component (10 §10.4.2) |
| Modal dialogs | `dialogService` + Ok/Abort modal | `displayDialogOkAbort(msg, okCallback, title, dismissOnly, dismissButtonTitle)` — used for the welcome message — origin: openolitor-core |
| Password-confirm validation | `oo-compare-to` directive | **only in openolitor-core, missing from this repo** — must be implemented (10 §10.4.1) |
| File download | `FileUtil` | GET/POST → `arraybuffer` → Blob → temporary download link; filename from `Content-Disposition` header if present, fallback name; MIME type from `Content-Type` — origin: openolitor-core |
| Enum helper | `EnumUtil.asArray` | converts constant maps to `{id, label, shortLabel, title, value}` arrays (translated) |
| Fiscal-year helper | `GeschaeftsjahrUtil` | see 07 §fiscal year |
| Currency formatter | `ooCurrency` filter | see 07 §currency |
| Date helpers | `moment` + `angularMoment` + `fromNow` filter | relative times (2FA countdown) |
| Filters | `dateRange`, `notIn`, `unsafe` (trust-as-HTML) | see 07 |
| Comparator | `localeSensitiveComparator` | locale-aware string sort for tables |
| Table engine | `ngTable` + custom pagination/count/export templates | row-count persisted in cookie `ngTableCount` (default 25); ODS export hook (`exportODSModel`) exists but is **unused** in this portal — may be dropped |
| Generic dropdown | `oo-dropdown` directive | see 09 |
| Fiscal-year filter | `oo-overviewfilter-geschaeftsjahre` | see 07 §fiscal year + 03 |
| Auto-focus | `autoFocus` directive | focus input ~50 ms after render (2FA code fields) |
| Password strength | `ng-password-strength` (bootstrap progress bar) | activation & change-password forms |
| QR code | `angular-qrcode` | OTP secret enrolment, 200 px, version 10 |
| Clipboard | `ngclipboard` | copy ESR/reference number buttons |
| IBAN formatting | `ng-iban` filter | `kontodaten.iban` display |
| HTML-in-text binding | `ngSanitize` + `unsafe` filter | project messages and basket remarks are **HTML** |

## 2.8 State & persistence summary

| Data | Where | Lifetime |
|------|-------|----------|
| Session token | cookie `XSRF-TOKEN` | session (set by backend/login flow) |
| Selected language | cookie `activeLang` | 10 years |
| Selected fiscal year (work lists) | cookie `gjFilterSelected` | 10 years |
| Table page size | cookie `ngTableCount` | session/10 y (legacy persists) |
| Current user object | memory (root scope) | until reload; re-resolved from cookie token via `auth/user` |
| Project object | memory (root scope) | until reload |
| Everything else | memory per view | — |

## 2.9 Build & deployment (legacy reference)

- **Stack:** Grunt pipeline — wiredep (bower injection), Sass (node-sass) → autoprefixer,
  ng-annotate, concat/uglify/cssmin, filerev, angular-gettext extract/compile, `replace` of
  `@@BUILD_NR`. Dev server on port 9000 with proxy `/api-*` → `localhost:9003` (WebSocket-aware).
- **Tests:** Karma + Jasmine (unit; one trivial spec exists), Protractor config (e2e, unused).
- **Runtime deps of the legacy UI** (for behavioural reference only — do not port):
  AngularJS 1.8, Bootstrap 3.3 "Cosmo" theme, jasny-bootstrap, ui-bootstrap, ngTable, moment,
  angular-gettext, ng-file-upload, ng-lodash, ngclipboard, ng-iban, angular-qrcode,
  angular-piwik, ng-password-strength, bootstrap-switch, file-saver, pako.
- **Container:** `FROM nginx`, copies pre-built `client-kundenportal-dist/` to
  `/usr/share/nginx/html`, exposes 80. Deploys are purely static.

**Re-implementation recommendation:** any modern SPA stack works. Mandatory compatibility
points: hash-free or hash routing is a UI choice (links between portal and admin portal use
`/admin/#`); keep the config-injection mechanism (a plain JS file loaded before the bundle is
the simplest equivalent); keep cookie/header token mechanics exactly (05); keep date
auto-conversion semantics (2.4); keep the WS message protocol exactly (2.5).

## 2.10 Known dead weight (safe to drop)

- `exportODSModel`/`exportODSFilter` table hooks and the export controller — models in this
  portal never define `exportODS`; the export button is never shown.
- `openolitor-core` bower references in the Grunt watch config — dependency no longer present.
  Note: the login/auth/util code itself **is** derived from openolitor-core and was copied into
  this repo (see 10) — it is not dead weight, only the package reference is gone.
- `messages.html` is used only as an ng-messages include for the old-password field.

⚠️ **Not dead weight (core-provided but missing here):** the templates reference
`oo-error-overlay` and `oo-compare-to`, which exist only in openolitor-core and are absent from
this standalone repo (silently non-functional at runtime). Both **must be implemented** in the
re-implementation — see 10 §10.4.
