import { Component, DestroyRef, OnInit, computed, inject, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import { combineLatest, firstValueFrom } from 'rxjs';
import { leerError } from '../../core/http/api-error';
import { AvisoService } from '../../core/ui/aviso.service';
import { CampoComponent } from '../../shared/campo/campo.component';
import { IconComponent } from '../../shared/icon/icon.component';
import { ModalComponent } from '../../shared/modal/modal.component';
import { IaBorradorComponent } from './ia-borrador.component';
import { JuegoClasificaComponent } from './juego-clasifica.component';
import { JuegoParejasComponent } from './juego-parejas.component';
import { JuegoSimuladorComponent } from './juego-simulador.component';
import { TIPOS } from './juegos.page';
import { AprendizajeApi, ContenidoClasifica, ContenidoJuego, ContenidoParejas, ContenidoSimulador, EstadoJuego, FuenteIA, TipoJuego } from './aprendizaje.api';
import { EnvioFormulario } from '../../shared/envio-formulario';

const TEMAS = ['Ahorro', 'Crédito', 'Presupuesto', 'Inversión'];
const efecto = () => ({ dinero: 0, ahorro: 0, deuda: 0 });
const VACIO: Record<TipoJuego, () => ContenidoJuego> = {
  CLASIFICA: () => ({
    canastas: [{ nombre: '' }, { nombre: '' }],
    tarjetas: Array.from({ length: 4 }, (_, i) => ({ texto: '', canasta: i % 2, explicacion: '' })),
  }),
  PAREJAS: () => ({ parejas: Array.from({ length: 3 }, () => ({ concepto: '', definicion: '' })) }),
  SIMULADOR: () => ({
    personaje: '',
    ingreso: 600,
    situaciones: Array.from({ length: 3 }, () => ({
      titulo: '',
      texto: '',
      opciones: [
        { texto: '', efecto: efecto(), recomendada: true, explicacion: '' },
        { texto: '', efecto: efecto(), recomendada: false, explicacion: '' },
      ],
    })),
  }),
};

/**
 * Editor de juegos del gestor. Se llena a mano o con un borrador de IA que llega a este mismo
 * formulario; un juego hecho con IA no se publica sin confirmar que se revisó.
 */
@Component({
  selector: 'app-juego-editor-page',
  imports: [RouterLink, CampoComponent, IconComponent, ModalComponent, IaBorradorComponent, JuegoClasificaComponent, JuegoParejasComponent, JuegoSimuladorComponent],
  template: `
    <a class="a-volver" routerLink="/panel/juegos"><app-icon name="lucide-volver" />Juegos</a>
    <div class="s-page-heading">
      <div>
        <span class="s-eyebrow muted">{{ tipos[tipo()].nombre.toUpperCase() }}</span>
        <h1 tabindex="-1">{{ id() ? 'Editar juego' : 'Nuevo juego' }}</h1>
        <p>{{ tipos[tipo()].como }}</p>
      </div>
      @if (id()) {
        <div class="s-heading-actions">
          <span class="g-pill" [attr.data-tono]="estado() === 'PUBLICADO' ? 'ok' : 'apagado'">{{ estadoTexto[estado()] }}</span>
        </div>
      }
    </div>

    <details class="ia-plegable" [open]="!id()">
      <summary><app-icon name="lucide-estrella" />Generar borrador con IA<small>Opcional</small></summary>
      <app-ia-borrador
        [titulo]="'Borrador de «' + tipos[tipo()].nombre + '» con IA'"
        descripcion="La IA llena el formulario de abajo a partir de una capacitación o un archivo. Reemplaza lo que hayas escrito."
        [ocupado]="generando()"
        (generar)="generar($event)"
      >
        <div class="g-fila">
          <div class="s-field">
            <label for="iaJuegoTema">Tema</label>
            <select id="iaJuegoTema" aria-describedby="iaJuegoTema-ayuda" (change)="cambiar('tema', $any($event.target).value)">
              @for (t of temas; track t) {
                <option [value]="t" [selected]="datos().tema === t">{{ t }}</option>
              }
            </select>
            <small class="s-help" id="iaJuegoTema-ayuda">El mismo tema del juego.</small>
          </div>
          <div class="s-field">
            <label for="iaJuegoCant">{{ unidad() }}</label>
            <input id="iaJuegoCant" type="number" [min]="limites()[0]" [max]="limites()[1]" [value]="cantidad()" (input)="cantidad.set(+$any($event.target).value)" aria-describedby="iaJuegoCant-ayuda" />
            <small class="s-help" id="iaJuegoCant-ayuda">De {{ limites()[0] }} a {{ limites()[1] }}.</small>
          </div>
        </div>
      </app-ia-borrador>
    </details>

    @if (generadoIA()) {
      <p class="ia-banda" role="status" tabindex="-1" id="iaBanda">
        <app-icon name="lucide-estrella" />
        <span>
          <strong>Borrador generado con IA{{ origen() ? ' (' + origen() + ')' : '' }}.</strong>
          Revisa cada elemento: corrige lo que no sea exacto y quita lo que no sirva antes de publicar.
        </span>
      </p>
    }

    <form class="s-card j-editor" (submit)="$event.preventDefault(); guardar()" novalidate>
      <h2 class="s-card-title">Datos del juego</h2>
      <div class="j-editor__grupo">
        <app-campo para="jTitulo" etiqueta="Título" ayuda="De 3 a 80 caracteres." [requerido]="true" [error]="envio.error('titulo')">
          <input id="jTitulo" maxlength="80" [value]="datos().titulo" (input)="cambiar('titulo', $any($event.target).value)" aria-describedby="jTitulo-ayuda jTitulo-error" />
        </app-campo>
        <app-campo para="jDesc" etiqueta="Descripción" ayuda="Qué aprende el socio. Hasta 240 caracteres." [opcional]="true" [error]="envio.error('descripcion')">
          <textarea id="jDesc" rows="2" maxlength="240" [value]="datos().descripcion" (input)="cambiar('descripcion', $any($event.target).value)" aria-describedby="jDesc-ayuda jDesc-error"></textarea>
        </app-campo>
        <app-campo para="jTema" etiqueta="Tema" ayuda="Agrupa el juego." [requerido]="true" [error]="envio.error('tema')">
          <select id="jTema" (change)="cambiar('tema', $any($event.target).value)" aria-describedby="jTema-ayuda jTema-error">
            @for (t of temas; track t) {
              <option [value]="t" [selected]="datos().tema === t">{{ t }}</option>
            }
          </select>
        </app-campo>
      </div>

      @switch (tipo()) {
        @case ('CLASIFICA') {
          @let c = clasifica();
          <fieldset class="j-editor__bloque">
            <legend>Canastas <small>(2 o 3)</small></legend>
            @for (k of c.canastas; track $index; let i = $index) {
              <div class="j-fila">
                <label class="s-sr-only" [for]="'canasta' + i">Nombre de la canasta {{ i + 1 }}</label>
                <input [id]="'canasta' + i" maxlength="40" [placeholder]="'Canasta ' + (i + 1)" [value]="k.nombre" (input)="editar(['canastas', i, 'nombre'], $any($event.target).value)" />
                @if (c.canastas.length > 2) {
                  <button type="button" class="s-icon-button" (click)="quitarCanasta(i)" [attr.aria-label]="'Quitar canasta ' + (i + 1)"><app-icon name="trash" /></button>
                }
              </div>
            }
            @if (c.canastas.length < 3) {
              <button type="button" class="s-secondary" (click)="agregar(['canastas'], { nombre: '' })"><app-icon name="plus" />Agregar canasta</button>
            }
            @if (envio.error('canastas'); as m) {
              <small class="s-error">{{ m }}</small>
            }
          </fieldset>
          <fieldset class="j-editor__bloque">
            <legend>Tarjetas <small>(4 a 16)</small></legend>
            @for (t of c.tarjetas; track $index; let i = $index) {
              <div class="j-item">
                <span class="j-item__num" aria-hidden="true">{{ i + 1 }}</span>
                <div class="j-item__campos">
                  <div class="j-fila">
                    <label class="s-sr-only" [for]="'tarjeta' + i">Texto de la tarjeta {{ i + 1 }}</label>
                    <input class="s-grow" [id]="'tarjeta' + i" maxlength="90" placeholder="Texto de la tarjeta" [value]="t.texto" (input)="editar(['tarjetas', i, 'texto'], $any($event.target).value)" />
                    <label class="s-sr-only" [for]="'tcanasta' + i">Canasta correcta de la tarjeta {{ i + 1 }}</label>
                    <select [id]="'tcanasta' + i" (change)="editar(['tarjetas', i, 'canasta'], +$any($event.target).value)">
                      @for (k of c.canastas; track $index) {
                        <option [value]="$index" [selected]="t.canasta === $index">{{ k.nombre || 'Canasta ' + ($index + 1) }}</option>
                      }
                    </select>
                  </div>
                  <label class="s-sr-only" [for]="'texp' + i">Explicación de la tarjeta {{ i + 1 }}</label>
                  <input [id]="'texp' + i" maxlength="220" placeholder="Por qué va en esa canasta" [value]="t.explicacion" (input)="editar(['tarjetas', i, 'explicacion'], $any($event.target).value)" />
                  @if (errorDe('tarjetas.' + i); as m) {
                    <small class="s-error">{{ m }}</small>
                  }
                </div>
                @if (c.tarjetas.length > 4) {
                  <button type="button" class="s-icon-button" (click)="quitar(['tarjetas'], i)" [attr.aria-label]="'Quitar tarjeta ' + (i + 1)"><app-icon name="trash" /></button>
                }
              </div>
            }
            @if (c.tarjetas.length < 16) {
              <button type="button" class="s-secondary" (click)="agregar(['tarjetas'], { texto: '', canasta: 0, explicacion: '' })"><app-icon name="plus" />Agregar tarjeta</button>
            }
            @if (envio.error('tarjetas'); as m) {
              <small class="s-error">{{ m }}</small>
            }
          </fieldset>
        }
        @case ('PAREJAS') {
          @let p = parejas();
          <fieldset class="j-editor__bloque">
            <legend>Parejas <small>(3 a 8)</small></legend>
            @for (x of p.parejas; track $index; let i = $index) {
              <div class="j-item">
                <span class="j-item__num" aria-hidden="true">{{ i + 1 }}</span>
                <div class="j-item__campos">
                  <label class="s-sr-only" [for]="'concepto' + i">Concepto {{ i + 1 }}</label>
                  <input [id]="'concepto' + i" maxlength="50" placeholder="Concepto" [value]="x.concepto" (input)="editar(['parejas', i, 'concepto'], $any($event.target).value)" />
                  <label class="s-sr-only" [for]="'definicion' + i">Significado {{ i + 1 }}</label>
                  <textarea [id]="'definicion' + i" rows="2" maxlength="160" placeholder="Significado" [value]="x.definicion" (input)="editar(['parejas', i, 'definicion'], $any($event.target).value)"></textarea>
                  @if (errorDe('parejas.' + i); as m) {
                    <small class="s-error">{{ m }}</small>
                  }
                </div>
                @if (p.parejas.length > 3) {
                  <button type="button" class="s-icon-button" (click)="quitar(['parejas'], i)" [attr.aria-label]="'Quitar pareja ' + (i + 1)"><app-icon name="trash" /></button>
                }
              </div>
            }
            @if (p.parejas.length < 8) {
              <button type="button" class="s-secondary" (click)="agregar(['parejas'], { concepto: '', definicion: '' })"><app-icon name="plus" />Agregar pareja</button>
            }
            @if (envio.error('parejas'); as m) {
              <small class="s-error">{{ m }}</small>
            }
          </fieldset>
        }
        @case ('SIMULADOR') {
          @let s = simulador();
          <div class="j-editor__grupo">
            <app-campo para="jPersonaje" etiqueta="Personaje" ayuda="Nombre de quien vive la historia." [requerido]="true" [error]="envio.error('personaje')">
              <input id="jPersonaje" maxlength="40" [value]="s.personaje" (input)="editar(['personaje'], $any($event.target).value)" aria-describedby="jPersonaje-ayuda jPersonaje-error" />
            </app-campo>
            <app-campo para="jIngreso" etiqueta="Ingreso del mes (USD)" ayuda="Con este valor empieza el dinero disponible." [requerido]="true" [error]="envio.error('ingreso')">
              <input id="jIngreso" type="number" min="50" max="100000" [value]="s.ingreso" (input)="editar(['ingreso'], +$any($event.target).value)" aria-describedby="jIngreso-ayuda jIngreso-error" />
            </app-campo>
          </div>
          @for (sit of s.situaciones; track $index; let i = $index) {
            <fieldset class="j-editor__bloque j-situacion">
              <legend>Situación {{ i + 1 }}</legend>
              <label [for]="'sitT' + i">Título</label>
              <input [id]="'sitT' + i" maxlength="60" [value]="sit.titulo" (input)="editar(['situaciones', i, 'titulo'], $any($event.target).value)" />
              <label [for]="'sitX' + i">Qué pasa</label>
              <textarea [id]="'sitX' + i" rows="2" maxlength="300" [value]="sit.texto" (input)="editar(['situaciones', i, 'texto'], $any($event.target).value)"></textarea>
              @for (o of sit.opciones; track $index; let j = $index) {
                <div class="j-opcion" [class.recomendada]="o.recomendada">
                  <div class="j-fila">
                    <label class="j-opcion__ok">
                      <input type="radio" [name]="'rec' + i" [checked]="o.recomendada" (change)="recomendar(i, j)" />
                      Recomendada
                    </label>
                    <label class="s-sr-only" [for]="'opT' + i + '-' + j">Texto de la opción {{ 'ABC'[j] }}</label>
                    <input class="s-grow" [id]="'opT' + i + '-' + j" maxlength="120" [placeholder]="'Opción ' + 'ABC'[j]" [value]="o.texto" (input)="editar(['situaciones', i, 'opciones', j, 'texto'], $any($event.target).value)" />
                    @if (sit.opciones.length > 2) {
                      <button type="button" class="s-icon-button" (click)="quitar(['situaciones', i, 'opciones'], j)" [attr.aria-label]="'Quitar opción ' + 'ABC'[j]"><app-icon name="trash" /></button>
                    }
                  </div>
                  <div class="j-efectos" role="group" [attr.aria-label]="'Efecto de la opción ' + 'ABC'[j] + ' en USD'">
                    @for (m of medidores; track m.clave) {
                      <label>
                        {{ m.nombre }}
                        <input type="number" [value]="o.efecto[m.clave]" (input)="editar(['situaciones', i, 'opciones', j, 'efecto', m.clave], +$any($event.target).value)" />
                      </label>
                    }
                  </div>
                  <label class="s-sr-only" [for]="'opE' + i + '-' + j">Explicación de la opción {{ 'ABC'[j] }}</label>
                  <input [id]="'opE' + i + '-' + j" maxlength="220" placeholder="Por qué ayuda o no" [value]="o.explicacion" (input)="editar(['situaciones', i, 'opciones', j, 'explicacion'], $any($event.target).value)" />
                </div>
              }
              <div class="j-fila">
                @if (sit.opciones.length < 3) {
                  <button type="button" class="s-secondary" (click)="agregar(['situaciones', i, 'opciones'], { texto: '', efecto: { dinero: 0, ahorro: 0, deuda: 0 }, recomendada: false, explicacion: '' })"><app-icon name="plus" />Agregar opción</button>
                }
                @if (s.situaciones.length > 3) {
                  <button type="button" class="s-secondary" (click)="quitar(['situaciones'], i)"><app-icon name="trash" />Quitar situación</button>
                }
              </div>
              @if (errorDe('situaciones.' + i); as m) {
                <small class="s-error">{{ m }}</small>
              }
            </fieldset>
          }
          @if (s.situaciones.length < 6) {
            <button type="button" class="s-secondary" (click)="agregar(['situaciones'], nuevaSituacion())"><app-icon name="plus" />Agregar situación</button>
          }
        }
      }

      @if (generadoIA() && estado() !== 'PUBLICADO') {
        <label class="g-check ia-revision__confirma">
          <input type="checkbox" [checked]="revisado()" (change)="revisado.set(!revisado())" [attr.aria-describedby]="envio.error('revisado') ? 'revisadoError' : null" />
          <span>Revisé todo el contenido generado con IA y es correcto.</span>
        </label>
        @if (envio.error('revisado'); as m) {
          <small class="s-error" id="revisadoError">{{ m }}</small>
        }
      }

      <div class="s-form-actions j-editor__acciones">
        <button type="button" class="s-secondary" (click)="vistaPrevia.set(true)"><app-icon name="game" />Probar</button>
        @if (id() && estado() === 'PUBLICADO') {
          <button type="button" class="s-secondary" [disabled]="envio.ocupado()" (click)="cambiarEstado('INACTIVO')">Desactivar</button>
        }
        <button type="submit" class="s-secondary" [disabled]="envio.ocupado()">{{ envio.ocupado() ? 'Guardando…' : 'Guardar' }}</button>
        @if (estado() !== 'PUBLICADO') {
          <button type="button" class="s-primary" [disabled]="envio.ocupado() || (generadoIA() && !revisado())" (click)="publicar()">Guardar y publicar</button>
        }
      </div>
    </form>

    @if (vistaPrevia()) {
      <app-modal idTitulo="previaTitulo" (cerrar)="vistaPrevia.set(false)">
        <h2 id="previaTitulo" tabindex="-1">Vista previa: {{ datos().titulo || tipos[tipo()].nombre }}</h2>
        <p class="j-nuevo__intro">Así lo verá el socio. Esta partida no se guarda.</p>
        @switch (tipo()) {
          @case ('CLASIFICA') {
            <app-juego-clasifica [contenido]="clasifica()" (terminar)="finPrevia()" />
          }
          @case ('PAREJAS') {
            <app-juego-parejas [contenido]="parejas()" (terminar)="finPrevia()" />
          }
          @case ('SIMULADOR') {
            <app-juego-simulador [contenido]="simulador()" (terminar)="finPrevia()" />
          }
        }
      </app-modal>
    }
  `,
})
export class JuegoEditorPage implements OnInit {
  private api = inject(AprendizajeApi);
  private ruta = inject(ActivatedRoute);
  private router = inject(Router);
  private avisos = inject(AvisoService);
  private destruir = inject(DestroyRef);
  readonly envio = new EnvioFormulario(this.avisos);
  readonly tipos = TIPOS;
  readonly temas = TEMAS;
  readonly estadoTexto: Record<EstadoJuego, string> = { BORRADOR: 'Borrador', PUBLICADO: 'Publicado', INACTIVO: 'Inactivo' };
  readonly medidores = [
    { clave: 'dinero' as const, nombre: 'Dinero' },
    { clave: 'ahorro' as const, nombre: 'Ahorro' },
    { clave: 'deuda' as const, nombre: 'Deuda' },
  ];

  readonly id = signal<number | null>(null);
  readonly tipo = signal<TipoJuego>('CLASIFICA');
  readonly estado = signal<EstadoJuego>('BORRADOR');
  readonly datos = signal<{ titulo: string; descripcion: string; tema: string; contenido: ContenidoJuego }>({
    titulo: '', descripcion: '', tema: 'Ahorro', contenido: VACIO.CLASIFICA(),
  });
  readonly generadoIA = signal(false);
  readonly origen = signal('');
  readonly revisado = signal(false);
  readonly generando = signal(false);
  readonly cantidad = signal(8);
  readonly vistaPrevia = signal(false);

  readonly clasifica = computed(() => this.datos().contenido as ContenidoClasifica);
  readonly parejas = computed(() => this.datos().contenido as ContenidoParejas);
  readonly simulador = computed(() => this.datos().contenido as ContenidoSimulador);
  readonly limites = computed(() => ({ CLASIFICA: [4, 16], PAREJAS: [3, 8], SIMULADOR: [3, 6] })[this.tipo()]);
  readonly unidad = computed(() => ({ CLASIFICA: 'Tarjetas', PAREJAS: 'Parejas', SIMULADOR: 'Situaciones' })[this.tipo()]);

  /** Se recarga cada vez que cambia la ruta: Atrás/Adelante entre juegos reutiliza este componente. */
  ngOnInit(): void {
    combineLatest([this.ruta.paramMap, this.ruta.queryParamMap])
      .pipe(takeUntilDestroyed(this.destruir))
      .subscribe(([p, q]) => {
        const id = p.get('id');
        const numero = id && id !== 'nuevo' ? Number(id) : null;
        // Al guardar un juego nuevo la URL pasa a /juegos/:id; ese juego ya está en pantalla.
        if (numero !== null && numero === this.id()) return;
        void this.cargar(numero, q.get('tipo') as TipoJuego);
      });
  }

  private async cargar(id: number | null, tipo: TipoJuego): Promise<void> {
    this.envio.limpiar();
    this.generadoIA.set(false);
    this.origen.set('');
    this.revisado.set(false);
    this.vistaPrevia.set(false);
    if (id !== null) {
      try {
        const j = await firstValueFrom(this.api.juego(id));
        this.id.set(j.id);
        this.tipo.set(j.tipo);
        this.estado.set(j.estado ?? 'BORRADOR');
        this.generadoIA.set(!!j.generadoIA);
        this.datos.set({ titulo: j.titulo, descripcion: j.descripcion, tema: j.tema, contenido: j.contenido });
      } catch (e) {
        this.avisos.error(leerError(e).mensaje);
      }
    } else {
      this.id.set(null);
      this.estado.set('BORRADOR');
      this.tipo.set(tipo in TIPOS ? tipo : 'CLASIFICA');
      this.datos.set({ titulo: '', descripcion: '', tema: 'Ahorro', contenido: VACIO[this.tipo()]() });
    }
    this.cantidad.set({ CLASIFICA: 8, PAREJAS: 6, SIMULADOR: 4 }[this.tipo()]);
  }

  cambiar(campo: 'titulo' | 'descripcion' | 'tema', valor: string): void {
    this.datos.update((d) => ({ ...d, [campo]: valor }));
  }

  /** Cambia un valor dentro del contenido siguiendo la ruta (por ejemplo ['tarjetas', 2, 'texto']). */
  editar(ruta: (string | number)[], valor: unknown): void {
    this.datos.update((d) => {
      const contenido = structuredClone(d.contenido) as unknown as Record<string | number, unknown>;
      let nodo = contenido as Record<string | number, unknown>;
      for (const paso of ruta.slice(0, -1)) nodo = nodo[paso] as Record<string | number, unknown>;
      nodo[ruta[ruta.length - 1]] = valor;
      return { ...d, contenido: contenido as unknown as ContenidoJuego };
    });
  }
  private lista(ruta: (string | number)[], cambio: (l: unknown[]) => unknown[]): void {
    let nodo = this.datos().contenido as unknown as Record<string | number, unknown>;
    for (const paso of ruta) nodo = nodo[paso] as Record<string | number, unknown>;
    this.editar(ruta, cambio([...(nodo as unknown as unknown[])]));
  }
  agregar(ruta: (string | number)[], item: unknown): void {
    this.lista(ruta, (l) => [...l, item]);
  }
  quitar(ruta: (string | number)[], i: number): void {
    this.lista(ruta, (l) => l.filter((_, j) => j !== i));
  }
  quitarCanasta(i: number): void {
    const c = structuredClone(this.clasifica());
    c.canastas.splice(i, 1);
    c.tarjetas = c.tarjetas.map((t) => ({ ...t, canasta: t.canasta === i ? 0 : t.canasta > i ? t.canasta - 1 : t.canasta }));
    this.datos.update((d) => ({ ...d, contenido: c }));
  }
  recomendar(i: number, j: number): void {
    const s = structuredClone(this.simulador());
    s.situaciones[i].opciones.forEach((o, k) => (o.recomendada = k === j));
    this.datos.update((d) => ({ ...d, contenido: s }));
  }
  nuevaSituacion() {
    return (VACIO.SIMULADOR() as ContenidoSimulador).situaciones[0];
  }
  /** Error del servidor para un elemento o cualquiera de sus campos internos. */
  errorDe(prefijo: string): string | null {
    const campos = this.envio.campos();
    const clave = Object.keys(campos).find((k) => k === prefijo || k.startsWith(prefijo + '.'));
    return clave ? campos[clave] : null;
  }

  async generar(fuente: FuenteIA): Promise<void> {
    this.generando.set(true);
    try {
      const [min, max] = this.limites();
      const b = await firstValueFrom(
        this.api.borradorJuego({ ...fuente, tipo: this.tipo(), tema: this.datos().tema, cantidad: Math.min(max, Math.max(min, this.cantidad() || min)) }),
      );
      this.datos.set({ titulo: b.titulo, descripcion: b.descripcion, tema: b.tema, contenido: b.contenido });
      this.generadoIA.set(true);
      this.revisado.set(false);
      this.origen.set(b.proveedor ? b.proveedor + (b.modelo ? ' · ' + b.modelo : '') : '');
      this.envio.limpiar();
      setTimeout(() => document.getElementById('iaBanda')?.focus());
    } catch (e) {
      this.avisos.error(leerError(e).mensaje);
    } finally {
      this.generando.set(false);
    }
  }

  private cuerpo() {
    return { ...this.datos(), tipo: this.tipo(), generadoIA: this.generadoIA() };
  }

  async guardar(): Promise<boolean> {
    const id = this.id();
    const r = await this.envio.enviar(this.api.guardarJuego(this.cuerpo(), id ?? undefined), id ? 'Juego guardado.' : 'Juego creado como borrador.');
    if (!r) {
      setTimeout(() => document.querySelector<HTMLElement>('.s-error')?.scrollIntoView({ block: 'center' }));
      return false;
    }
    if (!id) {
      this.id.set(r.id);
      void this.router.navigate(['/panel/juegos', r.id], { replaceUrl: true });
    }
    return true;
  }

  async publicar(): Promise<void> {
    if (!(await this.guardar())) return;
    await this.cambiarEstado('PUBLICADO');
  }

  async cambiarEstado(estado: EstadoJuego): Promise<void> {
    const id = this.id();
    if (!id) return;
    const r = await this.envio.enviar(this.api.estadoJuego(id, estado, this.revisado()), estado === 'PUBLICADO' ? 'Juego publicado: ya lo ven los socios.' : 'Juego desactivado.');
    if (r) this.estado.set(r.estado ?? estado);
  }

  finPrevia(): void {
    this.avisos.exito('Fin de la vista previa.');
    this.vistaPrevia.set(false);
  }
}
