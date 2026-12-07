import { signal } from '@angular/core';
import { firstValueFrom, Observable } from 'rxjs';
import { leerError } from '../../core/http/api-error';
import { AvisoService } from '../../core/ui/aviso.service';

/** Fecha calendario de Ecuador continental (UTC−5) en formato AAAA-MM-DD. */
export const hoyEc = (dias = 0) =>
  new Date(Date.now() - 5 * 3_600_000 + dias * 86_400_000).toISOString().slice(0, 10);

/** Fecha y hora local de Ecuador para un input datetime-local (AAAA-MM-DDTHH:mm). */
export const ahoraLocal = (dias = 0) =>
  new Date(Date.now() - 5 * 3_600_000 + dias * 86_400_000).toISOString().slice(0, 16);

/** Convierte un datetime-local de Ecuador a ISO UTC y viceversa. */
export const localAIso = (valor: string) => new Date(valor + ':00-05:00').toISOString();
export const isoALocal = (iso: string) =>
  new Date(Date.parse(iso) - 5 * 3_600_000).toISOString().slice(0, 16);

/**
 * Estado de un formulario que valida el servidor (RNF-12): errores por campo con causa y
 * corrección (RF-49-2) y bandera de envío para no duplicar solicitudes.
 */
export class EnvioFormulario {
  readonly ocupado = signal(false);
  readonly campos = signal<Record<string, string>>({});
  readonly mensaje = signal('');

  constructor(private avisos: AvisoService) {}

  error = (campo: string) => this.campos()[campo] ?? null;

  limpiar(): void {
    this.campos.set({});
    this.mensaje.set('');
  }

  /** Ejecuta la petición; devuelve el resultado o null si falló (y muestra el error). */
  async enviar<T>(peticion: Observable<T>, exito?: string): Promise<T | null> {
    if (this.ocupado()) return null;
    this.ocupado.set(true);
    this.limpiar();
    try {
      const r = await firstValueFrom(peticion);
      if (exito) this.avisos.exito(exito);
      return r;
    } catch (e) {
      const err = leerError(e);
      this.campos.set(err.campos);
      this.mensaje.set(err.mensaje);
      this.avisos.error(err.mensaje);
      return null;
    } finally {
      this.ocupado.set(false);
    }
  }
}

/** «martes 9 de diciembre, 18:00» en hora de Ecuador. */
export const fechaLarga = (iso: string) =>
  new Date(iso).toLocaleString('es-EC', {
    timeZone: 'America/Guayaquil',
    weekday: 'long',
    day: 'numeric',
    month: 'long',
    hour: '2-digit',
    minute: '2-digit',
  });

/** «50 min» o «1 h 15 min». */
export const duracion = (minutos: number) => {
  const h = Math.floor(minutos / 60);
  const m = minutos % 60;
  return h ? `${h} h${m ? ' ' + m + ' min' : ''}` : `${m} min`;
};

/** «4,7» con coma decimal (es-EC). */
export const decimal = (valor: number) => valor.toLocaleString('es-EC', { minimumFractionDigits: 1, maximumFractionDigits: 1 });

/** Mueve el foco a un elemento cuando Angular ya lo pintó (WCAG 2.4.3). */
export const enfocar = (id: string, desplazar = true) =>
  setTimeout(() => {
    const el = document.getElementById(id);
    if (!el) return;
    el.focus({ preventScroll: !desplazar });
    if (desplazar) el.scrollIntoView({ block: 'start', behavior: 'auto' });
  });

/** Al volver a un listado, devuelve el foco al enlace que abrió el detalle. */
const CLAVE_FOCO = 'suma:aprende:foco';
export const recordarOrigen = (id: string) => sessionStorage.setItem(CLAVE_FOCO, id);
export const devolverFoco = () => {
  const id = sessionStorage.getItem(CLAVE_FOCO);
  if (!id) return;
  sessionStorage.removeItem(CLAVE_FOCO);
  enfocar(id, false);
  setTimeout(() => document.getElementById(id)?.scrollIntoView({ block: 'center' }));
};

/** Agrupa por mes en hora de Ecuador, del más cercano al más lejano. */
export function porMes<T extends { fecha: string }>(items: T[]): { nombre: string; talleres: T[] }[] {
  const grupos = new Map<string, T[]>();
  for (const item of [...items].sort((a, b) => Date.parse(a.fecha) - Date.parse(b.fecha))) {
    const mes = new Date(item.fecha).toLocaleDateString('es-EC', {
      timeZone: 'America/Guayaquil',
      month: 'long',
      year: 'numeric',
    });
    const nombre = mes[0].toUpperCase() + mes.slice(1);
    grupos.set(nombre, [...(grupos.get(nombre) ?? []), item]);
  }
  return [...grupos].map(([nombre, talleres]) => ({ nombre, talleres }));
}
