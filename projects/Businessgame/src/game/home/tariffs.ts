import { HOME_TARIFF_OPTIONS } from '../data/home'
import { tariffTotal } from '../customers/types'
import type { TariffError, TariffResult } from '../mobile/tariffs'
import type { GameState } from '../state'
import type { HomeState, HomeTariff, HomeTariffSpec } from './types'

const O = HOME_TARIFF_OPTIONS
const money = (x: number, max: number) => Number.isFinite(x) && x >= 0 && x <= max
const cents = (x: number) => Math.round(x * 100) / 100

export type HomeTariffError = TariffError | 'feeInvalid' | 'speedInvalid'
export type HomeTariffResult = TariffResult | { ok: false; errors: HomeTariffError[] }

/** Prüft einen Heiminternet-Tarif-Entwurf. Leere Liste = in Ordnung. */
export function validateHomeTariff(spec: HomeTariffSpec): HomeTariffError[] {
  const errors: HomeTariffError[] = []
  const name = spec.name.trim()
  if (name.length === 0) errors.push('nameEmpty')
  if (name.length > O.maxNameLength) errors.push('nameTooLong')
  if (!money(spec.price, O.maxPrice)) errors.push('priceInvalid')
  if (!money(spec.setupFee, O.maxSetupFee) || !money(spec.routerFee, O.maxRouterFee))
    errors.push('feeInvalid')
  if (!money(spec.comboDiscount, O.maxComboDiscount)) errors.push('feeInvalid')
  if (!(O.speedsMbit as readonly number[]).includes(spec.speedMbit)) errors.push('speedInvalid')
  return [...new Set(errors)]
}

function normalize(spec: HomeTariffSpec): HomeTariffSpec {
  return {
    ...spec,
    name: spec.name.trim(),
    price: cents(spec.price),
    setupFee: cents(spec.setupFee),
    routerFee: cents(spec.routerFee),
    comboDiscount: cents(spec.comboDiscount),
  }
}

const withHome = (state: GameState, home: HomeState): GameState => ({ ...state, home })

export function activeHomeTariffs(home: HomeState): HomeTariff[] {
  return home.tariffs.filter((t) => t.status === 'active')
}

export function homeTariffCustomers(home: HomeState, tariffId: number): number {
  return tariffTotal(home.customers, tariffId)
}

export function createHomeTariff(state: GameState, spec: HomeTariffSpec): HomeTariffResult {
  const errors = validateHomeTariff(spec)
  if (activeHomeTariffs(state.home).length >= O.maxActive) errors.push('tooMany')
  if (errors.length) return { ok: false, errors }
  const id = state.home.nextTariffId
  const tariff: HomeTariff = { ...normalize(spec), id, status: 'active' }
  return {
    ok: true,
    id,
    state: withHome(state, { ...state.home, nextTariffId: id + 1, tariffs: [...state.home.tariffs, tariff] }),
  }
}

/** Ändert einen Tarif. Gilt sofort auch für Bestandskunden. */
export function updateHomeTariff(state: GameState, id: number, spec: HomeTariffSpec): HomeTariffResult {
  const errors = validateHomeTariff(spec)
  if (!state.home.tariffs.some((t) => t.id === id)) errors.push('notFound')
  if (errors.length) return { ok: false, errors }
  return {
    ok: true,
    id,
    state: withHome(state, {
      ...state.home,
      tariffs: state.home.tariffs.map((t) => (t.id === id ? { ...t, ...normalize(spec) } : t)),
    }),
  }
}

export function setHomeTariffStatus(
  state: GameState,
  id: number,
  status: HomeTariff['status'],
): HomeTariffResult {
  const tariff = state.home.tariffs.find((t) => t.id === id)
  if (!tariff) return { ok: false, errors: ['notFound'] }
  if (
    status === 'active' &&
    tariff.status !== 'active' &&
    activeHomeTariffs(state.home).length >= O.maxActive
  ) {
    return { ok: false, errors: ['tooMany'] }
  }
  return {
    ok: true,
    id,
    state: withHome(state, {
      ...state.home,
      tariffs: state.home.tariffs.map((t) => (t.id === id ? { ...t, status } : t)),
    }),
  }
}

export function deleteHomeTariff(state: GameState, id: number): HomeTariffResult {
  if (!state.home.tariffs.some((t) => t.id === id)) return { ok: false, errors: ['notFound'] }
  if (homeTariffCustomers(state.home, id) > 0) return { ok: false, errors: ['hasCustomers'] }
  return {
    ok: true,
    id,
    state: withHome(state, { ...state.home, tariffs: state.home.tariffs.filter((t) => t.id !== id) }),
  }
}
