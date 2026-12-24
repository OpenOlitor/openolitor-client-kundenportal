# 01 — Product Overview

## What is the Kundenportal?

The **OpenOlitor Kundenportal** is the self-service web portal for **members (Konsumenten /
Kunden)** of a **CSA initiative** (Community Supported Agriculture, in German: "Solawi").
OpenOlitor itself is the open-source administration platform for such initiatives; this portal
is the member-facing front end that reads from (and writes a few things back to) the same
OpenOlitor backend.

Members use the portal to:

1. **See their subscriptions (Abos)** — what they are subscribed to, from which depot, on which
   delivery day, for which price and period — and the **contents of their baskets (Körbe)**
   (current and past deliveries, planned basket contents).
2. **Register absences (Abwesenheiten)** for upcoming deliveries — within a yearly quota.
3. **See their invoices (Rechnungen)**, download invoice PDFs and payment reminders (Mahnungen),
   and copy payment reference numbers (ESR / Referenznummer).
4. **Sign up for voluntary work (Arbeitseinsätze)** — CSA initiatives depend on member labour.
   Members browse **work opportunities (Arbeitsangebote)**, commit themselves (including number
   of persons and remarks), see who else signed up, and can edit or cancel their registration
   (with a deadline).
5. **Manage their account**: change password, configure two-factor authentication
   (OTP app or e-mail code), reset forgotten passwords, activate an invited account.

The portal is **multi-tenant-friendly**: each OpenOlitor instance (initiative) is its own
deployment pointing at its own API base URL (e.g. `…/api-csa1/`) and gets its own branding
(logo + custom CSS served by the backend).

## Users and roles

| Role | Meaning in this portal |
|------|------------------------|
| `Guest` | Not logged in. Can reach login/password-reset/activation pages and one **public page**: the latest completed delivery plans (`/open/lastlieferplanungen`). |
| `Kunde` | A member / consumer. Full access to the portal (dashboard and all sections). |
| `Administrator` | Also allowed by the route guards (the admin portal itself is a separate application), but the Kundenportal UI has no admin-specific features. |

Roles are returned by the backend on the user object (`rolle`); the portal checks them per route.

## Feature map

```
Kundenportal
├── Public area (no login)
│   ├── Login (+ 2FA: OTP with QR code / e-mail code, 10-min countdown)
│   ├── Forgot password (request reset mail)
│   ├── Activate account (set password via invite token)
│   └── Last completed delivery plans (Lieferplanungen) — read-only showcase
└── Member area (login required)
    ├── Dashboard (single page, anchor-navigated sections)
    │   ├── Deine Abos — subscription cards
    │   │   ├── Absences (Abwesenheiten) per subscription — list / add / remove, yearly quota
    │   │   └── Basket contents (Korbinhalt) per subscription — current + archived baskets
    │   ├── Deine Rechnungen — invoice table, PDF downloads, payment info
    │   ├── Deine Arbeitseinsätze — booked work shifts, coworker contacts, edit/cancel
    │   └── Wo ist Mitarbeit möglich? — work opportunities, sign-up modal
    ├── Login settings (/login_settings)
    │   ├── Change password (modal, optional 2FA confirmation)
    │   ├── Two-factor settings (enable, type switch)
    │   └── Reset OTP secret (modal, two-step with QR code)
    └── Header utilities
        ├── Member message bell (HTML message from project)
        ├── Contact-permission toggle (share own contact data with co-workers)
        └── Language menu (9 variants)
```

## Domain glossary

| Term | Explanation |
|------|-------------|
| **Projekt** | The CSA initiative itself — branding, currency, language, fiscal-year definition, feature flags, member messages. One project per portal instance. |
| **Kunde / Person** | The logged-in member. A Kunde has a `kundeId`; a Person has `personId` (the user account is a Person). |
| **Abo** | One subscription of the member: an *AboTyp* delivered via a *Vertrieb* to a *Depot* (optionally on a *Tour*), with start/end dates and a price. |
| **AboTyp** | Subscription type (e.g. "Gemüse-Kleiner Korb"): description, delivery rhythm, base price, absence quota (`anzahlAbwesenheiten`), colour code. |
| **Zusatzabo** | Additional subscription attached to a main Abo (e.g. eggs, flowers); delivered together with it. |
| **Vertrieb** | Distribution/delivery event definition: description, delivery day (`liefertag`), colour. |
| **Depot** | Pick-up location. |
| **Tour** | Delivery route (optional, informational here). |
| **Lieferung** | One concrete delivery (one date) of a Vertrieb for an Abo — "Korb" (basket). Contains *Lieferpositionen*. |
| **Lieferplanung** | The (planned) contents of deliveries; remarks (`bemerkungen`, HTML) and per-AboTyp baskets. The public page shows completed ones. |
| **Lieferposition** | One product line in a basket: product description, quantity, unit, unit price, producer short-code. |
| **Liefereinheit** | Delivery unit enum: Stück, Bund, Gramm, Kilogramm, Liter, Portion. |
| **Abwesenheit** | A registered absence for one delivery date of an Abo. Counts against a per-fiscal-year quota. |
| **Arbeitsangebot** | A work opportunity: title, description, location, time range, required persons, categories, status (incl. `Abgesagt` = cancelled). |
| **Arbeitseinsatz** | A member's registration for a work opportunity: number of persons, remarks, contact permission, status. |
| **Rechnung** | Invoice: date, due date, title, amount, status, reference number, ESR number, file store ID (PDF), reminder file IDs. |
| **Mahnung** | Payment reminder attached to an invoice (own PDF). |
| **ESR / Referenznummer** | Swiss payment slip reference numbers shown for copying. |
| **Geschäftsjahr** | Fiscal year, defined per project by start month/day (not necessarily calendar year). Used to group absence quotas and to filter work lists. |
| **Kontodaten** | Project payment account: IBAN and participant number (`teilnehmerNummer`) shown to members for deposits. |
| **contactPermission** | Person-level flag: whether the member's name/e-mail may be shown to co-workers on the same shift. |

## Non-goals

- No administration functionality (creating Abos, editing products, managing members…) — that
  is the separate **openolitor-client-admin** application.
- No payment execution — members only see invoices and payment references.
- No shop / ordering — subscription changes are handled by the administration (or the admin
  portal), not by members here.
