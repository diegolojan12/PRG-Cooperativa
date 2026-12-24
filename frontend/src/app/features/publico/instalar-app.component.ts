import { isPlatformServer } from '@angular/common';
import { Component, PLATFORM_ID, computed, inject, signal } from '@angular/core';
import { InstalarAppService } from '../../core/pwa/instalar-app.service';
import { IconComponent } from '../../shared/icon/icon.component';

/**
 * Botón «Instalar app» de la portada (junto a «Empieza a referir»).
 * En Chrome, Edge y Samsung Internet abre directamente el diálogo de instalación del navegador.
 * En iPhone abre la hoja «Compartir», donde está «Agregar a inicio» (Apple no permite más).
 * Si el navegador no instala apps (Firefox), explica con cuál hacerlo. No aparece si SUMA ya está instalada.
 */
@Component({
  selector: 'app-instalar-app',
  imports: [IconComponent],
  host: { class: 'ld-instalar-host' },
  template: `
    @if (visible()) {
      <button type="button" class="ld-btn ld-btn--borde" data-magnetico [class.ld-instalar--reserva]="alGenerar" (click)="pulsar()">
        <span>Instalar app</span><app-icon name="download" />
      </button>
    }
    <p class="ld-instalar__estado" role="status">{{ mensaje() }}</p>
  `,
})
export class InstalarAppComponent {
  private readonly servicio = inject(InstalarAppService);
  protected readonly mensaje = signal('');
  /** Al generar la página aún no se sabe el navegador: se reserva el espacio para que nada salte. */
  protected readonly alGenerar = isPlatformServer(inject(PLATFORM_ID));
  protected readonly visible = computed(() => this.alGenerar || this.servicio.forma() !== 'ninguna');

  protected async pulsar(): Promise<void> {
    const resultado = await this.servicio.instalar();
    this.mensaje.set(
      {
        instalada: 'Listo: SUMA se está instalando en tu equipo.',
        cancelada: '',
        compartir: 'Elige «Agregar a inicio» para tener SUMA junto a tus apps.',
        'otro-navegador': 'Este navegador no instala apps. Abre SUMA en Chrome o Edge y toca «Instalar app».',
        'no-lista': 'Tu navegador está preparando la instalación. Vuelve a tocar «Instalar app» en unos segundos.',
      }[resultado],
    );
  }
}
