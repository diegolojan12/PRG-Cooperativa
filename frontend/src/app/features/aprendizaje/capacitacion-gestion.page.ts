import { UpperCasePipe } from '@angular/common';
import { Component, OnInit, computed, inject, input, signal } from '@angular/core';
import { FormBuilder, ReactiveFormsModule } from '@angular/forms';
import { RouterLink } from '@angular/router';
import { firstValueFrom } from 'rxjs';
import { leerError } from '../../core/http/api-error';
import { AvisoService } from '../../core/ui/aviso.service';
import { CampoComponent } from '../../shared/campo/campo.component';
import { IconComponent } from '../../shared/icon/icon.component';
import { AprendizajeApi, Capacitacion, ModuloGestion, PreguntaCurso } from './aprendizaje.api';
import { EnvioFormulario } from '../../shared/envio-formulario';

const TIPOS_MATERIAL: Record<string, string> = { VIDEO: 'Video', PDF: 'Documento PDF', ENLACE: 'Enlace', TEXTO: 'Lectura' };
const TIPOS_PREGUNTA: Record<string, string> = {
  UNICA: 'Opción única',
  MULTIPLE: 'Opción múltiple',
  VF: 'Verdadero o falso',
  ABIERTA: 'Respuesta abierta',
};
const MAX_BYTES = 50 * 1024 * 1024;
const PORTADAS = [
  { url: '/portadas/presupuesto.svg', nombre: 'Presupuesto' },
  { url: '/portadas/economia-circular.svg', nombre: 'Economía circular' },
  { url: '/portadas/criterios-economia-circular.svg', nombre: 'Criterios de economía circular' },
  { url: '/portadas/credito-responsable.svg', nombre: 'Crédito responsable' },
  { url: '/portadas/primer-credito.svg', nombre: 'Crédito' },
  { url: '/portadas/emprende.svg', nombre: 'Emprendimiento' },
];
const lineas = (texto: string) => texto.split('\n').map((l) => l.trim()).filter(Boolean);

/**
 * Edición de una capacitación (HU-039 · RF-21): datos generales con portada, módulos con sus
 * lecciones (video con transcripción, PDF hasta 50 MB, enlace o lectura) y evaluación, prueba
 * final y publicación. Para publicar, cada módulo necesita 1 lección y 1 pregunta, y la prueba
 * final 5 preguntas cerradas.
 */
@Component({
  selector: 'app-capacitacion-gestion-page',
  imports: [UpperCasePipe, ReactiveFormsModule, RouterLink, CampoComponent, IconComponent],
  template: `
    <a class="s-text-link" routerLink="/panel/aprende">← Volver a capacitaciones</a>
    @if (error()) {
      <div class="s-inline-empty" role="alert">{{ error() }}</div>
    }

    @if (c(); as c) {
      @if (c.generadoIA && c.estado !== 'PUBLICADA') {
        <div class="ia-banda ia-banda--revision">
          <app-icon name="lucide-estrella" />
          <div>
            <p><strong>Borrador generado con IA.</strong> Revisa cada lección y pregunta: corrige lo que no sea exacto y borra lo que no sirva. Puedes editar todo a mano.</p>
            <label class="g-check">
              <input type="checkbox" [checked]="revisado()" (change)="revisado.set(!revisado())" />
              <span>Revisé todo el contenido generado con IA y es correcto.</span>
            </label>
          </div>
        </div>
      }
      <div class="s-page-heading">
        <div>
          <span class="s-eyebrow muted">CAPACITACIÓN · {{ estadoTexto(c.estado) | uppercase }}</span>
          <h1>{{ c.titulo }}</h1>
          @if (c.faltan?.length) {
            <p>Para publicar falta: {{ c.faltan!.join(', ') }}.</p>
          } @else if (c.estado !== 'PUBLICADA') {
            <p>Lista para publicar.</p>
          } @else {
            <p>Publicada: los socios ya pueden tomarla.</p>
          }
        </div>
        <div class="s-heading-actions">
          @if (c.estado === 'PUBLICADA') {
            <button type="button" class="s-secondary" [disabled]="envio.ocupado()" (click)="estado('INACTIVA')">Desactivar</button>
          } @else {
            <button type="button" class="s-primary" [disabled]="envio.ocupado() || !!c.faltan?.length || (!!c.generadoIA && !revisado())" (click)="estado('PUBLICADA')">Publicar</button>
          }
        </div>
      </div>

      <section class="g-card g-seccion" aria-labelledby="datosTitulo">
        <h2 id="datosTitulo">Datos generales</h2>
        <form class="g-form" [formGroup]="datos" (ngSubmit)="guardarDatos()" novalidate>
          <app-campo para="gTitulo" etiqueta="Título" ayuda="De 5 a 100 caracteres." [requerido]="true" [error]="envio.error('titulo')">
            <input id="gTitulo" formControlName="titulo" maxlength="100" aria-describedby="gTitulo-ayuda gTitulo-error" />
          </app-campo>
          <app-campo para="gDesc" etiqueta="Descripción" ayuda="Hasta 600 caracteres." [opcional]="true" [error]="envio.error('descripcion')">
            <textarea id="gDesc" rows="2" maxlength="600" formControlName="descripcion" aria-describedby="gDesc-ayuda gDesc-error"></textarea>
          </app-campo>
          <div class="g-fila">
            <app-campo para="gTema" etiqueta="Tema" ayuda="Clasifica el curso." [requerido]="true">
              <select id="gTema" formControlName="tema" aria-describedby="gTema-ayuda">
                @for (t of temas; track t) {
                  <option [value]="t">{{ t }}</option>
                }
              </select>
            </app-campo>
            <app-campo para="gDur" etiqueta="Duración (min)" ayuda="De 5 a 600." [requerido]="true" [error]="envio.error('duracionMin')">
              <input id="gDur" type="number" min="5" max="600" formControlName="duracionMin" aria-describedby="gDur-ayuda gDur-error" />
            </app-campo>
            <app-campo para="gMin" etiqueta="Puntaje mínimo (%)" ayuda="De 50 a 100." [requerido]="true" [error]="envio.error('puntajeMinimo')">
              <input id="gMin" type="number" min="50" max="100" formControlName="puntajeMinimo" aria-describedby="gMin-ayuda gMin-error" />
            </app-campo>
          </div>
          <div class="g-fila">
            <app-campo para="gNivel" etiqueta="Nivel" ayuda="Se muestra en el resumen del curso." [requerido]="true">
              <select id="gNivel" formControlName="nivel" aria-describedby="gNivel-ayuda">
                @for (n of niveles; track n) {
                  <option [value]="n">{{ n }}</option>
                }
              </select>
            </app-campo>
            <app-campo para="gPortada" etiqueta="Portada" ayuda="Elige una ilustración o sube una imagen PNG o JPG." [opcional]="true" [error]="envio.error('portada') || errorPortada()">
              <select id="gPortada" formControlName="portada" aria-describedby="gPortada-ayuda gPortada-error">
                <option value="">Sin portada</option>
                @for (p of portadas; track p.url) {
                  <option [value]="p.url">{{ p.nombre }}</option>
                }
                @if (portadaSubida(); as url) {
                  <option [value]="url">Imagen subida</option>
                }
              </select>
            </app-campo>
          </div>
          <app-campo para="gPortadaArchivo" etiqueta="Subir otra portada" ayuda="Imagen horizontal (16:9), hasta 50 MB." [opcional]="true">
            <input id="gPortadaArchivo" type="file" accept="image/png,image/jpeg" (change)="subirPortada($any($event.target).files?.[0])" aria-describedby="gPortadaArchivo-ayuda" />
          </app-campo>
          @if (datos.controls.portada.value; as url) {
            <img class="g-portada-previa" [src]="url" alt="Vista previa de la portada" width="320" height="180" />
          }
          <app-campo para="gAprende" etiqueta="Lo que aprenderás" ayuda="Una idea por línea, hasta 8." [opcional]="true" [error]="envio.error('aprendizajes')">
            <textarea id="gAprende" rows="4" formControlName="aprendizajes" aria-describedby="gAprende-ayuda gAprende-error"></textarea>
          </app-campo>
          <app-campo para="gRequisitos" etiqueta="Antes de empezar" ayuda="Requisitos o recomendaciones, uno por línea, hasta 6." [opcional]="true" [error]="envio.error('requisitos')">
            <textarea id="gRequisitos" rows="2" formControlName="requisitos" aria-describedby="gRequisitos-ayuda gRequisitos-error"></textarea>
          </app-campo>
          <label class="g-check"><input type="checkbox" formControlName="aleatorio" />Preguntas en orden aleatorio</label>
          <label class="g-check"><input type="checkbox" formControlName="mostrarRespuestas" />Mostrar las respuestas correctas al aprobar cada evaluación</label>
          <div class="s-form-actions">
            <button type="submit" class="s-primary" [disabled]="envio.ocupado()">Guardar datos</button>
          </div>
        </form>
      </section>

      <section class="g-card g-seccion" aria-labelledby="modGTitulo">
        <h2 id="modGTitulo">Módulos ({{ modulos().length }})</h2>
        <p class="g-ayuda-seccion">Cada módulo necesita al menos 1 lección y 1 pregunta de evaluación. El socio avanza en orden y desbloquea el siguiente al aprobar.</p>
        @for (m of modulos(); track m.id; let i = $index) {
          <article class="g-modulo-gestion">
            <div class="g-modulo-gestion__cabecera">
              <div>
                <h3>Módulo {{ i + 1 }}: {{ m.titulo }}</h3>
                @if (m.descripcion) {
                  <small>{{ m.descripcion }}</small>
                }
              </div>
              <button type="button" class="s-icon-button" [attr.aria-label]="'Quitar el módulo ' + m.titulo + ' con sus lecciones y preguntas'" (click)="quitarModulo(m.id, m.titulo)"><app-icon name="trash" /></button>
            </div>
            <h4>Lecciones ({{ m.lecciones.length }})</h4>
            <ul class="g-lista">
              @for (l of m.lecciones; track l.id) {
                <li>
                  <div>
                    <strong>{{ l.titulo }}</strong>
                    <small>{{ tiposMaterial[l.tipo] }} · {{ l.minutos }} min{{ l.archivoNombre ? ' · ' + l.archivoNombre : l.url ? ' · ' + l.url : '' }}</small>
                  </div>
                  <button type="button" class="s-icon-button" [attr.aria-label]="'Quitar lección ' + l.titulo" (click)="quitarMaterial(l.id)"><app-icon name="trash" /></button>
                </li>
              } @empty {
                <li><small>Sin lecciones todavía.</small></li>
              }
            </ul>
            <h4>Evaluación ({{ m.preguntas.length }} preguntas)</h4>
            <ol class="g-lista">
              @for (p of m.preguntas; track p.id) {
                <li>
                  <div>
                    <strong>{{ p.enunciado }}</strong>
                    <small>{{ tiposPregunta[p.tipo] }} · Tema: {{ p.tema }}</small>
                  </div>
                  <button type="button" class="s-icon-button" [attr.aria-label]="'Quitar pregunta: ' + p.enunciado" (click)="quitarPregunta(p.id)"><app-icon name="trash" /></button>
                </li>
              } @empty {
                <li><small>Sin preguntas todavía.</small></li>
              }
            </ol>
          </article>
        }
        <form class="g-form" [formGroup]="modulo" (ngSubmit)="agregarModulo()" novalidate aria-labelledby="nuevoModTitulo">
          <h3 id="nuevoModTitulo">Agregar módulo</h3>
          <div class="g-fila">
            <app-campo para="modTitulo" etiqueta="Título del módulo" ayuda="De 3 a 100 caracteres." [requerido]="true" [error]="envio.error('titulo')">
              <input id="modTitulo" formControlName="titulo" maxlength="100" aria-describedby="modTitulo-ayuda modTitulo-error" />
            </app-campo>
            <app-campo para="modDesc" etiqueta="Descripción" ayuda="Hasta 300 caracteres." [opcional]="true" [error]="envio.error('descripcion')">
              <input id="modDesc" formControlName="descripcion" maxlength="300" aria-describedby="modDesc-ayuda modDesc-error" />
            </app-campo>
          </div>
          <div class="s-form-actions">
            <button type="submit" class="s-secondary" [disabled]="envio.ocupado()"><app-icon name="plus" />Agregar módulo</button>
          </div>
        </form>
      </section>

      <section class="g-card g-seccion" aria-labelledby="matGTitulo">
        <h2 id="matGTitulo">Agregar lección</h2>
        <form class="g-form" [formGroup]="material" (ngSubmit)="agregarMaterial()" novalidate aria-labelledby="matGTitulo">
          <div class="g-fila">
            <app-campo para="mModulo" etiqueta="Módulo" ayuda="La lección se agrega al final del módulo." [requerido]="true" [error]="envio.error('moduloId')">
              <select id="mModulo" formControlName="moduloId" aria-describedby="mModulo-ayuda mModulo-error">
                <option value="">Elige un módulo</option>
                @for (m of modulos(); track m.id; let i = $index) {
                  <option [value]="m.id">Módulo {{ i + 1 }}: {{ m.titulo }}</option>
                }
              </select>
            </app-campo>
            <app-campo para="mMin" etiqueta="Duración (min)" ayuda="De 1 a 180." [requerido]="true" [error]="envio.error('minutos')">
              <input id="mMin" type="number" min="1" max="180" formControlName="minutos" aria-describedby="mMin-ayuda mMin-error" />
            </app-campo>
          </div>
          <div class="g-fila">
            <app-campo para="mTipo" etiqueta="Tipo" ayuda="Video, PDF, enlace o lectura." [requerido]="true">
              <select id="mTipo" formControlName="tipo" aria-describedby="mTipo-ayuda">
                @for (t of claves(tiposMaterial); track t) {
                  <option [value]="t">{{ tiposMaterial[t] }}</option>
                }
              </select>
            </app-campo>
            <app-campo para="mTitulo" etiqueta="Título" ayuda="De 3 a 120 caracteres." [requerido]="true" [error]="envio.error('titulo')">
              <input id="mTitulo" formControlName="titulo" maxlength="120" aria-describedby="mTitulo-ayuda mTitulo-error" />
            </app-campo>
          </div>
          @switch (material.controls.tipo.value) {
            @case ('TEXTO') {
              <app-campo para="mContenido" etiqueta="Contenido" ayuda="De 20 a 12000 caracteres. Deja una línea en blanco entre párrafos; «## » al inicio crea un subtítulo y «- » una viñeta." [requerido]="true" [error]="envio.error('contenido')">
                <textarea id="mContenido" rows="10" maxlength="12000" formControlName="contenido" aria-describedby="mContenido-ayuda mContenido-error"></textarea>
              </app-campo>
            }
            @default {
              <app-campo para="mUrl" etiqueta="Enlace" ayuda="Debe empezar por https://. O adjunta un archivo abajo." [opcional]="true" [error]="envio.error('url')">
                <input id="mUrl" type="url" formControlName="url" maxlength="500" aria-describedby="mUrl-ayuda mUrl-error" />
              </app-campo>
              @if (material.controls.tipo.value !== 'ENLACE') {
                <app-campo para="mArchivo" etiqueta="Archivo" ayuda="PDF, video MP4 o imagen, hasta 50 MB." [opcional]="true" [error]="errorArchivo()">
                  <input id="mArchivo" type="file" accept=".pdf,video/mp4,image/png,image/jpeg" (change)="elegirArchivo($any($event.target).files?.[0])" aria-describedby="mArchivo-ayuda mArchivo-error" />
                </app-campo>
              }
            }
          }
          @if (material.controls.tipo.value === 'VIDEO') {
            <app-campo para="mTrans" etiqueta="Transcripción" ayuda="Obligatoria en videos para personas que no pueden escucharlos." [requerido]="true" [error]="envio.error('transcripcion')">
              <textarea id="mTrans" rows="4" maxlength="8000" formControlName="transcripcion" aria-describedby="mTrans-ayuda mTrans-error"></textarea>
            </app-campo>
          }
          <div class="s-form-actions">
            <button type="submit" class="s-secondary" [disabled]="envio.ocupado()"><app-icon name="plus" />{{ subiendo() ? 'Subiendo archivo…' : 'Agregar lección' }}</button>
          </div>
        </form>
      </section>

      <section class="g-card g-seccion" aria-labelledby="pregGTitulo">
        <h2 id="pregGTitulo">Prueba final ({{ final().length }} preguntas)</h2>
        <p class="g-ayuda-seccion">La prueba final necesita al menos 5 preguntas calificables. Los temas de las preguntas falladas se sugieren para repasar.</p>
        <ol class="g-lista">
          @for (p of final(); track p.id) {
            <li>
              <div>
                <strong>{{ p.enunciado }}</strong>
                <small>{{ tiposPregunta[p.tipo] }} · Tema: {{ p.tema }}</small>
                @if (p.opciones.length) {
                  <small>
                    @for (o of p.opciones; track $index) {
                      <span [class.s-amount-positive]="p.correctas?.includes($index)">{{ o }}{{ p.correctas?.includes($index) ? ' (correcta)' : '' }}{{ $last ? '' : ' · ' }}</span>
                    }
                  </small>
                }
              </div>
              <button type="button" class="s-icon-button" [attr.aria-label]="'Quitar pregunta: ' + p.enunciado" (click)="quitarPregunta(p.id)"><app-icon name="trash" /></button>
            </li>
          }
        </ol>
        <form class="g-form" (submit)="$event.preventDefault(); agregarPregunta()" novalidate aria-labelledby="nuevaPregTitulo">
          <h3 id="nuevaPregTitulo">Agregar pregunta</h3>
          <app-campo para="qDestino" etiqueta="Evaluación" ayuda="Elige el módulo o la prueba final." [requerido]="true">
            <select id="qDestino" (change)="campoPregunta('moduloId', $any($event.target).value)" aria-describedby="qDestino-ayuda">
              <option value="" [selected]="!pregunta().moduloId">Prueba final</option>
              @for (m of modulos(); track m.id; let i = $index) {
                <option [value]="m.id" [selected]="pregunta().moduloId === '' + m.id">Evaluación del módulo {{ i + 1 }}: {{ m.titulo }}</option>
              }
            </select>
          </app-campo>
          <div class="g-fila">
            <app-campo para="qTipo" etiqueta="Tipo" ayuda="Las abiertas no suman puntaje." [requerido]="true">
              <select id="qTipo" (change)="cambiarTipo($any($event.target).value)" aria-describedby="qTipo-ayuda">
                @for (t of claves(tiposPregunta); track t) {
                  <option [value]="t" [selected]="pregunta().tipo === t">{{ tiposPregunta[t] }}</option>
                }
              </select>
            </app-campo>
            <app-campo para="qTema" etiqueta="Tema a revisar" ayuda="Se sugiere si el socio falla. Ej. Fondo de emergencia" [requerido]="true" [error]="envio.error('tema')">
              <input id="qTema" maxlength="60" [value]="pregunta().tema" (input)="campoPregunta('tema', $any($event.target).value)" aria-describedby="qTema-ayuda qTema-error" />
            </app-campo>
          </div>
          <app-campo para="qEnunciado" etiqueta="Enunciado" ayuda="De 5 a 300 caracteres." [requerido]="true" [error]="envio.error('enunciado')">
            <textarea id="qEnunciado" rows="2" maxlength="300" [value]="pregunta().enunciado" (input)="campoPregunta('enunciado', $any($event.target).value)" aria-describedby="qEnunciado-ayuda qEnunciado-error"></textarea>
          </app-campo>
          @if (pregunta().tipo === 'VF') {
            <fieldset class="s-field">
              <legend>Respuesta correcta</legend>
              <label class="g-check"><input type="radio" name="qVf" [checked]="pregunta().correctas[0] === 0" (change)="campoPregunta('correctas', [0])" />Verdadero</label>
              <label class="g-check"><input type="radio" name="qVf" [checked]="pregunta().correctas[0] === 1" (change)="campoPregunta('correctas', [1])" />Falso</label>
            </fieldset>
          } @else if (pregunta().tipo !== 'ABIERTA') {
            <fieldset class="s-field">
              <legend>Opciones (marca {{ pregunta().tipo === 'UNICA' ? 'la correcta' : 'las correctas' }})</legend>
              @for (o of pregunta().opciones; track $index; let i = $index) {
                <div class="g-check">
                  <input [type]="pregunta().tipo === 'UNICA' ? 'radio' : 'checkbox'" name="qCorrecta" [checked]="pregunta().correctas.includes(i)" (change)="marcarCorrecta(i)" [attr.aria-label]="'Opción ' + (i + 1) + ' es correcta'" />
                  <input [value]="o" maxlength="150" (input)="opcion(i, $any($event.target).value)" [attr.aria-label]="'Texto de la opción ' + (i + 1)" />
                  @if (pregunta().opciones.length > 2) {
                    <button type="button" class="s-icon-button" [attr.aria-label]="'Quitar opción ' + (i + 1)" (click)="quitarOpcion(i)"><app-icon name="trash" /></button>
                  }
                </div>
              }
              @if (pregunta().opciones.length < 6) {
                <button type="button" class="s-secondary" (click)="agregarOpcion()"><app-icon name="plus" />Agregar opción</button>
              }
              @if (envio.error('opciones') || envio.error('correctas'); as m) {
                <small class="s-error">{{ m }}</small>
              }
            </fieldset>
          }
          <app-campo para="qExplica" etiqueta="Explicación" ayuda="Se muestra al aprobar, junto a la respuesta correcta. Hasta 300 caracteres." [opcional]="true" [error]="envio.error('explicacion')">
            <textarea id="qExplica" rows="2" maxlength="300" [value]="pregunta().explicacion" (input)="campoPregunta('explicacion', $any($event.target).value)" aria-describedby="qExplica-ayuda qExplica-error"></textarea>
          </app-campo>
          <div class="s-form-actions">
            <button type="submit" class="s-secondary" [disabled]="envio.ocupado()"><app-icon name="plus" />Agregar pregunta</button>
          </div>
        </form>
      </section>
    }
  `,
})
export class CapacitacionGestionPage implements OnInit {
  private api = inject(AprendizajeApi);
  private avisos = inject(AvisoService);
  private fb = inject(FormBuilder).nonNullable;
  readonly envio = new EnvioFormulario(this.avisos);
  readonly id = input.required<string>();
  readonly temas = ['Ahorro', 'Crédito', 'Presupuesto', 'Inversión'];
  readonly tiposMaterial = TIPOS_MATERIAL;
  readonly tiposPregunta = TIPOS_PREGUNTA;
  readonly niveles = ['Básico', 'Intermedio', 'Avanzado'];
  readonly portadas = PORTADAS;
  readonly portadaSubida = signal<string | null>(null);
  readonly errorPortada = signal<string | null>(null);

  readonly c = signal<Capacitacion | null>(null);
  readonly revisado = signal(false);
  readonly error = signal('');
  readonly archivo = signal<File | null>(null);
  readonly errorArchivo = signal<string | null>(null);
  readonly subiendo = signal(false);
  readonly pregunta = signal({ tipo: 'UNICA', enunciado: '', tema: '', explicacion: '', moduloId: '', opciones: ['', ''], correctas: [0] as number[] });
  readonly modulos = computed(() => {
    const m = this.c()?.modulos;
    return Array.isArray(m) ? (m as ModuloGestion[]) : [];
  });
  readonly final = computed(() => (this.c()?.final ?? []) as PreguntaCurso[]);

  readonly datos = this.fb.group({
    titulo: [''],
    descripcion: [''],
    tema: ['Ahorro'],
    duracionMin: [30],
    puntajeMinimo: [70],
    aleatorio: [false],
    mostrarRespuestas: [true],
    nivel: ['Básico'],
    portada: [''],
    aprendizajes: [''],
    requisitos: [''],
  });
  readonly material = this.fb.group({ moduloId: [''], minutos: [5], tipo: ['TEXTO'], titulo: [''], url: [''], contenido: [''], transcripcion: [''] });
  readonly modulo = this.fb.group({ titulo: [''], descripcion: [''] });

  ngOnInit(): void {
    void this.cargar();
  }

  claves = (o: Record<string, string>) => Object.keys(o);
  estadoTexto = (e?: string) => ({ BORRADOR: 'Borrador', PUBLICADA: 'Publicada', INACTIVA: 'Inactiva' })[e ?? 'BORRADOR'] ?? '';

  async cargar(): Promise<void> {
    try {
      const c = await firstValueFrom(this.api.capacitacion(Number(this.id())));
      this.c.set(c);
      this.datos.reset({
        titulo: c.titulo,
        descripcion: c.descripcion ?? '',
        tema: c.tema,
        duracionMin: c.duracionMin,
        puntajeMinimo: c.puntajeMinimo,
        aleatorio: !!c.aleatorio,
        mostrarRespuestas: !!c.mostrarRespuestas,
        nivel: c.nivel ?? 'Básico',
        portada: c.portada ?? '',
        aprendizajes: (c.aprendizajes ?? []).join('\n'),
        requisitos: (c.requisitos ?? []).join('\n'),
      });
      if (c.portada && !PORTADAS.some((p) => p.url === c.portada)) this.portadaSubida.set(c.portada);
    } catch (e) {
      this.error.set(leerError(e).mensaje);
    }
  }

  async guardarDatos(): Promise<void> {
    const v = this.datos.getRawValue();
    const ok = await this.envio.enviar(
      this.api.guardarCapacitacion(
        {
          ...v,
          duracionMin: Number(v.duracionMin),
          puntajeMinimo: Number(v.puntajeMinimo),
          portada: v.portada || null,
          aprendizajes: lineas(v.aprendizajes),
          requisitos: lineas(v.requisitos),
        },
        this.c()!.id,
      ),
      'Datos guardados.',
    );
    if (ok) void this.cargar();
  }

  async estado(estado: string): Promise<void> {
    const ok = await this.envio.enviar(
      this.api.estadoCapacitacion(this.c()!.id, estado, this.revisado()),
      estado === 'PUBLICADA' ? 'Capacitación publicada. Avisamos a los socios.' : 'Capacitación desactivada.',
    );
    if (ok) void this.cargar();
  }

  async subirPortada(f?: File): Promise<void> {
    this.errorPortada.set(null);
    if (!f) return;
    if (f.size > MAX_BYTES) {
      this.errorPortada.set('La imagen supera 50 MB.');
      return;
    }
    const subido = await this.envio.enviar(this.api.subirArchivo(f), 'Imagen subida. Guarda los datos para usarla.');
    if (!subido) return;
    const url = '/api/v1/archivos/' + subido.id;
    this.portadaSubida.set(url);
    this.datos.controls.portada.setValue(url);
  }

  async agregarModulo(): Promise<void> {
    const v = this.modulo.getRawValue();
    if (await this.envio.enviar(this.api.guardarModulo(this.c()!.id, v), 'Módulo agregado.')) {
      this.modulo.reset();
      await this.cargar();
      setTimeout(() => document.getElementById('modTitulo')?.focus());
    }
  }
  async quitarModulo(mid: number, titulo: string): Promise<void> {
    if (!confirm(`¿Quitar el módulo «${titulo}» con sus lecciones y preguntas?`)) return;
    if (await this.envio.enviar(this.api.quitarModulo(this.c()!.id, mid), 'Módulo quitado.')) void this.cargar();
  }

  elegirArchivo(f?: File): void {
    this.errorArchivo.set(null);
    if (f && f.size > MAX_BYTES) {
      this.errorArchivo.set('El archivo supera 50 MB. Comprímelo o súbelo como enlace.');
      this.archivo.set(null);
      return;
    }
    this.archivo.set(f ?? null);
  }

  async agregarMaterial(): Promise<void> {
    const v = this.material.getRawValue();
    let archivoId: number | null = null;
    const f = this.archivo();
    if (f && v.tipo !== 'TEXTO' && v.tipo !== 'ENLACE') {
      this.subiendo.set(true);
      const subido = await this.envio.enviar(this.api.subirArchivo(f));
      this.subiendo.set(false);
      if (!subido) return;
      archivoId = subido.id;
    }
    const ok = await this.envio.enviar(
      this.api.agregarMaterial(this.c()!.id, { ...v, moduloId: Number(v.moduloId) || null, minutos: Number(v.minutos), url: v.url.trim() || null, archivoId }),
      'Lección agregada.',
    );
    if (ok) {
      this.material.reset({ tipo: v.tipo, moduloId: v.moduloId, minutos: 5 });
      this.archivo.set(null);
      await this.cargar();
      setTimeout(() => document.getElementById('mTitulo')?.focus());
    }
  }
  async quitarMaterial(mid: number): Promise<void> {
    if (await this.envio.enviar(this.api.quitarMaterial(this.c()!.id, mid), 'Lección quitada.')) void this.cargar();
  }

  cambiarTipo(tipo: string): void {
    this.pregunta.update((p) => ({ ...p, tipo, correctas: [0], opciones: p.opciones.length >= 2 ? p.opciones : ['', ''] }));
  }
  campoPregunta(campo: string, valor: unknown): void {
    this.pregunta.update((p) => ({ ...p, [campo]: valor }));
  }
  opcion(i: number, valor: string): void {
    this.pregunta.update((p) => ({ ...p, opciones: p.opciones.map((o, j) => (j === i ? valor : o)) }));
  }
  agregarOpcion(): void {
    this.pregunta.update((p) => ({ ...p, opciones: [...p.opciones, ''] }));
  }
  quitarOpcion(i: number): void {
    this.pregunta.update((p) => ({
      ...p,
      opciones: p.opciones.filter((_, j) => j !== i),
      correctas: p.correctas.filter((x) => x !== i).map((x) => (x > i ? x - 1 : x)),
    }));
  }
  marcarCorrecta(i: number): void {
    this.pregunta.update((p) => ({
      ...p,
      correctas: p.tipo === 'UNICA' ? [i] : p.correctas.includes(i) ? p.correctas.filter((x) => x !== i) : [...p.correctas, i],
    }));
  }
  async agregarPregunta(): Promise<void> {
    const p = this.pregunta();
    const ok = await this.envio.enviar(this.api.agregarPregunta(this.c()!.id, { ...p, moduloId: Number(p.moduloId) || null }), 'Pregunta agregada.');
    if (ok) {
      this.pregunta.update((x) => ({ ...x, enunciado: '', explicacion: '', opciones: ['', ''], correctas: [0] }));
      await this.cargar();
      setTimeout(() => document.getElementById('qEnunciado')?.focus());
    }
  }
  async quitarPregunta(pid: number): Promise<void> {
    if (await this.envio.enviar(this.api.quitarPregunta(this.c()!.id, pid), 'Pregunta quitada.')) void this.cargar();
  }
}
