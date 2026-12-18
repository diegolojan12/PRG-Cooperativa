import { HttpErrorResponse } from '@angular/common/http';
import { Injectable } from '@angular/core';

const PREFIJO = 'suma:sin-conexion:';
const ULTIMO = PREFIJO + 'ultimo';
/** Una copia más vieja que esto ya no se muestra: la sesión del servidor tampoco duraría tanto. */
const VIGENCIA_MS = 30 * 86_400_000;

export interface Copia<T> {
  guardado: string;
  datos: T;
}

/**
 * El pedido no llegó al servidor: sin internet el navegador responde 0 y el service worker de la app
 * instalada responde 504. La API de SUMA nunca responde 504 por sí misma.
 */
export const sinRed = (error: unknown) => error instanceof HttpErrorResponse && (error.status === 0 || error.status === 504);

/**
 * Lo poco que SUMA guarda en el teléfono para usarlo sin conexión (la sesión y los talleres inscritos).
 * La clave lleva el id del usuario: en un teléfono compartido nadie ve la copia de otro.
 * Se borra al cerrar sesión, al vencer la sesión o al darse de baja.
 */
@Injectable({ providedIn: 'root' })
export class CopiaLocal {
  private get almacen(): Storage | null {
    try {
      return typeof localStorage === 'undefined' ? null : localStorage;
    } catch {
      return null; // navegación privada o almacenamiento bloqueado
    }
  }

  guardar<T>(usuarioId: number, clave: string, datos: T): void {
    try {
      this.almacen?.setItem(PREFIJO + usuarioId + ':' + clave, JSON.stringify({ guardado: new Date().toISOString(), datos }));
      this.almacen?.setItem(ULTIMO, String(usuarioId));
    } catch {
      /* sin espacio: se sigue sin copia */
    }
  }

  leer<T>(usuarioId: number, clave: string): Copia<T> | null {
    try {
      const copia = JSON.parse(this.almacen?.getItem(PREFIJO + usuarioId + ':' + clave) ?? 'null') as Copia<T> | null;
      return copia && Date.now() - Date.parse(copia.guardado) < VIGENCIA_MS ? copia : null;
    } catch {
      return null;
    }
  }

  /** Quién usó SUMA por última vez en este teléfono; sirve para abrir sin conexión. */
  ultimoUsuario(): number | null {
    const id = Number(this.almacen?.getItem(ULTIMO));
    return Number.isSafeInteger(id) && id > 0 ? id : null;
  }

  borrarTodo(): void {
    const almacen = this.almacen;
    if (!almacen) return;
    for (const clave of Object.keys(almacen)) if (clave.startsWith(PREFIJO)) almacen.removeItem(clave);
  }
}
