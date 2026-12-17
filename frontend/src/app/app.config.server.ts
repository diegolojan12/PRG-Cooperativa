import { ApplicationConfig, mergeApplicationConfig } from '@angular/core';
import { provideServerRendering, withRoutes } from '@angular/ssr';
import { appConfig } from './app.config';
import { rutasServidor } from './app.routes.server';
import { SITIO_URL } from './core/seo/metadatos.strategy';

declare const process: { env: Record<string, string | undefined> };

/** Solo se usa al construir. SITIO_URL es la dirección pública, por ejemplo https://suma.ejemplo.ec */
const soloServidor: ApplicationConfig = {
  providers: [
    provideServerRendering(withRoutes(rutasServidor)),
    { provide: SITIO_URL, useFactory: () => (process.env['SITIO_URL'] ?? '').replace(/\/+$/, '') },
  ],
};

export const configServidor = mergeApplicationConfig(appConfig, soloServidor);
