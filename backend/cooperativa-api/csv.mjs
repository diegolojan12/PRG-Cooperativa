/** Separa una línea CSV respetando comillas dobles. */
export function dividirCsv(linea) {
  const campos = [];
  let actual = '';
  let comillas = false;
  for (let i = 0; i < linea.length; i++) {
    const c = linea[i];
    if (comillas) {
      if (c === '"' && linea[i + 1] === '"') {
        actual += '"';
        i++;
      } else if (c === '"') comillas = false;
      else actual += c;
    } else if (c === '"') comillas = true;
    else if (c === ',') {
      campos.push(actual.trim());
      actual = '';
    } else actual += c;
  }
  campos.push(actual.trim());
  return campos;
}
const ESTADOS = { inactiva: 2, inmovilizada: 2, cancelada: 3 };
const simple = (t) => t.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().trim();

/**
 * Lee un corte de la Cooperativa. Las columnas se ubican por su encabezado, en cualquier orden:
 * Número de cuenta, Nombre, Apellidos, Cédula, Fecha de nacimiento, Dirección de correo electrónico, Teléfono, Agencia,
 * Producto, Productos Ahorro, Fecha de apertura, Cuenta Activa (Sí, Inactiva o Cancelada) y Número de socio (vacío: es cliente, sin certificados de aportación).
 */
export function leerCorte(contenido) {
  const lineas = contenido.replace(/^﻿/, '').split(/\r?\n/).filter((l) => l.trim());
  const encabezado = dividirCsv(lineas[0] ?? '').map(simple);
  const col = (nombre) => encabezado.findIndex((h) => h === nombre);
  const indices = {
    numero: col('numero de cuenta'), nombre: col('nombre'), apellidos: col('apellidos'), cedula: col('cedula'),
    correo: encabezado.findIndex((h) => h.includes('correo')), telefono: col('telefono'), agencia: col('agencia'),
    producto: col('producto'), productoAhorro: col('productos ahorro'), fecha: col('fecha de apertura'),
    activa: col('cuenta activa'), numeroSocio: col('numero de socio'), nacimiento: col('fecha de nacimiento'),
  };
  for (const c of ['nombre', 'cedula', 'correo', 'activa'])
    if (indices[c] < 0) throw new Error('Al corte de la Cooperativa le falta la columna: ' + c);
  return lineas.slice(1).map((linea) => {
    const campos = dividirCsv(linea);
    const r = Object.fromEntries(Object.entries(indices).map(([k, i]) => [k, (i >= 0 && campos[i]) || null]));
    // Sí = activa; también Inactiva (o Inmovilizada) y Cancelada (SEPS tabla 58). No hay cuentas «por crear».
    const estado = /^s[ií]$/i.test(r.activa ?? '') ? 1 : ESTADOS[(r.activa ?? '').toLowerCase()] ?? null;
    if (estado === null && /^\d{10}$/.test(r.cedula ?? ''))
      throw new Error(`Cuenta Activa de la cédula ${r.cedula} debe ser Sí, Inactiva o Cancelada (vino «${r.activa ?? ''}»).`);
    return { ...r, correo: r.correo?.toLowerCase() ?? null, activa: estado === 1, estado };
  }).filter((r) => /^\d{10}$/.test(r.cedula ?? ''));
}
