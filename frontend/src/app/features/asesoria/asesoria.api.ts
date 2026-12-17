import { HttpClient } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';

export interface Producto {
  clave: string;
  nombre: string;
  tipo: 'AHORRO' | 'INVERSION' | 'CREDITO';
  icono: string;
  resumen: string;
  condiciones: string;
}
export interface Solicitud {
  id: number;
  producto: string;
  productoNombre?: string;
  canal: string;
  horario: string;
  mensaje?: string;
  estado: string;
  creadoEn: string;
  actualizadoEn: string;
  nombre?: string;
  correo?: string;
  celular?: string;
  provincia?: string;
  asesorNombre?: string | null;
  notas?: { fecha: string; autor: string; estado: string; nota: string }[];
}
export interface Convenio {
  nombre: string;
  logo?: string | null;
  fondo?: string | null;
  categoria: string;
  beneficio: string;
  ciudad: string;
  vigente: boolean;
}

/** Productos, asesor comercial y marcas aliadas. */
@Injectable({ providedIn: 'root' })
export class AsesoriaApi {
  private http = inject(HttpClient);

  productos = () =>
    this.http.get<{ productos: Producto[]; solicitudes: Solicitud[]; canales: Record<string, string>; horarios: Record<string, string>; estados: Record<string, string>; atencionPreferente: boolean; umbralPreferente: number }>('/api/v1/productos');
  solicitarContacto = (datos: object) => this.http.post<{ id: number }>('/api/v1/productos/solicitudes', datos);
  oportunidades = (filtros: Record<string, string>) =>
    this.http.get<{ items: Solicitud[]; total: number; pagina: number; porPagina: number; conteos: Record<string, number>; estados: Record<string, string>; canales: Record<string, string>; horarios: Record<string, string>; productos: { clave: string; nombre: string }[] }>(
      '/api/v1/oportunidades', { params: filtros },
    );
  actualizarOportunidad = (id: number, estado: string, nota: string) => this.http.patch<Solicitud>(`/api/v1/oportunidades/${id}`, { estado, nota });
  convenios = () => this.http.get<Convenio[]>('/api/v1/convenios');
}
