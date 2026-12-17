import { Component, OnInit, inject, input, output, signal } from '@angular/core';
import { firstValueFrom } from 'rxjs';
import { leerError } from '../../core/http/api-error';
import { AvisoService } from '../../core/ui/aviso.service';
import { IconComponent } from '../../shared/icon/icon.component';
import { AprendizajeApi, Capacitacion, FuenteIA } from './aprendizaje.api';

let secuencia = 0;

/**
 * Panel «Generar borrador con IA»: el gestor elige la fuente (una capacitación de la plataforma o
 * un archivo con el temario) y pide el borrador. Lo generado nunca se publica solo: llega al
 * formulario de siempre para revisarlo. Si la IA no está configurada, el panel lo dice y todo se
 * sigue haciendo a mano.
 */
@Component({
  selector: 'app-ia-borrador',
  imports: [IconComponent],
  template: `
    <section class="ia" [attr.aria-labelledby]="tituloId()" [attr.aria-busy]="ocupado()">
      <div class="ia__cabeza">
        <span class="ia__icono" aria-hidden="true"><app-icon name="lucide-estrella" /></span>
        <div>
          <h2 [id]="tituloId()" tabindex="-1">{{ titulo() }}</h2>
          <p>{{ descripcion() }}</p>
        </div>
      </div>

      @if (disponible() === false) {
        <p class="ia__aviso" role="status">
          <app-icon name="alert" />El servicio de IA no está configurado en este servidor. Puedes crear el contenido a mano.
        </p>
      } @else {
        <fieldset class="ia__fuente">
          <legend>{{ soloArchivo() ? 'Temario o material de base' : '¿De dónde saco el contenido?' }}</legend>
          @if (!soloArchivo()) {
            <div class="ia__opciones">
              <label class="ia__opcion" [class.activa]="modo() === 'capacitacion'">
                <input type="radio" [name]="id + '-modo'" value="capacitacion" [checked]="modo() === 'capacitacion'" (change)="modo.set('capacitacion')" [disabled]="!capacitaciones().length" />
                <app-icon name="book" />
                <span>De una capacitación<small>{{ capacitaciones().length ? 'Usa las lecciones de un curso' : 'No hay capacitaciones disponibles' }}</small></span>
              </label>
              <label class="ia__opcion" [class.activa]="modo() === 'archivo'">
                <input type="radio" [name]="id + '-modo'" value="archivo" [checked]="modo() === 'archivo'" (change)="modo.set('archivo')" />
                <app-icon name="download" />
                <span>De un archivo<small>PDF, Word o texto, hasta 10 MB</small></span>
              </label>
            </div>
          }

          @if (modo() === 'capacitacion') {
            <div class="s-field">
              <label [for]="id + '-cap'">Capacitación</label>
              <select [id]="id + '-cap'" [attr.aria-describedby]="id + '-cap-ayuda'" (change)="capacitacionId.set(+$any($event.target).value)">
                @for (c of capacitaciones(); track c.id) {
                  <option [value]="c.id" [selected]="c.id === capacitacionId()">{{ c.titulo }}</option>
                }
              </select>
              <small class="s-help" [id]="id + '-cap-ayuda'">La IA usa sus lecciones como fuente.</small>
            </div>
          } @else {
            <div class="s-field">
              <label [for]="id + '-archivo'">Archivo con el temario</label>
              <input
                type="file"
                [id]="id + '-archivo'"
                accept=".pdf,.docx,.txt,.md,application/pdf,application/vnd.openxmlformats-officedocument.wordprocessingml.document,text/plain"
                [attr.aria-describedby]="id + '-archivo-ayuda'"
                (change)="subir($any($event.target).files?.[0])"
              />
              <small class="s-help" [id]="id + '-archivo-ayuda'" aria-live="polite">
                @if (subiendo()) {
                  Leyendo el archivo…
                } @else if (fuente(); as f) {
                  Listo: «{{ f.nombre }}» ({{ f.caracteres.toLocaleString('es-EC') }} caracteres{{ f.recortado ? ', se usará el inicio' : '' }}).
                } @else {
                  Debe tener texto seleccionable (no una foto escaneada).
                }
              </small>
            </div>
          }
        </fieldset>

        <ng-content />

        <div class="ia__acciones">
          <button type="button" class="s-primary" [disabled]="ocupado() || subiendo() || !listo()" (click)="pedir()">
            <app-icon name="lucide-estrella" />{{ ocupado() ? 'Generando…' : boton() }}
          </button>
          <small class="ia__nota" aria-live="polite">
            @if (ocupado()) {
              Esto puede tardar uno o dos minutos. No cierres la página.
            } @else {
              Siempre revisa el borrador: la IA puede equivocarse.
            }
          </small>
        </div>
      }
    </section>
  `,
})
export class IaBorradorComponent implements OnInit {
  private api = inject(AprendizajeApi);
  private avisos = inject(AvisoService);
  readonly titulo = input('Generar borrador con IA');
  readonly descripcion = input('Elige la fuente y la IA prepara un borrador que tú revisas y corriges antes de publicar.');
  readonly boton = input('Generar borrador');
  readonly ocupado = input(false);
  /** Id del título; en un modal se pasa el que usa app-modal para nombrar el diálogo. */
  readonly idTitulo = input<string>();
  /** Solo acepta un archivo (para crear una capacitación nueva no tiene sentido partir de otra). */
  readonly soloArchivo = input(false);
  readonly generar = output<FuenteIA>();

  protected readonly id = 'ia' + ++secuencia;
  readonly tituloId = () => this.idTitulo() ?? this.id + '-titulo';
  readonly disponible = signal<boolean | null>(null);
  readonly capacitaciones = signal<Capacitacion[]>([]);
  readonly modo = signal<'capacitacion' | 'archivo'>('archivo');
  readonly capacitacionId = signal<number | null>(null);
  readonly fuente = signal<{ id: number; nombre: string; caracteres: number; recortado: boolean } | null>(null);
  readonly subiendo = signal(false);

  async ngOnInit(): Promise<void> {
    try {
      this.disponible.set((await firstValueFrom(this.api.estadoIA())).disponible);
    } catch {
      this.disponible.set(false);
      return;
    }
    if (this.soloArchivo()) return;
    try {
      const r = await firstValueFrom(this.api.capacitaciones());
      const lista = r.items.filter((c) => (c.modulos as number) > 0 || Array.isArray(c.modulos));
      this.capacitaciones.set(lista);
      if (lista.length) {
        this.capacitacionId.set(lista[0].id);
        this.modo.set('capacitacion');
      }
    } catch {
      // Sin acceso al módulo de capacitaciones: solo queda la opción del archivo.
    }
  }

  listo(): boolean {
    return this.modo() === 'capacitacion' ? !!this.capacitacionId() : !!this.fuente();
  }

  async subir(archivo?: File): Promise<void> {
    this.fuente.set(null);
    if (!archivo) return;
    this.subiendo.set(true);
    try {
      this.fuente.set(await firstValueFrom(this.api.subirFuenteIA(archivo)));
    } catch (e) {
      this.avisos.error(leerError(e).mensaje);
    } finally {
      this.subiendo.set(false);
    }
  }

  pedir(): void {
    if (!this.listo()) return;
    this.generar.emit(this.modo() === 'capacitacion' ? { capacitacionId: this.capacitacionId()! } : { fuenteId: this.fuente()!.id });
  }
}
