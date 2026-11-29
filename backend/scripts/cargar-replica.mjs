/**
 * Carga un corte de la réplica autorizada de la base institucional (RF-50-1, RNF-24).
 *
 * Uso: npm run db:replica -- <archivo.csv> <referencia> [fechaCorte ISO]
 *   archivo.csv  columnas: identificador,tipoCuenta,numero,correo,habilitada (separador , o ;)
 *   referencia   nombre o número del corte entregado por la Cooperativa (queda en la bitácora)
 *   fechaCorte   fecha y hora del corte; por defecto, ahora. La vigencia se mide desde aquí
 *                con el parámetro fuenteVigenciaHoras (24 h por defecto).
 *
 * Solo se guardan huellas HMAC de la cuenta, del titular y del correo: no se guardan saldos,
 * movimientos ni números de cuenta en claro (RNF-23). Al terminar, valida las solicitudes
 * pendientes con el corte nuevo.
 */
import { readFileSync } from 'node:fs';
import { Database } from '../src/database.mjs';
import { ReplicaInstitucional } from '../src/infraestructura/fuente-institucional.mjs';

const [archivo, referencia, fechaCorte = new Date().toISOString()] = process.argv.slice(2);
if (!archivo || !referencia) {
  console.error('Uso: npm run db:replica -- <archivo.csv> <referencia> [fechaCorte ISO]');
  process.exit(1);
}
const lineas = readFileSync(archivo, 'utf8').replace(/^﻿/, '').split(/\r?\n/).filter((l) => l.trim());
const separador = lineas[0].includes(';') ? ';' : ',';
const columnas = lineas[0].split(separador).map((c) => c.trim());
for (const requerida of ['identificador', 'tipoCuenta', 'numero', 'correo', 'habilitada'])
  if (!columnas.includes(requerida)) throw new Error('Falta la columna ' + requerida + ' en ' + archivo);
const registros = lineas.slice(1).map((linea) => {
  const valores = linea.split(separador).map((v) => v.trim().replace(/^"|"$/g, ''));
  return Object.fromEntries(columnas.map((c, i) => [c, valores[i]]));
});

const db = new Database();
try {
  await db.init();
  const replica = new ReplicaInstitucional(db);
  await replica.cargar(registros, { referencia, fechaCorte });
  console.log(`Réplica institucional cargada: ${registros.length} cuentas · corte ${referencia} (${fechaCorte}).`);
  const pendientes = await db.query(`SELECT id FROM "ValidacionCuenta" WHERE estado='PENDIENTE' AND "siguienteReintento" IS NOT NULL`);
  if (pendientes.length)
    console.log(`${pendientes.length} validaciones pendientes se reintentarán automáticamente con este corte (cada 5 minutos, según reintentoValidacionMinutos).`);
} finally {
  await db.close();
}
