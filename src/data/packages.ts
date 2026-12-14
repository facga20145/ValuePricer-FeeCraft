import { DEFAULT_PACKAGE_MULTIPLIERS, PACKAGE_TIERS } from '../pricing'
import type { PackageConfig, PackageTier } from '../types'
import type { Locale } from '../i18n'

type Deliverables = Record<PackageTier, string[]>

const GENERIC_ES: Deliverables = {
  basic: ['Alcance esencial del proyecto', '1 ronda de cambios', 'Entrega de archivos finales'],
  recommended: ['Alcance completo del proyecto', '2 rondas de cambios', 'Reuniones de seguimiento semanales', 'Soporte 15 días'],
  premium: ['Alcance completo + extras', 'Rondas de cambios ilimitadas', 'Prioridad y reuniones a demanda', 'Soporte 60 días'],
}

const BY_PROJECT_TYPE_ES: Record<string, Deliverables> = {
  landing: {
    basic: ['Diseño de 1 página responsive', 'Formulario de contacto', '1 ronda de cambios'],
    recommended: ['Diseño de 1 página responsive', 'Copy orientado a conversión', 'Formulario + analítica', 'SEO básico', '2 rondas de cambios'],
    premium: ['Todo lo del Recomendado', 'Variante para A/B testing', 'Integración con CRM / email marketing', 'Optimización de velocidad', 'Soporte 30 días'],
  },
  ecommerce: {
    basic: ['Tienda con hasta 20 productos', 'Carrito y 1 pasarela de pago', 'Diseño responsive'],
    recommended: ['Hasta 100 productos', 'Pasarelas de pago y envíos', 'Panel de inventario', 'SEO de catálogo', 'Capacitación de 1 h'],
    premium: ['Productos ilimitados', 'Integración con ERP / facturación', 'Cupones y programa de fidelidad', 'Analítica de ventas', 'Soporte 60 días'],
  },
  saas: {
    basic: ['MVP con el flujo principal', 'Autenticación de usuarios', 'Despliegue en la nube'],
    recommended: ['Flujos principales completos', 'Roles y permisos', 'Panel de administración', 'Tests automatizados', 'Documentación técnica'],
    premium: ['Todo lo del Recomendado', 'Suscripciones y pagos', 'Monitoreo y alertas', 'Escalabilidad multi-tenant', 'Soporte 90 días'],
  },
  api: {
    basic: ['Endpoints CRUD principales', 'Base de datos', 'Documentación OpenAPI'],
    recommended: ['Endpoints completos', 'Autenticación y rate limiting', 'Tests de integración', 'CI/CD', 'Integración con 1 servicio externo'],
    premium: ['Todo lo del Recomendado', 'Integraciones múltiples', 'Observabilidad (logs y métricas)', 'Hardening de seguridad', 'Soporte 60 días'],
  },
  consulting: {
    basic: ['Diagnóstico inicial', 'Informe con recomendaciones', '1 sesión de presentación'],
    recommended: ['Auditoría completa', 'Plan de acción priorizado', '3 sesiones de seguimiento', 'Documento de arquitectura'],
    premium: ['Todo lo del Recomendado', 'Acompañamiento en la implementación', 'Sesiones semanales durante 1 mes', 'Capacitación del equipo'],
  },
  mobile: {
    basic: ['App en 1 plataforma', 'Pantallas principales', 'Publicación en la tienda'],
    recommended: ['App iOS y Android', 'Autenticación y notificaciones push', 'Integración con API', 'Analítica', '2 rondas de cambios'],
    premium: ['Todo lo del Recomendado', 'Modo offline', 'Pagos in-app', 'Panel de administración', 'Soporte 90 días'],
  },
}

const GENERIC_EN: Deliverables = {
  basic: ['Core project scope', '1 round of changes', 'Final files delivered'],
  recommended: ['Full project scope', '2 rounds of changes', 'Weekly follow-up meetings', '15-day support'],
  premium: ['Full scope + extras', 'Unlimited rounds of changes', 'Priority and on-demand meetings', '60-day support'],
}

const BY_PROJECT_TYPE_EN: Record<string, Deliverables> = {
  landing: {
    basic: ['Responsive 1-page design', 'Contact form', '1 round of changes'],
    recommended: ['Responsive 1-page design', 'Conversion-focused copy', 'Form + analytics', 'Basic SEO', '2 rounds of changes'],
    premium: ['Everything in Recommended', 'A/B testing variant', 'CRM / email marketing integration', 'Speed optimization', '30-day support'],
  },
  ecommerce: {
    basic: ['Store with up to 20 products', 'Cart and 1 payment gateway', 'Responsive design'],
    recommended: ['Up to 100 products', 'Payment gateways and shipping', 'Inventory dashboard', 'Catalog SEO', '1-hour training'],
    premium: ['Unlimited products', 'ERP / invoicing integration', 'Coupons and loyalty program', 'Sales analytics', '60-day support'],
  },
  saas: {
    basic: ['MVP with the main flow', 'User authentication', 'Cloud deployment'],
    recommended: ['Complete main flows', 'Roles and permissions', 'Admin dashboard', 'Automated tests', 'Technical documentation'],
    premium: ['Everything in Recommended', 'Subscriptions and payments', 'Monitoring and alerts', 'Multi-tenant scalability', '90-day support'],
  },
  api: {
    basic: ['Main CRUD endpoints', 'Database', 'OpenAPI documentation'],
    recommended: ['Complete endpoints', 'Authentication and rate limiting', 'Integration tests', 'CI/CD', 'Integration with 1 external service'],
    premium: ['Everything in Recommended', 'Multiple integrations', 'Observability (logs and metrics)', 'Security hardening', '60-day support'],
  },
  consulting: {
    basic: ['Initial assessment', 'Report with recommendations', '1 presentation session'],
    recommended: ['Full audit', 'Prioritized action plan', '3 follow-up sessions', 'Architecture document'],
    premium: ['Everything in Recommended', 'Implementation support', 'Weekly sessions for 1 month', 'Team training'],
  },
  mobile: {
    basic: ['App on 1 platform', 'Main screens', 'Store publishing'],
    recommended: ['iOS and Android app', 'Authentication and push notifications', 'API integration', 'Analytics', '2 rounds of changes'],
    premium: ['Everything in Recommended', 'Offline mode', 'In-app payments', 'Admin dashboard', '90-day support'],
  },
}

const DELIVERABLES: Record<Locale, { generic: Deliverables; byType: Record<string, Deliverables> }> = {
  es: { generic: GENERIC_ES, byType: BY_PROJECT_TYPE_ES },
  en: { generic: GENERIC_EN, byType: BY_PROJECT_TYPE_EN },
}

/** Paquetes por defecto para un tipo de proyecto (o genéricos si no hay tipo). */
export function defaultPackages(projectTypeId: string | null, locale: Locale = 'es'): PackageConfig[] {
  const { generic, byType } = DELIVERABLES[locale]
  const deliverables = (projectTypeId && byType[projectTypeId]) || generic
  return PACKAGE_TIERS.map((tier) => ({
    tier,
    multiplier: DEFAULT_PACKAGE_MULTIPLIERS[tier],
    deliverables: [...deliverables[tier]],
  }))
}
