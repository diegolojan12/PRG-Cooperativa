/** Productos de la Cooperativa, asesor comercial (HU-065, HU-066) y marcas aliadas (HU-067). */
import { fail, json, now } from '../../../comun/entrada.mjs';
import { CONVENIOS_INICIALES } from '../dominio/convenios-iniciales.mjs';
import { CANALES, ESTADOS_SOLICITUD, HORARIOS, PRODUCTOS_INICIALES, SolicitudContacto } from '../dominio/oportunidades.mjs';

const POR_PAGINA = 20;

/**
 * @param {{ asesoria: import('./puertos.mjs').RepositorioAsesoria, transaccion: import('./puertos.mjs').Transaccion,
 *   registrar: import('./puertos.mjs').Registrar, notificar: import('./puertos.mjs').Notificar,
 *   parametros: import('./puertos.mjs').Parametros, saldo: import('./puertos.mjs').Saldo,
 *   personas: import('./puertos.mjs').Personas }} puertos
 */
export function crearAsesoria({ asesoria, transaccion, registrar, notificar, parametros, saldo, personas }) {
  return {
    async catalogo(usuario) {
      const s = await saldo(usuario.id);
      const umbral = Number((await parametros(['puntosAtencionPreferente'])).puntosAtencionPreferente ?? 300);
      return {
        productos: await asesoria.productosActivos(),
        solicitudes: await asesoria.solicitudesDe(usuario.id, 20),
        canales: CANALES, horarios: HORARIOS, estados: ESTADOS_SOLICITUD,
        atencionPreferente: s.acumulado >= umbral,
        umbralPreferente: umbral,
      };
    },
    async solicitar(actor, entrada) {
      const producto = await asesoria.productoActivo(String(entrada.producto ?? ''));
      if (!producto) fail('Elige un producto.', 400, { producto: 'Elige un producto de la lista.' });
      const datos = SolicitudContacto.validar(entrada);
      const { id: usuarioId } = actor.usuario;
      const abierta = await asesoria.abierta(usuarioId, producto.clave, SolicitudContacto.ABIERTAS);
      if (abierta) fail('Ya pediste información de este producto. Estado: ' + ESTADOS_SOLICITUD[abierta.estado] + '.', 409);
      const id = await asesoria.crear({ usuarioId, producto: producto.clave, ...datos, fecha: now() });
      const resumen = producto.nombre + ' · ' + CANALES[datos.canal];
      await registrar(actor, 'Solicitud de contacto creada', resumen, undefined, { objetivoId: id });
      for (const asesor of await personas.conModulo('oportunidades', 'equipo'))
        await notificar(asesor, 'Nueva solicitud de contacto', resumen + ' · ' + HORARIOS[datos.horario]);
      await notificar(usuarioId, 'Recibimos tu solicitud', 'Un asesor te contactará por ' + CANALES[datos.canal].toLowerCase() + ' sobre ' + producto.nombre + '.');
      return { id };
    },
    async bandeja(pedido, pagina) {
      const filtros = {
        estado: Object.hasOwn(ESTADOS_SOLICITUD, pedido.estado) ? pedido.estado : null,
        producto: typeof pedido.producto === 'string' && pedido.producto ? pedido.producto.slice(0, 40) : null,
      };
      const { total, filas } = await asesoria.buscar(filtros, POR_PAGINA, (pagina - 1) * POR_PAGINA);
      return {
        items: filas.map((f) => ({ ...f, notas: json(f.notas) })),
        total, pagina, porPagina: POR_PAGINA,
        conteos: await asesoria.conteos(),
        estados: ESTADOS_SOLICITUD, canales: CANALES, horarios: HORARIOS,
        productos: await asesoria.productos(),
      };
    },
    async actualizar(actor, id, { estado, nota }) {
      const fila = await transaccion(async (tx) => {
        const s = (await asesoria.bloquear(id, tx)) ?? fail('No se encontró la solicitud.', 404);
        const cambio = SolicitudContacto.cambiarEstado(s.estado, estado, nota);
        const notas = [...json(s.notas), { fecha: now(), autor: actor.usuario.nombre, estado: cambio.estado, nota: cambio.nota }];
        const f = await asesoria.actualizar(id, { estado: cambio.estado, notas, asesorId: actor.usuario.id, fecha: now() }, tx);
        await registrar(actor, 'Solicitud actualizada', s.productoNombre + ': ' + ESTADOS_SOLICITUD[s.estado] + ' → ' + ESTADOS_SOLICITUD[cambio.estado], tx, {
          objetivoId: id, datos: { anterior: s.estado, nuevo: cambio.estado },
        });
        await notificar(s.usuarioId, 'Tu solicitud: ' + ESTADOS_SOLICITUD[cambio.estado],
          s.productoNombre + (cambio.estado === 'CONTACTADA' ? ': un asesor ya se comunicó contigo.' : '.'), tx);
        return f;
      });
      return { ...fila, notas: json(fila.notas) };
    },
    convenios: () => asesoria.convenios(),
    /** Contenido de partida (idempotente). */
    async sembrar() {
      for (const [i, p] of PRODUCTOS_INICIALES.entries()) await asesoria.sembrarProducto(p, (i + 1) * 10);
      for (const [i, c] of CONVENIOS_INICIALES.entries()) await asesoria.sembrarConvenio(c, (i + 1) * 10);
    },
  };
}
