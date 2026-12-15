import { DatePipe, DecimalPipe } from '@angular/common';
import { HttpClient } from '@angular/common/http';
import { Component, OnInit, computed, inject, signal } from '@angular/core';
import { RouterLink } from '@angular/router';
import { firstValueFrom } from 'rxjs';
import { SessionStore } from '../../core/auth/session.store';
import { PortadaGestor } from '../../core/models/domain';
import { diaMes } from '../comunidad/comunidad.api';
import { IconComponent } from '../../shared/icon/icon.component';

const ESTADOS: Record<string, { texto: string; clase: string }> = {
  ACTIVA: { texto: 'Publicado', clase: 'publicado' },
  PUBLICADO: { texto: 'Publicado', clase: 'publicado' },
  PUBLICADA: { texto: 'Publicado', clase: 'publicado' },
  BORRADOR: { texto: 'Borrador', clase: 'borrador' },
  OCULTA: { texto: 'Oculto', clase: 'programado' },
  INACTIVO: { texto: 'Inactivo', clase: 'programado' },
  INACTIVA: { texto: 'Inactivo', clase: 'programado' },
  CANCELADO: { texto: 'Cancelado', clase: 'programado' },
};

/** Inicio del gestor: sus contenidos y la participación, con datos de la plataforma. */
@Component({
  selector: 'app-gestor',
  imports: [DatePipe, DecimalPipe, RouterLink, IconComponent],
  templateUrl: './gestor.page.html',
  styleUrl: './gestor.page.css',
})
export class GestorPage implements OnInit {
  private readonly http = inject(HttpClient);
  private readonly session = inject(SessionStore);
  readonly nombre = computed(() => this.session.usuario()?.nombre.split(' ')[0] ?? '');
  readonly accesos = computed(() =>
    this.session
      .menu()
      .filter((item) =>
        ['aprende', 'juegos', 'publicaciones', 'retos', 'bienestar', 'oportunidades'].includes(item.id),
      ),
  );
  /** Un rol de gestión sin Publicaciones (p. ej. el asesor comercial) solo ve sus accesos. */
  readonly publica = computed(() => this.session.puede('publicaciones'));
  readonly datos = signal<PortadaGestor | null>(null);
  readonly error = signal(false);
  readonly estados: Record<string, { texto: string; clase: string } | undefined> = ESTADOS;
  readonly diaMes = diaMes;
  readonly iconos: Record<string, string> = { Publicación: 'post', Juego: 'game', Capacitación: 'book', Taller: 'lucide-calendario' };
  readonly indicadores = computed(() => {
    const d = this.datos();
    return [
      { icono: 'post', valor: d?.publicaciones, titulo: 'Publicaciones', detalle: 'Oficiales en el muro', tono: 'amarillo' },
      { icono: 'game', valor: d?.juegos, titulo: 'Juegos publicados', detalle: 'Además de la trivia', tono: 'azul' },
      {
        icono: 'book',
        valor: d && d.capacitaciones + d.talleres,
        titulo: 'Capacitaciones y talleres',
        detalle: d ? `${d.capacitaciones} capacitaciones · ${d.talleres} talleres próximos` : '',
        tono: 'claro',
      },
      { icono: 'clock', valor: d?.borradores, titulo: 'Borradores', detalle: 'Juegos y capacitaciones sin publicar', tono: 'crema' },
    ];
  });
  readonly totalSemana = computed(() => (this.datos()?.participacion ?? []).reduce((s, p) => s + p.total, 0));
  readonly grafico = computed(() => {
    const dias = this.datos()?.participacion ?? [];
    const tope = Math.max(1, ...dias.map((d) => d.total));
    const puntos = dias.map((d, i) => ({ x: 20 + (380 * i) / Math.max(1, dias.length - 1), y: 140 - (112 * d.total) / tope }));
    const trazo = puntos.map((p) => `${p.x} ${p.y}`).join(' L');
    return {
      puntos,
      linea: puntos.length ? 'M' + trazo : '',
      area: puntos.length ? `M${trazo} V140 H20 Z` : '',
      texto: dias.map((d) => `${this.diaCorto(d.dia)} ${d.total}`).join(', '),
    };
  });

  ngOnInit(): void {
    if (this.publica()) void this.cargar();
  }
  async cargar(): Promise<void> {
    this.error.set(false);
    try {
      this.datos.set(await firstValueFrom(this.http.get<PortadaGestor>('/api/gestion/portada')));
    } catch {
      this.error.set(true);
    }
  }
  diaCorto(dia: string): string {
    return new Date(dia + 'T12:00:00-05:00').toLocaleDateString('es-EC', { timeZone: 'America/Guayaquil', weekday: 'short' }).replace('.', '');
  }
}
