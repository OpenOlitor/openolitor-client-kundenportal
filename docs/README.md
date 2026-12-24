# OpenOlitor Kundenportal — Re-implementation Documentation

This documentation describes the **OpenOlitor Kundenportal** (member/customer portal) completely
and platform-agnostically, so that a clean re-implementation with a **modern web stack** is
possible without reading the legacy AngularJS code. The **backend (OpenOlitor server) stays
unchanged** — all documented REST endpoints and the WebSocket protocol are binding.

## How to read this documentation

| File | Content | Read when… |
|------|---------|------------|
| [01-overview.md](01-overview.md) | Product purpose, users, domain glossary, feature map | Starting the project |
| [02-architecture.md](02-architecture.md) | Technical architecture, configuration, runtime behaviour, build/deploy | Designing the new codebase |
| [03-functional-specification.md](03-functional-specification.md) | Per-screen functional specification (UI, interactions, edge cases) | Implementing features |
| [04-api-reference.md](04-api-reference.md) | **Binding** REST + WebSocket API contract | Implementing any data access |
| [05-authentication-security.md](05-authentication-security.md) | Auth flows, 2FA, token mechanics, security rules | Implementing login/security |
| [06-domain-model.md](06-domain-model.md) | All entities, fields, enums, message payloads | Modelling the data layer |
| [07-business-rules.md](07-business-rules.md) | Business rules, calculations, known legacy quirks | Implementing logic exactly |
| [08-i18n.md](08-i18n.md) | Languages, translation workflow, locale formatting | Implementing internationalisation |
| [09-ux-responsive.md](09-ux-responsive.md) | Layout, navigation, responsive behaviour, theming/branding | Building the UI shell |
| [10-shared-library-openolitor-core.md](10-shared-library-openolitor-core.md) | Shared library `openolitor-core` ("commons") — login provenance, **no new lib** decision, inlined components (`oo-compare-to`, error overlay) | Implementing login/validation/alerts |

**Recommended reading order:** 01 → 02 → 06 → 04 → 05 → 03 → 07 → 09 → 08 → 10.

## Scope decisions for the re-implementation

- **Target platform:** web application (responsive, mobile-first preferred). No native app.
- **Backend:** unchanged. The API in `04-api-reference.md` must be used exactly as documented.
- **Behaviour parity:** the functional specification (03) and business rules (07) define the
  required behaviour. Legacy bugs/quirks are explicitly listed there — each one is marked
  *preserve* (intended behaviour that happens to be implemented awkwardly) or *normalise*
  (safe to implement in a cleaner way, as long as the user-visible result matches).
- **No shared library:** parts of the current code (login, auth, WS, utilities) originate from
  the shared library `openolitor-core` ("openolitor-commons", repo `openolitor-client-core`).
  The re-implementation must **not** recreate that library — this functionality is part of the
  app spec and future app code. See `10-shared-library-openolitor-core.md`.
- **Language of the docs:** English, but **domain terms are kept in German** (Abo, Vertrieb,
  Abwesenheit, …) because the UI is German-first and the API uses German resource names.
  See the glossary in `01-overview.md`.

## Source traceability

The legacy implementation lives in `app/scripts/`. Mapping for reference:

| Legacy path | Documented in |
|-------------|---------------|
| **shared library `openolitor-core`** ("openolitor-commons", repo `openolitor-client-core`) — origin of login/auth/WS/util code | **10** (provenance map + inline decision) |
| `app.js` (module, constants, routes, interceptors, filters) | 02, 06, 07 |
| `root.js` (root controller, language, branding, connection state) | 02, 03 (Layout), 09 |
| `login/login.controller.js` + templates (= openolitor-core copy) | 03, 05, 10 |
| `services/oo-auth.service.js` | 05, 10 |
| `services/oo-messages.service.js` (WebSocket) | 02, 04, 10 |
| `server/*`, `projekt/*` | 03, 04, 06 |
| `abos/*` (list, abwesenheiten, lieferungen) | 03, 07 |
| `rechnungen/*` | 03, 07 |
| `arbeitseinsaetze/*`, `arbeitsangebote/*` | 03, 07 |
| `open/lastlieferplanungen.*` | 03 |
| `util/*`, `components/*`, `ngtable/*`, `filters/*` | 02, 03, 07 |
| `styles/main.scss`, `index.html` | 09 |
| `i18n/`, `app/scripts/i18n/translations.js` | 08 |
| `Gruntfile.js`, `Dockerfile`, `environments/config.js` | 02 |
