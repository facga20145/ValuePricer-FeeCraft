import type { LeverKey, LeverLevel, PackageTier } from '../pricing'

type LeverText = { label: string; description: string; low: string; mid: string; high: string }

/** Textos en español. Es el idioma de referencia: en.ts debe tener la misma forma. */
export const es = {
  locale: 'es-ES',
  languageName: 'Español',

  app: {
    name: 'ValuePricer',
    tagline: 'Precio basado en valor, no en horas',
    steps: ['Proyecto', 'Horas', 'Valor', 'Resultado'],
    stepOf: (n: number, total: number) => `Paso ${n} de ${total}`,
    back: 'Atrás',
    next: 'Siguiente',
    newQuote: 'Nueva cotización',
    language: 'Idioma',
    skipToContent: 'Ir al contenido',
    progress: 'Progreso de la cotización',
  },

  projectTypes: {
    title: 'Tipo de proyecto',
    subtitle: 'Selecciona el que mejor describe el trabajo.',
    types: {
      landing: { name: 'Landing Page', description: 'Sitio de una sola página enfocado en conversiones y ventas directas.' },
      ecommerce: { name: 'E-commerce', description: 'Tienda online con carrito, pagos y gestión de inventario.' },
      saas: { name: 'SaaS / Web App', description: 'Software como servicio con paneles de usuario y lógica compleja.' },
      api: { name: 'API / Backend', description: 'Desarrollo de servicios, bases de datos e integraciones robustas.' },
      consulting: { name: 'Consultoría', description: 'Asesoramiento estratégico, auditorías y diseño de arquitectura.' },
      mobile: { name: 'App Móvil', description: 'Aplicaciones nativas o híbridas para iOS y Android.' },
    } as Record<string, { name: string; description: string }>,
    rate: (rate: string) => `Tarifa base ${rate}`,
  },

  hours: {
    title: 'Horas estimadas',
    subtitle: '¿Cuántas horas tomará el proyecto?',
    inputLabel: 'Horas estimadas',
    decrease: 'Restar 10 horas',
    increase: 'Sumar 10 horas',
    presets: 'Atajos de horas',
    totalWithBuffer: 'Total con buffer:',
    buffer: 'Buffer de riesgo',
    bufferHint: 'Margen para imprevistos',
    recommended: 'recomendado',
  },

  levers: {
    title: 'Valor entregado',
    subtitle: 'Ajusta el precio más allá del tiempo invertido.',
    items: {
      businessImpact: {
        label: 'Impacto al negocio',
        description: '¿Cuánto dinero genera o ahorra este proyecto?',
        low: 'Bajo', mid: 'Moderado', high: 'Alto',
      },
      strategicValue: {
        label: 'Valor estratégico',
        description: '¿Es crítico para el negocio o solo sería bueno tenerlo?',
        low: 'Nice-to-have', mid: 'Importante', high: 'Crítico',
      },
      urgency: {
        label: 'Urgencia',
        description: '¿Qué tan pronto necesita el cliente el resultado?',
        low: 'Sin prisa', mid: 'Moderado', high: 'Urgente',
      },
      exclusivity: {
        label: 'Exclusividad',
        description: '¿Puede cualquiera hacer esto o eres tú el indicado?',
        low: 'Cualquiera', mid: 'Especializado', high: 'Solo tú',
      },
    } as Record<LeverKey, LeverText>,
    levels: { 1: 'Muy bajo', 2: 'Bajo', 3: 'Equilibrado', 4: 'Alto', 5: 'Máximo' } as Record<LeverLevel, string>,
    valueText: (level: number, label: string) => `${level} de 5, ${label}`,
    estimatedPrice: 'Precio estimado',
    multiplier: 'Multiplicador',
  },

  clientValue: {
    label: 'Valor estimado para el cliente',
    optional: 'opcional',
    question: '¿Cuánto gana o ahorra el cliente al año gracias a este proyecto?',
    placeholder: 'Ej.: 50000',
    perYear: '/año',
    share: (pct: number) => `Cobrar el ${pct}% de ese valor`,
    shareLabel: 'Porcentaje del valor que se cobra',
    recommended: 'recomendado',
    suggested: (min: number, max: number) => `sugerido ${min}–${max}%`,
    valuePrice: (amount: string) => `Precio por valor: ${amount} — se usa si supera al precio por esfuerzo.`,
  },

  ppp: {
    title: 'País del cliente',
    toggle: 'Ajustar por país',
    description: 'Adapta el precio por esfuerzo al costo de vida del país del cliente (paridad de poder adquisitivo).',
    featured: 'Frecuentes',
    all: 'Todos',
    level: (pct: number, year: number) => `Precios al ${pct}% de EE. UU. · Banco Mundial ${year}`,
    loading: ' · actualizando…',
    offline: ' · sin conexión, dato guardado',
    formula: 'Factor = √(nivel de precios), entre ×0.6 y ×1.4. No cambia el precio por valor ni tu piso de rentabilidad.',
  },

  summary: {
    suggestedPrice: 'Precio sugerido',
    priceAnnouncement: (price: string) => `Precio sugerido: ${price}`,
    negotiationRange: 'Rango de negociación',
    belowFloorHint: (floor: string) => `Por debajo de ${floor} pierdes rentabilidad`,
    marginProtected: 'Margen protegido',
    floor: 'Piso de rentabilidad',
    totalHours: 'Horas totales',
    multiplier: 'Multiplicador',
    breakdown: 'Desglose',
    total: 'Total',
    whyThisPrice: 'Por qué este precio',
    whyFootnote:
      'El buffer se mide sobre tus horas, las palancas sobre el coste base, el ajuste por país sobre el precio con multiplicador y el precio por valor sobre el precio por esfuerzo.',
    exportPdf: 'Exportar PDF',
    exporting: 'Generando…',
    save: 'Guardar',
    saved: 'Guardado',
    copy: 'Copiar propuesta',
    copied: 'Copiado',
    copyError: 'No se pudo copiar',
    preview: 'Vista previa del PDF',
    hidePreview: 'Ocultar vista previa',
    previewLoading: 'Generando vista previa…',
    previewOpen: 'Abrir en una pestaña',
    previewTitle: (name: string) => `Vista previa de la cotización ${name}`,
  },

  packages: {
    title: 'Opciones para el cliente',
    reset: 'restablecer',
    labels: { basic: 'Básico', recommended: 'Recomendado', premium: 'Premium' } as Record<PackageTier, string>,
    suggested: 'Sugerido',
    multiplier: 'Multiplicador ×',
    multiplierRange: (min: number, max: number) => `Entre ${min} y ${max}`,
    belowFloor: 'Por debajo de tu piso de rentabilidad',
    deliverable: 'Entregable',
    deliverableLabel: (pkg: string, n: number) => `${pkg}: entregable ${n}`,
    removeDeliverable: (item: string, pkg: string) => `Quitar "${item}" de ${pkg}`,
    addDeliverable: 'agregar entregable',
  },

  taxes: {
    title: 'Impuestos',
    include: 'Incluir en la cotización',
    country: 'País',
    other: 'Otro',
    withholding: 'Retención',
    withholdingPct: 'Retención (%)',
    reference: 'Valores de referencia: confírmalos según tu régimen tributario.',
    subtotal: 'Subtotal',
    totalForClient: 'Total para el cliente',
    total: 'Total',
    net: 'Neto que recibes',
    clientPays: 'Neto a pagar',
    clientTransfers: (amount: string, vat: string) => `El cliente te transfiere ${amount}; el ${vat} lo declaras y pagas tú.`,
    /** Nombres de las retenciones por país (el IVA/IGV se deja con su sigla). */
    withholdingLabels: {
      PE: 'Retención 4ta categoría',
      MX: 'Retención ISR',
      CO: 'Retención en la fuente',
      AR: 'Retención',
      CL: 'Retención boleta de honorarios',
      ES: 'Retención IRPF',
      OTHER: 'Retención',
    } as Record<string, string>,
  },

  currency: {
    label: 'Moneda de la cotización',
    offline: (date: string) => `Sin conexión: tipo de cambio del ${date}`,
  },

  quote: {
    valuePricing: (share: number, amount: string) => `Precio por valor (${share}% de ${amount}/año)`,
    multiplier: (m: number) => `Multiplicador de valor (×${m})`,
    location: (country: string | null, factor: number) => `Ajuste por país${country ? ` (${country})` : ''} ×${factor}`,
    locationLevel: (pct: number) => ` · precios al ${pct}% de EE. UU.`,
    riskBuffer: (pct: number) => `Buffer de riesgo (+${pct}% de horas)`,
    valueNote: (valuePrice: string, effortPrice: string) =>
      `El precio por valor (${valuePrice}) es menor que el precio por esfuerzo, así que se mantiene ${effortPrice}.`,
    priceBelowFloor: (price: string, floor: string) =>
      `El precio sugerido (${price}) está por debajo de tu piso de rentabilidad (${floor}): no cubre tus horas con buffer.`,
    rangeBelowFloor: (min: string, floor: string) =>
      `El extremo bajo del rango (${min}) queda por debajo de tu piso de rentabilidad. No negocies por debajo de ${floor}.`,
    exchangeRate: (base: string, rate: string, currency: string, date: string | null) =>
      `1 ${base} = ${rate} ${currency}${date ? ` (tipo de cambio del ${date})` : ''}`,
    proposal: {
      title: (name: string) => `Cotización — ${name}`,
      suggested: 'Precio sugerido',
      range: 'Rango',
      options: 'Opciones:',
      breakdown: 'Desglose:',
      taxes: 'Impuestos (sobre el precio sugerido):',
      hours: (hours: string, buffer: number) => `Horas totales: ${hours} (incluye +${buffer}% buffer)`,
      multiplier: (m: number) => `Multiplicador de valor: ×${m}`,
      footer: 'Generado con ValuePricer · FeeCraft',
    },
  },

  pdf: {
    quote: 'COTIZACIÓN',
    range: 'Rango',
    multiplier: 'Multiplicador',
    options: 'OPCIONES',
    breakdown: 'DESGLOSE',
    taxes: 'IMPUESTOS',
    hours: 'HORAS',
    valueFactors: 'FACTORES DE VALOR',
    estimatedHours: 'Horas estimadas',
    riskBuffer: 'Buffer de riesgo',
    totalWithBuffer: 'Total con buffer',
    baseRate: 'Tarifa base',
    baseCost: 'Coste base (tiempo)',
    fileName: 'cotizacion',
  },

  history: {
    open: (n: number) => `historial (${n})`,
    close: 'cerrar historial',
    title: 'Cotizaciones guardadas',
    search: 'Buscar por proyecto, país, moneda o fecha',
    noResults: 'Ninguna cotización coincide con la búsqueda.',
    load: 'Abrir',
    duplicate: 'Duplicar',
    duplicateLabel: (name: string) => `Duplicar ${name} como nueva cotización`,
    remove: 'Eliminar',
    removeLabel: (name: string) => `Eliminar ${name}`,
    clear: 'borrar todo',
    confirmClear: '¿Borrar todas las cotizaciones guardadas?',
    export: 'Exportar JSON',
    import: 'Importar JSON',
    imported: (added: number, skipped: number, invalid: number) =>
      `Importadas: ${added}` + (skipped ? ` · repetidas: ${skipped}` : '') + (invalid ? ` · no válidas: ${invalid}` : ''),
    importError: 'El archivo no es un historial de ValuePricer válido.',
    count: (shown: number, total: number) => (shown === total ? `${total} de 20` : `${shown} de ${total}`),
  },
}

export type Messages = typeof es
