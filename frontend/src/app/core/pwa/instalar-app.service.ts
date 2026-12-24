import { Injectable, computed, signal } from '@angular/core';

/** Evento de Chrome, Edge y Samsung Internet para ofrecer la instalación (no está en lib.dom). */
interface EventoInstalacion extends Event {
  prompt(): Promise<void>;
  userChoice: Promise<{ outcome: 'accepted' | 'dismissed' }>;
}

/**
 * - directa: el navegador ya entregó su diálogo de instalación; un toque instala.
 * - preparando: navegador que instala apps (Chrome, Edge, Samsung) pero aún no entrega el diálogo.
 *   Chrome lo entrega cuando la persona tocó la página y la vio unos 30 segundos.
 * - ios: iPhone o iPad. Apple no permite instalar desde la página; se abre la hoja «Compartir»,
 *   donde está «Agregar a inicio».
 * - otro: el navegador no instala apps (por ejemplo, Firefox de escritorio): se explica con cuál hacerlo.
 * - ninguna: ya está instalada.
 */
export type FormaInstalar = 'directa' | 'preparando' | 'ios' | 'otro' | 'ninguna';

export type ResultadoInstalar = 'instalada' | 'cancelada' | 'compartir' | 'no-lista' | 'otro-navegador';

/**
 * Instalación de SUMA como app (PWA). El navegador avisa una sola vez con
 * «beforeinstallprompt», por eso el servicio se crea al arrancar la aplicación (app.config).
 */
@Injectable({ providedIn: 'root' })
export class InstalarAppService {
  private evento = signal<EventoInstalacion | null>(null);
  private instalada = signal(InstalarAppService.enModoApp());

  readonly forma = computed<FormaInstalar>(() => {
    if (this.instalada()) return 'ninguna';
    if (this.evento()) return 'directa';
    if (typeof window === 'undefined') return 'ninguna';
    const ua = navigator.userAgent;
    // iPadOS se presenta como Mac; se distingue por la pantalla táctil.
    if (/iphone|ipad|ipod/i.test(ua) || (/macintosh/i.test(ua) && navigator.maxTouchPoints > 1)) return 'ios';
    if ('onbeforeinstallprompt' in window) return 'preparando';
    return 'otro';
  });

  constructor() {
    if (typeof window === 'undefined') return;
    window.addEventListener('beforeinstallprompt', (e) => {
      e.preventDefault();
      this.evento.set(e as EventoInstalacion);
    });
    window.addEventListener('appinstalled', () => {
      this.instalada.set(true);
      this.evento.set(null);
    });
    window.matchMedia?.('(display-mode: standalone)').addEventListener('change', (e) => this.instalada.set(e.matches));
  }

  /** Debe llamarse desde el toque de la persona: el navegador solo abre su diálogo así. */
  async instalar(): Promise<ResultadoInstalar> {
    const e = this.evento();
    if (e) {
      await e.prompt();
      const { outcome } = await e.userChoice;
      // El evento sirve una sola vez; si se cancela, el navegador vuelve a entregarlo más tarde.
      this.evento.set(null);
      if (outcome === 'accepted') this.instalada.set(true);
      return outcome === 'accepted' ? 'instalada' : 'cancelada';
    }
    if (this.forma() === 'ios' && navigator.share) {
      try {
        await navigator.share({ title: 'SUMA', url: location.origin + '/' });
      } catch {
        // La persona cerró la hoja de compartir.
      }
      return 'compartir';
    }
    return this.forma() === 'otro' ? 'otro-navegador' : 'no-lista';
  }

  private static enModoApp(): boolean {
    if (typeof window === 'undefined') return false;
    const iosStandalone = (navigator as Navigator & { standalone?: boolean }).standalone === true;
    return iosStandalone || window.matchMedia?.('(display-mode: standalone)').matches === true;
  }
}
