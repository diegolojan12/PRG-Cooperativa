import { Injectable, inject } from '@angular/core';
import { firstValueFrom } from 'rxjs';
import { SessionStore } from '../../core/auth/session.store';
import { Copia, CopiaLocal } from '../../core/sin-conexion/copia-local';
import { AprendizajeApi, Taller } from './aprendizaje.api';

export type TallerGuardado = Pick<Taller, 'id' | 'titulo' | 'fecha' | 'duracionMin' | 'lugar' | 'enlace' | 'modalidad' | 'facilitador'>;

/**
 * Los talleres en los que la persona se inscribió quedan en su teléfono para ver fecha, hora y lugar sin internet.
 * Se guardan al abrir SUMA con conexión, aunque nunca haya entrado a Talleres. El resto necesita internet.
 */
@Injectable({ providedIn: 'root' })
export class TalleresSinConexion {
  private api = inject(AprendizajeApi);
  private copia = inject(CopiaLocal);
  private session = inject(SessionStore);

  guardar(talleres: Taller[]): void {
    const usuario = this.session.usuario();
    if (!usuario) return;
    const vigentes = talleres
      .filter((t) => t.miEstado === 'INSCRITO' && t.estado === 'PUBLICADO' && Date.parse(t.fecha) + t.duracionMin * 60_000 > Date.now())
      .map(({ id, titulo, fecha, duracionMin, lugar, enlace, modalidad, facilitador }): TallerGuardado => ({
        id, titulo, fecha, duracionMin, lugar, enlace, modalidad, facilitador,
      }));
    this.copia.guardar(usuario.id, 'talleres', vigentes);
  }

  leer(): Copia<TallerGuardado[]> | null {
    const usuario = this.session.usuario();
    return usuario ? this.copia.leer<TallerGuardado[]>(usuario.id, 'talleres') : null;
  }

  /** En segundo plano y sin avisar si falla: es solo una copia de respaldo. */
  async actualizar(): Promise<void> {
    if (this.session.sinConexion() || !this.session.puede('aprende')) return;
    try {
      const r = await firstValueFrom(this.api.talleres());
      if (!r.gestion) this.guardar(r.items);
    } catch {
      /* se intenta de nuevo la próxima vez que se abra SUMA */
    }
  }
}
