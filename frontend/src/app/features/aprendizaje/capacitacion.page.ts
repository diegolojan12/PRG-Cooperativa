import { Component, OnInit, computed, inject, input, signal } from '@angular/core';
import { Router, RouterLink } from '@angular/router';
import { firstValueFrom } from 'rxjs';
import { SessionStore } from '../../core/auth/session.store';
import { leerError } from '../../core/http/api-error';
import { AvisoService } from '../../core/ui/aviso.service';
import { IconComponent } from '../../shared/icon/icon.component';
import { ModalComponent } from '../../shared/modal/modal.component';
import { CertificadoComponent } from './certificado.component';
import { Curso, Leccion } from './aprendizaje.api';
import { AprendizajeApi } from './aprendizaje.api';
import { EnvioFormulario } from '../../shared/envio-formulario';
import { duracion } from '../../shared/fechas';
import { enfocar } from './aprendizaje.util';
import { ValoracionComponent } from './valoracion.component';

export const ICONO_LECCION: Record<string, string> = { VIDEO: 'lucide-video', PDF: 'download', ENLACE: 'lucide-externo', TEXTO: 'lucide-lectura' };
export const TIPO_LECCION: Record<string, string> = { VIDEO: 'Video', PDF: 'Descargable', ENLACE: 'Recurso externo', TEXTO: 'Lectura' };

/**
 * Resumen de una capacitación para el socio (HU-040): de qué trata, lo que aprenderá, temario
 * por módulos, valoración de la comunidad y lo que incluye. Desde aquí se inscribe y continúa.
 */
@Component({
  selector: 'app-capacitacion-page',
  imports: [RouterLink, IconComponent, ModalComponent, CertificadoComponent, ValoracionComponent],
  template: `
    <a class="a-volver" routerLink="/panel/aprende"><app-icon name="lucide-volver" />Capacitaciones y talleres</a>

    @if (error()) {
      <div class="s-inline-empty" role="alert">
        {{ error() }}
        <button type="button" class="s-secondary" (click)="cargar()">Volver a intentar</button>
      </div>
    }

    @if (curso(); as c) {
      <section class="a-hero" aria-labelledby="cursoTitulo">
        <div class="a-hero__texto">
          <p class="a-eyebrow">Capacitación · {{ c.tema }} · Nivel {{ c.nivel }}</p>
          <h1 id="cursoTitulo" tabindex="-1">{{ c.titulo }}</h1>
          <p class="a-hero__desc">{{ c.descripcion }}</p>
          <ul class="a-datos" aria-label="Datos de la capacitación">
            <li><app-valoracion [valoracion]="c.valoracion" /></li>
            <li><app-icon name="usuarios" />{{ c.estudiantes === 1 ? '1 participante' : c.estudiantes + ' participantes' }}</li>
            <li><app-icon name="clock" />{{ duracion(c.duracionMin) }}</li>
            <li><app-icon name="capas" />{{ c.modulos.length }} módulos</li>
          </ul>

          @if (c.certificado; as cert) {
            <p class="g-pill" data-tono="ok"><app-icon name="check" />Aprobaste con {{ cert.puntaje }} %</p>
            <div class="a-acciones">
              <button type="button" class="s-primary" (click)="verCertificado.set(true)"><app-icon name="lucide-medalla" />Ver certificado</button>
              <a class="s-secondary" [routerLink]="['/panel/aprende', c.id, 'curso']">Repasar el contenido</a>
            </div>
          } @else if (c.inscrito) {
            <div class="a-avance">
              <div class="a-avance__fila"><span>Tu avance</span><strong>{{ c.progreso.porcentaje }} %</strong></div>
              <div class="g-barra" role="progressbar" aria-label="Avance de la capacitación" aria-valuemin="0" aria-valuemax="100" [attr.aria-valuenow]="c.progreso.porcentaje">
                <span [style.width.%]="c.progreso.porcentaje"></span>
              </div>
            </div>
            <div class="a-acciones">
              <a class="s-primary" [routerLink]="['/panel/aprende', c.id, 'curso']">{{ c.progreso.porcentaje ? 'Continuar capacitación' : 'Empezar capacitación' }}<app-icon name="arrow" /></a>
            </div>
          } @else {
            <div class="a-acciones">
              <button type="button" class="s-primary" [disabled]="envio.ocupado()" (click)="inscribirme()">
                {{ envio.ocupado() ? 'Inscribiendo…' : 'Inscribirme gratis' }}
              </button>
            </div>
            @if (c.puntos) {
              <p class="a-nota"><app-icon name="gift" />Al aprobar ganas {{ c.puntos }} pts y un certificado.</p>
            }
          }
        </div>
        <div class="a-hero__portada">
          @if (c.portada) {
            <img [src]="c.portada" alt="" width="640" height="360" />
          }
        </div>
      </section>

      <div class="a-columnas">
        <div class="a-principal">
          @if (c.aprendizajes.length) {
            <section class="a-bloque" aria-labelledby="aprenderasTitulo">
              <h2 id="aprenderasTitulo">Lo que aprenderás</h2>
              <ul class="a-checks">
                @for (a of c.aprendizajes; track $index) {
                  <li><app-icon name="check" />{{ a }}</li>
                }
              </ul>
            </section>
          }

          <section class="a-bloque" aria-labelledby="temarioTitulo">
            <h2 id="temarioTitulo">Contenido de la capacitación</h2>
            <p class="a-sub">{{ c.modulos.length }} módulos · {{ totalLecciones() }} lecciones · {{ duracion(c.duracionMin) }} en total</p>
            <div class="a-temario">
              @for (m of c.modulos; track m.id; let i = $index) {
                <details class="a-modulo" [open]="i === 0">
                  <summary>
                    <span class="a-modulo__titulo">
                      <small>Módulo {{ i + 1 }}</small>
                      {{ m.titulo }}
                    </span>
                    <span class="a-modulo__meta">{{ m.lecciones.length }} lecciones · {{ duracion(m.minutos) }}</span>
                    <app-icon name="chevron" class="a-modulo__flecha" />
                  </summary>
                  @if (m.descripcion) {
                    <p class="a-modulo__desc">{{ m.descripcion }}</p>
                  }
                  <ul class="a-lecciones">
                    @for (l of m.lecciones; track l.id) {
                      <li>
                        <app-icon [name]="icono(l)" />
                        <span>{{ l.titulo }}<small>{{ tipo(l) }}</small></span>
                        <span class="a-lecciones__min">{{ l.minutos }} min</span>
                      </li>
                    }
                    <li>
                      <app-icon name="lucide-evaluacion" />
                      <span>Evaluación del módulo<small>{{ m.numPreguntas }} preguntas</small></span>
                    </li>
                  </ul>
                </details>
              }
              <div class="a-modulo a-modulo--final">
                <span class="a-modulo__titulo"><small>Cierre</small>Prueba final</span>
                <span class="a-modulo__meta">{{ c.final.numPreguntas }} preguntas · apruebas con {{ c.puntajeMinimo }} %</span>
              </div>
            </div>
          </section>

          @if (c.requisitos.length) {
            <section class="a-bloque" aria-labelledby="requisitosTitulo">
              <h2 id="requisitosTitulo">Antes de empezar</h2>
              <ul class="a-lista">
                @for (r of c.requisitos; track $index) {
                  <li>{{ r }}</li>
                }
              </ul>
            </section>
          }
        </div>

        <aside class="a-lateral" aria-labelledby="incluyeTitulo">
          <h2 id="incluyeTitulo">Esta capacitación incluye</h2>
          <ul class="a-incluye">
            @if (c.incluye.videos) {
              <li><app-icon name="lucide-video" />{{ c.incluye.videos }} {{ c.incluye.videos === 1 ? 'video' : 'videos' }} con versión en texto</li>
            }
            @if (c.incluye.lecturas) {
              <li><app-icon name="lucide-lectura" />{{ c.incluye.lecturas }} lecturas</li>
            }
            @if (c.incluye.descargables) {
              <li><app-icon name="download" />{{ c.incluye.descargables }} {{ c.incluye.descargables === 1 ? 'plantilla descargable' : 'recursos descargables' }}</li>
            }
            @if (c.incluye.enlaces) {
              <li><app-icon name="lucide-externo" />{{ c.incluye.enlaces }} {{ c.incluye.enlaces === 1 ? 'recurso oficial' : 'recursos oficiales' }}</li>
            }
            <li><app-icon name="lucide-evaluacion" />{{ c.incluye.evaluaciones }} evaluaciones de módulo y una prueba final</li>
            <li><app-icon name="lucide-repetir" />Intentos ilimitados</li>
            <li><app-icon name="lucide-medalla" />Certificado con código QR</li>
            @if (c.puntos) {
              <li><app-icon name="gift" />{{ c.puntos }} pts al aprobar</li>
            }
            <li><app-icon name="clock" />Avanza a tu ritmo: tu progreso se guarda</li>
          </ul>
        </aside>
      </div>

      @if (verCertificado() && c.certificado; as cert) {
        <app-modal class="g-cert-modal" idTitulo="certTitulo" (cerrar)="verCertificado.set(false)">
          <h2 id="certTitulo">Tu certificado</h2>
          <app-certificado [nombre]="nombre()" [capacitacion]="c.titulo" [codigo]="cert.codigo" [puntaje]="cert.puntaje" [fecha]="cert.fecha" />
          <div class="s-form-actions">
            <a class="s-primary" [href]="'/api/v1/certificados/' + cert.codigo + '/pdf'" download><app-icon name="download" />Descargar PDF</a>
          </div>
        </app-modal>
      }
    }
  `,
})
export class CapacitacionPage implements OnInit {
  private api = inject(AprendizajeApi);
  private router = inject(Router);
  private session = inject(SessionStore);
  readonly envio = new EnvioFormulario(inject(AvisoService));
  readonly id = input.required<string>();

  readonly curso = signal<Curso | null>(null);
  readonly error = signal('');
  readonly verCertificado = signal(false);
  readonly nombre = computed(() => this.session.usuario()?.nombreCertificado || this.session.usuario()?.nombre || '');
  readonly totalLecciones = computed(() => this.curso()?.modulos.reduce((n, m) => n + m.lecciones.length, 0) ?? 0);
  readonly duracion = duracion;
  icono = (l: Leccion) => ICONO_LECCION[l.tipo] ?? 'book';
  tipo = (l: Leccion) => TIPO_LECCION[l.tipo] ?? l.tipo;

  ngOnInit(): void {
    void this.cargar();
  }

  async cargar(): Promise<void> {
    this.error.set('');
    try {
      this.curso.set(await firstValueFrom(this.api.curso(Number(this.id()))));
      enfocar('cursoTitulo', false);
    } catch (e) {
      this.error.set(leerError(e).mensaje);
    }
  }

  async inscribirme(): Promise<void> {
    const c = this.curso();
    if (c && (await this.envio.enviar(this.api.inscribirseCurso(c.id), '¡Listo! Ya estás inscrito.')))
      void this.router.navigate(['/panel/aprende', c.id, 'curso']);
  }
}
