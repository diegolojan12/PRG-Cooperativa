/**
 * Sprint 4 · Campañas de premios, niveles, ajustes, insignias y retos (HU-030 a HU-036, HU-060, HU-064).
 * Reglas puras: no tocan la base de datos.
 */
import { errorDeDominio } from '../../../comun/dominio/errores.mjs';

const fallo = (mensaje, campos, estado = 400) => {
  throw errorDeDominio(mensaje, estado, campos);
};
const entero = (valor) => (typeof valor === 'string' && /^-?\d+$/.test(valor.trim()) ? Number(valor) : valor);
const textoPlano = (valor, max, campo, min = 1) => {
  const texto = typeof valor === 'string' ? valor.trim() : '';
  if (texto.length < min || texto.length > max)
    fallo('Revisa el campo ' + campo + '.', { [campo]: `Usa entre ${min} y ${max} caracteres.` });
  if (/<\s*\/?\s*[a-z!]/i.test(texto) || /\b(script|javascript):/i.test(texto))
    fallo('No se permiten etiquetas HTML ni código.', { [campo]: 'Escribe solo texto.' });
  return texto;
};
const fechaIso = (valor, campo) => {
  if (typeof valor !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(valor) || Number.isNaN(Date.parse(valor + 'T00:00:00Z')))
    fallo('Usa fechas con el formato AAAA-MM-DD.', { [campo]: 'Ejemplo: 2026-12-20.' });
  return valor;
};

/* ---------- HU-064: campañas de premios (temporadas) ---------- */
const MESES = ['ene', 'feb', 'mar', 'abr', 'may', 'jun', 'jul', 'ago', 'sep', 'oct', 'nov', 'dic'];
export class TemporadaPuntos {
  static MESES_MIN = 1;
  static MESES_MAX = 12;
  static MESES_DEFECTO = 3;
  static AVISO_DIAS = 7;

  static validarMeses(valor) {
    const meses = entero(valor);
    if (!Number.isInteger(meses) || meses < this.MESES_MIN || meses > this.MESES_MAX)
      fallo('La campaña de premios dura entre 1 y 12 meses.', { temporadaMeses: 'Elige un número de 1 a 12.' });
    return meses;
  }
  /** Fecha AAAA-MM-DD sumando meses (el día se ajusta al último del mes si no existe). */
  static sumarMeses(inicio, meses) {
    const [a, m, d] = inicio.split('-').map(Number);
    const destino = new Date(Date.UTC(a, m - 1 + meses, 1));
    const ultimo = new Date(Date.UTC(destino.getUTCFullYear(), destino.getUTCMonth() + 1, 0)).getUTCDate();
    destino.setUTCDate(Math.min(d, ultimo));
    return destino.toISOString().slice(0, 10);
  }
  /** Periodo [inicio, fin): la campaña termina el día anterior a `fin`. */
  static periodo(inicio, meses) {
    const fin = this.sumarMeses(inicio, meses);
    const ultimoDia = new Date(Date.parse(fin + 'T00:00:00Z') - 86_400_000).toISOString().slice(0, 10);
    const etiqueta = (f) => MESES[Number(f.slice(5, 7)) - 1] + ' ' + f.slice(0, 4);
    return { inicio, fin, nombre: 'Campaña ' + etiqueta(inicio) + ' – ' + etiqueta(ultimoDia) };
  }
  static diasRestantes(fin, hoy) {
    return Math.max(0, Math.round((Date.parse(fin + 'T00:00:00Z') - Date.parse(hoy + 'T00:00:00Z')) / 86_400_000));
  }
}

/* ---------- HU-030 / HU-031: niveles (RF-16) ---------- */
export class EscalaNiveles {
  static MIN = 2;
  static MAX = 10;

  /** RF-16-4: entre 2 y 10 niveles con umbrales enteros, únicos y crecientes; el primero en 0. */
  static validar(lista) {
    if (!Array.isArray(lista) || lista.length < this.MIN || lista.length > this.MAX)
      fallo('Define entre 2 y 10 niveles.', { niveles: 'Agrega o quita niveles hasta tener entre 2 y 10.' });
    const niveles = lista.map((n, i) => {
      const umbral = entero(n?.umbral);
      const nombre = textoPlano(n?.nombre, 40, 'nivel' + (i + 1));
      if (!Number.isInteger(umbral) || umbral < 0 || umbral > 1_000_000)
        fallo('El umbral del nivel ' + (i + 1) + ' no es válido.', { ['umbral' + (i + 1)]: 'Usa un número entero desde 0.' });
      return { nombre, umbral, orden: i + 1 };
    });
    if (niveles[0].umbral !== 0)
      fallo('El primer nivel empieza en 0 puntos.', { umbral1: 'El primer nivel debe tener umbral 0.' });
    niveles.forEach((n, i) => {
      if (i && n.umbral <= niveles[i - 1].umbral)
        fallo('Los umbrales deben ser únicos y crecientes.', {
          ['umbral' + (i + 1)]: 'Debe ser mayor que ' + niveles[i - 1].umbral + '.',
        });
    });
    return niveles;
  }
  /** RF-16-1 / RF-16-2: nivel por puntos acumulados históricos y puntos faltantes (mínimo 0). */
  static nivelDe(niveles, acumulado) {
    const ordenados = [...niveles].sort((a, b) => a.umbral - b.umbral);
    let indice = 0;
    ordenados.forEach((n, i) => {
      if (acumulado >= n.umbral) indice = i;
    });
    const actual = ordenados[indice] ?? null;
    const siguiente = ordenados[indice + 1] ?? null;
    const faltan = siguiente ? Math.max(0, siguiente.umbral - acumulado) : 0;
    const tramo = siguiente ? siguiente.umbral - actual.umbral : 1;
    const progreso = siguiente ? Math.min(100, Math.round(((acumulado - actual.umbral) / tramo) * 100)) : 100;
    return { actual, siguiente, faltan, progreso };
  }
}

/* ---------- HU-060: ajuste manual (RF-15) ---------- */
export class AjustePuntos {
  static LIMITE = 10_000;
  static validar({ cantidad, motivo, saldo }) {
    const valor = entero(cantidad);
    if (!Number.isInteger(valor) || valor === 0 || Math.abs(valor) > this.LIMITE)
      fallo('La cantidad debe ser un entero distinto de 0, entre −10 000 y 10 000.', {
        cantidad: 'Usa un número entero; negativo para restar.',
      });
    const texto = typeof motivo === 'string' ? motivo.trim() : '';
    if (texto.length < 10 || texto.length > 200)
      fallo('El motivo debe tener entre 10 y 200 caracteres.', { motivo: 'Explica el motivo en 10 a 200 caracteres.' });
    textoPlano(texto, 200, 'motivo', 10);
    if (Number(saldo) + valor < 0)
      fallo('El ajuste dejaría el saldo en negativo. Saldo actual: ' + saldo + ' puntos.', {
        cantidad: 'Puedes restar como máximo ' + saldo + ' puntos.',
      }, 409);
    return { cantidad: valor, motivo: texto };
  }
}

/* ---------- HU-033 / HU-034: insignias (RF-17) ---------- */
export const TIPOS_LOGRO = Object.freeze({
  REFERIDO: 'Referidos exitosos',
  CAPACITACION: 'Capacitaciones aprobadas',
  RETO: 'Retos cumplidos',
  TRIVIA: 'Partidas de trivia',
  JUEGO: 'Juegos completados',
  TALLER: 'Talleres asistidos',
});
export const ICONOS_INSIGNIA = Object.freeze(['lucide-medalla', 'lucide-objetivo', 'lucide-invitar', 'book', 'game', 'gift', 'heart', 'points']);
export class Insignia {
  static validar(datos) {
    const nombre = textoPlano(datos?.nombre, 60, 'nombre', 3);
    const descripcion = textoPlano(datos?.descripcion ?? '', 200, 'descripcion', 0);
    if (!Object.hasOwn(TIPOS_LOGRO, datos?.tipoLogro))
      fallo('Elige el tipo de logro.', { tipoLogro: 'Elige qué actividad cuenta para la insignia.' });
    const meta = entero(datos?.meta);
    if (!Number.isInteger(meta) || meta < 1 || meta > 1000)
      fallo('La meta debe ser un entero de 1 a 1000.', { meta: 'Usa un número de 1 a 1000.' });
    const icono = ICONOS_INSIGNIA.includes(datos?.icono) ? datos.icono : 'lucide-medalla';
    return { nombre, descripcion, tipoLogro: datos.tipoLogro, meta, icono };
  }
}

/* ---------- HU-035 / HU-036: retos (RF-18) ---------- */
export const ACTIVIDADES_RETO = Object.freeze({
  TRIVIA: 'Partidas de trivia',
  JUEGO: 'Juegos completados',
  CAPACITACION: 'Capacitaciones aprobadas',
  TALLER: 'Talleres asistidos',
  REFERIDO: 'Referidos exitosos',
});
export class Reto {
  static ESTADOS = Object.freeze(['ACTIVO', 'FINALIZADO']);
  static validar(datos) {
    const titulo = textoPlano(datos?.titulo, 80, 'titulo', 3);
    const descripcion = textoPlano(datos?.descripcion ?? '', 300, 'descripcion', 0);
    if (!Object.hasOwn(ACTIVIDADES_RETO, datos?.actividad))
      fallo('Elige la actividad que mide el reto.', { actividad: 'Elige una actividad.' });
    const meta = entero(datos?.meta);
    if (!Number.isInteger(meta) || meta < 1 || meta > 1000)
      fallo('La meta debe estar entre 1 y 1000.', { meta: 'Usa un número de 1 a 1000.' });
    const puntos = entero(datos?.puntos);
    if (!Number.isInteger(puntos) || puntos < 1 || puntos > 10_000)
      fallo('Los puntos del reto van de 1 a 10 000.', { puntos: 'Usa un número de 1 a 10 000.' });
    const inicio = fechaIso(datos?.inicio, 'inicio');
    const fin = fechaIso(datos?.fin, 'fin');
    if (fin <= inicio) fallo('La fecha de fin debe ser posterior a la de inicio.', { fin: 'Elige una fecha posterior al inicio.' });
    return { titulo, descripcion, actividad: datos.actividad, meta, puntos, inicio, fin };
  }
  /** RF-18-3: avance de 0 a 100 %. */
  static avance(cuenta, meta) {
    return Math.min(100, Math.round((Number(cuenta) / meta) * 100));
  }
}
