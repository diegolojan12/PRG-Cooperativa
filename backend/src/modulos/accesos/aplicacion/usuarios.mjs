/** Usuarios y roles (RF-08) y seguimiento de cuentas por validar (RF-05-3, HU-016). */
import { despues } from '../../../comun/despues.mjs';
import { email, fail, text } from '../../../comun/entrada.mjs';
import { CuentaCooperativa, publicUser } from '../dominio/acceso.mjs';

const ACTIVACION_MS = 24 * 3600_000; // cuentas creadas por el administrador
const POR_PAGINA = 20;

/**
 * @param {{ cuentas: import('./puertos.mjs').RepositorioCuentas, sesiones: import('./puertos.mjs').RepositorioSesiones,
 *   sesion: ReturnType<typeof import('./sesiones.mjs').crearSesiones>, recuperacion: ReturnType<typeof import('./recuperacion.mjs').crearRecuperacion>,
 *   transaccion: import('./puertos.mjs').Transaccion, registrar: import('./puertos.mjs').Registrar, correo: import('./puertos.mjs').Correo,
 *   cifrado: import('./puertos.mjs').Cifrado, validacion: import('./puertos.mjs').Validacion }} puertos
 */
export function crearUsuarios({ cuentas, sesiones, sesion, recuperacion, transaccion, registrar, correo, cifrado, validacion }) {
  return {
    async listar(pedido, pagina) {
      const buscar = text(pedido, 100, 'buscar').toLowerCase();
      const { total, filas } = await cuentas.buscar(buscar, buscar ? correo.claveCorreo(buscar) : null, POR_PAGINA, (pagina - 1) * POR_PAGINA);
      // La lista muestra lo mismo que ve la persona: sin cuenta reconocida no figura como socio.
      const roles = new Map();
      for (const clave of new Set(filas.map((r) => r.rol))) roles.set(clave, await sesion.cargarRol(clave));
      const items = filas.map(publicUser).map((u) => ({ ...u, rolNombre: sesion.nombreVisible(roles.get(u.rol), u) }));
      return { items, total, pagina, porPagina: POR_PAGINA };
    },
    /** De la más antigua a la más reciente, con causa, último intento y siguiente reintento. Sin acciones de aprobación. */
    async pendientes(pagina) {
      const { total, filas, fuente } = await validacion.pendientes(POR_PAGINA, (pagina - 1) * POR_PAGINA);
      const numeros = await cuentas.numerosDeCuenta(filas.map((f) => f.usuarioId));
      return {
        total, pagina, porPagina: POR_PAGINA, fuente,
        items: filas.map((fila) => ({
          id: fila.usuarioId, nombre: fila.nombre, tipo: fila.tipoCuenta,
          numero: new CuentaCooperativa(numeros.get(fila.usuarioId), fila.tipoCuenta).numeroEnmascarado(),
          fecha: fila.creadoEn, tipoCausa: fila.tipoCausa, causa: fila.causa, intentos: fila.intentos,
          ultimoIntento: fila.ultimoIntento, siguienteReintento: fila.siguienteReintento,
        })),
      };
    },
    /** RF-08-2: el administrador crea la cuenta y la persona define su contraseña con un enlace de 24 horas. */
    async crear(actor, pedido) {
      correo.exigirCorreoDisponible();
      const nombre = text(pedido.nombre, 100, 'nombre'),
        destino = email(pedido.correo),
        rol = text(pedido.rol, 30, 'rol');
      // RF-01-1: la misma regla del registro (3 a 100 caracteres, nombre y apellido).
      if (nombre.length < 3 || nombre.split(/\s+/).length < 2) fail('Ingresa nombres y apellidos.', 400, { nombre: 'Escribe al menos un nombre y un apellido.' });
      const nuevoRol = (await sesion.cargarRol(rol)) ?? fail('Rol no válido.', 400, { rol: 'Elige uno de los roles existentes.' });
      const { creado, url } = await transaccion(async (tx) => {
        const nuevo = await cuentas.crearDelEquipo(nombre, cifrado.cifrar('correo', destino), nuevoRol.clave, cifrado.correoIndice(destino), tx);
        await registrar(actor, 'Cuenta creada', `${nombre}: ${rol}`, tx, { objetivoId: nuevo.id, datos: { rolNuevo: rol } });
        const enlace = await recuperacion.crearEnlace(nuevo.id, ACTIVACION_MS, tx, (direccion) => ({
          to: destino,
          subject: 'Activa tu cuenta en SUMA',
          text: `Se creó tu cuenta de ${nuevoRol.nombre.toLowerCase()}. Define tu contraseña: ${direccion}\nEl enlace vence en 24 horas.`,
        }));
        return { creado: nuevo, url: enlace };
      });
      return { ...publicUser(creado), ...(correo.devExpose() ? { devResetUrl: url } : {}) };
    },
    /** Cambia rol o estado; cierra sus sesiones. Siempre queda al menos un administrador activo. */
    async cambiar(actor, pedido, { rol, activo }) {
      const id = Number(pedido);
      if (!Number.isSafeInteger(id) || id < 1) fail('Usuario no encontrado.', 404);
      const nuevoRol = typeof rol === 'string' ? await sesion.cargarRol(rol) : null;
      if (!nuevoRol || typeof activo !== 'boolean') fail('Rol o estado no válido.');
      if (id === actor.usuario.id && (!nuevoRol.alcanceGlobal || !activo)) fail('No puedes quitar tu propio acceso de administrador.');
      await transaccion(async (tx) => {
        const persona = (await cuentas.porId(id, tx, { bloquear: true })) ?? fail('Usuario no encontrado.', 404);
        const rolAnterior = persona.rol;
        if ((await sesion.cargarRol(rolAnterior, tx))?.alcanceGlobal && (!nuevoRol.alcanceGlobal || !activo) && (await cuentas.otrosAdministradoresActivos(id, tx)) < 1)
          fail('Debe quedar al menos un administrador activo.', 409);
        nuevoRol.asignarA(persona);
        await cuentas.actualizar(id, { rol: persona.rol, activo }, tx);
        await sesiones.olvidarDesafios(id, tx);
        await sesiones.cerrarDe(id, tx);
        // RF-08-5: ID del autor (usuarioId), ID del usuario (objetivoId) y nuevo rol.
        await registrar(actor, rolAnterior !== rol ? 'Rol actualizado' : 'Usuario actualizado', `${persona.nombre}: ${rol}, ${activo ? 'activo' : 'inactivo'}`, tx, {
          objetivoId: id, datos: { rolAnterior, rolNuevo: rol, activo },
        });
      });
      if (!activo) await despues(() => validacion.alCambiarUsuario(id));
    },
  };
}
