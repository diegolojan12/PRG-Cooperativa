import { DecimalPipe } from '@angular/common';
import { Component, computed, input, signal } from '@angular/core';
import { IconComponent } from '../../shared/icon/icon.component';
import { GuayacanArbolComponent, etapaDeNivel } from './guayacan-arbol.component';
import { Nivel } from './sprint4.api';

/** Etapas del guayacán, el árbol que tiñe de amarillo los bosques secos de Loja. */
const ETAPAS = [
  { icono: 'lucide-brote', texto: 'Todo empieza aquí: te uniste a SUMA y plantaste tu semilla.' },
  { icono: 'lucide-brote', texto: 'Tus primeras actividades hacen brotar tu guayacán.' },
  { icono: 'lucide-brote', texto: 'Echas raíces: tu constancia en SUMA ya se nota.' },
  { icono: 'lucide-arbol', texto: 'Tu guayacán crece firme y empieza a florecer.' },
  { icono: 'lucide-arbol', texto: 'Llegaste a lo más alto: tu guayacán florece y forma un bosque amarillo.' },
];

/**
 * Todos los niveles como las etapas de crecimiento de un guayacán (HU-062). Cada nivel es un botón:
 * al elegirlo, la ilustración muestra esa etapa y el detalle dice si ya la alcanzaste.
 */
@Component({
  selector: 'app-niveles-guayacan',
  imports: [DecimalPipe, IconComponent, GuayacanArbolComponent],
  template: `
    <div class="g-arbol">
      <figure class="g-arbol__escena">
        <app-guayacan-arbol [etapa]="etapa()" [etiqueta]="'Guayacán en la etapa ' + seleccionado().nombre" />
        <figcaption>
          <span class="g-arbol__etapa-num">Etapa {{ etapa() + 1 }} de 5</span>
          <strong>{{ seleccionado().nombre }}</strong>
          <span>{{ texto() }}</span>
          <span class="g-arbol__meta" [attr.data-estado]="estado(elegido())">
            @switch (estado(elegido())) {
              @case ('actual') { <app-icon name="lucide-estrella" />Estás aquí }
              @case ('logrado') { <app-icon name="check" />Ya lo alcanzaste }
              @default { <app-icon name="lucide-objetivo" />Te faltan {{ seleccionado().umbral - acumulado() | number }} pts }
            }
          </span>
        </figcaption>
      </figure>

      <div class="g-arbol__lista">
        <p class="g-arbol__total">Tienes <strong>{{ acumulado() | number }} pts</strong> acumulados.</p>
        <ol>
          @for (n of ordenados(); track n.nombre; let i = $index) {
            <li [attr.data-estado]="estado(i)">
              <button type="button" [attr.aria-pressed]="i === elegido()" (click)="eleccion.set(i)">
                <span class="g-arbol__punto"><app-icon [name]="icono(i)" /></span>
                <span class="g-arbol__nombre">
                  {{ n.nombre }}
                  <small>Desde {{ n.umbral | number }} pts</small>
                </span>
                <span class="g-arbol__chip">
                  @switch (estado(i)) {
                    @case ('actual') { Tu nivel }
                    @case ('logrado') { Logrado }
                    @default { Te faltan {{ n.umbral - acumulado() | number }} pts }
                  }
                </span>
              </button>
            </li>
          }
        </ol>
      </div>
    </div>
  `,
})
export class NivelesGuayacanComponent {
  readonly niveles = input.required<Nivel[]>();
  readonly acumulado = input(0);

  readonly ordenados = computed(() => [...this.niveles()].sort((a, b) => a.umbral - b.umbral));
  /** Índice del nivel en que está hoy el socio. */
  readonly actual = computed(() => {
    let indice = 0;
    this.ordenados().forEach((n, i) => {
      if (this.acumulado() >= n.umbral) indice = i;
    });
    return indice;
  });
  protected readonly eleccion = signal<number | null>(null);
  readonly elegido = computed(() => this.eleccion() ?? this.actual());
  readonly seleccionado = computed(() => this.ordenados()[this.elegido()] ?? { nombre: '', umbral: 0 });
  /** Con más o menos de 5 niveles, cada uno se reparte entre las 5 etapas del árbol. */
  readonly etapa = computed(() => etapaDeNivel(this.elegido(), this.ordenados().length));
  readonly texto = computed(() => ETAPAS[this.etapa()].texto);

  estado(i: number): 'actual' | 'logrado' | 'pendiente' {
    if (i === this.actual()) return 'actual';
    return i < this.actual() ? 'logrado' : 'pendiente';
  }
  icono(i: number): string {
    return ETAPAS[etapaDeNivel(i, this.ordenados().length)].icono;
  }
}
