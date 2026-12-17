/** Rutas de referidos e invitaciones. Traducen HTTP a casos de uso; no tienen reglas ni consultas. */
import QRCode from 'qrcode';
import { csv, fail, idDe, pagina } from '../../../comun/entrada.mjs';
import { CodigoReferido } from '../dominio/referidos.mjs';

export function rutasReferidos({ route, rate, referidos, current, admin, actorDe }) {
  const id = (req) => idDe(req.params.id, 'No se encontró el referido.');
  /** El socio consulta; solo administración cambia datos (RF-11). */
  const exigirAdmin = async (req, mensaje) => {
    const user = await current(req, 'referidos');
    if (!user.esAdmin) fail(mensaje, 403);
    return user;
  };
  route('get', '/referidos', async (req, res) => {
    const user = await current(req, 'referidos');
    res.json(await referidos.listar(user, req.query, pagina(req.query.pagina)));
  });
  route('get', '/referidos/exportar', async (req, res) => {
    const user = await admin(req, 'referidos');
    const filas = await referidos.exportar(actorDe(req, user), req.query);
    const lineas = [
      ['Nombre', 'Correo', 'Celular', 'Socio referidor', 'Fecha de registro'],
      ...filas.map((r) => [r.nombre, r.correo, r.celular, r.socio, r.creadoEn]),
    ];
    res.attachment('SUMA-referidos.csv').type('text/csv').send('﻿' + lineas.map((fila) => fila.map(csv).join(',')).join('\r\n'));
  });
  route('post', '/referidos/mi-codigo', async (req, res) => {
    const user = await current(req, 'referidos');
    const codigo = await referidos.codigoDe(user.id);
    const enlace = new CodigoReferido(codigo).enlace(process.env.FRONTEND_URL || 'http://localhost:4200');
    res.json({ codigo, enlace, qr: await QRCode.toDataURL(enlace, { width: 256 }) });
  });
  // El socio invita con su enlace o QR y la persona se registra sola; cargar datos a mano es solo de administración.
  route('post', '/referidos', async (req, res) => {
    const user = await exigirAdmin(req, 'Invita con tu enlace o tu código QR: la persona se registra por sí misma en SUMA.');
    res.status(201).json(await referidos.registrar(actorDe(req, user), req.body));
  });
  route('patch', '/referidos/:id', async (req, res) => {
    const user = await exigirAdmin(req, 'Solo administración corrige los datos de un referido.');
    await referidos.corregir(actorDe(req, user), id(req), req.body);
    res.json({ ok: true });
  });
  // RF-11-4 / RNF-12: nadie dictamina a mano, ni siquiera administración; el sistema decide.
  route('patch', '/referidos/:id/dictamen', async (req) => {
    await current(req, 'referidos');
    fail('El estado del referido lo decide la validación automática. Administración solo consulta.', 403);
  });
  // El socio no borra referidos: si la persona no abre su cuenta en el plazo, queda Rechazada sola.
  route('patch', '/referidos/:id/baja', async (req, res) => {
    const user = await exigirAdmin(req, 'Solo administración da de baja un referido.');
    await referidos.darDeBaja(actorDe(req, user), id(req), req.body);
    res.json({ ok: true });
  });
  route('get', '/referidos/asociables', async (req, res) => {
    await admin(req, 'referidos');
    res.json(await referidos.asociables());
  });
  route('post', '/referidos/asociar', async (req, res) => {
    const user = await admin(req, 'referidos');
    res.status(201).json(await referidos.asociar(actorDe(req, user), req.body));
  });
  route('post', '/referidos/aceptar-invitacion', async (req, res) => {
    rate(req, 'aceptar-invitacion', 10);
    const user = await current(req);
    res.status(201).json(await referidos.aceptarInvitacion(actorDe(req, user), req.body.codigoReferido));
  });
  route('get', '/mi-invitacion', async (req, res) => {
    res.json(await referidos.miInvitacion(await current(req)));
  });
  // Se registra después de /referidos/asociables para no capturar esa ruta.
  route('get', '/referidos/:id', async (req, res) => {
    await exigirAdmin(req, 'Solo administración consulta los datos completos de un referido.');
    res.json(await referidos.detalle(id(req)));
  });
}
