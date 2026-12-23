import { CuentaCooperativa } from '../../accesos/dominio/acceso.mjs';
import { ESTADOS_REFERIDO, Referido } from '../dominio/referidos.mjs';
import { TurnosVerificacion } from '../dominio/turnos.mjs';
import {
  REGLA_REFERIDO, REGLA_VALIDACION, ReglaCuentaInstitucional, ReglaReferido, ResultadoValidacion,
} from '../dominio/validacion.mjs';

const MINUTO = 60_000;
const ISO = (fecha) => fecha.toISOString();

/**
 * Servicio de validación automática. Orquesta la consulta a la fuente, la persistencia
 * transaccional del resultado y sus efectos (código, referidos, puntos, avisos y bitácora).
 * Ningún usuario, ni siquiera un administrador, decide estos estados (RNF-12).
 */
export class ValidacionAutomatica {
  /**
   * @param {{ referidos: import('./puertos.mjs').RepositorioReferidos, validaciones: import('./puertos.mjs').RepositorioValidaciones,
   *   personas: import('./puertos.mjs').Personas, fuente: import('./puertos.mjs').FuenteCuentas, baseClientes: import('./puertos.mjs').BaseClientes,
   *   transaccion: import('./puertos.mjs').Transaccion, parametros: import('./puertos.mjs').Parametros,
   *   notificar: import('./puertos.mjs').Notificar, auditar: import('./puertos.mjs').Auditar,
   *   acreditarReferido: import('./puertos.mjs').AcreditarReferido, participa: (rol: string, tx?: unknown) => Promise<boolean>,
   *   generarCodigo: (usuario: object, tx: unknown) => Promise<string>,
   *   campaniaVigente: (provincia: string|null, ahora: Date, tx: unknown) => Promise<import('../dominio/campanias.mjs').Campania|null>,
   *   enviarCorreoApertura: (datos: { persona: object, socio: object }, tx: unknown) => Promise<void>, turnos?: TurnosVerificacion }} deps
   *   turnos: horas del día en que se consulta a la Cooperativa
   */
  constructor({
    referidos, validaciones, personas, fuente, baseClientes, transaccion, parametros, notificar, auditar,
    acreditarReferido, participa, generarCodigo, campaniaVigente, enviarCorreoApertura, turnos = new TurnosVerificacion(),
  }) {
    this.referidos = referidos;
    this.validaciones = validaciones;
    this.personas = personas;
    this.fuente = fuente;
    this.baseClientes = baseClientes;
    this.transaccion = transaccion;
    this.parametros = parametros;
    this.notificar = notificar;
    this.auditar = auditar;
    this.acreditarReferido = acreditarReferido;
    this.participa = participa;
    this.generarCodigo = generarCodigo;
    this.campaniaVigente = campaniaVigente;
    this.enviarCorreoApertura = enviarCorreoApertura;
    /** @type {TurnosVerificacion} */
    this.turnos = turnos;
  }

  async parametroNumero(clave, porDefecto) {
    const n = Number((await this.parametros([clave]))[clave]);
    return Number.isFinite(n) && n > 0 ? n : porDefecto;
  }

  /* ---------- Para Accesos: pedir la validación de una cuenta y consultar cómo va ---------- */
  solicitar(usuarioId, tipoCuenta, tx, ahora = new Date()) {
    return this.validaciones.solicitar(usuarioId, tipoCuenta, ISO(ahora), tx);
  }
  ultimaDe(usuarioId) {
    return this.validaciones.ultimaDe(usuarioId);
  }
  pendienteDe(usuarioId) {
    return this.validaciones.pendienteDe(usuarioId);
  }
  pendientes(limite, salto) {
    return this.validaciones.pendientes(limite, salto);
  }

  /** RF-50 / RF-05-4: valida una solicitud pendiente. Devuelve el resultado o null si ya se resolvió. */
  async validarCuenta(validacionId, ahora = new Date()) {
    const solicitud = await this.validaciones.pendiente(validacionId);
    const claves = solicitud && (await this.personas.claves(solicitud.usuarioId));
    if (!claves) return null;
    const previa = { ...claves, tipoCuenta: solicitud.tipoCuenta };
    const { cuentaClave, correoClave } = previa;
    /** @type {import('./puertos.mjs').RespuestaCuenta|null} */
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
    const efecto = await this.transaccion(async (tx) => {
      const v = await this.validaciones.pendiente(validacionId, tx, { bloquear: true });
      if (!v) return null;
      const usuario = await this.personas.porId(v.usuarioId, tx, { bloquear: true });
      if (!usuario) return null;
      if (resultado.estado === 'APROBADO') {
        // RF-05-2: unicidad de la cuenta aprobada, también ante solicitudes simultáneas.
        const otra = await this.personas.cuentaEnUso(cuentaClave, v.usuarioId, tx);
        if (otra) resultado = ResultadoValidacion.rechazado('La cuenta ya está vinculada a otro perfil.');
      }
      const fecha = ISO(ahora);
      const intento = v.intentos + 1;
      const siguiente = resultado.reintentar ? ISO(new Date(ahora.getTime() + intervalo)) : null;
      await this.validaciones.guardarResultado(v.id, {
        estado: resultado.estado, tipoCausa: resultado.tipoCausa, causa: resultado.causa, intento, fecha, siguiente,
        reglaVersion: REGLA_VALIDACION, fuenteReferencia: consulta?.referencia ?? null, fuenteFecha: consulta?.fecha ?? null,
        resueltoEn: resultado.esFinal ? fecha : null,
      }, tx);
      const anterior = usuario.cuentaEstado;
      await this.personas.guardarResultadoCuenta(v.usuarioId, {
        estado: resultado.estado, causa: resultado.causa, revisadaEn: resultado.esFinal ? fecha : null,
        titularIndice: consulta?.registro?.titularIndice ?? null,
      }, tx);
      // RF-09: código, enlace y QR al persistir la aprobación.
      if (resultado.estado === 'APROBADO' && (await this.participa(usuario.rol, tx)))
        await this.generarCodigo(usuario, tx);
      await this.auditar('Validación automática de cuenta', 'Resultado: ' + resultado.estado, tx, {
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
            : 'No pudimos validar tu cuenta. Causa: ' + resultado.causa + ' Puedes corregirla desde Mi perfil.',
          tx,
          'cuenta:' + v.id + ':' + resultado.estado,
        );
      else if (resultado.reintentar)
        await this.notificar(
          v.usuarioId,
          'Validación de tu cuenta en proceso',
          'La base de la Cooperativa no está disponible. Reintentaremos automáticamente cada ' +
            intervalo / MINUTO + ' minutos; no necesitas hacer nada.',
          tx,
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
   * cuenta: quien tiene una cuenta activa se reconoce por su cédula y su fecha de nacimiento.
   * Sirve para el cliente que se registra y para el referido que ya
   * abrió su cuenta: al reconocerla pasa de «Comunidad SUMA» a «Socio / Cliente».
   * @param {number} usuarioId
   * @param {Date} [ahora]
   * @param {import('./puertos.mjs').RespuestaClientes|null} [consulta] respuesta ya obtenida (verificación por lote); sin ella se pregunta ahora
   * @returns {Promise<boolean>} true si la cuenta quedó verificada en esta llamada
   */
  async reconocer(usuarioId, ahora = new Date(), consulta = null) {
    const previo = await this.personas.porId(usuarioId);
    if (!previo?.activo || !previo.correoVerificado || CuentaCooperativa.estaAprobada(previo.cuentaEstado)) return false;
    if (!(await this.participa(previo.rol))) return false;
    if (!previo.cedula || !previo.fechaNacimiento) return false; // sin ellos no hay cómo saber que es la titular
    try {
      consulta ??= await this.baseClientes.buscar(previo);
    } catch {
      return false; // sin respuesta de la base: se vuelve a intentar en el próximo cambio o revisión
    }
    const cliente = consulta?.disponible ? consulta.cliente : null;
    if (!cliente?.activa || cliente.titularConfirmado === false) return false;
    return this.transaccion(async (tx) => {
      const vinculo = cliente.vinculo ?? null;
      const usuario = await this.personas.reconocerCuenta(usuarioId, ISO(ahora), tx, vinculo);
      if (!usuario) return false;
      await this.generarCodigo(usuario, tx); // ya puede invitar
      await this.auditar('Cuenta reconocida por cédula', 'La Cooperativa confirma una cuenta activa', tx, {
        objetivoId: usuarioId,
        datos: { anterior: previo.cuentaEstado ?? null, nuevo: 'APROBADO', vinculo, reglaVersion: REGLA_REFERIDO },
      });
      await this.notificar(
        usuarioId,
        'Tu cuenta de la Cooperativa está verificada',
        vinculo === 'CLIENTE'
          ? 'La Cooperativa confirmó tu cuenta de ahorro con tu cédula. Ya puedes invitar a tus conocidos y ganar puntos. Si compras tus certificados de aportación en una agencia, también serás socio.'
          : 'La Cooperativa confirmó tu cuenta de ahorro con tu cédula. Ya puedes invitar a tus conocidos y ganar puntos.',
        tx,
        'cuenta:' + usuarioId + ':CORREO',
      );
      return true;
    });
  }

  /** Aplica una respuesta de la Cooperativa a la persona y a su invitación. */
  async aplicarConsulta(usuarioId, ahora, consulta, alReconocer = () => {}) {
    if (await this.reconocer(usuarioId, ahora, consulta)) alReconocer();
    else await this.actualizarVinculo(usuarioId, consulta);
    for (const id of await this.referidos.abiertosDe(usuarioId)) await this.reevaluarReferido(id, ahora, consulta);
  }

  /**
   * Con la cuenta ya verificada, guarda si la persona es socia o cliente. Quien compró sus certificados
   * de aportación en la agencia pasa de «Cliente» a «Socio» y se le avisa.
   */
  async actualizarVinculo(usuarioId, consulta) {
    const c = consulta?.disponible ? consulta.cliente : null;
    if (!c?.activa || c.titularConfirmado === false || !c.vinculo) return;
    await this.transaccion(async (tx) => {
      const anterior = await this.personas.guardarVinculo(usuarioId, c.vinculo, tx);
      if (anterior === undefined) return;
      await this.auditar('Vínculo con la Cooperativa', 'La Cooperativa informa si es socio o cliente', tx, {
        objetivoId: usuarioId, datos: { anterior, nuevo: c.vinculo },
      });
      if (anterior === 'CLIENTE' && c.vinculo === 'SOCIO')
        await this.notificar(
          usuarioId,
          'Ya eres socio de la Cooperativa',
          'La Cooperativa registró tus certificados de aportación. Ahora eres socio: dueño de una parte de la Cooperativa, con voz y voto.',
          tx,
          'vinculo:' + usuarioId + ':SOCIO',
        );
    });
  }

  /** Reevaluación tras confirmar el correo, dar de baja o validar la cuenta (RF-11-4). */
  async alCambiarUsuario(usuarioId, ahora = new Date()) {
    await this.reconocer(usuarioId, ahora);
    const pendiente = await this.pendienteDe(usuarioId);
    if (pendiente) {
      const resultado = await this.validarCuenta(pendiente, ahora);
      if (resultado) return; // validarCuenta ya reevaluó los referidos
    }
    await this.reevaluarReferidosDe(usuarioId, ahora);
  }

  async reevaluarReferidosDe(usuarioId, ahora = new Date()) {
    const usuario = await this.personas.claves(usuarioId);
    if (!usuario) return;
    for (const id of await this.referidos.abiertosDe(usuarioId, usuario.correoClave)) await this.reevaluarReferido(id, ahora);
  }

  /**
   * Decide el estado del referido con la base de clientes, envía el correo de apertura la primera
   * vez que la persona tiene cuenta en SUMA y acredita a ambas partes una sola vez al ser Exitoso.
   * @param {number} referidoId
   * @param {Date} [ahora]
   * @param {import('./puertos.mjs').RespuestaClientes|null} [consulta]
   */
  async reevaluarReferido(referidoId, ahora = new Date(), consulta = null) {
    const intervalo = (await this.parametroNumero('reintentoValidacionMinutos', 5)) * MINUTO;
    const plazoDias = await this.parametroNumero('plazoAperturaDias', 30);
    // La consulta a la Cooperativa se hace fuera de la transacción: es una petición de red.
    const previo = await this.referidos.abierto(referidoId);
    if (!previo) return null;
    try {
      if (!consulta) {
        // Con perfil en SUMA valen sus datos actuales (incluida la cédula), no los que cargó el socio.
        const perfil = previo.usuarioId ? await this.personas.porId(previo.usuarioId) : null;
        consulta = await this.baseClientes.buscar(perfil ?? { correo: previo.correo, celular: previo.celular });
      }
    } catch {
      consulta = { disponible: false };
    }
    const efecto = await this.transaccion(async (tx) => {
      const ref = await this.referidos.abierto(referidoId, tx, { bloquear: true });
      if (!ref) return null;
      const socio = await this.personas.porId(ref.socioId, tx);
      const persona = ref.usuarioId
        ? await this.personas.porId(ref.usuarioId, tx, { bloquear: true })
        : await this.personas.porCorreoClave(ref.correoClave, tx, { bloquear: true });
      const fecha = ISO(ahora);
      const plazoVencido =
        !!ref.linkEnviadoEn && Date.parse(ref.linkEnviadoEn) + plazoDias * 86_400_000 < ahora.getTime();
      let resultado = ReglaReferido.evaluar({
        persona, socio, consulta, estadoActual: ref.estado, linkEnviadoEn: ref.linkEnviadoEn, referidoEn: ref.creadoEn, plazoVencido, plazoDias,
      });
      // Primera vez que la persona tiene cuenta en SUMA y no es cliente: se le envía el enlace.
      const enviarCorreo = resultado.estado === ESTADOS_REFERIDO.EN_REVISION && !ref.linkEnviadoEn;
      const linkEnviadoEn = enviarCorreo ? fecha : ref.linkEnviadoEn;
      let campania = null;
      if (resultado.estado === ESTADOS_REFERIDO.EXITOSO) {
        if (!persona || !socio) return null; // sin alguna de las dos cuentas no hay a quién acreditar
        const otro = await this.referidos.tieneOtroExitoso(persona.id, ref.id, tx);
        if (otro) resultado = ResultadoValidacion.rechazado('La persona ya fue referida por otro socio.');
      }
      if (resultado.estado === ESTADOS_REFERIDO.EXITOSO && persona && socio) {
        campania = await this.campaniaVigente(socio.provincia, ahora, tx);
        const texto = (frase) => frase + (campania ? ' · ' + campania.titulo : '');
        await this.acreditarReferido({
          referidoId: ref.id,
          socio: { id: socio.id, puntos: campania?.puntosSocio, detalle: texto('Referido exitoso: ' + new Referido(ref).nombreDePila) },
          invitado: { id: persona.id, puntos: campania?.puntosReferido, detalle: texto('Bienvenida por invitación de ' + new Referido(socio).nombreDePila) },
          fecha,
          campaniaId: campania?.id ?? null,
        }, tx);
      }
      // Una falla técnica se reintenta en minutos; En revisión espera el próximo turno de verificación.
      const siguiente = resultado.reintentar
        ? ISO(new Date(ahora.getTime() + intervalo))
        : resultado.estado === ESTADOS_REFERIDO.EN_REVISION ? ISO(this.turnos.proximo(ahora)) : null;
      await this.referidos.guardarResultado(ref.id, {
        estado: resultado.estado, causa: resultado.causa, tipoCausa: resultado.tipoCausa ?? null, fecha, siguiente,
        usuarioId: persona?.id ?? null, fechaDecision: resultado.esFinal ? fecha : null, campania, linkEnviadoEn: linkEnviadoEn ?? null,
      }, tx);
      // La bitácora registra cada cambio de estado, no cada consulta periódica.
      if (resultado.estado !== ref.estado || ref.intentos === 0 || enviarCorreo)
        await this.auditar('Validación automática de referido', 'Resultado: ' + resultado.estado, tx, {
          objetivoId: ref.id,
          datos: {
            anterior: ref.estado, nuevo: resultado.estado, tipoCausa: resultado.tipoCausa, causa: resultado.causa,
            intento: ref.intentos + 1, reglaVersion: REGLA_REFERIDO, campaniaId: campania?.id ?? null,
            enlaceEnviado: enviarCorreo,
          },
        });
      const nombre = new Referido(ref).nombreDePila;
      if (enviarCorreo)
        await this.notificar(
          ref.socioId,
          'Tu referido está en revisión de cuenta',
          nombre + ' ya tiene su perfil en SUMA; falta que abra su cuenta en una agencia de la Cooperativa.',
          tx,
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
          tx,
          'referido:' + ref.id + ':' + resultado.estado,
        );
      if (enviarCorreo) await this.enviarCorreoApertura({ persona, socio }, tx);
      return { resultado, persona };
    });
    if (!efecto) return null;
    // Al abrir su cuenta, la persona referida también queda como socia verificada.
    if (efecto.resultado.estado === ESTADOS_REFERIDO.EXITOSO && efecto.persona)
      await this.reconocer(efecto.persona.id, ahora, consulta);
    return efecto.resultado;
  }

  /**
   * RF-50-2 / RNF-09: procesa reintentos vencidos y referidos nunca evaluados. Se ejecuta al iniciar
   * y cada minuto, de modo que tras un reinicio se reanudan los reintentos persistidos.
   */
  async procesarPendientes(ahora = new Date(), lote = 50) {
    const fecha = ISO(ahora);
    const validaciones = await this.validaciones.porReintentar(fecha, lote);
    for (const id of validaciones) await this.validarCuenta(id, ahora);
    const referidos = await this.referidos.porEvaluar(fecha, lote);
    for (const id of referidos) await this.reevaluarReferido(id, ahora);
    return { validaciones: validaciones.length, referidos: referidos.length };
  }

  /* ---------- Verificación por lote con la Cooperativa, varias veces al día ---------- */
  /** Ejecuta el turno vigente si aún no se hizo (también al arrancar, si el servidor estaba apagado). */
  async verificarSiCorresponde(ahora = new Date()) {
    const ultima = await this.validaciones.verificacionDesde(ISO(this.turnos.ultimo(ahora)));
    if (ultima?.completa) return null;
    // La Cooperativa no respondió en este turno: se insiste con el intervalo de reintentos.
    const intervalo = (await this.parametroNumero('reintentoValidacionMinutos', 5)) * MINUTO;
    if (ultima && Date.parse(ultima.fecha) + intervalo > ahora.getTime()) return null;
    return this.verificarConCooperativa('AUTOMATICA', ahora);
  }

  /**
   * Pregunta a la Cooperativa por las personas que aún no son socias y aplica el resultado: quien ya
   * abrió su cuenta pasa a «Socio / Cliente» y su invitación queda Exitosa. Quien dio su cédula hace
   * más de `plazoAperturaDias` sin abrir su cuenta ya no entra en las rondas: se le consulta al entrar.
   * @param {'AUTOMATICA' | 'MANUAL'} origen
   */
  async verificarConCooperativa(origen, ahora = new Date()) {
    const plazoDias = await this.parametroNumero('plazoAperturaDias', 30);
    const desde = ISO(new Date(ahora.getTime() - plazoDias * 86_400_000));
    const personas = await this.personas.porVerificar(await this.referidos.personasEnRevision(), desde);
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
        await this.aplicarConsulta(id, ahora, consulta, () => nuevosSocios++);
      } catch (error) {
        // El fallo de una persona no detiene a las demás; se vuelve a intentar en este mismo turno.
        completa = false;
        console.error('Verificación con la Cooperativa:', error instanceof Error ? error.message : error);
      }
    }
    return this.validaciones.guardarVerificacion({ origen, fecha: ISO(ahora), completa, consultadas: personas.length, nuevosSocios });
  }
}
