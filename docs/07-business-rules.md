# 07 — Business Rules & Calculations

All rules in this chapter are **binding behaviour** (derived from the legacy implementation).
Each item notes whether a legacy quirk should be *preserved* or *normalised*.

## 7.1 Fiscal year (Geschäftsjahr)

- The project defines the fiscal-year start via `geschaeftsjahrMonat` (1-based) and
  `geschaeftsjahrTag`. A fiscal year lasts from that date to one day before the same date next
  year.
- **Key format:** if the GJ starts on Jan 1, the key is the calendar year (`"2025"`); otherwise
  the key is `"M/YYYY"` where M is the **start month** (legacy splits `key.split('/')` →
  `[month, year]`).
- `isInCurrentOrLaterGJ(date)`: used to decide whether absence quota editing context applies
  (counter sourced from the matching GJ item only when the current date lies in the current or a
  later GJ).
- **Matching a GJ item** in `anzahlAbwesenheiten[]`: parse each `key`; a date matches the item
  whose GJ interval contains it. If nothing matches, treat the used value as **0**.
- **Fiscal-year filter component** (work sections): options = project's GJ starts (newest
  first) + "Alle" first; selection persisted in cookie `gjFilterSelected` (10 years); label
  shows the date range `L - L` for non-calendar years, plain year otherwise. Sending `?g=` only
  for numeric selections.
- Legacy quirk: `Geschaeftsjahr.key()` returns the *function reference* `getFullYear` instead of
  calling it for non-calendar GJs — *normalise* (compute the correct key `M/YYYY`).

## 7.2 Period filter (Arbeitsangebote) — exact ranges

Given filter `zeitVonF` (default `D`), filter on `zeitVon`:

| Value | Meaning | from | to |
|-------|---------|------|----|
| `D` | Ab Heute | today 00:00 | +∞ |
| `d` | Nur Heute | today 00:00 | today 23:59:59 |
| `w` | Diese Woche | start of week (locale) | end of week |
| `M` | Diesen Monat | start of month | end of month |
| `V` | Vergangene | −∞ | today 00:00 (exclusive-ish: items before today) |
| else | no time filter | −∞ | +∞ |

Implementation notes: the shared `dateRange` filter treats a `to` at midnight as "inclusive of
that whole day" (+1 day). After the period filter, a free-text filter and column filters apply,
then locale-aware sorting by the current sort column; display is capped at `maxEntries`
(initially 10, +10 per "show more").

## 7.3 Absences (Abwesenheiten)

- **Quota:** `abotyp.anzahlAbwesenheiten` is the allowed number per fiscal year (may be 0 ⇒
  no quota display). Used count = value of the GJ item matching *today* from
  `abo.anzahlAbwesenheiten`. Display: `{used} / {quota}` (quota part only if > 0). Tooltip lists
  every GJ item as `key: value`.
- **Open delivery rule:** an absence may be **created** only for deliveries in `abo.lieferdaten`
  that (a) are not already covered (no existing absence with the same `lieferungId`), (b) lie
  within the Abo's `start`–`ende`, and (c) are **not yet planned** (`lieferplaningId` absent).
  The same rule gates **deletion** (`isLieferungOpen`).
- **Running-abo rule:** the "Abwesenheit erfassen" button renders only when the Abo is running
  (`ende` undefined or in the future).
- **Toggle:** default view = *pendente* (only absences with open deliveries); *alle* shows all.
- Live updates: WS `EntityCreated/EntityDeleted` for `Abwesenheit` where `data.aboId === abo.id`.
- Legacy quirks — *normalise*: the create handler's local `abo.lieferdaten.filter(...)` result is
  discarded (no-op); rely on WS event + refetch semantics instead.

## 7.4 Subscription list (Abos)

- Order: **descending `id`** (newest first).
- Expired = `ende` present and before *now* — hidden by default; reveal-all is one-way
  (until reload).

## 7.5 Basket contents (Korbinhalt)

- Delivery set = main deliveries + Zusatzabo deliveries (endpoint 20), filtered to the Abo
  `start`–`ende` window.
- **First delivery** = current/next basket ("nächster" if `datum > today`, else "aktueller").
- Product table rows = all positions of deliveries **sharing that date** (main + Zusatzabos);
  Zusatzabo rows get a badge with `abotypBeschrieb`; main rows show no badge.
- **Price:** `preisEinheit × menge`; when `menge` is falsy → show base `preisEinheit` alone.
  Prices rendered **only** when `projekt.preiseSichtbar`.
- **Remarks preview:** HTML string split by `'<div>'`; if more than 3 parts ⇒ preview mode with
  first two parts + "Weiterlesen …" toggle; full view otherwise. Same logic on the public page
  for `bemerkungen`.
- Archive accordion: first 6 archived baskets, +5 per "Weitere Körbe anzeigen...".

## 7.6 Invoices

- **Initial display:** 3 most recent by `rechnungsDatum` desc; "earlier invoices" reveal all
  (gated when `entries.length > 4`).
- **Status icon mapping:**

  | Status | Icon |
  |--------|------|
  | `Erstellt` / `Verschickt` / `MahnungVerschickt` | `fa-circle-o` — **red** when `faelligkeitsDatum < now` |
  | `Bezahlt` | `fa-check-circle-o` |
  | `Storniert` | `fa-times-circle-o` |

- **Status labels** (tooltip/title): Erstellt, Verschickt, MahnungVerschickt, Bezahlt, Storniert
  (translated).
- Detail positions sorted by `sort`; each shows `#sort beschrieb`, amount, type link
  (Abo/ZusatzAbo → scroll to `#/abo{id}`), `Anzahl Lieferungen`.
- Payment info formatting: IBAN via iban grouping; `teilnehmerNummer` (9 digits) →
  `XX-YYYYYY-Z` with the middle group's leading zeros stripped (empty string if length ≠ 9).
- Reminder PDFs: iterate `mahnungFileStoreIds`, skip empty strings.

## 7.7 Work assignments (Arbeitseinsätze)

- **Grouping:** group API rows by `arbeitsangebotId`; the current user's row provides the
  editable data; others provide `coworkers` contacts (respecting the offer-level visibility
  toggle in the UI, not per-person permission).
- **Cancellation deadline (binding):** quit and edit are allowed only if `zeitBis ≥ tomorrow`;
  compute limit as `today + 1 day`. Disabled buttons carry the tooltip
  *"Sie können diese Zuordnung nicht entfernen, da sie zu nahe am Ausführungsdatum liegt"*.
- **Cancelled offers** (`arbeitsangebotStatus === 'Abgesagt'`): title not clickable; remark
  column shows ✕ + "Abgesagt" + the (cancelled) bemerkungen; no edit/quit actions.
- **Contact permission semantics:** during sign-up the user's current `contactPermission` is the
  default; the checkbox explanation text explains that name+email become visible to co-workers
  on the same shift. Changing it in edit mode updates the registration via POST.
- Live updates: work-assignment WS events (own personId) reload the list and refresh the
  opportunities section (participating state).
- Incremental display: 10 initially, "earlier assignments" reveals all (legacy sets max to
  MAX_SAFE_INTEGER) — *normalise* to "show all".

## 7.8 Work opportunities (Arbeitsangebote)

- **Vacancies:** available iff `anzahlPersonen − anzahlEingeschriebene > 0`. When
  `mehrPersonenOk`, no upper bound applies to the registrable person count (display "…+").
- **Max persons in modal:** sign-up default 1; cap = vacancies when `!mehrPersonenOk`;
  in edit mode cap = vacancies **plus own current registration** (recomputed from a fresh
  offer fetch).
- Table sorting: default `zeitVon` ascending with locale-sensitive comparison (strings compare
  with `localeCompare`; numbers/booleans numerically; undefined sorts first).
- Legacy quirk: `Number.MAX_ASFE_INTEGER` typo makes the modal's fallback cap `undefined` in
  sign-up mode when `mehrPersonenOk` — *normalise* (use a sane unbounded default).

## 7.9 Currency & number formatting

- `ooCurrency(value, showTag, currency?)`: format with **2 decimals**; if `showTag`, prefix/suffix
  the currency symbol of `currency` or (default) `projekt.waehrung`.
- **Symbol position:** *before* the number for languages `en_US`, `de_DE`, `fr_CH`, `de_CH`
  (e.g. `CHF 12.50`); *after* for all others (e.g. `12,50 €`).
- Unknown currency → default to the first enum entry (CHF).
- Displayed amounts always use this filter (invoices, prices, unit prices).

## 7.10 Date & time formatting (UI conventions)

| Context | Format |
|---------|--------|
| Dates in cards/tables (default) | locale date (legacy Angular default `medium`) — cards use explicit `dd.MM.yyyy` |
| Abo Laufzeit, invoice dates | `dd.MM.yyyy` |
| Absence list / picker entries | `EEE, dd.MM.yyyy` |
| Work times | `dd.MM.yyyy` + `@ HH:mm` (same-day: single date, `HH:mm - HH:mm`) |
| Fiscal-year dropdown | locale `L` (e.g. `01.01.2025`) |
| Relative time (2FA deadline) | moment `fromNow` |

## 7.11 Language & translation behaviour → see 08.

## 7.12 Session & navigation rules

- `/` always redirects to `/dashboard`.
- Anchor scrolling offset 50 px (fixed navbar); navigating to the same hash re-triggers scroll.
- On login pages the responsive sidebar state (`tgState`) is forced closed and restored after.
- `checkSize`: on load/resize, viewport ≥ 1200 px opens the (legacy) sidebar state — *normalise*
  (modern layouts typically don't need it).

## 7.13 Legacy quirks catalogue (summary)

| # | Location | Quirk | Action |
|---|----------|-------|--------|
| 1 | `GeschaeftsjahrUtil.key` | `getFullYear` not invoked | normalise |
| 2 | participate controller | `MAX_ASFE_INTEGER` typo | normalise |
| 3 | absence create | discarded local filter result | normalise (WS-driven) |
| 4 | work list WS handlers | push/splice then full reload anyway | normalise (just reload) |
| 5 | `oo-error-overlay` / `oo-compare-to` | directives live in openolitor-core, missing from this repo copy (silently non-functional) | **implement both** (10 §10.4) |
| 6 | exportODS hooks | unused | drop |
| 7 | login `en` vs `en_US` language codes | highlight mismatch for English menu entry | normalise (single code set) |
| 8 | `lieferplaningId` spelling | API field name | **preserve** (backend contract) |
| 9 | work section "coworkers" shows name+email of others | relies on backend respecting permissions | preserve behaviour; backend decides visibility |
| 10 | invoice detail loads on every expand | re-fetch each toggle | normalise (cache) |
