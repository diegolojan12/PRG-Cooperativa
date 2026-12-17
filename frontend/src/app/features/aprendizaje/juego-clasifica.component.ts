import { Component, ElementRef, computed, input, output, signal, viewChild } from '@angular/core';
import { IconComponent } from '../../shared/icon/icon.component';
import { ContenidoClasifica } from './aprendizaje.api';

/**
 * Clasifica: cada tarjeta se arrastra a su canasta. Funciona con mouse y con el dedo (eventos de
 * puntero) y, para teclado o lector de pantalla, cada canasta es también un botón (WCAG 2.5.7).
 */
@Component({
  selector: 'app-juego-clasifica',
  imports: [IconComponent],
  template: `
    <div class="jc">
      <p class="j-progreso">
        <span>Tarjeta {{ Math.min(indice() + 1, total()) }} de {{ total() }}</span>
        <span class="j-progreso__barra" aria-hidden="true"><span [style.width.%]="(respuestas().length / total()) * 100"></span></span>
      </p>

      <div class="jc__mesa">
        @if (actual(); as t) {
          <div
            #tarjeta
            class="jc__tarjeta"
            [class.arrastrando]="arrastre()"
            [class.sale]="!!feedback()"
            [style.transform]="arrastre() ? 'translate(' + arrastre()!.x + 'px,' + arrastre()!.y + 'px) rotate(' + arrastre()!.x / 30 + 'deg)' : null"
            (pointerdown)="tomar($event)"
            (pointermove)="mover($event)"
            (pointerup)="soltar($event)"
            (pointercancel)="cancelar()"
            aria-hidden="true"
          >
            <app-icon name="capas" />
            <span>{{ t.texto }}</span>
            <small>Arrástrala a una canasta</small>
          </div>
          <p class="s-sr-only" aria-live="polite">Tarjeta: {{ t.texto }}. Elige su canasta.</p>
        }
      </div>

      <div class="jc__canastas" role="group" aria-label="Canastas">
        @for (c of contenido().canastas; track $index; let i = $index) {
          <button
            type="button"
            class="jc__canasta"
            [attr.data-canasta]="i"
            [attr.data-color]="i"
            [class.encima]="encima() === i"
            [class.recibe]="feedback()?.canasta === i"
            [disabled]="!!feedback() || !actual()"
            (click)="elegir(i)"
          >
            <span class="jc__canasta-icono" aria-hidden="true"><app-icon [name]="iconos[i]" /></span>
            <strong>{{ c.nombre }}</strong>
            <small>{{ contar(i) }} {{ contar(i) === 1 ? 'tarjeta' : 'tarjetas' }}</small>
            <span class="s-sr-only">: poner aquí la tarjeta</span>
          </button>
        }
      </div>

      <div aria-live="polite">
        @if (feedback(); as f) {
          <div class="g-feedback" [attr.data-tono]="f.ok ? 'ok' : 'mal'" tabindex="-1" #retro>
            <strong>{{ f.ok ? '¡Bien!' : 'Va en «' + contenido().canastas[f.correcta].nombre + '».' }}</strong>
            {{ f.explicacion }}
          </div>
          <div class="g-acciones">
            <button type="button" class="s-primary" (click)="siguiente()">
              {{ indice() + 1 < total() ? 'Siguiente tarjeta' : 'Ver resultado' }}
            </button>
          </div>
        }
      </div>
    </div>
  `,
})
export class JuegoClasificaComponent {
  readonly contenido = input.required<ContenidoClasifica>();
  readonly terminar = output<{ respuestas: number[] }>();
  protected readonly Math = Math;
  protected readonly iconos = ['check', 'lucide-x-circulo', 'lucide-objetivo'];
  private tarjeta = viewChild<ElementRef<HTMLElement>>('tarjeta');
  private retro = viewChild<ElementRef<HTMLElement>>('retro');

  /** Orden barajado una vez: índice dentro del contenido original. */
  private readonly orden = computed(() => {
    const idx = this.contenido().tarjetas.map((_, i) => i);
    for (let i = idx.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [idx[i], idx[j]] = [idx[j], idx[i]];
    }
    return idx;
  });
  readonly indice = signal(0);
  readonly respuestas = signal<{ tarjeta: number; canasta: number }[]>([]);
  readonly total = computed(() => this.contenido().tarjetas.length);
  readonly actual = computed(() => (this.indice() < this.total() ? this.contenido().tarjetas[this.orden()[this.indice()]] : null));
  readonly feedback = signal<{ ok: boolean; correcta: number; canasta: number; explicacion: string } | null>(null);
  readonly arrastre = signal<{ x: number; y: number; id: number; x0: number; y0: number } | null>(null);
  readonly encima = signal<number | null>(null);

  contar(canasta: number): number {
    return this.respuestas().filter((r) => r.canasta === canasta).length;
  }

  elegir(canasta: number): void {
    const t = this.actual();
    if (!t || this.feedback()) return;
    this.respuestas.update((r) => [...r, { tarjeta: this.orden()[this.indice()], canasta }]);
    this.feedback.set({ ok: canasta === t.canasta, correcta: t.canasta, canasta, explicacion: t.explicacion });
    setTimeout(() => this.retro()?.nativeElement.focus());
  }

  siguiente(): void {
    this.feedback.set(null);
    if (this.indice() + 1 < this.total()) {
      this.indice.update((i) => i + 1);
      // El foco vuelve a la primera canasta para seguir con el teclado.
      setTimeout(() => document.querySelector<HTMLElement>('.jc__canasta')?.focus());
      return;
    }
    this.indice.set(this.total());
    const porTarjeta: number[] = [];
    for (const r of this.respuestas()) porTarjeta[r.tarjeta] = r.canasta;
    this.terminar.emit({ respuestas: porTarjeta });
  }

  /* ---------- Arrastrar con mouse o dedo ---------- */
  tomar(e: PointerEvent): void {
    if (this.feedback()) return;
    (e.target as HTMLElement).setPointerCapture?.(e.pointerId);
    this.arrastre.set({ x: 0, y: 0, id: e.pointerId, x0: e.clientX, y0: e.clientY });
  }
  mover(e: PointerEvent): void {
    const a = this.arrastre();
    if (!a || a.id !== e.pointerId) return;
    this.arrastre.set({ ...a, x: e.clientX - a.x0, y: e.clientY - a.y0 });
    this.encima.set(this.canastaEn(e.clientX, e.clientY));
  }
  soltar(e: PointerEvent): void {
    const a = this.arrastre();
    if (!a) return;
    const destino = this.canastaEn(e.clientX, e.clientY);
    this.cancelar();
    if (destino !== null) this.elegir(destino);
  }
  cancelar(): void {
    this.arrastre.set(null);
    this.encima.set(null);
  }
  private canastaEn(x: number, y: number): number | null {
    const el = this.tarjeta()?.nativeElement;
    if (el) el.style.pointerEvents = 'none';
    const debajo = document.elementFromPoint(x, y)?.closest<HTMLElement>('[data-canasta]');
    if (el) el.style.pointerEvents = '';
    return debajo ? Number(debajo.dataset['canasta']) : null;
  }
}
