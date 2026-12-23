/** Campañas de referidos (HU-025 a HU-027 · RF-13). */
import { hoyEcuador } from '../../../comun/dominio/calendario.mjs';
import { fail, now, text } from '../../../comun/entrada.mjs';
import { Campania } from '../dominio/campanias.mjs';

const POR_PAGINA = 20;

/**
 * @param {{ campanias: import('./puertos.mjs').RepositorioCampanias, transaccion: import('./puertos.mjs').Transaccion,
 *   registrar: import('./puertos.mjs').Registrar, auditar: import('./puertos.mjs').Auditar }} puertos
 */
export function crearCampanias({ campanias, transaccion, registrar, auditar }) {
  /** @returns {import('./puertos.mjs').DatosCampania} datos ya revisados: `validar` falla si falta alguno */
  const validar = (entrada) => /** @type {any} */ (Campania.validar(entrada, text));
  const reservar = async (id, tx) => (await campanias.reservar(id, tx)) ?? fail('No se encontró la campaña.', 404);
  /** RF-13-7: ninguna otra campaña Activa comparte provincia en fechas superpuestas. */
  async function exigirSinSuperposicion(campania, tx) {
    const choque = (await campanias.otrasActivas(campania.id, tx)).find((otra) => campania.superponeCon(otra));
    if (!choque) return;
    const comunes = campania.provincias.filter((p) => choque.provincias.includes(p));
    fail(`Se superpone con la campaña activa «${choque.titulo}» en ${comunes.join(', ')}.`, 409, {
      provincias: 'Quita esas provincias o cambia las fechas para no superponerse con otra campaña activa.',
    });
  }
  return {
    async listar(estado, pagina) {
      if (estado && !Campania.ESTADOS.includes(estado)) fail('Estado no válido.');
      const { items, total } = await campanias.listar(estado || null, POR_PAGINA, (pagina - 1) * POR_PAGINA);
      return { items, total, pagina, porPagina: POR_PAGINA };
    },
    /** Se crea en Borrador; la superposición se revisa al activarla (RF-13-7). */
    async crear(actor, entrada) {
      const datos = validar(entrada);
      return transaccion(async (tx) => {
        const creada = await campanias.crear(datos, actor.usuario.id, now(), tx);
        await registrar(actor, 'Campaña creada', datos.titulo, tx, { objetivoId: creada.id, datos: { nuevo: datos } });
        return creada;
      });
    },
    async actualizar(actor, id, entrada) {
      const datos = validar(entrada);
      return transaccion(async (tx) => {
        const campania = await reservar(id, tx);
        campania.exigirEditable();
        const anterior = { ...campania, estado: undefined };
        Object.assign(campania, datos);
        if (campania.estado === 'ACTIVA') {
          if (campania.fin < hoyEcuador()) fail('La fecha de fin de una campaña activa no puede ser anterior a hoy.', 400, { fin: 'Elige hoy o una fecha posterior.' });
          await exigirSinSuperposicion(campania, tx);
        }
        await campanias.guardarDatos(campania.id, datos, now(), tx);
        await registrar(actor, 'Campaña actualizada', datos.titulo, tx, { objetivoId: campania.id, datos: { anterior, nuevo: datos } });
        return campania;
      });
    },
    /** RF-13-5 / RF-37: al activarse por primera vez avisa a las provincias de la campaña. */
    cambiarEstado: (actor, id, nuevo) =>
      transaccion(async (tx) => {
        const campania = await reservar(id, tx);
        const anterior = campania.estado;
        const fecha = now();
        const { primeraActivacion } = campania.cambiarEstado(nuevo, fecha, hoyEcuador());
        if (nuevo === 'ACTIVA') await exigirSinSuperposicion(campania, tx);
        await campanias.guardarEstado(campania, fecha, tx);
        const avisados = primeraActivacion
          ? await campanias.avisar(
              campania,
              'Nueva campaña: ' + campania.titulo,
              `Hasta el ${campania.fin}, por cada referido aprobado ganas ${campania.puntosSocio} puntos y tu referido ${campania.puntosReferido}.`,
              fecha, tx,
            )
          : 0;
        await registrar(actor, 'Estado de campaña', `${campania.titulo}: ${Campania.ETIQUETAS[anterior]} → ${Campania.ETIQUETAS[campania.estado]}`, tx, {
          objetivoId: campania.id,
          datos: { anterior, nuevo: campania.estado, avisados },
        });
        return { ...campania, avisados };
      }),
    /** RF-13-8 / HU-027: campañas activas y vigentes de la provincia del socio. */
    async vigentes(provincia) {
      if (!provincia) return { provincia: null, items: [] };
      return { provincia, items: (await campanias.vigentes(provincia, hoyEcuador())).map((c) => c.vistaSocio()) };
    },
    /** RF-12-2 / RF-13-5: solo una campaña Activa y vigente en la provincia del socio cambia los puntos. */
    async vigenteEn(provincia, ahora = new Date(), tx = undefined) {
      return provincia ? (await campanias.vigentes(provincia, hoyEcuador(ahora), tx))[0] ?? null : null;
    },
    /** RF-13-6: al pasar su fecha de fin, la campaña se finaliza sola y deja de bonificar. */
    async finalizarVencidas(ahora = new Date()) {
      const filas = await campanias.finalizarVencidas(hoyEcuador(ahora), ahora.toISOString());
      for (const { id, titulo } of filas)
        await auditar('Estado de campaña', titulo + ': finalizada por fecha de fin', undefined, {
          objetivoId: id, datos: { nuevo: 'FINALIZADA', origen: 'vigencia' },
        });
      return filas.length;
    },
  };
}
