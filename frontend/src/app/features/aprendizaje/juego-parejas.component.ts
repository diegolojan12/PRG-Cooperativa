import { Component, computed, input, output, signal } from '@angular/core';
import { IconComponent } from '../../shared/icon/icon.component';
import { ContenidoParejas } from './aprendizaje.api';

const barajar = <T,>(lista: T[]) => {
  const c = [...lista];
  for (let i = c.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [c[i], c[j]] = [c[j], c[i]];
  }
  return c;
};

/**
 * Parejas: elige un concepto y luego su significado. Todo son botones, así que se juega igual con
 * mouse, dedo o teclado; el resultado de cada intento se anuncia al lector de pantalla.
 */
@Component({
  selector: 'app-juego-parejas',
  imports: [IconComponent],
  template: `
    <div class="jp">
      <p class="j-progreso">
        <span>{{ hechas().size }} de {{ total() }} parejas · {{ intentos() }} intento(s)</span>
        <span class="j-progreso__barra" aria-hidden="true"><span [style.width.%]="(hechas().size / total()) * 100"></span></span>
      </p>
      <p class="jp__ayuda">Toca un concepto y después su significado.</p>

      <div class="jp__tablero">
        <div class="jp__columna" role="group" aria-label="Conceptos">
          @for (i of conceptos(); track i) {
            <button
              type="button"
              class="jp__ficha jp__ficha--concepto"
              [attr.aria-pressed]="elegido() === i"
              [class.hecha]="hechas().has(i)"
              [class.error]="fallo()?.concepto === i"
              [disabled]="hechas().has(i)"
              (click)="elegir(i)"
            >
              @if (hechas().has(i)) {
                <app-icon name="check" />
              }
              {{ contenido().parejas[i].concepto }}
            </button>
          }
        </div>
        <div class="jp__columna" role="group" aria-label="Significados">
          @for (i of definiciones(); track i) {
            <button
              type="button"
              class="jp__ficha"
              [class.hecha]="hechas().has(i)"
              [class.error]="fallo()?.definicion === i"
              [disabled]="hechas().has(i) || elegido() === null"
              (click)="unir(i)"
            >
              {{ contenido().parejas[i].definicion }}
            </button>
          }
        </div>
      </div>
      <p class="s-sr-only" aria-live="assertive">{{ anuncio() }}</p>
    </div>
  `,
})
export class JuegoParejasComponent {
  readonly contenido = input.required<ContenidoParejas>();
  readonly terminar = output<{ respuestas: number[]; intentos: number }>();

  readonly total = computed(() => this.contenido().parejas.length);
  readonly conceptos = computed(() => barajar(this.contenido().parejas.map((_, i) => i)));
  readonly definiciones = computed(() => barajar(this.contenido().parejas.map((_, i) => i)));
  readonly elegido = signal<number | null>(null);
  readonly hechas = signal(new Set<number>());
  readonly intentos = signal(0);
  readonly fallo = signal<{ concepto: number; definicion: number } | null>(null);
  readonly anuncio = signal('');

  elegir(i: number): void {
    this.elegido.set(this.elegido() === i ? null : i);
    this.fallo.set(null);
    if (this.elegido() !== null) this.anuncio.set('Elegiste ' + this.contenido().parejas[i].concepto + '. Ahora elige su significado.');
  }

  unir(definicion: number): void {
    const concepto = this.elegido();
    if (concepto === null) return;
    this.intentos.update((n) => n + 1);
    if (concepto === definicion) {
      this.hechas.update((s) => new Set(s).add(concepto));
      this.elegido.set(null);
      this.anuncio.set('¡Pareja correcta! ' + this.contenido().parejas[concepto].concepto + '.');
      if (this.hechas().size === this.total()) {
        setTimeout(() => this.terminar.emit({ respuestas: [], intentos: this.intentos() }), 600);
        return;
      }
      // El foco pasa al siguiente concepto pendiente.
      setTimeout(() => document.querySelector<HTMLElement>('.jp__ficha--concepto:not(:disabled)')?.focus());
    } else {
      this.fallo.set({ concepto, definicion });
      this.anuncio.set('No es su pareja. Intenta con otro significado.');
      setTimeout(() => this.fallo.set(null), 700);
    }
  }
}
