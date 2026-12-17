import { signal } from '@angular/core';
import { firstValueFrom, Observable } from 'rxjs';
import { leerError } from '../core/http/api-error';
import { AvisoService } from '../core/ui/aviso.service';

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
