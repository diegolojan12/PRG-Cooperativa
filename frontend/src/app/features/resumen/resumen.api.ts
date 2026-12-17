import { HttpClient } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { EstadoVerificaciones, PortadaGestor, Resumen, Tablero, VerificacionCooperativa } from '../../core/models/domain';

/** Portadas de cada rol, indicadores y verificación con la Cooperativa. */
@Injectable({ providedIn: 'root' })
export class ResumenApi {
  private http = inject(HttpClient);

  resumen = () => this.http.get<Resumen>('/api/overview');
  indicadores = () => this.http.get<Tablero>('/api/indicadores');
  portadaGestor = () => this.http.get<PortadaGestor>('/api/gestion/portada');
  verificaciones = () => this.http.get<EstadoVerificaciones>('/api/cooperativa/verificaciones');
  verificarAhora = () => this.http.post<VerificacionCooperativa>('/api/cooperativa/verificaciones', {});
  ayuda = () => this.http.get<{ contacto: string }>('/api/ayuda');
}
