import { DatePipe, DecimalPipe } from '@angular/common';
import { Component, OnInit, inject, signal } from '@angular/core';
import { FormBuilder, ReactiveFormsModule } from '@angular/forms';
import { firstValueFrom } from 'rxjs';
import { leerError } from '../../core/http/api-error';
import { AvisoService } from '../../core/ui/aviso.service';
import { CampoComponent } from '../../shared/campo/campo.component';
import { IconComponent } from '../../shared/icon/icon.component';
import { ModalComponent } from '../../shared/modal/modal.component';
import { PaginadorComponent } from '../../shared/paginador/paginador.component';
import { ComunidadApi, revisarImagen } from '../comunidad/comunidad.api';
import { EnvioFormulario } from '../../shared/envio-formulario';
import { Canje, EstadoCanje, PaginaCanjes, Premio, RecompensasApi, SIGUIENTE, TONO_CANJE } from './recompensas.api';

/** Administración de premios (HU-044) y entrega de canjes (HU-046). */
@Component({
  selector: 'app-premios-gestion-page',
  imports: [DatePipe, DecimalPipe, ReactiveFormsModule, CampoComponent, IconComponent, ModalComponent, PaginadorComponent],
  template: `
    <div class="s-page-heading">
      <div>
        <span class="s-eyebrow muted">ADMINISTRACIÓN</span>
        <h1>Recompensas</h1>
        <p>Administra los premios y prepara las entregas.</p>
      </div>
      <div class="s-heading-actions">
        <button type="button" class="s-primary" (click)="abrir()"><app-icon name="plus" />Nuevo premio</button>
      </div>
    </div>
    <div class="g-tabs" role="tablist" aria-label="Secciones de recompensas">
      <button type="button" role="tab" [attr.aria-selected]="ver() === 'premios'" (click)="ver.set('premios'); cargar()">Premios</button>
      <button type="button" role="tab" [attr.aria-selected]="ver() === 'canjes'" (click)="ver.set('canjes'); cargarCanjes()">
        Canjes y entregas
      </button>
    </div>
    @if (error()) {
      <div class="s-inline-empty" role="alert">
        {{ error() }}
        <button type="button" class="s-secondary" (click)="ver() === 'premios' ? cargar() : cargarCanjes()">Volver a intentar</button>
      </div>
    }
    @if (ver() === 'premios') {
      <div class="g-grid" [attr.aria-busy]="cargando()">
        @for (p of premios(); track p.id) {
          <article class="g-card r-premio">
            <div class="r-foto">
              @if (p.imagenId) {
                <img [src]="'/api/v1/archivos/' + p.imagenId" [alt]="p.nombre" loading="lazy" />
              } @else {
                <app-icon name="lucide-regalo" />
              }
            </div>
            <span class="g-pill" [attr.data-tono]="!p.activo ? 'apagado' : p.stock ? 'ok' : 'alerta'">{{
              !p.activo ? 'Inactivo' : p.stock ? 'Activo' : 'Agotado'
            }}</span>
            <h2>{{ p.nombre }}</h2>
            <p>{{ p.descripcion }}</p>
            <div class="g-meta">
              <span><app-icon name="points" />{{ p.costo | number }} pts</span>
              <span>Stock: {{ p.stock }}</span>
              <span>Canjes: {{ p.canjes }}</span>
            </div>
            <div class="g-acciones">
              <button type="button" class="s-secondary" (click)="abrir(p)"><app-icon name="edit" />Editar</button>
              <button type="button" class="s-secondary" [disabled]="envio.ocupado()" (click)="activar(p)">
                {{ p.activo ? 'Inactivar' : 'Activar' }}
              </button>
            </div>
          </article>
        } @empty {
          @if (!cargando() && !error()) {
            <div class="s-empty">
              <app-icon name="lucide-regalo" />
              <h3>Aún no hay premios</h3>
              <p>Crea el primero para abrir el catálogo.</p>
            </div>
          }
        }
      </div>
    } @else {
      <section class="s-card">
        <form class="s-filters" aria-label="Filtros de canjes" (submit)="$event.preventDefault(); cargarCanjes()">
          <div class="s-field">
            <label for="cDesde">Desde</label>
            <input id="cDesde" type="date" [value]="desde()" (change)="desde.set($any($event.target).value)" />
          </div>
          <div class="s-field">
            <label for="cHasta">Hasta</label>
            <input id="cHasta" type="date" [value]="hasta()" (change)="hasta.set($any($event.target).value)" />
          </div>
          <div class="s-field">
            <label for="cEstado">Estado</label>
            <select id="cEstado" (change)="estado.set($any($event.target).value)">
              <option value="">Todos</option>
              @for (e of estados; track e) {
                <option [value]="e" [selected]="estado() === e">{{ canjes()?.estados?.[e] ?? e }}</option>
              }
            </select>
          </div>
          <div class="s-filters-actions"><button type="submit" class="s-secondary">Filtrar</button></div>
        </form>
        <div class="s-table-scroll" [attr.aria-busy]="cargando()">
          <table>
            <thead>
              <tr>
                <th scope="col">Código</th>
                <th scope="col">Socio</th>
                <th scope="col">Premio</th>
                <th scope="col">Puntos</th>
                <th scope="col">Fecha</th>
                <th scope="col">Estado</th>
                <th scope="col">Acción</th>
              </tr>
            </thead>
            <tbody>
              @for (c of canjes()?.items ?? []; track c.id) {
                <tr>
                  <td>
                    <strong class="r-codigo">{{ c.codigo }}</strong>
                  </td>
                  <td>{{ c.socio }}</td>
                  <td>{{ c.premio }}</td>
                  <td>{{ c.costo | number }}</td>
                  <td>{{ c.creadoEn | date: 'dd/MM/yyyy HH:mm' : '-0500' }}</td>
                  <td>
                    <span class="g-pill" [attr.data-tono]="tonos[c.estado]">{{ canjes()?.estados?.[c.estado] }}</span>
                  </td>
                  <td>
                    @if (siguiente[c.estado]; as s) {
                      <button type="button" class="s-secondary" [disabled]="envio.ocupado()" (click)="avanzar(c, s)">
                        {{ s === 'LISTO' ? 'Marcar listo' : 'Entregar' }}
                      </button>
                    }
                  </td>
                </tr>
              } @empty {
                <tr>
                  <td colspan="7">{{ cargando() ? 'Cargando…' : 'No hay canjes con estos filtros.' }}</td>
                </tr>
              }
            </tbody>
          </table>
        </div>
        @if (canjes(); as d) {
          <app-paginador [pagina]="d.pagina" [total]="d.total" [porPagina]="d.porPagina" (cambiar)="cargarCanjes($event)" />
        }
      </section>
    }
    @if (modal()) {
      <app-modal [ocupado]="envio.ocupado()" (cerrar)="modal.set(false)">
        <h2 id="dialogTitle">{{ editando() ? 'Editar premio' : 'Nuevo premio' }}</h2>
        <form class="g-form" [formGroup]="form" (ngSubmit)="guardar()" novalidate>
          <app-campo para="preNombre" etiqueta="Nombre" ayuda="De 3 a 80 caracteres. No se repite." [requerido]="true" [error]="envio.error('nombre')">
            <input id="preNombre" formControlName="nombre" maxlength="80" aria-describedby="preNombre-ayuda preNombre-error" />
          </app-campo>
          <app-campo para="preDesc" etiqueta="Descripción" ayuda="Hasta 300 caracteres." [opcional]="true" [error]="envio.error('descripcion')">
            <textarea id="preDesc" rows="2" formControlName="descripcion" maxlength="300" aria-describedby="preDesc-ayuda preDesc-error"></textarea>
          </app-campo>
          <div class="g-fila">
            <app-campo para="preCosto" etiqueta="Costo en puntos" ayuda="Número entero mayor a 0." [requerido]="true" [error]="envio.error('costo')">
              <input id="preCosto" type="number" min="1" formControlName="costo" aria-describedby="preCosto-ayuda preCosto-error" />
            </app-campo>
            <app-campo para="preStock" etiqueta="Unidades" ayuda="Cuántas hay para entregar." [requerido]="true" [error]="envio.error('stock')">
              <input id="preStock" type="number" min="0" formControlName="stock" aria-describedby="preStock-ayuda preStock-error" />
            </app-campo>
          </div>
          <app-campo para="preImagen" etiqueta="Foto" ayuda="JPG o PNG de hasta 2 MB." [opcional]="true">
            <input
              id="preImagen"
              type="file"
              accept="image/png,image/jpeg"
              [disabled]="subiendo()"
              aria-describedby="preImagen-ayuda"
              (change)="subir($any($event.target))"
            />
          </app-campo>
          @if (imagenId(); as i) {
            <div class="cm-adjunto">
              <img [src]="'/api/v1/archivos/' + i" alt="Foto del premio" />
              <button type="button" class="s-secondary" (click)="imagenId.set(null)">Quitar foto</button>
            </div>
          }
          <div class="s-form-actions">
            <button type="button" class="s-secondary" [disabled]="envio.ocupado()" (click)="modal.set(false)">Cancelar</button>
            <button type="submit" class="s-primary" [disabled]="envio.ocupado() || subiendo()">
              {{ envio.ocupado() ? 'Guardando…' : 'Guardar premio' }}
            </button>
          </div>
        </form>
      </app-modal>
    }
  `,
})
export class PremiosGestionPage implements OnInit {
  private api = inject(RecompensasApi);
  private archivos = inject(ComunidadApi);
  private avisos = inject(AvisoService);
  readonly envio = new EnvioFormulario(this.avisos);
  readonly siguiente = SIGUIENTE;
  readonly tonos = TONO_CANJE;
  readonly estados: EstadoCanje[] = ['PENDIENTE', 'LISTO', 'ENTREGADO'];
  readonly ver = signal<'premios' | 'canjes'>('premios');
  readonly premios = signal<Premio[]>([]);
  readonly canjes = signal<PaginaCanjes | null>(null);
  readonly desde = signal('');
  readonly hasta = signal('');
  readonly estado = signal('');
  readonly cargando = signal(true);
  readonly error = signal('');
  readonly modal = signal(false);
  readonly editando = signal<Premio | null>(null);
  readonly imagenId = signal<number | null>(null);
  readonly subiendo = signal(false);
  readonly form = inject(FormBuilder).nonNullable.group({ nombre: [''], descripcion: [''], costo: [100], stock: [10] });

  ngOnInit(): void {
    void this.cargar();
  }
  private async leer(trabajo: () => Promise<void>): Promise<void> {
    this.cargando.set(true);
    this.error.set('');
    try {
      await trabajo();
    } catch (e) {
      this.error.set(leerError(e).mensaje);
    } finally {
      this.cargando.set(false);
    }
  }
  cargar = () =>
    this.leer(async () => {
      this.premios.set((await firstValueFrom(this.api.catalogo())).items);
    });
  cargarCanjes = (pagina = 1) =>
    this.leer(async () => {
      const filtros = Object.entries({ desde: this.desde(), hasta: this.hasta(), estado: this.estado() }).filter(([, v]) => v);
      this.canjes.set(await firstValueFrom(this.api.canjes({ pagina, ...Object.fromEntries(filtros) })));
    });

  abrir(p?: Premio): void {
    this.envio.limpiar();
    this.editando.set(p ?? null);
    this.imagenId.set(p?.imagenId ?? null);
    this.form.reset(p ? { nombre: p.nombre, descripcion: p.descripcion, costo: p.costo, stock: p.stock } : undefined);
    this.modal.set(true);
  }
  async subir(entrada: HTMLInputElement): Promise<void> {
    const archivo = entrada.files?.[0];
    entrada.value = '';
    if (!archivo) return;
    const problema = revisarImagen(archivo);
    if (problema) {
      this.avisos.error(problema);
      return;
    }
    this.subiendo.set(true);
    try {
      this.imagenId.set((await firstValueFrom(this.archivos.subirImagen(archivo))).id);
    } catch (e) {
      this.avisos.error(leerError(e).mensaje);
    } finally {
      this.subiendo.set(false);
    }
  }
  async guardar(): Promise<void> {
    const datos = { ...this.form.getRawValue(), imagenId: this.imagenId() };
    if (!(await this.envio.enviar(this.api.guardar(datos, this.editando()?.id), 'Premio guardado.'))) return;
    this.modal.set(false);
    void this.cargar();
  }
  async activar(p: Premio): Promise<void> {
    const mensaje = p.activo ? 'El premio ya no aparece en el catálogo.' : 'Premio activo.';
    if (await this.envio.enviar(this.api.activar(p.id, !p.activo), mensaje)) void this.cargar();
  }
  async avanzar(c: Canje, estado: EstadoCanje): Promise<void> {
    if (estado === 'ENTREGADO' && !confirm(`¿Entregaste «${c.premio}» a ${c.socio}? Verifica su cédula y el código ${c.codigo}.`)) return;
    if (await this.envio.enviar(this.api.avanzar(c.id, estado), 'Canje actualizado. Avisamos al socio.'))
      void this.cargarCanjes(this.canjes()?.pagina);
  }
}
