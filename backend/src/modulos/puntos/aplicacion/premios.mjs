/**
 * Recompensas: catálogo, canje, entrega, favoritos y meta (HU-044 a HU-046, HU-058).
 * El saldo es el de la campaña de premios vigente (HU-064); un canje no baja el nivel (RF-16-1).
 */
import { fail, now, text } from '../../../comun/entrada.mjs';
import { Canje, ESTADOS_CANJE, FAVORITOS_MAX, PREMIOS_DEMO, Premio, faltantes } from '../dominio/recompensas.mjs';

const POR_PAGINA = 50;
const SIN_PREMIO = 'No se encontró el premio.';

/**
 * @param {{ premios: import('./puertos.mjs').RepositorioPremios, movimientos: import('./puertos.mjs').Movimientos,
 *   transaccion: import('./puertos.mjs').Transaccion, registrar: import('./puertos.mjs').Registrar,
 *   notificar: import('./puertos.mjs').Notificar, personas: import('./puertos.mjs').Personas, saldo: Function,
 *   imagenPropia: (id: unknown, usuarioId: number) => Promise<number|null> }} puertos
 *   imagenPropia: contrato de Sistema; falla si la imagen no existe o es de otra persona
 */
export function crearPremios({ premios, movimientos, transaccion, registrar, notificar, personas, saldo, imagenPropia }) {
  const leer = async (id, tx, opciones) => (await premios.premio(id, tx, opciones)) ?? fail(SIN_PREMIO, 404);
  const leerDisponible = async (id) => {
    const p = await leer(id);
    if (!p.activo) fail('Este premio ya no está disponible.', 409);
    return p;
  };
  async function metaDe(usuarioId, disponible) {
    const m = await premios.meta(usuarioId);
    return m
      ? { ...m, faltan: faltantes(m.costo, disponible), progreso: Math.min(100, Math.floor((Math.max(0, disponible) / m.costo) * 100)) }
      : null;
  }

  return {
    /* ---------- Catálogo ---------- */
    catalogoDeGestion: async () => ({ gestion: true, items: await premios.catalogoCompleto(), estados: ESTADOS_CANJE }),
    async catalogoDe(usuarioId, puedeCanjear) {
      const s = await saldo(usuarioId);
      const items = await premios.disponibles(usuarioId);
      return {
        gestion: false,
        saldo: s.disponible,
        temporada: s.temporada,
        puedeCanjear,
        items: items.map((p) => ({ ...p, faltan: faltantes(p.costo, s.disponible) })),
        meta: await metaDe(usuarioId, s.disponible),
        estados: ESTADOS_CANJE,
      };
    },
    async crear(actor, datos) {
      const p = Premio.validar(datos, text);
      const imagenId = await imagenPropia(datos.imagenId, actor.usuario.id);
      return transaccion(async (tx) => {
        const creado = await premios.crear({ ...p, imagenId }, now(), tx);
        await registrar(actor, 'Premio creado', p.nombre, tx, { objetivoId: creado.id, datos: { costo: p.costo, stock: p.stock } });
        return creado;
      });
    },
    editar(actor, id, datos) {
      const p = Premio.validar(datos, text, { nuevo: false });
      return transaccion(async (tx) => {
        const actual = await leer(id, tx, { bloquear: true });
        const nueva = datos.imagenId ?? null;
        // La imagen que ya tiene pudo subirla otro administrador.
        const imagenId = nueva !== null && Number(nueva) === actual.imagenId ? actual.imagenId : await imagenPropia(nueva, actor.usuario.id);
        const editado = await premios.editar(actual.id, { ...p, imagenId }, now(), tx);
        await registrar(actor, 'Premio actualizado', p.nombre, tx, {
          objetivoId: actual.id,
          datos: { anterior: { costo: actual.costo, stock: actual.stock }, nuevo: { costo: p.costo, stock: p.stock } },
        });
        return editado;
      });
    },
    async activar(actor, id, activo) {
      if (typeof activo !== 'boolean') fail('Indica si el premio queda activo.');
      const fila = (await premios.activar(id, activo, now())) ?? fail(SIN_PREMIO, 404);
      await registrar(actor, activo ? 'Premio activado' : 'Premio inactivado', fila.nombre, undefined, { objetivoId: fila.id });
      return fila;
    },

    /* ---------- Canje (RF-33): todo o nada ---------- */
    canjear: (actor, premioId) =>
      transaccion(async (tx) => {
        const usuarioId = actor.usuario.id;
        // Primero la persona y luego el premio: dos canjes simultáneos no gastan el mismo saldo ni la misma unidad.
        await personas.bloquear(usuarioId, tx);
        const premio = await leer(premioId, tx, { bloquear: true });
        const s = await saldo(usuarioId, tx);
        Canje.comprobar({ saldo: s.disponible, premio });
        const fecha = now();
        const canje = await premios.crearCanje({ codigo: Canje.codigo(), usuarioId, premio }, fecha, tx);
        await premios.descontarStock(premio.id, tx);
        await movimientos.agregar({
          clave: 'canje:' + canje.id, usuarioId, actividad: 'CANJE', cantidad: -premio.costo, fecha,
          detalle: 'Canje: ' + premio.nombre, temporadaId: s.temporada.id,
        }, tx);
        await premios.quitarMeta(usuarioId, premio.id, tx);
        await registrar(actor, 'Canje de premio', premio.nombre + ' · ' + canje.codigo, tx, { objetivoId: canje.id, datos: { costo: premio.costo } });
        await notificar(
          usuarioId, 'Canje registrado: ' + premio.nombre,
          'Usaste ' + premio.costo + ' puntos. Tu código es ' + canje.codigo + '. Te avisamos cuando esté listo para retirar.',
          tx, 'canje:' + canje.id + ':PENDIENTE',
        );
        return { ...canje, saldo: s.disponible - premio.costo };
      }),
    canjesDe: async (usuarioId) => ({ items: await premios.canjesDe(usuarioId), estados: ESTADOS_CANJE }),
    async canjes(filtros, pagina) {
      const estado = Object.hasOwn(ESTADOS_CANJE, filtros.estado ?? '') ? filtros.estado : null;
      const { items, total } = await premios.canjes({ ...filtros, estado }, POR_PAGINA, (pagina - 1) * POR_PAGINA);
      return { items, total, pagina, porPagina: POR_PAGINA, estados: ESTADOS_CANJE };
    },
    avanzarCanje: (actor, id, pedido) =>
      transaccion(async (tx) => {
        const c = (await premios.canjeParaCambiar(id, tx)) ?? fail('No se encontró el canje.', 404);
        const estado = Canje.avanzar(c.estado, pedido);
        const nuevo = await premios.cambiarEstado(id, estado, now(), tx);
        await registrar(actor, 'Estado de canje', c.premio + ' · ' + c.codigo + ': ' + ESTADOS_CANJE[c.estado] + ' → ' + ESTADOS_CANJE[estado], tx, {
          objetivoId: id, datos: { anterior: c.estado, nuevo: estado },
        });
        const listo = estado === 'LISTO';
        await notificar(
          c.usuarioId,
          listo ? 'Tu premio está listo para retirar' : 'Entregamos tu premio',
          listo ? c.premio + ': retíralo en tu agencia con tu cédula y el código ' + c.codigo + '.' : c.premio + ' · ' + c.codigo + '. ¡Disfrútalo!',
          tx, 'canje:' + id + ':' + estado,
        );
        return nuevo;
      }),

    /* ---------- Favoritos y meta (RF-34, RF-35) ---------- */
    async marcarFavorito(usuarioId, premioId, favorito) {
      if (typeof favorito !== 'boolean') fail('Indica si el premio queda en tus favoritos.');
      if (!favorito) await premios.quitarFavorito(usuarioId, (await leer(premioId)).id);
      else {
        const p = await leerDisponible(premioId);
        await transaccion(async (tx) => {
          await personas.bloquear(usuarioId, tx);
          if ((await premios.contarFavoritos(usuarioId, p.id, tx)) >= FAVORITOS_MAX) fail('Puedes guardar hasta ' + FAVORITOS_MAX + ' favoritos.', 409);
          await premios.guardarFavorito(usuarioId, p.id, now(), tx);
        });
      }
      return { favorito };
    },
    /** Con `premioId` nulo, la persona se queda sin meta. */
    async elegirMeta(usuarioId, premioId) {
      if (premioId === null) await premios.quitarMeta(usuarioId);
      else await premios.elegirMeta(usuarioId, (await leerDisponible(premioId)).id, now());
      return { meta: await metaDe(usuarioId, (await saldo(usuarioId)).disponible) };
    },
    /** RF-35-3: se revisa cada minuto; un solo aviso por meta elegida. */
    async avisarMetas() {
      let avisos = 0;
      for (const m of await premios.metasSinAvisar()) {
        if ((await saldo(m.usuarioId)).disponible < m.costo) continue;
        await transaccion(async (tx) => {
          if (!(await premios.marcarMetaAvisada(m.usuarioId, m.id, now(), tx))) return;
          await notificar(m.usuarioId, '¡Alcanzaste tu meta!', 'Ya tienes los ' + m.costo + ' puntos para canjear ' + m.nombre + '.', tx,
            'meta:' + m.usuarioId + ':' + m.id + ':' + m.creadoEn);
          avisos++;
        });
      }
      return avisos;
    },

    /** Premios de demostración (idempotente). */
    async sembrar() {
      if (await premios.hayPremios()) return;
      for (const p of PREMIOS_DEMO) await premios.crear(p, now());
    },
  };
}
