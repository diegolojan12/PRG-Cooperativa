import { Component, computed, inject, signal } from '@angular/core';
import { InstalarAppService } from '../../core/pwa/instalar-app.service';
import { IconComponent } from '../../shared/icon/icon.component';
import { ModalComponent } from '../../shared/modal/modal.component';

/**
 * Invitación a instalar SUMA como app, al inicio de la portada.
 * Si el navegador lo permite instala con un toque; en iPhone y en otros celulares
 * abre los pasos (InstalarAyudaComponent). No aparece si SUMA ya está instalada
 * o si el equipo no la admite.
 */
@Component({
  selector: 'app-instalar-app',
  imports: [IconComponent],
  host: { class: 'ld-instalar-host' },
  template: `
    @if (visible()) {
      <div class="ld-instalar" role="region" aria-labelledby="ld-instalar-titulo">
        <img class="ld-instalar__icono" src="icons/icon-96x96.png" alt="" width="48" height="48" />
        <div class="ld-instalar__texto">
          <strong id="ld-instalar-titulo">{{ movil ? 'Lleva SUMA en tu celular' : 'Instala SUMA en tu equipo' }}</strong>
          <span>Instálala gratis y ábrela como una app, sin entrar al navegador.</span>
        </div>
        <button type="button" class="ld-btn ld-btn--amarillo ld-btn--chico ld-instalar__boton" (click)="pulsar()">
          <app-icon name="download" /><span>Instalar app</span>
        </button>
      </div>
    }
    <p class="ld-instalar__estado" role="status">{{ mensaje() }}</p>
  `,
})
export class InstalarAppComponent {
  private readonly servicio = inject(InstalarAppService);
  protected readonly mensaje = signal('');
  protected readonly movil = typeof matchMedia !== 'undefined' && matchMedia('(pointer: coarse)').matches;
  protected readonly visible = computed(() => this.servicio.forma() !== 'ninguna');

  protected async pulsar(): Promise<void> {
    if (this.servicio.forma() !== 'directa') {
      this.servicio.ayuda.set(true);
      return;
    }
    const aceptada = await this.servicio.instalar();
    this.mensaje.set(aceptada ? 'Listo: SUMA se está instalando en tu equipo.' : '');
  }
}

/**
 * Pasos para instalar cuando el navegador no tiene botón propio. Va en la raíz de la página
 * (fuera de la portada animada) para que el diálogo cubra toda la pantalla.
 */
@Component({
  selector: 'app-instalar-ayuda',
  imports: [IconComponent, ModalComponent],
  template: `
    @if (servicio.ayuda()) {
      <app-modal idTitulo="ld-instalar-ayuda" (cerrar)="servicio.ayuda.set(false)">
        <h2 id="ld-instalar-ayuda" class="ld-instalar-ayuda__titulo">Instala SUMA en tu celular</h2>
        @if (servicio.forma() === 'ios') {
          <ol class="ld-instalar-ayuda__pasos">
            <li>Abre esta página en <strong>Safari</strong>.</li>
            <li>Toca <strong>Compartir</strong> <app-icon name="lucide-compartir" /> en la barra de abajo.</li>
            <li>Elige <strong>Agregar a inicio</strong> y luego <strong>Agregar</strong>.</li>
          </ol>
        } @else {
          <ol class="ld-instalar-ayuda__pasos">
            <li>Abre el menú del navegador (los <strong>tres puntos</strong>, arriba o abajo).</li>
            <li>Elige <strong>Instalar app</strong> o <strong>Agregar a pantalla de inicio</strong>.</li>
            <li>Confirma. SUMA aparecerá junto a tus otras apps.</li>
          </ol>
        }
        <p class="ld-instalar-ayuda__nota">No ocupa espacio como una app de tienda y siempre tendrás la última versión.</p>
        <div class="ld-instalar-ayuda__acciones">
          <button type="button" class="ld-btn ld-btn--tinta ld-btn--chico" (click)="servicio.ayuda.set(false)">Entendido</button>
        </div>
      </app-modal>
    }
  `,
})
export class InstalarAyudaComponent {
  protected readonly servicio = inject(InstalarAppService);
}
