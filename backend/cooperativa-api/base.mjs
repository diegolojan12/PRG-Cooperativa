import { randomBytes, randomInt } from 'node:crypto';
import { readFile } from 'node:fs/promises';
import pg from 'pg';
import { leerCorte } from './csv.mjs';
import { ErrorCooperativa, validarSolicitud, validarVentanilla } from './formulario.mjs';

/** Cortes de prueba con los que nace la base: clientes (creados y por crear) y cuentas activas. */
export const CORTES = ['clientes-cooperativa.csv', 'cuentas-ahorro-activas.csv'].map(
  (nombre) => new URL('../datos/' + nombre, import.meta.url),
);

/**
 * Tablas del core simulado. FitCoop no publica las suyas, así que las columnas usan los nombres y
 * códigos que la SEPS exige reportar a toda cooperativa: estructura S01 (socios, manual v4.0) y
 * D01 (depósitos, manual v10.0). El correo y el celular no están en S01: son los datos de contacto
 * de la ficha. No hay saldos ni movimientos porque SUMA no debe conocerlos (RNF-23).
 */
const TABLAS = `
CREATE TABLE IF NOT EXISTS socio (
  identificacion TEXT PRIMARY KEY CHECK (identificacion ~ '^[0-9]{10}$'),
  tipo_identificacion CHAR(1) NOT NULL DEFAULT 'C' CHECK (tipo_identificacion = 'C'),
  nombres TEXT NOT NULL, apellidos TEXT NOT NULL DEFAULT '', correo TEXT, celular TEXT,
  creado_en TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS socio_correo ON socio (lower(correo));
CREATE TABLE IF NOT EXISTS deposito (
  numero_cuenta TEXT PRIMARY KEY CHECK (numero_cuenta ~ '^[0-9]{10}$'),
  identificacion TEXT NOT NULL REFERENCES socio (identificacion),
  tipo_cuenta CHAR(1) NOT NULL DEFAULT 'V' CHECK (tipo_cuenta = 'V'),
  tipo_deposito CHAR(2) NOT NULL DEFAULT 'DA' CHECK (tipo_deposito = 'DA'),
  estado_cuenta SMALLINT CHECK (estado_cuenta IN (1, 2, 3)),
  oficina TEXT, producto TEXT, producto_ahorro TEXT,
  fecha_apertura DATE,
  origen TEXT NOT NULL DEFAULT 'CORTE' CHECK (origen IN ('CORTE', 'VENTANILLA', 'VIRTUAL')),
  creada_en TIMESTAMPTZ NOT NULL DEFAULT now()
);
COMMENT ON COLUMN deposito.tipo_cuenta IS 'SEPS tabla 3: V = depósitos a la vista';
COMMENT ON COLUMN deposito.tipo_deposito IS 'SEPS tabla 57: DA = depósitos de ahorro';
COMMENT ON COLUMN deposito.estado_cuenta IS 'SEPS tabla 58: 1 activa, 2 inactiva, 3 cancelada. Vacío: en trámite, aún no abierta';
CREATE INDEX IF NOT EXISTS deposito_identificacion ON deposito (identificacion);
CREATE TABLE IF NOT EXISTS solicitud (
  id TEXT PRIMARY KEY,
  estado TEXT NOT NULL CHECK (estado IN ('RECIBIDA', 'EN_VERIFICACION', 'APROBADA', 'RECHAZADA')),
  datos JSONB NOT NULL, numero_cuenta TEXT, motivo TEXT,
  creada_en TIMESTAMPTZ NOT NULL, verificacion_en TIMESTAMPTZ NOT NULL, aprobar_en TIMESTAMPTZ NOT NULL,
  resuelta_en TIMESTAMPTZ
);
CREATE UNIQUE INDEX IF NOT EXISTS solicitud_abierta ON solicitud ((datos->>'cedula'))
  WHERE estado IN ('RECIBIDA', 'EN_VERIFICACION');
CREATE TABLE IF NOT EXISTS consulta (
  id SERIAL PRIMARY KEY, fecha TIMESTAMPTZ NOT NULL, operacion TEXT NOT NULL,
  personas INTEGER NOT NULL, socios INTEGER NOT NULL
);`;

/** Convierte las tablas de la primera versión (cliente y cuenta) sin perder lo registrado en la demostración. */
const MIGRACION = `
DO $$ BEGIN
  IF to_regclass('cliente') IS NOT NULL AND to_regclass('socio') IS NULL THEN
    ALTER TABLE cliente RENAME TO socio;
    ALTER TABLE socio RENAME COLUMN cedula TO identificacion;
    ALTER TABLE socio RENAME COLUMN nombre TO nombres;
    ALTER TABLE socio RENAME COLUMN telefono TO celular;
    ALTER TABLE socio ADD COLUMN tipo_identificacion CHAR(1) NOT NULL DEFAULT 'C' CHECK (tipo_identificacion = 'C');
    ALTER INDEX cliente_correo RENAME TO socio_correo;
    ALTER TABLE cuenta RENAME TO deposito;
    ALTER TABLE deposito RENAME COLUMN numero TO numero_cuenta;
    ALTER TABLE deposito RENAME COLUMN cedula TO identificacion;
    ALTER TABLE deposito RENAME COLUMN agencia TO oficina;
    ALTER TABLE deposito
      ADD COLUMN tipo_cuenta CHAR(1) NOT NULL DEFAULT 'V' CHECK (tipo_cuenta = 'V'),
      ADD COLUMN tipo_deposito CHAR(2) NOT NULL DEFAULT 'DA' CHECK (tipo_deposito = 'DA'),
      ADD COLUMN estado_cuenta SMALLINT CHECK (estado_cuenta IN (1, 2, 3));
    UPDATE deposito SET estado_cuenta = 1 WHERE estado = 'ACTIVA';
    ALTER TABLE deposito DROP COLUMN estado;
    ALTER INDEX cuenta_cedula RENAME TO deposito_identificacion;
  END IF;
END $$;`;

/** Fecha calendario de Ecuador continental (UTC−5). */
const diaEcuador = (fecha) => new Date(fecha.getTime() - 5 * 3_600_000).toISOString().slice(0, 10);
/** SEPS tabla 58. */
const ACTIVA = 1;
const iso = (v) => (v ? new Date(v).toISOString() : null);

/**
 * Base de datos SIMULADA del core financiero de la Cooperativa (FitCoop). Vive en su propio esquema de PostgreSQL y solo la abre
 * el proceso de la API: SUMA no conoce estas tablas. Los datos son ficticios.
 */
export class BaseCooperativa {
  /**
   * @param {string} url  conexión a PostgreSQL
   * @param {{ esquema?: string, esperaMs?: number, reloj?: () => Date }} [opciones]
   *   esperaMs: tiempo hasta aprobar una solicitud virtual
   */
  constructor(url, { esquema = 'cooperativa', esperaMs = 60_000, reloj = () => new Date() } = {}) {
    if (!/^[a-z_][a-z0-9_]{0,62}$/.test(esquema) || esquema === 'public')
      throw new Error('El esquema de la Cooperativa debe ser propio (minúsculas, números y guion bajo).');
    Object.assign(this, { esquema, esperaMs, reloj });
    this.pool = new pg.Pool({ connectionString: url, max: 5, options: '-c search_path=' + esquema });
  }
  async filas(sql, valores = [], cliente = this.pool) {
    return (await cliente.query(sql, valores)).rows;
  }
  async transaccion(trabajo) {
    const cliente = await this.pool.connect();
    try {
      await cliente.query('BEGIN');
      const r = await trabajo(cliente);
      await cliente.query('COMMIT');
      return r;
    } catch (error) {
      await cliente.query('ROLLBACK');
      throw error;
    } finally {
      cliente.release();
    }
  }
  cerrar() {
    return this.pool.end();
  }

  /** Crea las tablas y agrega las filas de los CSV que aún no estén (no pisa lo ya registrado). */
  async iniciar(cortes = CORTES) {
    const registros = [];
    for (const corte of cortes) registros.push(...leerCorte(await readFile(corte, 'utf8')));
    await this.transaccion(async (c) => {
      await c.query('SELECT pg_advisory_xact_lock(15274100)');
      await c.query('CREATE SCHEMA IF NOT EXISTS ' + this.esquema);
      await c.query(MIGRACION);
      await c.query(TABLAS);
      for (const r of registros) {
        await c.query(
          'INSERT INTO socio (identificacion,nombres,apellidos,correo,celular) VALUES ($1,$2,$3,$4,$5) ON CONFLICT DO NOTHING',
          [r.cedula, r.nombre, r.apellidos ?? '', r.correo, r.telefono],
        );
        // El corte de clientes no trae número: solo se crea si la persona aún no tiene cuenta.
        if (!r.numero && (await this.filas('SELECT 1 FROM deposito WHERE identificacion=$1', [r.cedula], c)).length) continue;
        await c.query(
          `INSERT INTO deposito (numero_cuenta,identificacion,oficina,producto,producto_ahorro,estado_cuenta,fecha_apertura)
           VALUES ($1,$2,$3,$4,$5,$6,$7) ON CONFLICT DO NOTHING`,
          [r.numero ?? (await this.numeroLibre(c)), r.cedula, r.agencia, r.producto, r.productoAhorro,
            r.activa ? ACTIVA : null, r.fecha],
        );
      }
    });
    return registros.length;
  }
  /** Borra la base simulada y la vuelve a cargar desde los CSV. */
  async reiniciar(cortes = CORTES) {
    await this.pool.query('DROP SCHEMA IF EXISTS ' + this.esquema + ' CASCADE');
    return this.iniciar(cortes);
  }
  async numeroLibre(c) {
    for (;;) {
      const numero = '4' + randomInt(100_000_000, 1_000_000_000);
      if (!(await this.filas('SELECT 1 FROM deposito WHERE numero_cuenta=$1', [numero], c)).length) return numero;
    }
  }

  /* ---------- Consulta de socios ---------- */
  /**
   * Responde el estado de cada persona, en el mismo orden, sin devolver datos personales.
   *   SOCIO               tiene una cuenta activa
   *   EN_TRAMITE          está registrada pero su cuenta aún no se activa
   *   SIN_CUENTA_ACTIVA   tuvo una cuenta, hoy inactiva o cancelada
   *   NO_REGISTRADO       no aparece
   *   DATOS_NO_COINCIDEN  la cédula existe, pero ni el correo ni el celular son los registrados
   * `coincidencia` dice cómo se la encontró: CEDULA (confirmada con correo o celular) o CORREO.
   * @param {{ cedula?: string, correo?: string, celular?: string }[]} personas
   */
  async verificar(personas, operacion) {
    const cedulas = personas.map((p) => p.cedula).filter(Boolean);
    const correos = personas.map((p) => p.correo?.toLowerCase()).filter(Boolean);
    const filas = await this.filas(
      `SELECT s.identificacion, lower(s.correo) AS correo, s.celular,
              coalesce(bool_or(d.estado_cuenta=1), false) AS activa, bool_or(d.estado_cuenta IS NULL) AS "enTramite",
              to_char(min(d.fecha_apertura) FILTER (WHERE d.estado_cuenta=1),'YYYY-MM-DD') AS abierta
         FROM socio s JOIN deposito d USING (identificacion)
        WHERE s.identificacion = ANY($1) OR lower(s.correo) = ANY($2) GROUP BY s.identificacion`,
      [cedulas, correos],
    );
    const porCedula = new Map(filas.map((f) => [f.identificacion, f]));
    const porCorreo = new Map(filas.filter((f) => f.correo).map((f) => [f.correo, f]));
    const respuesta = (f, coincidencia) => ({
      estado: f.activa ? 'SOCIO' : f.enTramite ? 'EN_TRAMITE' : 'SIN_CUENTA_ACTIVA', coincidencia, abiertaEn: f.activa ? f.abierta : null,
    });
    const resultados = personas.map((p) => {
      const correo = p.correo?.toLowerCase();
      const propio = p.cedula ? porCedula.get(p.cedula) : null;
      if (propio) {
        if ((correo && propio.correo === correo) || (p.celular && propio.celular === p.celular)) return respuesta(propio, 'CEDULA');
        return { estado: 'DATOS_NO_COINCIDEN', coincidencia: null, abiertaEn: null };
      }
      const otro = correo ? porCorreo.get(correo) : null;
      return otro ? respuesta(otro, 'CORREO') : { estado: 'NO_REGISTRADO', coincidencia: null, abiertaEn: null };
    });
    // Registro de uso: cuántas personas, nunca quiénes.
    await this.pool.query('INSERT INTO consulta (fecha,operacion,personas,socios) VALUES ($1,$2,$3,$4)', [
      this.reloj(), operacion, personas.length, resultados.filter((r) => r.estado === 'SOCIO').length,
    ]);
    return resultados;
  }

  /* ---------- Apertura de cuentas ---------- */
  async crearCuenta(f, origen, c) {
    // Dos aperturas simultáneas de la misma persona se atienden una por una.
    await c.query('SELECT pg_advisory_xact_lock(15274101, hashtext($1))', [f.cedula]);
    const previas = await this.filas('SELECT estado_cuenta FROM deposito WHERE identificacion=$1', [f.cedula], c);
    if (previas.length)
      throw new ErrorCooperativa(
        previas.some((d) => d.estado_cuenta === null)
          ? 'Esta persona ya tiene una cuenta en trámite. Actívala desde la lista.'
          : 'Esta persona ya tiene una cuenta en la Cooperativa.',
        409, { cedula: 'Esta cédula ya está registrada.' },
      );
    await c.query(
      `INSERT INTO socio (identificacion,nombres,apellidos,correo,celular) VALUES ($1,$2,$3,$4,$5)
       ON CONFLICT (identificacion) DO UPDATE SET nombres=$2,apellidos=$3,correo=$4,celular=$5`,
      [f.cedula, f.nombre, f.apellidos, f.correo, f.telefono],
    );
    const numero = await this.numeroLibre(c);
    await c.query(
      `INSERT INTO deposito (numero_cuenta,identificacion,oficina,producto,producto_ahorro,estado_cuenta,fecha_apertura,origen,creada_en)
       VALUES ($1,$2,$3,$4,$5,1,$6,$7,$8)`,
      [numero, f.cedula, f.agencia, f.producto, f.productoAhorro, diaEcuador(this.reloj()), origen, this.reloj()],
    );
    return numero;
  }
  /** En persona: el empleado de la agencia registra a la persona y la cuenta queda activa. */
  async abrirEnVentanilla(datos) {
    const f = validarVentanilla(datos);
    const numero = await this.transaccion((c) => this.crearCuenta(f, 'VENTANILLA', c));
    return { numero, nombre: f.nombre + ' ' + f.apellidos };
  }
  /** Activa una cuenta que estaba "por crear" (En trámite). */
  async activar(numero) {
    const [fila] = await this.filas(
      `UPDATE deposito SET estado_cuenta=1, fecha_apertura=$2 WHERE numero_cuenta=$1 AND estado_cuenta IS NULL RETURNING numero_cuenta AS numero`,
      [String(numero), diaEcuador(this.reloj())],
    );
    if (!fila) throw new ErrorCooperativa('Esa cuenta no existe o ya está activa.', 404);
    return { numero: fila.numero };
  }

  /** Formulario virtual (solo demostración): se aprueba solo al vencer el tiempo de espera. */
  async solicitar(datos) {
    const f = validarSolicitud(datos);
    await this.procesarSolicitudes();
    if ((await this.filas('SELECT 1 FROM deposito WHERE identificacion=$1', [f.cedula])).length)
      throw new ErrorCooperativa('Ya tienes una cuenta en la Cooperativa.', 409, { cedula: 'Esta cédula ya está registrada en la Cooperativa.' });
    const ahora = this.reloj();
    const despues = (ms) => new Date(ahora.getTime() + ms);
    const [fila] = await this.filas(
      `INSERT INTO solicitud (id,estado,datos,creada_en,verificacion_en,aprobar_en) VALUES ($1,'RECIBIDA',$2,$3,$4,$5)
       ON CONFLICT DO NOTHING RETURNING *`,
      [randomBytes(12).toString('hex'), f, ahora, despues(Math.round(this.esperaMs / 3)), despues(this.esperaMs)],
    );
    if (!fila)
      throw new ErrorCooperativa('Ya hay una solicitud de apertura en curso con esta cédula.', 409, {
        cedula: 'Espera la respuesta de tu solicitud anterior.',
      });
    return this.vistaSolicitud(fila);
  }
  async consultarSolicitud(id) {
    await this.procesarSolicitudes();
    const [fila] = await this.filas('SELECT * FROM solicitud WHERE id=$1', [String(id)]);
    if (!fila) throw new ErrorCooperativa('No encontramos esa solicitud de apertura.', 404);
    return this.vistaSolicitud(fila);
  }
  async procesarSolicitudes() {
    const ahora = this.reloj();
    await this.pool.query(`UPDATE solicitud SET estado='EN_VERIFICACION' WHERE estado='RECIBIDA' AND verificacion_en<=$1`, [ahora]);
    const listas = await this.filas(`SELECT id FROM solicitud WHERE estado='EN_VERIFICACION' AND aprobar_en<=$1`, [ahora]);
    for (const { id } of listas)
      await this.transaccion(async (c) => {
        const [s] = await this.filas(`SELECT * FROM solicitud WHERE id=$1 AND estado='EN_VERIFICACION' FOR UPDATE`, [id], c);
        if (!s) return;
        let numero = null;
        let motivo = null;
        try {
          numero = await this.crearCuenta(s.datos, 'VIRTUAL', c);
        } catch (error) {
          if (!(error instanceof ErrorCooperativa)) throw error;
          motivo = error.message;
        }
        await c.query('UPDATE solicitud SET estado=$2,numero_cuenta=$3,motivo=$4,resuelta_en=$5 WHERE id=$1', [
          id, numero ? 'APROBADA' : 'RECHAZADA', numero, motivo, ahora,
        ]);
      });
  }
  /** Vista de una solicitud: sin cédula, correo ni teléfono. */
  vistaSolicitud(s) {
    const final = s.estado === 'APROBADA' || s.estado === 'RECHAZADA';
    return {
      id: s.id, estado: s.estado, nombre: s.datos.nombre.split(' ')[0], agencia: s.datos.agencia,
      producto: s.datos.producto, productoAhorro: s.datos.productoAhorro,
      creadaEn: iso(s.creada_en), verificacionEn: iso(s.verificacion_en), aprobarEn: iso(s.aprobar_en),
      resueltaEn: iso(s.resuelta_en), motivo: s.motivo,
      segundosRestantes: final ? 0 : Math.max(0, Math.ceil((+s.aprobar_en - this.reloj()) / 1000)),
      numeroCuenta: s.numero_cuenta ? '••••' + s.numero_cuenta.slice(-4) : null,
    };
  }

  /** Datos de la pantalla de ventanilla (solo la ve el personal, en el equipo de la Cooperativa). */
  async resumenVentanilla() {
    await this.procesarSolicitudes();
    const [totales] = await this.filas(
      `SELECT count(*) FILTER (WHERE estado_cuenta=1)::int AS activas, count(*) FILTER (WHERE estado_cuenta IS NULL)::int AS "enTramite" FROM deposito`,
    );
    const columnas = `d.numero_cuenta AS numero, s.nombres || ' ' || s.apellidos AS nombre, s.identificacion AS cedula, s.correo, d.oficina AS agencia, d.origen`;
    return {
      ...totales,
      porCrear: await this.filas(`SELECT ${columnas} FROM deposito d JOIN socio s USING (identificacion) WHERE d.estado_cuenta IS NULL ORDER BY d.creada_en, d.numero_cuenta`),
      recientes: await this.filas(`SELECT ${columnas} FROM deposito d JOIN socio s USING (identificacion) WHERE d.origen<>'CORTE' ORDER BY d.creada_en DESC LIMIT 8`),
      consultas: await this.filas('SELECT fecha,operacion,personas,socios FROM consulta ORDER BY id DESC LIMIT 8'),
    };
  }
}
