import { DecimalPipe } from '@angular/common';
import { Component, ElementRef, computed, input, output, signal, viewChild } from '@angular/core';
import { IconComponent } from '../../shared/icon/icon.component';
import { ContenidoSimulador, Efecto, OpcionSimulador } from './aprendizaje.api';

/**
 * Simulador del mes: una historia en la que cada decisión mueve tres medidores (dinero disponible,
 * ahorro y deuda). Al elegir se explica por qué la opción ayuda o no.
 */
@Component({
  selector: 'app-juego-simulador',
  imports: [DecimalPipe, IconComponent],
  template: `
    <div class="js">
      <p class="j-progreso">
        <span>Situación {{ Math.min(indice() + 1, total()) }} de {{ total() }}</span>
        <span class="j-progreso__barra" aria-hidden="true"><span [style.width.%]="(elecciones().length / total()) * 100"></span></span>
      </p>

      <dl class="js__medidores" [attr.aria-label]="'Situación de ' + contenido().personaje">
        <div class="js__medidor" data-tipo="dinero" [class.cambia]="cambio()?.dinero">
          <dt><app-icon name="lucide-monedas" />Dinero disponible</dt>
          <dd>USD {{ medidores().dinero | number: '1.0-0' }}
            @if (cambio()?.dinero; as d) {
              <span class="js__delta" [attr.data-signo]="d > 0 ? 'mas' : 'menos'">{{ d > 0 ? '+' : '' }}{{ d }}</span>
            }
          </dd>
          <span class="js__barra" aria-hidden="true"><span [style.width.%]="porcentaje(medidores().dinero)"></span></span>
        </div>
        <div class="js__medidor" data-tipo="ahorro" [class.cambia]="cambio()?.ahorro">
          <dt><app-icon name="lucide-brote" />Ahorro</dt>
          <dd>USD {{ medidores().ahorro | number: '1.0-0' }}
            @if (cambio()?.ahorro; as d) {
              <span class="js__delta" [attr.data-signo]="d > 0 ? 'mas' : 'menos'">{{ d > 0 ? '+' : '' }}{{ d }}</span>
            }
          </dd>
          <span class="js__barra" aria-hidden="true"><span [style.width.%]="porcentaje(medidores().ahorro)"></span></span>
        </div>
        <div class="js__medidor" data-tipo="deuda" [class.cambia]="cambio()?.deuda">
          <dt><app-icon name="lucide-tarjeta" />Deuda</dt>
          <dd>USD {{ medidores().deuda | number: '1.0-0' }}
            @if (cambio()?.deuda; as d) {
              <span class="js__delta" [attr.data-signo]="d > 0 ? 'menos' : 'mas'">{{ d > 0 ? '+' : '' }}{{ d }}</span>
            }
          </dd>
          <span class="js__barra" aria-hidden="true"><span [style.width.%]="porcentaje(medidores().deuda)"></span></span>
        </div>
      </dl>

      @if (actual(); as s) {
        <section class="js__escena" aria-labelledby="jsTitulo">
          <span class="js__personaje" aria-hidden="true">{{ contenido().personaje.charAt(0) }}</span>
          <div>
            <h2 id="jsTitulo" tabindex="-1" #titulo>{{ s.titulo }}</h2>
            <p>{{ s.texto }}</p>
          </div>
        </section>
        <div class="js__opciones" role="group" aria-labelledby="jsTitulo">
          @for (o of s.opciones; track $index; let i = $index) {
            <button
              type="button"
              class="js__opcion"
              [disabled]="!!elegida()"
              [attr.data-estado]="estadoOpcion(o, i)"
              (click)="elegir(i)"
            >
              <b aria-hidden="true">{{ 'ABC'[i] }}</b>{{ o.texto }}
            </button>
          }
        </div>
        <div aria-live="polite">
          @if (elegida(); as o) {
            <div class="g-feedback" [attr.data-tono]="o.recomendada ? 'ok' : 'mal'" tabindex="-1" #retro>
              <strong>{{ o.recomendada ? '¡Buena decisión!' : 'Hay una opción mejor.' }}</strong>
              {{ o.explicacion }}
            </div>
            <div class="g-acciones">
              <button type="button" class="s-primary" (click)="siguiente()">
                {{ indice() + 1 < total() ? 'Siguiente situación' : 'Ver cómo terminó el mes' }}
              </button>
            </div>
          }
        </div>
      }
    </div>
  `,
})
export class JuegoSimuladorComponent {
  readonly contenido = input.required<ContenidoSimulador>();
  readonly terminar = output<{ respuestas: number[]; medidores: Efecto }>();
  protected readonly Math = Math;
  private titulo = viewChild<ElementRef<HTMLElement>>('titulo');
  private retro = viewChild<ElementRef<HTMLElement>>('retro');

  readonly indice = signal(0);
  readonly elecciones = signal<number[]>([]);
  readonly elegida = signal<OpcionSimulador | null>(null);
  readonly cambio = signal<Efecto | null>(null);
  readonly total = computed(() => this.contenido().situaciones.length);
  readonly actual = computed(() => this.contenido().situaciones[this.indice()] ?? null);
  /** Estado de los medidores después de cada decisión (el primero es el inicio del mes). */
  private readonly historia = computed(() => {
    const estados: Efecto[] = [{ dinero: this.contenido().ingreso, ahorro: 0, deuda: 0 }];
    this.elecciones().forEach((op, i) => estados.push(aplicar(estados[i], this.contenido().situaciones[i].opciones[op].efecto)));
    return estados;
  });
  readonly medidores = computed(() => this.historia().at(-1)!);

  porcentaje(valor: number): number {
    return Math.max(0, Math.min(100, (valor / this.contenido().ingreso) * 100));
  }

  estadoOpcion(o: OpcionSimulador, i: number): string | null {
    if (!this.elegida()) return null;
    if (o.recomendada) return 'correcta';
    return this.elecciones()[this.indice()] === i ? 'incorrecta' : null;
  }

  elegir(i: number): void {
    const s = this.actual();
    if (!s || this.elegida()) return;
    this.elecciones.update((l) => [...l, i]);
    this.elegida.set(s.opciones[i]);
    const [antes, despues] = this.historia().slice(-2);
    this.cambio.set({ dinero: despues.dinero - antes.dinero, ahorro: despues.ahorro - antes.ahorro, deuda: despues.deuda - antes.deuda });
    setTimeout(() => this.retro()?.nativeElement.focus());
  }

  siguiente(): void {
    this.elegida.set(null);
    this.cambio.set(null);
    if (this.indice() + 1 < this.total()) {
      this.indice.update((i) => i + 1);
      setTimeout(() => this.titulo()?.nativeElement.focus());
      return;
    }
    this.terminar.emit({ respuestas: this.elecciones(), medidores: this.medidores() });
  }
}

/**
 * Aplica el efecto de una decisión sin dejar saldos negativos: si el ahorro no alcanza, lo que falta
 * sale del dinero disponible; y si el dinero tampoco alcanza, la diferencia se vuelve deuda.
 */
function aplicar(m: Efecto, e: Efecto): Efecto {
  let { dinero, ahorro, deuda } = { dinero: m.dinero + e.dinero, ahorro: m.ahorro + e.ahorro, deuda: m.deuda + e.deuda };
  if (ahorro < 0) {
    dinero += ahorro;
    ahorro = 0;
  }
  if (dinero < 0) {
    deuda -= dinero;
    dinero = 0;
  }
  return { dinero, ahorro, deuda: Math.max(0, deuda) };
}
