import { describe, expect, it } from 'vitest'
import { DEFAULT_PACKAGE_MULTIPLIERS, PACKAGE_TIERS } from './constants'
import { computePackages, normalizePackageMultiplier } from './packages'
import { packageConfigsSchema } from './schema'
import type { PackageConfig, PackageTier } from './types'

const configs = (multipliers: Record<PackageTier, number> = DEFAULT_PACKAGE_MULTIPLIERS): PackageConfig[] =>
  PACKAGE_TIERS.map((tier) => ({ tier, multiplier: multipliers[tier], deliverables: [`Entregable ${tier}`] }))

describe('computePackages', () => {
  it('aplica 0.75 / 1.0 / 1.5 sobre el precio sugerido', () => {
    expect(computePackages(3007, 1680, configs()).map((p) => p.price)).toEqual([2255, 3007, 4511])
  })

  it('el Recomendado con ×1.0 es exactamente el precio sugerido', () => {
    expect(computePackages(1234, 0, configs())[1].price).toBe(1234)
  })

  it('usa multiplicadores configurados', () => {
    const custom = computePackages(1000, 0, configs({ basic: 0.5, recommended: 1.2, premium: 2 }))
    expect(custom.map((p) => p.price)).toEqual([500, 1200, 2000])
  })

  it('marca los paquetes que quedan por debajo del piso', () => {
    // 3007 × 0.75 = 2255 ≥ 1680; con piso 2500 el Básico queda debajo
    expect(computePackages(3007, 1680, configs()).map((p) => p.belowFloor)).toEqual([false, false, false])
    expect(computePackages(3007, 2500, configs()).map((p) => p.belowFloor)).toEqual([true, false, false])
  })

  it('limpia entregables vacíos y espacios', () => {
    const [basic] = computePackages(1000, 0, [
      { tier: 'basic', multiplier: 1, deliverables: ['  Diseño  ', '', '   ', 'Código'] },
    ])
    expect(basic.deliverables).toEqual(['Diseño', 'Código'])
  })

  it('no modifica la configuración recibida', () => {
    const input = configs()
    const copy = structuredClone(input)
    computePackages(1000, 0, input)
    expect(input).toEqual(copy)
  })
})

describe('normalizePackageMultiplier', () => {
  it('limita a [0.25, 5]', () => {
    expect(normalizePackageMultiplier('basic', 0)).toBe(0.25)
    expect(normalizePackageMultiplier('premium', 99)).toBe(5)
    expect(normalizePackageMultiplier('premium', 1.8)).toBe(1.8)
  })

  it('vuelve al valor por defecto del nivel con NaN o Infinity', () => {
    expect(normalizePackageMultiplier('basic', NaN)).toBe(0.75)
    expect(normalizePackageMultiplier('premium', Infinity)).toBe(1.5)
  })

  it('computePackages nunca devuelve NaN aunque llegue un multiplicador inválido', () => {
    const broken = configs()
    broken[0] = { ...broken[0], multiplier: NaN }
    expect(computePackages(1000, 0, broken)[0].price).toBe(750)
  })
})

describe('packageConfigsSchema', () => {
  it('acepta los tres niveles en orden', () => {
    expect(packageConfigsSchema.safeParse(configs()).success).toBe(true)
  })

  it('rechaza orden incorrecto, niveles faltantes o multiplicadores fuera de rango', () => {
    expect(packageConfigsSchema.safeParse([...configs()].reverse()).success).toBe(false)
    expect(packageConfigsSchema.safeParse(configs().slice(0, 2)).success).toBe(false)
    const bad = configs()
    bad[2] = { ...bad[2], multiplier: 10 }
    expect(packageConfigsSchema.safeParse(bad).success).toBe(false)
  })

  it('rechaza más de 20 entregables', () => {
    const many = configs()
    many[0] = { ...many[0], deliverables: Array.from({ length: 21 }, (_, i) => `E${i}`) }
    expect(packageConfigsSchema.safeParse(many).success).toBe(false)
  })
})
