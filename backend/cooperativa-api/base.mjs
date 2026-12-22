import { randomInt } from 'node:crypto';
import { readFile } from 'node:fs/promises';
import pg from 'pg';
import { leerCorte } from './csv.mjs';
import {
  codigoAgencia, ErrorCooperativa, nombreAgencia, PRODUCTOS_ANTERIORES, validarVentanilla,
} from './formulario.mjs';

/** Corte de prueba con el que nace la base: personas ficticias y sus cuentas de ahorro. */
export const CORTE = new URL('../datos/cuentas-cooperativa.csv', import.meta.url);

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
ALTER TABLE socio ADD COLUMN IF NOT EXISTS numero_socio INTEGER UNIQUE;
ALTER TABLE socio ADD COLUMN IF NOT EXISTS fecha_nacimiento DATE;
COMMENT ON COLUMN socio.numero_socio IS 'Número de socio: lo recibe quien compró certificados de aportación. Vacío: es cliente';
COMMENT ON COLUMN socio.fecha_nacimiento IS 'FNACIMIENTO en los reportes de FitBank: con la cédula confirma que la persona es la titular';
CREATE SEQUENCE IF NOT EXISTS numero_socio_seq START 300000;
CREATE INDEX IF NOT EXISTS socio_correo ON socio (lower(correo));
CREATE TABLE IF NOT EXISTS deposito (
  numero_cuenta TEXT PRIMARY KEY CHECK (numero_cuenta ~ '^[0-9]{10}$'),
  identificacion TEXT NOT NULL REFERENCES socio (identificacion),
  tipo_cuenta CHAR(1) NOT NULL DEFAULT 'V' CHECK (tipo_cuenta = 'V'),
  tipo_deposito CHAR(2) NOT NULL DEFAULT 'DA' CHECK (tipo_deposito = 'DA'),
  estado_cuenta SMALLINT NOT NULL CHECK (estado_cuenta IN (1, 2, 3)),
  oficina SMALLINT, producto TEXT, producto_ahorro TEXT,
  fecha_apertura DATE,
  origen TEXT NOT NULL DEFAULT 'CORTE' CHECK (origen IN ('CORTE', 'VENTANILLA', 'VIRTUAL')),
  creada_en TIMESTAMPTZ NOT NULL DEFAULT now()
);
COMMENT ON COLUMN deposito.tipo_cuenta IS 'SEPS tabla 3: V = depósitos a la vista';
COMMENT ON COLUMN deposito.tipo_deposito IS 'SEPS tabla 57: DA = depósitos de ahorro';
COMMENT ON COLUMN deposito.oficina IS 'Código de la sucursal (CSUCURSAL en los reportes de FitBank); su nombre está en el catálogo';
COMMENT ON COLUMN deposito.estado_cuenta IS 'SEPS tabla 58: 1 activa, 2 inactiva, 3 cancelada';
CREATE INDEX IF NOT EXISTS deposito_identificacion ON deposito (identificacion);
-- La primera versión simulaba cuentas «por crear» (sin estado). En la agencia la cuenta queda abierta en
-- el momento y el reporte de la Cooperativa no tiene ese estado: se quitan, con quien solo tenía esa.
DELETE FROM deposito WHERE estado_cuenta IS NULL;
DELETE FROM socio s WHERE NOT EXISTS (SELECT 1 FROM deposito d WHERE d.identificacion = s.identificacion);
ALTER TABLE deposito ALTER COLUMN estado_cuenta SET NOT NULL;
-- La apertura en línea se quitó: la primera cuenta solo se abre en la agencia.
DROP TABLE IF EXISTS solicitud;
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

/**
 * Base de datos SIMULADA del core financiero de la Cooperativa (FitCoop). Vive en su propio esquema de PostgreSQL y solo la abre
 * el proceso de la API: SUMA no conoce estas tablas. Los datos son ficticios.
 */
export class BaseCooperativa {
  /**
   * @param {string} url  conexión a PostgreSQL
   * @param {{ esquema?: string, reloj?: () => Date }} [opciones]
   */
  constructor(url, { esquema = 'cooperativa', reloj = () => new Date() } = {}) {
    if (!/^[a-z_][a-z0-9_]{0,62}$/.test(esquema) || esquema === 'public')
      throw new Error('El esquema de la Cooperativa debe ser propio (minúsculas, números y guion bajo).');
    Object.assign(this, { esquema, reloj });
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

  /** Crea las tablas y agrega las filas del CSV que aún no estén (no pisa lo ya registrado). */
  async iniciar(corte = CORTE) {
    const registros = leerCorte(await readFile(corte, 'utf8'));
    await this.transaccion(async (c) => {
      await c.query('SELECT pg_advisory_xact_lock(15274100)');
      await c.query('CREATE SCHEMA IF NOT EXISTS ' + this.esquema);
      await c.query(MIGRACION);
      await this.oficinaComoCodigo(c);
      await c.query(TABLAS);
      for (const r of registros) {
        await c.query(
          'INSERT INTO socio (identificacion,nombres,apellidos,correo,celular,numero_socio,fecha_nacimiento) VALUES ($1,$2,$3,$4,$5,$6,$7) ON CONFLICT DO NOTHING',
          [r.cedula, r.nombre, r.apellidos ?? '', r.correo, r.telefono, r.numeroSocio ? Number(r.numeroSocio) : null, r.nacimiento],
        );
        // Una base creada antes no tenía la fecha de nacimiento: se completa.
        await c.query('UPDATE socio SET fecha_nacimiento=$2 WHERE identificacion=$1 AND fecha_nacimiento IS NULL', [r.cedula, r.nacimiento]);
        // Tres filas no traen número de cuenta: solo se crea si la persona aún no tiene cuenta.
        if (!r.numero && (await this.filas('SELECT 1 FROM deposito WHERE identificacion=$1', [r.cedula], c)).length) continue;
        await c.query(
          `INSERT INTO deposito (numero_cuenta,identificacion,oficina,producto,producto_ahorro,estado_cuenta,fecha_apertura)
           VALUES ($1,$2,$3,$4,$5,$6,$7) ON CONFLICT DO NOTHING`,
          [r.numero ?? (await this.numeroLibre(c)), r.cedula, codigoAgencia(r.agencia), r.producto, r.productoAhorro,
            r.estado, r.fecha],
        );
      }
      await this.productosReales(registros, c);
    });
    return registros.length;
  }
  /** La primera versión guardaba el nombre de la agencia; FitBank guarda el código de la sucursal. */
  async oficinaComoCodigo(c) {
    const [col] = await this.filas(
      `SELECT data_type FROM information_schema.columns WHERE table_schema=$1 AND table_name='deposito' AND column_name='oficina'`,
      [this.esquema], c,
    );
    if (col?.data_type !== 'text') return;
    const nombres = (await this.filas('SELECT DISTINCT oficina FROM deposito WHERE oficina IS NOT NULL', [], c)).map((f) => f.oficina);
    const casos = nombres.map((n) => `WHEN '${n.replaceAll("'", "''")}' THEN ${codigoAgencia(n) ?? 'NULL'}`).join(' ');
    await c.query(`ALTER TABLE deposito ALTER COLUMN oficina TYPE SMALLINT USING (${casos ? `CASE oficina ${casos} END` : 'NULL'})`);
  }
  /**
   * La primera versión no tenía número de socio y usaba 4 productos inventados: completa el número desde
   * el CSV y pasa cada cuenta a su producto real (el de socio o el de cliente, según el número).
   */
  async productosReales(registros, c) {
    for (const r of registros.filter((x) => x.numeroSocio))
      await c.query('UPDATE socio SET numero_socio=$2 WHERE identificacion=$1 AND numero_socio IS NULL', [r.cedula, Number(r.numeroSocio)]);
    for (const [anterior, [deSocio, deCliente]] of Object.entries(PRODUCTOS_ANTERIORES))
      await c.query(
        `UPDATE deposito d SET producto_ahorro = CASE WHEN s.numero_socio IS NULL THEN $3 ELSE $2 END
           FROM socio s WHERE s.identificacion = d.identificacion AND d.producto_ahorro = $1`,
        [anterior, deSocio, deCliente],
      );
  }
  /** Borra la base simulada y la vuelve a cargar desde el CSV. */
  async reiniciar(corte = CORTE) {
    await this.pool.query('DROP SCHEMA IF EXISTS ' + this.esquema + ' CASCADE');
    return this.iniciar(corte);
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
   *   SIN_CUENTA_ACTIVA   tuvo una cuenta, hoy inactiva o cancelada
   *   NO_REGISTRADO       no aparece
   *   DATOS_NO_COINCIDEN  la cédula existe, pero falta su fecha de nacimiento o no es la registrada
   * `coincidencia` dice cómo se la encontró: CEDULA (confirmada con la fecha de nacimiento) o CORREO, que
   * solo se busca si no llega la cédula. No se comparan correo ni celular: las personas los cambian.
   * `vinculo`: SOCIO si compró certificados de aportación (tiene número de socio) o CLIENTE si no; solo
   * cuando la cédula está confirmada, porque el vínculo no se cuenta a otra persona.
   * `abiertaEn`: primera cuenta hoy activa. `clienteDesde`: primera cuenta que tuvo, aunque hoy esté
   * inactiva o cancelada; así se sabe si ya era cliente.
   * @param {{ cedula?: string, fechaNacimiento?: string, correo?: string }[]} personas
   */
  async verificar(personas, operacion) {
    const cedulas = personas.map((p) => p.cedula).filter(Boolean);
    const correos = personas.map((p) => p.correo?.toLowerCase()).filter(Boolean);
    const filas = await this.filas(
      `SELECT s.identificacion, lower(s.correo) AS correo, to_char(s.fecha_nacimiento,'YYYY-MM-DD') AS nacimiento, s.numero_socio IS NOT NULL AS "esSocio",
              coalesce(bool_or(d.estado_cuenta=1), false) AS activa,
              to_char(min(d.fecha_apertura) FILTER (WHERE d.estado_cuenta=1),'YYYY-MM-DD') AS abierta,
              to_char(min(d.fecha_apertura),'YYYY-MM-DD') AS desde
         FROM socio s JOIN deposito d USING (identificacion)
        WHERE s.identificacion = ANY($1) OR lower(s.correo) = ANY($2) GROUP BY s.identificacion, s.numero_socio`,
      [cedulas, correos],
    );
    const porCedula = new Map(filas.map((f) => [f.identificacion, f]));
    const porCorreo = new Map(filas.filter((f) => f.correo).map((f) => [f.correo, f]));
    const respuesta = (f, coincidencia) => ({
      estado: f.activa ? 'SOCIO' : 'SIN_CUENTA_ACTIVA', coincidencia,
      vinculo: coincidencia === 'CEDULA' ? (f.esSocio ? 'SOCIO' : 'CLIENTE') : null,
      abiertaEn: f.activa ? f.abierta : null, clienteDesde: f.desde ?? null,
    });
    const sinDatos = (estado) => ({ estado, coincidencia: null, vinculo: null, abiertaEn: null, clienteDesde: null });
    const resultados = personas.map((p) => {
      if (p.cedula) {
        const propio = porCedula.get(p.cedula);
        if (!propio) return sinDatos('NO_REGISTRADO');
        return propio.nacimiento && propio.nacimiento === p.fechaNacimiento ? respuesta(propio, 'CEDULA') : sinDatos('DATOS_NO_COINCIDEN');
      }
      const otro = porCorreo.get(p.correo?.toLowerCase());
      return otro ? respuesta(otro, 'CORREO') : sinDatos('NO_REGISTRADO');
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
    if ((await this.filas('SELECT 1 FROM deposito WHERE identificacion=$1', [f.cedula], c)).length)
      throw new ErrorCooperativa('Esta persona ya tiene una cuenta en la Cooperativa.', 409, { cedula: 'Esta cédula ya está registrada.' });
    await c.query(
      `INSERT INTO socio (identificacion,nombres,apellidos,correo,celular,numero_socio,fecha_nacimiento)
       VALUES ($1,$2,$3,$4,$5,CASE WHEN $6 THEN nextval('numero_socio_seq') END,$7)
       ON CONFLICT (identificacion) DO UPDATE SET nombres=$2,apellidos=$3,correo=$4,celular=$5,fecha_nacimiento=$7,
         numero_socio=coalesce(socio.numero_socio, EXCLUDED.numero_socio)`,
      [f.cedula, f.nombre, f.apellidos, f.correo, f.telefono, Boolean(f.haceSocio), f.fechaNacimiento],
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
  /**
   * Un cliente compra sus certificados de aportación en la agencia y pasa a ser socio: recibe su número.
   * @returns {{ numeroSocio: number, nombre: string }}
   */
  async hacerSocio(cedula) {
    const [fila] = await this.filas(
      `UPDATE socio SET numero_socio=coalesce(numero_socio, nextval('numero_socio_seq'))
        WHERE identificacion=$1 AND EXISTS (SELECT 1 FROM deposito d WHERE d.identificacion=socio.identificacion AND d.estado_cuenta=1)
        RETURNING numero_socio AS "numeroSocio", nombres || ' ' || apellidos AS nombre`,
      [String(cedula ?? '')],
    );
    if (!fila)
      throw new ErrorCooperativa('Solo quien tiene una cuenta activa puede comprar certificados de aportación.', 404, {
        cedula: 'No hay una cuenta activa con esta cédula.',
      });
    return fila;
  }
  /** Datos de la pantalla de ventanilla (solo la ve el personal, en el equipo de la Cooperativa). */
  async resumenVentanilla() {
    const [totales] = await this.filas(
      `SELECT count(*) FILTER (WHERE estado_cuenta=1)::int AS activas FROM deposito`,
    );
    const columnas = `d.numero_cuenta AS numero, s.nombres || ' ' || s.apellidos AS nombre, s.identificacion AS cedula, s.correo, d.oficina AS agencia, d.origen, s.numero_socio AS "numeroSocio"`;
    const conNombre = (lista) => lista.map((c) => ({ ...c, agencia: nombreAgencia(c.agencia) }));
    return {
      ...totales,
      recientes: conNombre(await this.filas(`SELECT ${columnas} FROM deposito d JOIN socio s USING (identificacion) WHERE d.origen<>'CORTE' ORDER BY d.creada_en DESC LIMIT 8`)),
      consultas: await this.filas('SELECT fecha,operacion,personas,socios FROM consulta ORDER BY id DESC LIMIT 8'),
    };
  }
}
