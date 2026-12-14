/**
 * Deja la base de datos de SUMA completa y lista para que todo se conecte a ella (solo desarrollo).
 *
 *   npm run db:completa
 *
 * Es idempotente: se puede repetir sin duplicar nada. Hace, en orden:
 *   1. Aplica todas las migraciones de los Sprints 1 a 5 (esquema completo).
 *   2. Crea los roles, módulos, parámetros y las cuentas de prueba (clave Suma2026!).
 *   3. Carga los datos de partida de cada módulo: niveles, insignias, retos, trivia, capacitaciones,
 *      talleres, juegos, convenios y la campaña de premios vigente.
 *   4. Carga el corte demo de la réplica institucional si aún no hay ninguno.
 *   5. Comprueba la conexión y muestra un resumen de lo que quedó en la base.
 *
 * Requiere DATABASE_URL en backend/.env y la base ya creada (`npm run db:crear` la crea).
 */
import { readFileSync } from 'node:fs';
import { createApi } from '../src/api.mjs';
import { Database } from '../src/database.mjs';
import { ReplicaInstitucional } from '../src/infraestructura/fuente-institucional.mjs';

if (process.env.NODE_ENV === 'production') throw new Error('Esta carga de datos de prueba es solo para desarrollo.');

const destino = new URL(process.env.DATABASE_URL ?? 'postgresql://x');
const db = new Database();
try {
  await db.init(); // aplica las migraciones y, solo la primera vez, las cuentas de prueba
  await db.sembrarReferidosDemo();

  // Al crear la API se siembran los datos de partida de cada módulo; sin temporizadores.
  const api = await createApi(db, { programar: false });
  api.detener?.();

  const [{ n: cortes }] = await db.query('SELECT COUNT(*) AS n FROM "CargaInstitucional"');
  if (Number(cortes) === 0) {
    const lineas = readFileSync(new URL('./replica-demo.csv', import.meta.url), 'utf8').split(/\r?\n/).filter((l) => l.trim());
    const columnas = lineas[0].split(',').map((c) => c.trim());
    const registros = lineas.slice(1).map((l) => Object.fromEntries(l.split(',').map((v, i) => [columnas[i], v.trim()])));
    await new ReplicaInstitucional(db).cargar(registros, { referencia: 'demo', fechaCorte: new Date().toISOString() });
  }

  const [servidor] = await db.query('SELECT current_database() AS base, split_part(version(), \' on \', 1) AS version');
  const migraciones = await db.query('SELECT * FROM "SumaMigracion" ORDER BY 1');
  const [{ n: tablas }] = await db.query("SELECT COUNT(*) AS n FROM information_schema.tables WHERE table_schema = current_schema() AND table_type = 'BASE TABLE'");
  const [{ n: relaciones }] = await db.query("SELECT COUNT(*) AS n FROM information_schema.table_constraints WHERE constraint_schema = current_schema() AND constraint_type = 'FOREIGN KEY'");
  console.log(`Conectado a ${servidor.version} · base "${servidor.base}" en ${destino.hostname}:${destino.port || 5432} como ${decodeURIComponent(destino.username)}.`);
  console.log(`${migraciones.length} migraciones aplicadas · ${tablas} tablas · ${relaciones} relaciones.\n`);

  const grupos = {
    'Acceso y roles': ['Usuario', 'Rol', 'RolPermiso', 'Modulo', 'Sesion', 'DosFactor', 'Configuracion'],
    'Referidos y validación': ['Referido', 'ValidacionCuenta', 'CargaInstitucional', 'RegistroInstitucional'],
    'Puntos y campañas': ['TemporadaPuntos', 'MovimientoPuntos', 'Nivel', 'Insignia', 'InsigniaUsuario', 'Reto', 'RetoCumplido'],
    'Aprendizaje y juegos': ['Capacitacion', 'ModuloCapacitacion', 'Taller', 'InscripcionTaller', 'PreguntaTrivia', 'Juego', 'FuenteIA'],
    'Comercial y comunidad': ['ProductoCooperativa', 'SolicitudContacto', 'Convenio', 'Notificacion', 'Actividad'],
  };
  for (const [grupo, nombres] of Object.entries(grupos)) {
    const cuentas = [];
    for (const nombre of nombres) {
      const [{ n }] = await db.query(`SELECT COUNT(*) AS n FROM "${nombre}"`);
      cuentas.push(`${nombre} ${n}`);
    }
    console.log(`${grupo.padEnd(24)} ${cuentas.join(' · ')}`);
  }
  console.log('\nListo. Cuentas de prueba (clave Suma2026!): admin@suma.ec, gestor@suma.ec, socio@suma.ec, asesor@suma.ec, jorge@suma.ec y maria@suma.ec.');
  console.log('Arranca todo con INICIAR-SUMA.cmd o, solo el backend, con npm run start:dev.');
} finally {
  await db.close();
}
