import { HttpClient } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { EstadoVerificaciones, PortadaGestor, Resumen, Tablero, VerificacionCooperativa } from '../../core/models/domain';

/** Portadas de cada rol, indicadores y verificación con la Cooperativa. */
@Injectable({ providedIn: 'root' })
export class ResumenApi {
  private http = inject(HttpClient);

  resumen = () => this.http.get<Resumen>('/api/v1/overview');
  indicadores = () => this.http.get<Tablero>('/api/v1/indicadores');
  portadaGestor = () => this.http.get<PortadaGestor>('/api/v1/gestion/portada');
  verificaciones = () => this.http.get<EstadoVerificaciones>('/api/v1/cooperativa/verificaciones');
  verificarAhora = () => this.http.post<VerificacionCooperativa>('/api/v1/cooperativa/verificaciones', {});
  correos = () => this.http.get<{ atrasados: number; reenviables: number }>('/api/v1/correos/estado');
  ayuda = () => this.http.get<{ contacto: string }>('/api/v1/ayuda');
}
