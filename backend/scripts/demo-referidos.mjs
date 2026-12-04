/**
 * Datos de prueba del seguimiento de referidos (solo desarrollo). Idempotente: se puede ejecutar varias veces.
 *  - Crea a Jorge Loján (jorge@ejemplo.ec), que llegó por la invitación de Daniela y va en "Cuenta en revisión".
 *  - Le da cuenta en SUMA a María López (maria@ejemplo.ec) para que su referido pase a "Cuenta en revisión".
 * Clave de ambos: Suma2026!
 * Se marca el enlace de apertura como ya enviado para que la validación automática no escriba a estos
 * correos ficticios; el resto del estado lo sigue decidiendo la validación (Exitoso al abrir la cuenta).
 */
import { Database, hashPassword } from '../src/database.mjs';

if (process.env.NODE_ENV === 'production') throw new Error('Los datos demo solo se crean en desarrollo.');

const CAUSA = 'Debe abrir su cuenta en una agencia de la Cooperativa; esperamos su confirmación.';
const db = new Database();
try {
  await db.init();
  const indice = (correo) => db.datos.correoIndice(correo) ?? correo;
  const [socio] = await db.query('SELECT id FROM "Usuario" WHERE COALESCE("correoIndice",correo)=$1', [
    indice('socio@suma.ec'),
  ]);
  if (!socio) throw new Error('No existe socio@suma.ec. Ejecuta primero npm run db:seed.');
  const [aviso] = await db.query('SELECT version FROM "AvisoPrivacidad" WHERE vigente');
  const ahora = new Date();
  const haceDias = (d) => new Date(ahora.getTime() - d * 86_400_000).toISOString();

  /** Cuenta en SUMA de una persona referida (sin cuenta en la Cooperativa, como en el registro real). */
  async function usuarioReferido(nombre, correo, celular) {
    const [existe] = await db.query('SELECT id FROM "Usuario" WHERE COALESCE("correoIndice",correo)=$1', [indice(correo)]);
    if (existe) return existe.id;
    const [u] = await db.query(
      `INSERT INTO "Usuario" (nombre,correo,celular,"passwordHash","correoIndice","celularIndice","correoVerificado",provincia)
       VALUES ($1,$2,$3,$4,$5,$6,TRUE,'Loja') RETURNING id`,
      [nombre, db.datos.cifrar('correo', correo), db.datos.cifrar('celular', celular), hashPassword('Suma2026!'),
        indice(correo), db.datos.huella('celular:' + celular) ?? null],
    );
    if (aviso)
      await db.query('INSERT INTO "AceptacionTerminos" ("usuarioId",version,fecha) VALUES ($1,$2,$3)', [u.id, aviso.version, ahora.toISOString()]);
    await db.query('INSERT INTO "Notificacion" ("usuarioId",titulo,mensaje,fecha) VALUES ($1,$2,$3,$4)', [
      u.id, 'Bienvenido a SUMA', 'Para invitar necesitas una cuenta de ahorro. Se abre en persona, en cualquier agencia de la Cooperativa: da este mismo correo y la reconoceremos sola.', ahora.toISOString(),
    ]);
    return u.id;
  }

  /** Deja el referido en "Cuenta en revisión", vinculado a la cuenta de la persona. */
  async function enRevision(nombre, correo, celular, usuarioId, creadoEn, enlaceEn) {
    const [ref] = await db.query(
      'SELECT id,estado FROM "Referido" WHERE COALESCE("correoIndice",correo)=$1 AND "eliminadoEn" IS NULL',
      [indice(correo)],
    );
    const id = ref
      ? ref.id
      : (
          await db.query(
            `INSERT INTO "Referido" (nombre,correo,celular,"socioId","creadoEn","correoIndice",provincia)
             VALUES ($1,$2,$3,$4,$5,$6,'Loja') RETURNING id`,
            [nombre, db.datos.cifrar('correo', correo), db.datos.cifrar('celular', celular), socio.id, creadoEn, indice(correo)],
          )
        )[0].id;
    if (ref && !['INICIAL', 'EN_REVISION'].includes(ref.estado)) return; // ya decidido: no se toca
    await db.query(
      `UPDATE "Referido" SET "usuarioId"=$2, estado='EN_REVISION', causa=$3, "tipoCausa"='REQUISITO',
         "linkEnviadoEn"=COALESCE("linkEnviadoEn",$4), "siguienteReintento"=$5 WHERE id=$1`,
      [id, usuarioId, CAUSA, enlaceEn, ahora.toISOString()],
    );
  }

  const jorge = await usuarioReferido('Jorge Loján', 'jorge@ejemplo.ec', '0990000004');
  await enRevision('Jorge Loján', 'jorge@ejemplo.ec', '0990000004', jorge, haceDias(2), haceDias(1));
  const maria = await usuarioReferido('María López', 'maria@ejemplo.ec', '0990000002');
  await enRevision('María López', 'maria@ejemplo.ec', '0990000002', maria, haceDias(0), ahora.toISOString());
  console.log('Listo: jorge@ejemplo.ec y maria@ejemplo.ec (clave Suma2026!) están en "Cuenta en revisión".');
} finally {
  await db.close();
}
