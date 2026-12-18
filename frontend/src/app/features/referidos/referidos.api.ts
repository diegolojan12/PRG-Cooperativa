import { HttpClient, HttpParams } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import {
  Asociables,
  CampaniaVigente,
  DatosReferido,
  EstadoReferido,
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

@Injectable({ providedIn: 'root' })
export class ReferidosApi {
  private http = inject(HttpClient);

  listar(f: FiltroReferidos) {
    return this.http.get<PaginaReferidos>('/api/referidos', {
      params: params(f),
    });
  }
  exportar(f: FiltroReferidos) {
    const filtros: Partial<FiltroReferidos> = { ...f };
    delete filtros.pagina;
    return this.http.get('/api/referidos/exportar', {
      params: params(filtros),
      responseType: 'blob',
    });
  }
  miCodigo() {
    return this.http.post<{ codigo: string; enlace: string; qr: string }>(
      '/api/referidos/mi-codigo',
      {},
    );
  }
  crear(datos: NuevoReferido) {
    return this.http.post<Referido>('/api/referidos', datos);
  }
  editar(id: number, datos: NuevoReferido) {
    return this.http.patch<{ ok: true }>(`/api/referidos/${id}`, datos);
  }
  /** HU-019 / RF-11-5: quien ya tenía cuenta acepta una invitación al iniciar sesión. */
  aceptarInvitacion(codigoReferido: string) {
    return this.http.post<{ asociado: true; socio: string; estado: EstadoReferido; causa: string | null }>(
      '/api/referidos/aceptar-invitacion',
      { codigoReferido },
    );
  }
  /** HU-011: datos que el socio cargó de su referido Pendiente sin cuenta. */
  obtener(id: number) {
    return this.http.get<DatosReferido>(`/api/referidos/${id}`);
  }
  /** HU-027 / RF-13-8: campañas activas de la provincia del usuario. */
  campaniasVigentes() {
    return this.http.get<{ provincia: string | null; items: CampaniaVigente[] }>(
      '/api/campanias/vigentes',
    );
  }
  darDeBaja(id: number, motivo: string) {
    return this.http.patch<{ ok: true }>(`/api/referidos/${id}/baja`, { motivo });
  }
  asociables() {
    return this.http.get<Asociables>('/api/referidos/asociables');
  }
  asociar(usuarioId: number, socioId: number) {
    return this.http.post<Referido>('/api/referidos/asociar', { usuarioId, socioId });
  }
}
