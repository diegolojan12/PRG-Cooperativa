import { DatePipe } from '@angular/common';
import { Component, OnInit, inject, signal } from '@angular/core';
import { firstValueFrom } from 'rxjs';
import { leerError } from '../../core/http/api-error';
import { AvisoService } from '../../core/ui/aviso.service';
import { CampoComponent } from '../../shared/campo/campo.component';
import { IconComponent } from '../../shared/icon/icon.component';
import { ModalComponent } from '../../shared/modal/modal.component';
import { PaginadorComponent } from '../../shared/paginador/paginador.component';
import { AsesoriaApi, Solicitud } from './asesoria.api';
import { EnvioFormulario } from '../../shared/envio-formulario';

/**
 * Solicitudes de contacto (HU-066): bandeja del asesor comercial. Atiende a la persona por el
 * canal elegido y registra el seguimiento; para cerrar exige una nota con el resultado.
 */
@Component({
  selector: 'app-oportunidades-page',
  imports: [DatePipe, CampoComponent, IconComponent, ModalComponent, PaginadorComponent],
  template: `
    <div class="s-page-heading">
      <div>
        <span class="s-eyebrow muted">ASESORÍA COMERCIAL</span>
        <h1>Solicitudes de contacto</h1>
        <p>Socios que pidieron información de un producto. Las nuevas aparecen primero.</p>
      </div>
    </div>

    <div class="g-grid g-seccion" style="grid-template-columns: repeat(auto-fill, minmax(140px, 1fr))">
      @for (e of claves(estados()); track e) {
        <div class="g-card">
          <span class="g-meta">{{ estados()[e] }}</span>
          <strong style="font-size: 26px">{{ conteos()[e] ?? 0 }}</strong>
        </div>
      }
    </div>

    <section class="s-card s-table-card">
      <form class="s-filters" aria-label="Filtros de solicitudes" (submit)="$event.preventDefault()">
        <app-campo para="opEstado" etiqueta="Estado" ayuda="Filtra por estado.">
          <select id="opEstado" aria-describedby="opEstado-ayuda" (change)="filtrar('estado', $any($event.target).value)">
            <option value="">Todos</option>
            @for (e of claves(estados()); track e) {
              <option [value]="e">{{ estados()[e] }}</option>
            }
          </select>
        </app-campo>
        <app-campo para="opProducto" etiqueta="Producto" ayuda="Filtra por producto.">
          <select id="opProducto" aria-describedby="opProducto-ayuda" (change)="filtrar('producto', $any($event.target).value)">
            <option value="">Todos</option>
            @for (p of productos(); track p.clave) {
              <option [value]="p.clave">{{ p.nombre }}</option>
            }
          </select>
        </app-campo>
      </form>

      @if (error()) {
        <div class="s-inline-empty" role="alert">
          {{ error() }}
          <button type="button" class="s-secondary" (click)="cargar(pagina())">Volver a intentar</button>
        </div>
      }

      <div class="s-table-scroll" [attr.aria-busy]="cargando()">
        <table>
          <caption class="s-sr-only">Solicitudes de contacto, 20 por página.</caption>
          <thead>
            <tr>
              <th scope="col">Socio</th>
              <th scope="col">Producto</th>
              <th scope="col">Contacto preferido</th>
              <th scope="col">Estado</th>
              <th scope="col" class="s-align-right">Acción</th>
            </tr>
          </thead>
          <tbody>
            @for (s of items(); track s.id) {
              <tr>
                <td>
                  <strong>{{ s.nombre }}</strong>
                  <small class="s-cause">{{ s.correo }} · {{ s.celular || 'sin celular' }} · {{ s.provincia }}</small>
                </td>
                <td>
                  {{ s.productoNombre }}
                  <small class="s-cause">{{ s.creadoEn | date: 'dd/MM/yyyy HH:mm' : '-0500' }}</small>
                </td>
                <td>{{ canales()[s.canal] }}<small class="s-cause">{{ horarios()[s.horario] }}</small></td>
                <td>
                  <span class="g-pill" [attr.data-tono]="tono(s.estado)">{{ estados()[s.estado] }}</span>
                  @if (s.asesorNombre) {
                    <small class="s-cause">{{ s.asesorNombre }}</small>
                  }
                </td>
                <td class="s-align-right">
                  <button type="button" class="s-secondary" (click)="abrir(s)">{{ abierta(s.estado) ? 'Atender' : 'Ver' }}</button>
                </td>
              </tr>
            } @empty {
              <tr>
                <td colspan="5">
                  <div class="s-empty">
                    <app-icon name="mail" />
                    <h3>{{ cargando() ? 'Cargando…' : 'No hay solicitudes con esos filtros' }}</h3>
                  </div>
                </td>
              </tr>
            }
          </tbody>
        </table>
      </div>
      <app-paginador [pagina]="pagina()" [total]="total()" [porPagina]="20" (cambiar)="cargar($event)" />
    </section>

    @if (sel(); as s) {
      <app-modal [ocupado]="envio.ocupado()" (cerrar)="sel.set(null)">
        <span class="s-feature-icon yellow"><app-icon name="mail" /></span>
        <h2 id="dialogTitle">{{ s.nombre }} · {{ s.productoNombre }}</h2>
        <ul class="g-lista">
          <li><div><small>Correo</small><a [href]="'mailto:' + s.correo">{{ s.correo }}</a></div></li>
          @if (s.celular) {
            <li>
              <div><small>Celular</small><a [href]="'tel:' + s.celular">{{ s.celular }}</a></div>
              <a class="s-secondary" [href]="whatsapp(s.celular)" target="_blank" rel="noopener">Abrir WhatsApp</a>
            </li>
          }
          <li><div><small>Prefiere</small>{{ canales()[s.canal] }} · {{ horarios()[s.horario] }}</div></li>
          @if (s.mensaje) {
            <li><div><small>Mensaje del socio</small>{{ s.mensaje }}</div></li>
          }
        </ul>
        @if (s.notas?.length) {
          <h3>Seguimiento</h3>
          <ul class="g-lista">
            @for (n of s.notas; track $index) {
              <li><div><small>{{ n.fecha | date: 'dd/MM/yyyy HH:mm' : '-0500' }} · {{ n.autor }} · {{ estados()[n.estado] }}</small>{{ n.nota }}</div></li>
            }
          </ul>
        }
        @if (abierta(s.estado)) {
          <form class="g-form" (submit)="$event.preventDefault(); guardar(s)" novalidate>
            <app-campo para="opNuevo" etiqueta="Nuevo estado" ayuda="Cerrada o No interesado terminan la solicitud." [requerido]="true" [error]="envio.error('estado')">
              <select id="opNuevo" (change)="nuevo = $any($event.target).value" aria-describedby="opNuevo-ayuda opNuevo-error">
                @for (e of siguientes; track e) {
                  <option [value]="e" [selected]="nuevo === e">{{ estados()[e] }}</option>
                }
              </select>
            </app-campo>
            <app-campo para="opNota" etiqueta="Nota" ayuda="Qué se conversó. Obligatoria para cerrar. Hasta 500 caracteres." [opcional]="true" [error]="envio.error('nota')">
              <textarea id="opNota" rows="3" maxlength="500" (input)="nota = $any($event.target).value" aria-describedby="opNota-ayuda opNota-error"></textarea>
            </app-campo>
            <div class="s-form-actions">
              <button type="button" class="s-secondary" [disabled]="envio.ocupado()" (click)="sel.set(null)">Cancelar</button>
              <button type="submit" class="s-primary" [disabled]="envio.ocupado()">Guardar seguimiento</button>
            </div>
          </form>
        }
      </app-modal>
    }
  `,
})
export class OportunidadesPage implements OnInit {
  private api = inject(AsesoriaApi);
  readonly envio = new EnvioFormulario(inject(AvisoService));
  readonly siguientes = ['CONTACTADA', 'EN_TRAMITE', 'CERRADA', 'NO_INTERESADO'];

  readonly items = signal<Solicitud[]>([]);
  readonly total = signal(0);
  readonly pagina = signal(1);
  readonly conteos = signal<Record<string, number>>({});
  readonly estados = signal<Record<string, string>>({});
  readonly canales = signal<Record<string, string>>({});
  readonly horarios = signal<Record<string, string>>({});
  readonly productos = signal<{ clave: string; nombre: string }[]>([]);
  readonly cargando = signal(true);
  readonly error = signal('');
  readonly sel = signal<Solicitud | null>(null);
  private filtros: Record<string, string> = {};
  nuevo = 'CONTACTADA';
  nota = '';

  ngOnInit(): void {
    void this.cargar(1);
  }

  claves = (o: Record<string, string>) => Object.keys(o);
  abierta = (estado: string) => ['NUEVA', 'CONTACTADA', 'EN_TRAMITE'].includes(estado);
  tono = (estado: string) =>
    ({ NUEVA: 'marca', CONTACTADA: 'alerta', EN_TRAMITE: 'alerta', CERRADA: 'ok' })[estado] ?? 'apagado';
  whatsapp = (celular: string) => 'https://wa.me/593' + celular.replace(/\D/g, '').replace(/^0/, '');

  filtrar(campo: string, valor: string): void {
    this.filtros = { ...this.filtros, [campo]: valor };
    if (!valor) delete this.filtros[campo];
    void this.cargar(1);
  }

  async cargar(pagina: number): Promise<void> {
    this.cargando.set(true);
    this.error.set('');
    try {
      const r = await firstValueFrom(this.api.oportunidades({ ...this.filtros, pagina: String(pagina) }));
      this.items.set(r.items);
      this.total.set(r.total);
      this.pagina.set(r.pagina);
      this.conteos.set(r.conteos);
      this.estados.set(r.estados);
      this.canales.set(r.canales);
      this.horarios.set(r.horarios);
      this.productos.set(r.productos);
    } catch (e) {
      this.error.set(leerError(e).mensaje);
    } finally {
      this.cargando.set(false);
    }
  }

  abrir(s: Solicitud): void {
    this.envio.limpiar();
    this.nuevo = s.estado === 'NUEVA' ? 'CONTACTADA' : s.estado === 'CONTACTADA' ? 'EN_TRAMITE' : 'CERRADA';
    this.nota = '';
    this.sel.set(s);
  }

  async guardar(s: Solicitud): Promise<void> {
    const ok = await this.envio.enviar(this.api.actualizarOportunidad(s.id, this.nuevo, this.nota.trim()), 'Seguimiento guardado.');
    if (ok) {
      this.sel.set(null);
      void this.cargar(this.pagina());
    }
  }
}
