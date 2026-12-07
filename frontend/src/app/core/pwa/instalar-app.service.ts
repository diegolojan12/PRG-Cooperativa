import { Injectable, computed, signal } from '@angular/core';

/** Evento de Chrome, Edge y Samsung Internet para ofrecer la instalación (no está en lib.dom). */
interface EventoInstalacion extends Event {
  prompt(): Promise<void>;
  userChoice: Promise<{ outcome: 'accepted' | 'dismissed' }>;
}

export type FormaInstalar = 'directa' | 'ios' | 'manual' | 'ninguna';

/**
 * Instalación de SUMA como app (PWA). El navegador avisa una sola vez y muy pronto con
 * «beforeinstallprompt», por eso el servicio se crea al arrancar la aplicación (app.config).
 * - directa: el navegador permite instalar con un toque.
 * - ios: Safari no tiene botón de instalar; se explica «Compartir → Agregar a inicio».
 * - manual: celular cuyo navegador no avisa; se explica cómo hacerlo desde su menú.
 * - ninguna: ya está instalada o es una computadora sin soporte.
 */
@Injectable({ providedIn: 'root' })
export class InstalarAppService {
  private evento = signal<EventoInstalacion | null>(null);
  private instalada = signal(InstalarAppService.enModoApp());
  /** Diálogo con los pasos manuales (iPhone u otros celulares). */
  readonly ayuda = signal(false);

  readonly forma = computed<FormaInstalar>(() => {
    if (this.instalada()) return 'ninguna';
    if (this.evento()) return 'directa';
    const ua = typeof navigator === 'undefined' ? '' : navigator.userAgent;
    // iPadOS se presenta como Mac; se distingue por la pantalla táctil.
    const esIos = /iphone|ipad|ipod/i.test(ua) || (/macintosh/i.test(ua) && navigator.maxTouchPoints > 1);
    if (esIos) return 'ios';
    if (/android|mobile/i.test(ua)) return 'manual';
    return 'ninguna';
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
    matchMedia('(display-mode: standalone)').addEventListener('change', (e) => this.instalada.set(e.matches));
  }

  /** Abre el diálogo del navegador. Devuelve true si la persona aceptó. */
  async instalar(): Promise<boolean> {
    const e = this.evento();
    if (!e) return false;
    await e.prompt();
    const { outcome } = await e.userChoice;
    // El evento solo sirve una vez; el navegador vuelve a avisar si se puede reintentar.
    this.evento.set(null);
    if (outcome === 'accepted') this.instalada.set(true);
    return outcome === 'accepted';
  }

  private static enModoApp(): boolean {
    if (typeof window === 'undefined') return false;
    const iosStandalone = (navigator as Navigator & { standalone?: boolean }).standalone === true;
    return iosStandalone || matchMedia('(display-mode: standalone)').matches;
  }
}
