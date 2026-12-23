/** Roles y permisos (HU-001): crear, editar y eliminar roles y sus módulos. */
import { fail, now, text } from '../../../comun/entrada.mjs';
import { Rol } from '../dominio/acceso.mjs';

const describir = (rol, modulos, usuarios = 0) => ({
  rol: rol.clave, nombre: rol.nombre, descripcion: rol.descripcion, sistema: rol.sistema,
  requiereSegundoFactor: rol.requiereSegundoFactor, alcanceGlobal: rol.alcanceGlobal, interfaz: rol.interfaz,
  modulos, disponibles: rol.disponibles, obligatorios: rol.obligatorios, usuarios,
});

/**
 * @param {{ roles: import('./puertos.mjs').RepositorioRoles, sesion: ReturnType<typeof import('./sesiones.mjs').crearSesiones>,
 *   transaccion: import('./puertos.mjs').Transaccion, registrar: import('./puertos.mjs').Registrar }} puertos
 */
export function crearRoles({ roles, sesion, transaccion, registrar }) {
  return {
    modulos: () => sesion.listarModulos(),
    async listar() {
      const catalogo = await sesion.listarModulos();
      const { permisos, personas } = await roles.resumen();
      return Promise.all((await roles.todos()).map(async (fila) => {
        const rol = (await sesion.cargarRol(fila.clave, undefined, catalogo)) ?? new Rol(fila);
        return describir(rol, permisos(rol.clave), personas(rol.clave));
      }));
    },
    /** Lista corta para los formularios de Usuarios. */
    opciones: async () =>
      (await roles.todos()).map((fila) => {
        const r = new Rol(fila);
        return { rol: r.clave, nombre: r.nombre, descripcion: r.descripcion, alcanceGlobal: r.alcanceGlobal, interfaz: r.interfaz };
      }),
    async crear(actor, pedido) {
      const catalogo = await sesion.listarModulos();
      const rol = Rol.crear({
        clave: text(pedido.clave, 30, 'clave').toUpperCase(),
        nombre: text(pedido.nombre, 60, 'nombre'),
        descripcion: text(pedido.descripcion, 200, 'descripcion'),
        interfaz: pedido.interfaz,
        requiereSegundoFactor: pedido.requiereSegundoFactor,
      }, catalogo);
      const modulos = rol.validarPermisos(pedido.modulos ?? rol.obligatorios, catalogo);
      await transaccion(async (tx) => {
        if (await roles.rol(rol.clave, tx)) fail('Ya existe un rol con esa clave.', 409, { clave: 'Elige otra clave para el rol.' });
        await roles.crear(rol, modulos, now(), tx);
        await registrar(actor, 'Rol creado', `Rol ${rol.clave}: ${rol.nombre}`, tx, { datos: { rol: rol.clave, interfaz: rol.interfaz, nuevo: modulos } });
      });
      return describir(rol, modulos);
    },
    async editar(actor, clave, pedido) {
      const catalogo = await sesion.listarModulos();
      await transaccion(async (tx) => {
        const rol = (await sesion.cargarRol(clave, tx, catalogo)) ?? fail('Rol no encontrado.', 404);
        const modulos = rol.validarPermisos(pedido.modulos, catalogo);
        const antes = await roles.permisosDe(clave, tx);
        await roles.guardarPermisos(clave, modulos, tx);
        if (pedido.nombre !== undefined || pedido.descripcion !== undefined) {
          const nombre = pedido.nombre === undefined ? rol.nombre : text(pedido.nombre, 60, 'nombre');
          if (nombre.length < 3) fail('El nombre del rol no es válido.', 400, { nombre: 'Escribe entre 3 y 60 caracteres.' });
          await roles.renombrar(clave, nombre, pedido.descripcion === undefined ? rol.descripcion : text(pedido.descripcion, 200, 'descripcion'), tx);
        }
        await registrar(actor, 'Permisos actualizados', `Rol ${clave}: ${modulos.join(', ')}`, tx, { datos: { rol: clave, anterior: antes, nuevo: modulos } });
      });
    },
    async eliminar(actor, clave) {
      await transaccion(async (tx) => {
        const rol = (await sesion.cargarRol(clave, tx)) ?? fail('Rol no encontrado.', 404);
        if (rol.sistema) fail('Los roles del sistema no se pueden eliminar.', 409);
        if ((await roles.personasCon(clave, tx)) > 0) fail('Reasigna a las personas de este rol antes de eliminarlo.', 409);
        await roles.eliminar(clave, tx);
        await registrar(actor, 'Rol eliminado', `Rol ${clave}: ${rol.nombre}`, tx, { datos: { rol: clave } });
      });
    },
  };
}
