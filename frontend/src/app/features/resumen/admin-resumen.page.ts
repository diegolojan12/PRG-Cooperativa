import { DatePipe, DecimalPipe } from '@angular/common';
import { HttpClient } from '@angular/common/http';
import { Component, OnInit, computed, inject, signal } from '@angular/core';
import { RouterLink } from '@angular/router';
import { firstValueFrom } from 'rxjs';
import { SessionStore } from '../../core/auth/session.store';
import { Tablero } from '../../core/models/domain';
import { diaMes, haceCuanto } from '../comunidad/comunidad.api';
import { IconComponent } from '../../shared/icon/icon.component';

/** Portada de administración: indicadores, actividad y pendientes reales (GET /api/indicadores). */
@Component({
  selector: 'app-admin-resumen',
  imports: [RouterLink, IconComponent, DatePipe, DecimalPipe],
  templateUrl: './admin-resumen.page.html',
  styleUrl: './admin-resumen.page.css',
})
export class AdminResumenPage implements OnInit {
  private readonly http = inject(HttpClient);
  protected readonly session = inject(SessionStore);
  protected readonly nombre = computed(() => this.session.usuario()?.nombre.trim().split(/\s+/)[0]);
  protected readonly tablero = signal<Tablero | null>(null);
  protected readonly cargando = signal(true);
  protected readonly error = signal(false);
  protected readonly hace = haceCuanto;
  protected readonly diaMes = diaMes;
  protected readonly tarjetas = computed(() => {
    const t = this.tablero();
    return [
      { icono: 'usuarios', etiqueta: 'Usuarios registrados', valor: t?.usuariosRegistrados, tono: 'amarillo' },
      { icono: 'referidos', etiqueta: 'Referidos exitosos', valor: t?.estados.EXITOSO, tono: 'marino' },
      { icono: 'campania', etiqueta: 'Campañas activas', valor: t?.portada.campaniasActivas, tono: 'azul' },
      { icono: 'capas', etiqueta: 'Contenidos publicados', valor: t?.portada.contenidosPublicados, tono: 'blanco' },
    ];
  });

  ngOnInit(): void {
    void this.cargarIndicadores();
  }

  protected async cargarIndicadores(): Promise<void> {
    this.cargando.set(true);
    this.error.set(false);
    try {
      this.tablero.set(await firstValueFrom(this.http.get<Tablero>('/api/indicadores')));
    } catch {
      this.error.set(true);
    } finally {
      this.cargando.set(false);
    }
  }
  protected readonly pendientes = computed(() => {
    const t = this.tablero();
    return [
      { icono: 'post', texto: 'Contenido por moderar', cantidad: t?.portada.pendientes.moderar ?? 0, modulo: 'publicaciones' },
      { icono: 'gift', texto: 'Canjes por entregar', cantidad: t?.portada.pendientes.canjes ?? 0, modulo: 'recompensas' },
      { icono: 'lucide-telefono', texto: 'Solicitudes de contacto nuevas', cantidad: t?.portada.pendientes.contactos ?? 0, modulo: 'oportunidades' },
      { icono: 'usuarios', texto: 'Validaciones en reintento', cantidad: t?.incidenciasTecnicas ?? 0, modulo: 'referidos' },
    ];
  });
  protected readonly serie = computed(() => this.tablero()?.portada.semanas ?? []);
  /** Tope del eje: el menor múltiplo de 5 que contiene todos los valores. */
  private readonly tope = computed(() => Math.max(5, Math.ceil(Math.max(0, ...this.serie().flatMap((f) => [f.referidos, f.activos])) / 5) * 5));
  protected readonly escala = computed(() => [5, 4, 3, 2, 1, 0].map((n) => (this.tope() / 5) * n));
  protected readonly trazos = computed(() => {
    const serie = this.serie();
    if (serie.length < 2) return [];
    return (['referidos', 'activos'] as const).map((campo) => {
      const puntos = serie.map((fila, i) => ({
        x: 5 + (90 * i) / (serie.length - 1),
        y: 100 - (100 * fila[campo]) / this.tope(),
      }));
      const borde = puntos.map(({ x, y }) => `${x}% ${y}%`).join(', ');
      const retorno = [...puntos]
        .reverse()
        .map(({ x, y }) => `${x}% ${y + 1.5}%`)
        .join(', ');
      return {
        campo,
        puntos,
        linea: `polygon(${borde}, ${retorno})`,
        area: `polygon(5% 100%, ${borde}, 95% 100%)`,
      };
    });
  });
}
