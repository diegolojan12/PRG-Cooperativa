import { HttpClient } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { PaginaPuntos } from '../../core/models/domain';

export interface Nivel {
  id?: number;
  nombre: string;
  umbral: number;
}
export interface Temporada {
  id: number;
  nombre: string;
  inicio: string;
  fin: string;
  ultimoDia: string;
  diasRestantes: number;
}
export interface InsigniaObtenida {
  id: number;
  nombre: string;
  descripcion: string;
  icono: string;
  fecha: string;
}
export interface ResumenPuntos {
  disponible: number;
  acumulado: number;
  nivel: { actual: Nivel | null; siguiente: Nivel | null; faltan: number; progreso: number };
  temporada: Temporada;
  insignias: InsigniaObtenida[];
}
export interface FilaRanking {
  posicion: number;
  nombre: string;
  puntos: number;
  nivel: string;
  yo: boolean;
}
export interface Inicio {
  saldo: number;
  acumulado: number;
  nivel: string | null;
  siguiente: string | null;
  faltan: number;
  progreso: number;
  sinLeer: number;
  verificada: boolean;
  temporada: Temporada;
  atencionPreferente: boolean;
}
export interface Reto {
  id: number;
  titulo: string;
  descripcion: string;
  actividad: string;
  actividadNombre?: string;
  meta: number;
  puntos: number;
  inicio: string;
  fin: string;
  estado: 'ACTIVO' | 'FINALIZADO';
  avance?: number;
  hechos?: number;
  cumplido?: boolean;
  diasRestantes?: number;
  cumplidos?: number;
}

/** Puntos, niveles, insignias y retos. */
@Injectable({ providedIn: 'root' })
export class PuntosApi {
  private http = inject(HttpClient);

  historial = (pagina: number) => this.http.get<PaginaPuntos>('/api/v1/puntos', { params: { pagina: String(pagina) } });
  resumenPuntos = () => this.http.get<ResumenPuntos>('/api/v1/puntos/resumen');
  ranking = () => this.http.get<{ temporada: string; items: FilaRanking[]; perfilPublico: boolean }>('/api/v1/ranking');
  inicio = () => this.http.get<Inicio>('/api/v1/inicio');
  niveles = () => this.http.get<Nivel[]>('/api/v1/niveles');
  guardarNiveles = (niveles: Nivel[]) => this.http.put<Nivel[]>('/api/v1/niveles', { niveles });
  insignias = () =>
    this.http.get<{ items: (InsigniaObtenida & { tipoLogro: string; meta: number; activa: boolean; otorgadas: number })[]; tipos: Record<string, string>; iconos: string[] }>('/api/v1/insignias');
  crearInsignia = (datos: object) => this.http.post('/api/v1/insignias', datos);
  activarInsignia = (id: number, activa: boolean) => this.http.patch(`/api/v1/insignias/${id}`, { activa });
  ajustarPuntos = (usuarioId: number, cantidad: number, motivo: string) =>
    this.http.post<{ anterior: number; nuevo: number }>(`/api/v1/usuarios/${usuarioId}/ajuste-puntos`, { cantidad, motivo });
  retos = () => this.http.get<{ gestion: boolean; items: Reto[]; actividades?: Record<string, string> }>('/api/v1/retos');
  guardarReto = (datos: object, id?: number) => (id ? this.http.put<Reto>(`/api/v1/retos/${id}`, datos) : this.http.post<Reto>('/api/v1/retos', datos));
  finalizarReto = (id: number) => this.http.patch<Reto>(`/api/v1/retos/${id}/finalizar`, {});
}
