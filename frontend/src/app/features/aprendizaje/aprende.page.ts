import { Component, OnInit, inject, signal, computed } from '@angular/core';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import { firstValueFrom } from 'rxjs';
import { leerError } from '../../core/http/api-error';
import { IconComponent } from '../../shared/icon/icon.component';
import { PaginadorComponent } from '../../shared/paginador/paginador.component';
import { ValoracionComponent } from './valoracion.component';
import { AprendizajeApi, Capacitacion, Taller } from './aprendizaje.api';
import { devolverFoco, porMes, recordarOrigen } from './aprendizaje.util';
import { duracion, fechaLarga } from '../../shared/fechas';
import { sinRed } from '../../core/sin-conexion/copia-local';
import { TalleresSinConexion } from './talleres-sin-conexion';

type Pestana = 'cursos' | 'talleres';

/**
 * Capacitaciones y talleres del socio (HU-040 catálogo · HU-042 talleres). Cada tarjeta abre su resumen:
 * /panel/aprende/:id (capacitación) o /panel/aprende/taller/:id (taller).
 */
@Component({
  selector: 'app-aprende-page',
  imports: [RouterLink, IconComponent, PaginadorComponent, ValoracionComponent],
  template: `
    <div class="s-page-heading">
      <div>
        <span class="s-eyebrow muted">APRENDE CON SUMA</span>
        <h1>Capacitaciones y talleres</h1>
        <p>Cursos cortos en la plataforma y talleres presenciales o virtuales. Aprender también suma puntos.</p>
      </div>
      <div class="s-heading-actions">
        <a class="s-secondary" routerLink="/panel/aprende/certificados"><app-icon name="lucide-medalla" />Mis certificados</a>
      </div>
    </div>

    <div class="g-tabs" role="tablist" aria-label="Tipo de actividad">
      <button type="button" role="tab" id="tabCursos" aria-controls="panelCursos" [attr.aria-selected]="pestana() === 'cursos'" [attr.tabindex]="pestana() === 'cursos' ? 0 : -1" (click)="cambiar('cursos')" (keydown.arrowRight)="cambiar('talleres', true)">Capacitaciones</button>
      <button type="button" role="tab" id="tabTalleres" aria-controls="panelTalleres" [attr.aria-selected]="pestana() === 'talleres'" [attr.tabindex]="pestana() === 'talleres' ? 0 : -1" (click)="cambiar('talleres')" (keydown.arrowLeft)="cambiar('cursos', true)">Talleres</button>
    </div>

    @if (error() && !(guardados() && pestana() === 'talleres')) {
      <div class="s-inline-empty" role="alert">
        {{ error() }}
        <button type="button" class="s-secondary" (click)="cargar()">Volver a intentar</button>
      </div>
    }

    @if (pestana() === 'cursos') {
      <section id="panelCursos" role="tabpanel" aria-labelledby="tabCursos" [attr.aria-busy]="cargando()">
        @if (puntos()) {
          <p class="g-aviso"><app-icon name="gift" />Aprueba una capacitación y gana {{ puntos() }} pts y un certificado.</p>
        }
        <div class="a-catalogo">
          @for (c of cursos(); track c.id) {
            <article class="a-tarjeta">
              <div class="a-tarjeta__portada">
                @if (c.portada) {
                  <img [src]="c.portada" alt="" width="640" height="360" loading="lazy" />
                }
                <span class="a-tarjeta__tipo">Capacitación</span>
              </div>
              <div class="a-tarjeta__cuerpo">
                <p class="a-tarjeta__eyebrow">{{ c.tema }} · {{ c.nivel }}</p>
                <h2><a [id]="'curso-' + c.id" [routerLink]="['/panel/aprende', c.id]" (click)="recordarOrigen('curso-' + c.id)">{{ c.titulo }}</a></h2>
                <p>{{ c.descripcion }}</p>
                <app-valoracion [valoracion]="c.valoracion ?? { promedio: 0, total: 0 }" />
                <p class="g-meta">
                  <span><app-icon name="capas" />{{ c.modulos }} módulos</span>
                  <span><app-icon name="clock" />{{ duracion(c.duracionMin) }}</span>
                </p>
                @if (c.certificado) {
                  <span class="g-pill" data-tono="ok"><app-icon name="check" />Aprobada</span>
                } @else if (c.inscrito) {
                  <div class="a-avance">
                    <div class="a-avance__fila"><span [id]="'av-' + c.id">Tu avance</span><strong>{{ c.porcentaje }} %</strong></div>
                    <div class="g-barra" role="progressbar" [attr.aria-labelledby]="'av-' + c.id" aria-valuemin="0" aria-valuemax="100" [attr.aria-valuenow]="c.porcentaje">
                      <span [style.width.%]="c.porcentaje"></span>
                    </div>
                  </div>
                }
              </div>
            </article>
          } @empty {
            @if (!cargando()) {
              <div class="s-empty">
                <app-icon name="book" />
                <h3>Pronto habrá capacitaciones</h3>
                <p>Estamos preparando cursos para ti.</p>
              </div>
            }
          }
        </div>
        @if (total() > 10) {
          <app-paginador [pagina]="pagina()" [total]="total()" [porPagina]="10" (cambiar)="cargarCursos($event)" />
        }
      </section>
    } @else {
      <section id="panelTalleres" role="tabpanel" aria-labelledby="tabTalleres" [attr.aria-busy]="cargando()">
        @if (guardados(); as g) {
          <!-- Sin internet: solo los talleres en los que se inscribió, guardados en el teléfono. -->
          <p class="sc-nota">Estos son tus talleres inscritos. Con internet verás todos y su estado al día. Copia guardada el {{ fechaLarga(g.guardado) }}</p>
          <ul class="sc-talleres">
            @for (t of g.datos; track t.id) {
              <li>
                <h3>{{ t.titulo }}</h3>
                <p><app-icon name="lucide-calendario" />{{ fechaLarga(t.fecha) }} · {{ duracion(t.duracionMin) }}</p>
                <p><app-icon [name]="t.modalidad === 'VIRTUAL' ? 'lucide-video' : 'lucide-ubicacion'" />{{ t.modalidad === 'VIRTUAL' ? 'Virtual' : t.lugar }}</p>
                @if (t.facilitador) {
                  <p><app-icon name="lucide-usuarios" />{{ t.facilitador }}</p>
                }
              </li>
            } @empty {
              <li class="sc-vacio">No tenías talleres próximos cuando se guardó esta copia.</li>
            }
          </ul>
        }
        <!-- HU-042 / RF-23-2: los talleres se muestran agrupados por mes. -->
        @for (mes of talleresPorMes(); track mes.nombre) {
          <h2 class="a-mes">{{ mes.nombre }}</h2>
          <div class="a-catalogo">
            @for (t of mes.talleres; track t.id) {
            <article class="a-tarjeta">
              <div class="a-tarjeta__portada">
                @if (t.portada) {
                  <img [src]="t.portada" alt="" width="640" height="360" loading="lazy" />
                }
                <span class="a-tarjeta__tipo">Taller {{ t.modalidad === 'VIRTUAL' ? 'virtual' : 'presencial' }}</span>
              </div>
              <div class="a-tarjeta__cuerpo">
                <p class="a-tarjeta__eyebrow">{{ fechaLarga(t.fecha) }}</p>
                <h3><a [id]="'taller-' + t.id" [routerLink]="['/panel/aprende/taller', t.id]" (click)="recordarOrigen('taller-' + t.id)">{{ t.titulo }}</a></h3>
                <p>{{ t.descripcion }}</p>
                <app-valoracion [valoracion]="t.valoracion ?? { promedio: 0, total: 0 }" />
                <p class="g-meta">
                  <span><app-icon [name]="t.modalidad === 'VIRTUAL' ? 'lucide-video' : 'lucide-ubicacion'" />{{ t.lugar }}</span>
                </p>
                @switch (situacion(t)) {
                  @case ('cancelado') {
                    <span class="g-pill" data-tono="apagado">Cancelado</span>
                  }
                  @case ('asistio') {
                    <span class="g-pill" data-tono="ok"><app-icon name="check" />{{ t.valorado ? 'Asististe' : 'Asististe · califícalo' }}</span>
                  }
                  @case ('falto') {
                    <span class="g-pill" data-tono="apagado">No asististe</span>
                  }
                  @case ('inscrito') {
                    <span class="g-pill" data-tono="ok"><app-icon name="check" />Estás inscrito</span>
                  }
                  @default {
                    <span class="g-pill" [attr.data-tono]="t.libres ? null : 'apagado'"><app-icon name="usuarios" />{{ t.libres ? t.libres + ' cupos libres' : 'Sin cupos' }}</span>
                  }
                }
              </div>
            </article>
            }
          </div>
        } @empty {
          @if (!cargando() && !guardados()) {
            <div class="a-catalogo">
              <div class="s-empty">
                <app-icon name="lucide-agencia" />
                <h3>No hay talleres programados</h3>
                <p>Te avisaremos cuando se publique uno nuevo.</p>
              </div>
            </div>
          }
        }
      </section>
    }

  `,
})
export class AprendePage implements OnInit {
  private api = inject(AprendizajeApi);
  private route = inject(ActivatedRoute);
  private router = inject(Router);
  private copia = inject(TalleresSinConexion);

  readonly fechaLarga = fechaLarga;
  readonly duracion = duracion;
  readonly recordarOrigen = recordarOrigen;
  readonly pestana = signal<Pestana>('cursos');
  readonly cursos = signal<Capacitacion[]>([]);
  readonly talleres = signal<Taller[]>([]);
  readonly talleresPorMes = computed(() => porMes(this.talleres()));
  readonly puntos = signal(0);
  readonly total = signal(0);
  readonly pagina = signal(1);
  readonly cargando = signal(true);
  readonly error = signal('');
  readonly guardados = signal<ReturnType<TalleresSinConexion['leer']>>(null);

  ngOnInit(): void {
    if (this.route.snapshot.queryParamMap.get('ver') === 'talleres') this.pestana.set('talleres');
    void this.cargar();
  }

  cambiar(p: Pestana, enfocar = false): void {
    this.pestana.set(p);
    void this.router.navigate([], { queryParams: { ver: p === 'talleres' ? 'talleres' : null }, replaceUrl: true });
    if (enfocar) setTimeout(() => document.getElementById(p === 'cursos' ? 'tabCursos' : 'tabTalleres')?.focus());
  }

  cargar(): Promise<void> {
    return Promise.all([this.cargarCursos(this.pagina()), this.cargarTalleres()]).then(() => devolverFoco());
  }

  async cargarCursos(pagina: number): Promise<void> {
    this.cargando.set(true);
    this.error.set('');
    try {
      const r = await firstValueFrom(this.api.capacitaciones(pagina));
      this.cursos.set(r.items);
      this.total.set(r.total ?? r.items.length);
      this.pagina.set(r.pagina ?? 1);
      this.puntos.set(r.puntos ?? 0);
    } catch (e) {
      this.error.set(leerError(e).mensaje);
    } finally {
      this.cargando.set(false);
    }
  }

  async cargarTalleres(): Promise<void> {
    try {
      const r = await firstValueFrom(this.api.talleres());
      this.talleres.set(r.items);
      this.guardados.set(null);
      if (!r.gestion) this.copia.guardar(r.items);
    } catch (e) {
      this.error.set(leerError(e).mensaje);
      const guardados = sinRed(e) ? this.copia.leer() : null;
      this.guardados.set(guardados);
      if (guardados) this.pestana.set('talleres');
    }
  }

  situacion(t: Taller): string {
    if (t.miAsistencia === 'ASISTIO') return 'asistio';
    if (t.miAsistencia === 'NO_ASISTIO') return 'falto';
    if (t.estado === 'CANCELADO') return 'cancelado';
    return t.miEstado === 'INSCRITO' ? 'inscrito' : 'libre';
  }
}
