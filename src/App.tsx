import { useEffect, useMemo, useRef, useState } from 'react'
import { ArrowLeft, ArrowRight } from 'lucide-react'
import type { CalculatorState, ProjectType, ValueLevers } from './types'
import { RECOMMENDED_RISK_BUFFER, VALUE_SHARE_DEFAULT } from './pricing'
import { moneyFromState, priceFromState } from './utils/quote'
import { defaultPackages } from './data/packages'
import { DEFAULT_TAX_CONFIG } from './data/taxPresets'
import { BASE_CURRENCY, type CurrencyCode } from './currency/currencies'
import { BASE_EXCHANGE_RATE, createMoney, type ExchangeRate } from './currency/money'
import { MoneyContext } from './currency/MoneyContext'
import { useExchangeRates } from './currency/useExchangeRates'
import type { LoadedRates } from './currency/rates'
import { CurrencySelect } from './components/CurrencySelect'
import { saveQuote, getHistory, clearHistory, isLatestQuote } from './utils/storage'
import type { SavedQuote } from './utils/storage'
import { TopNav } from './components/TopNav'
import { ProgressBar } from './components/ProgressBar'
import { ProjectTypeSelector } from './components/ProjectTypeSelector'
import { HoursEstimator } from './components/HoursEstimator'
import { ValueLevers as ValueLeversComponent } from './components/ValueLevers'
import { PriceSummary } from './components/PriceSummary'
import { PppSection } from './components/PppSection'
import { DEFAULT_PPP_CONFIG } from './ppp/priceLevels'
import { usePriceLevels } from './ppp/usePriceLevels'

const INITIAL_STATE: CalculatorState = {
  projectType: null,
  estimatedHours: 0,
  riskBuffer: RECOMMENDED_RISK_BUFFER,
  valueLevers: {
    businessImpact: 3,
    urgency: 2,
    exclusivity: 3,
    strategicValue: 3,
  },
  clientValue: null,
  valueShare: VALUE_SHARE_DEFAULT,
  packages: defaultPackages(null),
  exchangeRate: BASE_EXCHANGE_RATE,
  tax: DEFAULT_TAX_CONFIG,
  ppp: DEFAULT_PPP_CONFIG,
}

/** Tipo de cambio actual para una moneda, o null si no está disponible. */
function currentRate(currency: CurrencyCode, rates: LoadedRates | null): ExchangeRate | null {
  if (currency === BASE_CURRENCY) return BASE_EXCHANGE_RATE
  const rate = rates?.snapshot.rates[currency]
  return rate === undefined ? null : { currency, rate, date: rates!.snapshot.date }
}

export default function App() {
  const [state, setState] = useState<CalculatorState>(INITIAL_STATE)
  const [currentStep, setCurrentStepRaw] = useState(0)
  const [history, setHistory] = useState<SavedQuote[]>(getHistory)
  const [showHistory, setShowHistory] = useState(false)
  const autoAdvanceTimer = useRef<ReturnType<typeof setTimeout>>(undefined)
  const rates = useExchangeRates()
  const priceLevels = usePriceLevels(state.ppp.enabled)

  const result = priceFromState(state)
  const money = useMemo(() => moneyFromState(state), [state])
  const completedSteps = Array.from({ length: currentStep }, (_, i) => i)

  useEffect(() => () => clearTimeout(autoAdvanceTimer.current), [])

  // Cualquier navegación manual cancela el avance automático pendiente.
  const setCurrentStep = (next: number | ((s: number) => number)) => {
    clearTimeout(autoAdvanceTimer.current)
    setCurrentStepRaw(next)
  }

  const canAdvance = () => {
    if (currentStep === 0) return state.projectType !== null
    if (currentStep === 1) return state.estimatedHours > 0
    return true
  }

  const handleSave = () => {
    if (result) setHistory(saveQuote(state, result.suggestedPrice))
  }

  const handleLoadQuote = (quote: SavedQuote) => {
    setState(quote.state)
    setCurrentStep(3)
    setShowHistory(false)
  }

  /**
   * Cambiar de moneda congela el tipo de cambio de ese momento en la
   * cotización. El valor para el cliente se convierte a la nueva moneda.
   */
  const handleCurrencyChange = (currency: CurrencyCode) => {
    const next = currentRate(currency, rates)
    if (!next) return
    setState((s) => ({
      ...s,
      exchangeRate: next,
      clientValue: s.clientValue === null ? null : Math.round((s.clientValue / s.exchangeRate.rate) * next.rate),
    }))
  }

  /**
   * Elegir país congela su nivel de precios en la cotización: primero el
   * dato incluido en la app y, si la API responde, el más reciente.
   */
  const handlePppCountryChange = async (country: string) => {
    const bundled = priceLevels.table?.levels[country]
    if (bundled) {
      setState((s) => ({ ...s, ppp: { ...s.ppp, country, priceLevel: bundled.level, year: bundled.year } }))
    }
    // load devuelve null si mientras tanto se eligió otro país.
    const loaded = await priceLevels.load(country)
    if (!loaded) return
    setState((s) => ({ ...s, ppp: { ...s.ppp, country, priceLevel: loaded.level, year: loaded.year } }))
  }

  /** Nueva cotización: conserva moneda, impuestos y país, con el tipo de cambio actual. */
  const reset = () => {
    setState((s) => ({
      ...INITIAL_STATE,
      exchangeRate: currentRate(s.exchangeRate.currency, rates) ?? s.exchangeRate,
      tax: s.tax,
      ppp: s.ppp,
    }))
    setCurrentStep(0)
  }

  return (
    <MoneyContext.Provider value={money}>
    <div className="min-h-screen bg-[#080808] flex flex-col">
      <TopNav
        actions={
          <CurrencySelect value={state.exchangeRate.currency} rates={rates} onChange={handleCurrencyChange} />
        }
        currentStep={currentStep}
        onStepClick={setCurrentStep}
        completedSteps={completedSteps}
      />

      <main className="flex-1 px-3 sm:px-6 py-6 sm:py-12">
        <div className="max-w-4xl mx-auto">

          {history.length > 0 && (
            <div className="flex justify-end mb-4">
              <button
                onClick={() => setShowHistory((v) => !v)}
                className="text-xs text-[#555] hover:text-[#999] transition-colors"
              >
                {showHistory ? 'cerrar historial' : `historial (${history.length})`}
              </button>
            </div>
          )}

          {showHistory && (
            <div className="bg-[#111] border border-[#222] rounded-lg p-4 mb-6">
              <div className="flex items-center justify-between mb-3">
                <span className="text-xs text-[#555] uppercase tracking-widest">Recientes</span>
                <button
                  onClick={() => { clearHistory(); setHistory([]); setShowHistory(false) }}
                  className="text-xs text-[#555] hover:text-red-400 transition-colors"
                >
                  borrar
                </button>
              </div>
              <div className="space-y-1">
                {history.map((quote) => (
                  <button
                    key={quote.id}
                    onClick={() => handleLoadQuote(quote)}
                    className="w-full text-left flex justify-between items-center px-2 py-2 rounded hover:bg-white/[0.03] transition-colors"
                  >
                    <div>
                      <div className="text-sm text-[#ccc]">{quote.projectName}</div>
                      <div className="text-xs text-[#444]">{quote.date}</div>
                    </div>
                    <div className="text-sm font-semibold text-white">
                      {createMoney(quote.state.exchangeRate).format(quote.suggestedPrice)}
                    </div>
                  </button>
                ))}
              </div>
            </div>
          )}

          <div
            className="rounded-xl p-4 sm:p-8"
            style={{
              background: '#141414',
              border: '1px solid rgba(255,255,255,0.1)',
              boxShadow: 'inset 0 1px 0 rgba(255,255,255,0.05), 0 20px 60px rgba(0,0,0,0.5)',
            }}
          >
            <ProgressBar currentStep={currentStep} totalSteps={4} />
            <div key={currentStep} className="step-enter">
              {currentStep === 0 && (
                <ProjectTypeSelector
                  selected={state.projectType}
                  onSelect={(type: ProjectType) => {
                    // Al cambiar de tipo, los entregables pasan a ser los de ese tipo.
                    setState((s) => ({
                      ...s,
                      projectType: type,
                      packages: s.projectType?.id === type.id ? s.packages : defaultPackages(type.id),
                    }))
                    clearTimeout(autoAdvanceTimer.current)
                    autoAdvanceTimer.current = setTimeout(() => setCurrentStepRaw(1), 300)
                  }}
                />
              )}
              {currentStep === 1 && (
                <HoursEstimator
                  hours={state.estimatedHours}
                  riskBuffer={state.riskBuffer}
                  onHoursChange={(h) => setState((s) => ({ ...s, estimatedHours: h }))}
                  onBufferChange={(b) => setState((s) => ({ ...s, riskBuffer: b }))}
                />
              )}
              {currentStep === 2 && (
                <ValueLeversComponent
                  levers={state.valueLevers}
                  onChange={(levers: ValueLevers) => setState((s) => ({ ...s, valueLevers: levers }))}
                  clientValue={state.clientValue}
                  valueShare={state.valueShare}
                  valuePrice={result?.valuePrice ?? null}
                  onClientValueChange={(clientValue) => setState((s) => ({ ...s, clientValue }))}
                  onValueShareChange={(valueShare) => setState((s) => ({ ...s, valueShare }))}
                  previewPrice={result?.suggestedPrice}
                  valueMultiplier={result?.valueMultiplier}
                >
                  <PppSection
                    ppp={state.ppp}
                    table={priceLevels.table}
                    status={priceLevels.status}
                    onToggle={(enabled) => setState((s) => ({ ...s, ppp: { ...s.ppp, enabled } }))}
                    onCountryChange={handlePppCountryChange}
                  />
                </ValueLeversComponent>
              )}
              {currentStep === 3 && result && state.projectType && (
                <PriceSummary
                  result={result}
                  state={state}
                  projectName={state.projectType.name}
                  isSaved={isLatestQuote(history, state)}
                  onSave={handleSave}
                  onPackagesChange={(packages) => setState((s) => ({ ...s, packages }))}
                  onTaxChange={(tax) => setState((s) => ({ ...s, tax }))}
                  onPackagesReset={() =>
                    setState((s) => ({ ...s, packages: defaultPackages(s.projectType?.id ?? null) }))
                  }
                />
              )}
            </div>
          </div>

          <div className="flex items-center justify-between mt-4 px-1 pb-24 sm:pb-0">
            {currentStep > 0 ? (
              <button
                onClick={() => setCurrentStep((s) => s - 1)}
                className="flex items-center gap-2 px-4 py-2 text-sm text-[#555] hover:text-[#999] transition-colors"
              >
                <ArrowLeft size={14} />
                Atrás
              </button>
            ) : <div />}

            <span className="text-xs text-[#333] tracking-widest">
              {currentStep < 3 ? `${currentStep + 1} / 4` : ''}
            </span>

            {currentStep < 3 ? (
              <button
                onClick={() => setCurrentStep((s) => s + 1)}
                disabled={!canAdvance()}
                className="flex items-center gap-2 px-5 py-2 rounded-lg bg-white text-black text-sm font-semibold hover:bg-white/90 disabled:opacity-20 disabled:cursor-not-allowed transition-all"
              >
                Siguiente
                <ArrowRight size={14} />
              </button>
            ) : (
              <button
                onClick={reset}
                className="flex items-center gap-2 px-5 py-2 rounded-lg border border-[#2a2a2a] text-[#888] text-sm hover:border-[#444] hover:text-white transition-all"
              >
                Nueva cotización
              </button>
            )}
          </div>

          <div className="fixed sm:hidden bottom-0 left-0 right-0 px-4 pb-6 pt-3 bg-[#0a0a0a]/95 backdrop-blur border-t border-[#1a1a1a] flex items-center justify-between gap-3 z-50">
            {currentStep > 0 ? (
              <button
                onClick={() => setCurrentStep((s) => s - 1)}
                className="flex items-center gap-2 px-4 py-2.5 text-sm text-[#555]"
              >
                <ArrowLeft size={14} />
                Atrás
              </button>
            ) : <div />}

            {currentStep < 3 ? (
              <button
                onClick={() => setCurrentStep((s) => s + 1)}
                disabled={!canAdvance()}
                className="flex-1 flex items-center justify-center gap-2 py-2.5 rounded-lg bg-white text-black text-sm font-semibold disabled:opacity-20 disabled:cursor-not-allowed transition-all"
              >
                Siguiente
                <ArrowRight size={14} />
              </button>
            ) : (
              <button
                onClick={reset}
                className="flex-1 flex items-center justify-center gap-2 py-2.5 rounded-lg border border-[#2a2a2a] text-[#888] text-sm"
              >
                Nueva cotización
              </button>
            )}
          </div>
        </div>
      </main>
    </div>
    </MoneyContext.Provider>
  )
}
