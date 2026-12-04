import { DEFAULT_PACKAGE_MULTIPLIERS, PACKAGE_TIERS } from '../pricing'
import type { PackageConfig, PackageTier } from '../types'

export const PACKAGE_LABEL: Record<PackageTier, string> = {
  basic: 'Básico',
  recommended: 'Recomendado',
  premium: 'Premium',
}

type Deliverables = Record<PackageTier, string[]>

const GENERIC: Deliverables = {
  basic: ['Alcance esencial del proyecto', '1 ronda de cambios', 'Entrega de archivos finales'],
  recommended: ['Alcance completo del proyecto', '2 rondas de cambios', 'Reuniones de seguimiento semanales', 'Soporte 15 días'],
  premium: ['Alcance completo + extras', 'Rondas de cambios ilimitadas', 'Prioridad y reuniones a demanda', 'Soporte 60 días'],
}

const BY_PROJECT_TYPE: Record<string, Deliverables> = {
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

/** Paquetes por defecto para un tipo de proyecto (o genéricos si no hay tipo). */
export function defaultPackages(projectTypeId: string | null): PackageConfig[] {
  const deliverables = (projectTypeId && BY_PROJECT_TYPE[projectTypeId]) || GENERIC
  return PACKAGE_TIERS.map((tier) => ({
    tier,
    multiplier: DEFAULT_PACKAGE_MULTIPLIERS[tier],
    deliverables: [...deliverables[tier]],
  }))
}
