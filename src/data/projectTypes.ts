import type { ProjectType } from '../types'
import { BASE_HOURLY_RATES } from '../pricing'

export const PROJECT_TYPES: ProjectType[] = [
  {
    id: 'landing',
    name: 'Landing Page',
    description: 'Sitio de una sola página enfocado en conversiones y ventas directas.',
    baseHourlyRate: BASE_HOURLY_RATES.landing,
  },
  {
    id: 'ecommerce',
    name: 'E-commerce',
    description: 'Tienda online con carrito, pagos y gestión de inventario.',
    baseHourlyRate: BASE_HOURLY_RATES.ecommerce,
  },
  {
    id: 'saas',
    name: 'SaaS / Web App',
    description: 'Software como servicio con paneles de usuario y lógica compleja.',
    baseHourlyRate: BASE_HOURLY_RATES.saas,
  },
  {
    id: 'api',
    name: 'API / Backend',
    description: 'Desarrollo de servicios, bases de datos e integraciones robustas.',
    baseHourlyRate: BASE_HOURLY_RATES.api,
  },
  {
    id: 'consulting',
    name: 'Consultoría',
    description: 'Asesoramiento estratégico, auditorías y diseño de arquitectura.',
    baseHourlyRate: BASE_HOURLY_RATES.consulting,
  },
  {
    id: 'mobile',
    name: 'App Móvil',
    description: 'Aplicaciones nativas o híbridas para iOS y Android.',
    baseHourlyRate: BASE_HOURLY_RATES.mobile,
  },
]
