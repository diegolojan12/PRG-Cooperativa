import { HttpClient, HttpParams } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import {
  Asociables,
  CampaniaVigente,
  DatosReferido,
  EstadoReferido,
  EtapaReferido,
  NuevoReferido,
  PaginaReferidos,
  Referido,
} from '../../core/models/domain';

export interface FiltroReferidos {
  pagina: number;
  estado?: EstadoReferido | '';
  desde?: string;
  hasta?: string;
  buscar?: string;
  campania?: string;
  provincia?: string;
}

const params = (f: Partial<FiltroReferidos>) => {
  let result = new HttpParams();
  for (const [clave, valor] of Object.entries(f))
    if (valor !== undefined && valor !== null && valor !== '')
      result = result.set(clave, String(valor));
  return result;
};

export interface MiInvitacion {
  /** null: se registró sin invitación y aún no tiene cuenta de ahorro. */
  socio: string | null;
  estado: EstadoReferido;
  causa: string | null;
  progreso: EtapaReferido[];
}
export type EstadoApertura = 'RECIBIDA' | 'EN_VERIFICACION' | 'APROBADA' | 'RECHAZADA';
export interface OpcionesApertura {
  agencias: string[];
  productos: Record<string, string[]>;
  esperaSegundos: number;
}
export interface SolicitudApertura {
  id: string;
  estado: EstadoApertura;
  nombre: string;
  agencia: string;
  producto: string;
  productoAhorro: string;
  creadaEn: string;
  verificacionEn: string;
  aprobarEn: string;
  resueltaEn: string | null;
  segundosRestantes: number;
  numeroCuenta: string | null;
  motivo: string | null;
}

@Injectable({ providedIn: 'root' })
export class ReferidosApi {
  private http = inject(HttpClient);

  listar(f: FiltroReferidos) {
    return this.http.get<PaginaReferidos>('/api/v1/referidos', {
      params: params(f),
    });
  }
  exportar(f: FiltroReferidos) {
    const filtros: Partial<FiltroReferidos> = { ...f };
    delete filtros.pagina;
    return this.http.get('/api/v1/referidos/exportar', {
      params: params(filtros),
      responseType: 'blob',
    });
  }
  miCodigo() {
    return this.http.post<{ codigo: string; enlace: string; qr: string }>(
      '/api/v1/referidos/mi-codigo',
      {},
    );
  }
  crear(datos: NuevoReferido) {
    return this.http.post<Referido>('/api/v1/referidos', datos);
  }
  editar(id: number, datos: NuevoReferido) {
    return this.http.patch<{ ok: true }>(`/api/v1/referidos/${id}`, datos);
  }
  /** HU-019 / RF-11-5: quien ya tenía cuenta acepta una invitación al iniciar sesión. */
  aceptarInvitacion(codigoReferido: string) {
    return this.http.post<{ asociado: true; socio: string; estado: EstadoReferido; causa: string | null }>(
      '/api/v1/referidos/aceptar-invitacion',
      { codigoReferido },
    );
  }
  /** HU-011: datos que el socio cargó de su referido Pendiente sin cuenta. */
  obtener(id: number) {
    return this.http.get<DatosReferido>(`/api/v1/referidos/${id}`);
  }
  /** HU-027 / RF-13-8: campañas activas de la provincia del usuario. */
  campaniasVigentes() {
    return this.http.get<{ provincia: string | null; items: CampaniaVigente[] }>(
      '/api/v1/campanias/vigentes',
    );
  }
  darDeBaja(id: number, motivo: string) {
    return this.http.patch<{ ok: true }>(`/api/v1/referidos/${id}/baja`, { motivo });
  }
  asociables() {
    return this.http.get<Asociables>('/api/v1/referidos/asociables');
  }
  asociar(usuarioId: number, socioId: number) {
    return this.http.post<Referido>('/api/v1/referidos/asociar', { usuarioId, socioId });
  }
  /** Camino de la persona referida hasta ser socia. */
  miInvitacion() {
    return this.http.get<MiInvitacion | null>('/api/v1/mi-invitacion');
  }
  /* ---------- Simulador del formulario de apertura de la Cooperativa ---------- */
  opcionesApertura() {
    return this.http.get<OpcionesApertura>('/api/v1/apertura/opciones');
  }
  solicitarApertura(datos: object) {
    return this.http.post<SolicitudApertura>('/api/v1/apertura/solicitudes', datos);
  }
  solicitudApertura(id: string) {
    return this.http.get<SolicitudApertura>('/api/v1/apertura/solicitudes/' + id);
  }
}
