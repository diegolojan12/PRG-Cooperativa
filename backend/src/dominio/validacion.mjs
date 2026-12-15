import { CuentaCooperativa } from './acceso.mjs';
import { ESTADOS_ABIERTOS, ESTADOS_REFERIDO, Referido } from './referidos.mjs';
import { TurnosVerificacion } from './turnos.mjs';

/**
 * Validación automática de cuentas y referidos (revisión de auditoría 2026-11-26).
 * RF-05-4, RF-11-4, RF-50, RF-50-2 · HU-015, HU-016, HU-021.
 *
 * Este módulo contiene solo reglas: no consulta la base ni la fuente institucional.
 * La fuente se usa a través de la interfaz de infraestructura/fuente-institucional.mjs (RNF-24)
 * y la orquestación transaccional vive en ValidacionAutomatica (servicio de este mismo archivo).
 */

/** Versión de la regla que queda en la bitácora con cada intento (RF-42-1). */
export const REGLA_VALIDACION = 'v1 · cuenta, tipo, condición habilitada y titular por correo confirmado';
/** Versión de la regla de referidos (API de la Cooperativa por cédula). */
export const REGLA_REFERIDO = 'v3 · API de la Cooperativa por cédula y contacto: no cliente → enlace → cuenta activa nueva';

/**
 * REQUISITO: falta un dato que debe completar la persona (se reevalúa cuando lo completa).
 * TECNICA: la fuente no respondió o no está vigente (se reintenta automáticamente).
 * INCUMPLIMIENTO: la fuente vigente confirmó que no cumple (estado Rechazado).
 */
export const TIPO_CAUSA = Object.freeze({
  REQUISITO: 'REQUISITO',
  TECNICA: 'TECNICA',
  INCUMPLIMIENTO: 'INCUMPLIMIENTO',
});

export class ResultadoValidacion {
  constructor(estado, tipoCausa = null, causa = null) {
    Object.assign(this, { estado, tipoCausa, causa });
    Object.freeze(this);
  }
  static aprobado() {
    return new ResultadoValidacion('APROBADO');
  }
  static pendiente(tipoCausa, causa) {
    return new ResultadoValidacion('PENDIENTE', tipoCausa, causa);
  }
  static rechazado(causa) {
    return new ResultadoValidacion('RECHAZADO', TIPO_CAUSA.INCUMPLIMIENTO, causa);
  }
  /** Estado de referido distinto de Aprobado/Pendiente (Inicial, En revisión, Exitoso). */
  static referido(estado, tipoCausa = null, causa = null) {
    return new ResultadoValidacion(estado, tipoCausa, causa);
  }
  get esFinal() {
    return ['APROBADO', 'RECHAZADO', ESTADOS_REFERIDO.EXITOSO].includes(this.estado);
  }
  get reintentar() {
    return this.tipoCausa === TIPO_CAUSA.TECNICA;
  }
}

/**
 * RF-50-1: compara tipo, número, condición habilitada y titular contra la fuente vigente.
 * El titular se reconoce porque el correo registrado en la Cooperativa coincide con el correo
 * de SUMA ya confirmado (RF-02). Nunca se acepta como evidencia un dato declarado sin confirmar
 * ni la coincidencia de nombres.
 */
export class ReglaCuentaInstitucional {
  /**
   * @param solicitud {{ activo, correoVerificado, correoClave, tipoCuenta }}
   * @param consulta  {{ disponible, vigente, causa?, registro? }} respuesta de FuenteInstitucional
   */
  static evaluar(solicitud, consulta) {
    if (!solicitud.activo) return ResultadoValidacion.rechazado('La cuenta de SUMA está dada de baja.');
    if (!solicitud.correoVerificado)
      return ResultadoValidacion.pendiente(
        TIPO_CAUSA.REQUISITO,
        'Confirma tu correo para validar que eres el titular de la cuenta.',
      );
    if (!consulta?.disponible)
      return ResultadoValidacion.pendiente(
        TIPO_CAUSA.TECNICA,
        consulta?.causa || 'La base institucional no respondió. Reintentaremos automáticamente.',
      );
    if (!consulta.vigente)
      return ResultadoValidacion.pendiente(
        TIPO_CAUSA.TECNICA,
        consulta.causa || 'La información institucional no está vigente. Reintentaremos automáticamente.',
      );
    const registro = consulta.registro;
    if (!registro) return ResultadoValidacion.rechazado('La cuenta no existe en la Cooperativa.');
    if (registro.tipoCuenta !== solicitud.tipoCuenta)
      return ResultadoValidacion.rechazado('El tipo de cuenta no coincide con el registrado en la Cooperativa.');
    if (!registro.correoIndice || registro.correoIndice !== solicitud.correoClave)
      return ResultadoValidacion.rechazado('La cuenta pertenece a otro titular.');
    if (!registro.habilitada) return ResultadoValidacion.rechazado('La cuenta no está habilitada en la Cooperativa.');
    return ResultadoValidacion.aprobado();
  }
}

/**
 * Nueva lógica de referidos: la persona referida NO puede ser cliente de la Cooperativa.
 * Se consulta la API de la Cooperativa por cédula:
 *  - si ya era cliente antes de ser referida, no se puede referir (Rechazado);
 *  - si no lo es, se le envía el enlace de apertura y queda En revisión de cuenta;
 *  - cuando su cédula aparece con la cuenta activa y el correo o celular coinciden, es Exitoso;
 *  - si aparece con la cuenta inactiva o vence el plazo, queda Rechazado.
 */
export class ReglaReferido {
  /**
   * @param persona        usuario de SUMA de la persona (o null si aún no se registra)
   * @param socio          socio referidor
   * @param consulta       respuesta de BaseClientes.buscar
   * @param estadoActual   estado guardado del referido (para conservarlo ante fallas técnicas)
   * @param linkEnviadoEn  fecha en que se envió el enlace de apertura (o null)
   * @param referidoEn     fecha en que la persona fue referida
   * @param plazoVencido   true si pasó el plazo para abrir la cuenta
   * @param plazoDias      días de plazo (para el mensaje)
   */
  static evaluar({ persona, socio, consulta, estadoActual, linkEnviadoEn, referidoEn = null, plazoVencido = false, plazoDias = 30 }) {
    const { INICIAL, EN_REVISION, EXITOSO } = ESTADOS_REFERIDO;
    if (!socio?.activo || !CuentaCooperativa.estaAprobada(socio.cuentaEstado))
      return ResultadoValidacion.rechazado('El socio referidor ya no está habilitado.');
    if (persona && persona.id === socio.id) return ResultadoValidacion.rechazado('No se permite referirse a uno mismo.');
    if (persona && !persona.activo) return ResultadoValidacion.rechazado('La persona dio de baja su cuenta.');
    if (!consulta?.disponible)
      return ResultadoValidacion.referido(
        ESTADOS_ABIERTOS.includes(estadoActual) ? estadoActual : INICIAL,
        TIPO_CAUSA.TECNICA,
        consulta?.causa || 'La base de clientes de la Cooperativa no respondió. Reintentaremos automáticamente.',
      );
    const cliente = consulta.cliente;
    // Una cuenta abierta antes de la invitación tampoco cuenta, aunque la cédula se corrija después.
    const yaEraCliente = !!cliente?.abiertaEn && !!referidoEn && cliente.abiertaEn < hoyEcuador(new Date(referidoEn));
    if (cliente && (!linkEnviadoEn || yaEraCliente))
      return ResultadoValidacion.rechazado('Ya tiene una cuenta en la Cooperativa; solo se refiere a personas nuevas.');
    if (cliente && cliente.titularConfirmado !== false)
      return cliente.activa
        ? ResultadoValidacion.referido(EXITOSO)
        : ResultadoValidacion.rechazado('La Cooperativa no aprobó la apertura de la cuenta.');
    if (!persona)
      return ResultadoValidacion.referido(INICIAL, TIPO_CAUSA.REQUISITO, 'La persona aún no crea su cuenta en SUMA.');
    if (plazoVencido)
      return ResultadoValidacion.rechazado('No abrió su cuenta en la Cooperativa dentro del plazo de ' + plazoDias + ' días.');
    if (cliente)
      return ResultadoValidacion.referido(
        EN_REVISION,
        TIPO_CAUSA.REQUISITO,
        'Falta confirmar la cédula: la de SUMA debe ser la misma con la que abrió su cuenta en la agencia.',
      );
    return ResultadoValidacion.referido(
      EN_REVISION,
      TIPO_CAUSA.REQUISITO,
      'Debe abrir su cuenta en una agencia de la Cooperativa; esperamos su confirmación.',
    );
  }
}

const MINUTO = 60_000;
const ISO = (fecha) => fecha.toISOString();
/** Fecha calendario de Ecuador continental (UTC−5) para comparar vigencias de campañas. */
export const hoyEcuador = (ahora = new Date()) => new Date(ahora.getTime() - 5 * 3_600_000).toISOString().slice(0, 10);

/**
 * Servicio de validación automática. Orquesta la consulta a la fuente, la persistencia
 * transaccional del resultado y sus efectos (código, referidos, puntos, avisos y bitácora).
 * Ningún usuario, ni siquiera un administrador, decide estos estados (RNF-12).
 */
export class ValidacionAutomatica {
  /**
   * @param deps.db            Database
   * @param deps.fuente        FuenteInstitucional (RNF-24)
   * @param deps.notificar     (usuarioId, titulo, mensaje, client, clave) => Promise
   * @param deps.auditar       (accion, detalle, client, extra) => Promise  — origen Sistema
   * @param deps.acreditacion  AcreditacionPuntos
   * @param deps.conLogros     (usuarios, client, trabajo) => Promise  — niveles, insignias y retos
   * @param deps.generarCodigo (usuario, client) => Promise<string>
   * @param deps.participa     (rol, client) => Promise<boolean>
   * @param deps.claveCorreo   (correo) => string
   * @param deps.baseClientes  BaseClientes (consulta a la Cooperativa por cédula)
   * @param deps.turnos        TurnosVerificacion: horas del día en que se consulta a la Cooperativa
   * @param deps.enviarEnlaceApertura ({ persona, socio, referido }) => Promise  — correo con el enlace
   */
  constructor(deps) {
    Object.assign(this, deps);
    this.turnos ??= new TurnosVerificacion();
  }

  async parametroNumero(clave, porDefecto, client) {
    const [fila] = await this.db.query('SELECT valor FROM "Configuracion" WHERE clave=$1', [clave], client);
    const n = Number(fila?.valor);
    return Number.isFinite(n) && n > 0 ? n : porDefecto;
  }

  /** RF-05: registra la solicitud; un reintento no crea otra mientras exista una pendiente. */
  async solicitar(usuarioId, tipoCuenta, client, ahora = new Date()) {
    const [fila] = await this.db.query(
      `INSERT INTO "ValidacionCuenta" ("usuarioId","tipoCuenta",estado,"siguienteReintento","creadoEn")
       VALUES ($1,$2,'PENDIENTE',$3,$3)
       ON CONFLICT ("usuarioId") WHERE estado='PENDIENTE' DO UPDATE SET "tipoCuenta"=EXCLUDED."tipoCuenta"
       RETURNING id`,
      [usuarioId, tipoCuenta, ISO(ahora)],
      client,
    );
    return fila.id;
  }

  /** RF-50 / RF-05-4: valida una solicitud pendiente. Devuelve el resultado o null si ya se resolvió. */
  async validarCuenta(validacionId, ahora = new Date()) {
    const [previa] = await this.db.queryRaw(
      `SELECT v.id, v."tipoCuenta", u.activo, u."correoVerificado", u."correoIndice", u.correo,
              u."cuentaIndice", u.cuenta
       FROM "ValidacionCuenta" v JOIN "Usuario" u ON u.id=v."usuarioId"
       WHERE v.id=$1 AND v.estado='PENDIENTE'`,
      [validacionId],
    );
    if (!previa) return null;
    const cuentaClave = previa.cuentaIndice ?? previa.cuenta;
    const correoClave = previa.correoIndice ?? previa.correo;
    let consulta = null;
    if (previa.activo && previa.correoVerificado) {
      try {
        consulta = await this.fuente.consultar({ cuentaClave, tipoCuenta: previa.tipoCuenta }, ahora);
      } catch {
        consulta = { disponible: false, causa: 'La base institucional no respondió. Reintentaremos automáticamente.' };
      }
    }
    let resultado = ReglaCuentaInstitucional.evaluar(
      { activo: previa.activo, correoVerificado: previa.correoVerificado, correoClave, tipoCuenta: previa.tipoCuenta },
      consulta,
    );
    const intervalo = (await this.parametroNumero('reintentoValidacionMinutos', 5)) * MINUTO;
    const efecto = await this.db.transaction(async (client) => {
      const [v] = await this.db.query(
        'SELECT * FROM "ValidacionCuenta" WHERE id=$1 AND estado=$2 FOR UPDATE',
        [validacionId, 'PENDIENTE'],
        client,
      );
      if (!v) return null;
      const [usuario] = await this.db.queryRaw(
        'SELECT id,rol,activo,"cuentaEstado","codigoReferido","cuentaIndice",cuenta FROM "Usuario" WHERE id=$1 FOR UPDATE',
        [v.usuarioId],
        client,
      );
      if (resultado.estado === 'APROBADO') {
        // RF-05-2: unicidad de la cuenta aprobada, también ante solicitudes simultáneas.
        await this.db.query('SELECT pg_advisory_xact_lock(15274002, hashtext($1))', [cuentaClave], client);
        const [otra] = await this.db.queryRaw(
          'SELECT id FROM "Usuario" WHERE COALESCE("cuentaIndice",cuenta)=$1 AND id<>$2 AND "cuentaEstado" IN ($3,$4)',
          [cuentaClave, v.usuarioId, 'APROBADO', 'APROBADA'],
          client,
        );
        if (otra) resultado = ResultadoValidacion.rechazado('La cuenta ya está vinculada a otro perfil.');
      }
      const fecha = ISO(ahora);
      const intento = v.intentos + 1;
      const siguiente = resultado.reintentar ? ISO(new Date(ahora.getTime() + intervalo)) : null;
      await this.db.query(
        `UPDATE "ValidacionCuenta" SET estado=$2,"tipoCausa"=$3,causa=$4,intentos=$5,"ultimoIntento"=$6,
           "siguienteReintento"=$7,"reglaVersion"=$8,"fuenteReferencia"=$9,"fuenteFecha"=$10,"resueltoEn"=$11
         WHERE id=$1`,
        [
          v.id, resultado.estado, resultado.tipoCausa, resultado.causa, intento, fecha, siguiente,
          REGLA_VALIDACION, consulta?.referencia ?? null, consulta?.fecha ?? null, resultado.esFinal ? fecha : null,
        ],
        client,
      );
      const anterior = usuario.cuentaEstado;
      await this.db.query(
        `UPDATE "Usuario" SET "cuentaEstado"=$2,"cuentaCausa"=$3,"cuentaRevisadaEn"=$4,
           "titularIndice"=CASE WHEN $2='APROBADO' THEN $5 ELSE "titularIndice" END WHERE id=$1`,
        [
          v.usuarioId, resultado.estado, resultado.causa, resultado.esFinal ? fecha : null,
          consulta?.registro?.titularIndice ?? null,
        ],
        client,
      );
      // RF-09: código, enlace y QR al persistir la aprobación.
      if (resultado.estado === 'APROBADO' && (await this.participa(usuario.rol, client)))
        await this.generarCodigo(usuario, client);
      await this.auditar('Validación automática de cuenta', 'Resultado: ' + resultado.estado, client, {
        objetivoId: v.usuarioId,
        datos: {
          validacionId: v.id, anterior, nuevo: resultado.estado, tipoCausa: resultado.tipoCausa,
          causa: resultado.causa, intento, reglaVersion: REGLA_VALIDACION,
          fuenteReferencia: consulta?.referencia ?? null, fuenteFecha: consulta?.fecha ?? null,
          siguienteReintento: siguiente,
        },
      });
      // RF-39: un solo aviso por resultado y destinatario.
      if (resultado.esFinal)
        await this.notificar(
          v.usuarioId,
          'Validación de tu cuenta vinculada',
          resultado.estado === 'APROBADO'
            ? 'Tu cuenta de la Cooperativa fue validada. Ya puedes referir y canjear.'
            : 'No pudimos validar tu cuenta. Causa: ' + resultado.causa + ' Puedes corregirla desde Mi cuenta.',
          client,
          'cuenta:' + v.id + ':' + resultado.estado,
        );
      else if (resultado.reintentar)
        await this.notificar(
          v.usuarioId,
          'Validación de tu cuenta en proceso',
          'La base de la Cooperativa no está disponible. Reintentaremos automáticamente cada ' +
            intervalo / MINUTO + ' minutos; no necesitas hacer nada.',
          client,
          'cuenta:' + v.id + ':TECNICA',
        );
      return { usuarioId: v.usuarioId, resultado };
    });
    if (!efecto) return null;
    await this.reevaluarReferidosDe(efecto.usuarioId, ahora);
    return efecto.resultado;
  }

  /**
   * La cuenta de ahorro se abre en persona, en una agencia, y la Cooperativa no comparte números de
   * cuenta: quien tiene una cuenta activa se reconoce por su cédula, que debe coincidir además en el
   * correo confirmado o el celular. Sirve para el cliente que se registra y para el referido que ya
   * abrió su cuenta: al reconocerla deja de ser «Referido» y pasa a «Socio».
   * @param consulta respuesta ya obtenida (verificación por lote); sin ella se pregunta ahora
   * @returns {Promise<boolean>} true si la cuenta quedó verificada en esta llamada
   */
  async reconocer(usuarioId, ahora = new Date(), consulta = null) {
    const [previo] = await this.db.query(
      'SELECT correo,cedula,celular,activo,"correoVerificado","cuentaEstado",rol FROM "Usuario" WHERE id=$1',
      [usuarioId],
    );
    if (!previo?.activo || !previo.correoVerificado || CuentaCooperativa.estaAprobada(previo.cuentaEstado)) return false;
    if (!(await this.participa(previo.rol))) return false;
    try {
      consulta ??= await this.baseClientes.buscar(previo);
    } catch {
      return false; // sin respuesta de la base: se vuelve a intentar en el próximo cambio o revisión
    }
    if (!consulta?.disponible || !consulta.cliente?.activa || consulta.cliente.titularConfirmado === false) return false;
    return this.db.transaction(async (client) => {
      const [usuario] = await this.db.queryRaw(
        `UPDATE "Usuario" SET "cuentaEstado"='APROBADO',"tipoCuenta"=COALESCE("tipoCuenta",'ahorros'),
           "cuentaCausa"=NULL,"cuentaRevisadaEn"=$2
         WHERE id=$1 AND activo AND COALESCE("cuentaEstado",'') NOT IN ('APROBADO','APROBADA')
         RETURNING id,rol,"codigoReferido"`,
        [usuarioId, ISO(ahora)],
        client,
      );
      if (!usuario) return false;
      await this.generarCodigo(usuario, client); // ya puede invitar
      await this.auditar('Cuenta reconocida por cédula', 'La Cooperativa confirma una cuenta activa', client, {
        objetivoId: usuarioId,
        datos: { anterior: previo.cuentaEstado ?? null, nuevo: 'APROBADO', reglaVersion: REGLA_REFERIDO },
      });
      await this.notificar(
        usuarioId,
        'Tu cuenta de la Cooperativa está verificada',
        'La Cooperativa confirmó tu cuenta de ahorro con tu cédula. Ya eres socio: ya puedes invitar a tus conocidos y ganar puntos.',
        client,
        'cuenta:' + usuarioId + ':CORREO',
      );
      return true;
    });
  }

  /** Reevaluación tras confirmar el correo, dar de baja o validar la cuenta (RF-11-4). */
  async alCambiarUsuario(usuarioId, ahora = new Date()) {
    await this.reconocer(usuarioId, ahora);
    const [pendiente] = await this.db.query(
      'SELECT id FROM "ValidacionCuenta" WHERE "usuarioId"=$1 AND estado=$2',
      [usuarioId, 'PENDIENTE'],
    );
    if (pendiente) {
      const resultado = await this.validarCuenta(pendiente.id, ahora);
      if (resultado) return; // validarCuenta ya reevaluó los referidos
    }
    await this.reevaluarReferidosDe(usuarioId, ahora);
  }

  async reevaluarReferidosDe(usuarioId, ahora = new Date()) {
    const [usuario] = await this.db.queryRaw('SELECT "correoIndice",correo FROM "Usuario" WHERE id=$1', [usuarioId]);
    if (!usuario) return;
    const filas = await this.db.query(
      `SELECT id FROM "Referido" WHERE "eliminadoEn" IS NULL AND estado = ANY($3)
       AND ("usuarioId"=$1 OR ("usuarioId" IS NULL AND COALESCE("correoIndice",correo)=$2))`,
      [usuarioId, usuario.correoIndice ?? usuario.correo, ESTADOS_ABIERTOS],
    );
    for (const { id } of filas) await this.reevaluarReferido(id, ahora);
  }

  /**
   * Decide el estado del referido con la base de clientes, envía el enlace de apertura la primera
   * vez que la persona tiene cuenta en SUMA y acredita a ambas partes una sola vez al ser Exitoso.
   */
  async reevaluarReferido(referidoId, ahora = new Date(), consulta = null) {
    const intervalo = (await this.parametroNumero('reintentoValidacionMinutos', 5)) * MINUTO;
    const plazoDias = await this.parametroNumero('plazoAperturaDias', 30);
    // La consulta a la Cooperativa se hace fuera de la transacción: es una petición de red.
    const [previo] = await this.db.query(
      'SELECT correo,celular,"usuarioId" FROM "Referido" WHERE id=$1 AND "eliminadoEn" IS NULL AND estado = ANY($2)',
      [referidoId, ESTADOS_ABIERTOS],
    );
    if (!previo) return null;
    try {
      if (!consulta) {
        // Con perfil en SUMA valen sus datos actuales (incluida la cédula), no los que cargó el socio.
        const [perfil] = previo.usuarioId
          ? await this.db.query('SELECT cedula,correo,celular FROM "Usuario" WHERE id=$1', [previo.usuarioId])
          : [];
        consulta = await this.baseClientes.buscar(perfil ?? { correo: previo.correo, celular: previo.celular });
      }
    } catch {
      consulta = { disponible: false };
    }
    const efecto = await this.db.transaction(async (client) => {
      // queryRaw: se necesita la huella del correo para ubicar a la persona en SUMA.
      const [ref] = await this.db.queryRaw(
        'SELECT * FROM "Referido" WHERE id=$1 AND "eliminadoEn" IS NULL AND estado = ANY($2) FOR UPDATE',
        [referidoId, ESTADOS_ABIERTOS],
        client,
      );
      if (!ref) return null;
      const columnas = 'id,nombre,rol,activo,"correoVerificado","cuentaEstado","titularIndice",provincia,correo';
      const [socio] = await this.db.query(`SELECT ${columnas} FROM "Usuario" WHERE id=$1`, [ref.socioId], client);
      const [persona] = ref.usuarioId
        ? await this.db.query(`SELECT ${columnas} FROM "Usuario" WHERE id=$1 FOR UPDATE`, [ref.usuarioId], client)
        : await this.db.query(
            `SELECT ${columnas} FROM "Usuario" WHERE COALESCE("correoIndice",correo)=$1 FOR UPDATE`,
            [ref.correoIndice ?? ref.correo],
            client,
          );
      const fecha = ISO(ahora);
      const plazoVencido =
        !!ref.linkEnviadoEn && Date.parse(ref.linkEnviadoEn) + plazoDias * 86_400_000 < ahora.getTime();
      let resultado = ReglaReferido.evaluar({
        persona, socio, consulta, estadoActual: ref.estado, linkEnviadoEn: ref.linkEnviadoEn, referidoEn: ref.creadoEn, plazoVencido, plazoDias,
      });
      // Primera vez que la persona tiene cuenta en SUMA y no es cliente: se le envía el enlace.
      const enviarEnlace = resultado.estado === ESTADOS_REFERIDO.EN_REVISION && !ref.linkEnviadoEn;
      const linkEnviadoEn = enviarEnlace ? fecha : ref.linkEnviadoEn;
      if (resultado.estado === ESTADOS_REFERIDO.EXITOSO) {
        const [otro] = await this.db.query(
          'SELECT id FROM "Referido" WHERE "usuarioId"=$1 AND id<>$2 AND estado=$3 AND "eliminadoEn" IS NULL',
          [persona.id, ref.id, ESTADOS_REFERIDO.EXITOSO],
          client,
        );
        if (otro) resultado = ResultadoValidacion.rechazado('La persona ya fue referida por otro socio.');
      }
      let campania = null;
      if (resultado.estado === ESTADOS_REFERIDO.EXITOSO) {
        campania = await this.campaniaVigente(socio.provincia, ahora, client);
        const importes = new Map();
        const detalles = new Map([
          [socio.id, 'Referido exitoso: ' + new Referido(ref).nombreDePila],
          [persona.id, 'Bienvenida por invitación de ' + new Referido(socio).nombreDePila],
        ]);
        if (campania) {
          importes.set(socio.id, campania.puntosSocio);
          importes.set(persona.id, campania.puntosReferido);
          for (const [id, texto] of detalles) detalles.set(id, texto + ' · ' + campania.titulo);
        }
        // RF-16, RF-17 y RF-18: estos puntos también suben de nivel y cumplen insignias y retos.
        const conLogros = this.conLogros ?? ((_usuarios, _client, trabajo) => trabajo());
        await conLogros([socio.id, persona.id], client, () =>
          this.acreditacion.registrar('REFERIDO', ref.id, [socio.id, persona.id], fecha, client, importes, {
            detalles,
            campaniaId: campania?.id ?? null,
          }),
        );
      }
      // Una falla técnica se reintenta en minutos; En revisión espera el próximo turno de verificación.
      const siguiente = resultado.reintentar
        ? ISO(new Date(ahora.getTime() + intervalo))
        : resultado.estado === ESTADOS_REFERIDO.EN_REVISION ? ISO(this.turnos.proximo(ahora)) : null;
      await this.db.query(
        `UPDATE "Referido" SET estado=$2,causa=$3,"tipoCausa"=$4,intentos=intentos+1,"ultimoIntento"=$5,
           "siguienteReintento"=$6,"usuarioId"=COALESCE("usuarioId",$7),"fechaDecision"=$8,
           "campaniaId"=COALESCE($9,"campaniaId"),campania=COALESCE($10,campania),"linkEnviadoEn"=$11
         WHERE id=$1`,
        [
          ref.id, resultado.estado, resultado.causa, resultado.tipoCausa ?? null, fecha, siguiente,
          persona?.id ?? null, resultado.esFinal ? fecha : null, campania?.id ?? null, campania?.titulo ?? null,
          linkEnviadoEn ?? null,
        ],
        client,
      );
      // La bitácora registra cada cambio de estado, no cada consulta periódica.
      if (resultado.estado !== ref.estado || ref.intentos === 0 || enviarEnlace)
        await this.auditar('Validación automática de referido', 'Resultado: ' + resultado.estado, client, {
          objetivoId: ref.id,
          datos: {
            anterior: ref.estado, nuevo: resultado.estado, tipoCausa: resultado.tipoCausa, causa: resultado.causa,
            intento: ref.intentos + 1, reglaVersion: REGLA_REFERIDO, campaniaId: campania?.id ?? null,
            enlaceEnviado: enviarEnlace,
          },
        });
      const nombre = new Referido(ref).nombreDePila;
      if (enviarEnlace)
        await this.notificar(
          ref.socioId,
          'Tu referido está en revisión de cuenta',
          nombre + ' ya tiene su perfil en SUMA; falta que abra su cuenta en una agencia de la Cooperativa.',
          client,
          'referido:' + ref.id + ':EN_REVISION',
        );
      if (resultado.esFinal)
        await this.notificar(
          ref.socioId,
          'Tu referido tiene novedades',
          nombre +
            (resultado.estado === ESTADOS_REFERIDO.EXITOSO
              ? ': ¡referido exitoso! Ya abrió su cuenta en la Cooperativa.'
              : ': rechazado. ' + resultado.causa),
          client,
          'referido:' + ref.id + ':' + resultado.estado,
        );
      return { resultado, enviarEnlace, persona, socio, referido: ref };
    });
    if (!efecto) return null;
    if (efecto.enviarEnlace && this.enviarEnlaceApertura)
      await this.enviarEnlaceApertura({ persona: efecto.persona, socio: efecto.socio, referido: efecto.referido });
    // Al abrir su cuenta, la persona referida también queda como socia verificada.
    if (efecto.resultado.estado === ESTADOS_REFERIDO.EXITOSO && efecto.persona)
      await this.reconocer(efecto.persona.id, ahora, consulta);
    return efecto.resultado;
  }

  /** RF-12-2 / RF-13-5: solo una campaña Activa y vigente en la provincia del socio cambia los puntos. */
  async campaniaVigente(provinciaSocio, ahora, client) {
    if (!provinciaSocio) return null;
    const hoy = hoyEcuador(ahora);
    const [fila] = await this.db.query(
      `SELECT id,titulo,"puntosSocio","puntosReferido" FROM "Campania"
       WHERE estado='ACTIVA' AND inicio<=$1 AND fin>=$1 AND provincias::jsonb ? $2 ORDER BY id LIMIT 1`,
      [hoy, provinciaSocio],
      client,
    );
    return fila ?? null;
  }

  /**
   * RF-50-2 / RNF-09: procesa reintentos vencidos y referidos nunca evaluados. Se ejecuta al iniciar
   * y cada minuto, de modo que tras un reinicio se reanudan los reintentos persistidos.
   */
  async procesarPendientes(ahora = new Date(), lote = 50) {
    const fecha = ISO(ahora);
    const validaciones = await this.db.query(
      `SELECT id FROM "ValidacionCuenta" WHERE estado='PENDIENTE' AND "siguienteReintento"<=$1
       ORDER BY "siguienteReintento" LIMIT ${lote}`,
      [fecha],
    );
    for (const { id } of validaciones) await this.validarCuenta(id, ahora);
    const referidos = await this.db.query(
      `SELECT id FROM "Referido" WHERE "eliminadoEn" IS NULL AND estado = ANY($2)
       AND ("tipoCausa" IS NULL OR ("tipoCausa"='TECNICA' AND "siguienteReintento"<=$1)) ORDER BY id LIMIT ${lote}`,
      [fecha, ESTADOS_ABIERTOS],
    );
    for (const { id } of referidos) await this.reevaluarReferido(id, ahora);
    return { validaciones: validaciones.length, referidos: referidos.length };
  }

  /* ---------- Verificación por lote con la Cooperativa, varias veces al día ---------- */
  /** Ejecuta el turno vigente si aún no se hizo (también al arrancar, si el servidor estaba apagado). */
  async verificarSiCorresponde(ahora = new Date()) {
    const turno = ISO(this.turnos.ultimo(ahora));
    const [ultima] = await this.db.query(
      'SELECT fecha,completa FROM "VerificacionCooperativa" WHERE fecha>=$1 ORDER BY completa DESC, fecha DESC LIMIT 1',
      [turno],
    );
    if (ultima?.completa) return null;
    // La Cooperativa no respondió en este turno: se insiste con el intervalo de reintentos.
    const intervalo = (await this.parametroNumero('reintentoValidacionMinutos', 5)) * MINUTO;
    if (ultima && Date.parse(ultima.fecha) + intervalo > ahora.getTime()) return null;
    return this.verificarConCooperativa('AUTOMATICA', ahora);
  }

  /**
   * Pregunta a la Cooperativa por todas las personas que aún no son socias y aplica el resultado:
   * quien ya abrió su cuenta pasa de «Referido» a «Socio» y su invitación queda Exitosa.
   * @param {'AUTOMATICA' | 'MANUAL'} origen
   */
  async verificarConCooperativa(origen, ahora = new Date()) {
    const personas = await this.db.query(
      `SELECT u.id,u.cedula,u.correo,u.celular FROM "Usuario" u JOIN "Rol" r ON r.clave=u.rol
        WHERE u.activo AND u."correoVerificado" AND r.interfaz='COMUNIDAD' AND NOT r."alcanceGlobal"
          AND (COALESCE(u."cuentaEstado",'') NOT IN ('APROBADO','APROBADA')
            OR EXISTS (SELECT 1 FROM "Referido" f WHERE f."usuarioId"=u.id AND f."eliminadoEn" IS NULL AND f.estado=$1))
        ORDER BY u.id`,
      [ESTADOS_REFERIDO.EN_REVISION],
    );
    const consultas = personas.length ? await this.baseClientes.buscarLote(personas) : [];
    let nuevosSocios = 0;
    let completa = true;
    for (const [i, { id }] of personas.entries()) {
      const consulta = consultas[i];
      if (!consulta?.disponible) {
        completa = false; // no se toca a nadie sin una respuesta
        continue;
      }
      try {
        if (await this.reconocer(id, ahora, consulta)) nuevosSocios++;
        const referidos = await this.db.query(
          'SELECT id FROM "Referido" WHERE "usuarioId"=$1 AND "eliminadoEn" IS NULL AND estado = ANY($2)',
          [id, ESTADOS_ABIERTOS],
        );
        for (const ref of referidos) await this.reevaluarReferido(ref.id, ahora, consulta);
      } catch (error) {
        // El fallo de una persona no detiene a las demás; se vuelve a intentar en este mismo turno.
        completa = false;
        console.error('Verificación con la Cooperativa:', error.message);
      }
    }
    const [fila] = await this.db.query(
      `INSERT INTO "VerificacionCooperativa" (origen,fecha,completa,consultadas,"nuevosSocios")
       VALUES ($1,$2,$3,$4,$5) RETURNING *`,
      [origen, ISO(ahora), completa, personas.length, nuevosSocios],
    );
    return fila;
  }
}
