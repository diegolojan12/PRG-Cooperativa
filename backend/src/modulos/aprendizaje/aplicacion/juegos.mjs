/** Juegos interactivos: Clasifica, Parejas y Simulador del mes. El equipo los crea; el socio juega y gana puntos una vez. */
import { fail, json, now } from '../../../comun/entrada.mjs';
import { TEMAS } from '../dominio/aprendizaje.mjs';
import { JUEGOS_INICIALES } from '../dominio/contenido-inicial.mjs';
import { ESTADOS_JUEGO, Juego, TIPOS_JUEGO } from '../dominio/juegos.mjs';

const ACCIONES = { PUBLICADO: 'Juego publicado', INACTIVO: 'Juego desactivado', BORRADOR: 'Juego en borrador' };
const conContenido = (fila) => fila && { ...fila, contenido: json(fila.contenido, {}) };

/**
 * @param {{ juegos: import('./puertos.mjs').RepositorioJuegos, transaccion: import('./puertos.mjs').Transaccion,
 *   registrar: import('./puertos.mjs').Registrar, parametros: import('./puertos.mjs').Parametros,
 *   acreditar: import('./puertos.mjs').Acreditar, personas: import('./puertos.mjs').Personas }} puertos
 */
export function crearJuegos({ juegos, transaccion, registrar, parametros, acreditar, personas }) {
  const cargar = async (id, tx) => conContenido((await juegos.porId(id, tx)) ?? fail('No se encontró el juego.', 404));
  const puntosPorJuego = async (tx) => Number((await parametros(['puntosJuego'], tx)).puntosJuego ?? 0);

  return {
    /** El equipo ve todos; el socio, los publicados con su mejor resultado. */
    async listar(usuario, gestion) {
      const puntos = await puntosPorJuego();
      if (gestion) return { gestion: true, items: await juegos.todos(), tipos: TIPOS_JUEGO, temas: TEMAS, puntos };
      const items = (await juegos.publicados(usuario.id)).map((x) => ({ ...x, mejor: x.mejor === null ? null : Math.round(Number(x.mejor) * 100) }));
      return { gestion: false, items, tipos: TIPOS_JUEGO, puntos };
    },
    async ver(usuario, gestion, id) {
      const j = await cargar(id);
      if (!gestion && j.estado !== 'PUBLICADO') fail('Este juego no está disponible.', 404);
      return { ...j, puntos: await puntosPorJuego(), ganado: gestion ? false : await juegos.yaGano(j.id, usuario.id) };
    },
    async crear(actor, entrada) {
      const j = Juego.validar(entrada);
      const generadoIA = entrada.generadoIA === true;
      const fila = await juegos.crear(j, { generadoIA, creadoPor: actor.usuario.id, fecha: now() });
      await registrar(actor, 'Juego creado', j.titulo, undefined, { objetivoId: fila.id, datos: { tipo: j.tipo, ia: generadoIA } });
      return conContenido(fila);
    },
    async editar(actor, id, entrada) {
      const actual = await cargar(id);
      const j = Juego.validar({ ...entrada, tipo: actual.tipo });
      const fila = await juegos.editar(actual.id, j, { generadoIA: entrada.generadoIA === true, fecha: now() });
      await registrar(actor, 'Juego editado', j.titulo, undefined, { objetivoId: actual.id });
      return conContenido(fila);
    },
    async cambiarEstado(actor, id, { estado, revisado }) {
      const j = await cargar(id);
      if (!ESTADOS_JUEGO.includes(estado)) fail('Elige un estado válido.');
      if (estado === 'PUBLICADO') Juego.validarPublicacion(j, revisado);
      const fila = await juegos.cambiarEstado(j.id, estado, now());
      await registrar(actor, ACCIONES[estado], j.titulo, undefined, { objetivoId: j.id });
      return conContenido(fila);
    },
    /** El servidor corrige la partida; los puntos se ganan una sola vez por juego, la primera vez que se completa. */
    jugar: (usuario, id, { respuestas, intentos }) =>
      transaccion(async (tx) => {
        await personas.bloquear(usuario.id, tx);
        const j = await cargar(id, tx);
        if (j.estado !== 'PUBLICADO') fail('Este juego no está disponible.', 404);
        const { aciertos, total } = Juego.corregir(j.tipo, j.contenido, respuestas, intentos);
        const yaGanado = await juegos.yaGano(j.id, usuario.id, tx);
        const puntos = yaGanado ? 0 : Juego.puntos(aciertos, total, await puntosPorJuego(tx));
        const partida = await juegos.registrarPartida({ juegoId: j.id, usuarioId: usuario.id, aciertos, total, puntos, fecha: now() }, tx);
        if (puntos > 0) await acreditar('JUEGO', j.id, usuario.id, tx, { importe: puntos, detalle: TIPOS_JUEGO[j.tipo] + ': ' + j.titulo });
        return { id: partida, aciertos, total, puntos, yaGanado };
      }),
    /** Juegos de partida: se agregan una sola vez (si el equipo los borra o edita, no vuelven). */
    async sembrar() {
      if (await juegos.sembrado('demoJuegosV1')) return;
      await transaccion(async (tx) => {
        for (const datos of JUEGOS_INICIALES) await juegos.crear(Juego.validar(datos), { generadoIA: false, creadoPor: null, fecha: now(), estado: 'PUBLICADO' }, tx);
        await juegos.marcarSembrado('demoJuegosV1', tx);
      });
    },
  };
}
