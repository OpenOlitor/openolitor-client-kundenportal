# 05 — Authentication & Security

> **Provenance:** the entire login/auth implementation originates from the shared library
> **openolitor-core** ("openolitor-commons", repo `openolitor-client-core`, v2.9.3) and was
> copied verbatim into this portal. Per 10 §10.2, the re-implementation must implement this
> functionality **inside the application** — no separate library.

## 5.1 Session mechanics (binding — backend contract)

- The session token is stored in a cookie named **`XSRF-TOKEN`** (set by the login flow on the
  client after a successful login; the backend relies on the cookie being present).
- Every HTTP request must:
  1. send cookies (`withCredentials`),
  2. **if** the cookie exists, add header `XSRF-TOKEN: <cookie-value>::<ISO-8601 UTC "now">`
     (double-colon enhanced token — the backend validates the timestamp freshness; requests
     without the cookie send no header).
- **Session validation at boot:** if the cookie exists, call `GET auth/user`; on failure the
  cookie is removed and the user is a Guest. If no cookie: user is a synthetic Guest
  (`{ id: '', rolle: 'Guest' }`).
- **Session expiry:** any `401` response ⇒ remove all alerts, clear session, navigate to the
  logout route (which returns to the login page).
- **Logout:** `POST auth/logout` (server) + clear the cookie + clear in-memory user/token +
  clear URL query params (legacy hack `$location.$$search = {}` — normalise).

## 5.2 Route guarding (binding)

Every route declares an access level: `Guest` (public) or `[Administrator, Kunde]` (member).
On every navigation (`$routeChangeStart` equivalent):

1. Resolve the user (cookie → `auth/user` → Guest).
2. Authorized if: no access declared, access includes `Guest`, or access includes the user's
   `rolle`.
3. Not authorized ⇒ if logged in → navigate `/forbidden`; else → `/login`.

| Route | Access |
|-------|--------|
| `/login`, `/logout`, `/passwordreset`, `/zugangaktivieren`, `/forbidden`, `/open/lastlieferplanungen` | Guest |
| `/dashboard`, `/passwd`, `/login_settings`, `/reset_otp` | Kunde, Administrator |

## 5.3 Login flow

Full sequence (see also 03 §3.2):

```
POST auth/login {email, passwort}
├─ error            → show server message
├─ {token, person}  → store token cookie → resolve user via auth/user → welcome → navigate /
└─ {status:"SecondFactorRequired", secondFactorType, person, token, otpSecret?}
   ├─ type "otp":  (optionally show QR for otpSecret) → collect code
   └─ type "email": show "code sent to {email}" → collect code
       POST auth/secondFactor {code, token}
       ├─ error → message
       └─ {token, person, secondFactorType} → store token → navigate /
```

**2FA countdown:** 600 s; deadline shown as relative time (`fromNow`) in the code field's
placeholder; on expiry reset to the login state. Cancelling/leaving cancels the timer.

**OTP enrolment QR:** when `otpSecret` is returned (login or OTP reset), render a QR code of

```
otpauth://totp/{window.location.hostname}:{person.email}?secret={base32 without '='}&algorithm=SHA1&digits=6&period=30
```

(strip all `=` padding from the base32 secret). Suggested apps shown to the user: FreeOTP,
andOTP. QR size 200 px.

## 5.4 Two-factor settings

- Effective 2FA state = `user.secondFactorType !== undefined` **OR**
  `projekt.twoFactorAuthentication[user.rolle] === true` (role-forced).
- The enable/disable switch is **read-only** when role-forced.
- Default type = `user.secondFactorType` else `projekt.defaultSecondFactorType`.
- Types: `otp` (*One-Time-Password (OTP)*) and `email` (*E-Mail*).
- Saving may require a 2FA confirmation (`SecondFactorRequired` → collect code → re-submit with
  `secondFactorAuth`) — identical to the password-change flow.

## 5.5 Password rules (binding UX)

- Minimum 6, maximum 50 characters.
- Regex `(?=.*[a-z])(?=.*[A-Z])(?=.*[^a-zA-Z])` — at least one lowercase, one uppercase and one
  digit-or-symbol.
- Confirmation field must match — validated by the core directive `oo-compare-to`
  (validator `ooCompareTo`, re-validates when either field changes; mismatch shows
  *"Passworteingabe stimmt nicht übereint"* and blocks submission — 10 §10.4.1).
- Strength meter (bootstrap-style progress bar) on activation & change forms.
- On ENV `test` the submit buttons of *activate account* and *change password* are disabled.
- After a successful password change the user is **logged out** and redirected to the login page
  with a `?msg=` notice.

## 5.6 Account activation (invitation)

Members receive a link like `…/#/zugangaktivieren?token=<invite-token>`. The form posts
`{neu, neuConfirmed, token}` to `auth/zugangaktivieren`. Success → login page with success info.

## 5.7 Password reset

`#/passwordreset` posts `{email}` to `auth/passwordreset`; the server mails a reset link
(which leads through the activation-style form). Success shows only the submitted state —
no information about whether the address exists (avoid user enumeration).

## 5.8 Security observations for the re-implementation

Legacy behaviours that should be **normalised** (user-visible behaviour kept):

1. **HTML rendering of server content** (`welcomeMessage1/2`, `messageForMembers`,
   `lieferplanungBemerkungen`, `bemerkungen` in work sections) bypasses sanitisation
   (`trustAsHtml`). Content comes from the trusted backend/admin, but the re-implementation
   should sanitise or restrict HTML to a safe subset.
2. The enhanced XSRF header value embeds a timestamp — keep the exact format
   `token::timestamp`; the backend parses it.
3. Demo credentials are displayed on login in `dev`/`test` environments only — keep gated by
   `ENV`.
4. Never log tokens; clear the token from memory and cookie on logout and on 401.
5. The 2FA interim token is short-lived server-side (10-min client countdown mirrors this).
