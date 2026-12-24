import {
  ApplicationConfig,
  inject,
  isDevMode,
  provideAppInitializer,
  provideBrowserGlobalErrorListeners,
} from '@angular/core';
import { provideHttpClient, withFetch, withInterceptors } from '@angular/common/http';
import { provideClientHydration, withEventReplay } from '@angular/platform-browser';
import {
  TitleStrategy,
  provideRouter,
  withComponentInputBinding,
  withInMemoryScrolling,
  withNavigationErrorHandler,
  withRouterConfig,
  withViewTransitions,
} from '@angular/router';
import { provideServiceWorker } from '@angular/service-worker';
import { routes } from './app.routes';
import { authInterceptor } from './core/http/auth.interceptor';
import { InstalarAppService } from './core/pwa/instalar-app.service';
import { VersionNuevaService } from './core/pwa/version-nueva.service';
import { MetadatosStrategy } from './core/seo/metadatos.strategy';

export const appConfig: ApplicationConfig = {
  providers: [
    provideBrowserGlobalErrorListeners(),
    // Las páginas públicas llegan con su HTML listo: Angular lo aprovecha en lugar de volver a crearlo,
    // y repite los clics que la persona hizo mientras cargaba.
    provideClientHydration(withEventReplay()),
    { provide: TitleStrategy, useExisting: MetadatosStrategy },
    provideRouter(
      routes,
      withComponentInputBinding(),
      // Fundido suave al cambiar de sección (el navegador anima; si no lo soporta, navega normal).
      withViewTransitions({ skipInitialTransition: true }),
      withInMemoryScrolling({ scrollPositionRestoration: 'enabled', anchorScrolling: 'enabled' }),
      // Si una pantalla no se puede abrir, lo atiende un solo lugar y no el formulario que navegó.
      withRouterConfig({ resolveNavigationPromiseOnError: true }),
      withNavigationErrorHandler((fallo) => void inject(VersionNuevaService).alFallar(fallo)),
    ),
    provideHttpClient(withFetch(), withInterceptors([authInterceptor])),
    // Se crea al arrancar para no perder el aviso de instalación del navegador.
    provideAppInitializer(() => {
      inject(InstalarAppService);
    }),
    provideServiceWorker('ngsw-worker.js', {
      enabled: !isDevMode(),
      registrationStrategy: 'registerWhenStable:30000',
    }),
  ],
};
