import { BootstrapContext, bootstrapApplication } from '@angular/platform-browser';
import { App } from './app/app';
import { configServidor } from './app/app.config.server';

/** Punto de entrada de `ng build` para generar el HTML de las páginas públicas (SSG). */
const bootstrap = (contexto: BootstrapContext) => bootstrapApplication(App, configServidor, contexto);

export default bootstrap;
