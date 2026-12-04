import { DatePipe, DecimalPipe } from '@angular/common';
import { HttpClient } from '@angular/common/http';
import { Component, OnInit, computed, inject, signal } from '@angular/core';
import { RouterLink } from '@angular/router';
import { firstValueFrom } from 'rxjs';
import { SessionStore } from '../../core/auth/session.store';
import { CampaniaVigente, Resumen } from '../../core/models/domain';
import { leerError } from '../../core/http/api-error';
import { AvisoService } from '../../core/ui/aviso.service';
import { ContarDirective } from '../../shared/contador/contar.directive';
import { IconComponent } from '../../shared/icon/icon.component';
import {
  EVENTOS,
  PUBLICACIONES_EJEMPLO,
  PublicacionEjemplo,
  TipoPublicacion,
} from './contenido-ejemplo';
import { InvitacionComponent } from '../referidos/invitacion.component';
import { MiInvitacionEstadoComponent } from '../referidos/mi-invitacion-estado.component';

interface Publicacion extends PublicacionEjemplo {
  meGusta: boolean;
  guardada: boolean;
  abierta: boolean;
}

/**
 * Inicio de la comunidad (rol con experiencia COMUNIDAD): historias de programas,
 * publicaciones con reacciones y comentarios, y un resumen real del socio.
 * Las publicaciones son de ejemplo hasta el módulo Comunidad (ver contenido-ejemplo.ts).
 */
@Component({
  selector: 'app-feed-page',
  imports: [RouterLink, IconComponent, DatePipe, DecimalPipe, ContarDirective, InvitacionComponent, MiInvitacionEstadoComponent],
  templateUrl: './feed.page.html',
})
export class FeedPage implements OnInit {
  private http = inject(HttpClient);
  private avisos = inject(AvisoService);
  protected session = inject(SessionStore);

  readonly nombre = computed(() => this.session.usuario()?.nombre.split(' ')[0] ?? '');
  readonly iniciales = computed(
    () =>
      this.session
        .usuario()
        ?.nombre.split(' ')
        .map((x) => x[0])
        .slice(0, 2)
        .join('') ?? '',
  );
  readonly resumen = signal<Resumen | null>(null);
  readonly campanias = signal<CampaniaVigente[]>([]);
  readonly filtro = signal<'todo' | TipoPublicacion>('todo');
  readonly publicaciones = signal<Publicacion[]>(
    PUBLICACIONES_EJEMPLO.map((p) => ({
      ...p,
      comentarios: [...p.comentarios],
      meGusta: false,
      guardada: false,
      abierta: false,
    })),
  );
  readonly visibles = computed(() =>
    this.publicaciones().filter((p) => this.filtro() === 'todo' || p.tipo === this.filtro()),
  );
  /** Tendencias: anuncios, programas y retos con más interacción (reacciones + comentarios). */
  readonly tendencias = computed(() =>
    this.publicaciones()
      .filter((p) => p.tipo !== 'comunidad' && p.titulo)
      .map((p) => ({ ...p, interaccion: p.likes + p.comentarios.length }))
      .sort((a, b) => b.interaccion - a.interaccion)
      .slice(0, 3),
  );
  verPublicacion(id: number): void {
    this.filtro.set('todo');
    requestAnimationFrame(() => {
      const el = document.getElementById(`publicacion-${id}`);
      el?.scrollIntoView({ behavior: 'smooth', block: 'center' });
      el?.focus({ preventScroll: true });
    });
  }
  readonly eventos = EVENTOS;
  readonly filtros = [
    { id: 'todo', etiqueta: 'Para ti' },
    { id: 'anuncio', etiqueta: 'Anuncios' },
    { id: 'programa', etiqueta: 'Programas' },
    { id: 'reto', etiqueta: 'Retos' },
  ] as const;
  /** Porcentaje de referidos aprobados sobre el total (dato real del socio). */
  readonly avance = computed(() => {
    const r = this.resumen();
    return r && r.referidos ? Math.round((r.estados.EXITOSO / r.referidos) * 100) : 0;
  });

  /** HU-047: el socio escribe y comparte publicaciones. Por ahora solo en esta vista previa (no se guarda). */
  readonly borrador = signal('');
  readonly redactando = signal(false);
  /** RF-26-1 y RF-27-1. */
  readonly maximo = 500;
  readonly maximoComentario = 250;
  /** Publicación o comentario que el servidor está revisando (evita envíos dobles). */
  readonly revisando = signal<'publicacion' | number | null>(null);

  /**
   * Moderación previa (RF-30, RNF-12): el servidor revisa el texto antes de mostrarlo.
   * Si no cumple las normas, avisa sin revelar la regla y conserva el texto para que la persona lo corrija.
   */
  private async aprobado(tipo: 'publicacion' | 'comentario', texto: string): Promise<string | null> {
    try {
      const r = await firstValueFrom(
        this.http.post<{ permitido: boolean; texto: string }>('/api/comunidad/validar', { tipo, texto }),
      );
      return r.texto;
    } catch (error) {
      this.avisos.error(leerError(error).mensaje);
      return null;
    }
  }

  /** Evita que el foco devuelto al campo vuelva a desplegar los botones. */
  private sinDesplegar = false;
  alEnfocarRedactor(): void {
    if (this.sinDesplegar) {
      this.sinDesplegar = false;
      return;
    }
    this.redactando.set(true);
  }
  cancelarRedaccion(): void {
    this.redactando.set(false);
    this.borrador.set('');
    this.volverAlRedactor();
  }
  /** Al reiniciar el formulario, el foco vuelve a su primer campo (no se pierde en la página). */
  private volverAlRedactor(): void {
    this.sinDesplegar = true;
    requestAnimationFrame(() => document.getElementById('redactar')?.focus());
  }

  async publicar(): Promise<void> {
    const escrito = this.borrador().trim().slice(0, this.maximo);
    if (!escrito || this.revisando() !== null) return;
    this.revisando.set('publicacion');
    const texto = await this.aprobado('publicacion', escrito);
    this.revisando.set(null);
    if (!texto) return;
    const usuario = this.session.usuario();
    this.publicaciones.update((lista) => [
      {
        id: Date.now(),
        autor: usuario?.nombre ?? 'Tú',
        rol: usuario?.rolNombre ?? 'Socio',
        tipo: 'comunidad',
        etiqueta: 'Comunidad',
        tiempo: 'Ahora',
        titulo: '',
        texto,
        likes: 0,
        comentarios: [],
        meGusta: false,
        guardada: false,
        abierta: false,
      },
      ...lista,
    ]);
    this.borrador.set('');
    this.redactando.set(false);
    this.volverAlRedactor();
    this.avisos.exito('Publicación compartida en la vista previa de la comunidad.');
  }

  private cuadro = 0;
  /** Parallax suave del encabezado: guarda la posición del puntero como variables CSS (solo transform). */
  moverHeroe(evento: PointerEvent, el: HTMLElement): void {
    if (evento.pointerType !== 'mouse') return;
    cancelAnimationFrame(this.cuadro);
    this.cuadro = requestAnimationFrame(() => {
      const r = el.getBoundingClientRect();
      el.style.setProperty('--mx', String(((evento.clientX - r.left) / r.width - 0.5) * 2));
      el.style.setProperty('--my', String(((evento.clientY - r.top) / r.height - 0.5) * 2));
    });
  }
  soltarHeroe(el: HTMLElement): void {
    el.style.setProperty('--mx', '0');
    el.style.setProperty('--my', '0');
  }

  ngOnInit(): void {
    firstValueFrom(this.http.get<Resumen>('/api/overview'))
      .then((r) => this.resumen.set(r))
      .catch(() => null);
    if (this.session.puede('referidos'))
      firstValueFrom(
        this.http.get<{ items: CampaniaVigente[] }>('/api/campanias/vigentes'),
      )
        .then((r) => this.campanias.set(r.items))
        .catch(() => null);
  }

  private cambiar(id: number, cambio: (p: Publicacion) => Publicacion): void {
    this.publicaciones.update((lista) => lista.map((p) => (p.id === id ? cambio(p) : p)));
  }
  alternarLike(id: number): void {
    this.cambiar(id, (p) => ({
      ...p,
      meGusta: !p.meGusta,
      likes: p.likes + (p.meGusta ? -1 : 1),
    }));
  }
  alternarComentarios(id: number): void {
    this.cambiar(id, (p) => ({ ...p, abierta: !p.abierta }));
  }
  guardar(id: number): void {
    this.cambiar(id, (p) => ({ ...p, guardada: !p.guardada }));
  }
  async comentar(id: number, campo: HTMLInputElement): Promise<void> {
    const escrito = campo.value.trim().slice(0, this.maximoComentario);
    if (!escrito || this.revisando() !== null) return;
    this.revisando.set(id);
    const texto = await this.aprobado('comentario', escrito);
    this.revisando.set(null);
    if (!texto) {
      campo.focus();
      return;
    }
    const autor = this.session.usuario()?.nombre.split(' ')[0] ?? 'Tú';
    this.cambiar(id, (p) => ({ ...p, comentarios: [...p.comentarios, { autor, texto }] }));
    campo.value = '';
  }
  async compartir(titulo: string): Promise<void> {
    try {
      await navigator.clipboard?.writeText(`${titulo} · ${location.origin}`);
      this.avisos.exito('Enlace copiado. ¡Compártelo con quien quieras!');
    } catch {
      this.avisos.error('No pudimos copiar el enlace en este navegador.');
    }
  }
}
