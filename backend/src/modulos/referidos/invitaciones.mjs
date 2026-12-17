/** Lo que comparten el registro, la validación automática y las rutas de referidos sobre una invitación. */
import { fail, now } from '../../comun/entrada.mjs';
import { CodigoReferido, ESTADOS_REFERIDO, Referido } from './dominio/referidos.mjs';

/**
 * La cuenta de ahorro se abre en persona, en una agencia de la Cooperativa. Si se configura, el correo
 * al referido incluye la página oficial con requisitos y agencias (p. ej. https://www.lorente.fin.ec/ahorro-socio/).
 */
const URL_INFO_APERTURA = process.env.SUMA_URL_APERTURA_CUENTA || null;

export function crearInvitaciones({
  campaniaVigente, db, claveCorreo, cifrar, correoIndice, log, baseClientes, notify,
  guardarCorreo,
}) {
  /** Beneficios que se anuncian en el correo: la campaña vigente de la provincia o los puntos base. */
  async function beneficiosReferido(provinciaSocio, client) {
    const campania = await campaniaVigente(provinciaSocio, new Date(), client);
    if (campania)
      return { puntos: campania.puntosReferido, campania: campania.titulo };
    const [fila] = await db.query('SELECT valor FROM "Configuracion" WHERE clave=$1', ['puntosReferido'], client);
    return { puntos: Number(fila?.valor) || 0, campania: null };
  }
  /** Correo que invita a abrir la cuenta de ahorro en una agencia, con los beneficios de SUMA. */
  async function enviarEnlaceApertura({ persona, socio }, client) {
    if (!persona?.correo) return;
    const beneficios = await beneficiosReferido(socio?.provincia, client);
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
        ...(URL_INFO_APERTURA ? ['Requisitos y agencias: ' + URL_INFO_APERTURA] : []),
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
    }, {}, client);
  }
  /** Un referido no puede ser cliente de la Cooperativa. Si la base no responde, se deja continuar. */
  async function exigirNoCliente(persona, campo, mensajeCampo) {
    const consulta = await baseClientes.buscar(persona).catch(() => ({ disponible: false }));
    if (consulta.disponible && consulta.cliente)
      fail('Esta persona ya tiene una cuenta en la Cooperativa. Solo se puede referir a personas nuevas.', 409, {
        [campo]: mensajeCampo,
      });
  }
  async function generarCodigo(usuario, client) {
    if (usuario.codigoReferido) return usuario.codigoReferido;
    await db.query('SELECT pg_advisory_xact_lock(15274005)', [], client);
    for (let intento = 0; intento < 5; intento++) {
      const codigo = CodigoReferido.generar().codigo;
      const [actual] = await db.query(
        'UPDATE "Usuario" SET "codigoReferido"=$2 WHERE id=$1 AND NOT EXISTS (SELECT 1 FROM "Usuario" WHERE "codigoReferido"=$2) RETURNING "codigoReferido"',
        [usuario.id, codigo], client,
      );
      if (actual) return actual.codigoReferido;
    }
    fail('No se pudo generar el enlace. Inténtalo de nuevo.', 503);
  }
  /** RF-11: quien se registra con un código queda asociado al socio, en la misma transacción del registro. */
  async function asociarAlRegistrarse({ req, user, socio, persona, provincia }, client) {
    const [previo] = await db.query(
      'SELECT id,"socioId",estado FROM "Referido" WHERE COALESCE("correoIndice",correo)=$1 AND "eliminadoEn" IS NULL FOR UPDATE',
      [claveCorreo(persona.correo)], client,
    );
    if (previo && (previo.socioId !== socio.id || previo.estado !== ESTADOS_REFERIDO.INICIAL))
      fail('Ya existe un referido activo con ese correo.', 409, { codigoReferido: 'Contacta a soporte para revisar la asociación.' });
    const [ref] = previo
      ? await db.query('UPDATE "Referido" SET "usuarioId"=$2,nombre=$3,celular=$4,provincia=$5 WHERE id=$1 RETURNING id', [
          previo.id, user.id, persona.nombre, cifrar('celular', persona.celular), provincia,
        ], client)
      : await db.query(
          'INSERT INTO "Referido" (nombre,correo,celular,"socioId","creadoEn","usuarioId","correoIndice",provincia) VALUES ($1,$2,$3,$4,$5,$6,$7,$8) RETURNING id',
          [persona.nombre, cifrar('correo', persona.correo), cifrar('celular', persona.celular), socio.id, now(), user.id, correoIndice(persona.correo), provincia], client,
        );
    await log(req, user, 'Referido asociado por código', 'Registro mediante invitación', client, { objetivoId: ref.id, datos: { socioId: socio.id } });
    await notify(socio.id, 'Nuevo referido asociado', new Referido({ nombre: persona.nombre }).nombreDePila + ' se registró con tu código.', client);
  }

  return { enviarEnlaceApertura, exigirNoCliente, generarCodigo, asociarAlRegistrarse };
}
