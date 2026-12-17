import { RenderMode, ServerRoute } from '@angular/ssr';

/**
 * Dónde se genera el HTML de cada ruta (ADR-12).
 * - Páginas públicas: SSG. Son iguales para todas las personas y se generan en `ng build`.
 * - El resto (panel y redirecciones): CSR. Depende de quién inició sesión.
 */
const PUBLICAS = [
  '',
  'iniciar-sesion',
  'registro',
  'recuperar-contrasena',
  'confirmar-correo',
  'verificar-certificado',
  'abrir-cuenta',
  'pagina-no-encontrada',
];

export const rutasServidor: ServerRoute[] = [
  ...PUBLICAS.map((path): ServerRoute => ({ path, renderMode: RenderMode.Prerender })),
  { path: '**', renderMode: RenderMode.Client },
];
