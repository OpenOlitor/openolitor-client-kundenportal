# 03 — Functional Specification

Per-screen specification. **Binding behaviour** unless marked otherwise. Alert text conventions:
messages are translated German source strings (see 08); quoted English strings below are the
*en_US* translations for readability. All endpoints referenced here are specified in 04.

---

## 3.1 Application shell (all screens)

### 3.1.1 Top navbar (fixed)

- **Left:** project logo — `<object>` with `data="{API_URL}open/projekt/1/logo"`, falling back to
  a bundled placeholder image; links to `#/` (→ dashboard).
- **Centre text** (only ≥ medium screens): *"OpenOlitor Mitgliederportal:"* + `{projekt.bezeichnung}`.
- **Right:**
  - **Bell icon** (only logged in and `projekt.messageForMembers` defined): a button showing an
    HTML tooltip on *outside click* with the project's member message (HTML content).
  - **Hamburger menu** (always): dropdown with
    - for logged-in users: anchor links **Abos**, **Rechnungen**, **Gebuchte Arbeitseinsätze**,
      **Mitarbeit planen** (scroll to dashboard sections, see 3.5);
    - contact-permission toggle (see 3.12);
    - divider, **Sprache** label, then language entries: Deutsch (CH), Deutsch (DE),
      Deutsch (Dollinger), English, Français (Suisse), Français (Belgique), Castellano, Čeština,
      Magyar — the active one is highlighted. Selecting one changes the app language instantly
      (and persists, see 08).
  - **User menu** (only logged in): `«vorname» «name» ▾` → *Einstellungen* (`#/login_settings`),
    divider, *Abmelden* (`#/logout`).

### 3.1.2 Connection banner

When the WebSocket is disconnected **for more than 10 s**, show a full-width red alert:
*"Das Backend steht im Moment nicht zur Verfügung. Bitte besuchen Sie uns später wieder."*
Hide it again when the connection is re-established.

### 3.1.3 Content area

- While config has not loaded: a jumbotron *"Wir sind gleich bereit…"*.
- Otherwise the routed view inside a container.
- IE < 9 shows a "browsehappy" upgrade hint (legacy; may be dropped in re-implementation).

### 3.1.4 Footer

- Link to `https://openolitor.org`.
- Info icon with tooltip (auto-closes after 3 s):
  `Version: UI v{version} #{BUILD_NR} · WS v{serverInfo.version} #{serverInfo.buildNr} · ENV {ENV}`.
- Connection icon (Wi-Fi symbol) — grey/`disconnected` vs `connected` styling; `title` =
  WebSocket close reason (human-readable string).

### 3.1.5 Global alerts

Alerts render at the top of every view via the **error-overlay component** (`oo-error-overlay`,
provided by the core library — must be inlined, see 10 §10.4.2): the `alerts` list on the root
scope is rendered as dismissible alerts (each with a close × button); types `error`/`lighterror`
map to danger styling, others use their type (`info`, `warning`); optional `details` render as a
bulleted list. `info` auto-hides after ~1 s, `lighterror` after ~3 s. Unexpected exceptions
surface here as `error` (global error handler).

---

## 3.2 Login (`#/login`)

States handled by one controller (`status` machine): `login` → (`otpTwoFactor` | `emailTwoFactor`).

**Layout:** jumbotron *"Anmeldung"*, subtitle per ENV (test/dev). On test/dev environments an
info banner shows demo credentials (Konsument: `konsument@openolitor.ch` / `kunde`) and a note
that data gets reset sporadically. Bottom right: button *Login Administration* linking to
`/admin/#` (the separate admin portal).

**Project banners (before the form):**
- If `projekt.welcomeMessage1` exists and maintenance mode is off (or admin app): info banner
  with the HTML message.
- If `projekt.maintenanceMode` is on: the login form is **replaced** by an info banner:
  *"Das Kundenportal ist gegenwärtig nicht verfügbar. Wir führen Unterhaltsarbeiten durch. …"*

**Login form:** e-mail (type email, required) + password (required) → *Anmelden* (disabled while
invalid). On submit: `POST auth/login {email, passwort}`.

- **Error:** red banner with the server message (`error.data`, translated).
- **Success without 2FA:** response `{token, person}` → store token (cookie), fetch user
  (`GET auth/user` happens inside auth service), show info alert *"Willkommen {vorname} {name}"*,
  navigate to `/` after ~1 s.
- **Success with 2FA:** response `{status: 'SecondFactorRequired', secondFactorType, person, token, otpSecret?}`:
  - switch to `otpTwoFactor` or `emailTwoFactor` state,
  - store the interim `token`,
  - **OTP:** if `otpSecret` is present (first enrolment or reset pending), render the
    **QR code** for the URI
    `otpauth://totp/{hostname}:{person.email}?secret={base32 without '=' padding}&algorithm=SHA1&digits=6&period=30`
    plus instructions naming FreeOTP/andOTP; then always ask for the 6-digit code
    (input auto-focused).
  - **E-mail:** info banner *"Es wurde ein Zugangscode an ihre Email-Adresse {person.email}
    zugestellt."*
  - Start a **10-minute countdown** (600 s). The code input's placeholder shows
    `Zugangscode - <fromNow of deadline> läuft dieser Loginversuch ab`. On expiry the whole
    form resets to `login`.
- `POST auth/secondFactor {code, token}` → success `{token, person, secondFactorType}`:
  cancel countdown, store token, welcome alert, navigate to `/`. Error: banner with message.
  Link *"Zugangscode erneut versenden"* returns to the login state (fresh attempt).

**Route query:** `?msg=<text>` pre-fills an alert message on the login page (used after
password change/logout flows).

---

## 3.3 Forgot password (`#/passwordreset`)

Jumbotron *"Passwort vergessen?"* + explanation *"Wenn Sie ihr Passwort vergessen haben, können
Sie sich einen Reset-Link senden lassen."* Form: e-mail (required) → *Passwort zurücksetzen*.
`POST auth/passwordreset {email}`. Success: hide form (submitted state). Error: banner.

---

## 3.4 Activate account (`#/zugangaktivieren`)

For invited members (link with `?token=<invite token>`). Jumbotron *"Passwort setzen und Zugang
aktivieren"*. Form fields:
- *Passwort*: required, min 6, max 50, pattern `(?=.*[a-z])(?=.*[A-Z])(?=.*[^a-zA-Z])`
  (≥ 1 lower, 1 upper, 1 digit-or-symbol); inline ng-messages for each rule.
- *Passwortstärke*: strength meter (bootstrap progress bar).
- *Passwort wiederholen*: must equal the first value — cross-field validation via the core
  directive `oo-compare-to` (10 §10.4.1), message *"Passworteingabe stimmt nicht übereint"*.
- Submit *Passwort setzen* — **disabled on ENV=test**.
`POST auth/zugangaktivieren {neu, neuConfirmed, token}`. Success: info *"Das Passwort wurde
erfolgreich gesetzt. Sie können sich nun anmelden."* → navigate to login after 1 s. Error: banner.

---

## 3.5 Dashboard (`#/dashboard`)

A single scrolling page composed of four sections in fixed order: **Deine Abos** →
**Deine Rechnungen** → **Deine Arbeitseinsätze** → **Wo ist Mitarbeit möglich?**.
Each section heading contains a named anchor (`abos`, `rechnungen`, `arbeitseinsaetze`,
`arbeitsangebote`). Anchor scroll offset ≈ 50 px (fixed navbar). The header hamburger menu and
cross-links from other sections navigate to these anchors.

Section content = the four components specified in 3.6–3.9.

**Rechnungen section heading** carries an info tooltip: *"Der Rechnungsstatus wird periodisch
durch die Administration aktualisiert. Eine bereits bezahlte Rechnung kann also noch als
unbezahlt angezeigt werden."*

---

## 3.6 Abos — "Deine Abos"

### 3.6.1 Subscription cards

Data: `GET kundenportal/abos` (array of Abo, see 06).

- Render one card per Abo, **newest first** (descending `id`), in a two-column grid
  (stacks on small screens).
- **Filter:** Abos whose `ende` is in the past are hidden by default. If at least one was
  hidden, show a panel *"Auch ausgelaufene Abos anzeigen"*; clicking it reveals all
  (no way back except reload).
- Card header: `{id}` (small) + `{abotypName}`.
- Card body rows (each shown only if the field exists):
  | Label | Value |
  |-------|-------|
  | Depot: | `depotName` |
  | Tour: | `tourName` |
  | Vertrieb: | `vertrieb.beschrieb` (translated) |
  | Abo-Beschrieb: | `abotyp.beschreibung` (translated) |
  | Liefertag: | `vertrieb.liefertag` (translated weekday) |
  | Lieferrhythmus: | `abotyp.lieferrhythmus` (translated) |
  | Preis: | `price` (falls back to `abotyp.preis`), currency-formatted |
  | Laufzeit: | *"Von"* `start` (dd.MM.yyyy) *"bis"* `ende` (only if present) |
  | Zusatzabos: | badges for each entry of `zusatzAbotypNames` |
- Each card contains the two sub-components below; the card carries the anchor id `abo{id}`
  (target of "gotoAbo" links from invoices/work sections).

### 3.6.2 Absences sub-component (per Abo) — "Abwesenheiten"

Data: `abo.abwesenheiten` (hydrated by the API into the Abo response), quota from
`abo.anzahlAbwesenheiten` (array of `{key, value}` per fiscal year) and
`abo.abotyp.anzahlAbwesenheiten` (quota per year; may be 0/absent).

**Header:** *"Abwesenheiten"* + counter `{used in current GJ}` + (if quota > 0) `"/ {quota}"` +
info icon with tooltip listing *all* fiscal-year counts (`key: value` per line).

**Table** (sorted by date descending, `EEE, dd.MM.yyyy`):
- Right header cell contains a switch: *pendente* ↔ *alle* (default *pendente* = only absences
  whose delivery is still open).
- Delete action (✕) per row — only when the referenced delivery is **open**
  (not yet planned, see 07). While deleting: spinner.
- An absence is considered open when the delivery with `lieferungId` in `abo.lieferdaten` has
  no `lieferplaningId` (planned id) — field name as spelled by the API.

**Add:** button *"Abwesenheit erfassen"* (calendar icon) — only if the Abo is running
(no `ende` or `ende` in the future) and `abo.lieferdaten` is non-empty. Opens a dropdown listing
**eligible deliveries**: `abo.lieferdaten` minus those already covered by an existing absence
(match on delivery `id` vs absence `lieferungId`), date-filtered to the Abo's `start`–`ende`
range. Entries show `datum` as `EEE, dd.MM.yyyy`. Clicking one creates
`POST kundenportal/abos/{aboId}/abwesenheiten` with `{datum: lieferung.datum, lieferungId: lieferung.id, aboId, kundeId}`.
Failure: error alert *"Die Abwesenheit konnte nicht eingetragen werden."*
The list updates optimistically only through the WebSocket confirmation
(`EntityCreated`/`EntityDeleted` with `entity: 'Abwesenheit'` and `data.aboId === abo.id`).

**Live updates:** creation/deletion via WS updates the table and recalculates the quota counter.

### 3.6.3 Basket contents sub-component (per Abo) — "Korbinhalt"

Data (loaded when the Abo becomes available):
1. `GET kundenportal/abos/{aboId}/zusatzabos`
2. `GET kundenportal/abos/{abotypId}/vertriebe/{vertriebId}/abo/{aboId}/lieferungenMainAndAdditional`
   → `Lieferung[]` (main Abo deliveries **plus** Zusatzabo deliveries of the same date).
Filter the result to the Abo's `start`–`ende` range (on `datum`).

**Current basket panel** (first entry = the next or current delivery):
- Title: *"Der nächste Korb"* if `datum > today`, else *"Der aktuelle Korb"*; + *" vom "* + date.
- **Planning remarks** (if `lieferplanungBemerkungen` present): green info panel with **HTML**
  content. If the HTML splits into more than 3 `<div>` blocks, show a shortened preview
  (first two blocks) with a *"Weiterlesen …"* footer toggling full view.
- Product table (grouping all deliveries of that date — main + Zusatzabos; Zusatzabo lines get a
  badge with the Zusatzabo type description):

  | Produkt | Menge | Einheit | Preis (only if `projekt.preiseSichtbar`) | Produzent |
  |---------|-------|---------|------|-----------|
  | `produktBeschrieb` (+ badge `zusatzabo`) | `menge` | unit short label (St./Bu./gr/kg/l/Por., translated) | `preisEinheit × menge`; if `menge` is 0/absent show base price `preisEinheit` | `produzentKurzzeichen` |

- **No data:** *"Es wurden noch keine Körbe dieses Typs geplant oder geliefert."*

**Archive** ("Die früheren Körbe", only if more than one delivery exists):
collapsible area of per-delivery panels (accordion), each with date title, remarks (HTML) and
the same product table. Initially limited to 6 archived baskets (after the first); link
*"Weitere Körbe anzeigen..."* extends by 5.

---

## 3.7 Rechnungen — "Deine Rechnungen"

Data: `GET kundenportal/rechnungen`; `GET kundenportal/kontodaten`.

**Panel header (payment info):**
- If `iban` present: *"IBAN für Einzahlungen:"* + formatted IBAN (grouped, e.g. `CHxx xxxx …`).
- If `teilnehmerNummer` present (9 digits): *"Konto für Einzahlungen:"* + formatted
  `XX-YYYYYY-Z` (first 2, middle 6 without leading zeros, last 1).
- Empty state: *"Es liegen noch keine Rechnungen vor."*

**Table — desktop** (≥ md): initially only the **3 most recent** invoices (by
`rechnungsDatum` descending). Rows:

| Column | Content / behaviour |
|--------|---------------------|
| (expand) | +/− button toggling the detail row |
| (PDF) | invoice PDF icon if `fileStoreId` → `downloadRechnung`; dark-red PDF icons for each non-empty entry of `mahnungFileStoreIds` → `downloadMahnung`; spinner while downloading |
| Rechnungsdatum | date |
| Fällig am | date |
| Titel | `titel` |
| Betrag | `betrag`, currency-formatted |
| Referenznummer | `referenzNummer` + copy button (clipboard; tooltip *"Referenznummer in Zwischenablage kopieren"*) |
| Status | icon (see 07 §invoice status); `title` = status label |
| ESR-Nr. | copy button for `esrNummer` (tooltip mentions payment systems) |

**Detail row** (expanded): loads `GET kundenportal/rechnungen/{id}` (lazy, once per expand) and
lists `rechnungsPositionen` sorted by `sort`:
`#{sort} {beschrieb}` + `betrag` (currency) + type context: if `typ` is `Abo` or `ZusatzAbo`,
show *"Abo:"* / *"Zusatzabo:"* + link `{abo.id}` that scrolls to the Abo card
(`#/abo{id}` anchor), plus *"Anzahl Lieferungen: {anzahlLieferungen}"*.

**Table — mobile** (< md): simplified columns: PDF icons, Datum, Fällig, Titel, Betrag,
Abo (link), Status icon.

**Archive:** if more than 4 invoices and not all shown, panel *"Die früheren Rechnungen
anzeigen"* reveals everything.

---

## 3.8 Arbeitseinsätze — "Deine Arbeitseinsätze"

Data: `GET kundenportal/arbeitseinsaetze[?g={geschaeftsjahr}]` → flat list of rows (one per
person per opportunity). The client **groups by `arbeitsangebotId`** into one row per opportunity
containing: own registration fields (from the row where `personId == current user id`):
`id`, `contactPermission`, `kundeId`, `anzahlPersonen`, `bemerkungen`; plus `zeitVon`/`zeitBis`,
`arbeitsangebotTitel`, `arbeitsangebotStatus`, `anzahlEingeschriebene` (from the embedded
`arbeitsangebot`), and `coworkers` = array of `[personName, email]` for all *other* persons.

**Empty state:** *"Du hast dich in keine Arbeitseinsaetze eingeschrieben."*

**Fiscal-year filter** (component 3.11) — `g` param only sent when numeric.

**Table** (sorted by `zeitVon` ascending):

| Column | Content |
|--------|---------|
| (expand) | +/− toggle for co-worker contacts (only if `coworkers.length > 0`) |
| Titel | link that scrolls to the work opportunity (`#/arbeitsangebot{id}`); **no link** when `arbeitsangebotStatus === 'Abgesagt'` |
| Zeitpunkt | same-day: `dd.MM.yyyy @ HH:mm - HH:mm`; multi-day: `dd.MM.yyyy @ HH:mm - dd.MM.yyyy @ HH:mm` |
| # Pers. | own `anzahlPersonen` |
| bisher eingeschrieben | `anzahlEingeschriebene` |
| Bemerkungen | own `bemerkungen` (HTML); if the offer is cancelled, prefix a ✕ icon + *"Abgesagt"* label |
| actions | **Quit** (−) and **Edit** (pencil) buttons — only if the offer is not cancelled **and** the deadline rule (07 §work deadline) allows: disabled with tooltip *"Sie können diese Zuordnung nicht entfernen, da sie zu nahe am Ausführungsdatum liegt"* when `zeitBis` is within 1 day from now |

**Detail row:** for each coworker: `Name: {name}` and `E-mail: {email}`.

**Actions:**
- *Quit:* `DELETE kundenportal/arbeitseinsaetze/{id}` → success info *"Arbeitsangebot erfolgreich
  gelöscht."*; failure error with status text.
- *Edit:* opens the participate modal (3.9.2) pre-filled; on OK
  `POST kundenportal/arbeitseinsaetze/{id}` with the updated `{bemerkungen, anzahlPersonen,
  contactPermission}` (+ unchanged identity fields) → info *"Arbeitseinsatz erfolgreich
  verändert."* / error.

**Live updates:** `EntityCreated`/`EntityModified`/`EntityDeleted` for entity `Arbeitseinsatz`
where `data.personId === current user id` → reload the list. (The list reload also emits an
internal `ArbeitseinsatzListLoaded` message consumed by the work-opportunities section to
refresh its "participating" state.)

---

## 3.9 Arbeitsangebote — "Wo ist Mitarbeit möglich?"

### 3.9.1 Opportunity table

Data: `GET kundenportal/arbeitsangebote[?g={geschaeftsjahr}]`.

**Filters above the table:**
- Fiscal-year filter (3.11).
- **Period filter** (select, default *"Ab Heute"*): Ab Heute / Nur Heute / Diese Woche /
  Diesen Monat / Vergangene — client-side filtering of the loaded list (ranges in 07).
- **Free-text search** filtering title/description client-side.

**Table** (sorted by `zeitVon` ascending, locale-aware string comparison):

| Column | Content |
|--------|---------|
| Titel | `{titel}` + info icon with HTML tooltip `{bezeichnung}` (if present) |
| Zeitpunkt | same formatting as 3.8; sortable |
| Ort | `{ort}` |
| #Pers. | `{anzahlEingeschriebene} / max. {anzahlPersonen}`; if `mehrPersonenOk` → `{n} {anzahlPersonen}+` (no upper bound) |
| Kategorien | badges for `arbeitskategorien[]` (skip empty strings) |
| action | **+ button** (*Bei Arbeitsangebot teilnehmen*) if not participating; otherwise **edit button showing the registered person count**; both disabled when no vacancies left (07 §vacancies) |

**Empty / no match states:** *"Keine Arbeitsangebote."* (nothing loaded) and *"Keine
arbeitsangeboten mit angewandten Filtern"* (filters exclude all).

**Incremental display:** initially 10 rows; *"Mehr Angebot anzeigen"* adds 10.

**Live updates:** reloading the list when work-assignment WS events arrive (via
`ArbeitseinsatzListLoaded`).

### 3.9.2 Participate / edit modal ("arbeitsangebot-participate")

One modal used for **sign-up** and **edit**.

**Sign-up mode** (receives the Arbeitsangebot):
- Fields: *Anzahl Personen* (number, default 1; max = `anzahlPersonen − anzahlEingeschriebene`
  if `!mehrPersonenOk`), *Bemerkungen* (textarea), checkbox **Kontaktfreigabe** (default =
  user's current `contactPermission`) with the explanation: *"Wenn Sie diese Option ankreuzen,
  werden Ihr Name und Ihre E-Mail an andere Personen in derselben Schicht weitergegeben. Der
  Standardwert kann im Benutzermenü geändert werden (oben rechts auf dem Hauptbildschirm)"*,
  and the binding submit label *"Verbindlich Einschreiben"*.
- On OK: enrich payload with `kundeId` + `personId` (current user) and
  `POST kundenportal/arbeitsangebote` → info *"Erfolgreich in Arbeitsangebot eingeschrieben"* /
  error *"Das Einschreiben war nicht erfolgreich: {status}: {statusText}"*.

**Edit mode** (receives the existing Arbeitseinsatz): same fields pre-filled; max persons
recalculated against remaining vacancies (subtracting own current registration); on OK
`POST kundenportal/arbeitseinsaetze/{id}` (see 3.8).

Cancel simply closes the modal.

---

## 3.10 Login settings (`#/login_settings`)

Panel *"Anmelde-Einstellungen"* with three blocks:

1. **Passwort** — button *"Passwort wechseln"* opens the change-password **modal**
   (`#/passwd` renders the same form standalone in legacy; treat the modal as the canonical UI):
   - Fields: *Aktuelles Passwort* (required), *Neues Passwort* (same rules as 3.4 + strength
     meter), *Passwort wiederholen* (must match — `oo-compare-to` validation, 10 §10.4.1),
     submit *Passwort wechseln* (disabled on ENV=test).
   - `POST auth/passwd {alt, neu, neuConfirmed, secondFactorAuth?}`.
   - If response `{status: 'SecondFactorRequired', secondFactorType, person, token}`: reveal an
     inline 2FA code field (OTP or e-mail variant, 10-min countdown as in 3.2) writing into
     `secondFactorAuth = {token, code}` and re-submit.
   - On `{status: 'Ok'}`: close modal, then **forced logout**: info *"Passwort wurde erfolgreich
     geändert, Sie werden automatisch ausgelogged."*, `POST auth/logout`, clear session,
     navigate to `#/login?msg=Passwort wurde erfolgreich geändert, Sie wurden automatisch
     ausgelogged. Bitte loggen Sie sich mit dem neuen Passwort erneut an.`

2. **Zwei-Faktor-Authentisierung** — form with:
   - Switch *Zwei-Faktor-Authentisierung* (Ja/Nein) — **read-only** when the project forces 2FA
     for the user's role (`projekt.twoFactorAuthentication[user.rolle]`).
   - When enabled: dropdown *Zwei-Faktor-Authentierungstyp* (OTP / E-Mail), default =
     user's `secondFactorType` or `projekt.defaultSecondFactorType`.
   - Button *Einstellungen Speichern* → `POST auth/user/settings
     {secondFactorEnabled, secondFactorType, secondFactorAuth?}`.
     - `SecondFactorRequired` response: open a small modal asking for the code (same 2FA UX,
       10-min countdown); on submit re-save with `secondFactorAuth = {token, code}`.
     - `Ok`: info *"Einstellungen erfolgreich gespeichert"*.
     - Error: error alert *"Einstellungen konnten nicht gespeichert werden"*.

3. **One-Time-Passwort (OTP)** — visible only when the effective type is `otp`:
   button *"OTP Secret zurücksetzen"* opens the **reset-OTP modal**:
   - Step 1: enter the current OTP code → `POST auth/otp/requestSecret {code}` → response
     `{person, otpSecret, token}`.
   - Step 2: show **QR code** for the new secret (same otpauth URI as 3.2), ask for a code
     generated from the **new** secret → `POST auth/otp/changeSecret {code, token}`.
   - Success: close modal + info *"OTP Passwort Erfolgreich zurückgesetzt"*. Errors as banners.

---

## 3.11 Fiscal-year filter component

Used by Arbeitseinsätze and Arbeitsangebote sections.

- Data: `GET kundenportal/projekt/{id}/geschaeftsjahre` → `[{jahr, monat, tag}]`, reversed
  (newest first), with **"Alle"** prepended.
- Dropdown label: *"Geschäftsjahr"* when a specific year is selected, *"Geschäftsjahre"* when
  "Alle"; entries display either `{jahr}` (calendar-year GJ) or `{von} - {bis}` (formatted
  dates, von = start, bis = start + 1 year − 1 day).
- Selection is persisted in cookie `gjFilterSelected` (10 years) and restored on load;
  default = "Alle".
- The selected year is passed to the parent list (`selectGeschaeftsjahr(gj)`) which reloads
  data with `?g={jahr}`; "Alle" → no `g` param.
- The filter can be hidden via URL param `?gjDisabled=1` (legacy detail; optional).

---

## 3.12 Contact-permission toggle (header)

Menu entry (logged in): if `user.contactPermission` is falsy → *"Kontakt standardmässig
freigeben"*; otherwise → *"Kontakt nicht standardmäßig freigeben"*. Clicking toggles:
`POST kundenportal/personContactVisibility/{user.id}` (no body, no params) and updates the
local user object. Success info: *"This person contact information will not be available for
other users"* (legacy shows this message only in the off-direction; failure error:
*"Changing the contact information permission failed: {status}: {statusText}"*).

---

## 3.13 Public page — Last delivery plans (`#/open/lastlieferplanungen`)

Accessible without login (Guest). Data: `GET open/lastlieferplanungen`.

- Empty state: *"Es wurden noch keine Lieferplanungen abgeschlossen."*
- For each *Lieferplanung* (initially 1 shown, *"Weitere Lieferungen anzeigen..."* adds 2):
  - Title: *"Lieferung #{id}: Inhalt der Körbe"* — if all its deliveries share one date, append
    *"vom {date}"*; otherwise each basket panel shows its own date.
  - `bemerkungen` (HTML) rendered as a warning-style panel with the same
    preview/expand mechanic as basket remarks (3.6.3).
  - For each delivery in the planung (sorted by `abotypBeschrieb`): a panel whose **header
    background colour** = `abotyp.farbCode`, title = `abotypBeschrieb` (collapsible), containing
    a product table: `produktBeschrieb` | `menge {unit short}` | price (only if
    `projekt.preiseSichtbar`; same calculation as 3.6.3) | `produzentKurzzeichen`.

---

## 3.14 Error & utility pages

- `#/forbidden` — *"Zugriff verweigert"* / *"Der Zugriff auf diese Ressource wurde verweigert."*
- unknown route — *"Error 404"* / *"Diese Seite konnte nicht gefunden werden!"*
- `#/logout` — immediately performs logout (`POST auth/logout`, clears session), shows optional
  *"Aufwiedersehen {vorname} {name}"* info, navigates to login after ~1 s (with optional
  `?msg=`).
