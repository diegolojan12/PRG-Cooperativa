import { despues } from '../../comun/despues.mjs';
import { email, fail, pagina, text } from '../../comun/entrada.mjs';
import { CuentaCooperativa, publicUser } from './dominio/acceso.mjs';

const ACTIVACION_MS = 24 * 3600_000; // cuentas creadas por el administrador
const POR_PAGINA = 20;

export function rutasUsuarios({
  db, exigirCorreoDisponible, route, cargarRol, claveCorreo, cifrar, correoIndice, log,
  validacion, createResetLink, nombreVisible, current, admin, devExpose,
}) {
  /* ---------- Usuarios y roles (RF-08) ---------- */
  route('get', '/usuarios', async (req, res) => {
    await admin(req, 'usuarios');
    const buscar = text(req.query.buscar, 100, 'buscar').toLowerCase();
    const values = buscar ? ['%' + buscar + '%', claveCorreo(buscar)] : [];
    const where = buscar ? 'WHERE LOWER(nombre) LIKE $1 OR COALESCE("correoIndice",correo)=$2' : '';
    const porPagina = POR_PAGINA,
      actual = pagina(req.query.pagina);
    const [{ total }] = await db.query(`SELECT COUNT(*) AS total FROM "Usuario" ${where}`, values);
    const rows = await db.query(
      `SELECT * FROM "Usuario" ${where} ORDER BY id LIMIT ${porPagina} OFFSET ${(actual - 1) * porPagina}`,
      values,
    );
    // La lista muestra lo mismo que ve la persona: sin cuenta reconocida no figura como socio.
    const roles = new Map();
    for (const clave of new Set(rows.map((r) => r.rol))) roles.set(clave, await cargarRol(clave));
    const items = rows.map(publicUser).map((u) => ({ ...u, rolNombre: nombreVisible(roles.get(u.rol), u) }));
    res.json({ items, total: Number(total), pagina: actual, porPagina });
  });
  // RF-08-2: solo el administrador crea cuentas de Gestor de contenidos o Administrador.
  /**
   * RF-05-3 / HU-016: seguimiento de validaciones Pendientes, de la más antigua a la más reciente,
   * 20 por página, con causa, último intento y siguiente reintento. Sin acciones de aprobación.
   */
  route('get', '/usuarios/cuentas-pendientes', async (req, res) => {
    await admin(req, 'usuarios');
    const actual = pagina(req.query.pagina);
    const where = 'WHERE v.estado=$1 AND u.activo=$2';
    const args = ['PENDIENTE', true];
    const [{ total }] = await db.query(
      'SELECT COUNT(*) AS total FROM "ValidacionCuenta" v JOIN "Usuario" u ON u.id=v."usuarioId" ' + where, args,
    );
    const filas = await db.query(
      'SELECT u.id,u.nombre,u.cuenta,v."tipoCuenta",v."creadoEn",v."tipoCausa",v.causa,v.intentos,v."ultimoIntento",v."siguienteReintento" ' +
      'FROM "ValidacionCuenta" v JOIN "Usuario" u ON u.id=v."usuarioId" ' + where +
      ' ORDER BY v."creadoEn",v.id LIMIT 20 OFFSET ' + (actual - 1) * 20, args,
    );
    const [carga] = await db.query('SELECT referencia,"fechaCorte","cargadoEn",registros FROM "CargaInstitucional" ORDER BY id DESC LIMIT 1');
    res.json({
      total: Number(total), pagina: actual, porPagina: 20,
      fuente: carga ?? null,
      items: filas.map((fila) => ({
        id: fila.id, nombre: fila.nombre, tipo: fila.tipoCuenta,
        numero: new CuentaCooperativa(fila.cuenta, fila.tipoCuenta).numeroEnmascarado(),
        fecha: fila.creadoEn, tipoCausa: fila.tipoCausa, causa: fila.causa, intentos: fila.intentos,
        ultimoIntento: fila.ultimoIntento, siguienteReintento: fila.siguienteReintento,
      })),
    });
  });
  // RF-05-4 / RNF-12: el resultado lo guarda solo el servicio automático; la administración no decide.
  route('patch', '/usuarios/:id/cuenta', async (req) => {
    await current(req, 'usuarios');
    fail('El resultado de la cuenta vinculada lo decide la validación automática. Administración solo consulta.', 403);
  });
  route('post', '/usuarios', async (req, res) => {
    const user = await admin(req, 'usuarios');
    exigirCorreoDisponible();
    const nombre = text(req.body.nombre, 100, 'nombre'),
      correo = email(req.body.correo),
      rol = text(req.body.rol, 30, 'rol');
    // RF-01-1: la misma regla del registro (3 a 100 caracteres, nombre y apellido).
    if (nombre.length < 3 || nombre.split(/\s+/).length < 2)
      fail('Ingresa nombres y apellidos.', 400, {
        nombre: 'Escribe al menos un nombre y un apellido.',
      });
    const nuevoRol = await cargarRol(rol);
    if (!nuevoRol) fail('Rol no válido.', 400, { rol: 'Elige uno de los roles existentes.' });
    const { created, url } = await db.transaction(async (client) => {
      const [nuevo] = await db.query(
        'INSERT INTO "Usuario" (nombre,correo,rol,"correoIndice") VALUES ($1,$2,$3,$4) RETURNING *',
        [nombre, cifrar('correo', correo), nuevoRol.clave, correoIndice(correo)],
        client,
      );
      await log(req, user, 'Cuenta creada', `${nombre}: ${rol}`, client, {
        objetivoId: nuevo.id,
        datos: { rolNuevo: rol },
      });
      const enlace = await createResetLink(nuevo.id, ACTIVACION_MS, client, (destino) => ({
        to: correo,
        subject: 'Activa tu cuenta en SUMA',
        text: `Se creó tu cuenta de ${nuevoRol.nombre.toLowerCase()}. Define tu contraseña: ${destino}\nEl enlace vence en 24 horas.`,
      }));
      return { created: nuevo, url: enlace };
    });
    res.status(201).json({ ...publicUser(created), ...(devExpose() ? { devResetUrl: url } : {}) });
  });
  route('patch', '/usuarios/:id', async (req, res) => {
    const user = await admin(req, 'usuarios'),
      id = Number(req.params.id),
      { rol, activo } = req.body;
    if (!Number.isSafeInteger(id) || id < 1) fail('Usuario no encontrado.', 404);
    const nuevoRol = typeof rol === 'string' ? await cargarRol(rol) : null;
    if (!nuevoRol || typeof activo !== 'boolean') fail('Rol o estado no válido.');
    if (id === user.id && (!nuevoRol.alcanceGlobal || !activo))
      fail('No puedes quitar tu propio acceso de administrador.');
    await db.transaction(async (client) => {
      const [target] = await db.query('SELECT * FROM "Usuario" WHERE id=$1' + ' FOR UPDATE', [id], client);
      if (!target) fail('Usuario no encontrado.', 404);
      const rolAnterior = target.rol;
      // Siempre debe quedar al menos un administrador activo que pueda gestionar permisos.
      if ((await cargarRol(rolAnterior, client))?.alcanceGlobal && (!nuevoRol.alcanceGlobal || !activo)) {
        const [otros] = await db.query(
          'SELECT COUNT(*) AS total FROM "Usuario" u JOIN "Rol" r ON r.clave=u.rol WHERE u.activo=$1 AND r."alcanceGlobal"=$2 AND u.id<>$3',
          [true, true, id], client,
        );
        if (Number(otros.total) < 1) fail('Debe quedar al menos un administrador activo.', 409);
      }
      nuevoRol.asignarA(target);
      await db.query('UPDATE "Usuario" SET rol=$2,activo=$3 WHERE id=$1', [id, target.rol, activo], client);
      await db.query('DELETE FROM "DosFactor" WHERE "usuarioId"=$1', [id], client);
      await db.query('DELETE FROM "Sesion" WHERE "usuarioId"=$1', [id], client);
      // RF-08-5: ID del autor (usuarioId), ID del usuario (objetivoId) y nuevo rol.
      await log(
        req,
        user,
        rolAnterior !== rol ? 'Rol actualizado' : 'Usuario actualizado',
        `${target.nombre}: ${rol}, ${activo ? 'activo' : 'inactivo'}`,
        client,
        { objetivoId: id, datos: { rolAnterior, rolNuevo: rol, activo } },
      );
    });
    if (!activo) await despues(() => validacion.alCambiarUsuario(id));
    res.json({ ok: true });
  });
}
