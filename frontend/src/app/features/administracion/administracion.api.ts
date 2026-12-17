import { HttpClient, HttpParams } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import {
  Actividad,
  Campania,
  Configuracion,
  DatosCampania,
  EstadoCampania,
  Modulo,
  ModuloCatalogo,
  OpcionRol,
  OpcionesActividad,
  Pagina,
  PaginaValidaciones,
  Rol,
  RolPermiso,
  Usuario,
} from '../../core/models/domain';

/** RF-47-4: estado de los términos y el aviso de privacidad publicados. */
export interface EstadoAviso {
  vigente: { version: string; terminos: string; privacidad: string } | null;
  historial: { version: string; vigente: boolean; publicadoEn: string | null }[];
  aceptaciones: number;
}

/** RNF-14: correos que no salieron. */
export interface EstadoCorreos {
  atrasados: number;
  fallidosHoy: number;
  reenviables: number;
  causa: string | null;
}

export interface FiltroActividad {
  pagina: number;
  desde?: string;
  hasta?: string;
  usuarioId?: number | '' | 'sistema';
  accion?: string;
}

const params = (f: object) => {
  let result = new HttpParams();
  for (const [clave, valor] of Object.entries(f))
    if (valor !== undefined && valor !== null && valor !== '')
      result = result.set(clave, String(valor));
  return result;
};

@Injectable({ providedIn: 'root' })
export class AdministracionApi {
  private http = inject(HttpClient);

  usuarios(pagina: number, buscar: string) {
    return this.http.get<Pagina<Usuario>>('/api/v1/usuarios', { params: params({ pagina, buscar }) });
  }
  crearUsuario(datos: { nombre: string; correo: string; rol: Rol }) {
    return this.http.post<Usuario & { devResetUrl?: string }>('/api/v1/usuarios', datos);
  }
  actualizarUsuario(id: number, datos: { rol: Rol; activo: boolean }) {
    return this.http.patch<{ ok: true }>(`/api/v1/usuarios/${id}`, datos);
  }
  /** RF-05-3: validaciones automáticas pendientes (solo consulta). */
  cuentasPendientes(pagina: number) {
    return this.http.get<PaginaValidaciones>('/api/v1/usuarios/cuentas-pendientes', {
      params: params({ pagina }),
    });
  }
  /* ---------- Campañas (HU-025, HU-026) ---------- */
  campanias(pagina: number, estado: EstadoCampania | '') {
    return this.http.get<Pagina<Campania>>('/api/v1/campanias', { params: params({ pagina, estado }) });
  }
  crearCampania(datos: DatosCampania) {
    return this.http.post<Campania>('/api/v1/campanias', datos);
  }
  editarCampania(id: number, datos: DatosCampania) {
    return this.http.put<Campania>(`/api/v1/campanias/${id}`, datos);
  }
  cambiarEstadoCampania(id: number, estado: EstadoCampania) {
    return this.http.patch<Campania>(`/api/v1/campanias/${id}/estado`, { estado });
  }
  roles() {
    return this.http.get<RolPermiso[]>('/api/v1/roles');
  }
  opcionesRol() {
    return this.http.get<OpcionRol[]>('/api/v1/roles/opciones');
  }
  modulos() {
    return this.http.get<ModuloCatalogo[]>('/api/v1/modulos');
  }
  crearRol(datos: {
    clave: string;
    nombre: string;
    descripcion: string;
    interfaz: string;
    requiereSegundoFactor: boolean;
  }) {
    return this.http.post<RolPermiso>('/api/v1/roles', datos);
  }
  eliminarRol(rol: Rol) {
    return this.http.delete<{ ok: true }>(`/api/v1/roles/${rol}`);
  }
  guardarRol(rol: Rol, modulos: Modulo[]) {
    return this.http.put<{ ok: true }>(`/api/v1/roles/${rol}`, { modulos });
  }
  configuracion() {
    return this.http.get<Configuracion>('/api/v1/configuracion');
  }
  guardarConfiguracion(datos: Configuracion) {
    return this.http.put<{ ok: true }>('/api/v1/configuracion', datos);
  }
  avisoPrivacidad() {
    return this.http.get<EstadoAviso>('/api/v1/configuracion/aviso');
  }
  publicarAviso(datos: { version: string; terminos: string; privacidad: string }) {
    return this.http.post<{ version: string }>('/api/v1/configuracion/aviso', datos);
  }
  estadoCorreos() {
    return this.http.get<EstadoCorreos>('/api/v1/correos/estado');
  }
  reenviarCorreos() {
    return this.http.post<{ reenviados: number }>('/api/v1/correos/reenviar', {});
  }
  actividad(f: FiltroActividad) {
    return this.http.get<Pagina<Actividad>>('/api/v1/actividad', { params: params(f) });
  }
  opcionesActividad() {
    return this.http.get<OpcionesActividad>('/api/v1/actividad/opciones');
  }
}
