import { TARIFF_OPTIONS } from '../data/tariffs'
import type { GameState } from '../state'
import type { MobileState, MobileTariff, MobileTariffSpec } from './types'

export type TariffError =
  'nameEmpty' | 'nameTooLong' | 'priceInvalid' | 'tooMany' | 'notFound' | 'hasCustomers'

/** Prüft einen Tarif-Entwurf. Leere Liste = in Ordnung. */
export function validateTariff(spec: MobileTariffSpec): TariffError[] {
  const errors: TariffError[] = []
  const name = spec.name.trim()
  if (name.length === 0) errors.push('nameEmpty')
  if (name.length > TARIFF_OPTIONS.maxNameLength) errors.push('nameTooLong')
  if (!Number.isFinite(spec.price) || spec.price < 0 || spec.price > TARIFF_OPTIONS.maxPrice)
    errors.push('priceInvalid')
  return errors
}

/** Bereinigt einen Entwurf (Name trimmen, Preis auf Cent runden, Prepaid ohne Laufzeit). */
function normalize(spec: MobileTariffSpec): MobileTariffSpec {
  return {
    ...spec,
    name: spec.name.trim(),
    price: Math.round(spec.price * 100) / 100,
    termMonths: spec.kind === 'prepaid' ? 1 : spec.termMonths,
  }
}

export type TariffResult = { ok: true; state: GameState; id: number } | { ok: false; errors: TariffError[] }

function withMobile(state: GameState, mobile: MobileState): GameState {
  return { ...state, mobile }
}

export function activeTariffs(mobile: MobileState): MobileTariff[] {
  return mobile.tariffs.filter((t) => t.status === 'active')
}

export function createTariff(state: GameState, spec: MobileTariffSpec): TariffResult {
  const errors = validateTariff(spec)
  if (activeTariffs(state.mobile).length >= TARIFF_OPTIONS.maxActive) errors.push('tooMany')
  if (errors.length) return { ok: false, errors }
  const id = state.mobile.nextTariffId
  const tariff: MobileTariff = { ...normalize(spec), id, status: 'active' }
  return {
    ok: true,
    id,
    state: withMobile(state, {
      ...state.mobile,
      nextTariffId: id + 1,
      tariffs: [...state.mobile.tariffs, tariff],
    }),
  }
}

/** Ändert einen Tarif. Gilt sofort auch für Bestandskunden (sie können bei Preiserhöhung kündigen). */
export function updateTariff(state: GameState, id: number, spec: MobileTariffSpec): TariffResult {
  const errors = validateTariff(spec)
  if (!state.mobile.tariffs.some((t) => t.id === id)) errors.push('notFound')
  if (errors.length) return { ok: false, errors }
  return {
    ok: true,
    id,
    state: withMobile(state, {
      ...state.mobile,
      tariffs: state.mobile.tariffs.map((t) => (t.id === id ? { ...t, ...normalize(spec) } : t)),
    }),
  }
}

/** Stellt einen Tarif ein (keine Neukunden mehr) oder nimmt ihn wieder ins Angebot. */
export function setTariffStatus(state: GameState, id: number, status: MobileTariff['status']): TariffResult {
  const tariff = state.mobile.tariffs.find((t) => t.id === id)
  if (!tariff) return { ok: false, errors: ['notFound'] }
  if (
    status === 'active' &&
    tariff.status !== 'active' &&
    activeTariffs(state.mobile).length >= TARIFF_OPTIONS.maxActive
  ) {
    return { ok: false, errors: ['tooMany'] }
  }
  return {
    ok: true,
    id,
    state: withMobile(state, {
      ...state.mobile,
      tariffs: state.mobile.tariffs.map((t) => (t.id === id ? { ...t, status } : t)),
    }),
  }
}

export function tariffCustomers(mobile: MobileState, tariffId: number): number {
  let n = 0
  for (const perTariff of Object.values(mobile.customers)) n += perTariff[tariffId] ?? 0
  return n
}

/** Löscht einen eingestellten Tarif ohne Kunden. */
export function deleteTariff(state: GameState, id: number): TariffResult {
  const tariff = state.mobile.tariffs.find((t) => t.id === id)
  if (!tariff) return { ok: false, errors: ['notFound'] }
  if (tariffCustomers(state.mobile, id) > 0) return { ok: false, errors: ['hasCustomers'] }
  return {
    ok: true,
    id,
    state: withMobile(state, { ...state.mobile, tariffs: state.mobile.tariffs.filter((t) => t.id !== id) }),
  }
}
