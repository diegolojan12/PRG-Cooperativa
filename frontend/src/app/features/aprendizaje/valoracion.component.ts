import { Component, computed, input } from '@angular/core';
import { IconComponent } from '../../shared/icon/icon.component';
import { Valoracion } from './aprendizaje.api';
import { decimal } from '../../shared/fechas';

/** Promedio de estrellas de la comunidad (HU-061), con texto equivalente para lectores de pantalla. */
@Component({
  selector: 'app-valoracion',
  imports: [IconComponent],
  template: `
    @if (valoracion().total) {
      <span class="a-valoracion">
        <span class="s-sr-only">Valoración {{ texto() }} de 5, {{ opiniones() }}</span>
        <strong aria-hidden="true">{{ texto() }}</strong>
        <span class="a-valoracion__estrellas" aria-hidden="true">
          @for (n of [1, 2, 3, 4, 5]; track n) {
            <app-icon name="lucide-estrella" [attr.data-on]="n <= redondeo()" />
          }
        </span>
        <span aria-hidden="true">({{ opiniones() }})</span>
      </span>
    } @else {
      <span class="a-valoracion a-valoracion--nueva">Aún sin calificaciones</span>
    }
  `,
})
export class ValoracionComponent {
  readonly valoracion = input.required<Valoracion>();
  readonly texto = computed(() => decimal(this.valoracion().promedio));
  readonly redondeo = computed(() => Math.round(this.valoracion().promedio));
  readonly opiniones = computed(() => (this.valoracion().total === 1 ? '1 opinión' : this.valoracion().total + ' opiniones'));
}
