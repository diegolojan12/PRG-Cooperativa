import { HttpClient } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';

export type Categoria = 'COMUNIDAD' | 'ANUNCIO' | 'PROGRAMA' | 'RETO';
export const ETIQUETA_CATEGORIA: Record<Categoria, string> = {
  COMUNIDAD: 'Comunidad',
  ANUNCIO: 'Anuncio',
  PROGRAMA: 'Programa',
  RETO: 'Reto',
};
export interface Publicacion {
  id: number;
  autor: string;
  oficial: boolean;
  categoria: Categoria;
  titulo: string;
  texto: string;
  imagenId: number | null;
  portada: string | null;
  enlace: string | null;
  enlaceTexto: string | null;
  fijada: boolean;
  fijadaHasta: string | null;
  creadoEn: string;
  editada: boolean;
  meGusta: boolean;
  reportada: boolean;
  mia: boolean;
  reacciones: number;
  comentarios: number;
}
export interface Comentario {
  id: number;
  autor: string;
  texto: string;
  creadoEn: string;
  mio: boolean;
  reportado: boolean;
}
export interface Muro {
  items: Publicacion[];
  total: number;
  pagina: number;
  porPagina: number;
  motivos: Record<string, string>;
  gestion: boolean;
  modera: boolean;
  categorias?: Record<string, string>;
  enlaces?: Record<string, string>;
}
export interface ContenidoReportado {
  tipo: 'publicacion' | 'comentario';
  id: number;
  texto: string;
  autor: string;
  estado: 'ACTIVA' | 'OCULTA';
  creadoEn: string;
  motivos: Record<string, number>;
  reportes: number;
}
export type AccionModeracion = 'OCULTAR' | 'RESTAURAR' | 'ELIMINAR';

/** Muro de la comunidad (HU-047 a HU-050). */
@Injectable({ providedIn: 'root' })
export class ComunidadApi {
  private http = inject(HttpClient);

  muro = (pagina: number, categoria: Categoria | null) =>
    this.http.get<Muro>('/api/v1/muro', { params: { pagina, ...(categoria ? { categoria } : {}) } });
  tendencias = () => this.http.get<Publicacion[]>('/api/v1/muro/tendencias');
  guardar = (datos: object, id?: number) =>
    id ? this.http.put<Publicacion>(`/api/v1/muro/${id}`, datos) : this.http.post<Publicacion>('/api/v1/muro', datos);
  eliminar = (id: number) => this.http.delete(`/api/v1/muro/${id}`);
  subirImagen = (archivo: File) =>
    this.http.post<{ id: number }>('/api/v1/muro/imagenes', archivo, { headers: { 'Content-Type': archivo.type || 'application/octet-stream' } });
  fijar = (id: number, dias: number) => this.http.put<Publicacion>(`/api/v1/muro/${id}/fijar`, { dias });
  reaccionar = (id: number, meGusta: boolean) =>
    this.http.put<{ meGusta: boolean; reacciones: number }>(`/api/v1/muro/${id}/reaccion`, { meGusta });
  comentarios = (id: number) => this.http.get<Comentario[]>(`/api/v1/muro/${id}/comentarios`);
  comentar = (id: number, texto: string) => this.http.post<Comentario>(`/api/v1/muro/${id}/comentarios`, { texto });
  eliminarComentario = (id: number) => this.http.delete(`/api/v1/muro/comentarios/${id}`);
  reportar = (tipo: 'publicacion' | 'comentario', id: number, motivo: string) =>
    this.http.post(tipo === 'comentario' ? `/api/v1/muro/comentarios/${id}/reportes` : `/api/v1/muro/${id}/reportes`, { motivo });
  moderacion = () => this.http.get<{ items: ContenidoReportado[]; motivos: Record<string, string> }>('/api/v1/moderacion');
  moderar = (c: ContenidoReportado, accion: AccionModeracion) => this.http.patch(`/api/v1/moderacion/${c.tipo}/${c.id}`, { accion });
}

/** «Ahora», «Hace 5 min», «Hace 3 h», «Hace 2 días» o la fecha. */
export function haceCuanto(iso: string, ahora = Date.now()): string {
  const min = Math.floor((ahora - Date.parse(iso)) / 60_000);
  if (min < 1) return 'Ahora';
  if (min < 60) return `Hace ${min} min`;
  const horas = Math.floor(min / 60);
  if (horas < 24) return `Hace ${horas} h`;
  const dias = Math.floor(horas / 24);
  if (dias < 7) return dias === 1 ? 'Ayer' : `Hace ${dias} días`;
  return new Date(iso).toLocaleDateString('es-EC', { timeZone: 'America/Guayaquil', day: '2-digit', month: 'short', year: 'numeric' });
}

/** «15 dic» en hora de Ecuador. */
export const diaMes = (iso: string) =>
  new Date(iso).toLocaleDateString('es-EC', { timeZone: 'America/Guayaquil', day: 'numeric', month: 'short' }).replace('.', '');

/** RF-26-2: JPG o PNG de hasta 2 MB. El servidor lo vuelve a revisar por el contenido. */
export function revisarImagen(archivo: File): string | null {
  if (!['image/jpeg', 'image/png'].includes(archivo.type)) return 'Usa una imagen JPG o PNG.';
  return archivo.size > 2 * 1024 * 1024 ? 'La imagen supera 2 MB. Elige una más liviana.' : null;
}
