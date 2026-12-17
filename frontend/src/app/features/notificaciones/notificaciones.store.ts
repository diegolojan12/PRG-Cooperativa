import { HttpClient } from '@angular/common/http';
import { DestroyRef, Injectable, computed, inject, signal } from '@angular/core';
import { firstValueFrom } from 'rxjs';
import { SessionStore } from '../../core/auth/session.store';
import { leerError } from '../../core/http/api-error';
import { EstadoCuenta, Notificacion, Pagina } from '../../core/models/domain';

type Bandeja = Pagina<Notificacion> & {
  sinLeer: number;
  cuentaEstado?: EstadoCuenta | null;
  cuentaVerificada?: boolean;
};
const VACIA: Bandeja = { items: [], total: 0, pagina: 1, porPagina: 20, sinLeer: 0 };

@Injectable({ providedIn: 'root' })
export class NotificacionesStore {
  private http = inject(HttpClient);
  private sesion = inject(SessionStore);
  private consulta = 0;
  readonly bandeja = signal(VACIA);
  readonly lista = computed(() => this.bandeja().items);
  readonly sinLeer = computed(() => this.bandeja().sinLeer);

  async cargar(pagina = this.bandeja().pagina): Promise<void> {
    const consulta = ++this.consulta;
    const bandeja = await firstValueFrom(
      this.http.get<Bandeja>('/api/v1/notificaciones/bandeja', { params: { pagina } }),
    );
    if (consulta !== this.consulta) return;
    this.bandeja.set(bandeja);
    if (bandeja.cuentaEstado !== undefined) {
      this.sesion.usuario.update((u) =>
        u && u.cuentaEstado !== bandeja.cuentaEstado
          ? { ...u, cuentaEstado: bandeja.cuentaEstado, cuentaVerificada: bandeja.cuentaVerificada }
          : u,
      );
    }
  }
  async marcarLeida(id: number): Promise<void> {
    await firstValueFrom(this.http.patch('/api/v1/notificaciones/' + id + '/leer', {}));
    await this.cargar();
  }
  async marcarLeidas(): Promise<void> {
    await firstValueFrom(this.http.patch('/api/v1/notificaciones/leer', {}));
    await this.cargar();
  }
  /**
   * HU-020 / RF-39: el servidor avisa por SSE cuando cambia la bandeja y solo entonces se consulta.
   * La conexión se cierra con la pestaña oculta. Cada minuto se consulta como respaldo, por si el
   * navegador no pudo conectarse. Nada de esto renueva la sesión.
   */
  escuchar(destruccion: DestroyRef): void {
    let fuente: EventSource | null = null;
    let espera: ReturnType<typeof setTimeout> | undefined;
    let disponible = true;
    let cargando = false;
    let pendiente = false;
    const cerrar = () => {
      fuente?.close();
      fuente = null;
      clearTimeout(espera);
      espera = undefined;
    };
    const actualizar = () => {
      if (!disponible || document.hidden) return;
      if (cargando) {
        pendiente = true;
        return;
      }
      cargando = true;
      void this.cargar()
        .catch((error: unknown) => {
          if (![401, 403].includes(leerError(error).status)) return;
          disponible = false;
          cerrar();
        })
        .finally(() => {
          cargando = false;
          if (!pendiente) return;
          pendiente = false;
          actualizar();
        });
    };
    const abrir = () => {
      if (!disponible || document.hidden) return;
      if (fuente && fuente.readyState !== EventSource.CLOSED) return;
      const nueva = new EventSource('/api/v1/notificaciones/eventos?ngsw-bypass=1');
      fuente = nueva;
      nueva.onopen = actualizar;
      nueva.onmessage = () => {
        // Un aviso para muchas personas no debe hacer que todas consulten en el mismo instante.
        espera ??= setTimeout(() => {
          espera = undefined;
          actualizar();
        }, Math.random() * 1_000);
      };
      nueva.onerror = () => {
        if (nueva.readyState === EventSource.CLOSED) actualizar();
      };
    };
    const alCambiarVisibilidad = () => (document.hidden ? cerrar() : abrir());
    abrir();
    const respaldo = setInterval(() => {
      abrir();
      actualizar();
    }, 60_000);
    document.addEventListener('visibilitychange', alCambiarVisibilidad);
    destruccion.onDestroy(() => {
      disponible = false;
      cerrar();
      clearInterval(respaldo);
      document.removeEventListener('visibilitychange', alCambiarVisibilidad);
      this.limpiar();
    });
  }
  limpiar(): void {
    this.consulta++;
    this.bandeja.set(VACIA);
  }
}
