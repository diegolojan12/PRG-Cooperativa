import { Component, OnInit, inject, signal } from '@angular/core';
import { firstValueFrom } from 'rxjs';
import { SessionStore } from '../../core/auth/session.store';
import { leerError } from '../../core/http/api-error';
import { AvisoService } from '../../core/ui/aviso.service';
import { IconComponent } from '../../shared/icon/icon.component';
import { EnvioFormulario } from '../../shared/envio-formulario';
import { AccionModeracion, ComunidadApi, ContenidoReportado, haceCuanto } from './comunidad.api';
import { MuroComponent } from './muro.component';

const HECHO: Record<AccionModeracion, string> = {
  OCULTAR: 'Contenido oculto.',
  RESTAURAR: 'Contenido visible.',
  ELIMINAR: 'Contenido eliminado.',
};

/** Publicaciones oficiales (HU-049) y, para administración, la moderación de reportes (HU-050). */
@Component({
  selector: 'app-publicaciones-page',
  imports: [IconComponent, MuroComponent],
  template: `
    <div class="s-page-heading">
      <div>
        <span class="s-eyebrow muted">GESTIONA LA COMUNIDAD</span>
        <h1>Publicaciones</h1>
        <p>Comparte contenido oficial, fíjalo arriba del muro y conversa con los socios.</p>
      </div>
    </div>
    @if (esAdmin) {
      <div class="g-tabs" role="tablist" aria-label="Secciones de publicaciones">
        <button type="button" role="tab" [attr.aria-selected]="ver() === 'muro'" (click)="ver.set('muro')">Muro</button>
        <button type="button" role="tab" [attr.aria-selected]="ver() === 'reportes'" (click)="ver.set('reportes'); cargar()">
          Reportes ({{ items().length }})
        </button>
      </div>
    }
    @if (ver() === 'muro') {
      <div class="cm-una-columna"><app-muro /></div>
    } @else {
      @if (error()) {
        <div class="s-inline-empty" role="alert">
          {{ error() }} <button type="button" class="s-secondary" (click)="cargar()">Volver a intentar</button>
        </div>
      }
      <div class="g-grid" [attr.aria-busy]="cargando()">
        @for (c of items(); track c.tipo + c.id) {
          <article class="g-card">
            <div class="g-meta">
              <span class="g-pill" [attr.data-tono]="c.estado === 'OCULTA' ? 'apagado' : 'alerta'">{{
                c.estado === 'OCULTA' ? 'Oculto' : 'Visible'
              }}</span>
              <span>{{ c.tipo === 'comentario' ? 'Comentario' : 'Publicación' }} · {{ hace(c.creadoEn) }}</span>
            </div>
            <h2>{{ c.autor }}</h2>
            <p class="cm-texto">{{ c.texto }}</p>
            <p>
              <strong>{{ c.reportes }} reporte(s):</strong> {{ detalle(c) || 'ocultado por el equipo' }}
            </p>
            <div class="g-acciones">
              <button type="button" class="s-secondary" [disabled]="envio.ocupado()" (click)="decidir(c, 'RESTAURAR')">
                {{ c.estado === 'OCULTA' ? 'Restaurar' : 'Descartar reportes' }}
              </button>
              @if (c.estado === 'ACTIVA') {
                <button type="button" class="s-secondary" [disabled]="envio.ocupado()" (click)="decidir(c, 'OCULTAR')">Ocultar</button>
              }
              <button type="button" class="s-secondary" [disabled]="envio.ocupado()" (click)="decidir(c, 'ELIMINAR')">
                <app-icon name="trash" />Eliminar
              </button>
            </div>
          </article>
        } @empty {
          @if (!cargando() && !error()) {
            <div class="s-empty">
              <app-icon name="check" />
              <h3>No hay contenido por revisar</h3>
              <p>Aquí aparece lo que reporten los socios. Con 3 reportes se oculta solo.</p>
            </div>
          }
        }
      </div>
    }
  `,
})
export class PublicacionesPage implements OnInit {
  private api = inject(ComunidadApi);
  readonly envio = new EnvioFormulario(inject(AvisoService));
  readonly esAdmin = inject(SessionStore).usuario()?.esAdmin ?? false;
  readonly ver = signal<'muro' | 'reportes'>('muro');
  readonly items = signal<ContenidoReportado[]>([]);
  readonly motivos = signal<Record<string, string>>({});
  readonly cargando = signal(false);
  readonly error = signal('');
  readonly hace = haceCuanto;

  ngOnInit(): void {
    if (this.esAdmin) void this.cargar();
  }
  detalle = (c: ContenidoReportado) =>
    Object.entries(c.motivos)
      .map(([m, n]) => `${this.motivos()[m] ?? m} (${n})`)
      .join(', ');

  async cargar(): Promise<void> {
    this.cargando.set(true);
    this.error.set('');
    try {
      const r = await firstValueFrom(this.api.moderacion());
      this.items.set(r.items);
      this.motivos.set(r.motivos);
    } catch (e) {
      this.error.set(leerError(e).mensaje);
    } finally {
      this.cargando.set(false);
    }
  }
  async decidir(c: ContenidoReportado, accion: AccionModeracion): Promise<void> {
    if (accion === 'ELIMINAR' && !confirm('¿Eliminar este contenido? Su autor recibirá un aviso.')) return;
    if (await this.envio.enviar(this.api.moderar(c, accion), HECHO[accion])) void this.cargar();
  }
}
