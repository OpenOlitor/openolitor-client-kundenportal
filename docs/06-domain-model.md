# 06 — Domain Model

Shapes of the data as delivered by the API (after ISO-date conversion). Optional fields marked
`?`. Ids are integers in practice. **This model is derived from actual usage in the UI** — the
backend may return more fields; unknown fields must not break rendering.

## Enums / constants

```ts
type Rolle = 'Guest' | 'Administrator' | 'Kunde';
type SecondFactorType = 'otp' | 'email';

// LIEFEREINHEIT — unit short labels are translated keys
type Liefereinheit = 'STUECK' | 'BUND' | 'GRAMM' | 'KILOGRAMM' | 'LITER' | 'PORTION';
// short: St. | Bu. | gr | kg | l | Por.

type Waehrung = 'CHF' | 'EUR' | 'USD' | 'GBP' | 'CAD';
// symbol: CHF 'CHF', EUR '€', USD '$', GBP '£', CAD '$'

// Rechnung/Arbeitsangebot status
type RechnungsStatus = 'Erstellt' | 'Verschickt' | 'MahnungVerschickt' | 'Bezahlt' | 'Storniert';
type ArbeitsangebotStatus = string; // observed: incl. 'Abgesagt' (cancelled); open set

// Period filter (client-side)
type Zeitraum = 'D' | 'd' | 'w' | 'M' | 'V';
// D = Ab Heute, d = Nur Heute, w = Diese Woche, M = Diesen Monat, V = Vergangene
```

## Projekt

```ts
interface Projekt {
  id: number;
  bezeichnung: string;                    // shown in navbar
  waehrung: Waehrung;                      // default currency for prices
  sprache: string;                        // e.g. 'de_CH' — default UI language
  geschaeftsjahrMonat: number;            // 1-based month of fiscal-year start
  geschaeftsjahrTag: number;              // day of fiscal-year start
  preiseSichtbar: boolean;                // show prices in basket/product tables
  welcomeMessage1?: string;               // HTML, login-page banner
  welcomeMessage2?: string;               // HTML, dialog after login (once per session)
  messageForMembers?: string;             // HTML, bell tooltip
  maintenanceMode?: boolean;              // replaces login form with notice
  twoFactorAuthentication?: { [rolle: string]: boolean };  // role-forced 2FA
  defaultSecondFactorType?: SecondFactorType;
}

interface GeschaeftsjahrStart { jahr: number | string; monat: number; tag?: number; }
```

## Person / User

```ts
interface Person {
  id: number;
  email: string;
  vorname: string;
  name: string;
  rolle: Rolle;
  kundeId?: number;
  contactPermission?: boolean;            // share own contact with co-workers
  secondFactorType?: SecondFactorType;    // undefined = disabled
}
```

## Server info

```ts
interface ServerInfo { version: string; buildNr: string; }
```

## Abo

```ts
interface Abo {
  id: number;
  abotypId: number;
  vertriebId: number;
  kundeId: number;
  abotypName: string;
  abotyp: {
    beschreibung?: string;                // translated description
    lieferrhythmus?: string;              // translated rhythm label
    preis?: number;                       // fallback price
    anzahlAbwesenheiten?: number;         // absence quota per fiscal year
  };
  vertrieb: {
    beschrieb?: string;                   // translated
    liefertag?: string;                   // translated weekday
  };
  depotName?: string;
  tourName?: string;
  start: Date;
  ende?: Date;                            // undefined = open-ended (running)
  price?: number | null;                  // individual price, falls back to abotyp.preis
  zusatzAbotypNames?: string[];           // badge labels
  anzahlAbwesenheiten: { key: string; value: number }[];  // used absences per GJ
                                                          // key = "YYYY" or "M/YYYY"
  abwesenheiten: Abwesenheit[];           // hydrated list
  lieferdaten: Lieferdatum[];             // upcoming deliveries of this Abo
}

interface Lieferdatum {
  id: number;             // = lieferungId referenced by Abwesenheit
  datum: Date;
  lieferplaningId?: number; // NOTE: API field spelled with one 'n'; present ⇒ delivery planned
                            // (no longer open for absence changes)
}
```

## Abwesenheit

```ts
interface Abwesenheit {
  id: number;
  datum: Date;
  lieferungId: number;    // references Lieferdatum.id
  aboId: number;
  kundeId: number;
}
```

## Lieferung & position

```ts
interface Lieferung {
  id: number;
  datum: Date;
  abotypId?: number;        // present on main-Abo deliveries
  vertriebId?: number;
  abotyp?: { farbCode?: string; /* … */ };   // main-Abo deliveries only
  abotypBeschrieb?: string; // Zusatzabo deliveries carry this instead of abotyp
  lieferplanungBemerkungen?: string;         // HTML remarks (preview/expand)
  lieferpositionen: Lieferposition[];
}

interface Lieferposition {
  produktBeschrieb: string;
  menge: number;             // may be 0 → show base price
  einheit: Liefereinheit;
  preisEinheit: number;      // unit price
  produzentKurzzeichen: string;
}
```

## Rechnung

```ts
interface Rechnung {
  id: number;
  rechnungsDatum: Date;
  faelligkeitsDatum: Date;
  titel: string;
  betrag: number;
  status: RechnungsStatus;
  referenzNummer: string;
  esrNummer: string;
  fileStoreId?: number;            // invoice PDF present
  mahnungFileStoreIds?: (number | string)[];  // reminder PDFs (skip empty strings)
  aboId?: number;                  // mobile table link
  rechnungsPositionen?: RechnungsPosition[];  // only in the detail response
}

interface RechnungsPosition {
  sort?: number;
  beschrieb: string;
  betrag: number;
  typ: 'Abo' | 'ZusatzAbo' | string;
  abo?: { id: number };
  anzahlLieferungen?: number;
}
```

## Arbeitsangebot / Arbeitseinsatz

```ts
interface Arbeitsangebot {
  id: number;
  titel: string;
  bezeichnung?: string;            // HTML tooltip
  ort: string;
  zeitVon: Date;
  zeitBis: Date;
  anzahlPersonen: number;          // required/max persons
  anzahlEingeschriebene: number;   // already subscribed
  mehrPersonenOk: boolean;         // true ⇒ no upper bound display "…+"
  arbeitskategorien: string[];     // badge labels (skip '')
  status: ArbeitsangebotStatus;    // 'Abgesagt' ⇒ cancelled
}

interface Arbeitseinsatz {
  id: number;
  arbeitsangebotId: number;
  personId: number;
  personName: string;
  email: string;
  kundeId: number;
  anzahlPersonen: number;          // persons registered by THIS person
  bemerkungen?: string;            // HTML
  contactPermission: boolean;
  zeitVon: Date;                   // copied from the offer
  zeitBis: Date;
  arbeitsangebotTitel: string;
  arbeitsangebotStatus: ArbeitsangebotStatus;
  arbeitsangebot?: { anzahlEingeschriebene: number; /* … */ };
}
// API returns one row per person per offer; client groups by arbeitsangebotId.
```

## KontoDaten

```ts
interface KontoDaten {
  iban?: string;
  teilnehmerNummer?: string;       // 9 digits → display XX-YYYYYY-Z
}
```

## Lieferplanung (public page)

```ts
interface Lieferplanung {
  id: number;
  bemerkungen?: string;            // HTML
  lieferungen: {
    id: number;
    datum: Date;
    abotypBeschrieb: string;
    abotyp: { farbCode?: string };
    lieferpositionen: Lieferposition[];
  }[];
}
```

## WebSocket payloads

```ts
interface WsEvent {
  type: 'EntityCreated' | 'EntityModified' | 'EntityDeleted' | string;
  entity?: 'Abwesenheit' | 'Arbeitseinsatz' | 'Projekt' | string;
  data?: any;                      // entity snapshot
}

// Client → server
type WsCommand =
  | { type: 'HelloServer'; client: string }
  | { type: 'ClientPing'; time: number }
  | { type: 'Login'; token: string }
  | { type: 'Logout' };
```

## Auth payloads

```ts
interface LoginResponse2FA {
  status: 'SecondFactorRequired';
  secondFactorType: SecondFactorType;
  person: Person;
  token: string;                   // interim token
  otpSecret?: string;              // base32, when enrolment needed
}
interface LoginResponseOk { token: string; person: Person; }
interface StatusResponse { status: 'Ok' | 'SecondFactorRequired'; /* + 2FA fields */ }
```
