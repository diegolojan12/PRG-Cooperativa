import { DatePipe, DecimalPipe, NgTemplateOutlet } from '@angular/common';
import { HttpClient } from '@angular/common/http';
import { Component, DestroyRef, OnInit, computed, inject, signal, viewChild } from '@angular/core';
import { RouterLink } from '@angular/router';
import { firstValueFrom } from 'rxjs';
import { SessionStore } from '../../core/auth/session.store';
import { CampaniaVigente, Resumen } from '../../core/models/domain';
import { GuayacanArbolComponent, etapaDeNivel } from '../sprint4/guayacan-arbol.component';
import { Inicio, Nivel, Sprint4Api, Taller } from '../sprint4/sprint4.api';
import { ContarDirective } from '../../shared/contador/contar.directive';
import { IconComponent } from '../../shared/icon/icon.component';
import { ComunidadApi, ETIQUETA_CATEGORIA, Publicacion, haceCuanto } from './comunidad.api';
import { MuroComponent } from './muro.component';
import { MiInvitacionEstadoComponent } from '../referidos/mi-invitacion-estado.component';

/**
 * Inicio de la comunidad (rol con experiencia COMUNIDAD): el muro (HU-047), las tendencias
 * y un resumen del socio: progreso, campañas vigentes y próximos talleres.
 */
@Component({
  selector: 'app-feed-page',
  imports: [RouterLink, NgTemplateOutlet, IconComponent, DatePipe, DecimalPipe, ContarDirective, MiInvitacionEstadoComponent, GuayacanArbolComponent, MuroComponent],
  templateUrl: './feed.page.html',
})
export class FeedPage implements OnInit {
  private http = inject(HttpClient);
  private comunidad = inject(ComunidadApi);
  protected session = inject(SessionStore);
  /** Hasta 1100 px la columna derecha baja al final: su resumen se muestra arriba, plegable. */
  private consultaCompacta = matchMedia('(max-width: 1100px)');
  readonly compacto = signal(this.consultaCompacta.matches);
  private destroyRef = inject(DestroyRef);
  private alCambiarAncho = (e: MediaQueryListEvent) => this.compacto.set(e.matches);

  readonly nombre = computed(() => this.session.usuario()?.nombre.split(' ')[0] ?? '');
  readonly resumen = signal<Resumen | null>(null);
  readonly campanias = signal<CampaniaVigente[]>([]);
  readonly muro = viewChild(MuroComponent);
  /** Publicaciones oficiales con más interacción de los últimos 30 días. */
  readonly tendencias = signal<Publicacion[]>([]);
  readonly etiquetas = ETIQUETA_CATEGORIA;
  readonly hace = haceCuanto;
  readonly veMuro = this.session.puede('comunidad');
  async cargarTendencias(): Promise<void> {
    if (!this.veMuro) return;
    this.tendencias.set(await firstValueFrom(this.comunidad.tendencias()).catch(() => this.tendencias()));
  }
  private sprint4 = inject(Sprint4Api);
  readonly inicio = signal<Inicio | null>(null);
  private readonly niveles = signal<Nivel[]>([]);
  /** Etapa del guayacán según el nivel del socio (la misma ilustración de Mis puntos). */
  readonly etapa = computed(() => {
    const orden = [...this.niveles()].sort((a, b) => a.umbral - b.umbral);
    const indice = orden.findIndex((n) => n.nombre === this.inicio()?.nivel);
    return indice < 0 ? 0 : etapaDeNivel(indice, orden.length);
  });
  readonly talleres = signal<Taller[]>([]);
  mes = (iso: string) =>
    new Date(iso).toLocaleDateString('es-EC', { timeZone: 'America/Guayaquil', month: 'short' }).replace('.', '');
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
    this.consultaCompacta.addEventListener('change', this.alCambiarAncho);
    this.destroyRef.onDestroy(() => this.consultaCompacta.removeEventListener('change', this.alCambiarAncho));
    void this.cargarTendencias();
    firstValueFrom(this.http.get<Resumen>('/api/overview'))
      .then((r) => this.resumen.set(r))
      .catch(() => null);
    if (this.session.puede('referidos'))
      firstValueFrom(
        this.http.get<{ items: CampaniaVigente[] }>('/api/campanias/vigentes'),
      )
        .then((r) => this.campanias.set(r.items))
        .catch(() => null);
    firstValueFrom(this.sprint4.niveles())
      .then((n) => this.niveles.set(n))
      .catch(() => null);
    firstValueFrom(this.sprint4.inicio())
      .then((r) => this.inicio.set(r))
      .catch(() => null);
    if (this.session.puede('aprende'))
      firstValueFrom(this.sprint4.talleres())
        .then((r) => this.talleres.set(r.items.filter((t) => t.estado === 'PUBLICADO' && Date.parse(t.fecha) > Date.now()).slice(0, 3)))
        .catch(() => null);
  }
}
