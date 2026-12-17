import { Component } from '@angular/core';
import { RouterLink } from '@angular/router';
import { AuthPreviewComponent } from './auth-preview.component';

/** Dirección que no existe. El servidor web la entrega con el código 404. */
@Component({
  selector: 'app-no-encontrada-page',
  imports: [RouterLink, AuthPreviewComponent],
  template: `
    <div class="authLayout">
      <main class="authLado">
        <div class="authCard">
          <h1>No encontramos esta página</h1>
          <p>Puede que el enlace esté incompleto o que la página haya cambiado de lugar.</p>
          <div class="accionesPaso">
            <a routerLink="/iniciar-sesion" class="btnOutline">Iniciar sesión</a>
            <a routerLink="/" class="btnPrimario btnBtn">Ir al inicio</a>
          </div>
        </div>
      </main>
      <aside class="authPanel">
        <h2>Tu comunidad sigue aquí</h2>
        <p>Vuelve al inicio para invitar, aprender y seguir sumando puntos.</p>
        <app-auth-preview badgeLabel="Tu comunidad" badgeValue="Te espera" />
      </aside>
    </div>
  `,
})
export class NoEncontradaPage {}
