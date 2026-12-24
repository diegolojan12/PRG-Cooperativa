import { DOCUMENT, Injectable, inject } from '@angular/core';
import { NavigationError } from '@angular/router';
import { SwUpdate } from '@angular/service-worker';
import { AvisoService } from '../ui/aviso.service';

/** Chrome y Edge, Firefox y Safari lo dicen distinto: el archivo de la pantalla no se pudo descargar. */
const PANTALLA_NO_DESCARGADA =
  /Failed to fetch dynamically imported module|error loading dynamically imported module|Importing a module script failed/i;
const RECARGA = 'suma_recarga_version';
const ESPERA_MS = 60_000;
const LIMITE_MS = 8000;

/**
 * Cada pantalla se descarga al abrirla. Si SUMA se publicó de nuevo con la página abierta, los archivos
 * de la versión anterior ya no existen: se pasa a la versión nueva y se abre la pantalla que se pidió.
 */
@Injectable({ providedIn: 'root' })
export class VersionNuevaService {
  private actualizaciones = inject(SwUpdate);
  private avisos = inject(AvisoService);
  private documento = inject(DOCUMENT);

  async alFallar({ error, url }: Pick<NavigationError, 'error' | 'url'>): Promise<void> {
    if (!PANTALLA_NO_DESCARGADA.test(String((error as Error | null)?.message ?? error))) {
      console.error(error);
      return this.avisos.error('No se pudo abrir esta pantalla. Vuelve a intentarlo.');
    }
    if (navigator.onLine === false)
      return this.avisos.error('Necesitas internet para abrir esta pantalla por primera vez.');
    if (!this.puedeRecargar())
      return this.avisos.error('No se pudo abrir esta pantalla. Cierra SUMA, vuelve a abrirla e inténtalo de nuevo.');
    // Sin esto, el service worker volvería a entregar la versión anterior.
    // En la primera visita aún no hay service worker y Angular lo esperaría sin fin.
    if (this.actualizaciones.isEnabled && navigator.serviceWorker?.controller)
      await Promise.race([this.activarNueva(), new Promise((listo) => setTimeout(listo, LIMITE_MS))]);
    this.documento.location.assign(url);
  }

  private async activarNueva(): Promise<void> {
    try {
      if (await this.actualizaciones.checkForUpdate()) await this.actualizaciones.activateUpdate();
    } catch {
      /* se recarga igual */
    }
  }

  /** Una sola recarga por minuto: si el archivo falta de verdad, no se queda recargando. */
  private puedeRecargar(): boolean {
    try {
      if (Date.now() - Number(sessionStorage.getItem(RECARGA)) < ESPERA_MS) return false;
      sessionStorage.setItem(RECARGA, String(Date.now()));
      return true;
    } catch {
      return false; // sin almacenamiento no se puede saber si ya se recargó
    }
  }
}
