import { HttpClient } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';

export type EstadoCanje = 'PENDIENTE' | 'LISTO' | 'ENTREGADO';
export interface Premio {
  id: number;
  nombre: string;
  descripcion: string;
  costo: number;
  stock: number;
  imagenId: number | null;
  /** Vista del socio. */
  favorito?: boolean;
  faltan?: number;
  /** Vista de gestión. */
  activo?: boolean;
  canjes?: number;
}
export interface Meta {
  id: number;
  nombre: string;
  costo: number;
  faltan: number;
  progreso: number;
}
export interface Catalogo {
  gestion: boolean;
  items: Premio[];
  saldo?: number;
  temporada?: { nombre: string; diasRestantes: number };
  puedeCanjear?: boolean;
  meta?: Meta | null;
  estados: Record<EstadoCanje, string>;
}
export interface Canje {
  id: number;
  codigo: string;
  premio: string;
  costo: number;
  estado: EstadoCanje;
  creadoEn: string;
  socio?: string;
}
export interface PaginaCanjes {
  items: Canje[];
  total: number;
  pagina: number;
  porPagina: number;
  estados: Record<EstadoCanje, string>;
}
/** RF-33-4: cada estado solo avanza al siguiente. */
export const SIGUIENTE: Record<EstadoCanje, EstadoCanje | null> = { PENDIENTE: 'LISTO', LISTO: 'ENTREGADO', ENTREGADO: null };
export const TONO_CANJE: Record<EstadoCanje, string> = { PENDIENTE: 'alerta', LISTO: 'marca', ENTREGADO: 'ok' };

/** Catálogo de premios y canjes (HU-044 a HU-046, HU-058). */
@Injectable({ providedIn: 'root' })
export class RecompensasApi {
  private http = inject(HttpClient);

  catalogo = () => this.http.get<Catalogo>('/api/recompensas');
  guardar = (datos: object, id?: number) =>
    id ? this.http.put<Premio>(`/api/premios/${id}`, datos) : this.http.post<Premio>('/api/premios', datos);
  activar = (id: number, activo: boolean) => this.http.patch<Premio>(`/api/premios/${id}/estado`, { activo });
  canjear = (id: number) => this.http.post<Canje>(`/api/premios/${id}/canje`, {});
  misCanjes = () => this.http.get<{ items: Canje[] }>('/api/canjes/mios');
  canjes = (filtros: Record<string, string | number>) => this.http.get<PaginaCanjes>('/api/canjes', { params: filtros });
  avanzar = (id: number, estado: EstadoCanje) => this.http.patch<Canje>(`/api/canjes/${id}`, { estado });
  favorito = (id: number, favorito: boolean) => this.http.put<{ favorito: boolean }>(`/api/premios/${id}/favorito`, { favorito });
  meta = (premioId: number | null) => this.http.put<{ meta: Meta | null }>('/api/recompensas/meta', { premioId });
}
