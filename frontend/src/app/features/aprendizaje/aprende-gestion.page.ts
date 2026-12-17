import { DecimalPipe } from '@angular/common';
import { Component, OnInit, inject, signal } from '@angular/core';
import { FormBuilder, ReactiveFormsModule } from '@angular/forms';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import { firstValueFrom } from 'rxjs';
import { leerError } from '../../core/http/api-error';
import { AvisoService } from '../../core/ui/aviso.service';
import { CampoComponent } from '../../shared/campo/campo.component';
import { IconComponent } from '../../shared/icon/icon.component';
import { ModalComponent } from '../../shared/modal/modal.component';
import { IaBorradorComponent } from './ia-borrador.component';
import { AprendizajeApi, Capacitacion, FuenteIA, Taller } from './aprendizaje.api';
import { EnvioFormulario } from '../../shared/envio-formulario';
import { ahoraLocal, fechaLarga, isoALocal, localAIso } from '../../shared/fechas';

type Pestana = 'cursos' | 'talleres' | 'opiniones';
const ESTADO: Record<string, { texto: string; tono: string }> = {
  BORRADOR: { texto: 'Borrador', tono: 'alerta' },
  PUBLICADA: { texto: 'Publicada', tono: 'ok' },
  INACTIVA: { texto: 'Inactiva', tono: 'apagado' },
};

/**
 * Gestión de capacitaciones y talleres (HU-039 crear capacitaciones · HU-041 crear talleres ·
 * HU-043 asistencia · HU-061 resultados de encuestas).
 */
@Component({
  selector: 'app-aprende-gestion-page',
  imports: [DecimalPipe, ReactiveFormsModule, RouterLink, CampoComponent, IconComponent, ModalComponent, IaBorradorComponent],
  template: `
    <div class="s-page-heading">
      <div>
        <span class="s-eyebrow muted">GESTIONA LA COMUNIDAD</span>
        <h1>Capacitaciones y talleres</h1>
        <p>Publica cursos en la plataforma, programa talleres y revisa la opinión de los socios.</p>
      </div>
      <div class="s-heading-actions">
        @if (pestana() === 'cursos') {
          <button type="button" class="s-secondary" id="btnCursoIA" (click)="abrirIA()"><app-icon name="lucide-estrella" />Generar con IA</button>
          <button type="button" class="s-primary" id="btnCursoNuevo" (click)="abrirCurso()"><app-icon name="plus" />Nueva capacitación</button>
        } @else if (pestana() === 'talleres') {
          <button type="button" class="s-primary" (click)="abrirTaller()"><app-icon name="plus" />Nuevo taller</button>
        }
      </div>
    </div>

    <div class="g-tabs" role="tablist" aria-label="Sección">
      @for (p of pestanas; track p.id; let i = $index) {
        <button type="button" role="tab" [id]="'tab-' + p.id" [attr.aria-selected]="pestana() === p.id" [attr.tabindex]="pestana() === p.id ? 0 : -1" (click)="cambiar(p.id)" (keydown.arrowRight)="mover(i, 1)" (keydown.arrowLeft)="mover(i, -1)">
          {{ p.texto }}
        </button>
      }
    </div>

    @if (error()) {
      <div class="s-inline-empty" role="alert">
        {{ error() }}
        <button type="button" class="s-secondary" (click)="cargar()">Volver a intentar</button>
      </div>
    }

    <section role="tabpanel" [attr.aria-labelledby]="'tab-' + pestana()" [attr.aria-busy]="cargando()">
      @switch (pestana()) {
        @case ('cursos') {
          <ul class="g-lista">
            @for (c of cursos(); track c.id) {
              <li>
                <div>
                  <strong>{{ c.titulo }}</strong>
                  <small>{{ c.tema }} · {{ c.modulos }} módulo(s) · {{ c.lecciones }} lección(es) · {{ c.preguntas }} pregunta(s) · {{ c.participantes }} participante(s), {{ c.aprobados }} aprobado(s)</small>
                </div>
                @if (c.generadoIA && c.estado === 'BORRADOR') {
                  <span class="g-pill" data-tono="alerta"><app-icon name="lucide-estrella" />IA · por revisar</span>
                }
                <span class="g-pill" [attr.data-tono]="estado(c.estado).tono">{{ estado(c.estado).texto }}</span>
                <a class="s-secondary" [routerLink]="['/panel/aprende', c.id]"><app-icon name="edit" />Administrar</a>
              </li>
            } @empty {
              @if (!cargando()) {
                <li>Aún no hay capacitaciones. Crea la primera.</li>
              }
            }
          </ul>
        }
        @case ('talleres') {
          <ul class="g-lista">
            @for (t of talleres(); track t.id) {
              <li>
                <div>
                  <strong>{{ t.titulo }}</strong>
                  <small>{{ fechaLarga(t.fecha) }} · {{ t.modalidad === 'VIRTUAL' ? 'Virtual' : t.lugar }}</small>
                  <small>{{ t.inscritos }} de {{ t.cupos }} inscritos · {{ t.asistentes }} asistieron</small>
                </div>
                <span class="g-pill" [attr.data-tono]="t.estado === 'CANCELADO' ? 'apagado' : 'ok'">{{ t.estado === 'CANCELADO' ? 'Cancelado' : 'Publicado' }}</span>
                @if (t.estado !== 'CANCELADO') {
                  <button type="button" class="s-secondary" (click)="verInscritos(t)"><app-icon name="usuarios" />Asistencia</button>
                  @if (futuro(t)) {
                    <button type="button" class="s-secondary" (click)="abrirTaller(t)"><app-icon name="edit" />Editar</button>
                    <button type="button" class="s-secondary" (click)="cancelar(t)">Cancelar</button>
                  }
                }
              </li>
            } @empty {
              @if (!cargando()) {
                <li>No hay talleres. Programa el primero.</li>
              }
            }
          </ul>
        }
        @case ('opiniones') {
          <div class="g-grid">
            @for (v of opiniones(); track v.actividad + v.actividadId) {
              <article class="g-card">
                <span class="g-pill" data-tono="marca">{{ v.actividad === 'TALLER' ? 'Taller' : 'Capacitación' }}</span>
                <h2>{{ nombreActividad(v.actividad, v.actividadId) }}</h2>
                <p>{{ v.respuestas }} respuesta(s)</p>
                <ul class="g-lista">
                  @for (pr of preguntasEncuesta(); track $index) {
                    <li>
                      <div>{{ pr }}</div>
                      <strong>{{ v.promedios[$index] | number: '1.1-1' }} / 5</strong>
                    </li>
                  }
                </ul>
                @if (v.comentarios.length) {
                  <details>
                    <summary>Comentarios ({{ v.comentarios.length }})</summary>
                    <ul>
                      @for (c of v.comentarios; track $index) {
                        <li>{{ c }}</li>
                      }
                    </ul>
                  </details>
                }
              </article>
            } @empty {
              @if (!cargando()) {
                <div class="s-empty">
                  <app-icon name="lucide-estrella" />
                  <h3>Aún no hay opiniones</h3>
                  <p>Aparecerán cuando los socios califiquen capacitaciones y talleres.</p>
                </div>
              }
            }
          </div>
        }
      }
    </section>

    @if (modal() === 'curso') {
      <app-modal [ocupado]="envio.ocupado()" (cerrar)="modal.set(null)">
        <span class="s-feature-icon yellow"><app-icon name="book" /></span>
        <h2 id="dialogTitle">Nueva capacitación</h2>
        <p>Se crea como borrador. Luego agrega materiales y al menos 5 preguntas para publicarla.</p>
        <form class="g-form" [formGroup]="curso" (ngSubmit)="guardarCurso()" novalidate>
          <app-campo para="cTitulo" etiqueta="Título" ayuda="De 5 a 100 caracteres." [requerido]="true" [error]="envio.error('titulo')">
            <input id="cTitulo" formControlName="titulo" maxlength="100" aria-describedby="cTitulo-ayuda cTitulo-error" />
          </app-campo>
          <app-campo para="cDesc" etiqueta="Descripción" ayuda="Qué aprenderá el socio. Hasta 600 caracteres." [opcional]="true" [error]="envio.error('descripcion')">
            <textarea id="cDesc" rows="3" maxlength="600" formControlName="descripcion" aria-describedby="cDesc-ayuda cDesc-error"></textarea>
          </app-campo>
          <div class="g-fila">
            <app-campo para="cTema" etiqueta="Tema" ayuda="Clasifica el curso." [requerido]="true" [error]="envio.error('tema')">
              <select id="cTema" formControlName="tema" aria-describedby="cTema-ayuda cTema-error">
                @for (t of temas(); track t) {
                  <option [value]="t">{{ t }}</option>
                }
              </select>
            </app-campo>
            <app-campo para="cDur" etiqueta="Duración (min)" ayuda="De 5 a 600." [requerido]="true" [error]="envio.error('duracionMin')">
              <input id="cDur" type="number" min="5" max="600" formControlName="duracionMin" aria-describedby="cDur-ayuda cDur-error" />
            </app-campo>
            <app-campo para="cMin" etiqueta="Puntaje mínimo (%)" ayuda="De 50 a 100." [requerido]="true" [error]="envio.error('puntajeMinimo')">
              <input id="cMin" type="number" min="50" max="100" formControlName="puntajeMinimo" aria-describedby="cMin-ayuda cMin-error" />
            </app-campo>
          </div>
          <label class="g-check"><input type="checkbox" formControlName="aleatorio" />Mostrar las preguntas en orden aleatorio</label>
          <label class="g-check"><input type="checkbox" formControlName="mostrarRespuestas" />Mostrar las respuestas correctas al terminar</label>
          <div class="s-form-actions">
            <button type="button" class="s-secondary" [disabled]="envio.ocupado()" (click)="modal.set(null)">Cancelar</button>
            <button type="submit" class="s-primary" [disabled]="envio.ocupado()">{{ envio.ocupado() ? 'Creando…' : 'Crear borrador' }}</button>
          </div>
        </form>
      </app-modal>
    }

    @if (modal() === 'ia') {
      <app-modal [ocupado]="generando()" (cerrar)="modal.set(null)">
        <app-ia-borrador
          idTitulo="dialogTitle"
          titulo="Generar capacitación con IA"
          descripcion="Sube el temario en PDF, Word o texto y la IA arma módulos, lecciones, preguntas y la prueba final. Se guarda como borrador para que lo revises y corrijas."
          boton="Generar capacitación"
          [soloArchivo]="true"
          [ocupado]="generando()"
          (generar)="generarCurso($event)"
        >
          <div class="g-fila">
            <div class="s-field">
              <label for="iaCursoTema">Tema</label>
              <select id="iaCursoTema" aria-describedby="iaCursoTema-ayuda" [value]="iaTema()" (change)="iaTema.set($any($event.target).value)">
                @for (t of temas(); track t) {
                  <option [value]="t" [selected]="t === iaTema()">{{ t }}</option>
                }
              </select>
              <small class="s-help" id="iaCursoTema-ayuda">Clasifica el curso.</small>
            </div>
            <div class="s-field">
              <label for="iaCursoNivel">Nivel</label>
              <select id="iaCursoNivel" aria-describedby="iaCursoNivel-ayuda" (change)="iaNivel.set($any($event.target).value)">
                @for (n of niveles; track n) {
                  <option [value]="n" [selected]="n === iaNivel()">{{ n }}</option>
                }
              </select>
              <small class="s-help" id="iaCursoNivel-ayuda">Para quién es el curso.</small>
            </div>
            <div class="s-field">
              <label for="iaCursoMod">Módulos</label>
              <input id="iaCursoMod" type="number" min="2" max="4" [value]="iaModulos()" (input)="iaModulos.set(+$any($event.target).value)" aria-describedby="iaCursoMod-ayuda" />
              <small class="s-help" id="iaCursoMod-ayuda">De 2 a 4.</small>
            </div>
          </div>
        </app-ia-borrador>
      </app-modal>
    }

    @if (modal() === 'taller') {
      <app-modal [ocupado]="envio.ocupado()" (cerrar)="modal.set(null)">
        <span class="s-feature-icon yellow"><app-icon name="lucide-agencia" /></span>
        <h2 id="dialogTitle">{{ editando() ? 'Editar taller' : 'Nuevo taller' }}</h2>
        @if (editando()) {
          <p>Los inscritos recibirán un aviso con los cambios.</p>
        }
        <form class="g-form" [formGroup]="taller" (ngSubmit)="guardarTaller()" novalidate>
          <app-campo para="tTitulo" etiqueta="Título" ayuda="De 5 a 100 caracteres." [requerido]="true" [error]="envio.error('titulo')">
            <input id="tTitulo" formControlName="titulo" maxlength="100" aria-describedby="tTitulo-ayuda tTitulo-error" />
          </app-campo>
          <div class="ia-redactar">
            <button type="button" class="s-secondary" [disabled]="redactando() || envio.ocupado()" (click)="redactarTaller()">
              <app-icon name="lucide-estrella" />{{ redactando() ? 'Redactando…' : 'Redactar descripción y agenda con IA' }}
            </button>
            <small class="s-help" aria-live="polite">
              {{ redactando() ? 'Esto puede tardar hasta un minuto.' : 'Opcional. Usa el título y lo que ya escribiste en la descripción como notas. Revisa el resultado.' }}
            </small>
          </div>
          <app-campo para="tDesc" etiqueta="Descripción" ayuda="Hasta 600 caracteres." [opcional]="true" [error]="envio.error('descripcion')">
            <textarea id="tDesc" rows="2" maxlength="600" formControlName="descripcion" aria-describedby="tDesc-ayuda tDesc-error"></textarea>
          </app-campo>
          <div class="g-fila">
            <app-campo para="tFecha" etiqueta="Fecha y hora" ayuda="Hora de Ecuador." [requerido]="true" [error]="envio.error('fecha')">
              <input id="tFecha" type="datetime-local" [min]="minimo" formControlName="fecha" aria-describedby="tFecha-ayuda tFecha-error" />
            </app-campo>
            <app-campo para="tDur" etiqueta="Duración (min)" ayuda="De 15 a 480." [requerido]="true" [error]="envio.error('duracionMin')">
              <input id="tDur" type="number" min="15" max="480" formControlName="duracionMin" aria-describedby="tDur-ayuda tDur-error" />
            </app-campo>
            <app-campo para="tCupos" etiqueta="Cupos" ayuda="De 1 a 1000." [requerido]="true" [error]="envio.error('cupos')">
              <input id="tCupos" type="number" min="1" max="1000" formControlName="cupos" aria-describedby="tCupos-ayuda tCupos-error" />
            </app-campo>
          </div>
          <fieldset class="s-field">
            <legend>Modalidad</legend>
            <label class="g-check"><input type="radio" formControlName="modalidad" value="PRESENCIAL" />Presencial</label>
            <label class="g-check"><input type="radio" formControlName="modalidad" value="VIRTUAL" />Virtual (Zoom, Meet o Teams)</label>
          </fieldset>
          @if (taller.controls.modalidad.value === 'VIRTUAL') {
            <app-campo para="tEnlace" etiqueta="Enlace de la sesión" ayuda="Debe empezar por https://. Solo lo ven los inscritos." [requerido]="true" [error]="envio.error('enlace')">
              <input id="tEnlace" type="url" formControlName="enlace" maxlength="300" aria-describedby="tEnlace-ayuda tEnlace-error" />
            </app-campo>
            <app-campo para="tLugar" etiqueta="Plataforma" ayuda="Ej. En línea por Zoom." [opcional]="true" [error]="envio.error('lugar')">
              <input id="tLugar" formControlName="lugar" maxlength="120" aria-describedby="tLugar-ayuda tLugar-error" />
            </app-campo>
          } @else {
            <app-campo para="tLugar" etiqueta="Lugar" ayuda="Agencia, dirección y ciudad." [requerido]="true" [error]="envio.error('lugar')">
              <input id="tLugar" formControlName="lugar" maxlength="120" aria-describedby="tLugar-ayuda tLugar-error" />
            </app-campo>
          }
          <app-campo para="tFacilita" etiqueta="Facilitador" ayuda="Persona o equipo a cargo. Hasta 80 caracteres." [opcional]="true" [error]="envio.error('facilitador')">
            <input id="tFacilita" formControlName="facilitador" maxlength="80" aria-describedby="tFacilita-ayuda tFacilita-error" />
          </app-campo>
          <app-campo para="tAgenda" etiqueta="Agenda" ayuda="Un tema o actividad por línea, hasta 10." [opcional]="true" [error]="envio.error('agenda')">
            <textarea id="tAgenda" rows="4" formControlName="agenda" aria-describedby="tAgenda-ayuda tAgenda-error"></textarea>
          </app-campo>
          <app-campo para="tPortada" etiqueta="Portada" ayuda="Ilustración que acompaña al taller." [opcional]="true" [error]="envio.error('portada')">
            <select id="tPortada" formControlName="portada" aria-describedby="tPortada-ayuda tPortada-error">
              <option value="">Sin portada</option>
              @for (p of portadas; track p.url) {
                <option [value]="p.url">{{ p.nombre }}</option>
              }
            </select>
          </app-campo>
          <div class="s-form-actions">
            <button type="button" class="s-secondary" [disabled]="envio.ocupado()" (click)="modal.set(null)">Cancelar</button>
            <button type="submit" class="s-primary" [disabled]="envio.ocupado()">{{ envio.ocupado() ? 'Guardando…' : 'Publicar taller' }}</button>
          </div>
        </form>
      </app-modal>
    }

    @if (modal() === 'asistencia' && asistencia(); as a) {
      <app-modal [ocupado]="envio.ocupado()" (cerrar)="modal.set(null)">
        <span class="s-feature-icon yellow"><app-icon name="usuarios" /></span>
        <h2 id="dialogTitle">Asistencia · {{ a.taller.titulo }}</h2>
        @if (!a.puedeMarcar) {
          <p class="g-aviso"><app-icon name="clock" />La asistencia se marca desde el inicio del taller y hasta 48 horas después.</p>
        }
        <ul class="g-lista">
          @for (i of a.items; track i.id) {
            <li>
              <div>{{ i.nombre }}</div>
              <label class="g-check">
                <input type="checkbox" [checked]="marcas()[i.id]" [disabled]="!a.puedeMarcar" (change)="marcar(i.id, $any($event.target).checked)" />Asistió
              </label>
            </li>
          } @empty {
            <li>Nadie se ha inscrito todavía.</li>
          }
        </ul>
        <div class="s-form-actions">
          <button type="button" class="s-secondary" [disabled]="envio.ocupado()" (click)="modal.set(null)">Cerrar</button>
          @if (a.puedeMarcar && a.items.length) {
            <button type="button" class="s-primary" [disabled]="envio.ocupado()" (click)="guardarAsistencia()">Guardar asistencia</button>
          }
        </div>
      </app-modal>
    }
  `,
})
export class AprendeGestionPage implements OnInit {
  private api = inject(AprendizajeApi);
  private route = inject(ActivatedRoute);
  private router = inject(Router);
  private fb = inject(FormBuilder).nonNullable;
  private avisos = inject(AvisoService);
  readonly envio = new EnvioFormulario(this.avisos);
  readonly fechaLarga = fechaLarga;
  readonly minimo = ahoraLocal();
  readonly pestanas: { id: Pestana; texto: string }[] = [
    { id: 'cursos', texto: 'Capacitaciones' },
    { id: 'talleres', texto: 'Talleres' },
    { id: 'opiniones', texto: 'Opiniones' },
  ];

  readonly pestana = signal<Pestana>('cursos');
  readonly cursos = signal<Capacitacion[]>([]);
  readonly temas = signal<string[]>([]);
  readonly talleres = signal<Taller[]>([]);
  readonly opiniones = signal<{ actividad: string; actividadId: number; respuestas: number; promedios: number[]; comentarios: string[] }[]>([]);
  readonly preguntasEncuesta = signal<string[]>([]);
  readonly cargando = signal(true);
  readonly error = signal('');
  readonly modal = signal<'curso' | 'ia' | 'taller' | 'asistencia' | null>(null);
  readonly niveles = ['Básico', 'Intermedio', 'Avanzado'];
  readonly iaTema = signal('Ahorro');
  readonly iaNivel = signal('Básico');
  readonly iaModulos = signal(3);
  readonly generando = signal(false);
  readonly redactando = signal(false);
  readonly editando = signal<Taller | null>(null);
  readonly asistencia = signal<{ taller: Taller; puedeMarcar: boolean; items: { id: number; nombre: string; asistencia: string | null }[] } | null>(null);
  readonly marcas = signal<Record<number, boolean>>({});

  readonly curso = this.fb.group({
    titulo: [''],
    descripcion: [''],
    tema: ['Ahorro'],
    duracionMin: [30],
    puntajeMinimo: [70],
    aleatorio: [false],
    mostrarRespuestas: [true],
  });
  readonly taller = this.fb.group({
    titulo: [''],
    descripcion: [''],
    fecha: [''],
    duracionMin: [60],
    cupos: [30],
    lugar: [''],
    enlace: [''],
    modalidad: ['PRESENCIAL'],
    facilitador: [''],
    agenda: [''],
    portada: [''],
  });
  readonly portadas = [
    { url: '/portadas/economia-circular.svg', nombre: 'Economía circular' },
    { url: '/portadas/criterios-economia-circular.svg', nombre: 'Criterios de economía circular' },
    { url: '/portadas/credito-responsable.svg', nombre: 'Crédito responsable' },
    { url: '/portadas/primer-credito.svg', nombre: 'Crédito' },
    { url: '/portadas/emprende.svg', nombre: 'Emprendimiento' },
    { url: '/portadas/presupuesto.svg', nombre: 'Presupuesto' },
  ];

  ngOnInit(): void {
    const ver = this.route.snapshot.queryParamMap.get('ver') as Pestana | null;
    if (ver && this.pestanas.some((p) => p.id === ver)) this.pestana.set(ver);
    void this.cargar();
  }

  estado = (e?: string) => ESTADO[e ?? 'BORRADOR'] ?? ESTADO['BORRADOR'];
  futuro = (t: Taller) => Date.parse(t.fecha) > Date.now();
  nombreActividad(tipo: string, id: number): string {
    const lista: { id: number; titulo: string }[] = tipo === 'TALLER' ? this.talleres() : this.cursos();
    return lista.find((x) => x.id === id)?.titulo ?? `#${id}`;
  }

  cambiar(p: Pestana): void {
    this.pestana.set(p);
    void this.router.navigate([], { queryParams: { ver: p === 'cursos' ? null : p }, replaceUrl: true });
  }
  mover(i: number, paso: number): void {
    const p = this.pestanas[(i + paso + this.pestanas.length) % this.pestanas.length];
    this.cambiar(p.id);
    setTimeout(() => document.getElementById('tab-' + p.id)?.focus());
  }

  async cargar(): Promise<void> {
    this.cargando.set(true);
    this.error.set('');
    try {
      const [c, t, v] = await Promise.all([
        firstValueFrom(this.api.capacitaciones()),
        firstValueFrom(this.api.talleres()),
        firstValueFrom(this.api.resumenValoraciones()),
      ]);
      this.cursos.set(c.items);
      this.temas.set(c.temas ?? []);
      this.talleres.set(t.items);
      this.opiniones.set(v.items);
      this.preguntasEncuesta.set(v.preguntas);
    } catch (e) {
      this.error.set(leerError(e).mensaje);
    } finally {
      this.cargando.set(false);
    }
  }

  abrirCurso(): void {
    this.envio.limpiar();
    this.curso.reset();
    this.modal.set('curso');
  }
  async guardarCurso(): Promise<void> {
    const v = this.curso.getRawValue();
    const c = await this.envio.enviar(
      this.api.guardarCapacitacion({ ...v, duracionMin: Number(v.duracionMin), puntajeMinimo: Number(v.puntajeMinimo) }),
      'Borrador creado. Agrega módulos, lecciones y preguntas.',
    );
    if (c) {
      this.modal.set(null);
      void this.router.navigate(['/panel/aprende', c.id]);
    }
  }

  abrirIA(): void {
    this.envio.limpiar();
    if (this.temas().length && !this.temas().includes(this.iaTema())) this.iaTema.set(this.temas()[0]);
    this.modal.set('ia');
  }
  async generarCurso(fuente: FuenteIA): Promise<void> {
    this.generando.set(true);
    try {
      const r = await firstValueFrom(
        this.api.capacitacionIA({ ...fuente, tema: this.iaTema(), nivel: this.iaNivel(), modulos: Math.min(4, Math.max(2, this.iaModulos() || 3)) }),
      );
      this.avisos.exito(`Borrador «${r.titulo}» creado con ${r.modulos} módulos. Revísalo antes de publicar.`);
      this.modal.set(null);
      void this.router.navigate(['/panel/aprende', r.id]);
    } catch (e) {
      this.avisos.error(leerError(e).mensaje);
    } finally {
      this.generando.set(false);
    }
  }

  async redactarTaller(): Promise<void> {
    const { titulo, descripcion } = this.taller.getRawValue();
    if (titulo.trim().length < 5) {
      this.avisos.error('Escribe primero el título del taller (al menos 5 caracteres).');
      document.getElementById('tTitulo')?.focus();
      return;
    }
    this.redactando.set(true);
    try {
      const r = await firstValueFrom(this.api.borradorTaller(titulo.trim(), descripcion));
      this.taller.patchValue({ descripcion: r.descripcion.slice(0, 600), agenda: r.agenda.slice(0, 10).join('\n') });
      this.avisos.exito('Listo: revisa la descripción y la agenda antes de publicar.');
      document.getElementById('tDesc')?.focus();
    } catch (e) {
      this.avisos.error(leerError(e).mensaje);
    } finally {
      this.redactando.set(false);
    }
  }

  abrirTaller(t?: Taller): void {
    this.envio.limpiar();
    this.editando.set(t ?? null);
    this.taller.reset(
      t
        ? {
            titulo: t.titulo,
            descripcion: t.descripcion ?? '',
            fecha: isoALocal(t.fecha),
            duracionMin: t.duracionMin,
            cupos: t.cupos,
            lugar: t.lugar,
            enlace: t.enlace ?? '',
            modalidad: t.modalidad ?? 'PRESENCIAL',
            facilitador: t.facilitador ?? '',
            agenda: (t.agenda ?? []).join('\n'),
            portada: t.portada ?? '',
          }
        : { fecha: ahoraLocal(7).slice(0, 11) + '18:00' },
    );
    this.modal.set('taller');
  }
  async guardarTaller(): Promise<void> {
    const v = this.taller.getRawValue();
    const datos = {
      ...v,
      fecha: v.fecha ? localAIso(v.fecha) : '',
      duracionMin: Number(v.duracionMin),
      cupos: Number(v.cupos),
      enlace: v.modalidad === 'VIRTUAL' ? v.enlace.trim() || null : null,
      agenda: v.agenda.split('\n').map((l) => l.trim()).filter(Boolean),
      portada: v.portada || null,
    };
    const ok = await this.envio.enviar(this.api.guardarTaller(datos, this.editando()?.id), this.editando() ? 'Taller actualizado.' : 'Taller publicado.');
    if (ok) {
      this.modal.set(null);
      void this.cargar();
    }
  }
  async cancelar(t: Taller): Promise<void> {
    if (!confirm(`¿Cancelar «${t.titulo}»? Se avisará a los ${t.inscritos} inscritos.`)) return;
    if (await this.envio.enviar(this.api.cancelarTaller(t.id), 'Taller cancelado. Avisamos a los inscritos.')) void this.cargar();
  }

  async verInscritos(t: Taller): Promise<void> {
    try {
      const r = await firstValueFrom(this.api.inscritos(t.id));
      this.asistencia.set(r);
      this.marcas.set(Object.fromEntries(r.items.map((i) => [i.id, i.asistencia === 'ASISTIO'])));
      this.modal.set('asistencia');
    } catch (e) {
      this.error.set(leerError(e).mensaje);
    }
  }
  marcar(id: number, valor: boolean): void {
    this.marcas.update((m) => ({ ...m, [id]: valor }));
  }
  async guardarAsistencia(): Promise<void> {
    const a = this.asistencia();
    if (!a) return;
    const lista = a.items.map((i) => ({ usuarioId: i.id, asistio: !!this.marcas()[i.id] }));
    const r = await this.envio.enviar(this.api.guardarAsistencia(a.taller.id, lista));
    if (r) {
      this.avisos.exito(`Asistencia guardada: ${r.asistentes} asistente(s) recibieron sus puntos.`);
      this.modal.set(null);
      void this.cargar();
    }
  }
}
