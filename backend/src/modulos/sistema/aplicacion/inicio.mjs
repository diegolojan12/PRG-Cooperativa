/** Resumen del panel, inicio del socio y contacto de ayuda. */
import { now } from '../../../comun/entrada.mjs';
import { publicUser } from '../../accesos/dominio/acceso.mjs';
import { Referido } from '../../referidos/dominio/referidos.mjs';

/**
 * @param {{ notificaciones: import('./puertos.mjs').RepositorioNotificaciones, parametros: import('./puertos.mjs').Parametros,
 *   puntos: import('./puertos.mjs').Puntos, referidos: import('./puertos.mjs').Referidos, demo: boolean }} puertos
 */
export function crearInicio({ notificaciones, parametros, puntos, referidos, demo }) {
  return {
    async resumen(usuario) {
      const propio = usuario.esAdmin ? null : usuario.id;
      const { total, mes, estados } = await referidos.resumen(now().slice(0, 7), propio);
      return {
        referidos: total,
        mes,
        estados: Object.fromEntries(Referido.estados.map((estado) => [estado, estados[estado] ?? 0])),
        puntos: await puntos.total(propio),
        bienvenida: (await parametros(['mensajeBienvenida'])).mensajeBienvenida,
        demo,
      };
    },
    /** HU-032 · RF-48 */
    async socio(usuario) {
      const s = await puntos.saldo(usuario.id);
      const { puntosAtencionPreferente } = await parametros(['puntosAtencionPreferente']);
      return {
        saldo: s.disponible,
        acumulado: s.acumulado,
        nivel: s.nivel.actual?.nombre ?? null,
        siguiente: s.nivel.siguiente?.nombre ?? null,
        faltan: s.nivel.faltan,
        progreso: s.nivel.progreso,
        sinLeer: (await notificaciones.conteos(usuario.id)).sinLeer,
        verificada: publicUser(usuario).cuentaVerificada,
        temporada: s.temporada,
        atencionPreferente: usuario.modulos.includes('productos') && s.acumulado >= Number(puntosAtencionPreferente ?? 300),
      };
    },
    ayuda: async () => ({ contacto: (await parametros(['contacto'])).contacto }),
  };
}
