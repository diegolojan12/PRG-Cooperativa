import { readFile, stat } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';

/**
 * Base de clientes de la Cooperativa, consultada por correo (nueva lógica de referidos).
 *
 * Una persona que ya es cliente no puede ser referida. Una persona referida pasa a Exitoso
 * cuando su correo aparece en esta base con la cuenta activa.
 *
 * Contrato de `buscarPorCorreo(correo)`:
 *   { disponible: false, causa }                  archivo ausente o ilegible (se reintenta)
 *   { disponible: true, cliente: null }           el correo no está en la base
 *   { disponible: true, cliente: { activa } }     el correo es de un cliente
 * Solo se expone si la cuenta está activa: nunca nombres, cédulas ni productos.
 */
export class BaseClientes {
  async buscarPorCorreo(_correo) {
    throw new Error('Implementa buscarPorCorreo() en la base de clientes.');
  }
}

/** Separa una línea CSV respetando comillas dobles. */
export function dividirCsv(linea, separador = ',') {
  const campos = [];
  let actual = '',
    comillas = false;
  for (let i = 0; i < linea.length; i++) {
    const c = linea[i];
    if (comillas) {
      if (c === '"' && linea[i + 1] === '"') (actual += '"'), i++;
      else if (c === '"') comillas = false;
      else actual += c;
    } else if (c === '"') comillas = true;
    else if (c === separador) campos.push(actual.trim()), (actual = '');
    else actual += c;
  }
  campos.push(actual.trim());
  return campos;
}

const sinTildes = (texto) =>
  texto
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .toLowerCase();
const activa = (valor) => /^(si|true|1|activa|activo|s|yes)$/.test(sinTildes(String(valor ?? '').trim()));

/**
 * Lee el corte de clientes que entrega la Cooperativa como CSV. Se usa el encabezado para
 * ubicar la columna del correo y la de "Cuenta Activa", así que el orden de columnas no importa.
 * El archivo se vuelve a leer solo cuando cambia su fecha de modificación.
 */
export function analizarCsvClientes(contenido) {
  const lineas = contenido.replace(/^﻿/, '').split(/\r?\n/).filter((l) => l.trim());
  if (!lineas.length) throw new Error('La base de clientes está vacía.');
  const separador = lineas[0].includes(';') && !lineas[0].includes(',') ? ';' : ',';
  const encabezado = dividirCsv(lineas[0], separador).map(sinTildes);
  const colCorreo = encabezado.findIndex((h) => h.includes('correo') || h === 'email');
  const colActiva = encabezado.findIndex((h) => h.includes('activa') || h.includes('activo') || h === 'habilitada');
  if (colCorreo < 0) throw new Error('La base de clientes no tiene una columna de correo.');
  const clientes = new Map();
  for (const linea of lineas.slice(1)) {
    const campos = dividirCsv(linea, separador);
    const correo = campos[colCorreo]?.toLowerCase();
    if (!correo || !correo.includes('@')) continue;
    // Si el correo se repite (varios productos), basta con una cuenta activa.
    const esActiva = colActiva < 0 ? true : activa(campos[colActiva]);
    clientes.set(correo, { activa: esActiva || clientes.get(correo)?.activa === true });
  }
  return clientes;
}

export class BaseClientesCsv extends BaseClientes {
  /** @param {string | string[]} rutas uno o varios cortes CSV; un correo es cliente si aparece en cualquiera. */
  constructor(rutas) {
    super();
    this.rutas = [rutas].flat();
    this.cache = null;
    this.version = null;
  }

  async cargar() {
    const infos = await Promise.all(this.rutas.map((r) => stat(r)));
    const version = infos.map((i) => i.mtimeMs + ':' + i.size).join('|');
    if (this.version !== version) {
      const clientes = new Map();
      for (const ruta of this.rutas)
        for (const [correo, c] of analizarCsvClientes(await readFile(ruta, 'utf8')))
          clientes.set(correo, { activa: c.activa || clientes.get(correo)?.activa === true });
      this.cache = clientes;
      this.version = version;
    }
    return this.cache;
  }

  async buscarPorCorreo(correo) {
    try {
      const clientes = await this.cargar();
      const cliente = clientes.get(String(correo ?? '').trim().toLowerCase());
      return { disponible: true, cliente: cliente ? { activa: cliente.activa } : null };
    } catch {
      return {
        disponible: false,
        causa: 'La base de clientes de la Cooperativa no está disponible. Reintentaremos automáticamente.',
      };
    }
  }
}

/** Base fija en memoria: la usan las pruebas automáticas. */
export class BaseClientesMemoria extends BaseClientes {
  constructor(registros = {}) {
    super();
    this.registros = new Map(Object.entries(registros).map(([c, v]) => [c.toLowerCase(), v]));
  }
  /** Simula que la Cooperativa abrió (o rechazó) la cuenta de ese correo. */
  abrir(correo, activa = true) {
    this.registros.set(String(correo).toLowerCase(), { activa });
  }
  async buscarPorCorreo(correo) {
    const cliente = this.registros.get(String(correo ?? '').toLowerCase());
    return { disponible: true, cliente: cliente ? { activa: cliente.activa !== false } : null };
  }
}

/** Corte de cuentas de ahorro activas de la Cooperativa (datos de prueba); el simulador de apertura escribe aquí. */
export const RUTA_CUENTAS_AHORRO = fileURLToPath(new URL('../../datos/cuentas-ahorro-activas.csv', import.meta.url));

/**
 * SUMA_BASE_CLIENTES = ruta(s) del CSV separadas por ";" o ",". Por defecto se leen los dos cortes
 * de la Cooperativa: backend/datos/clientes-cooperativa.csv y backend/datos/cuentas-ahorro-activas.csv.
 */
export function crearBaseClientes(ruta = process.env.SUMA_BASE_CLIENTES) {
  const rutas = ruta
    ? String(ruta).split(/[;,]/).map((r) => r.trim()).filter(Boolean)
    : [fileURLToPath(new URL('../../datos/clientes-cooperativa.csv', import.meta.url)), RUTA_CUENTAS_AHORRO];
  return new BaseClientesCsv(rutas);
}
