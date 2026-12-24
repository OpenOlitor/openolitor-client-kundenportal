# 04 — API Reference (binding)

The backend stays unchanged. This chapter is the **binding contract** for the re-implementation.

## 4.0 Conventions

- **Base URL** = `API_URL` from config, e.g. `https://host/api-csa1/` — always ends with `/`;
  all paths below are appended verbatim.
- **Authentication:** `XSRF-TOKEN` cookie (session token) + header
  `XSRF-TOKEN: <cookie>::<ISO-8601 now>` on every authenticated request; cookies always sent
  (`withCredentials`). See 05.
- **Content type:** JSON bodies; error bodies are **plain text** messages (translate them).
- **Dates:** all response timestamps are ISO-8601 strings and must be converted to native date
  values (see 02 §HTTP conventions). Requests that send dates (absence `datum`) send what the
  client holds — JSON-serialised native dates (ISO-8601).
- **HTTP status semantics:** `401` → session expired → force logout; other errors → show
  `error.data` message. Success statuses: 200 (sometimes with a `{status: …}` body in auth
  endpoints).
- **Query param `g`** = Geschäftsjahr (fiscal year) filter; only sent when a concrete numeric
  year is selected.

### Endpoint overview

| # | Method & path | Purpose | Used by |
|---|---------------|---------|---------|
| 1 | GET `status/staticInfo/` | Server version info | footer |
| 2 | GET `open/projekt` | Public project info | guests |
| 3 | GET `kundenportal/projekt/:id` | Project info (auth) | logged-in |
| 4 | GET `kundenportal/projekt/:id/geschaeftsjahre` | Fiscal years | GJ filter |
| 5 | GET `open/projekt/1/logo` | Project logo (PNG) | navbar |
| 6 | GET `ressource/style/kundenportal` | Project CSS | startup |
| 7 | GET `auth/user` | Current user | auth service |
| 8 | POST `auth/login` | Login (step 1) | login page |
| 9 | POST `auth/secondFactor` | Login (step 2) | 2FA forms |
| 10 | POST `auth/logout` | Logout | logout |
| 11 | POST `auth/passwd` | Change own password | settings |
| 12 | POST `auth/passwordreset` | Request reset mail | forgot password |
| 13 | POST `auth/zugangaktivieren` | Activate invited account | activation |
| 14 | POST `auth/otp/requestSecret` | Request new OTP secret | OTP reset |
| 15 | POST `auth/otp/changeSecret` | Confirm new OTP secret | OTP reset |
| 16 | POST `auth/user/settings` | 2FA settings | settings |
| 17 | GET `kundenportal/abos` | Own subscriptions | Abos section |
| 18 | GET/POST/DELETE `kundenportal/abos/:aboId/abwesenheiten[/:id]` | Absences | Abos section |
| 19 | GET `kundenportal/abos/:aboId/zusatzabos` | Zusatzabos of an Abo | Korbinhalt |
| 20 | GET `kundenportal/abos/:abotypId/vertriebe/:vertriebId/abo/:aboId/lieferungenMainAndAdditional` | Deliveries incl. Zusatzabos | Korbinhalt |
| 21 | GET `kundenportal/rechnungen` | Own invoices | Rechnungen |
| 22 | GET `kundenportal/rechnungen/:id` | Invoice with positions | Rechnungen detail |
| 23 | GET `kundenportal/rechnungen/:id/aktionen/downloadrechnung` | Invoice PDF | Rechnungen |
| 24 | GET `kundenportal/rechnungen/:id/aktionen/download/:fileId` | Reminder (Mahnung) PDF | Rechnungen |
| 25 | GET `kundenportal/kontodaten` | Payment account info | Rechnungen header |
| 26 | GET `kundenportal/arbeitsangebote` (+`?g=`) | Work opportunities | Arbeitsangebote |
| 27 | POST `kundenportal/arbeitsangebote` | Sign up for work | participate modal |
| 28 | GET `kundenportal/arbeitseinsaetze` (+`?g=`) | Own work registrations | Arbeitseinsätze |
| 29 | POST `kundenportal/arbeitseinsaetze/:id` | Update own registration | edit modal |
| 30 | DELETE `kundenportal/arbeitseinsaetze/:id` | Cancel own registration | quit action |
| 31 | GET `open/lastlieferplanungen` | Completed delivery plans (public) | public page |
| 32 | POST `kundenportal/personContactVisibility/:personId` | Toggle contact permission | header menu |
| WS | `API_WS_URL` | Event channel | live updates |

---

## 4.1 Server & project

### GET `status/staticInfo/`
**Response** (object):
```json
{ "version": "2.x.y", "buildNr": "123" }
```

### GET `open/projekt` *(public)*
**Response:** Projekt object (06 §Projekt). Used when logged out. Legacy also derives the
default UI language from `sprache`.

### GET `kundenportal/projekt/:id` *(auth)*
Same shape as above (auth variant). `:id` is the project id (from the open variant or known `1`
for branding).

### GET `kundenportal/projekt/:id/geschaeftsjahre` *(auth)*
**Response:** array of fiscal-year starts, oldest first (client reverses):
```json
[ { "jahr": 2025, "monat": 1, "tag": 1 } ]
```
`jahr` may be a string in client handling; treat as int-like. `monat` 1-based.

### GET `open/projekt/1/logo`
Binary PNG (used as `<object data>` / fallback `<img>`). Id `1` is the legacy fixed id.

### GET `ressource/style/kundenportal`
Returns the project's custom **CSS text** (`text/css`). Injected once into `<head>` at startup.
(A generic variant `ressource/style/:style/download` exists in the legacy model but is unused.)

---

## 4.2 Authentication (details in 05)

### GET `auth/user` *(auth)*
**Response:** `{ "user": Person }` — Person carries at least: `id`, `email`, `vorname`, `name`,
`rolle` (`Guest|Administrator|Kunde`), `kundeId`, `contactPermission` (bool),
`secondFactorType` (`'otp' | 'email' | undefined`).

### POST `auth/login`
**Request:** `{ "email": string, "passwort": string }`
**Response A (2FA required):**
```json
{ "status": "SecondFactorRequired", "secondFactorType": "otp|email",
  "person": Person, "token": "interim-token", "otpSecret": "BASE32..." }
```
`otpSecret` present only when the client must enrol/re-enrol an authenticator app.
**Response B (success):** `{ "token": "session-token", "person": Person }`
**Errors:** plain-text message (e.g. wrong credentials).

### POST `auth/secondFactor`
**Request:** `{ "code": string, "token": interim-token }`
**Response:** `{ "token": "session-token", "person": Person, "secondFactorType": "otp|email" }`

### POST `auth/logout`
No body. Ends the session server-side; client also clears the cookie.

### POST `auth/passwd`
**Request:**
```json
{ "alt": "old", "neu": "new", "neuConfirmed": "new",
  "secondFactorAuth": { "token": "...", "code": "123456" } }
```
`secondFactorAuth` omitted on first attempt; included after a `SecondFactorRequired` response.
**Response:** `{ "status": "Ok" }` or
`{ "status": "SecondFactorRequired", "secondFactorType": "...", "person": {...}, "token": "..." }`

### POST `auth/passwordreset`
**Request:** `{ "email": string }` — sends a reset mail; empty success body.

### POST `auth/zugangaktivieren`
**Request:** `{ "neu": "password", "neuConfirmed": "password", "token": "invite-token" }`
(token from the URL query of `#/zugangaktivieren`). Empty success body.

### POST `auth/otp/requestSecret`
**Request:** `{ "code": "current otp code" }`
**Response:** `{ "person": Person, "otpSecret": "NEWBASE32", "token": "confirm-token" }`

### POST `auth/otp/changeSecret`
**Request:** `{ "code": "code from NEW secret", "token": "confirm-token" }` — empty success body.

### POST `auth/user/settings`
**Request:**
```json
{ "secondFactorEnabled": true, "secondFactorType": "otp|email",
  "secondFactorAuth": { "token": "...", "code": "123456" } }
```
`secondFactorAuth` only needed when the server answers `SecondFactorRequired` first.
**Response:** `{ "status": "Ok" }` or the SecondFactorRequired shape (as `auth/passwd`).

---

## 4.3 Abos, Absences, Deliveries

### GET `kundenportal/abos` *(auth)*
**Response:** `Abo[]` (06 §Abo). Each Abo embeds `vertrieb`, `abotyp`, `abwesenheiten`,
`lieferdaten` (upcoming deliveries: `{id, datum, lieferplaningId?}`), `anzahlAbwesenheiten`
(`[{key, value}]` per fiscal year), `zusatzAbotypNames` (string[]), `price` (may be null).

### Absences — `kundenportal/abos/:aboId/abwesenheiten[/:id]`
- **GET** (collection is effectively provided inside the Abo; legacy instantiates single
  resources from it): list route exists via `$resource`.
- **POST** (create): body `{ "datum": date, "lieferungId": id, "aboId": id, "kundeId": id }`.
  The created entity arrives via WebSocket (`EntityCreated`, `entity: 'Abwesenheit'`).
- **DELETE** `…/abwesenheiten/:id`: deletion confirmed via WebSocket
  (`EntityDeleted`, `entity: 'Abwesenheit'`).
- Absence object: `{ id, datum, lieferungId, aboId, kundeId }`.

### GET `kundenportal/abos/:aboId/zusatzabos` *(auth)*
**Response:** Zusatzabo subscriptions attached to the Abo (used to trigger/prepare the
delivery fetch; contents themselves come from endpoint 20).

### GET `kundenportal/abos/:abotypId/vertriebe/:vertriebId/abo/:aboId/lieferungenMainAndAdditional`
**Response:** `Lieferung[]` — the Abo's deliveries **plus** deliveries of its Zusatzabos.
Lieferung (06 §Lieferung): `{ id, datum, abotypId?, vertriebId?, abotyp?, abotypBeschrieb?,
lieferplanungBemerkungen?, lieferpositionen: Lieferposition[] }`.
Main-Abo deliveries carry `abotyp`; Zusatzabo deliveries carry only `abotypBeschrieb`
(the client uses this distinction to badge Zusatzabo product lines).

---

## 4.4 Invoices

### GET `kundenportal/rechnungen` *(auth)*
**Response:** `Rechnung[]` (06 §Rechnung).

### GET `kundenportal/rechnungen/:id` *(auth)*
**Response:** single Rechnung **including** `rechnungsPositionen: RechnungsPosition[]`.

### GET `kundenportal/rechnungen/:id/aktionen/downloadrechnung`
**Response:** binary **PDF**; `Content-Disposition` carries the filename; content type
`application/pdf`.

### GET `kundenportal/rechnungen/:id/aktionen/download/:fileId`
**Response:** binary **PDF** of one Mahnung (`fileId` from `mahnungFileStoreIds`).

### GET `kundenportal/kontodaten` *(auth)*
**Response:**
```json
{ "iban": "CH93 0076 2011 6238 5295 7", "teilnehmerNummer": "012345678" }
```
`teilnehmerNummer` is 9 digits; client renders `XX-YYYYYY-Z` (middle group without leading
zeros).

---

## 4.5 Work opportunities & assignments

### GET `kundenportal/arbeitsangebote[?g={jahr}]` *(auth)*
**Response:** `Arbeitsangebot[]` (06). Fields used: `id`, `titel`, `bezeichnung` (HTML),
`ort`, `zeitVon`, `zeitBis`, `anzahlPersonen`, `anzahlEingeschriebene`, `mehrPersonenOk`,
`arbeitskategorien: string[]`, `status`.

### POST `kundenportal/arbeitsangebote` *(auth)*
**Request:**
```json
{ "arbeitsangebotId": 42, "anzahlPersonen": 2, "bemerkungen": "text",
  "contactPermission": true, "kundeId": 7, "personId": 3 }
```
Empty success body. Errors: e.g. no vacancies left.

### GET `kundenportal/arbeitseinsaetze[?g={jahr}]` *(auth)*
**Response:** `Arbeitseinsatz[]` — **one row per participating person per opportunity**
(not only the current user's!):
`{ id, arbeitsangebotId, personId, personName, email, kundeId, anzahlPersonen, bemerkungen,
contactPermission, zeitVon, zeitBis, arbeitsangebotTitel, arbeitsangebotStatus,
arbeitsangebot: { anzahlEingeschriebene, … } }`.
The client groups by `arbeitsangebotId`; the current user's row supplies the editable fields;
other rows supply `coworkers` (`[personName, email]`).

### POST `kundenportal/arbeitseinsaetze/:id` *(auth)*
**Request:** the full (updated) Arbeitseinsatz object — client modifies
`bemerkungen`, `anzahlPersonen`, `contactPermission` and posts the whole object.

### DELETE `kundenportal/arbeitseinsaetze/:id` *(auth)*
Empty success body.

---

## 4.6 Public deliveries & misc

### GET `open/lastlieferplanungen` *(public)*
**Response:** `Lieferplanung[]` (06 §Lieferplanung): `{ id, bemerkungen?: HTML,
lieferungen: [{ id, datum, abotypBeschrieb, abotyp: { farbCode }, lieferpositionen[] }] }`.

### POST `kundenportal/personContactVisibility/:personId` *(auth)*
No body. Toggles the person's `contactPermission`. Client updates the local user object
optimistically; on success shows the info alert (03 §3.12), on failure an error alert.

---

## 4.7 WebSocket protocol

**Endpoint:** `API_WS_URL` (http→ws / https→wss). One connection for the whole app.

### Client → Server (JSON frames)

| Message | Example | Timing |
|---------|---------|--------|
| `HelloServer` | `{"type":"HelloServer","client":"angularClient_dev"}` | immediately after open |
| `ClientPing` | `{"type":"ClientPing","time":1766572800000}` | every 90 s |
| `Login` | `{"type":"Login","token":"…"}` | when a session token exists/changes |
| `Logout` | `{"type":"Logout"}` | when the session token is cleared |

### Server → Client events

| Event | Payload shape | Consumed by |
|-------|---------------|-------------|
| `EntityCreated` | `{"type":"EntityCreated","entity":"Abwesenheit\|Arbeitseinsatz\|Projekt\|…","data":{…}}` | absences table, work lists, project refresh |
| `EntityModified` | same shape | work lists (own personId), project |
| `EntityDeleted` | same shape (`data` = deleted entity snapshot) | absences, work lists |

**Client obligations:** ignore unknown `entity`/`type` values; apply events scoped as described
in 03 (e.g. absence events only when `data.aboId` matches; work events only when
`data.personId` is the current user).

### Reconnection
Retry every **5 s** after any close; after reconnection re-send `HelloServer`, restart the
ping timer, re-send `Login` if a token exists, and clear the UI connection banner. Show the
"backend unavailable" banner only after **10 s** disconnected.

---

## 4.8 Static assets from the API

| Asset | Path | Usage |
|-------|------|-------|
| Logo | `GET open/projekt/1/logo` (PNG) | navbar logo with bundled fallback |
| Theme CSS | `GET ressource/style/kundenportal` | appended as `<link>` at startup |
