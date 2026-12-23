import { readFileSync } from 'node:fs';
import pg from 'pg';
import { ProteccionDatos } from './comun/dominio/proteccion-datos.mjs';
import { MODULOS_INICIALES, ROLES_INICIALES } from './modulos/accesos/dominio/catalogo-inicial.mjs';
import { hashPassword } from './modulos/accesos/dominio/clave.mjs';
import { PUNTOS_POR_ACCION } from './modulos/puntos/dominio/movimientos.mjs';
import { CAPACITACION_CREDITO, CAPACITACION_ECONOMIA_CIRCULAR, CAPACITACION_PRESUPUESTO, TALLERES_INICIALES } from './modulos/aprendizaje/dominio/contenido-inicial.mjs';

/** Migraciones en orden. Cada una se aplica una sola vez (tabla SumaMigracion). */
const MIGRACIONES = ['sprint1', 'sprint1-auditoria', 'sprint1-dominio', 'sprint1-roles', 'sprint2', 'sprint2-correcciones', 'sprint2-perfil', 'sprint3', 'sprint4-referidos', 'sprint4-gamificacion', 'sprint4-modulos', 'sprint5-juegos', 'sprint5-ia', 'sprint5-cedula', 'sprint5-recompensas', 'sprint5-comunidad', 'sprint5-correos', 'sprint5-avisos', 'sprint5-api-v1', 'sprint5-contratos', 'sprint5-vinculo', 'sprint5-productos', 'sprint5-identidad'];

export class Database {
  static #instancia = null;
  /**
   * Singleton: la única conexión del proceso. Cada `new Database()` abre su propio grupo de hasta 10
   * conexiones, así que la API y el worker piden esta. Solo la usan los puntos de arranque; los módulos
   * reciben la base como parámetro y las pruebas crean la suya, aislada, con el constructor.
   */
  static instancia() {
    return (Database.#instancia ??= new Database());
  }
  /**
   * SUMA trabaja únicamente con PostgreSQL.
   * @param url postgresql://usuario:clave@host:5432/base
   * @param opciones.esquema esquema aislado (lo usan las pruebas automáticas)
   */
  constructor(url = process.env.DATABASE_URL, { esquema = process.env.DATABASE_SCHEMA } = {}) {
    if (!/^postgres(ql)?:\/\//.test(url ?? ''))
      throw new Error(
        'DATABASE_URL debe ser una URL de PostgreSQL, por ejemplo postgresql://suma:suma_dev@localhost:5432/suma',
      );
    // DATABASE_SCHEMA permite aislar una ejecución (prueba de navegador) en su propio esquema.
    if (esquema && !/^[a-z_][a-z0-9_]{0,62}$/.test(esquema))
      throw new Error('DATABASE_SCHEMA solo admite minúsculas, números y guion bajo.');
    this.datos = new ProteccionDatos();
    this.url = url;
    this.esquema = esquema;
    this.pool = new pg.Pool({
      connectionString: url,
      max: 10,
      ...(esquema ? { options: `-c search_path=${esquema}` } : {}),
    });
  }
  async query(sql, values = [], client) {
    return (await this.queryRaw(sql, values, client)).map((fila) => this.datos.abrirFila(fila));
  }
  async queryRaw(sql, values = [], client) {
    return (await (client || this.pool).query(sql, values)).rows;
  }
  async transaction(work) {
    const client = await this.pool.connect();
    try {
      await client.query('BEGIN');
      const result = await work(client);
      await client.query('COMMIT');
      return result;
    } catch (error) {
      await client.query('ROLLBACK');
      throw error;
    } finally {
      client.release();
    }
  }
  /** Aplica las migraciones pendientes; el bloqueo evita que dos servidores migren a la vez. */
  async migrar() {
    await this.transaction(async (client) => {
      await client.query('SELECT pg_advisory_xact_lock(15274000)');
      await client.query('CREATE TABLE IF NOT EXISTS "SumaMigracion" (nombre TEXT PRIMARY KEY)');
      for (const nombre of MIGRACIONES) {
        const [hecha] = await this.query('SELECT nombre FROM "SumaMigracion" WHERE nombre=$1', [nombre], client);
        if (hecha) continue;
        await client.query(readFileSync(new URL(`../migraciones/${nombre}.sql`, import.meta.url), 'utf8'));
        await this.query('INSERT INTO "SumaMigracion" (nombre) VALUES ($1)', [nombre], client);
      }
    });
  }
  async init() {
    await this.migrar();
    await this.protegerDatosExistentes();
    // Estados documentados: Inicial / En revisión de cuenta / Exitoso / Rechazado.
    for (const [nuevo, anterior] of [['INICIAL', 'CONTACTADO'], ['INICIAL', 'PENDIENTE'], ['EXITOSO', 'VALIDADO'], ['EXITOSO', 'APROBADO']])
      await this.query('UPDATE "Referido" SET estado=$1 WHERE estado=$2', [nuevo, anterior]);
    await this.sembrarAcceso();
    for (const [clave, valor] of Object.entries({
      contacto: 'soporte@suma.ec',
      puntosReferido: '100',
      ...Object.fromEntries(Object.keys(PUNTOS_POR_ACCION).map((clave) => [clave, '0'])),
      // Sprint 4: puntos de partida por actividad (el administrador los cambia en Configuración).
      puntosCapacitacion: '100',
      puntosTrivia: '50',
      puntosJuego: '30',
      puntosTaller: '80',
      // HU-064: duración de la campaña de premios y umbral de atención preferente (HU-065).
      temporadaMeses: '3',
      puntosAtencionPreferente: '300',
      valorPunto: '0.00',
      // RF-50-2 / RNF-24: reintento automático y vigencia máxima de la réplica institucional.
      reintentoValidacionMinutos: '5',
      fuenteVigenciaHoras: '24',
      // Días que tiene un referido para abrir su cuenta después de recibir el enlace.
      plazoAperturaDias: '30',
      // Moderación previa de la comunidad: términos propios que el administrador añade al filtro base.
      palabrasBloqueadas: '',
      registroAbierto: 'true',
      mensajeBienvenida: 'Cada conexión suma. Sigamos creciendo juntos.',
    })) {
      await this.query(
        'INSERT INTO "Configuracion" (clave,valor) VALUES ($1,$2) ON CONFLICT (clave) DO NOTHING',
        [clave, valor],
      );
    }
    if (
      process.env.SEED_DEMO === 'true' &&
      process.env.NODE_ENV !== 'production'
    ) {
      const [done] = await this.query(
        'SELECT valor FROM "Configuracion" WHERE clave=$1',
        ['demoInicializado'],
      );
      if (!done) await this.seed();
      await this.sembrarReferidosDemo();
      await this.sembrarDemoSprint4();
      await this.sembrarAprendeModulos();
      await this.sembrarCapacitacionesNuevas();
    }
  }
  /**
   * Siembra el catálogo de módulos y los roles del sistema SOLO si faltan.
   * Nunca pisa lo que el administrador ya cambió en Roles y permisos.
   */
  async sembrarAcceso() {
    let orden = 0;
    for (const m of MODULOS_INICIALES) {
      orden += 10;
      await this.query(
        'INSERT INTO "Modulo" (clave,etiqueta,grupo,icono,orden,ambito,disponible) VALUES ($1,$2,$3,$4,$5,$6,$7) ON CONFLICT (clave) DO NOTHING',
        [m.clave, m.etiqueta, m.grupo, m.icono, orden, m.ambito, m.disponible],
      );
    }
    for (const r of ROLES_INICIALES) {
      const disponibles = r.disponibles ?? MODULOS_INICIALES.map((m) => m.clave);
      const creado = await this.query(
        'INSERT INTO "Rol" (clave,nombre,descripcion,sistema,"requiereSegundoFactor","alcanceGlobal",interfaz,disponibles,obligatorios,"creadoEn") VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10) ON CONFLICT (clave) DO NOTHING RETURNING clave',
        [
          r.clave, r.nombre, r.descripcion, true, r.requiereSegundoFactor, r.alcanceGlobal,
          r.interfaz, JSON.stringify(disponibles), JSON.stringify(r.obligatorios), new Date().toISOString(),
        ],
      );
      const [actual] = await this.query('SELECT modulos FROM "RolPermiso" WHERE rol=$1', [r.clave]);
      // Base nueva: permisos de partida. Base existente (anterior a HU-001): se conservan los
      // permisos que ya tenía y solo se suman los módulos nuevos del catálogo, una única vez.
      if (!actual || creado.length) {
        const previos = actual ? JSON.parse(actual.modulos || '[]') : [];
        const unidos = [...new Set([...previos, ...r.modulos])];
        await this.query(
          'INSERT INTO "RolPermiso" (rol,modulos) VALUES ($1,$2) ON CONFLICT (rol) DO UPDATE SET modulos=$2',
          [r.clave, JSON.stringify(unidos)],
        );
      }
    }
  }
  async protegerDatosExistentes() {
    await this.transaction(async (client) => {
      await this.query('SELECT pg_advisory_xact_lock(15274001)', [], client);
      const clave = 'verificadorCifrado';
      const [actual] = await this.query('SELECT valor FROM "Configuracion" WHERE clave=$1', [clave], client);
      const verificador = this.datos.huella('suma:verificador:v1');
      if (actual && actual.valor !== verificador)
        throw new Error('SUMA_DATA_KEY no coincide con la clave de esta base de datos.');
      if (!verificador) return;
      for (const tabla of ['Usuario', 'Referido']) {
        const campos = tabla === 'Usuario' ? ['correo', 'celular', 'cuenta', 'cedula', '"fechaNacimiento"'] : ['correo', 'celular'];
        const seleccionar = 'SELECT id,' + campos.join(',') + ' FROM "' + tabla + '" WHERE "correoIndice" IS NULL';
        const actualizar = 'UPDATE "' + tabla + '" SET "correoIndice"=$2,' +
          campos.map((campo, i) => campo + '=$' + (i + 3)).join(',') +
          (tabla === 'Usuario' ? ',"cuentaIndice"=$8,"cedulaIndice"=$9' : '') + ' WHERE id=$1';
        const filas = await this.queryRaw(seleccionar, [], client);
        for (const fila of filas) {
          const valores = campos.map((campo) => campo.replaceAll('"', '')).map((campo) => this.datos.cifrar(campo, fila[campo]));
          if (tabla === 'Usuario')
            valores.push(
              fila.cuenta ? this.datos.huella('cuenta:' + fila.cuenta) : null,
              fila.cedula ? this.datos.huella('cedula:' + fila.cedula) : null,
            );
          await this.query(actualizar, [fila.id, this.datos.correoIndice(fila.correo), ...valores], client);
        }
      }
      const telefonos = await this.query(
        'SELECT id,celular FROM "Usuario" WHERE "celularIndice" IS NULL AND celular IS NOT NULL', [], client,
      );
      for (const fila of telefonos)
        await this.query('UPDATE "Usuario" SET "celularIndice"=$2 WHERE id=$1',
          [fila.id, this.datos.huella('celular:' + fila.celular)], client);
      if (!actual) await this.query('INSERT INTO "Configuracion" (clave,valor) VALUES ($1,$2)', [clave, verificador], client);
    });
  }
  async seed() {
    for (const [correo, nombre, rol, celular] of [
      ['admin@suma.ec', 'Andrea Molina', 'ADMIN', '0991234501'],
      ['gestor@suma.ec', 'Gabriel Ortiz', 'GESTOR', '0991234502'],
      ['socio@suma.ec', 'Daniela Medina', 'SOCIO', '0991234503'],
      ['asesor@suma.ec', 'Patricio Jaramillo', 'ASESOR', '0991234504'],
    ]) {
      const rows = await this.query(
        'INSERT INTO "Usuario" (correo,nombre,rol,"passwordHash",celular,"correoIndice","cuentaEstado","celularIndice",provincia) VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9) ON CONFLICT DO NOTHING RETURNING id',
        [this.datos.cifrar('correo', correo), nombre, rol, hashPassword('Suma2026!'), this.datos.cifrar('celular', celular), this.datos.correoIndice(correo), rol === 'SOCIO' ? 'APROBADO' : null, this.datos.huella('celular:' + celular) ?? null, 'Loja'],
      );
      if (rows.length)
        await this.query(
          'INSERT INTO "Notificacion" ("usuarioId",titulo,mensaje,fecha) VALUES ($1,$2,$3,$4)',
          [
            rows[0].id,
            '¡Bienvenido a SUMA!',
            'Tu cuenta de prueba está lista. Explora tu panel y registra tu primer referido.',
            new Date().toISOString(),
          ],
        );
    }
    const [socio] = await this.query(
      'SELECT id FROM "Usuario" WHERE COALESCE("correoIndice",correo)=$1',
      [this.datos.correoIndice('socio@suma.ec') ?? 'socio@suma.ec'],
    );
    const fiveDaysAgo = new Date(Date.now() - 5 * 86400000).toISOString();
    for (const [nombre, correo, celular, estado, creadoEn] of [
      ['Carlos Torres', 'carlos@ejemplo.ec', '0990000001', 'INICIAL', fiveDaysAgo],
      ['María López', 'maria@suma.ec', '0990000002', 'INICIAL', new Date().toISOString()],
      ['Luis Ramírez', 'luis@ejemplo.ec', '0990000003', 'EXITOSO', new Date().toISOString()],
    ]) {
      const [exists] = await this.query(
        'SELECT id FROM "Referido" WHERE COALESCE("correoIndice",correo)=$1 AND "eliminadoEn" IS NULL',
        [this.datos.correoIndice(correo) ?? correo],
      );
      if (!exists)
        await this.query(
          'INSERT INTO "Referido" (nombre,correo,celular,estado,"socioId","creadoEn","correoIndice") VALUES ($1,$2,$3,$4,$5,$6,$7)',
          [nombre, this.datos.cifrar('correo', correo), this.datos.cifrar('celular', celular), estado, socio.id, creadoEn, this.datos.correoIndice(correo)],
        );
    }
    await this.query(
      'INSERT INTO "Configuracion" (clave,valor) VALUES ($1,$2) ON CONFLICT (clave) DO NOTHING',
      ['demoInicializado', 'true'],
    );
  }
  /**
   * Personas referidas de prueba (idempotente, en cada arranque): Jorge Loján y María López llegaron por la
   * invitación de Daniela, ya tienen cuenta en SUMA (clave Suma2026!) y van en "Cuenta en revisión".
   * Las bases creadas con los correos anteriores (@ejemplo.ec) se pasan a @suma.ec.
   */
  async sembrarReferidosDemo() {
    const indice = (c) => this.datos.correoIndice(c) ?? c;
    const [socio] = await this.query('SELECT id FROM "Usuario" WHERE COALESCE("correoIndice",correo)=$1', [indice('socio@suma.ec')]);
    if (!socio) return;
    const [aviso] = await this.query('SELECT version FROM "AvisoPrivacidad" WHERE vigente');
    const ahora = new Date();
    const haceDias = (d) => new Date(ahora.getTime() - d * 86_400_000).toISOString();
    const causa = 'Debe abrir su cuenta en una agencia de la Cooperativa; esperamos su confirmación.';
    for (const [nombre, anterior, correo, celular, creadoEn, enlaceEn, cedula, nacimiento] of [
      ['Jorge Loján', 'jorge@ejemplo.ec', 'jorge@suma.ec', '0990000004', haceDias(2), haceDias(1), '1105550006', '1999-04-12'],
      ['María López', 'maria@ejemplo.ec', 'maria@suma.ec', '0990000002', haceDias(0), ahora.toISOString(), '1105551111', '2001-09-25'],
    ]) {
      for (const tabla of ['Usuario', 'Referido'])
        await this.query(
          `UPDATE "${tabla}" SET correo=$2,"correoIndice"=$3 WHERE COALESCE("correoIndice",correo)=$1
             AND NOT EXISTS (SELECT 1 FROM "${tabla}" WHERE COALESCE("correoIndice",correo)=$4)`,
          [indice(anterior), this.datos.cifrar('correo', correo), this.datos.correoIndice(correo), indice(correo)],
        );
      let [usuario] = await this.query('SELECT id FROM "Usuario" WHERE COALESCE("correoIndice",correo)=$1', [indice(correo)]);
      if (!usuario) {
        [usuario] = await this.query(
          `INSERT INTO "Usuario" (nombre,correo,celular,"passwordHash","correoIndice","celularIndice","correoVerificado",provincia)
           VALUES ($1,$2,$3,$4,$5,$6,TRUE,'Loja') RETURNING id`,
          [nombre, this.datos.cifrar('correo', correo), this.datos.cifrar('celular', celular), hashPassword('Suma2026!'),
            this.datos.correoIndice(correo), this.datos.huella('celular:' + celular) ?? null],
        );
        if (aviso)
          await this.query('INSERT INTO "AceptacionTerminos" ("usuarioId",version,fecha) VALUES ($1,$2,$3)', [usuario.id, aviso.version, ahora.toISOString()]);
        await this.query('INSERT INTO "Notificacion" ("usuarioId",titulo,mensaje,fecha) VALUES ($1,$2,$3,$4)', [
          usuario.id, 'Bienvenido a SUMA',
          'Para invitar necesitas una cuenta de ahorro. Se abre en persona, en cualquier agencia de la Cooperativa, con tu cédula. La reconoceremos sola.',
          ahora.toISOString(),
        ]);
      }
      // Cédulas ficticias: ni Jorge ni María aparecen aún en la Cooperativa; su cuenta se abre en la ventanilla.
      await this.query(
        `UPDATE "Usuario" SET cedula=$2,"cedulaIndice"=$3,"cedulaEn"=$5 WHERE id=$1 AND cedula IS NULL
           AND NOT EXISTS (SELECT 1 FROM "Usuario" WHERE COALESCE("cedulaIndice",cedula)=$4)`,
        [usuario.id, this.datos.cifrar('cedula', cedula), this.datos.huella('cedula:' + cedula) ?? null,
          this.datos.huella('cedula:' + cedula) ?? cedula, ahora.toISOString()],
      );
      await this.query('UPDATE "Usuario" SET "fechaNacimiento"=$2 WHERE id=$1 AND "fechaNacimiento" IS NULL AND cedula IS NOT NULL',
        [usuario.id, this.datos.cifrar('fechaNacimiento', nacimiento)]);
      const [ref] = await this.query(
        'SELECT id,estado FROM "Referido" WHERE COALESCE("correoIndice",correo)=$1 AND "eliminadoEn" IS NULL',
        [indice(correo)],
      );
      const id = ref
        ? ref.id
        : (
            await this.query(
              `INSERT INTO "Referido" (nombre,correo,celular,"socioId","creadoEn","correoIndice",provincia)
               VALUES ($1,$2,$3,$4,$5,$6,'Loja') RETURNING id`,
              [nombre, this.datos.cifrar('correo', correo), this.datos.cifrar('celular', celular), socio.id, creadoEn, this.datos.correoIndice(correo)],
            )
          )[0].id;
      if (ref && !['INICIAL', 'EN_REVISION'].includes(ref.estado)) continue; // ya decidido: no se toca
      // El correo de apertura se marca como enviado para no escribir a estos correos de prueba.
      await this.query(
        `UPDATE "Referido" SET "usuarioId"=$2, estado='EN_REVISION', causa=$3, "tipoCausa"='REQUISITO',
           "linkEnviadoEn"=COALESCE("linkEnviadoEn",$4), "siguienteReintento"=COALESCE("siguienteReintento",$5) WHERE id=$1`,
        [id, usuario.id, causa, enlaceEn, ahora.toISOString()],
      );
    }
    // Ejemplo de Rechazado: Carlos recibió el correo de apertura y no abrió su cuenta en el plazo.
    const plazo = Number((await this.query('SELECT valor FROM "Configuracion" WHERE clave=$1', ['plazoAperturaDias']))[0]?.valor) || 30;
    await this.query(
      `UPDATE "Referido" SET estado='RECHAZADO',"tipoCausa"='INCUMPLIMIENTO',causa=$2,"creadoEn"=$3,"linkEnviadoEn"=$4,
         "fechaDecision"=$5,"siguienteReintento"=NULL
       WHERE COALESCE("correoIndice",correo)=$1 AND estado='INICIAL' AND "eliminadoEn" IS NULL`,
      [indice('carlos@ejemplo.ec'), 'No abrió su cuenta en la Cooperativa dentro del plazo de ' + plazo + ' días.',
        haceDias(plazo + 10), haceDias(plazo + 8), haceDias(8)],
    );
  }
  /** Datos de demostración del Sprint 4 (una sola vez): asesor, capacitación publicada, taller y reto. */
  async sembrarDemoSprint4() {
    const [hecho] = await this.query('SELECT valor FROM "Configuracion" WHERE clave=$1', ['demoSprint4']);
    if (hecho) return;
    const ahora = new Date().toISOString();
    const correo = 'asesor@suma.ec';
    await this.query(
      'INSERT INTO "Usuario" (correo,nombre,rol,"passwordHash",celular,"correoIndice","celularIndice",provincia) VALUES ($1,$2,$3,$4,$5,$6,$7,$8) ON CONFLICT DO NOTHING',
      [this.datos.cifrar('correo', correo), 'Patricio Jaramillo', 'ASESOR', hashPassword('Suma2026!'), this.datos.cifrar('celular', '0991234504'), this.datos.correoIndice(correo), this.datos.huella('celular:0991234504') ?? null, 'Loja'],
    );
    await this.query('UPDATE "Usuario" SET activo=TRUE,"correoVerificado"=TRUE WHERE COALESCE("correoIndice",correo)=$1', [this.datos.correoIndice(correo) ?? correo]);
    const [c] = await this.query(
      `INSERT INTO "Capacitacion" (titulo,descripcion,tema,"duracionMin",estado,"puntajeMinimo","creadoEn","actualizadoEn","publicadaEn")
       VALUES ($1,$2,'Presupuesto',20,'PUBLICADA',70,$3,$3,$3) RETURNING id`,
      ['Arma tu primer presupuesto', 'Aprende a ordenar tus ingresos y gastos con la regla 50-30-20 y detecta los gastos hormiga.', ahora],
    );
    await this.query(
      `INSERT INTO "MaterialCapacitacion" ("capacitacionId",tipo,titulo,contenido,orden) VALUES ($1,'TEXTO',$2,$3,1)`,
      [c.id, 'Lectura: la regla 50-30-20', 'Un presupuesto es un plan de lo que entra y lo que sale cada mes. La regla 50-30-20 propone destinar el 50 % del ingreso a necesidades (arriendo, comida, servicios), el 30 % a gustos y el 20 % al ahorro o a pagar deudas.\n\nLos gastos hormiga son pequeños consumos diarios —un café, un snack, una recarga— que parecen poco pero al mes suman bastante. Anótalos una semana y decide cuáles recortar.\n\nRevisa tu presupuesto cada mes y ajusta: si los gastos superan a los ingresos, recorta primero los gustos antes de endeudarte.'],
    );
    await this.query(
      `INSERT INTO "MaterialCapacitacion" ("capacitacionId",tipo,titulo,url,orden) VALUES ($1,'ENLACE',$2,$3,2)`,
      [c.id, 'Productos de ahorro de la Cooperativa', 'https://www.lorente.fin.ec/'],
    );
    let orden = 0;
    for (const [tipo, enunciado, opciones, correctas, tema] of [
      ['UNICA', 'En la regla 50-30-20, ¿qué porcentaje va al ahorro?', ['50 %', '30 %', '20 %'], [2], 'Regla 50-30-20'],
      ['VF', 'Un presupuesto solo sirve para personas con ingresos altos.', [], [1], 'Qué es un presupuesto'],
      ['MULTIPLE', '¿Cuáles son necesidades básicas?', ['Arriendo', 'Comida', 'Entradas al cine', 'Servicios básicos'], [0, 1, 3], 'Necesidades y gustos'],
      ['UNICA', '¿Qué son los gastos hormiga?', ['Pequeños gastos diarios que suman mucho', 'Gastos de mascotas', 'Pagos de luz y agua'], [0], 'Gastos hormiga'],
      ['UNICA', 'Si tus gastos superan tus ingresos, ¿qué haces primero?', ['Pido otro crédito', 'Recorto gastos', 'No hago nada'], [1], 'Ajustar el presupuesto'],
      ['ABIERTA', '¿Qué gasto hormiga vas a recortar este mes?', [], [], 'Gastos hormiga'],
    ])
      await this.query(
        'INSERT INTO "PreguntaCapacitacion" ("capacitacionId",tipo,enunciado,opciones,correctas,tema,orden) VALUES ($1,$2,$3,$4,$5,$6,$7)',
        [c.id, tipo, enunciado, JSON.stringify(tipo === 'VF' ? ['Verdadero', 'Falso'] : opciones), JSON.stringify(correctas), tema, ++orden],
      );
    const enDias = (dias, hora) => {
      const d = new Date(Date.now() + dias * 86400000);
      return new Date(d.toISOString().slice(0, 10) + 'T' + hora + ':00-05:00').toISOString();
    };
    await this.query(
      `INSERT INTO "Taller" (titulo,descripcion,fecha,"duracionMin",lugar,cupos,"creadoEn","actualizadoEn") VALUES ($1,$2,$3,90,$4,25,$5,$5)`,
      ['Economía circular: ahorra reutilizando', 'Ideas prácticas para reducir gastos del hogar reparando, reutilizando y reciclando. Incluye un ejercicio de presupuesto.', enDias(6, '17:00'), 'Agencia Matriz, Loja', ahora],
    );
    const hoy = new Date(Date.now() - 5 * 3600000).toISOString().slice(0, 10);
    const fin = new Date(Date.now() + 14 * 86400000).toISOString().slice(0, 10);
    await this.query(
      `INSERT INTO "Reto" (titulo,descripcion,actividad,meta,puntos,inicio,fin,"creadoEn") VALUES ($1,$2,'TRIVIA',3,60,$3,$4,$5)`,
      ['Semana de la trivia', 'Juega 3 partidas de trivia de educación financiera antes del cierre.', hoy, fin, ahora],
    );
    await this.query('INSERT INTO "Configuracion" (clave,valor) VALUES ($1,$2) ON CONFLICT (clave) DO NOTHING', ['demoSprint4', 'true']);
  }
  /**
   * Demo: la capacitación «Arma tu primer presupuesto» pasa al formato por módulos (una sola vez).
   * Reinicia el avance de esa capacitación para recorrerla desde el inicio y completa los talleres.
   */
  async sembrarAprendeModulos() {
    const [hecho] = await this.query('SELECT valor FROM "Configuracion" WHERE clave=$1', ['demoAprendeModulosV2']);
    if (hecho) return;
    const ahora = new Date().toISOString();
    await this.transaction(async (client) => {
      await this.recrearCapacitacionDemo(CAPACITACION_PRESUPUESTO, ahora, client);
      const enDias = (dias, hora) => {
        const d = new Date(Date.now() + dias * 86400000);
        return new Date(d.toISOString().slice(0, 10) + 'T' + hora + ':00-05:00').toISOString();
      };
      for (const t of TALLERES_INICIALES) {
        const datos = [t.descripcion, t.modalidad, t.lugar, t.enlace, t.duracionMin, t.cupos, t.facilitador, t.portada, JSON.stringify(t.agenda), ahora];
        const [previo] = await this.query('SELECT id FROM "Taller" WHERE titulo=$1', [t.titulo], client);
        if (previo)
          await this.query(
            `UPDATE "Taller" SET descripcion=$2,modalidad=$3,lugar=$4,enlace=$5,"duracionMin"=$6,cupos=$7,facilitador=$8,portada=$9,agenda=$10,"actualizadoEn"=$11 WHERE id=$1`,
            [previo.id, ...datos],
            client,
          );
        else
          await this.query(
            `INSERT INTO "Taller" (descripcion,modalidad,lugar,enlace,"duracionMin",cupos,facilitador,portada,agenda,"creadoEn","actualizadoEn",titulo,fecha)
             VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$10,$11,$12)`,
            [...datos, t.titulo, enDias(t.dias, t.hora)],
            client,
          );
      }
      await this.query('INSERT INTO "Configuracion" (clave,valor) VALUES ($1,$2) ON CONFLICT (clave) DO NOTHING', ['demoAprendeModulosV2', 'true'], client);
    });
  }
  /** Demo: crea (o rehace desde cero) una capacitación por módulos con su contenido de partida. */
  async recrearCapacitacionDemo(c, ahora, client) {
    let [fila] = await this.query('SELECT id FROM "Capacitacion" WHERE titulo=$1', [c.titulo], client);
    if (!fila)
      [fila] = await this.query(
        `INSERT INTO "Capacitacion" (titulo,tema,estado,"creadoEn","actualizadoEn","publicadaEn") VALUES ($1,$2,'PUBLICADA',$3,$3,$3) RETURNING id`,
        [c.titulo, c.tema, ahora],
        client,
      );
    const id = fila.id;
    for (const tabla of ['Certificado', 'IntentoCapacitacion', 'InscripcionCapacitacion', 'PreguntaCapacitacion', 'MaterialCapacitacion', 'ModuloCapacitacion'])
      await this.query(`DELETE FROM "${tabla}" WHERE "capacitacionId"=$1`, [id], client);
    await this.query(`DELETE FROM "Valoracion" WHERE actividad='CAPACITACION' AND "actividadId"=$1`, [id], client);
    await this.query(
      `UPDATE "Capacitacion" SET descripcion=$2,tema=$3,nivel=$4,"duracionMin"=$5,"puntajeMinimo"=$6,portada=$7,aprendizajes=$8,requisitos=$9,
         "mostrarRespuestas"=TRUE,estado='PUBLICADA',"actualizadoEn"=$10,"publicadaEn"=COALESCE("publicadaEn",$10) WHERE id=$1`,
      [id, c.descripcion, c.tema, c.nivel, c.duracionMin, c.puntajeMinimo, c.portada, JSON.stringify(c.aprendizajes), JSON.stringify(c.requisitos), ahora],
      client,
    );
    let ordenLeccion = 0;
    let ordenPregunta = 0;
    const pregunta = (p, moduloId) =>
      this.query(
        'INSERT INTO "PreguntaCapacitacion" ("capacitacionId","moduloId",tipo,enunciado,opciones,correctas,tema,explicacion,orden) VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9)',
        [id, moduloId, p.tipo, p.enunciado, JSON.stringify(p.opciones), JSON.stringify(p.correctas), p.tema, p.explicacion ?? '', ++ordenPregunta],
        client,
      );
    for (const [i, m] of c.modulos.entries()) {
      const [modulo] = await this.query(
        'INSERT INTO "ModuloCapacitacion" ("capacitacionId",titulo,descripcion,orden) VALUES ($1,$2,$3,$4) RETURNING id',
        [id, m.titulo, m.descripcion, i + 1],
        client,
      );
      for (const l of m.lecciones)
        await this.query(
          'INSERT INTO "MaterialCapacitacion" ("capacitacionId","moduloId",tipo,titulo,url,contenido,transcripcion,minutos,orden) VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9)',
          [id, modulo.id, l.tipo, l.titulo, l.url ?? null, l.contenido ?? null, l.transcripcion ?? '', l.minutos, ++ordenLeccion],
          client,
        );
      for (const p of m.preguntas) await pregunta(p, modulo.id);
    }
    for (const p of c.final) await pregunta(p, null);
  }
  /** Demo: agrega las capacitaciones de partida que llegaron después, cada una una sola vez. */
  async sembrarCapacitacionesNuevas() {
    const pendientes = [
      ['demoEconomiaCircular', CAPACITACION_ECONOMIA_CIRCULAR],
      ['demoCreditoResponsableV2', CAPACITACION_CREDITO],
    ];
    for (const [clave, capacitacion] of pendientes) {
      const [hecho] = await this.query('SELECT valor FROM "Configuracion" WHERE clave=$1', [clave]);
      if (hecho) continue;
      const ahora = new Date().toISOString();
      await this.transaction(async (client) => {
        await this.recrearCapacitacionDemo(capacitacion, ahora, client);
        await this.query('INSERT INTO "Configuracion" (clave,valor) VALUES ($1,$2) ON CONFLICT (clave) DO NOTHING', [clave, 'true'], client);
      });
    }
  }
  async close() {
    if (Database.#instancia === this) Database.#instancia = null;
    await this.pool.end();
  }
}
