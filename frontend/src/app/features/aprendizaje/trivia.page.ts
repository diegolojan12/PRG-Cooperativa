import { DatePipe } from '@angular/common';
import { Component, ElementRef, OnDestroy, OnInit, inject, signal, viewChild } from '@angular/core';
import { RouterLink } from '@angular/router';
import { firstValueFrom } from 'rxjs';
import { SessionStore } from '../../core/auth/session.store';
import { leerError } from '../../core/http/api-error';
import { AvisoService } from '../../core/ui/aviso.service';
import { CampoComponent } from '../../shared/campo/campo.component';
import { IconComponent } from '../../shared/icon/icon.component';
import { ModalComponent } from '../../shared/modal/modal.component';
import { AprendizajeApi, EstadoTrivia, Partida, PreguntaTrivia } from './aprendizaje.api';
import { IaBorradorComponent } from './ia-borrador.component';
import { EnvioFormulario } from '../../shared/envio-formulario';

interface Respuesta {
  correcta: boolean;
  aTiempo: boolean;
  respuesta: number;
  explicacion: string;
  elegida: number | null;
}

/**
 * Juegos · trivia financiera (HU-037 banco de preguntas · HU-038 jugar). Partidas de 10
 * preguntas con 30 s cada una y máximo 3 partidas cada 24 horas; el tiempo lo controla el
 * servidor. El gestor administra el banco de preguntas.
 */
@Component({
  selector: 'app-trivia-page',
  imports: [DatePipe, RouterLink, CampoComponent, IconComponent, ModalComponent, IaBorradorComponent],
  template: `
    <a class="a-volver" routerLink="/panel/juegos"><app-icon name="lucide-volver" />Juegos</a>
    <div class="s-page-heading">
      <div>
        <span class="s-eyebrow muted">{{ gestion ? 'GESTIONA LA COMUNIDAD' : 'APRENDE JUGANDO' }}</span>
        <h1>{{ gestion ? 'Banco de preguntas de trivia' : 'Trivia financiera' }}</h1>
        <p>
          {{
            gestion
              ? 'Se necesitan al menos 10 preguntas activas para que los socios puedan jugar.'
              : '10 preguntas, 30 segundos cada una. Mientras más aciertes, más puntos ganas.'
          }}
        </p>
      </div>
      @if (gestion) {
        <div class="s-heading-actions">
          <button type="button" class="s-secondary" id="btnTriviaIA" (click)="abrirIA()"><app-icon name="lucide-estrella" />Generar con IA</button>
          <button type="button" class="s-primary" (click)="abrir()"><app-icon name="plus" />Nueva pregunta</button>
        </div>
      }
    </div>

    @if (error()) {
      <div class="s-inline-empty" role="alert">
        {{ error() }}
        <button type="button" class="s-secondary" (click)="cargar()">Volver a intentar</button>
      </div>
    }

    @if (gestion) {
      <section class="s-card s-table-card">
        <form class="s-filters" aria-label="Filtros de preguntas" (submit)="$event.preventDefault()">
          <app-campo para="filtroTema" etiqueta="Tema" ayuda="Filtra por tema.">
            <select id="filtroTema" aria-describedby="filtroTema-ayuda" (change)="filtrar('tema', $any($event.target).value)">
              <option value="">Todos</option>
              @for (t of temas(); track t) {
                <option [value]="t">{{ t }}</option>
              }
            </select>
          </app-campo>
          <app-campo para="filtroDif" etiqueta="Dificultad" ayuda="Básico, Intermedio o Avanzado.">
            <select id="filtroDif" aria-describedby="filtroDif-ayuda" (change)="filtrar('dificultad', $any($event.target).value)">
              <option value="">Todas</option>
              @for (d of dificultades(); track d) {
                <option [value]="d">{{ d }}</option>
              }
            </select>
          </app-campo>
        </form>
        <p class="g-meta" role="status">
          <span><app-icon name="check" />{{ activas() }} pregunta(s) activas</span>
          @if (activas() < 10) {
            <span class="g-pill" data-tono="alerta">Faltan {{ 10 - activas() }} para habilitar el juego</span>
          }
        </p>
        <ul class="g-lista" [attr.aria-busy]="cargando()">
          @for (p of preguntas(); track p.id) {
            <li>
              <div>
                <strong>{{ p.enunciado }}</strong>
                <small>{{ p.tema }} · {{ p.dificultad }} · Correcta: {{ p.opciones[p.correcta ?? 0] }}</small>
              </div>
              <span class="g-pill" [attr.data-tono]="p.activa ? 'ok' : 'apagado'">{{ p.activa ? 'Activa' : 'Inactiva' }}</span>
              <button type="button" class="s-secondary" (click)="abrir(p)" [attr.aria-label]="'Editar: ' + p.enunciado">
                <app-icon name="edit" />Editar
              </button>
              <button type="button" class="s-secondary" (click)="activar(p)">
                {{ p.activa ? 'Desactivar' : 'Activar' }}
              </button>
            </li>
          } @empty {
            @if (!cargando()) {
              <li>No hay preguntas con esos filtros.</li>
            }
          }
        </ul>
      </section>
    } @else {
      @if (partida(); as p) {
        @if (resultado(); as r) {
          <section class="g-card g-resultado" aria-live="polite">
            <span class="s-feature-icon yellow"><app-icon name="lucide-medalla" /></span>
            <h2>¡Partida terminada!</h2>
            <span class="g-numero">{{ r.aciertos }}/{{ r.total }}</span>
            <p>Aciertos · ganaste <strong>{{ r.puntos }} pts</strong></p>
            <div class="g-acciones">
              <button type="button" class="s-primary" (click)="salir()">Volver a la trivia</button>
            </div>
          </section>
        } @else {
          <section class="g-card g-quiz" aria-labelledby="triviaPregunta">
            <div class="g-reloj" [attr.data-urgente]="restante() <= 10">
              <span>Pregunta {{ indice() + 1 }} de {{ p.preguntas.length }}</span>
              <span role="timer" aria-live="off"><app-icon name="lucide-cronometro" />{{ restante() }} s</span>
            </div>
            <div class="g-barra" aria-hidden="true"><span [style.width.%]="(restante() / p.segundos) * 100"></span></div>
            @if (p.preguntas[indice()]; as q) {
              <fieldset class="g-opciones">
                <legend id="triviaPregunta" tabindex="-1" #enunciado>{{ q.enunciado }}</legend>
                @for (o of q.opciones; track $index) {
                  <button
                    type="button"
                    class="g-opcion"
                    [disabled]="!!respuesta() || enviando()"
                    [attr.data-estado]="estadoOpcion($index)"
                    (click)="responder($index)"
                  >
                    <b>{{ 'ABCD'[$index] }}.</b> {{ o }}
                  </button>
                }
              </fieldset>
            }
            <div aria-live="polite">
              @if (respuesta(); as r) {
                <div class="g-feedback" [attr.data-tono]="r.correcta ? 'ok' : 'mal'">
                  <strong>{{ r.correcta ? '¡Correcto!' : r.aTiempo ? 'Respuesta incorrecta.' : 'Se acabó el tiempo.' }}</strong>
                  {{ r.explicacion }}
                </div>
                <div class="g-acciones">
                  <button type="button" class="s-primary" (click)="siguiente()">
                    {{ indice() + 1 < p.preguntas.length ? 'Siguiente pregunta' : 'Ver resultado' }}
                  </button>
                </div>
              }
            </div>
          </section>
        }
      } @else if (estado(); as e) {
        <div class="g-grid">
          <section class="g-card g-card--portada">
            <img class="g-portada" src="/portadas/trivia.svg" alt="" width="640" height="360" />
            <h2>¿Listo para jugar?</h2>
            <p>
              Gana hasta <strong>{{ e.puntosMaximos }} pts</strong> por partida. Te quedan
              <strong>{{ e.restantes }} de {{ e.maximo }}</strong> partidas en las últimas 24 horas.
            </p>
            @if (!e.disponible) {
              <p class="g-aviso" role="status">
                <app-icon name="clock" />
                @if (e.preguntas < 10) {
                  Estamos preparando nuevas preguntas. Vuelve pronto.
                } @else {
                  Podrás volver a jugar el {{ e.proxima | date: 'dd/MM/yyyy HH:mm' : '-0500' }}.
                }
              </p>
            }
            <div class="g-acciones">
              <button type="button" class="s-primary" [disabled]="!e.disponible || enviando()" (click)="jugar()">
                {{ enviando() ? 'Preparando…' : 'Empezar partida' }}
              </button>
            </div>
          </section>
          <section class="g-card" aria-labelledby="histTitulo">
            <h2 id="histTitulo">Tus últimas partidas</h2>
            <ul class="g-lista">
              @for (h of e.historial; track h.id) {
                <li>
                  <div>
                    <strong>{{ h.aciertos }} de 10 aciertos</strong>
                    <small>{{ h.inicio | date: 'dd/MM/yyyy HH:mm' : '-0500' }}</small>
                  </div>
                  <span class="g-pill" data-tono="marca">+{{ h.puntos }} pts</span>
                </li>
              } @empty {
                <li>Aún no has jugado. ¡Tu primera partida te espera!</li>
              }
            </ul>
          </section>
        </div>
      }
    }

    @if (modalIA()) {
      <app-modal idTitulo="iaTriviaTitulo" [ocupado]="generando() || envio.ocupado()" (cerrar)="cerrarIA()">
        @if (!propuestas().length) {
          <app-ia-borrador
            idTitulo="iaTriviaTitulo"
            titulo="Preguntas de trivia con IA"
            descripcion="La IA propone preguntas a partir de una capacitación o un archivo. Tú eliges cuáles entran al banco."
            boton="Generar preguntas"
            [ocupado]="generando()"
            (generar)="generarTrivia($event)"
          >
            <div class="g-fila">
              <div class="s-field">
                <label for="iaTema">Tema</label>
                <select id="iaTema" aria-describedby="iaTema-ayuda" (change)="iaTema.set($any($event.target).value)">
                  @for (t of temas(); track t) {
                    <option [value]="t" [selected]="iaTema() === t">{{ t }}</option>
                  }
                </select>
                <small class="s-help" id="iaTema-ayuda">Se asigna a todas las preguntas.</small>
              </div>
              <div class="s-field">
                <label for="iaDif">Dificultad</label>
                <select id="iaDif" aria-describedby="iaDif-ayuda" (change)="iaDificultad.set($any($event.target).value)">
                  @for (d of dificultades(); track d) {
                    <option [value]="d" [selected]="iaDificultad() === d">{{ d }}</option>
                  }
                </select>
                <small class="s-help" id="iaDif-ayuda">Nivel de las preguntas.</small>
              </div>
              <div class="s-field">
                <label for="iaCant">Cantidad</label>
                <input id="iaCant" type="number" min="3" max="15" [value]="iaCantidad()" (input)="iaCantidad.set(+$any($event.target).value)" aria-describedby="iaCant-ayuda" />
                <small class="s-help" id="iaCant-ayuda">De 3 a 15.</small>
              </div>
            </div>
          </app-ia-borrador>
        } @else {
          <div class="ia-revision">
            <h2 id="iaTriviaTitulo" tabindex="-1">Revisa las preguntas propuestas</h2>
            <p class="ia-revision__aviso" role="status" tabindex="-1">
              <app-icon name="lucide-estrella" />La IA propuso {{ propuestas().length }} preguntas. Revisa cada una y desmarca las que no sirvan.
            </p>
            <ol class="ia-revision__lista">
              @for (q of propuestas(); track $index; let i = $index) {
                <li>
                  <label class="g-check">
                    <input type="checkbox" [checked]="elegidas()[i]" (change)="alternar(i)" [attr.aria-describedby]="'iaq' + i" />
                    <span [id]="'iaq' + i">
                      <strong>{{ q.enunciado }}</strong>
                      <span class="ia-revision__opciones">
                        @for (o of q.opciones; track $index) {
                          <span [attr.data-ok]="$index === q.correcta">{{ $index === q.correcta ? '✓ ' : '' }}{{ o }}</span>
                        }
                      </span>
                      @if (q.explicacion) {
                        <small>{{ q.explicacion }}</small>
                      }
                    </span>
                  </label>
                </li>
              }
            </ol>
            <label class="g-check ia-revision__confirma">
              <input type="checkbox" [checked]="revisado()" (change)="revisado.set(!revisado())" />
              <span>Revisé las preguntas seleccionadas y su información es correcta.</span>
            </label>
            <div class="s-form-actions">
              <button type="button" class="s-secondary" [disabled]="envio.ocupado()" (click)="propuestas.set([])">Generar otras</button>
              <button type="button" class="s-primary" [disabled]="envio.ocupado() || !revisado() || !cuantasElegidas()" (click)="guardarPropuestas()">
                {{ envio.ocupado() ? 'Guardando…' : 'Agregar ' + cuantasElegidas() + ' al banco' }}
              </button>
            </div>
          </div>
        }
      </app-modal>
    }

    @if (modal()) {
      <app-modal [ocupado]="envio.ocupado()" (cerrar)="modal.set(false)">
        <span class="s-feature-icon yellow"><app-icon name="game" /></span>
        <h2 id="dialogTitle">{{ editando() ? 'Editar pregunta' : 'Nueva pregunta' }}</h2>
        <form class="g-form" (submit)="$event.preventDefault(); guardar()" novalidate>
          <app-campo para="pregEnunciado" etiqueta="Enunciado" ayuda="De 10 a 300 caracteres." [requerido]="true" [error]="envio.error('enunciado')">
            <textarea id="pregEnunciado" rows="2" maxlength="300" [value]="borrador().enunciado" (input)="cambiar('enunciado', $any($event.target).value)" aria-describedby="pregEnunciado-ayuda pregEnunciado-error"></textarea>
          </app-campo>
          <fieldset class="s-field">
            <legend>Opciones (marca la correcta)</legend>
            @for (o of borrador().opciones; track $index) {
              <div class="g-check">
                <input type="radio" name="pregCorrecta" [id]="'pregOk' + $index" [checked]="borrador().correcta === $index" (change)="cambiar('correcta', $index)" [attr.aria-label]="'Opción ' + ($index + 1) + ' es la correcta'" />
                <input class="s-grow" [id]="'pregOp' + $index" maxlength="150" [value]="o" (input)="opcion($index, $any($event.target).value)" [attr.aria-label]="'Texto de la opción ' + ($index + 1)" />
                @if (borrador().opciones.length > 2) {
                  <button type="button" class="s-icon-button" (click)="quitarOpcion($index)" [attr.aria-label]="'Quitar opción ' + ($index + 1)"><app-icon name="trash" /></button>
                }
              </div>
            }
            @if (borrador().opciones.length < 4) {
              <button type="button" class="s-secondary" (click)="agregarOpcion()"><app-icon name="plus" />Agregar opción</button>
            }
            <small class="s-help">De 2 a 4 opciones y exactamente 1 correcta.</small>
            @if (envio.error('opciones') || envio.error('correcta'); as m) {
              <small class="s-error">{{ m }}</small>
            }
          </fieldset>
          <app-campo para="pregExplicacion" etiqueta="Explicación" ayuda="Se muestra después de responder. Hasta 300 caracteres." [opcional]="true" [error]="envio.error('explicacion')">
            <textarea id="pregExplicacion" rows="2" maxlength="300" [value]="borrador().explicacion" (input)="cambiar('explicacion', $any($event.target).value)" aria-describedby="pregExplicacion-ayuda pregExplicacion-error"></textarea>
          </app-campo>
          <div class="g-fila">
            <app-campo para="pregTema" etiqueta="Tema" ayuda="Agrupa las preguntas." [requerido]="true" [error]="envio.error('tema')">
              <select id="pregTema" (change)="cambiar('tema', $any($event.target).value)" aria-describedby="pregTema-ayuda pregTema-error">
                @for (t of temas(); track t) {
                  <option [value]="t" [selected]="borrador().tema === t">{{ t }}</option>
                }
              </select>
            </app-campo>
            <app-campo para="pregDif" etiqueta="Dificultad" ayuda="Nivel de la pregunta." [requerido]="true" [error]="envio.error('dificultad')">
              <select id="pregDif" (change)="cambiar('dificultad', $any($event.target).value)" aria-describedby="pregDif-ayuda pregDif-error">
                @for (d of dificultades(); track d) {
                  <option [value]="d" [selected]="borrador().dificultad === d">{{ d }}</option>
                }
              </select>
            </app-campo>
          </div>
          <div class="s-form-actions">
            <button type="button" class="s-secondary" [disabled]="envio.ocupado()" (click)="modal.set(false)">Cancelar</button>
            <button type="submit" class="s-primary" [disabled]="envio.ocupado()">{{ envio.ocupado() ? 'Guardando…' : 'Guardar pregunta' }}</button>
          </div>
        </form>
      </app-modal>
    }
  `,
})
export class TriviaPage implements OnInit, OnDestroy {
  private api = inject(AprendizajeApi);
  private avisos = inject(AvisoService);
  private session = inject(SessionStore);
  readonly envio = new EnvioFormulario(this.avisos);
  readonly gestion = this.session.interfaz() === 'ADMINISTRACION';
  private enunciado = viewChild<ElementRef<HTMLElement>>('enunciado');

  readonly cargando = signal(true);
  readonly error = signal('');
  // Socio
  readonly estado = signal<EstadoTrivia | null>(null);
  readonly partida = signal<Partida | null>(null);
  readonly indice = signal(0);
  readonly restante = signal(30);
  readonly respuesta = signal<Respuesta | null>(null);
  readonly resultado = signal<{ aciertos: number; total: number; puntos: number } | null>(null);
  readonly enviando = signal(false);
  private reloj?: ReturnType<typeof setInterval>;
  // Gestión
  readonly preguntas = signal<PreguntaTrivia[]>([]);
  readonly temas = signal<string[]>([]);
  readonly dificultades = signal<string[]>([]);
  readonly activas = signal(0);
  private filtros: Record<string, string> = {};
  readonly modal = signal(false);
  readonly editando = signal<PreguntaTrivia | null>(null);
  readonly borrador = signal({ enunciado: '', opciones: ['', ''], correcta: 0, explicacion: '', tema: 'Ahorro', dificultad: 'Básico' });

  // Borrador con IA
  readonly modalIA = signal(false);
  readonly generando = signal(false);
  readonly iaTema = signal('Ahorro');
  readonly iaDificultad = signal('Básico');
  readonly iaCantidad = signal(10);
  readonly propuestas = signal<{ enunciado: string; opciones: string[]; correcta: number; explicacion: string; tema: string; dificultad: string }[]>([]);
  readonly elegidas = signal<boolean[]>([]);
  readonly revisado = signal(false);
  cuantasElegidas = () => this.elegidas().filter(Boolean).length;

  abrirIA(): void {
    this.propuestas.set([]);
    this.revisado.set(false);
    this.iaTema.set(this.temas()[0] ?? 'Ahorro');
    this.modalIA.set(true);
    setTimeout(() => document.getElementById('iaTriviaTitulo')?.focus(), 30);
  }
  cerrarIA(): void {
    this.modalIA.set(false);
  }
  async generarTrivia(fuente: { capacitacionId?: number; fuenteId?: number }): Promise<void> {
    this.generando.set(true);
    try {
      const r = await firstValueFrom(
        this.api.borradorTrivia({ ...fuente, tema: this.iaTema(), dificultad: this.iaDificultad(), cantidad: Math.min(15, Math.max(3, this.iaCantidad() || 10)) }),
      );
      this.propuestas.set(r.preguntas);
      this.elegidas.set(r.preguntas.map(() => true));
      this.revisado.set(false);
      setTimeout(() => document.querySelector<HTMLElement>('.ia-revision__aviso')?.focus());
    } catch (e) {
      this.avisos.error(leerError(e).mensaje);
    } finally {
      this.generando.set(false);
    }
  }
  alternar(i: number): void {
    this.elegidas.update((l) => l.map((v, j) => (j === i ? !v : v)));
  }
  async guardarPropuestas(): Promise<void> {
    const lista = this.propuestas().filter((_, i) => this.elegidas()[i]);
    let guardadas = 0;
    for (const q of lista) if (await this.envio.enviar(this.api.guardarPregunta(q))) guardadas++;
    if (guardadas) this.avisos.exito(guardadas + ' pregunta(s) agregadas al banco.');
    this.modalIA.set(false);
    void this.cargar();
    setTimeout(() => document.getElementById('btnTriviaIA')?.focus());
  }

  ngOnInit(): void {
    void this.cargar();
  }
  ngOnDestroy(): void {
    clearInterval(this.reloj);
  }

  async cargar(): Promise<void> {
    this.cargando.set(true);
    this.error.set('');
    try {
      if (this.gestion) {
        const r = await firstValueFrom(this.api.preguntasTrivia(this.filtros));
        this.preguntas.set(r.items);
        this.temas.set(r.temas);
        this.dificultades.set(r.dificultades);
        this.activas.set(r.activas);
      } else this.estado.set(await firstValueFrom(this.api.estadoTrivia()));
    } catch (e) {
      this.error.set(leerError(e).mensaje);
    } finally {
      this.cargando.set(false);
    }
  }

  /* ---------- Juego ---------- */
  async jugar(): Promise<void> {
    this.enviando.set(true);
    try {
      const p = await firstValueFrom(this.api.nuevaPartida());
      this.resultado.set(null);
      this.partida.set(p);
      this.mostrar(0);
    } catch (e) {
      this.avisos.error(leerError(e).mensaje);
      void this.cargar();
    } finally {
      this.enviando.set(false);
    }
  }

  private mostrar(i: number): void {
    this.indice.set(i);
    this.respuesta.set(null);
    const segundos = this.partida()?.segundos ?? 30;
    const limite = Date.now() + segundos * 1000;
    this.restante.set(segundos);
    clearInterval(this.reloj);
    this.reloj = setInterval(() => {
      const s = Math.max(0, Math.ceil((limite - Date.now()) / 1000));
      this.restante.set(s);
      if (s === 0) void this.responder(null);
    }, 250);
    setTimeout(() => this.enunciado()?.nativeElement.focus());
  }

  async responder(opcion: number | null): Promise<void> {
    const p = this.partida();
    if (!p || this.respuesta() || this.enviando()) return;
    clearInterval(this.reloj);
    this.enviando.set(true);
    try {
      const r = await firstValueFrom(this.api.responder(p.id, this.indice(), opcion));
      this.respuesta.set({ ...r, elegida: opcion });
    } catch (e) {
      this.avisos.error(leerError(e).mensaje);
    } finally {
      this.enviando.set(false);
    }
  }

  estadoOpcion(i: number): string | null {
    const r = this.respuesta();
    if (!r) return null;
    if (i === r.respuesta) return 'correcta';
    return i === r.elegida ? 'incorrecta' : null;
  }

  async siguiente(): Promise<void> {
    const p = this.partida();
    if (!p) return;
    if (this.indice() + 1 < p.preguntas.length) {
      this.mostrar(this.indice() + 1);
      return;
    }
    this.enviando.set(true);
    try {
      this.resultado.set(await firstValueFrom(this.api.terminarPartida(p.id)));
    } catch (e) {
      this.avisos.error(leerError(e).mensaje);
    } finally {
      this.enviando.set(false);
    }
  }

  salir(): void {
    this.partida.set(null);
    this.resultado.set(null);
    void this.cargar();
  }

  /* ---------- Banco de preguntas ---------- */
  filtrar(campo: string, valor: string): void {
    this.filtros = { ...this.filtros, [campo]: valor };
    if (!valor) delete this.filtros[campo];
    void this.cargar();
  }

  abrir(p?: PreguntaTrivia): void {
    this.envio.limpiar();
    this.editando.set(p ?? null);
    this.borrador.set(
      p
        ? { enunciado: p.enunciado, opciones: [...p.opciones], correcta: p.correcta ?? 0, explicacion: p.explicacion ?? '', tema: p.tema, dificultad: p.dificultad }
        : { enunciado: '', opciones: ['', ''], correcta: 0, explicacion: '', tema: this.temas()[0] ?? 'Ahorro', dificultad: this.dificultades()[0] ?? 'Básico' },
    );
    this.modal.set(true);
  }
  cambiar(campo: string, valor: string | number): void {
    this.borrador.update((b) => ({ ...b, [campo]: valor }));
  }
  opcion(i: number, valor: string): void {
    this.borrador.update((b) => ({ ...b, opciones: b.opciones.map((o, j) => (j === i ? valor : o)) }));
  }
  agregarOpcion(): void {
    this.borrador.update((b) => ({ ...b, opciones: [...b.opciones, ''] }));
  }
  quitarOpcion(i: number): void {
    this.borrador.update((b) => ({
      ...b,
      opciones: b.opciones.filter((_, j) => j !== i),
      correcta: b.correcta === i ? 0 : b.correcta > i ? b.correcta - 1 : b.correcta,
    }));
  }
  async guardar(): Promise<void> {
    const ok = await this.envio.enviar(
      this.api.guardarPregunta(this.borrador(), this.editando()?.id),
      this.editando() ? 'Pregunta actualizada.' : 'Pregunta agregada al banco.',
    );
    if (ok) {
      this.modal.set(false);
      void this.cargar();
    }
  }
  async activar(p: PreguntaTrivia): Promise<void> {
    if (await this.envio.enviar(this.api.activarPregunta(p.id, !p.activa), p.activa ? 'Pregunta desactivada.' : 'Pregunta activada.'))
      void this.cargar();
  }
}
