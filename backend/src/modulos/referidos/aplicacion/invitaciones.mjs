/** Lo que comparten el registro, la validación automática y los casos de uso de referidos sobre una invitación. */
import { fail, now } from '../../../comun/entrada.mjs';
import { CodigoReferido, ESTADOS_REFERIDO, Referido } from '../dominio/referidos.mjs';

/**
 * @param {{ referidos: import('./puertos.mjs').RepositorioReferidos, personas: import('./puertos.mjs').Personas,
 *   baseClientes: import('./puertos.mjs').BaseClientes, parametros: import('./puertos.mjs').Parametros,
 *   registrar: import('./puertos.mjs').Registrar, notificar: import('./puertos.mjs').Notificar,
 *   guardarCorreo: import('./puertos.mjs').GuardarCorreo, urlInfoApertura: string|null,
 *   campaniaVigente: (provincia: string, ahora?: Date, tx?: unknown) => Promise<object|null> }} puertos
 */
export function crearInvitaciones({
  referidos, personas, baseClientes, parametros, registrar, notificar, guardarCorreo, campaniaVigente, urlInfoApertura,
}) {
  /** Beneficios que se anuncian en el correo: la campaña vigente de la provincia o los puntos base. */
  async function beneficiosReferido(provinciaSocio, tx) {
    const campania = await campaniaVigente(provinciaSocio, new Date(), tx);
    if (campania)
      return { puntos: campania.puntosReferido, campania: campania.titulo };
    return { puntos: Number((await parametros(['puntosReferido'], tx)).puntosReferido) || 0, campania: null };
  }
  /** Correo que invita a abrir la cuenta de ahorro en una agencia, con los beneficios de SUMA. */
  async function enviarEnlaceApertura({ persona, socio }, tx) {
    if (!persona?.correo) return;
    const beneficios = await beneficiosReferido(socio?.provincia, tx);
    const nombre = new Referido({ nombre: persona.nombre || 'Hola' }).nombreDePila;
    const invitador = socio?.nombre ? new Referido({ nombre: socio.nombre }).nombreDePila : null;
    await guardarCorreo({
      to: persona.correo,
      subject: 'Abre tu cuenta de ahorro en la Cooperativa y activa tus beneficios',
      text: [
        'Hola ' + nombre + ',',
        '',
        (invitador ? invitador + ' te invitó a SUMA. ' : 'Ya tienes tu perfil en SUMA. ') +
          'El último paso es abrir tu cuenta de ahorro en la Cooperativa Padre Julián Lorente.',
        'La cuenta se abre en persona: acércate a cualquier agencia con tu cédula y da este mismo correo (' + persona.correo + ') o el celular que registraste en SUMA.',
        ...(urlInfoApertura ? ['Requisitos y agencias: ' + urlInfoApertura] : []),
        '',
        'Beneficios al abrir tu cuenta:',
        beneficios.puntos > 0
          ? '- Recibes ' + beneficios.puntos + ' puntos de bienvenida en SUMA' + (beneficios.campania ? ' (campaña ' + beneficios.campania + ').' : '.')
          : '- Acumulas puntos en SUMA por tu participación.',
        invitador ? '- ' + invitador + ' también gana puntos por invitarte.' : '- Puedes invitar a tus conocidos y ganar puntos.',
        '- Canjeas tus puntos por beneficios de la Cooperativa.',
        '',
        'Consultamos a la Cooperativa varias veces al día: así reconocemos tu cuenta sola y tu invitación queda como exitosa, sin trámites extra.',
      ].join('\n'),
    }, {}, tx);
  }
  /** Un referido no puede ser cliente de la Cooperativa. Si la base no responde, se deja continuar. */
  async function exigirNoCliente(persona, campo, mensajeCampo) {
    const consulta = await baseClientes.buscar(persona).catch(() => ({ disponible: false }));
    if (consulta.disponible && consulta.cliente)
      fail('Esta persona ya tiene una cuenta en la Cooperativa. Solo se puede referir a personas nuevas.', 409, {
        [campo]: mensajeCampo,
      });
  }
  async function generarCodigo(usuario, tx) {
    if (usuario.codigoReferido) return usuario.codigoReferido;
    for (let intento = 0; intento < 5; intento++) {
      const codigo = CodigoReferido.generar().codigo;
      if (await personas.asignarCodigo(usuario.id, codigo, tx)) return codigo;
    }
    fail('No se pudo generar el enlace. Inténtalo de nuevo.', 503);
  }
  /** RF-11: quien se registra con un código queda asociado al socio, en la misma transacción del registro. */
  async function asociarAlRegistrarse(actor, { socio, persona, provincia }, tx) {
    const datos = { usuarioId: actor.usuario.id, nombre: persona.nombre, celular: persona.celular, provincia };
    const previo = await referidos.activoPorCorreo(persona.correo, tx);
    if (previo && (previo.socioId !== socio.id || previo.estado !== ESTADOS_REFERIDO.INICIAL))
      fail('Ya existe un referido activo con ese correo.', 409, { codigoReferido: 'Contacta a soporte para revisar la asociación.' });
    if (previo) await referidos.asociar(previo.id, datos, tx);
    const { id } = previo ?? (await referidos.crear({ ...datos, correo: persona.correo, socioId: socio.id, creadoEn: now() }, tx));
    await registrar(actor, 'Referido asociado por código', 'Registro mediante invitación', tx, { objetivoId: id, datos: { socioId: socio.id } });
    await notificar(socio.id, 'Nuevo referido asociado', new Referido({ nombre: persona.nombre }).nombreDePila + ' se registró con tu código.', tx);
  }

  return { enviarEnlaceApertura, exigirNoCliente, generarCodigo, asociarAlRegistrarse };
}
