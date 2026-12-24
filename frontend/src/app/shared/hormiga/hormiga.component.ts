import { Component, DestroyRef, ElementRef, afterNextRender, computed, inject, input } from '@angular/core';

export type Traje = 'azul' | 'amarilla' | 'asesora';
export type Gesto = 'saludar' | 'saltar' | 'bailar' | 'girar' | 'asentir' | 'guinar' | 'antenas' | 'parpadear';
type Pieza = 'antI' | 'antD' | 'cab' | 'cuerpo' | 'izq' | 'brazo';

/** Dónde va cada pieza dentro del dibujo original: [izquierda, arriba, ancho] en %. */
const LUGAR: Record<Traje, Record<Pieza, [number, number, number]>> = {
  azul: { antI: [3.58, 1.74, 30.95], antD: [53.93, 1.74, 31.05], cab: [19.71, 21.94, 49.13], cuerpo: [16.85, 47.94, 55.36], izq: [3.68, 59.02, 17.77], brazo: [70.48, 29.08, 27.48] },
  amarilla: { antI: [4.47, 1.68, 30.76], antD: [54.52, 1.68, 30.76], cab: [20.41, 21.94, 48.93], cuerpo: [17.66, 47.88, 55.03], izq: [4.47, 58.97, 17.66], brazo: [70.96, 29.08, 27.21] },
  asesora: { antI: [3.32, 0.63, 30.45], antD: [52.86, 0.63, 30.55], cab: [15.58, 20.69, 55.28], cuerpo: [12.96, 37.24, 72.86], izq: [3.42, 69.37, 16.38], brazo: [73.57, 27.76, 22.61] },
};
const AL_PASAR: readonly Gesto[] = ['saltar', 'bailar', 'girar', 'saludar'];
const EN_ESPERA: readonly Gesto[] = ['saludar', 'antenas', 'asentir', 'guinar', 'saludar', 'bailar'];
const SUAVE = 'cubic-bezier(0.45, 0, 0.55, 1)';

/**
 * La hormiga de la Cooperativa, por piezas: antenas, cabeza, párpados y brazos se mueven aparte.
 * Mientras está a la vista parpadea y hace un gesto cada pocos segundos; con el puntero encima cambia de gesto
 * y sigue al cursor con la cabeza. Quien la usa le pide un gesto con el evento «gesto» en el elemento.
 * Es decorativa. Sin movimiento si la persona pidió reducirlo o si un ancestro lleva la clase «ld--quieta».
 */
@Component({
  selector: 'app-hormiga',
  host: {
    'aria-hidden': 'true',
    '[class]': "'traje-' + traje()",
    '(pointerenter)': 'alPasar()',
    '(click)': 'alPasar()',
    '(gesto)': 'hacer($any($event).detail)',
  },
  template: `
    <span class="h-todo">
      <span class="h-cabeza">
        <span class="h-mira">
          <img class="h-antI" src="marca/hormiga-antena-izquierda.webp" alt="" decoding="async" [style]="lugar('antI')" />
          <img class="h-antD" src="marca/hormiga-antena-derecha.webp" alt="" decoding="async" [style]="lugar('antD')" />
          <span class="h-cara" [style]="lugar('cab')">
            <img [src]="'marca/hormiga-cab' + sufijo() + '.webp'" alt="" decoding="async" />
            <i class="h-parpado"></i><i class="h-parpado h-parpado--der"></i>
          </span>
        </span>
      </span>
      <img class="h-cuerpo" [src]="'marca/hormiga-cuerpo-' + traje() + '.webp'" alt="" decoding="async" [style]="lugar('cuerpo')" />
      <img class="h-izq" [src]="'marca/hormiga-izq' + sufijo() + '.webp'" alt="" decoding="async" [style]="lugar('izq')" />
      <img class="h-brazo" [src]="'marca/hormiga-brazo' + sufijo() + '.webp'" alt="" decoding="async" [style]="lugar('brazo')" />
    </span>
  `,
  styles: `
    :host { display: block; position: relative; aspect-ratio: 979 / 1723; }
    .h-todo, .h-cabeza, .h-mira { position: absolute; inset: 0; }
    .h-todo { transform-origin: 44% 98%; }
    .h-cabeza, .h-mira { transform-origin: 44% 49%; }
    .h-mira { transition: transform 0.35s ease-out; }
    img, .h-cara { position: absolute; display: block; height: auto; }
    .h-cara img { position: static; width: 100%; }
    .h-antI { transform-origin: 98% 98%; }
    .h-antD { transform-origin: 2% 98%; }
    .h-cuerpo { z-index: 1; }
    .h-izq, .h-brazo { z-index: 2; }
    .h-izq { transform-origin: 86% 5%; }
    .h-brazo { transform-origin: 8% 94%; }
    /* Con traje, las manos salen de las mangas: giran desde la muñeca y quedan detrás. */
    :host(.traje-asesora) :is(.h-izq, .h-brazo) { z-index: 0; }
    :host(.traje-asesora) .h-izq { transform-origin: 74% 6%; }
    :host(.traje-asesora) .h-brazo { transform-origin: 34% 88%; }
    .h-parpado { position: absolute; left: 6.6%; top: 28.2%; width: 25.4%; height: 36%; border-radius: 50%; border-bottom: 2px solid #7d2a0c; background: #cf4f17; transform: scaleY(0); transform-origin: 50% 0; }
    .h-parpado--der { left: 67.2%; width: 25%; }
    :host(.traje-asesora) .h-parpado { left: 12.3%; width: 22.2%; }
    :host(.traje-asesora) .h-parpado--der { left: 65.2%; width: 21.9%; }
  `,
})
export class HormigaComponent {
  readonly traje = input<Traje>('azul');
  /** Falso para una hormiga que ya se mueve por otra razón (la que camina): solo parpadea. */
  readonly inquieta = input(true);
  protected readonly sufijo = computed(() => (this.traje() === 'asesora' ? '-asesora' : ''));

  private readonly host = inject<ElementRef<HTMLElement>>(ElementRef).nativeElement;
  private vista = false;
  private ocupada = false;
  private turno = 0;
  private espera = 0;
  private relojes: ReturnType<typeof setTimeout>[] = [];

  constructor() {
    const alDestruir = inject(DestroyRef);
    afterNextRender(() => {
      if (typeof IntersectionObserver === 'undefined' || this.sinMovimiento()) return;
      const seguir = (e: PointerEvent) => this.mirar(e);
      const observador = new IntersectionObserver(([entrada]) => {
        if (entrada.isIntersecting === this.vista) return;
        this.vista = entrada.isIntersecting;
        this.parar();
        if (!this.vista) return document.removeEventListener('pointermove', seguir);
        document.addEventListener('pointermove', seguir, { passive: true });
        this.repetir(() => this.hacer('parpadear', true), 1800, 4200);
        if (this.inquieta()) this.repetir(() => this.hacer(EN_ESPERA[this.espera++ % EN_ESPERA.length]), 1800, 3600);
      });
      observador.observe(this.host);
      alDestruir.onDestroy(() => {
        observador.disconnect();
        document.removeEventListener('pointermove', seguir);
        this.parar();
      });
    });
  }

  protected lugar(pieza: Pieza): string {
    const [izquierda, arriba, ancho] = LUGAR[this.traje()][pieza];
    return `left:${izquierda}%;top:${arriba}%;width:${ancho}%`;
  }

  protected alPasar(): void {
    if (this.inquieta() && !this.ocupada) this.hacer(AL_PASAR[this.turno++ % AL_PASAR.length]);
  }

  /** @param fondo gesto pequeño que puede coincidir con otro (el parpadeo). */
  hacer(gesto: Gesto, fondo = false): void {
    if (this.sinMovimiento() || this.host.closest('.ld--quieta') || (this.ocupada && !fondo)) return;
    const fin = this.animar(gesto);
    if (fondo || !fin) return;
    this.ocupada = true;
    const soltar = () => (this.ocupada = false);
    fin.finished.then(soltar, soltar);
  }

  private animar(gesto: Gesto): Animation | undefined {
    const mover = (pieza: string, pasos: Keyframe[], duracion: number, extra: KeyframeAnimationOptions = {}) =>
      this.host.querySelector(pieza)?.animate(pasos, { duration: duracion, easing: SUAVE, ...extra });
    const giros = (...grados: number[]) => grados.map((g) => ({ transform: `rotate(${g}deg)` }));
    const mano = this.traje() === 'asesora' ? 0.75 : 1;
    const ola = (duracion: number) => mover('.h-brazo', giros(0, -24 * mano, 16 * mano, -24 * mano, 16 * mano, -24 * mano, 12 * mano, 0), duracion);
    const antenas = (duracion: number) => {
      mover('.h-antI', giros(0, -9, 6, -7, 4, 0), duracion);
      mover('.h-antD', giros(0, 9, -6, 7, -4, 0), duracion);
    };
    switch (gesto) {
      case 'saludar':
        antenas(1900);
        mover('.h-cabeza', giros(0, 5, 5, 3, 0), 1900);
        return ola(1900);
      case 'saltar':
        antenas(1100);
        ola(1100);
        mover('.h-izq', giros(0, 34, 40, -8, 0), 1000);
        return mover(
          '.h-todo',
          [
            { transform: 'none' },
            { transform: 'scale(1.06, 0.9)', offset: 0.18 },
            { transform: 'translateY(-15%) scale(0.96, 1.05)', offset: 0.45 },
            { transform: 'none', offset: 0.68 },
            { transform: 'scale(1.05, 0.93)', offset: 0.78 },
            { transform: 'none' },
          ],
          1000,
        );
      case 'bailar':
        antenas(2200);
        mover('.h-izq', giros(0, 26, -10, 26, -10, 26, -10, 0), 2200);
        mover('.h-brazo', giros(0, 18, -20, 18, -20, 18, -20, 0), 2200);
        mover('.h-cabeza', giros(0, 8, -8, 8, -8, 8, -8, 0), 2200);
        return mover(
          '.h-todo',
          [0, -5, 5, -5, 5, -5, 5, 0].map((g, i) => ({ transform: `translateY(${g ? (i % 2 ? -2 : 0) : 0}%) rotate(${g}deg)` })),
          2200,
        );
      case 'girar':
        antenas(1200);
        return mover(
          '.h-todo',
          [
            { transform: 'scale(1)' },
            { transform: 'scale(1.05, 0.92)', offset: 0.16 },
            { transform: 'translateY(-12%) scaleX(-1)', offset: 0.42 },
            { transform: 'translateY(-9%) scaleX(1)', offset: 0.66 },
            { transform: 'scale(1.05, 0.93)', offset: 0.84 },
            { transform: 'scale(1)' },
          ],
          1200,
        );
      case 'asentir':
        antenas(1300);
        return mover('.h-cabeza', [0, 3, 0, 3, 0].map((y) => ({ transform: `translateY(${y / 2}%)` })), 1300);
      case 'guinar':
        mover('.h-cabeza', giros(0, 9, 9, 0), 1100);
        return mover('.h-parpado--der', [{ transform: 'scaleY(0)' }, { transform: 'scaleY(1)', offset: 0.2 }, { transform: 'scaleY(1)', offset: 0.75 }, { transform: 'scaleY(0)' }], 1100);
      case 'antenas':
        antenas(1300);
        return mover('.h-cabeza', giros(0, -5, -5, 0), 1300);
      case 'parpadear':
        for (const p of Array.from(this.host.querySelectorAll('.h-parpado')))
          p.animate([{ transform: 'scaleY(0)' }, { transform: 'scaleY(1)' }, { transform: 'scaleY(0)' }], 190);
        return undefined;
    }
  }

  /** La cabeza se inclina hacia el puntero. */
  private mirar(e: PointerEvent): void {
    const mira = this.host.querySelector<HTMLElement>('.h-mira');
    if (!mira || e.pointerType !== 'mouse' || this.host.closest('.ld--quieta')) return;
    const r = this.host.getBoundingClientRect();
    const limitar = (n: number) => Math.max(-1, Math.min(1, n));
    const x = limitar((e.clientX - (r.left + r.width / 2)) / 420);
    const y = limitar((e.clientY - (r.top + r.height * 0.35)) / 420);
    mira.style.transform = `translate(${(x * 1.6).toFixed(2)}%, ${(y * 0.7).toFixed(2)}%) rotate(${(x * 7).toFixed(1)}deg)`;
  }

  private repetir(accion: () => void, minimo: number, maximo: number): void {
    const indice = this.relojes.push(setTimeout(() => undefined)) - 1;
    const programar = () =>
      (this.relojes[indice] = setTimeout(
        () => {
          accion();
          programar();
        },
        minimo + Math.random() * (maximo - minimo),
      ));
    programar();
  }

  private parar(): void {
    for (const reloj of this.relojes) clearTimeout(reloj);
    this.relojes = [];
  }

  private sinMovimiento(): boolean {
    return typeof matchMedia === 'undefined' || matchMedia('(prefers-reduced-motion: reduce)').matches;
  }
}
