import { HttpClient } from '@angular/common/http';
import { Injectable, computed, inject, signal } from '@angular/core';
import { firstValueFrom } from 'rxjs';
import { Modulo, Rol, Usuario } from '../models/domain';
import { CopiaLocal, sinRed } from '../sin-conexion/copia-local';

/** Datos de contacto que no hacen falta para abrir SUMA sin conexión: no se guardan en el teléfono. */
const paraGuardar = (usuario: Usuario): Usuario => ({ ...usuario, celular: null, cedula: null, provincia: null });

/** Punto único del usuario autenticado (A4): menú, guards, 2FA e inactividad leen de aquí. */
@Injectable({ providedIn: 'root' })
export class SessionStore {
  private http = inject(HttpClient);
  private copia = inject(CopiaLocal);
  private pendiente: Promise<Usuario | null> | null = null;

  readonly usuario = signal<Usuario | null>(null);
  /** Sin internet se abre con la copia guardada; al volver la conexión se confirma con el servidor. */
  readonly sinConexion = signal(false);
  readonly autenticado = computed(() => this.usuario() !== null);
  readonly rol = computed<Rol | null>(() => this.usuario()?.rol ?? null);
  readonly esAdmin = computed(() => this.usuario()?.esAdmin ?? false);
  readonly interfaz = computed(() => this.usuario()?.interfaz ?? 'COMUNIDAD');
  readonly menu = computed(() => this.usuario()?.menu ?? []);

  constructor() {
    if (typeof window !== 'undefined') window.addEventListener('online', () => this.sinConexion() && void this.refrescar());
  }

  puede(modulo: Modulo): boolean {
    return this.usuario()?.modulos.includes(modulo) ?? false;
  }

  /** Carga el usuario una sola vez aunque varios guards lo pidan a la vez. */
  async cargar(): Promise<Usuario | null> {
    if (this.usuario()) return this.usuario();
    this.pendiente ??= firstValueFrom(this.http.get<Usuario>('/api/v1/auth/me'))
      .then((usuario) => this.confirmar(usuario))
      .catch((error: unknown) => this.sinServidor(error))
      .finally(() => (this.pendiente = null));
    return this.pendiente;
  }

  /** Vuelve a leer permisos tras cambiarlos en Roles, o al volver la conexión. */
  async refrescar(): Promise<Usuario | null> {
    try {
      return this.confirmar(await firstValueFrom(this.http.get<Usuario>('/api/v1/auth/me')));
    } catch (error) {
      return this.sinServidor(error);
    }
  }

  limpiar(): void {
    this.usuario.set(null);
    this.sinConexion.set(false);
    this.copia.borrarTodo();
  }

  private confirmar(usuario: Usuario): Usuario {
    this.usuario.set(usuario);
    this.sinConexion.set(false);
    this.copia.guardar(usuario.id, 'usuario', paraGuardar(usuario));
    return usuario;
  }

  /** Sin red se usa la copia del último usuario; si el servidor rechazó la sesión, no hay sesión. */
  private sinServidor(error: unknown): Usuario | null {
    const id = this.copia.ultimoUsuario();
    const guardado = sinRed(error) && id ? this.copia.leer<Usuario>(id, 'usuario') : null;
    if (guardado) {
      this.usuario.set(this.usuario() ?? guardado.datos);
      this.sinConexion.set(true);
      return this.usuario();
    }
    this.usuario.set(null);
    return null;
  }
}
