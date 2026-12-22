import { Component, OnDestroy, OnInit, computed, inject, input, signal, viewChild } from '@angular/core';
import { DomSanitizer, SafeResourceUrl } from '@angular/platform-browser';
import { Router, RouterLink } from '@angular/router';
import { firstValueFrom } from 'rxjs';
import { SessionStore } from '../../core/auth/session.store';
import { leerError } from '../../core/http/api-error';
import { AvisoService } from '../../core/ui/aviso.service';
import { IconComponent } from '../../shared/icon/icon.component';
import { ModalComponent } from '../../shared/modal/modal.component';
import { ICONO_LECCION, TIPO_LECCION } from './capacitacion.page';
import { CertificadoComponent } from './certificado.component';
import { CuestionarioComponent } from './cuestionario.component';
import { EncuestaComponent } from './encuesta.component';
import { LecturaComponent } from './lectura.component';
import { AprendizajeApi, Curso, Leccion, ModuloCurso, PreguntaCurso, Progreso, ResultadoIntento } from './aprendizaje.api';
import { EnvioFormulario } from '../../shared/envio-formulario';
import { enfocar } from './aprendizaje.util';

/** Pantallas del recorrido: lección, intro y evaluación de módulo, prueba final y cierre. */
type Vista =
  | { tipo: 'leccion'; modulo: ModuloCurso; leccion: Leccion }
  | { tipo: 'intro-modulo' | 'eval-modulo'; modulo: ModuloCurso }
  | { tipo: 'intro-final' | 'final' | 'nota-final' | 'felicitaciones' | 'encuesta' | 'gracias' };

const SEGUNDOS_REDIRECCION = 5;

/**
 * Recorrido de una capacitación (HU-040 · RF-22): módulo por módulo, cada lección se marca como
 * completada, al final de cada módulo hay una evaluación (intentos ilimitados; las respuestas
 * se muestran solo al aprobar) y al final una prueba con temas a revisar, nota, felicitación,
 * encuesta (HU-061) y certificado. El avance se guarda en el servidor.
 */
@Component({
  selector: 'app-curso-page',
  imports: [RouterLink, IconComponent, ModalComponent, CertificadoComponent, CuestionarioComponent, EncuestaComponent, LecturaComponent],
  template: `
    @if (error()) {
      <div class="s-inline-empty" role="alert">
        {{ error() }}
        <a class="s-secondary" [routerLink]="['/panel/aprende', id()]">Volver al resumen</a>
      </div>
    }

    @if (curso(); as c) {
      <header class="a-barra-curso">
        <a class="a-volver" [routerLink]="['/panel/aprende', c.id]"><app-icon name="lucide-volver" />Resumen</a>
        <p class="a-barra-curso__titulo">{{ c.titulo }}</p>
        <div class="a-barra-curso__avance">
          <span id="avanceTexto">{{ progreso().porcentaje }} % completado</span>
          <div class="g-barra" role="progressbar" aria-labelledby="avanceTexto" aria-valuemin="0" aria-valuemax="100" [attr.aria-valuenow]="progreso().porcentaje">
            <span [style.width.%]="progreso().porcentaje"></span>
          </div>
        </div>
      </header>

      <div class="a-reproductor">
        <div class="a-escenario">
          @if (vista(); as v) {
            @switch (v.tipo) {
              @case ('leccion') {
                @if (leccionActual(); as l) {
                  <p class="a-eyebrow">Módulo {{ numModulo(l.modulo) }} · Lección {{ numLeccion(l) }} de {{ l.modulo.lecciones.length }}</p>
                  <h1 id="pasoTitulo" tabindex="-1">{{ l.leccion.titulo }}</h1>
                  <p class="a-sub"><app-icon [name]="icono(l.leccion)" />{{ tipoLeccion(l.leccion) }} · {{ l.leccion.minutos }} min</p>

                  @switch (l.leccion.tipo) {
                    @case ('TEXTO') {
                      <app-lectura [texto]="l.leccion.contenido ?? ''" />
                    }
                    @case ('VIDEO') {
                      @if (videoEmbebido(l.leccion); as src) {
                        <div class="a-video"><iframe [src]="src" [title]="'Video: ' + l.leccion.titulo" allow="encrypted-media; picture-in-picture" allowfullscreen></iframe></div>
                      } @else if (l.leccion.archivoId) {
                        <video class="a-video" controls preload="metadata" [src]="'/api/v1/archivos/' + l.leccion.archivoId"></video>
                      } @else if (l.leccion.url) {
                        <a class="s-secondary" [href]="l.leccion.url" target="_blank" rel="noopener">Ver el video<span class="s-sr-only"> (se abre en otra pestaña)</span><app-icon name="lucide-externo" /></a>
                      }
                      @if (l.leccion.transcripcion) {
                        <details class="a-transcripcion">
                          <summary>El video en texto</summary>
                          <app-lectura [texto]="l.leccion.transcripcion" />
                        </details>
                      }
                    }
                    @case ('PDF') {
                      <div class="a-recurso">
                        <span class="a-recurso__icono"><app-icon name="lucide-lectura" /></span>
                        <div>
                          <p class="a-recurso__titulo">{{ l.leccion.archivoNombre || l.leccion.titulo }}</p>
                          <p>Documento PDF para descargar, imprimir o llenar a mano.</p>
                        </div>
                        <a class="s-primary" [href]="enlaceArchivo(l.leccion)" target="_blank" rel="noopener">
                          <app-icon name="download" />Abrir PDF<span class="s-sr-only"> (se abre en otra pestaña)</span>
                        </a>
                      </div>
                      @if (pdfEmbebido(l.leccion); as src) {
                        <iframe class="a-pdf" [src]="src" [title]="'Vista previa: ' + l.leccion.titulo"></iframe>
                      }
                    }
                    @case ('ENLACE') {
                      <div class="a-recurso">
                        <span class="a-recurso__icono"><app-icon name="lucide-externo" /></span>
                        <div>
                          <p class="a-recurso__titulo">{{ l.leccion.titulo }}</p>
                          <p>Recurso oficial en {{ dominio(l.leccion.url) }}. Revísalo y vuelve para continuar.</p>
                        </div>
                        <a class="s-primary" [href]="l.leccion.url" target="_blank" rel="noopener">
                          Abrir sitio<span class="s-sr-only"> (se abre en otra pestaña)</span><app-icon name="lucide-externo" />
                        </a>
                      </div>
                    }
                  }

                  <nav class="a-navegacion" aria-label="Navegación de la lección">
                    @if (anterior(); as a) {
                      <button type="button" class="s-secondary" (click)="ir(a)"><app-icon name="lucide-volver" />Anterior</button>
                    }
                    <button type="button" class="s-primary" [disabled]="envio.ocupado()" (click)="completarYSeguir(l.leccion)">
                      {{ hecha(l.leccion) ? 'Continuar' : 'Marcar como completada y continuar' }}<app-icon name="arrow" />
                    </button>
                  </nav>
                }
              }

              @case ('intro-modulo') {
                @if (moduloVista(); as m) {
                  <div class="a-pantalla">
                    <span class="a-pantalla__icono"><app-icon name="lucide-evaluacion" /></span>
                    <p class="a-eyebrow">Módulo {{ numModulo(m) }} · {{ m.titulo }}</p>
                    <h1 id="pasoTitulo" tabindex="-1">{{ aprobado(m) ? 'Ya aprobaste este módulo' : '¡Ya casi terminas el módulo!' }}</h1>
                    <p>
                      Ahora viene una evaluación corta de {{ m.preguntas.length }} preguntas sobre lo que acabas de ver.
                      Apruebas con {{ c.puntajeMinimo }} % o más y puedes intentarlo las veces que necesites.
                    </p>
                    <div class="a-acciones a-acciones--centro">
                      <button type="button" class="s-secondary" (click)="ir({ tipo: 'leccion', modulo: m, leccion: m.lecciones[0] })">Repasar las lecciones</button>
                      @if (aprobado(m)) {
                        <button type="button" class="s-primary" (click)="siguienteDe(m)">Continuar<app-icon name="arrow" /></button>
                      } @else {
                        <button type="button" class="s-primary" (click)="ir({ tipo: 'eval-modulo', modulo: m })">Comenzar evaluación</button>
                      }
                    </div>
                  </div>
                }
              }

              @case ('eval-modulo') {
                @if (moduloVista(); as m) {
                  <p class="a-eyebrow">Módulo {{ numModulo(m) }} · Evaluación</p>
                  <h1 id="pasoTitulo" tabindex="-1">{{ m.titulo }}</h1>
                  @if (resultado(); as r) {
                    <section class="a-resultado" [attr.data-aprobado]="r.aprobado" aria-labelledby="resultadoTitulo">
                      <p class="a-resultado__nota">{{ r.puntaje }} %</p>
                      <h2 id="resultadoTitulo" tabindex="-1">{{ r.aprobado ? '¡Aprobaste el módulo!' : 'Todavía no alcanzas el mínimo' }}</h2>
                      <p>{{ r.aciertos }} de {{ r.total }} respuestas correctas · necesitas {{ r.minimo }} %.</p>
                      @if (!r.aprobado) {
                        <p>Repasa las lecciones y vuelve a intentarlo: no hay límite de intentos.</p>
                      }
                      <div class="a-acciones a-acciones--centro">
                        @if (r.aprobado) {
                          <button type="button" class="s-primary" (click)="siguienteDe(m)">
                            {{ esUltimo(m) ? 'Ir a la prueba final' : 'Continuar con el módulo ' + (numModulo(m) + 1) }}<app-icon name="arrow" />
                          </button>
                        } @else {
                          <button type="button" class="s-secondary" (click)="ir({ tipo: 'leccion', modulo: m, leccion: m.lecciones[0] })">Repasar el módulo</button>
                          <button type="button" class="s-primary" (click)="reintentar()"><app-icon name="lucide-repetir" />Intentar de nuevo</button>
                        }
                      </div>
                    </section>
                    @if (r.aprobado && r.detalle) {
                      <section class="a-revision" aria-labelledby="revisionTitulo">
                        <h2 id="revisionTitulo">Tus respuestas</h2>
                        @for (p of m.preguntas; track p.id; let i = $index) {
                          <article class="a-revision__item">
                            <h3>{{ i + 1 }}. {{ p.enunciado }}</h3>
                            @if (detalleDe(r, p); as d) {
                              @if (d.abierta) {
                                <p class="a-sub">Respuesta abierta: no se califica.</p>
                              } @else {
                                <ul class="a-revision__opciones">
                                  @for (o of p.opciones; track $index; let j = $index) {
                                    <li [attr.data-estado]="estadoOpcion(d, j)">
                                      <app-icon [name]="d.correctas?.includes(j) ? 'check' : d.elegidas?.includes(j) ? 'close' : 'lucide-circulo'" />
                                      {{ o }}
                                      @if (d.correctas?.includes(j) && d.elegidas?.includes(j)) {
                                        <span class="a-revision__marca">Tu respuesta · correcta</span>
                                      } @else if (d.correctas?.includes(j)) {
                                        <span class="a-revision__marca">Respuesta correcta</span>
                                      } @else if (d.elegidas?.includes(j)) {
                                        <span class="a-revision__marca">Tu respuesta · incorrecta</span>
                                      }
                                    </li>
                                  }
                                </ul>
                                @if (d.explicacion) {
                                  <p class="a-revision__explica">{{ d.explicacion }}</p>
                                }
                              }
                            }
                          </article>
                        }
                      </section>
                    }
                  } @else {
                    <p class="a-sub">Apruebas con {{ c.puntajeMinimo }} % o más · intentos ilimitados.</p>
                    <app-cuestionario [preguntas]="m.preguntas" [ocupado]="envio.ocupado()" (enviado)="evaluar(m.id, $event)" />
                  }
                }
              }

              @case ('intro-final') {
                <div class="a-pantalla">
                  <span class="a-pantalla__icono"><app-icon name="lucide-graduacion" /></span>
                  <p class="a-eyebrow">Cierre de la capacitación</p>
                  <h1 id="pasoTitulo" tabindex="-1">Prueba final</h1>
                  <p>
                    Aprobaste todos los módulos. Esta prueba de {{ c.final.preguntas.length }} preguntas repasa todo el curso.
                    Apruebas con {{ c.puntajeMinimo }} % o más@if (c.puntos) {<span> y recibes {{ c.puntos }} pts</span>} y tu certificado.
                  </p>
                  <div class="a-acciones a-acciones--centro">
                    <button type="button" class="s-primary" (click)="ir({ tipo: 'final' })">Comenzar prueba final</button>
                  </div>
                </div>
              }

              @case ('final') {
                <p class="a-eyebrow">Cierre de la capacitación</p>
                <h1 id="pasoTitulo" tabindex="-1">Prueba final</h1>
                @if (resultado(); as r) {
                  <section class="a-resultado" data-aprobado="false" aria-labelledby="resultadoTitulo">
                    <p class="a-resultado__nota">{{ r.puntaje }} %</p>
                    <h2 id="resultadoTitulo" tabindex="-1">Todavía no alcanzas el mínimo</h2>
                    <p>{{ r.aciertos }} de {{ r.total }} respuestas correctas · necesitas {{ r.minimo }} %.</p>
                    @if (r.temasRevisar.length) {
                      <div class="a-temas">
                        <h3>Temas que te conviene repasar</h3>
                        <ul>
                          @for (t of r.temasRevisar; track t) {
                            <li><app-icon name="lucide-diana" />{{ t }}</li>
                          }
                        </ul>
                      </div>
                    }
                    <div class="a-acciones a-acciones--centro">
                      <button type="button" class="s-secondary" (click)="repasar()">Repasar el contenido</button>
                      <button type="button" class="s-primary" (click)="reintentar()"><app-icon name="lucide-repetir" />Intentar de nuevo</button>
                    </div>
                  </section>
                } @else {
                  <p class="a-sub">Apruebas con {{ c.puntajeMinimo }} % o más · intentos ilimitados.</p>
                  <app-cuestionario [preguntas]="c.final.preguntas" [ocupado]="envio.ocupado()" textoEnviar="Enviar prueba final" (enviado)="evaluar(null, $event)" />
                }
              }

              @case ('nota-final') {
                <div class="a-pantalla a-pantalla--nota">
                  <p class="a-eyebrow">Prueba final</p>
                  <h1 id="pasoTitulo" tabindex="-1">¡Aprobaste la capacitación!</h1>
                  <p class="a-resultado__nota">{{ notaFinal() }} %</p>
                  <p>{{ resultado()?.aciertos }} de {{ resultado()?.total }} respuestas correctas.</p>
                  @if (puntosGanados()) {
                    <p class="g-pill" data-tono="marca"><app-icon name="gift" />+{{ puntosGanados() }} pts</p>
                  }
                  @if (cuenta() > 0) {
                    <p class="a-cuenta" aria-hidden="true">Te llevamos a tu felicitación en {{ cuenta() }} s…</p>
                    <p class="s-sr-only" role="status">En {{ segundos }} segundos pasarás a la pantalla de felicitación. Puedes quedarte con el botón «Quedarme aquí».</p>
                  }
                  <div class="a-acciones a-acciones--centro">
                    @if (cuenta() > 0) {
                      <button type="button" class="s-secondary" (click)="detenerCuenta()">Quedarme aquí</button>
                    }
                    <button type="button" class="s-primary" (click)="ir({ tipo: 'felicitaciones' })">Ir a mi felicitación<app-icon name="arrow" /></button>
                  </div>
                </div>
              }

              @case ('felicitaciones') {
                <div class="a-pantalla a-pantalla--fiesta">
                  <span class="a-pantalla__icono a-pantalla__icono--oro"><app-icon name="lucide-medalla" /></span>
                  <h1 id="pasoTitulo" tabindex="-1">¡Felicitaciones, {{ primerNombre() }}!</h1>
                  <p>Completaste «{{ c.titulo }}»@if (c.certificado) {<span> con {{ c.certificado.puntaje }} %</span>}. Tu certificado ya está listo.</p>
                  @if (puntosGanados()) {
                    <p>Sumamos {{ puntosGanados() }} pts a tu saldo.</p>
                  }
                  <div class="a-acciones a-acciones--centro">
                    @if (c.valorada) {
                      <button type="button" class="s-primary" (click)="verCertificado.set(true)"><app-icon name="lucide-medalla" />Ver certificado</button>
                    } @else {
                      <button type="button" class="s-secondary" (click)="ir({ tipo: 'gracias' })">Ahora no</button>
                      <button type="button" class="s-primary" (click)="ir({ tipo: 'encuesta' })">Calificar la capacitación<app-icon name="arrow" /></button>
                    }
                  </div>
                </div>
              }

              @case ('encuesta') {
                <div class="a-pantalla a-pantalla--encuesta">
                  <p class="a-eyebrow">Encuesta de satisfacción</p>
                  <h1 id="pasoTitulo" tabindex="-1">Cuéntanos cómo te fue</h1>
                  <p>Tu opinión nos ayuda a mejorar las próximas capacitaciones. Toma menos de un minuto.</p>
                  <app-encuesta actividad="CAPACITACION" [actividadId]="c.id" [preguntas]="c.encuesta" [pasos]="true" id="encCurso" (enviada)="valorada()" />
                </div>
              }

              @case ('gracias') {
                <div class="a-pantalla">
                  <span class="a-pantalla__icono"><app-icon name="heart" /></span>
                  <h1 id="pasoTitulo" tabindex="-1">{{ c.valorada ? '¡Gracias por tu opinión!' : '¡Gracias por aprender con SUMA!' }}</h1>
                  <p>Tu certificado queda guardado en esta capacitación. Puedes verlo o descargarlo cuando quieras.</p>
                  <div class="a-acciones a-acciones--centro">
                    <a class="s-secondary" routerLink="/panel/aprende">Volver a capacitaciones</a>
                    <button type="button" class="s-primary" (click)="verCertificado.set(true)"><app-icon name="lucide-medalla" />Ver certificado</button>
                  </div>
                </div>
              }
            }
          }
        </div>

        <aside class="a-indice" aria-labelledby="indiceTitulo">
          <h2 id="indiceTitulo">Contenido</h2>
          <ol class="a-indice__modulos">
            @for (m of c.modulos; track m.id; let i = $index) {
              <li>
                <p class="a-indice__modulo">
                  <span>Módulo {{ i + 1 }}</span>{{ m.titulo }}
                  @if (aprobado(m)) {
                    <span class="a-indice__estado"><app-icon name="check" />Aprobado</span>
                  } @else if (!desbloqueado(m)) {
                    <span class="a-indice__estado"><app-icon name="lucide-candado" />Bloqueado</span>
                  }
                </p>
                <ul>
                  @for (l of m.lecciones; track l.id) {
                    <li>
                      <button type="button" class="a-indice__item" [disabled]="!desbloqueado(m)" [attr.aria-current]="esActual(l) ? 'step' : null" (click)="ir({ tipo: 'leccion', modulo: m, leccion: l })">
                        <app-icon [name]="hecha(l) ? 'check' : icono(l)" [attr.data-hecha]="hecha(l)" />
                        <span>{{ l.titulo }}<small>{{ l.minutos }} min{{ hecha(l) ? ' · completada' : '' }}</small></span>
                      </button>
                    </li>
                  }
                  <li>
                    <button type="button" class="a-indice__item" [disabled]="!evaluacionDisponible(m)" [attr.aria-current]="esEvalActual(m) ? 'step' : null" (click)="ir({ tipo: 'intro-modulo', modulo: m })">
                      <app-icon [name]="aprobado(m) ? 'check' : 'lucide-evaluacion'" [attr.data-hecha]="aprobado(m)" />
                      <span>Evaluación del módulo<small>{{ m.preguntas.length }} preguntas{{ aprobado(m) ? ' · aprobada' : '' }}</small></span>
                    </button>
                  </li>
                </ul>
              </li>
            }
            <li>
              <p class="a-indice__modulo"><span>Cierre</span>Prueba final</p>
              <ul>
                <li>
                  <button type="button" class="a-indice__item" [disabled]="!finalDisponible()" [attr.aria-current]="esFinalActual() ? 'step' : null" (click)="ir(c.certificado ? { tipo: 'gracias' } : { tipo: 'intro-final' })">
                    <app-icon [name]="c.certificado ? 'check' : 'lucide-graduacion'" [attr.data-hecha]="!!c.certificado" />
                    <span>Prueba final<small>{{ c.final.preguntas.length }} preguntas{{ c.certificado ? ' · aprobada' : '' }}</small></span>
                  </button>
                </li>
              </ul>
            </li>
          </ol>
        </aside>
      </div>

      @if (verCertificado() && c.certificado; as cert) {
        <app-modal class="g-cert-modal" idTitulo="certTitulo" (cerrar)="verCertificado.set(false)">
          <h2 id="certTitulo">Tu certificado</h2>
          <app-certificado [nombre]="nombreCertificado()" [capacitacion]="c.titulo" [codigo]="cert.codigo" [puntaje]="cert.puntaje" [fecha]="cert.fecha" />
          <div class="s-form-actions">
            <a class="s-primary" [href]="'/api/v1/certificados/' + cert.codigo + '/pdf'" download><app-icon name="download" />Descargar PDF</a>
          </div>
        </app-modal>
      }
    }
  `,
})
export class CursoPage implements OnInit, OnDestroy {
  private api = inject(AprendizajeApi);
  private router = inject(Router);
  private session = inject(SessionStore);
  private sanitizer = inject(DomSanitizer);
  readonly envio = new EnvioFormulario(inject(AvisoService));
  readonly id = input.required<string>();
  private cuestionario = viewChild(CuestionarioComponent);

  readonly curso = signal<Curso | null>(null);
  readonly error = signal('');
  readonly vista = signal<Vista | null>(null);
  readonly resultado = signal<ResultadoIntento | null>(null);
  readonly verCertificado = signal(false);
  readonly puntosGanados = signal(0);
  readonly cuenta = signal(0);
  readonly segundos = SEGUNDOS_REDIRECCION;
  private temporizador: ReturnType<typeof setInterval> | null = null;

  readonly nombre = computed(() => this.session.usuario()?.nombre ?? '');
  readonly nombreCertificado = computed(() => this.session.usuario()?.nombreCertificado || this.nombre());
  readonly primerNombre = computed(() => this.nombre().split(' ')[0] ?? '');
  readonly progreso = computed<Progreso>(
    () => this.curso()?.progreso ?? { completadas: [], modulosAprobados: [], finalAprobado: false, porcentaje: 0 },
  );
  readonly notaFinal = computed(() => this.resultado()?.puntaje ?? this.curso()?.certificado?.puntaje ?? 0);
  readonly leccionActual = computed(() => {
    const v = this.vista();
    return v?.tipo === 'leccion' ? v : null;
  });
  readonly moduloVista = computed(() => {
    const v = this.vista();
    return v && 'modulo' in v ? v.modulo : null;
  });
  /** Lista lineal de pasos navegables (lecciones e intro de evaluación) para «Anterior». */
  private readonly pasos = computed<Vista[]>(() =>
    (this.curso()?.modulos ?? []).flatMap((m) => [
      ...m.lecciones.map((l): Vista => ({ tipo: 'leccion', modulo: m, leccion: l })),
      { tipo: 'intro-modulo', modulo: m } as Vista,
    ]),
  );
  readonly anterior = computed(() => {
    const l = this.leccionActual();
    if (!l) return null;
    const i = this.pasos().findIndex((p) => p.tipo === 'leccion' && p.leccion.id === l.leccion.id);
    return i > 0 ? this.pasos()[i - 1] : null;
  });

  icono = (l: Leccion) => ICONO_LECCION[l.tipo] ?? 'book';
  tipoLeccion = (l: Leccion) => TIPO_LECCION[l.tipo] ?? l.tipo;
  numModulo = (m: ModuloCurso) => (this.curso()?.modulos.indexOf(m) ?? 0) + 1;
  numLeccion = (v: { modulo: ModuloCurso; leccion: Leccion }) => v.modulo.lecciones.indexOf(v.leccion) + 1;
  esUltimo = (m: ModuloCurso) => this.numModulo(m) === this.curso()?.modulos.length;
  hecha = (l: Leccion) => this.progreso().completadas.includes(l.id);
  aprobado = (m: ModuloCurso) => this.progreso().modulosAprobados.includes(m.id);
  desbloqueado = (m: ModuloCurso) => {
    const i = this.numModulo(m) - 1;
    return i === 0 || this.aprobado(this.curso()!.modulos[i - 1]);
  };
  evaluacionDisponible = (m: ModuloCurso) => this.desbloqueado(m) && m.lecciones.every(this.hecha);
  finalDisponible = () => (this.curso()?.modulos ?? []).every(this.aprobado);
  esActual = (l: Leccion) => this.leccionActual()?.leccion.id === l.id;
  esEvalActual = (m: ModuloCurso) => {
    const v = this.vista();
    return !!v && (v.tipo === 'intro-modulo' || v.tipo === 'eval-modulo') && v.modulo.id === m.id;
  };
  esFinalActual = () => ['intro-final', 'final', 'nota-final'].includes(this.vista()?.tipo ?? '');
  dominio = (url?: string | null) => {
    try {
      return new URL(url ?? '').hostname.replace(/^www\./, '');
    } catch {
      return 'otro sitio';
    }
  };

  ngOnInit(): void {
    void this.cargar();
  }

  ngOnDestroy(): void {
    this.detenerCuenta();
  }

  async cargar(): Promise<void> {
    try {
      const c = await firstValueFrom(this.api.curso(Number(this.id())));
      if (!c.inscrito) {
        void this.router.navigate(['/panel/aprende', c.id]);
        return;
      }
      this.curso.set(c);
      this.ir(this.inicial(c));
    } catch (e) {
      this.error.set(leerError(e).mensaje);
    }
  }

  /** Primer paso pendiente; si ya aprobó, el agradecimiento (o la felicitación si no calificó). */
  private inicial(c: Curso): Vista {
    if (c.certificado) return c.valorada ? { tipo: 'gracias' } : { tipo: 'felicitaciones' };
    for (const m of c.modulos) {
      if (this.aprobado(m)) continue;
      const pendiente = m.lecciones.find((l) => !this.hecha(l));
      return pendiente ? { tipo: 'leccion', modulo: m, leccion: pendiente } : { tipo: 'intro-modulo', modulo: m };
    }
    return { tipo: 'intro-final' };
  }

  /** Cambia de pantalla y lleva el foco a su título (WCAG 2.4.3). */
  ir(v: Vista): void {
    this.detenerCuenta();
    this.resultado.set(null);
    this.vista.set(v);
    window.scrollTo({ top: 0 });
    enfocar('pasoTitulo', false);
  }

  async completarYSeguir(l: Leccion): Promise<void> {
    const c = this.curso();
    const actual = this.leccionActual();
    if (!c || !actual) return;
    if (!this.hecha(l)) {
      const progreso = await this.envio.enviar(this.api.completarLeccion(c.id, l.id));
      if (!progreso) return;
      this.curso.set({ ...c, progreso });
    }
    const i = actual.modulo.lecciones.indexOf(l);
    const siguiente = actual.modulo.lecciones[i + 1];
    this.ir(siguiente ? { tipo: 'leccion', modulo: actual.modulo, leccion: siguiente } : { tipo: 'intro-modulo', modulo: actual.modulo });
  }

  siguienteDe(m: ModuloCurso): void {
    const c = this.curso()!;
    const siguiente = c.modulos[this.numModulo(m)];
    this.ir(siguiente ? { tipo: 'leccion', modulo: siguiente, leccion: siguiente.lecciones[0] } : { tipo: 'intro-final' });
  }

  async evaluar(moduloId: number | null, respuestas: Record<number, unknown>): Promise<void> {
    const c = this.curso();
    if (!c) return;
    const r = await this.envio.enviar(this.api.rendir(c.id, moduloId, respuestas));
    if (!r) return;
    this.curso.set({ ...c, progreso: r.progreso, certificado: r.certificado ?? c.certificado });
    if (moduloId === null && r.aprobado) {
      this.puntosGanados.set(r.puntos);
      this.ir({ tipo: 'nota-final' });
      this.resultado.set(r);
      this.iniciarCuenta();
      return;
    }
    this.resultado.set(r);
    window.scrollTo({ top: 0 });
    enfocar('resultadoTitulo', false);
  }

  reintentar(): void {
    this.resultado.set(null);
    this.cuestionario()?.respuestas.set({});
    enfocar('pasoTitulo', false);
  }

  repasar(): void {
    const m = this.curso()!.modulos[0];
    this.ir({ tipo: 'leccion', modulo: m, leccion: m.lecciones[0] });
  }

  /** Nota final por 5 s y luego la felicitación; «Quedarme aquí» detiene el paso (WCAG 2.2.1). */
  private iniciarCuenta(): void {
    this.cuenta.set(SEGUNDOS_REDIRECCION);
    this.temporizador = setInterval(() => {
      const quedan = this.cuenta() - 1;
      this.cuenta.set(quedan);
      if (quedan <= 0) this.ir({ tipo: 'felicitaciones' });
    }, 1000);
  }

  detenerCuenta(): void {
    if (this.temporizador) clearInterval(this.temporizador);
    this.temporizador = null;
    this.cuenta.set(0);
  }

  valorada(): void {
    this.curso.update((c) => (c ? { ...c, valorada: true } : c));
    this.ir({ tipo: 'gracias' });
  }

  detalleDe = (r: ResultadoIntento, p: PreguntaCurso) => r.detalle?.find((d) => d.id === p.id) ?? null;
  estadoOpcion(d: { correctas?: number[]; elegidas?: number[] }, j: number): string | null {
    if (d.correctas?.includes(j)) return 'correcta';
    if (d.elegidas?.includes(j)) return 'incorrecta';
    return null;
  }

  /** Solo YouTube (sin cookies) se incrusta; el resto se abre en otra pestaña. */
  videoEmbebido(l: Leccion): SafeResourceUrl | null {
    const m = /(?:youtube\.com\/(?:watch\?v=|embed\/)|youtu\.be\/)([\w-]{11})/.exec(l.url ?? '');
    return m ? this.sanitizer.bypassSecurityTrustResourceUrl('https://www.youtube-nocookie.com/embed/' + m[1] + '?rel=0&hl=es&cc_lang_pref=es') : null;
  }
  enlaceArchivo = (l: Leccion) => (l.archivoId ? '/api/v1/archivos/' + l.archivoId : (l.url ?? ''));
  /** Vista previa solo de PDF propios de la plataforma (mismo origen). */
  pdfEmbebido(l: Leccion): SafeResourceUrl | null {
    const url = this.enlaceArchivo(l);
    return /^\/(recursos\/[\w.-]+\.pdf|api\/archivos\/\d+)$/.test(url) ? this.sanitizer.bypassSecurityTrustResourceUrl(url) : null;
  }
}
