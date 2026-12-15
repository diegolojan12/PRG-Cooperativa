import { Component } from '@angular/core';
import { MuroComponent } from './muro.component';

/** Sección Comunidad del socio: el muro completo (HU-047, HU-048). */
@Component({
  selector: 'app-comunidad-page',
  imports: [MuroComponent],
  template: `
    <div class="cm-una-columna">
      <div class="s-page-heading">
        <div>
          <span class="s-eyebrow muted">TU ESPACIO SUMA</span>
          <h1>Comunidad</h1>
          <p>Comparte con otros socios y entérate de las novedades de la Cooperativa.</p>
        </div>
      </div>
      <app-muro />
    </div>
  `,
})
export class ComunidadPage {}
