import { useEffect, useMemo, useRef, useState } from 'react'
import { ArrowLeft, ArrowRight } from 'lucide-react'
import type { CalculatorState, PackageConfig, ProjectType, ValueLevers } from './types'
import { RECOMMENDED_RISK_BUFFER, VALUE_SHARE_DEFAULT } from './pricing'
import { moneyFromState, priceFromState, projectTypeName } from './utils/quote'
import { defaultPackages } from './data/packages'
import { DEFAULT_TAX_CONFIG } from './data/taxPresets'
import { BASE_CURRENCY, type CurrencyCode } from './currency/currencies'
import { BASE_EXCHANGE_RATE, type ExchangeRate } from './currency/money'
import { MoneyContext } from './currency/MoneyContext'
import { useExchangeRates } from './currency/useExchangeRates'
import type { LoadedRates } from './currency/rates'
import { I18nContext, initialLocale, MESSAGES, persistLocale, type I18n, type Locale } from './i18n'
import { CurrencySelect } from './components/CurrencySelect'
import { LanguageSwitch } from './components/LanguageSwitch'
import { saveQuote, getHistory, clearHistory, isLatestQuote, removeQuote } from './utils/storage'
import type { SavedQuote } from './utils/storage'
import { TopNav } from './components/TopNav'
import { ProgressBar } from './components/ProgressBar'
import { ProjectTypeSelector } from './components/ProjectTypeSelector'
import { HoursEstimator } from './components/HoursEstimator'
import { ValueLevers as ValueLeversComponent } from './components/ValueLevers'
import { PriceSummary } from './components/PriceSummary'
import { PppSection } from './components/PppSection'
import { HistoryPanel } from './components/HistoryPanel'
import { DEFAULT_PPP_CONFIG } from './ppp/priceLevels'
import { usePriceLevels } from './ppp/usePriceLevels'

const TOTAL_STEPS = 4
const RESULT_STEP = TOTAL_STEPS - 1

const initialState = (locale: Locale): CalculatorState => ({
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
  packages: defaultPackages(null, locale),
  exchangeRate: BASE_EXCHANGE_RATE,
  tax: DEFAULT_TAX_CONFIG,
  ppp: DEFAULT_PPP_CONFIG,
})

/** Tipo de cambio actual para una moneda, o null si no está disponible. */
function currentRate(currency: CurrencyCode, rates: LoadedRates | null): ExchangeRate | null {
  if (currency === BASE_CURRENCY) return BASE_EXCHANGE_RATE
  const rate = rates?.snapshot.rates[currency]
  return rate === undefined ? null : { currency, rate, date: rates!.snapshot.date }
}

/** Pasa la cotización a otro tipo de cambio, convirtiendo el valor para el cliente. */
function withExchangeRate(state: CalculatorState, next: ExchangeRate): CalculatorState {
  return {
    ...state,
    exchangeRate: next,
    clientValue: state.clientValue === null ? null : Math.round((state.clientValue / state.exchangeRate.rate) * next.rate),
  }
}

const samePackages = (a: PackageConfig[], b: PackageConfig[]) => JSON.stringify(a) === JSON.stringify(b)

export default function App() {
  const [locale, setLocaleRaw] = useState<Locale>(initialLocale)
  const [state, setState] = useState<CalculatorState>(() => initialState(locale))
  const [currentStep, setCurrentStepRaw] = useState(0)
  const [history, setHistory] = useState<SavedQuote[]>(getHistory)
  const [showHistory, setShowHistory] = useState(false)
  const autoAdvanceTimer = useRef<ReturnType<typeof setTimeout>>(undefined)
  const isFirstRender = useRef(true)
  const rates = useExchangeRates()
  const priceLevels = usePriceLevels(state.ppp.enabled)
  const t = MESSAGES[locale]

  const result = priceFromState(state)
  const money = useMemo(() => moneyFromState(state), [state])
  const completedSteps = Array.from({ length: currentStep }, (_, i) => i)

  useEffect(() => () => clearTimeout(autoAdvanceTimer.current), [])

  useEffect(() => {
    document.documentElement.lang = locale
  }, [locale])

  // Al cambiar de paso, el foco va al título del paso nuevo: así el teclado
  // sigue en el contenido y el lector de pantalla anuncia dónde está.
  useEffect(() => {
    if (isFirstRender.current) {
      isFirstRender.current = false
      return
    }
    document.querySelector<HTMLElement>('[data-step-heading]')?.focus({ preventScroll: false })
  }, [currentStep])

  /**
   * Cambia el idioma. Si los entregables siguen siendo los de por defecto,
   * se traducen; si el usuario ya los editó, se dejan como están.
   */
  const i18n = useMemo<I18n>(() => ({
    locale,
    t,
    setLocale: (next) => {
      setLocaleRaw(next)
      persistLocale(next)
      setState((s) => {
        const typeId = s.projectType?.id ?? null
        return samePackages(s.packages, defaultPackages(typeId, locale))
          ? { ...s, packages: defaultPackages(typeId, next) }
          : s
      })
    },
  }), [locale, t])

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
    setCurrentStep(RESULT_STEP)
    setShowHistory(false)
  }

  /** Nueva cotización a partir de una guardada, con el tipo de cambio de hoy. */
  const handleDuplicateQuote = (quote: SavedQuote) => {
    const rate = currentRate(quote.state.exchangeRate.currency, rates)
    setState(rate ? withExchangeRate(quote.state, rate) : quote.state)
    setCurrentStep(1)
    setShowHistory(false)
  }

  /** Cambiar de moneda congela el tipo de cambio de ese momento en la cotización. */
  const handleCurrencyChange = (currency: CurrencyCode) => {
    const next = currentRate(currency, rates)
    if (next) setState((s) => withExchangeRate(s, next))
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
      ...initialState(locale),
      exchangeRate: currentRate(s.exchangeRate.currency, rates) ?? s.exchangeRate,
      tax: s.tax,
      ppp: s.ppp,
    }))
    setCurrentStep(0)
  }

  const goBack = () => setCurrentStep((s) => s - 1)
  const goNext = () => setCurrentStep((s) => s + 1)

  const navButtons = (mobile: boolean) => (
    <>
      {currentStep > 0 ? (
        <button
          type="button"
          onClick={goBack}
          className={`flex items-center gap-2 px-4 text-sm text-[#aaa] hover:text-white transition-colors ${mobile ? 'py-2.5' : 'py-2'}`}
        >
          <ArrowLeft size={14} aria-hidden />
          {t.app.back}
        </button>
      ) : <div />}

      {!mobile && (
        <span className="text-xs text-[#888] tracking-widest" aria-hidden>
          {currentStep < RESULT_STEP ? `${currentStep + 1} / ${TOTAL_STEPS}` : ''}
        </span>
      )}

      {currentStep < RESULT_STEP ? (
        <button
          type="button"
          onClick={goNext}
          disabled={!canAdvance()}
          className={`flex items-center justify-center gap-2 rounded-lg bg-white text-black text-sm font-semibold hover:bg-white/90 disabled:opacity-30 disabled:cursor-not-allowed transition-all ${
            mobile ? 'flex-1 py-2.5' : 'px-5 py-2'
          }`}
        >
          {t.app.next}
          <ArrowRight size={14} aria-hidden />
        </button>
      ) : (
        <button
          type="button"
          onClick={reset}
          className={`flex items-center justify-center gap-2 rounded-lg border border-[#3a3a3a] text-[#bbb] text-sm hover:border-[#555] hover:text-white transition-all ${
            mobile ? 'flex-1 py-2.5' : 'px-5 py-2'
          }`}
        >
          {t.app.newQuote}
        </button>
      )}
    </>
  )

  return (
    <I18nContext.Provider value={i18n}>
    <MoneyContext.Provider value={money}>
    <div className="min-h-screen bg-[#080808] flex flex-col">
      <a
        href="#main"
        className="sr-only focus:not-sr-only focus:fixed focus:top-2 focus:left-2 focus:z-[60] focus:px-3 focus:py-2 focus:rounded-lg focus:bg-white focus:text-black focus:text-sm"
      >
        {t.app.skipToContent}
      </a>
      <TopNav
        actions={
          <>
            <LanguageSwitch />
            <CurrencySelect value={state.exchangeRate.currency} rates={rates} onChange={handleCurrencyChange} />
          </>
        }
        currentStep={currentStep}
        onStepClick={setCurrentStep}
        completedSteps={completedSteps}
      />

      <main id="main" className="flex-1 px-3 sm:px-6 py-6 sm:py-12">
        <div className="max-w-4xl mx-auto">

          {/* Siempre visible: con el historial vacío sirve para importar un JSON. */}
          <div className="flex justify-end mb-4">
            <button
              type="button"
              onClick={() => setShowHistory((v) => !v)}
              aria-expanded={showHistory}
              aria-controls="history-panel"
              className="text-xs text-[#aaa] hover:text-white transition-colors"
            >
              {showHistory ? t.history.close : t.history.open(history.length)}
            </button>
          </div>

          {showHistory && (
            <div id="history-panel">
              <HistoryPanel
                history={history}
                onLoad={handleLoadQuote}
                onDuplicate={handleDuplicateQuote}
                onRemove={(id) => setHistory(removeQuote(id))}
                onClear={() => { clearHistory(); setHistory([]); setShowHistory(false) }}
                onImported={setHistory}
              />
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
            <ProgressBar currentStep={currentStep} totalSteps={TOTAL_STEPS} />
            <div key={currentStep} className="step-enter">
              {currentStep === 0 && (
                <ProjectTypeSelector
                  selected={state.projectType}
                  onSelect={(type: ProjectType) => {
                    // Al cambiar de tipo, los entregables pasan a ser los de ese tipo.
                    setState((s) => ({
                      ...s,
                      projectType: type,
                      packages: s.projectType?.id === type.id ? s.packages : defaultPackages(type.id, locale),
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
              {currentStep === RESULT_STEP && result && state.projectType && (
                <PriceSummary
                  result={result}
                  state={state}
                  projectName={projectTypeName(state.projectType, t)}
                  isSaved={isLatestQuote(history, state)}
                  onSave={handleSave}
                  onPackagesChange={(packages) => setState((s) => ({ ...s, packages }))}
                  onTaxChange={(tax) => setState((s) => ({ ...s, tax }))}
                  onPackagesReset={() =>
                    setState((s) => ({ ...s, packages: defaultPackages(s.projectType?.id ?? null, locale) }))
                  }
                />
              )}
            </div>
          </div>

          <nav aria-label={t.app.stepOf(currentStep + 1, TOTAL_STEPS)} className="hidden sm:flex items-center justify-between mt-4 px-1">
            {navButtons(false)}
          </nav>
          <div className="h-24 sm:hidden" aria-hidden />

          <nav
            aria-label={t.app.stepOf(currentStep + 1, TOTAL_STEPS)}
            className="fixed sm:hidden bottom-0 left-0 right-0 px-4 pb-6 pt-3 bg-[#0a0a0a]/95 backdrop-blur border-t border-[#1a1a1a] flex items-center justify-between gap-3 z-50"
          >
            {navButtons(true)}
          </nav>
        </div>
      </main>
    </div>
    </MoneyContext.Provider>
    </I18nContext.Provider>
  )
}
