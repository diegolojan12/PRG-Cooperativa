/**
 * Interfaz documentada de acceso a datos institucionales (RNF-24, RF-50-1).
 *
 * Toda la validación automática consulta la Cooperativa SOLO a través de esta interfaz.
 * Cambiar de réplica autorizada a una conexión directa de solo lectura exige agregar otra
 * implementación de `FuenteInstitucional` y elegirla en `crearFuenteInstitucional()`:
 * no se toca ningún otro módulo.
 *
 * Contrato de `consultar({ cuentaClave, tipoCuenta }, ahora)`:
 *   { disponible: false, causa }                         fuente caída o sin datos cargados
 *   { disponible: true, vigente: false, referencia, fecha, causa }   datos desactualizados
 *   { disponible: true, vigente: true, referencia, fecha, registro } registro = null si la cuenta no existe
 *   registro = { tipoCuenta, titularIndice, correoIndice, habilitada }
 * `cuentaClave` es la huella HMAC del número de cuenta (RNF-05); nunca viaja el número en claro.
 * No se consultan saldos ni movimientos (RNF-23).
 */
export class FuenteInstitucional {
  async consultar(_cuenta, _ahora) {
    throw new Error('Implementa consultar() en la fuente institucional.');
  }
}

/** Fuente sin configurar: deja todo Pendiente con reintento, nunca aprueba ni rechaza. */
export class FuenteNoConfigurada extends FuenteInstitucional {
  async consultar() {
    return { disponible: false, causa: 'La conexión con la base institucional aún no está configurada.' };
  }
}

/**
 * Réplica autorizada: la Cooperativa entrega un corte (CSV) que se carga con
 * `npm run db:replica`. Solo se guardan huellas: cuenta, titular y correo.
 * La vigencia se mide desde la fecha de corte con el parámetro `fuenteVigenciaHoras`.
 */
export class ReplicaInstitucional extends FuenteInstitucional {
  constructor(db) {
    super();
    this.db = db;
  }

  async vigenciaHoras(client) {
    const [fila] = await this.db.query('SELECT valor FROM "Configuracion" WHERE clave=$1', ['fuenteVigenciaHoras'], client);
    const horas = Number(fila?.valor);
    return Number.isFinite(horas) && horas > 0 ? horas : 24;
  }

  async consultar({ cuentaClave }, ahora = new Date()) {
    const [carga] = await this.db.query(
      'SELECT id,referencia,"fechaCorte" FROM "CargaInstitucional" ORDER BY id DESC LIMIT 1',
    );
    if (!carga) return { disponible: false, causa: 'La base institucional aún no está disponible. Reintentaremos automáticamente.' };
    const base = { disponible: true, referencia: carga.referencia, fecha: carga.fechaCorte };
    const vence = Date.parse(carga.fechaCorte) + (await this.vigenciaHoras()) * 3_600_000;
    if (!(vence > ahora.getTime()))
      return { ...base, vigente: false, causa: 'La información institucional está desactualizada. Reintentaremos automáticamente.' };
    const [registro] = await this.db.queryRaw(
      'SELECT "tipoCuenta","titularIndice","correoIndice",habilitada FROM "RegistroInstitucional" WHERE "cuentaIndice"=$1 AND "cargaId"=$2',
      [cuentaClave, carga.id],
    );
    return { ...base, vigente: true, registro: registro ?? null };
  }

  /**
   * Reemplaza la réplica con un corte nuevo en una sola transacción.
   * @param registros [{ identificador, tipoCuenta, numero, correo, habilitada }] datos en claro del corte
   * @param meta { referencia, fechaCorte } referencia del archivo entregado y fecha ISO del corte
   */
  async cargar(registros, { referencia, fechaCorte }) {
    if (!referencia || Number.isNaN(Date.parse(fechaCorte))) throw new Error('Indica la referencia y la fecha de corte.');
    const huella = (prefijo, valor) => this.db.datos.huella(prefijo + valor) ?? valor;
    return this.db.transaction(async (client) => {
      await this.db.query('LOCK TABLE "RegistroInstitucional" IN EXCLUSIVE MODE', [], client);
      const [carga] = await this.db.query(
        'INSERT INTO "CargaInstitucional" (referencia,"fechaCorte","cargadoEn",registros) VALUES ($1,$2,$3,$4) RETURNING id',
        [referencia, new Date(fechaCorte).toISOString(), new Date().toISOString(), registros.length],
        client,
      );
      await this.db.query('DELETE FROM "RegistroInstitucional"', [], client);
      for (const r of registros) {
        const numero = String(r.numero ?? '').trim();
        const tipo = String(r.tipoCuenta ?? '').trim().toLowerCase();
        if (!/^\d{10}$/.test(numero) || !['ahorros', 'corriente'].includes(tipo) || !r.identificador)
          throw new Error('Registro institucional inválido: ' + JSON.stringify({ ...r, numero: '***' }));
        const correo = r.correo ? String(r.correo).trim().toLowerCase() : null;
        await this.db.query(
          'INSERT INTO "RegistroInstitucional" ("cuentaIndice","tipoCuenta","titularIndice","correoIndice",habilitada,"cargaId") VALUES ($1,$2,$3,$4,$5,$6)',
          [
            huella('cuenta:', numero), tipo, huella('titular:', String(r.identificador).trim()),
            correo ? this.db.datos.correoIndice(correo) ?? correo : null,
            r.habilitada === true || /^(si|sí|true|1|habilitada)$/i.test(String(r.habilitada)), carga.id,
          ],
          client,
        );
      }
      return carga.id;
    });
  }

  /**
   * Agrega cuentas a la réplica sin reemplazar el corte (simulador de apertura de cuentas).
   * Si no hay corte vigente, se abre uno nuevo con fecha de ahora y se le pasan los registros anteriores.
   * Las cuentas que ya existen se ignoran.
   * @param registros [{ identificador, tipoCuenta, numero, correo, habilitada }]
   * @returns cantidad de cuentas agregadas
   */
  async agregar(registros, ahora = new Date()) {
    if (!registros.length) return 0;
    const huella = (prefijo, valor) => this.db.datos.huella(prefijo + valor) ?? valor;
    return this.db.transaction(async (client) => {
      await this.db.query('LOCK TABLE "RegistroInstitucional" IN EXCLUSIVE MODE', [], client);
      let [carga] = await this.db.query('SELECT id,"fechaCorte" FROM "CargaInstitucional" ORDER BY id DESC LIMIT 1', [], client);
      const vence = carga ? Date.parse(carga.fechaCorte) + (await this.vigenciaHoras(client)) * 3_600_000 : 0;
      if (!carga || !(vence > ahora.getTime())) {
        const fecha = ahora.toISOString();
        const [nueva] = await this.db.query(
          'INSERT INTO "CargaInstitucional" (referencia,"fechaCorte","cargadoEn",registros) VALUES ($1,$2,$3,0) RETURNING id',
          ['simulador-apertura', fecha, fecha],
          client,
        );
        if (carga) await this.db.query('UPDATE "RegistroInstitucional" SET "cargaId"=$1', [nueva.id], client);
        carga = nueva;
      }
      let agregadas = 0;
      for (const r of registros) {
        const numero = String(r.numero ?? '').trim();
        if (!/^\d{10}$/.test(numero) || !r.identificador) continue;
        const correo = r.correo ? String(r.correo).trim().toLowerCase() : null;
        const filas = await this.db.query(
          `INSERT INTO "RegistroInstitucional" ("cuentaIndice","tipoCuenta","titularIndice","correoIndice",habilitada,"cargaId")
           VALUES ($1,$2,$3,$4,$5,$6) ON CONFLICT ("cuentaIndice") DO NOTHING RETURNING "cuentaIndice"`,
          [
            huella('cuenta:', numero), r.tipoCuenta ?? 'ahorros', huella('titular:', String(r.identificador).trim()),
            correo ? this.db.datos.correoIndice(correo) ?? correo : null, r.habilitada !== false, carga.id,
          ],
          client,
        );
        agregadas += filas.length;
      }
      await this.db.query(
        'UPDATE "CargaInstitucional" SET registros=(SELECT COUNT(*) FROM "RegistroInstitucional" WHERE "cargaId"=$1) WHERE id=$1',
        [carga.id],
        client,
      );
      return agregadas;
    });
  }
}

/** SUMA_FUENTE_INSTITUCIONAL = replica (por defecto) | ninguna. */
export function crearFuenteInstitucional(db, tipo = process.env.SUMA_FUENTE_INSTITUCIONAL || 'replica') {
  if (tipo === 'ninguna') return new FuenteNoConfigurada();
  if (tipo === 'replica') return new ReplicaInstitucional(db);
  throw new Error('SUMA_FUENTE_INSTITUCIONAL debe ser replica o ninguna.');
}
