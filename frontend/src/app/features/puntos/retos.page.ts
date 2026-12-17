import { DatePipe } from '@angular/common';
import { Component, OnInit, inject, signal } from '@angular/core';
import { FormBuilder, ReactiveFormsModule } from '@angular/forms';
import { RouterLink } from '@angular/router';
import { firstValueFrom } from 'rxjs';
import { leerError } from '../../core/http/api-error';
import { AvisoService } from '../../core/ui/aviso.service';
import { CampoComponent } from '../../shared/campo/campo.component';
import { IconComponent } from '../../shared/icon/icon.component';
import { ModalComponent } from '../../shared/modal/modal.component';
import { PuntosApi, Reto } from './puntos.api';
import { EnvioFormulario } from '../../shared/envio-formulario';
import { hoyEc } from '../../shared/fechas';

const RUTA_ACTIVIDAD: Record<string, string> = {
  TRIVIA: '/panel/juegos',
  CAPACITACION: '/panel/aprende',
  TALLER: '/panel/aprende',
  REFERIDO: '/panel/referidos',
};

/**
 * Retos (HU-035 crear y gestionar · HU-036 participar). El socio ve su avance en los retos
 * vigentes; el gestor los crea, edita y finaliza. El avance lo calcula el servidor.
 */
@Component({
  selector: 'app-retos-page',
  imports: [DatePipe, ReactiveFormsModule, RouterLink, CampoComponent, IconComponent, ModalComponent],
  template: `
    <div class="s-page-heading">
      <div>
        <span class="s-eyebrow muted">{{ gestion() ? 'GESTIONA LA COMUNIDAD' : 'TU ESPACIO SUMA' }}</span>
        <h1>Retos</h1>
        <p>
          {{
            gestion()
              ? 'Metas por tiempo limitado que premian la participación.'
              : 'Cumple la meta antes de la fecha y gana puntos extra.'
          }}
        </p>
      </div>
      @if (gestion()) {
        <div class="s-heading-actions">
          <button type="button" class="s-primary" (click)="abrir()"><app-icon name="plus" />Nuevo reto</button>
        </div>
      }
    </div>

    @if (error()) {
      <div class="s-inline-empty" role="alert">
        {{ error() }}
        <button type="button" class="s-secondary" (click)="cargar()">Volver a intentar</button>
      </div>
    }

    <div class="g-grid" [attr.aria-busy]="cargando()">
      @for (r of retos(); track r.id) {
        <article class="g-card">
          <div class="g-meta">
            <span><app-icon name="gift" />{{ r.puntos }} pts</span>
            <span><app-icon name="clock" />hasta el {{ r.fin + 'T12:00:00' | date: 'dd/MM/yyyy' }}</span>
          </div>
          <h2>{{ r.titulo }}</h2>
          @if (r.descripcion) {
            <p>{{ r.descripcion }}</p>
          }
          <p>
            <strong>Meta:</strong> {{ r.meta }} · {{ r.actividadNombre ?? actividades()[r.actividad] }}
          </p>
          @if (gestion()) {
            <span class="g-pill" [attr.data-tono]="r.estado === 'ACTIVO' ? 'ok' : 'apagado'">{{
              r.estado === 'ACTIVO' ? 'Activo' : 'Finalizado'
            }}</span>
            <p>{{ r.cumplidos ?? 0 }} socio(s) lo cumplieron.</p>
            @if (r.estado === 'ACTIVO') {
              <div class="g-acciones">
                <button type="button" class="s-secondary" (click)="abrir(r)"><app-icon name="edit" />Editar</button>
                <button type="button" class="s-secondary" (click)="finalizar(r)">Finalizar</button>
              </div>
            }
          } @else {
            <div>
              <div class="g-nivel-top">
                <span>{{ r.hechos }} de {{ r.meta }}</span>
                @if (r.cumplido) {
                  <span class="g-pill" data-tono="ok"><app-icon name="check" />¡Cumplido!</span>
                } @else {
                  <span class="g-pill" [attr.data-tono]="(r.diasRestantes ?? 9) <= 3 ? 'alerta' : 'marca'"
                    >{{ r.diasRestantes }} día(s)</span
                  >
                }
              </div>
              <div
                class="g-barra"
                [attr.data-tono]="r.cumplido ? 'ok' : null"
                role="progressbar"
                aria-valuemin="0"
                aria-valuemax="100"
                [attr.aria-valuenow]="r.avance"
                [attr.aria-label]="'Avance del reto ' + r.titulo"
              >
                <span [style.width.%]="r.avance"></span>
              </div>
            </div>
            @if (!r.cumplido) {
              <div class="g-acciones">
                <a class="s-text-link" [routerLink]="ruta(r.actividad)">Avanzar ahora <app-icon name="arrow" /></a>
              </div>
            }
          }
        </article>
      } @empty {
        @if (!cargando()) {
          <div class="s-empty">
            <app-icon name="gift" />
            <h3>{{ gestion() ? 'Aún no hay retos' : 'No hay retos vigentes' }}</h3>
            <p>
              {{
                gestion()
                  ? 'Crea el primero para motivar a la comunidad.'
                  : 'Vuelve pronto: cada semana pueden aparecer nuevos retos.'
              }}
            </p>
          </div>
        }
      }
    </div>

    @if (modal()) {
      <app-modal [ocupado]="envio.ocupado()" (cerrar)="modal.set(false)">
        <span class="s-feature-icon yellow"><app-icon name="gift" /></span>
        <h2 id="dialogTitle">{{ editando() ? 'Editar reto' : 'Nuevo reto' }}</h2>
        <form class="g-form" [formGroup]="form" (ngSubmit)="guardar()" novalidate>
          <app-campo para="retoTitulo" etiqueta="Título" ayuda="De 3 a 80 caracteres. Ej. Semana de la trivia" [requerido]="true" [error]="envio.error('titulo')">
            <input id="retoTitulo" formControlName="titulo" maxlength="80" aria-describedby="retoTitulo-ayuda retoTitulo-error" />
          </app-campo>
          <app-campo para="retoDesc" etiqueta="Descripción" ayuda="Hasta 300 caracteres." [opcional]="true" [error]="envio.error('descripcion')">
            <textarea id="retoDesc" rows="2" formControlName="descripcion" maxlength="300" aria-describedby="retoDesc-ayuda retoDesc-error"></textarea>
          </app-campo>
          <div class="g-fila">
            <app-campo para="retoActividad" etiqueta="Actividad" ayuda="Lo que cuenta para la meta." [requerido]="true" [error]="envio.error('actividad')">
              <select id="retoActividad" formControlName="actividad" aria-describedby="retoActividad-ayuda retoActividad-error">
                @for (a of claves(actividades()); track a) {
                  <option [value]="a">{{ actividades()[a] }}</option>
                }
              </select>
            </app-campo>
            <app-campo para="retoMeta" etiqueta="Meta" ayuda="De 1 a 1000 veces." [requerido]="true" [error]="envio.error('meta')">
              <input id="retoMeta" type="number" min="1" max="1000" formControlName="meta" aria-describedby="retoMeta-ayuda retoMeta-error" />
            </app-campo>
            <app-campo para="retoPuntos" etiqueta="Puntos" ayuda="De 1 a 10 000." [requerido]="true" [error]="envio.error('puntos')">
              <input id="retoPuntos" type="number" min="1" max="10000" formControlName="puntos" aria-describedby="retoPuntos-ayuda retoPuntos-error" />
            </app-campo>
          </div>
          <div class="g-fila">
            <app-campo para="retoInicio" etiqueta="Inicio" ayuda="Primer día del reto." [requerido]="true" [error]="envio.error('inicio')">
              <input id="retoInicio" type="date" formControlName="inicio" aria-describedby="retoInicio-ayuda retoInicio-error" />
            </app-campo>
            <app-campo para="retoFin" etiqueta="Fin" ayuda="Último día; máximo 90 días." [requerido]="true" [error]="envio.error('fin')">
              <input id="retoFin" type="date" formControlName="fin" aria-describedby="retoFin-ayuda retoFin-error" />
            </app-campo>
          </div>
          <div class="s-form-actions">
            <button type="button" class="s-secondary" [disabled]="envio.ocupado()" (click)="modal.set(false)">Cancelar</button>
            <button type="submit" class="s-primary" [disabled]="envio.ocupado()">
              {{ envio.ocupado() ? 'Guardando…' : 'Guardar reto' }}
            </button>
          </div>
        </form>
      </app-modal>
    }
  `,
})
export class RetosPage implements OnInit {
  private api = inject(PuntosApi);
  private avisos = inject(AvisoService);
  readonly envio = new EnvioFormulario(this.avisos);

  readonly gestion = signal(false);
  readonly retos = signal<Reto[]>([]);
  readonly actividades = signal<Record<string, string>>({});
  readonly cargando = signal(true);
  readonly error = signal('');
  readonly modal = signal(false);
  readonly editando = signal<Reto | null>(null);

  readonly form = inject(FormBuilder).nonNullable.group({
    titulo: [''],
    descripcion: [''],
    actividad: ['TRIVIA'],
    meta: [3],
    puntos: [50],
    inicio: [hoyEc()],
    fin: [hoyEc(14)],
  });

  ngOnInit(): void {
    void this.cargar();
  }

  claves = (o: Record<string, string>) => Object.keys(o);
  ruta = (actividad: string) => RUTA_ACTIVIDAD[actividad] ?? '/panel';

  async cargar(): Promise<void> {
    this.cargando.set(true);
    this.error.set('');
    try {
      const r = await firstValueFrom(this.api.retos());
      this.gestion.set(r.gestion);
      this.retos.set(r.items);
      if (r.actividades) this.actividades.set(r.actividades);
    } catch (e) {
      this.error.set(leerError(e).mensaje);
    } finally {
      this.cargando.set(false);
    }
  }

  abrir(r?: Reto): void {
    this.envio.limpiar();
    this.editando.set(r ?? null);
    this.form.reset(
      r
        ? { ...r, descripcion: r.descripcion ?? '', inicio: r.inicio.slice(0, 10), fin: r.fin.slice(0, 10) }
        : undefined,
    );
    this.modal.set(true);
  }

  async guardar(): Promise<void> {
    const v = this.form.getRawValue();
    const ok = await this.envio.enviar(
      this.api.guardarReto({ ...v, meta: Number(v.meta), puntos: Number(v.puntos) }, this.editando()?.id),
      this.editando() ? 'Reto actualizado.' : 'Reto creado. Ya lo ven los socios.',
    );
    if (ok) {
      this.modal.set(false);
      void this.cargar();
    }
  }

  async finalizar(r: Reto): Promise<void> {
    if (!confirm(`¿Finalizar «${r.titulo}»? Los socios dejarán de verlo.`)) return;
    if (await this.envio.enviar(this.api.finalizarReto(r.id), 'Reto finalizado.')) void this.cargar();
  }
}
