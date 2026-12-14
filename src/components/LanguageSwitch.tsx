import { LOCALES, MESSAGES, useI18n } from '../i18n'

/** Selector ES / EN. */
export function LanguageSwitch() {
  const { locale, setLocale, t } = useI18n()
  return (
    <div role="group" aria-label={t.app.language} className="flex rounded-lg overflow-hidden border border-white/15">
      {LOCALES.map((code) => (
        <button
          key={code}
          type="button"
          onClick={() => setLocale(code)}
          aria-pressed={locale === code}
          lang={code}
          title={MESSAGES[code].languageName}
          className={`h-8 px-2 text-xs font-medium uppercase transition-colors ${
            locale === code ? 'bg-white text-black' : 'bg-[#141414] text-[#bbb] hover:text-white'
          }`}
        >
          {code}
        </button>
      ))}
    </div>
  )
}
