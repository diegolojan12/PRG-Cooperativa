import { randomBytes, randomInt } from 'node:crypto';
import { mkdir, readFile, rename, writeFile, appendFile } from 'node:fs/promises';
import { dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { RUTA_CUENTAS_AHORRO, dividirCsv } from './base-clientes.mjs';

/**
 * SIMULADOR de apertura de cuentas de ahorro de la Cooperativa (solo para demostración).
 *
 * Reproduce el formulario público de la Cooperativa: la persona envía su solicitud, la Cooperativa
 * la verifica durante un tiempo de espera y la aprueba. Al aprobarse, la cuenta se agrega como
 * activa a `backend/datos/cuentas-ahorro-activas.csv`, que es la base que SUMA consulta para
 * decidir si un referido en "Cuenta en revisión" pasa a "Referido exitoso".
 *
 * Etapas de la solicitud:  RECIBIDA → EN_VERIFICACION → APROBADA | RECHAZADA
 * Las solicitudes en curso se guardan en `backend/datos/solicitudes-apertura.json` (no versionado).
 */
export const AGENCIAS = Object.freeze(['MATRIZ', 'CATAMAYO', 'ZAMORA', 'SARAGURO', 'MACARÁ', 'CARIAMANGA', 'YANTZAZA']);
export const PRODUCTOS = Object.freeze({
  Ahorro: Object.freeze(['Mi Ahorro Programado', 'Ahorro a la Vista', 'Ahorro Infantil', 'Ahorro Futuro']),
});
export const ESTADOS_SOLICITUD = Object.freeze({
  RECIBIDA: 'RECIBIDA',
  EN_VERIFICACION: 'EN_VERIFICACION',
  APROBADA: 'APROBADA',
  RECHAZADA: 'RECHAZADA',
});
const ENCABEZADO = [
  'Número de cuenta', 'Nombre', 'Apellidos', 'Cédula', 'Dirección de correo electrónico', 'Teléfono', 'Agencia',
  'Producto', 'Productos Ahorro', 'Comentarios / Preguntas', 'Tratamiento de datos personales', 'Fecha de apertura',
  'Cuenta Activa',
];

class ErrorSolicitud extends Error {
  constructor(message, campos, status = 400) {
    super(message);
    this.status = status;
    this.campos = campos;
  }
}

const sinTildes = (t) => String(t ?? '').normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase();
const texto = (v) => String(v ?? '').trim().replace(/\s+/g, ' ');
const csv = (v) => (/[",\n\r]/.test(v) ? '"' + v.replace(/"/g, '""') + '"' : v);

/** Cédula ecuatoriana: 10 dígitos, provincia 01-24 (o 30), tercer dígito < 6 y dígito verificador módulo 10. */
export function cedulaValida(cedula) {
  if (!/^\d{10}$/.test(cedula)) return false;
  const provincia = Number(cedula.slice(0, 2));
  if (!((provincia >= 1 && provincia <= 24) || provincia === 30) || Number(cedula[2]) >= 6) return false;
  let suma = 0;
  for (let i = 0; i < 9; i++) {
    let v = Number(cedula[i]) * (i % 2 ? 1 : 2);
    if (v > 9) v -= 9;
    suma += v;
  }
  return (10 - (suma % 10)) % 10 === Number(cedula[9]);
}

/** Valida los campos del formulario de la Cooperativa; lanza ErrorSolicitud con el detalle por campo. */
export function validarFormulario(datos = {}) {
  const f = {
    nombre: texto(datos.nombre),
    apellidos: texto(datos.apellidos),
    cedula: texto(datos.cedula),
    correo: texto(datos.correo).toLowerCase(),
    telefono: texto(datos.telefono).replace(/[\s-]/g, ''),
    agencia: texto(datos.agencia),
    producto: texto(datos.producto),
    productoAhorro: texto(datos.productoAhorro),
    comentarios: texto(datos.comentarios),
    tratamientoDatos: datos.tratamientoDatos === true || /^s[ií]$/i.test(texto(datos.tratamientoDatos)),
    noSoyRobot: datos.noSoyRobot === true,
  };
  const nombreOk = (v) => /^[\p{L}' .-]{2,60}$/u.test(v);
  const errores = {};
  if (!nombreOk(f.nombre)) errores.nombre = 'Escribe tu nombre (solo letras).';
  if (!nombreOk(f.apellidos)) errores.apellidos = 'Escribe tus apellidos (solo letras).';
  // Demostración: basta con 10 dígitos. Con SUMA_APERTURA_CEDULA_ESTRICTA=true se exige el dígito verificador.
  const estricta = process.env.SUMA_APERTURA_CEDULA_ESTRICTA === 'true';
  if (!/^\d{10}$/.test(f.cedula)) errores.cedula = 'La cédula debe tener 10 dígitos.';
  else if (estricta && !cedulaValida(f.cedula)) errores.cedula = 'La cédula no es válida. Revisa los 10 dígitos.';
  if (!/^[^\s@]{1,64}@[^\s@]+\.[^\s@]{2,}$/.test(f.correo) || f.correo.length > 120)
    errores.correo = 'Escribe un correo completo, por ejemplo nombre@correo.com.';
  if (!/^09\d{8}$/.test(f.telefono)) errores.telefono = 'Escribe un celular de 10 dígitos que empiece con 09.';
  if (!AGENCIAS.includes(f.agencia)) errores.agencia = 'Elige una agencia de la lista.';
  if (!PRODUCTOS[f.producto]) errores.producto = 'Elige un producto de la lista.';
  else if (!PRODUCTOS[f.producto].includes(f.productoAhorro)) errores.productoAhorro = 'Elige un producto de ahorro.';
  if (f.comentarios.length < 3 || f.comentarios.length > 500)
    errores.comentarios = 'Cuéntanos en pocas palabras qué necesitas (máximo 500 caracteres).';
  if (!f.tratamientoDatos) errores.tratamientoDatos = 'Debes autorizar el tratamiento de datos para abrir la cuenta.';
  if (!f.noSoyRobot) errores.noSoyRobot = 'Confirma que no eres un robot.';
  if (Object.keys(errores).length) throw new ErrorSolicitud('Revisa los campos marcados.', errores);
  return f;
}

export class SimuladorAperturaCuentas {
  /**
   * @param {object} [opciones]
   * @param {string} [opciones.rutaCuentas]      CSV de cuentas activas donde se agrega la cuenta aprobada
   * @param {string} [opciones.rutaSolicitudes]  JSON con las solicitudes del simulador
   * @param {number} [opciones.esperaMs]         tiempo total hasta la aprobación
   * @param {() => Date} [opciones.reloj]
   */
  constructor({ rutaCuentas = RUTA_CUENTAS_AHORRO, rutaSolicitudes, esperaMs = 60_000, reloj = () => new Date() } = {}) {
    this.rutaCuentas = rutaCuentas;
    this.rutaSolicitudes =
      rutaSolicitudes ?? fileURLToPath(new URL('../../datos/solicitudes-apertura.json', import.meta.url));
    this.esperaMs = esperaMs;
    this.reloj = reloj;
    this.cola = Promise.resolve();
  }

  /** Serializa lecturas/escrituras de archivos (un solo proceso). */
  enCola(tarea) {
    const r = this.cola.then(tarea, tarea);
    this.cola = r.catch(() => {});
    return r;
  }

  async leerSolicitudes() {
    try {
      return JSON.parse(await readFile(this.rutaSolicitudes, 'utf8'));
    } catch (error) {
      if (error.code === 'ENOENT') return [];
      throw error;
    }
  }

  async guardarSolicitudes(lista) {
    await mkdir(dirname(this.rutaSolicitudes), { recursive: true });
    const tmp = this.rutaSolicitudes + '.tmp';
    await writeFile(tmp, JSON.stringify(lista, null, 2), 'utf8');
    await rename(tmp, this.rutaSolicitudes);
  }

  /** Lee el CSV de cuentas y devuelve las columnas que importan para evitar duplicados. */
  async cuentasExistentes() {
    let contenido = '';
    try {
      contenido = await readFile(this.rutaCuentas, 'utf8');
    } catch (error) {
      if (error.code !== 'ENOENT') throw error;
    }
    const lineas = contenido.replace(/^﻿/, '').split(/\r?\n/).filter((l) => l.trim());
    if (!lineas.length)
      return { cedulas: new Set(), correos: new Set(), numeros: new Set(), vacio: true, sinSalto: false, encabezado: ENCABEZADO };
    const encabezado = dividirCsv(lineas[0]);
    const enc = encabezado.map(sinTildes);
    const col = (pred) => enc.findIndex(pred);
    const cCed = col((h) => h.includes('cedula'));
    const cCorreo = col((h) => h.includes('correo') || h === 'email');
    const cNum = col((h) => h.includes('numero de cuenta'));
    const cedulas = new Set(), correos = new Set(), numeros = new Set();
    for (const linea of lineas.slice(1)) {
      const c = dividirCsv(linea);
      if (cCed >= 0 && c[cCed]) cedulas.add(c[cCed]);
      if (cCorreo >= 0 && c[cCorreo]) correos.add(c[cCorreo].toLowerCase());
      if (cNum >= 0 && c[cNum]) numeros.add(c[cNum]);
    }
    return { cedulas, correos, numeros, vacio: false, sinSalto: !contenido.endsWith('\n'), encabezado };
  }

  /** Vista pública de una solicitud: sin cédula, correo ni teléfono. */
  vista(s, ahora = this.reloj()) {
    const restante = Math.max(0, Date.parse(s.aprobarEn) - ahora.getTime());
    return {
      id: s.id,
      estado: s.estado,
      nombre: s.nombre.split(' ')[0],
      agencia: s.agencia,
      producto: s.producto,
      productoAhorro: s.productoAhorro,
      creadaEn: s.creadaEn,
      verificacionEn: s.verificacionEn,
      aprobarEn: s.aprobarEn,
      resueltaEn: s.resueltaEn ?? null,
      segundosRestantes: s.estado === ESTADOS_SOLICITUD.APROBADA || s.estado === ESTADOS_SOLICITUD.RECHAZADA ? 0 : Math.ceil(restante / 1000),
      numeroCuenta: s.numeroCuenta ? '••••' + s.numeroCuenta.slice(-4) : null,
      motivo: s.motivo ?? null,
      desdeSuma: !!s.usuarioId,
    };
  }

  /** Recibe la solicitud. La aprobación ocurre sola cuando vence el tiempo de espera. */
  /**
   * @param datos      campos del formulario
   * @param usuarioId  usuario de SUMA que la pidió desde su panel (se vincula al aprobarse) o null
   */
  async solicitar(datos, usuarioId = null) {
    const f = validarFormulario(datos);
    return this.enCola(async () => {
      const ahora = this.reloj();
      const [solicitudes, cuentas] = await Promise.all([this.leerSolicitudes(), this.cuentasExistentes()]);
      const abierta = (s) => s.estado !== ESTADOS_SOLICITUD.RECHAZADA;
      if (cuentas.cedulas.has(f.cedula) || cuentas.correos.has(f.correo))
        throw new ErrorSolicitud('Ya tienes una cuenta de ahorro activa en la Cooperativa.', {
          [cuentas.cedulas.has(f.cedula) ? 'cedula' : 'correo']: 'Esta persona ya es socia de la Cooperativa.',
        }, 409);
      if (solicitudes.some((s) => abierta(s) && (s.cedula === f.cedula || s.correo === f.correo)))
        throw new ErrorSolicitud('Ya hay una solicitud de apertura en curso con estos datos.', {
          cedula: 'Espera la respuesta de tu solicitud anterior.',
        }, 409);
      const solicitud = {
        id: randomBytes(12).toString('hex'),
        estado: ESTADOS_SOLICITUD.RECIBIDA,
        ...f,
        noSoyRobot: undefined,
        usuarioId: usuarioId ?? null,
        creadaEn: ahora.toISOString(),
        // La verificación de documentos empieza al tercio del tiempo de espera.
        verificacionEn: new Date(ahora.getTime() + Math.round(this.esperaMs / 3)).toISOString(),
        aprobarEn: new Date(ahora.getTime() + this.esperaMs).toISOString(),
      };
      solicitudes.push(solicitud);
      await this.guardarSolicitudes(solicitudes);
      return this.vista(solicitud, ahora);
    });
  }

  /** Estado actual de una solicitud (avanza las que ya vencieron antes de responder). */
  async consultar(id) {
    if (!/^[a-f0-9]{24}$/.test(String(id))) return null;
    await this.procesar();
    const s = (await this.leerSolicitudes()).find((x) => x.id === id);
    return s ? this.vista(s) : null;
  }

  /**
   * Avanza las solicitudes según el reloj y agrega las aprobadas al CSV de cuentas activas.
   * @returns {Promise<{ correo, numero, cedula, usuarioId }[]>} cuentas aprobadas en esta pasada
   */
  procesar() {
    return this.enCola(async () => {
      const ahora = this.reloj();
      const solicitudes = await this.leerSolicitudes();
      const aprobadas = [];
      let cambio = false;
      let cuentas = null;
      for (const s of solicitudes) {
        if (s.estado === ESTADOS_SOLICITUD.RECIBIDA && Date.parse(s.verificacionEn) <= ahora.getTime()) {
          s.estado = ESTADOS_SOLICITUD.EN_VERIFICACION;
          cambio = true;
        }
        if (s.estado !== ESTADOS_SOLICITUD.EN_VERIFICACION || Date.parse(s.aprobarEn) > ahora.getTime()) continue;
        cuentas ??= await this.cuentasExistentes();
        if (cuentas.cedulas.has(s.cedula) || cuentas.correos.has(s.correo)) {
          s.estado = ESTADOS_SOLICITUD.RECHAZADA;
          s.motivo = 'La persona ya tenía una cuenta en la Cooperativa.';
        } else {
          let numero;
          // 10 dígitos: es el formato que acepta la vinculación de cuentas en SUMA.
          do numero = '4' + String(randomInt(100_000_000, 999_999_999));
          while (cuentas.numeros.has(numero));
          // La fila respeta el orden de columnas del archivo; las columnas desconocidas quedan vacías.
          const valores = {
            'numero de cuenta': numero, nombre: s.nombre, apellidos: s.apellidos, cedula: s.cedula,
            'direccion de correo electronico': s.correo, telefono: s.telefono, agencia: s.agencia,
            producto: s.producto, 'productos ahorro': s.productoAhorro, 'comentarios / preguntas': s.comentarios,
            'tratamiento de datos personales': 'Sí', 'fecha de apertura': ahora.toISOString().slice(0, 10),
            'cuenta activa': 'Sí',
          };
          const fila = cuentas.encabezado.map((h) => {
            const clave = sinTildes(h).trim();
            if (clave.includes('correo') || clave === 'email') return s.correo;
            return valores[clave] ?? '';
          });
          const prefijo = cuentas.vacio
            ? '﻿' + ENCABEZADO.map(csv).join(',') + '\n'
            : cuentas.sinSalto ? '\n' : '';
          await mkdir(dirname(this.rutaCuentas), { recursive: true });
          await appendFile(this.rutaCuentas, prefijo + fila.map(csv).join(',') + '\n', 'utf8');
          cuentas.vacio = cuentas.sinSalto = false;
          cuentas.cedulas.add(s.cedula);
          cuentas.correos.add(s.correo);
          cuentas.numeros.add(numero);
          s.estado = ESTADOS_SOLICITUD.APROBADA;
          s.numeroCuenta = numero;
          aprobadas.push({ correo: s.correo, numero, cedula: s.cedula, usuarioId: s.usuarioId ?? null });
        }
        s.resueltaEn = ahora.toISOString();
        cambio = true;
      }
      if (cambio) await this.guardarSolicitudes(solicitudes);
      return aprobadas;
    });
  }

  /** Cuentas activas del CSV en el formato de la réplica institucional (para poder vincularlas en SUMA). */
  async cuentasActivas() {
    let contenido;
    try {
      contenido = await readFile(this.rutaCuentas, 'utf8');
    } catch {
      return [];
    }
    const lineas = contenido.replace(/^﻿/, '').split(/\r?\n/).filter((l) => l.trim());
    if (!lineas.length) return [];
    const enc = dividirCsv(lineas[0]).map(sinTildes);
    const col = (pred) => enc.findIndex(pred);
    const cNum = col((h) => h.includes('numero de cuenta'));
    const cCed = col((h) => h.includes('cedula'));
    const cCorreo = col((h) => h.includes('correo') || h === 'email');
    const cActiva = col((h) => h.includes('activa'));
    if (cNum < 0 || cCed < 0) return [];
    return lineas.slice(1).map((l) => {
      const c = dividirCsv(l);
      return {
        identificador: c[cCed],
        tipoCuenta: 'ahorros',
        numero: c[cNum],
        correo: cCorreo >= 0 ? c[cCorreo] : null,
        habilitada: cActiva < 0 || /^s[ií]$/i.test(c[cActiva] ?? ''),
      };
    });
  }
}

/** SUMA_APERTURA_ESPERA_SEGUNDOS: tiempo de espera simulado hasta aprobar la cuenta (por defecto 60 s). */
export function crearSimuladorApertura() {
  const segundos = Number(process.env.SUMA_APERTURA_ESPERA_SEGUNDOS);
  return new SimuladorAperturaCuentas({ esperaMs: (Number.isFinite(segundos) && segundos >= 0 ? segundos : 60) * 1000 });
}
