# 09 — UX, Layout & Responsive Behaviour

## 9.1 Design language (legacy reference)

- **Framework look:** Bootstrap 3 with the **"Cosmo"** theme (flat, blue accent) +
  Font Awesome 4 icons + Droid Sans font.
- **Branding:** brownish background (`rgb(175,100,22)`), dark-red navbar (`#651f1f`) — but both
  are **overridable per project** through the injected custom CSS (02 §2.2), so the
  re-implementation must treat all colours as themable. Panel header colours can also come from
  data (`abotyp.farbCode`).
- Custom stylesheet: `styles/main.scss` (≈780 lines) — layout helpers, section ordering,
  invalid-input styling, detail-row styling, print-unfriendly tooltips etc. Not binding;
  binding is the *behaviour* described below.

## 9.2 Application shell

```
┌────────────────────────────────────────────────────────────┐
│ navbar (fixed, dark)  [logo] Portal: {bezeichnung}  🔔 ☰ 👤│
├────────────────────────────────────────────────────────────┤
│ [connection banner — conditional]                          │
│                                                            │
│   container                                                │
│   ┌──────────────────────────────────────────────────┐    │
│   │ routed view (dashboard = 4 stacked sections)     │    │
│   └──────────────────────────────────────────────────┘    │
│                                                            │
├────────────────────────────────────────────────────────────┤
│ footer: openolitor.org · ℹ version tooltip · 📶 status    │
└────────────────────────────────────────────────────────────┘
```

- Content max width: Bootstrap `.container` (responsive fixed widths).
- Section order on the dashboard is fixed (Abos → Rechnungen → Arbeitseinsätze → Arbeitsangebote)
  and implemented with CSS `order` in legacy — replicate the visual order.
- Anchor navigation with ~50 px offset for the fixed navbar.

## 9.3 Responsive behaviour (binding)

Legacy breakpoints (Bootstrap 3: xs <768, sm ≥768, md ≥992, lg ≥1200):

| Element | Behaviour |
|---------|-----------|
| Navbar centre text | hidden below md (`visible-md/lg`) |
| Abos grid | 2 columns ≥ md (`col-md-6`), stacked below |
| Invoice table | **two separate tables**: desktop table `hidden-xs/sm`; mobile table `hidden-md/lg` with reduced columns (no expand/detail row, no reference/ESR columns, "Abo" link column instead) |
| Absence table/filter | `col-md-8` table / `col-md-4` add-control; filter stacks (`col-sm-6`) |
| Work tables | full width, columns compress on small screens (horizontal scroll acceptable) |
| Last-delivery-plans | 2 columns ≥ md (`col-md-6`), stacked below |
| (Legacy sidebar) | `tgState` opened at ≥1200 px viewport; forced closed on login pages — no visual sidebar in the Kundenportal; *normalise/drop* in re-implementation |
| Extra breakpoint | `max-width: 940px` tweaks (legacy main.scss) |

**Re-implementation guidance:** a single responsive table (card list on small screens) may
replace the dual-table approach **if** the mobile column set from 3.7 is preserved.
Mobile-first is explicitly desired ("responsive, if possible better than now").

## 9.4 Interaction patterns

- **Tooltips (uib-tooltip):** info icons next to section titles (invoice-status note, work
  offer description, absence quota, copy-button hints, version info). Some open on
  *outside click* (member message bell), most on hover with close delays.
- **Collapsibles/accordions:** basket archive (bootstrap collapse), work offer contacts,
  delivery-plan panels.
- **Modals (ui-bootstrap):** participate/edit work assignment, change password, reset OTP,
  2FA code entry, generic Ok/Abort dialog (welcome message). Modals stack a loading state
  (spinner) for async content.
- **Buttons with spinner replacement:** invoice/reminder download icons, absence deletion,
  2FA forms — while in-flight, the icon becomes a spinning indicator (`fa-circle-o-notch fa-spin`).
- **Switches (bootstrap-switch):** 2FA enable, absence pendente/alle toggle — small on/off
  switches with translated labels (Ja/Nein, pendente/alle).
- **Clipboard buttons:** reference number and ESR number (ngclipboard) with explanatory tooltips.
- **QR code:** 200 px, OTP enrolment.
- **Password strength meter:** bootstrap progress bar under the new-password fields.
- **Dropdowns:** custom `oo-dropdown` (two styles: navbar-ish and button-style) — supports
  placeholder, disabled, required (red border when empty: `oo-invalid`), display-function
  labels, deep-path property binding. Used for 2FA type and fiscal-year filter.

## 9.5 Loading & empty states (binding)

| Situation | UI |
|-----------|----|
| App booting (config not ready) | jumbotron *"Wir sind gleich bereit…"* |
| Basket contents not yet loaded | *"Es wurden noch keine Körbe dieses Typs geplant oder geliefert."* (after load; while loading, panels simply absent) |
| No invoices | *"Es liegen noch keine Rechnungen vor."* |
| No work registrations | *"Du hast dich in keine Arbeitseinsaetze eingeschrieben."* |
| No work opportunities | *"Keine Arbeitsangebote."* |
| Filters exclude everything | *"Keine arbeitsangeboten mit angewandten Filtern"* |
| No completed delivery plans (public page) | *"Es wurden noch keine Lieferplanungen abgeschlossen."* |
| Invoice details loading | *"Details werden geladen..."* |
| Async actions | inline spinner replacing the triggering icon |
| Backend unreachable >10 s | red connection banner (03 §3.1.2) |

## 9.6 Visual details worth preserving

- Subscription cards: badge chips for Zusatzabos and work categories; small id next to the
  type name; label/value rows with 4/8 column split (stacked on small screens).
- Invoice status icons get red colouring for overdue open invoices (07 §7.6).
- Delivery-plan panel headers tinted with `abotyp.farbCode` (data-driven colour).
- "Show more / earlier" panels styled as extra panel-headers (clickable).
- Absence quota tooltip lists per-year counts — helpful microcopy worth keeping.
- The *Weiterlesen …* (read more) pattern for long HTML remarks.

## 9.7 Accessibility notes (legacy baseline)

- Dropdowns/panels carry `aria-haspopup`, `aria-expanded`, `role="button"/"menu"` attributes;
  collapse targets reference ids properly (`aria-controls`, `aria-labelledby`).
- Icon-only buttons rely on tooltips (`title`) — re-implementation should add real
  `aria-label`s.
- Keep focus behaviour: 2FA code fields auto-focus; modals trap focus (ui-bootstrap default).
- Colour-only status signals (invoice icons) always carry a `title` with the status label.

## 9.8 Analytics

- Optional Piwik/Matomo integration (`sendStats`), legacy targets `stats.openolitor.ch`
  (site id 32). Keep the feature flag; make the tracker URL configurable alongside.
