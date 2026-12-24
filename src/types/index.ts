export type Rolle = 'Guest' | 'Administrator' | 'Kunde'
export type SecondFactorType = 'otp' | 'email'
export type Waehrung = 'CHF' | 'EUR' | 'USD' | 'GBP' | 'CAD'
export type RechnungsStatus = 'Erstellt' | 'Verschickt' | 'MahnungVerschickt' | 'Bezahlt' | 'Storniert'
export type ArbeitsangebotStatus = string

export type Liefereinheit = 'STUECK' | 'BUND' | 'GRAMM' | 'KILOGRAMM' | 'LITER' | 'PORTION'

export interface Config {
  API_URL: string
  API_WS_URL: string
  ENV: 'dev' | 'test' | 'prod'
  version: string
  sendStats: boolean
}

declare global {
  function getConfig(): Config
  const __BUILD_NR__: string
}

export interface Person {
  id: number
  email: string
  vorname: string
  name: string
  rolle: Rolle
  kundeId?: number
  contactPermission?: boolean
  secondFactorType?: SecondFactorType
}

export interface Projekt {
  id: number
  bezeichnung: string
  waehrung: Waehrung
  sprache: string
  geschaeftsjahrMonat: number
  geschaeftsjahrTag: number
  preiseSichtbar: boolean
  welcomeMessage1?: string
  welcomeMessage2?: string
  messageForMembers?: string
  maintenanceMode?: boolean
  twoFactorAuthentication?: Record<string, boolean>
  defaultSecondFactorType?: SecondFactorType
}

export interface ServerInfo {
  version: string
  buildNr: string
}

export interface Abo {
  id: number
  abotypId: number
  vertriebId: number
  kundeId: number
  abotypName: string
  abotyp: {
    beschreibung?: string
    lieferrhythmus?: string
    preis?: number
    anzahlAbwesenheiten?: number
  }
  vertrieb: {
    beschrieb?: string
    liefertag?: string
  }
  depotName?: string
  tourName?: string
  start: Date
  ende?: Date
  price?: number | null
  zusatzAbotypNames?: string[]
  anzahlAbwesenheiten: { key: string; value: number }[]
  abwesenheiten: Abwesenheit[]
  lieferdaten: Lieferdatum[]
}

export interface Abwesenheit {
  id: number
  datum: Date
  lieferungId: number
  aboId: number
  kundeId: number
}

export interface Lieferdatum {
  id: number
  datum: Date
  lieferplaningId?: number
}

export interface Lieferung {
  id: number
  datum: Date
  abotypId?: number
  vertriebId?: number
  abotyp?: { farbCode?: string }
  abotypBeschrieb?: string
  lieferplanungBemerkungen?: string
  lieferpositionen: Lieferposition[]
}

export interface Lieferposition {
  produktBeschrieb: string
  menge: number
  einheit: Liefereinheit
  preisEinheit: number
  produzentKurzzeichen: string
}

export interface Rechnung {
  id: number
  rechnungsDatum: Date
  faelligkeitsDatum: Date
  titel: string
  betrag: number
  status: RechnungsStatus
  referenzNummer: string
  esrNummer: string
  fileStoreId?: number
  mahnungFileStoreIds?: (number | string)[]
  aboId?: number
  rechnungsPositionen?: RechnungsPosition[]
}

export interface RechnungsPosition {
  sort?: number
  beschrieb: string
  betrag: number
  typ: 'Abo' | 'ZusatzAbo' | string
  abo?: { id: number }
  anzahlLieferungen?: number
}

export interface KontoDaten {
  iban?: string
  teilnehmerNummer?: string
}

export interface Arbeitsangebot {
  id: number
  titel: string
  bezeichnung?: string
  ort: string
  zeitVon: Date
  zeitBis: Date
  anzahlPersonen: number
  anzahlEingeschriebene: number
  mehrPersonenOk: boolean
  arbeitskategorien: string[]
  status: ArbeitsangebotStatus
}

export interface Arbeitseinsatz {
  id: number
  arbeitsangebotId: number
  personId: number
  personName: string
  email: string
  kundeId: number
  anzahlPersonen: number
  bemerkungen?: string
  contactPermission: boolean
  zeitVon: Date
  zeitBis: Date
  arbeitsangebotTitel: string
  arbeitsangebotStatus: ArbeitsangebotStatus
  arbeitsangebot?: { anzahlEingeschriebene: number }
}

export interface Lieferplanung {
  id: number
  bemerkungen?: string
  lieferungen: {
    id: number
    datum: Date
    abotypBeschrieb: string
    abotyp: { farbCode?: string }
    lieferpositionen: Lieferposition[]
  }[]
}

export interface GeschaeftsjahrStart {
  jahr: number | string
  monat: number
  tag?: number
}

export interface LoginResponseOk {
  token: string
  person: Person
}

export interface LoginResponse2FA {
  status: 'SecondFactorRequired'
  secondFactorType: SecondFactorType
  person: Person
  token: string
  otpSecret?: string
}

export type LoginResponse = LoginResponseOk | LoginResponse2FA

export interface WsEvent {
  type: string
  entity?: string
  data?: unknown
}

export type WsCommand =
  | { type: 'HelloServer'; client: string }
  | { type: 'ClientPing'; time: number }
  | { type: 'Login'; token: string }
  | { type: 'Logout' }

export interface AlertItem {
  id: string
  type: 'error' | 'lighterror' | 'info' | 'warning'
  msg: string
  details?: string[]
}

export type Zeitraum = 'D' | 'd' | 'w' | 'M' | 'V'
