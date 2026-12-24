# 10 — Shared Library openolitor-core ("commons") & the Login

## 10.1 What this chapter covers

Parts of the Kundenportal — above all the **login** — originate from the shared OpenOlitor
frontend library that the user refers to as **"openolitor-commons"**. The actual package is:

- **Bower package:** `openolitor-core`
- **Repository:** `https://github.com/OpenOlitor/openolitor-client-core` (analysed at version
  **2.9.3**, module `openolitor-core`)
- Consumed as a dependency by the sibling **admin portal** (`openolitor-client-admin`,
  `openolitor-core: 2.9.3`). The Kundenportal **no longer declares the dependency** — its
  login/auth code is a **copy** of the core sources (see 10.3).

## 10.2 Decision for the re-implementation (binding)

> **Do not recreate a shared library.** The functionality described here (login, session,
> alerts, dialogs, utilities) is **part of this application's spec and code**. It must be
> implemented directly inside the new Kundenportal codebase — not extracted into a separate
> `commons`/`core` package. If a shared library exists in the future ecosystem, it may *consume*
> this app's implementation — but the spec below is self-contained.

Rationale: the Kundenportal already inlined the library (duplicated sources) and only uses a
subset; a dedicated library adds release-coupling without benefit for this portal.

## 10.3 Provenance map (core → Kundenportal)

Analysed by diffing core v2.9.3 sources against this repository:

| Core file (`app/scripts/…`) | Kundenportal copy | Status |
|---|---|---|
| `login/login.controller.js` | `login/login.controller.js` | **identical logic** (module name only) |
| `login/login_settings.html`, `zugangaktivieren.html`, `logout.html`, `forbidden.html` | same paths | **identical** |
| `login/login.html`, `change_password.html`, `reset_otp.html`, `passwordreset.html`, `login_settings_second_factor.html` | same paths | minor Kundenportal-specific additions (ENV banners, admin link, appName checks); logic identical |
| `common/services/oo-auth.service.js` | `services/oo-auth.service.js` | identical logic |
| `common/services/oo-messages.service.js` (WebSocket) | `services/oo-messages.service.js` | identical (kundenportal injects the date-conversion helper) |
| `common/services/oo-alert.service.js` | `services/oo-alert.service.js` | identical behaviour (+ `clearAll` alias exists in core only) |
| `common/services/oo-dialog.service.js`, `common/components/oo-dialogokabort.directive.js` | `components/…` | identical logic |
| `common/utils/file.util.js`, `enum.util.js`, `geschaeftsjahr.util.js` | `util/…` | identical logic |
| `common/filters/oo-currency.filter.js` | `filters/oo-currency.filter.js` | identical logic |
| `common/ng/auto-focus.directive.js` | `util/auto-focus.directive.js` | identical |
| `server/server.model.js`, `server/server.service.js` | `server/…` | identical logic |
| `root.js` | `root.js` | Kundenportal **extends** core root (adds contact-permission toggle, welcome dialog, language init, loaded/config gating) |
| `app.js` | `app.js` | same constants/bootstrap pattern; Kundenportal adds routes/filters |
| `common/components/oo-compare-to.directive.js` | **MISSING in this repo** | required at runtime by password forms — see 10.4 |
| `common/components/oo-erroroverlay.directive.js` (+ html) | **MISSING in this repo** | required at runtime by every view — see 10.4 |

**Consequence:** with the current standalone repo, `oo-compare-to` validation and the error
overlay are silently non-functional. The re-implementation **must implement both** (10.4).

Everything else in core (detail navigation, sliding details, save/delete buttons, e-mail dialog,
report generation, person-category/kundentyp/liefertage editors, datepicker, confirm-on-dirty,
drag&drop, mailer service, filterquery util, admin routes/views) is **admin-portal
functionality — out of scope** for the Kundenportal.

## 10.4 Core-provided pieces the spec requires (to be inlined)

### 10.4.1 `oo-compare-to` — password confirmation validator (REQUIRED)

Directive used on the *confirm-password* fields (`change_password`, `zugangaktivieren`):

```html
<input type="password" name="confirmPassword" ng-model="x.neuConfirmed"
       oo-compare-to="x.neu">
```

Behaviour (exact):
- Requires `ngModel`; registers validator **`ooCompareTo`**:
  valid ⇔ `modelValue === otherModelValue` (the referenced field's model value).
- Re-validates whenever the other field's value changes (so fixing the first field immediately
  re-validates the confirmation).
- The form templates surface the error via `ng-message="ooCompareTo"` →
  *"Passworteingabe stimmt nicht übereint"* / *"Eingabe stimmt nicht übereint"*.
- The submit button is disabled while `form.$invalid` — i.e. mismatch blocks submission.

In the new code this is simply a cross-field equality validation on the password-confirm fields
with the same user-visible messages and the same blocking behaviour.

### 10.4.2 `oo-error-overlay` — alert rendering component (REQUIRED)

Attribute/element (`<div oo-error-overlay>`) placed at the **top of every view** (dashboard,
login pages, dialogs). Behaviour (exact):
- Renders the global `alerts` list (root scope, fed by the alert service, see 02 §2.7) as
  dismissible bootstrap-style alerts at its position in the view.
- Type mapping: `error` and `lighterror` → `danger` styling; otherwise the type name is used
  directly (`info`, `warning`).
- Each alert shows the translated `msg` and, if present, a bulleted list of `details`
  (also translated).
- Each alert has a close (×) button removing that single alert.
- Hidden entirely when there are no alerts.

The global exception handler and the 401 handler interact with this list (03 §3.1.5).

### 10.4.3 Login module (already fully specified — provenance note)

The complete login functionality is specified in **03 (§3.2–§3.4, §3.10)** and
**05 (§5.1–§5.6)**. Because the Kundenportal sources are byte-equivalent copies of core, those
chapters describe the *library's* behaviour as well. Summary of what the "login module"
encompasses (one cohesive unit to implement inside the app):

| Piece | Spec reference |
|-------|----------------|
| Auth service (session resolve, token cookie, enhanced XSRF header, authorize) | 05 §5.1–5.2 |
| Login controller state machine (`login` → `otpTwoFactor`/`emailTwoFactor`) | 03 §3.2 |
| 2FA (OTP QR enrolment, e-mail code, 10-min countdown, re-send) | 03 §3.2, 05 §5.3 |
| Change password (modal + forced logout) | 03 §3.10 |
| Login settings (2FA switch/type, role-forced read-only) | 03 §3.10 |
| OTP secret reset (2-step, QR) | 03 §3.10 |
| Password reset request / account activation | 03 §3.3–3.4 |
| Logout / forbidden / not-found pages | 03 §3.14 |
| Route guard | 05 §5.2 |
| Supporting UI: `oo-compare-to`, password-strength meter, `auto-focus`, QR code, switch, alert overlay | 10.4, 09 |

### 10.4.4 Core constants duplicated in the app bootstrap

`app.js` in both projects defines the same extended-enum constants (LIEFEREINHEIT, ZEITRAUM,
WAEHRUNG, SECOND_FACTOR_TYPES, USER_ROLES) and the same date-conversion helper. In the new
codebase these belong to the app itself (06 §enums, 02 §2.4).

## 10.5 Upstream reference

If behavioural questions arise that this spec does not cover, the authoritative historical
reference is the core repository at the analysed version:
`github.com/OpenOlitor/openolitor-client-core` (v2.9.3), files listed in 10.3. This spec,
however, is self-contained and takes precedence.
