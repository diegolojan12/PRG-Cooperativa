/** Seguimiento de referidos (RF-11): consulta, registro, corrección, baja y asociación con un socio. */
import { despues } from '../../../comun/despues.mjs';
import { finDelDia, inicioDelDia, toDate } from '../../../comun/dominio/calendario.mjs';
import { provincia } from '../../../comun/dominio/provincias.mjs';
import { fail, fecha, now, person, text } from '../../../comun/entrada.mjs';
import { CuentaCooperativa, publicUser } from '../../accesos/dominio/acceso.mjs';
import { CodigoReferido, ESTADOS_REFERIDO, Referido } from '../dominio/referidos.mjs';

const ASOCIACION_DIAS = 30; // RF-11-5
const POR_PAGINA_SOCIO = 10;
const POR_PAGINA_GESTION = 20; // RF-11-3
const YA_ES_CLIENTE = 'Este correo ya es de un cliente de la Cooperativa. Refiere a otra persona.';
const limiteAsociacion = () => new Date(Date.now() - ASOCIACION_DIAS * 86_400_000);

/**
 * @param {{ referidos: import('./puertos.mjs').RepositorioReferidos, personas: import('./puertos.mjs').Personas,
 *   validacion: import('./validacion.mjs').ValidacionAutomatica, transaccion: import('./puertos.mjs').Transaccion,
 *   registrar: import('./puertos.mjs').Registrar, notificar: import('./puertos.mjs').Notificar,
 *   generarCodigo: (usuario: object, tx: unknown) => Promise<string>,
 *   exigirNoCliente: (persona: object, campo: string, mensaje: string) => Promise<void>,
 *   participa: (rol: string, tx?: unknown) => Promise<boolean>, esParticipante: (rol: object) => boolean }} puertos
 */
export function crearReferidos({
  referidos, personas, validacion, transaccion, registrar, notificar, generarCodigo, exigirNoCliente, participa, esParticipante,
}) {
  const buscar = async (id, tx, opciones = {}) => (await referidos.porId(id, tx, opciones)) ?? fail('No se encontró el referido.', 404);
  const exigirCuentaAprobada = (socio) => {
    if (!CuentaCooperativa.estaAprobada(socio?.cuentaEstado))
      fail('El socio referidor debe tener una cuenta aprobada.', 409, { socioId: 'Selecciona un socio con cuenta verificada.' });
  };
  /** RF-11-3: el socio solo ve y busca sus referidos; administración filtra todos. */
  function filtroDe(consulta, usuario) {
    if (consulta.estado && !Referido.estados.includes(consulta.estado)) fail('Estado no válido.');
    const desde = fecha(consulta.desde, 'desde'),
      hasta = fecha(consulta.hasta, 'hasta');
    if (desde && hasta && desde > hasta)
      fail('La fecha inicial debe ser anterior o igual a la final.', 400, { hasta: 'Selecciona una fecha igual o posterior al inicio.' });
    const filtro = {
      estado: consulta.estado || null,
      desde: desde && inicioDelDia(desde),
      hasta: hasta && finDelDia(hasta),
      buscar: text(consulta.buscar, 100, 'buscar').toLowerCase(),
    };
    if (!usuario.esAdmin) return { ...filtro, socioId: usuario.id, nombreDePila: true };
    return {
      ...filtro,
      campania: consulta.campania ? text(consulta.campania, 100, 'campania') : null,
      provincia: consulta.provincia ? text(consulta.provincia, 100, 'provincia') : null,
    };
  }
  /** Une a una persona ya registrada con su socio. Asociar no equivale a aprobar: decide la validación. */
  async function unir(actor, { persona, socio, notas, accion, detalle, aviso, datos }, tx) {
    const ref = await referidos.crear({
      nombre: persona.nombre, correo: persona.correo, celular: persona.celular || '', provincia: persona.provincia ?? null,
      socioId: socio.id, usuarioId: persona.id, creadoEn: now(), notas,
    }, tx);
    await registrar(actor, accion, detalle, tx, { objetivoId: ref.id, datos });
    await notificar(socio.id, 'Nuevo referido asociado', new Referido(ref).nombreDePila + aviso, tx);
    return ref;
  }

  return {
    async listar(usuario, consulta, pagina) {
      const filtro = filtroDe(consulta, usuario);
      const porPagina = usuario.esAdmin ? POR_PAGINA_GESTION : POR_PAGINA_SOCIO;
      const { total, filas } = await referidos.listar(filtro, porPagina, (pagina - 1) * porPagina);
      const conteos = await referidos.porEstado(usuario.esAdmin ? null : usuario.id);
      let filtros;
      if (usuario.esAdmin) {
        const opciones = await referidos.opciones();
        const valores = (campo) => [...new Set(opciones.map((r) => r[campo]).filter(Boolean))].toSorted();
        filtros = { campanias: valores('campania'), provincias: valores('provincia') };
      }
      return {
        items: filas.map((r) => (usuario.esAdmin ? new Referido(r).consultaAdmin() : new Referido(r).consultaSocio())),
        total, pagina, porPagina, filtros,
        porEstado: Object.fromEntries(Referido.estados.map((s) => [s, conteos.find((c) => c.estado === s)?.total ?? 0])),
      };
    },
    /** HU-024: la descarga de datos personales queda en la bitácora; el contacto no decide el estado. */
    async exportar(actor, { estado: _estado, ...consulta }) {
      const filas = await referidos.paraContacto(filtroDe(consulta, { esAdmin: true }));
      await registrar(actor, 'Exportación de referidos pendientes', filas.length + ' registros para contacto comercial', undefined, {
        datos: { registros: filas.length },
      });
      return filas;
    },
    codigoDe: (usuarioId) =>
      transaccion(async (tx) => {
        const actual = await personas.porId(usuarioId, tx, { bloquear: true });
        if (!actual?.activo || !(await participa(actual.rol, tx)) || !CuentaCooperativa.estaAprobada(actual.cuentaEstado))
          fail('Necesitas una cuenta de la Cooperativa aprobada para generar tu enlace.', 403);
        return generarCodigo(actual, tx);
      }),
    /** Administración registra un referido, a su nombre o al de un socio con cuenta aprobada. */
    async registrar(actor, entrada) {
      const p = person(entrada);
      const provinciaReferido = provincia(entrada.provincia, { opcional: true });
      let socioId = actor.usuario.id;
      if (entrada.socioId != null) {
        const dueno = await personas.porId(Number(entrada.socioId) || 0);
        exigirCuentaAprobada(dueno?.activo ? dueno : null);
        socioId = Number(entrada.socioId);
      }
      if (p.correo === actor.usuario.correo)
        fail('Usa los datos de otra persona. No puedes referirte a ti mismo.', 400, { correo: 'Escribe el correo de la persona que quieres referir.' });
      if (entrada.consentimiento !== true)
        fail('Confirma que tienes autorización para compartir estos datos.', 400, {
          consentimiento: 'Marca la casilla para confirmar que la persona te autorizó.',
        });
      // Solo se refiere a quien NO es cliente de la Cooperativa (consulta por correo: el socio no conoce su cédula).
      await exigirNoCliente({ correo: p.correo }, 'correo', YA_ES_CLIENTE);
      const { id } = await transaccion(async (tx) => {
        const ref = await referidos.crear({ ...p, socioId, creadoEn: now(), notas: text(entrada.notas, 500, 'notas'), provincia: provinciaReferido }, tx);
        await registrar(actor, 'Referido registrado', `Referido #${ref.id}: ${p.nombre}`, tx, { objetivoId: ref.id });
        await notificar(socioId, 'Referido registrado', new Referido(ref).nombreDePila + ' se añadió a tus referidos.', tx);
        return ref;
      });
      // Si la persona ya tiene cuenta en SUMA, recibe el correo de apertura y pasa a En revisión.
      await despues(() => validacion.reevaluarReferido(id));
      return new Referido(await buscar(id)).consultaAdmin();
    },
    async corregir(actor, id, entrada) {
      await transaccion(async (tx) => {
        const ref = await buscar(id, tx, { bloquear: true });
        if (ref.estado !== ESTADOS_REFERIDO.INICIAL)
          fail('Solo se editan referidos en estado Inicial. El estado lo decide la validación automática.', 403);
        if (ref.usuarioId) fail('Los datos de esta persona están vinculados a su cuenta.', 409);
        const p = person(entrada);
        await exigirNoCliente({ correo: p.correo }, 'correo', YA_ES_CLIENTE);
        await referidos.corregir(ref.id, {
          ...p, notas: text(entrada.notas, 500, 'notas'), provincia: provincia(entrada.provincia, { opcional: true }) ?? ref.provincia ?? null,
        }, tx);
        await registrar(actor, 'Referido actualizado', `Referido #${ref.id}: ${p.nombre}`, tx, { objetivoId: ref.id });
      });
      // RF-11: corregir la asociación inicia una nueva validación automática.
      await despues(() => validacion.reevaluarReferido(id));
    },
    async darDeBaja(actor, id, entrada) {
      const motivo = text(entrada.motivo, 300, 'motivo');
      if (motivo.length < 5)
        fail('Indica el motivo de la baja.', 400, { motivo: 'Escribe al menos 5 caracteres, por ejemplo: Datos duplicados.' });
      await transaccion(async (tx) => {
        const ref = await buscar(id, tx, { bloquear: true });
        await referidos.darDeBaja(ref.id, { fecha: now(), por: actor.usuario.id, motivo }, tx);
        await registrar(actor, 'Referido dado de baja', `Referido #${ref.id}: ${ref.nombre}`, tx, { objetivoId: ref.id, datos: { motivo } });
      });
    },
    /** RF-11-5: personas registradas sin código en los últimos 30 días, y los socios que pueden recibirlas. */
    async asociables() {
      const desde = limiteAsociacion();
      const recientes = (await personas.registradosDesde(desde)).filter((u) => toDate(u.creadoEn) >= desde);
      const referidas = await referidos.yaReferidos(recientes);
      return { usuarios: recientes.filter((u) => !referidas.has(u.id)).map(publicUser), socios: await personas.conCuentaVerificada() };
    },
    async asociar(actor, entrada) {
      const usuarioId = Number(entrada.usuarioId),
        socioId = Number(entrada.socioId);
      if (![usuarioId, socioId].every((id) => Number.isSafeInteger(id) && id > 0) || usuarioId === socioId)
        fail('Elige un usuario y un socio referidor distintos.', 400, { socioId: 'El socio referidor debe ser otra persona.' });
      const { id } = await transaccion(async (tx) => {
        const persona = await personas.participante(usuarioId, tx, { bloquear: true });
        const socio = await personas.participante(socioId, tx);
        if (!persona || !socio) fail('No se encontró el usuario o el socio.', 404);
        exigirCuentaAprobada(socio);
        if (toDate(persona.creadoEn) < limiteAsociacion())
          fail('Solo se puede asociar dentro de los 30 días siguientes al registro.', 409);
        if (await referidos.previo(persona.id, persona.correo, tx)) fail('Este usuario ya tiene un referido asociado.', 409);
        await exigirNoCliente(persona, 'usuarioId', 'Esta persona ya es cliente de la Cooperativa; no se puede referir.');
        return unir(actor, {
          persona, socio, notas: 'Asociación manual por administración', accion: 'Asociación manual',
          detalle: `${persona.nombre} → ${socio.nombre}`, aviso: ' se asoció a tus referidos.', datos: { usuarioId: persona.id, socioId: socio.id },
        }, tx);
      });
      await despues(() => validacion.reevaluarReferido(id));
      return new Referido(await buscar(id)).consultaAdmin();
    },
    /**
     * HU-019 / RF-11-5: quien ya tenía cuenta abre un enlace de invitación e inicia sesión. Se asocia al
     * socio con las mismas reglas de la asociación manual (cuenta de 30 días o menos y sin referidor previo).
     */
    async aceptarInvitacion(actor, codigoReferido) {
      const { codigo } = new CodigoReferido(text(codigoReferido, 8, 'codigoReferido').toUpperCase());
      if (!esParticipante(actor.usuario.rolInfo))
        fail('Las invitaciones son para socios y clientes.', 403, { codigoReferido: 'Tu tipo de cuenta no participa en referidos.' });
      const { id, socio } = await transaccion(async (tx) => {
        const persona = (await personas.porId(actor.usuario.id, tx, { bloquear: true })) ?? fail('No se encontró el usuario.', 404);
        const quienInvita = await personas.participantePorCodigo(codigo, tx);
        if (!quienInvita || !CuentaCooperativa.estaAprobada(quienInvita.cuentaEstado))
          fail('El código no pertenece a un socio con una cuenta aprobada.', 400, { codigoReferido: 'Revisa el enlace que recibiste.' });
        if (quienInvita.id === persona.id)
          fail('No puedes usar tu propio enlace de invitación.', 409, { codigoReferido: 'Comparte tu enlace con otra persona.' });
        const previo = await referidos.previo(persona.id, persona.correo, tx);
        if (previo)
          fail(previo.socioId === quienInvita.id ? 'Ya eres referido de este socio.' : 'Tu cuenta ya está asociada a otro socio referidor.', 409, {
            codigoReferido: 'Solo se puede tener un socio referidor.',
          });
        await exigirNoCliente(persona, 'codigoReferido', 'Tu correo ya tiene una cuenta en la Cooperativa; las invitaciones son para personas nuevas.');
        if (toDate(persona.creadoEn) < limiteAsociacion())
          fail('Las invitaciones solo se asocian a cuentas creadas en los últimos ' + ASOCIACION_DIAS + ' días.', 409, {
            codigoReferido: 'Tu cuenta tiene más de ' + ASOCIACION_DIAS + ' días; las invitaciones son para personas nuevas.',
          });
        const ref = await unir(actor, {
          persona, socio: quienInvita, notas: 'Asociado por enlace al iniciar sesión', accion: 'Referido asociado por enlace',
          detalle: 'Cuenta existente asociada al iniciar sesión con invitación', aviso: ' aceptó tu invitación.', datos: { socioId: quienInvita.id },
        }, tx);
        return { id: ref.id, socio: new Referido(quienInvita).nombreDePila };
      });
      await despues(() => validacion.reevaluarReferido(id));
      const { estado, causa } = await buscar(id);
      return { asociado: true, socio, estado, causa };
    },
    /** En qué etapa va la invitación de la persona (Inicial → En revisión → Exitoso); null si ya es socia. */
    async miInvitacion(usuario) {
      const ref = await referidos.deInvitado(usuario.id);
      if (ref) return new Referido(ref).consultaInvitado(ref.nombreSocio);
      // Quien se registró sin invitación y aún no tiene cuenta de ahorro ve el mismo camino, sin socio.
      if (!esParticipante(usuario.rolInfo) || publicUser(usuario).cuentaVerificada) return null;
      const etapa = (clave, titulo, estado, cuando = null) => ({ clave, titulo, estado, fecha: cuando });
      return {
        socio: null,
        estado: 'EN_REVISION',
        causa: null,
        progreso: [
          etapa('INICIAL', 'Registro en SUMA', 'HECHA', usuario.creadoEn ?? null),
          etapa('EN_REVISION', 'Apertura de cuenta', 'EN_CURSO'),
          etapa('EXITOSO', 'Cuenta verificada', 'PENDIENTE'),
        ],
      };
    },
    async detalle(id) {
      const ref = await buscar(id);
      return {
        id: ref.id, nombre: ref.nombre, correo: ref.correo, celular: ref.celular,
        notas: ref.notas ?? '', provincia: ref.provincia ?? null, estado: ref.estado,
      };
    },
  };
}
