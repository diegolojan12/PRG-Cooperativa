import { DatePipe } from '@angular/common';
import { Component, OnInit, computed, inject, output, signal } from '@angular/core';
import { FormBuilder, ReactiveFormsModule } from '@angular/forms';
import { RouterLink } from '@angular/router';
import { firstValueFrom } from 'rxjs';
import { SessionStore } from '../../core/auth/session.store';
import { leerError } from '../../core/http/api-error';
import { AvisoService } from '../../core/ui/aviso.service';
import { CampoComponent } from '../../shared/campo/campo.component';
import { IconComponent } from '../../shared/icon/icon.component';
import { ModalComponent } from '../../shared/modal/modal.component';
import { EnvioFormulario } from '../../shared/envio-formulario';
import { Categoria, Comentario, ComunidadApi, ETIQUETA_CATEGORIA, Muro, Publicacion, haceCuanto, revisarImagen } from './comunidad.api';

/**
 * Muro de la comunidad (HU-047 a HU-050): lo usan el inicio del socio, la sección Comunidad y
 * Publicaciones (gestión). El servidor decide qué puede hacer cada persona y revisa todos los textos.
 */
@Component({
  selector: 'app-muro',
  imports: [DatePipe, ReactiveFormsModule, RouterLink, CampoComponent, IconComponent, ModalComponent],
  host: { class: 'cm-muro' },
  template: `
    @if (gestion()) {
      <div class="cm-muro-barra">
        <button type="button" class="s-primary" (click)="abrirFormulario()"><app-icon name="plus" />Nueva publicación oficial</button>
      </div>
    } @else {
      <form class="cm-card cm-compose" (submit)="$event.preventDefault(); publicar()">
        <span class="cm-avatar" aria-hidden="true">{{ iniciales() }}</span>
        <div class="cm-compose-body">
          <label class="cm-sr" for="redactar">Escribe una publicación para la comunidad</label>
          <textarea
            id="redactar"
            rows="1"
            [class.abierto]="redactando() || borrador() || imagen()"
            [maxLength]="maximo"
            placeholder="¿Qué quieres compartir?"
            [value]="borrador()"
            (focus)="alEnfocarRedactor()"
            (input)="borrador.set($any($event.target).value)"
          ></textarea>
          @if (imagen(); as i) {
            <div class="cm-adjunto">
              <img [src]="'/api/v1/archivos/' + i" alt="Imagen que vas a publicar" />
              <button type="button" class="cm-ghost" (click)="imagen.set(null)">Quitar imagen</button>
            </div>
          }
          @if (redactando() || borrador() || imagen()) {
            <div class="cm-compose-foot">
              <small>{{ borrador().length }}/{{ maximo }}</small>
              <label class="cm-ghost cm-archivo"
                ><app-icon name="plus" />{{ subiendo() ? 'Subiendo…' : 'Imagen' }}
                <input type="file" accept="image/png,image/jpeg" [disabled]="subiendo()" (change)="adjuntar($any($event.target))" />
              </label>
              <button type="button" class="cm-ghost" (click)="cancelarRedaccion()">Cancelar</button>
              <button type="submit" class="cm-send" [disabled]="!borrador().trim() || subiendo() || ocupado() === 'publicar'">
                {{ ocupado() === 'publicar' ? 'Publicando…' : 'Publicar' }}
              </button>
            </div>
          }
        </div>
      </form>
    }

    <div class="cm-tabs" role="group" aria-label="Filtrar publicaciones">
      @for (f of filtros; track f.id) {
        <button type="button" [attr.aria-pressed]="filtro() === f.id" (click)="filtrar(f.id)">{{ f.etiqueta }}</button>
      }
    </div>

    @for (p of publicaciones(); track p.id) {
      <article class="cm-card cm-post" [id]="'publicacion-' + p.id" tabindex="-1" [attr.aria-label]="p.titulo || 'Publicación de ' + p.autor">
        <header class="cm-post-head">
          <span class="cm-avatar" [class.blue]="!p.oficial" aria-hidden="true">{{ p.autor.slice(0, 1) }}</span>
          <div>
            <strong>{{ p.autor }}</strong>
            <small>{{ p.oficial ? 'Oficial · ' : '' }}{{ hace(p.creadoEn) }}{{ p.editada ? ' · Editada' : '' }}</small>
          </div>
          <span class="cm-tag" [attr.data-tipo]="p.categoria.toLowerCase()">{{ etiquetas[p.categoria] }}</span>
        </header>
        @if (p.fijada) {
          <p class="cm-fijada"><app-icon name="lucide-estrella" />Fijada hasta el {{ p.fijadaHasta | date: 'dd/MM/yyyy' : '-0500' }}</p>
        }
        @if (p.titulo) {
          <h2>{{ p.titulo }}</h2>
        }
        <p class="cm-texto">{{ p.texto }}</p>
        @if (p.imagenId || p.portada; as origen) {
          <div class="cm-portada">
            <img
              [src]="p.imagenId ? '/api/v1/archivos/' + p.imagenId : origen"
              [alt]="p.imagenId ? 'Imagen de la publicación de ' + p.autor : ''"
              width="640"
              height="360"
              loading="lazy"
            />
          </div>
        }
        @if (p.enlace && !gestion()) {
          <a class="cm-ir" [routerLink]="p.enlace">Ir a {{ p.enlaceTexto }}<app-icon name="arrow" /></a>
        }
        <div class="cm-actions">
          <button type="button" [attr.aria-pressed]="p.meGusta" [attr.aria-label]="'Me gusta, ' + p.reacciones" (click)="reaccionar(p)">
            <app-icon class="cm-like" name="heart" />{{ p.reacciones }}
          </button>
          <button type="button" [attr.aria-expanded]="abierta() === p.id" [attr.aria-label]="'Comentarios, ' + p.comentarios" (click)="alternarComentarios(p)">
            <app-icon name="lucide-mensaje" />{{ p.comentarios }}
          </button>
          @if (p.mia) {
            <button type="button" (click)="abrirFormulario(p)"><app-icon name="edit" />Editar</button>
            <button type="button" [disabled]="ocupado() !== null" (click)="eliminar(p)"><app-icon name="trash" />Eliminar</button>
          } @else if (!p.oficial || !gestion()) {
            <button type="button" [disabled]="p.reportada" (click)="abrirReporte('publicacion', p.id)">
              <app-icon name="alert" />{{ p.reportada ? 'Reportada' : 'Reportar' }}
            </button>
          }
          @if (gestion() && p.oficial) {
            <button type="button" [disabled]="ocupado() !== null" (click)="p.fijada ? fijar(p.id, 0) : abrirFijar(p)">
              <app-icon name="lucide-estrella" />{{ p.fijada ? 'Soltar' : 'Fijar' }}
            </button>
          }
        </div>
        @if (abierta() === p.id) {
          <div class="cm-comments">
            @for (c of comentarios(); track c.id) {
              <div class="cm-comment">
                <span class="cm-avatar blue" aria-hidden="true">{{ c.autor.slice(0, 1) }}</span>
                <div>
                  <strong>{{ c.autor }}</strong> <small>{{ hace(c.creadoEn) }}</small>
                  <span class="cm-texto">{{ c.texto }}</span>
                  @if (c.mio) {
                    <button type="button" class="cm-mini" [disabled]="ocupado() !== null" (click)="eliminarComentario(p, c)">Eliminar</button>
                  } @else {
                    <button type="button" class="cm-mini" [disabled]="c.reportado" (click)="abrirReporte('comentario', c.id)">
                      {{ c.reportado ? 'Reportado' : 'Reportar' }}
                    </button>
                  }
                </div>
              </div>
            } @empty {
              <p>{{ cargandoComentarios() ? 'Cargando comentarios…' : 'Sé la primera persona en comentar.' }}</p>
            }
            <form class="cm-comment-form" (submit)="$event.preventDefault(); comentar(p, entrada)">
              <input #entrada type="text" maxlength="250" placeholder="Escribe un comentario…" aria-label="Escribe un comentario" />
              <button type="submit" [disabled]="ocupado() === 'comentar'">{{ ocupado() === 'comentar' ? 'Enviando…' : 'Enviar' }}</button>
            </form>
          </div>
        }
      </article>
    } @empty {
      <div class="cm-card cm-empty" [attr.role]="error() ? 'alert' : 'status'">
        <app-icon name="post" />
        @if (error()) {
          <strong>No pudimos cargar el muro</strong>
          <span>{{ error() }}</span>
          <button type="button" class="cm-send" (click)="cargar()">Volver a intentar</button>
        } @else if (cargando()) {
          <strong>Cargando publicaciones…</strong>
        } @else {
          <strong>Aún no hay publicaciones de este tipo</strong>
          <span>Vuelve pronto: la comunidad se mueve todos los días.</span>
        }
      </div>
    }
    @if (publicaciones().length < total()) {
      <button type="button" class="s-secondary cm-mas" [disabled]="cargando()" (click)="cargarMas()">
        {{ cargando() ? 'Cargando…' : 'Ver más publicaciones' }}
      </button>
    }

    @if (formulario()) {
      <app-modal [ocupado]="envio.ocupado()" (cerrar)="formulario.set(false)">
        <h2 id="dialogTitle">{{ editando() ? 'Editar publicación' : 'Nueva publicación oficial' }}</h2>
        <form class="g-form" [formGroup]="form" (ngSubmit)="guardar()" novalidate>
          @if (gestion()) {
            <app-campo para="pubTitulo" etiqueta="Título" ayuda="De 3 a 80 caracteres." [requerido]="true" [error]="envio.error('titulo')">
              <input id="pubTitulo" formControlName="titulo" maxlength="80" aria-describedby="pubTitulo-ayuda pubTitulo-error" />
            </app-campo>
          }
          <app-campo para="pubTexto" etiqueta="Texto" ayuda="De 1 a 500 caracteres." [requerido]="true" [error]="envio.error('texto')">
            <textarea id="pubTexto" rows="4" formControlName="texto" maxlength="500" aria-describedby="pubTexto-ayuda pubTexto-error"></textarea>
          </app-campo>
          @if (gestion()) {
            <div class="g-fila">
              <app-campo para="pubCategoria" etiqueta="Categoría" ayuda="Así se filtra en el muro." [requerido]="true" [error]="envio.error('categoria')">
                <select id="pubCategoria" formControlName="categoria" aria-describedby="pubCategoria-ayuda pubCategoria-error">
                  @for (c of pares(datos()?.categorias); track c[0]) {
                    <option [value]="c[0]">{{ c[1] }}</option>
                  }
                </select>
              </app-campo>
              <app-campo para="pubEnlace" etiqueta="Lleva a" ayuda="Sección de SUMA que abre." [opcional]="true" [error]="envio.error('enlace')">
                <select id="pubEnlace" formControlName="enlace" aria-describedby="pubEnlace-ayuda pubEnlace-error">
                  <option value="">Ninguna</option>
                  @for (e of pares(datos()?.enlaces); track e[0]) {
                    <option [value]="e[0]">{{ e[1] }}</option>
                  }
                </select>
              </app-campo>
            </div>
          }
          <app-campo para="pubImagen" etiqueta="Imagen" ayuda="JPG o PNG de hasta 2 MB." [opcional]="true">
            <input id="pubImagen" type="file" accept="image/png,image/jpeg" [disabled]="subiendo()" aria-describedby="pubImagen-ayuda" (change)="adjuntar($any($event.target), true)" />
          </app-campo>
          @if (imagenFormulario(); as i) {
            <div class="cm-adjunto">
              <img [src]="'/api/v1/archivos/' + i" alt="Imagen de la publicación" />
              <button type="button" class="s-secondary" (click)="imagenFormulario.set(null)">Quitar imagen</button>
            </div>
          }
          <div class="s-form-actions">
            <button type="button" class="s-secondary" [disabled]="envio.ocupado()" (click)="formulario.set(false)">Cancelar</button>
            <button type="submit" class="s-primary" [disabled]="envio.ocupado() || subiendo()">
              {{ envio.ocupado() ? 'Guardando…' : editando() ? 'Guardar cambios' : 'Publicar' }}
            </button>
          </div>
        </form>
      </app-modal>
    }
    @if (reporte(); as r) {
      <app-modal [ocupado]="envio.ocupado()" (cerrar)="reporte.set(null)">
        <h2 id="dialogTitle">Reportar {{ r.tipo === 'comentario' ? 'comentario' : 'publicación' }}</h2>
        <form class="g-form" (submit)="$event.preventDefault(); reportar(motivo.value)">
          <app-campo para="repMotivo" etiqueta="Motivo" ayuda="El equipo lo revisará. No diremos quién lo reportó." [requerido]="true" [error]="envio.error('motivo')">
            <select #motivo id="repMotivo" aria-describedby="repMotivo-ayuda repMotivo-error">
              @for (m of pares(datos()?.motivos); track m[0]) {
                <option [value]="m[0]">{{ m[1] }}</option>
              }
            </select>
          </app-campo>
          <div class="s-form-actions">
            <button type="button" class="s-secondary" [disabled]="envio.ocupado()" (click)="reporte.set(null)">Cancelar</button>
            <button type="submit" class="s-primary" [disabled]="envio.ocupado()">Enviar reporte</button>
          </div>
        </form>
      </app-modal>
    }
    @if (porFijar(); as p) {
      <app-modal [ocupado]="envio.ocupado()" (cerrar)="porFijar.set(null)">
        <h2 id="dialogTitle">Fijar «{{ p.titulo }}»</h2>
        <form class="g-form" (submit)="$event.preventDefault(); fijar(p.id, +dias.value)">
          <app-campo para="fijarDias" etiqueta="Días" ayuda="De 1 a 30. Se fijan hasta 3 publicaciones a la vez." [requerido]="true" [error]="envio.error('dias')">
            <input #dias id="fijarDias" type="number" min="1" max="30" value="7" aria-describedby="fijarDias-ayuda fijarDias-error" />
          </app-campo>
          <div class="s-form-actions">
            <button type="button" class="s-secondary" [disabled]="envio.ocupado()" (click)="porFijar.set(null)">Cancelar</button>
            <button type="submit" class="s-primary" [disabled]="envio.ocupado()">Fijar</button>
          </div>
        </form>
      </app-modal>
    }
  `,
})
export class MuroComponent implements OnInit {
  private api = inject(ComunidadApi);
  private avisos = inject(AvisoService);
  private session = inject(SessionStore);
  readonly envio = new EnvioFormulario(this.avisos);
  /** Avisa cuando cambia la interacción, para refrescar Tendencias. */
  readonly cambio = output<void>();

  readonly maximo = 500;
  readonly etiquetas = ETIQUETA_CATEGORIA;
  readonly hace = haceCuanto;
  readonly filtros: { id: Categoria | null; etiqueta: string }[] = [
    { id: null, etiqueta: 'Para ti' },
    { id: 'ANUNCIO', etiqueta: 'Anuncios' },
    { id: 'PROGRAMA', etiqueta: 'Programas' },
    { id: 'RETO', etiqueta: 'Retos' },
    { id: 'COMUNIDAD', etiqueta: 'Socios' },
  ];
  readonly iniciales = computed(
    () =>
      this.session
        .usuario()
        ?.nombre.split(' ')
        .map((x) => x[0])
        .slice(0, 2)
        .join('') ?? '',
  );
  readonly datos = signal<Muro | null>(null);
  readonly gestion = computed(() => this.datos()?.gestion ?? this.session.usuario()?.interfaz === 'ADMINISTRACION');
  readonly publicaciones = signal<Publicacion[]>([]);
  readonly total = signal(0);
  readonly filtro = signal<Categoria | null>(null);
  readonly cargando = signal(true);
  readonly error = signal('');
  readonly ocupado = signal<'publicar' | 'comentar' | 'accion' | null>(null);

  readonly borrador = signal('');
  readonly imagen = signal<number | null>(null);
  readonly redactando = signal(false);
  readonly subiendo = signal(false);
  readonly abierta = signal<number | null>(null);
  readonly comentarios = signal<Comentario[]>([]);
  readonly cargandoComentarios = signal(false);

  readonly formulario = signal(false);
  readonly editando = signal<Publicacion | null>(null);
  readonly imagenFormulario = signal<number | null>(null);
  readonly reporte = signal<{ tipo: 'publicacion' | 'comentario'; id: number } | null>(null);
  readonly porFijar = signal<Publicacion | null>(null);
  readonly form = inject(FormBuilder).nonNullable.group({ titulo: [''], texto: [''], categoria: ['ANUNCIO'], enlace: [''] });

  pares = (o?: Record<string, string>) => Object.entries(o ?? {});

  ngOnInit(): void {
    void this.cargar();
  }

  /** Un filtro nuevo descarta la respuesta del anterior si llega tarde. */
  private pedido = 0;
  async cargar(pagina = 1): Promise<void> {
    const pedido = ++this.pedido;
    this.cargando.set(true);
    this.error.set('');
    try {
      const r = await firstValueFrom(this.api.muro(pagina, this.filtro()));
      if (pedido !== this.pedido) return;
      this.datos.set(r);
      this.total.set(r.total);
      const previas = pagina === 1 ? [] : this.publicaciones();
      const vistas = new Set(previas.map((p) => p.id));
      this.publicaciones.set([...previas, ...r.items.filter((p) => !vistas.has(p.id))]);
    } catch (e) {
      if (pedido === this.pedido) this.error.set(leerError(e).mensaje);
    } finally {
      if (pedido === this.pedido) this.cargando.set(false);
    }
  }
  cargarMas(): void {
    void this.cargar(Math.floor(this.publicaciones().length / (this.datos()?.porPagina ?? 10)) + 1);
  }
  filtrar(categoria: Categoria | null): void {
    this.filtro.set(categoria);
    this.publicaciones.set([]);
    this.abierta.set(null);
    void this.cargar();
  }
  /** Desde Tendencias: muestra la publicación aunque aún no esté cargada en el muro. */
  mostrar(p: Publicacion): void {
    if (!this.publicaciones().some((x) => x.id === p.id)) this.publicaciones.update((l) => [p, ...l]);
    requestAnimationFrame(() => {
      const el = document.getElementById(`publicacion-${p.id}`);
      el?.scrollIntoView({ behavior: 'smooth', block: 'center' });
      el?.focus({ preventScroll: true });
    });
  }

  private sinDesplegar = false;
  alEnfocarRedactor(): void {
    if (this.sinDesplegar) this.sinDesplegar = false;
    else this.redactando.set(true);
  }
  cancelarRedaccion(): void {
    this.redactando.set(false);
    this.borrador.set('');
    this.imagen.set(null);
    // El foco vuelve al campo sin desplegar otra vez los botones.
    this.sinDesplegar = true;
    requestAnimationFrame(() => document.getElementById('redactar')?.focus());
  }
  async adjuntar(entrada: HTMLInputElement, enFormulario = false): Promise<void> {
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
      const { id } = await firstValueFrom(this.api.subirImagen(archivo));
      (enFormulario ? this.imagenFormulario : this.imagen).set(id);
    } catch (e) {
      this.avisos.error(leerError(e).mensaje);
    } finally {
      this.subiendo.set(false);
    }
  }

  /** Ejecuta una acción del muro sin permitir otra a la vez; muestra el error del servidor. */
  private async hacer<T>(nombre: 'publicar' | 'comentar' | 'accion', trabajo: () => Promise<T>): Promise<T | null> {
    if (this.ocupado() !== null) return null;
    this.ocupado.set(nombre);
    try {
      return await trabajo();
    } catch (e) {
      this.avisos.error(leerError(e).mensaje);
      return null;
    } finally {
      this.ocupado.set(null);
    }
  }
  private cambiar(p: Partial<Publicacion> & { id: number }): void {
    this.publicaciones.update((l) => l.map((x) => (x.id === p.id ? { ...x, ...p } : x)));
  }

  async publicar(): Promise<void> {
    const texto = this.borrador().trim();
    if (!texto) return;
    const p = await this.hacer('publicar', () => firstValueFrom(this.api.guardar({ texto, imagenId: this.imagen() })));
    if (!p) return;
    this.cancelarRedaccion();
    this.avisos.exito('Publicación compartida con la comunidad.');
    if (this.filtro() && this.filtro() !== 'COMUNIDAD') this.filtrar(null);
    else {
      this.publicaciones.update((l) => {
        const fijadas = l.filter((x) => x.fijada);
        return [...fijadas, p, ...l.filter((x) => !x.fijada)];
      });
      this.total.update((t) => t + 1);
    }
  }
  abrirFormulario(p?: Publicacion): void {
    this.envio.limpiar();
    this.editando.set(p ?? null);
    this.imagenFormulario.set(p?.imagenId ?? null);
    this.form.reset(p ? { titulo: p.titulo, texto: p.texto, categoria: p.categoria, enlace: p.enlace ?? '' } : undefined);
    this.formulario.set(true);
  }
  async guardar(): Promise<void> {
    const previa = this.editando();
    const r = await this.envio.enviar(
      this.api.guardar({ ...this.form.getRawValue(), imagenId: this.imagenFormulario() }, previa?.id),
      previa ? 'Publicación actualizada.' : 'Publicación compartida con la comunidad.',
    );
    if (!r) return;
    this.formulario.set(false);
    if (previa) this.cambiar(r);
    else this.filtrar(null);
  }
  async eliminar(p: Publicacion): Promise<void> {
    if (!confirm('¿Eliminar esta publicación? Dejará de verse en el muro.')) return;
    if (!(await this.hacer('accion', async () => (await firstValueFrom(this.api.eliminar(p.id)), true)))) return;
    this.publicaciones.update((l) => l.filter((x) => x.id !== p.id));
    this.total.update((t) => t - 1);
    this.avisos.exito('Publicación eliminada.');
    this.cambio.emit();
  }
  async reaccionar(p: Publicacion): Promise<void> {
    const r = await this.hacer('accion', () => firstValueFrom(this.api.reaccionar(p.id, !p.meGusta)));
    if (!r) return;
    this.cambiar({ id: p.id, ...r });
    this.cambio.emit();
  }
  abrirFijar(p: Publicacion): void {
    this.envio.limpiar();
    this.porFijar.set(p);
  }
  async fijar(id: number, dias: number): Promise<void> {
    const r = await this.envio.enviar(this.api.fijar(id, dias), dias ? 'Publicación fijada.' : 'La publicación ya no está fijada.');
    if (!r) return;
    this.porFijar.set(null);
    void this.cargar();
  }

  async alternarComentarios(p: Publicacion): Promise<void> {
    if (this.abierta() === p.id) {
      this.abierta.set(null);
      return;
    }
    this.abierta.set(p.id);
    this.comentarios.set([]);
    this.cargandoComentarios.set(true);
    try {
      const lista = await firstValueFrom(this.api.comentarios(p.id));
      if (this.abierta() !== p.id) return;
      this.comentarios.set(lista);
      this.cambiar({ id: p.id, comentarios: lista.length });
    } catch (e) {
      this.avisos.error(leerError(e).mensaje);
    } finally {
      this.cargandoComentarios.set(false);
    }
  }
  async comentar(p: Publicacion, campo: HTMLInputElement): Promise<void> {
    const texto = campo.value.trim();
    if (!texto) return;
    const c = await this.hacer('comentar', () => firstValueFrom(this.api.comentar(p.id, texto)));
    if (!c) {
      campo.focus();
      return;
    }
    campo.value = '';
    this.comentarios.update((l) => [...l, c]);
    this.cambiar({ id: p.id, comentarios: this.comentarios().length });
    this.cambio.emit();
  }
  async eliminarComentario(p: Publicacion, c: Comentario): Promise<void> {
    if (!confirm('¿Eliminar tu comentario?')) return;
    if (!(await this.hacer('accion', async () => (await firstValueFrom(this.api.eliminarComentario(c.id)), true)))) return;
    this.comentarios.update((l) => l.filter((x) => x.id !== c.id));
    this.cambiar({ id: p.id, comentarios: this.comentarios().length });
    this.cambio.emit();
  }
  abrirReporte(tipo: 'publicacion' | 'comentario', id: number): void {
    this.envio.limpiar();
    this.reporte.set({ tipo, id });
  }
  async reportar(motivo: string): Promise<void> {
    const r = this.reporte();
    if (!r || !(await this.envio.enviar(this.api.reportar(r.tipo, r.id, motivo), 'Gracias. El equipo revisará el contenido.'))) return;
    this.reporte.set(null);
    if (r.tipo === 'publicacion') this.cambiar({ id: r.id, reportada: true });
    else this.comentarios.update((l) => l.map((c) => (c.id === r.id ? { ...c, reportado: true } : c)));
  }
}
