/**
 * Juegos interactivos además de la trivia: Clasifica, Parejas y Simulador del mes.
 * Reglas puras: no tocan la base de datos. El contenido de cada juego es un JSON que el gestor
 * llena a mano o a partir de un borrador de IA; siempre se valida aquí antes de guardarlo.
 */
import { errorDeDominio } from '../../../comun/dominio/errores.mjs';
import { TEMAS } from './aprendizaje.mjs';

const fallo = (mensaje, campos, estado = 400) => {
  throw errorDeDominio(mensaje, estado, campos);
};
const texto = (valor, max, campo, min = 1) => {
  const t = typeof valor === 'string' ? valor.trim().replace(/\s+/g, ' ') : '';
  if (t.length < min || t.length > max) fallo('Revisa el campo ' + campo + '.', { [campo]: `Usa entre ${min} y ${max} caracteres.` });
  if (/<\s*\/?\s*[a-z!]/i.test(t) || /\b(script|javascript):/i.test(t)) fallo('No se permiten etiquetas HTML ni código.', { [campo]: 'Escribe solo texto.' });
  return t;
};
const lista = (valor, min, max, campo, nombre) => {
  if (!Array.isArray(valor) || valor.length < min || valor.length > max)
    fallo(`Agrega de ${min} a ${max} ${nombre}.`, { [campo]: `Usa de ${min} a ${max} ${nombre}.` });
  return valor;
};
const entero = (valor, min, max, campo) => {
  const n = typeof valor === 'string' && /^-?\d+$/.test(valor.trim()) ? Number(valor) : valor;
  if (!Number.isInteger(n) || n < min || n > max) fallo('Revisa el campo ' + campo + '.', { [campo]: `Usa un entero de ${min} a ${max}.` });
  return n;
};

export const TIPOS_JUEGO = Object.freeze({
  CLASIFICA: 'Clasifica',
  PAREJAS: 'Parejas',
  SIMULADOR: 'Simulador del mes',
});
export const ESTADOS_JUEGO = Object.freeze(['BORRADOR', 'PUBLICADO', 'INACTIVO']);

/** Reglas de cada tipo de juego. `validar` normaliza el contenido y lanza error si no sirve. */
const CONTENIDO = {
  /** Tarjetas que se arrastran a 2 o 3 canastas. */
  CLASIFICA(c) {
    const canastas = lista(c?.canastas, 2, 3, 'canastas', 'canastas').map((k, i) => ({
      nombre: texto(k?.nombre ?? k, 40, `canastas.${i}`),
    }));
    const tarjetas = lista(c?.tarjetas, 4, 16, 'tarjetas', 'tarjetas').map((t, i) => ({
      texto: texto(t?.texto, 90, `tarjetas.${i}.texto`, 2),
      canasta: entero(t?.canasta, 0, canastas.length - 1, `tarjetas.${i}.canasta`),
      explicacion: texto(t?.explicacion, 220, `tarjetas.${i}.explicacion`, 5),
    }));
    for (let i = 0; i < canastas.length; i++)
      if (!tarjetas.some((t) => t.canasta === i)) fallo('Cada canasta necesita al menos una tarjeta.', { tarjetas: `Falta una tarjeta para «${canastas[i].nombre}».` });
    return { canastas, tarjetas };
  },
  /** Concepto ↔ definición. */
  PAREJAS(c) {
    const parejas = lista(c?.parejas, 3, 8, 'parejas', 'parejas').map((p, i) => ({
      concepto: texto(p?.concepto, 50, `parejas.${i}.concepto`, 2),
      definicion: texto(p?.definicion, 160, `parejas.${i}.definicion`, 5),
    }));
    const vistos = new Set();
    for (const p of parejas) {
      const k = p.concepto.toLowerCase();
      if (vistos.has(k)) fallo('Hay conceptos repetidos.', { parejas: `«${p.concepto}» está repetido.` });
      vistos.add(k);
    }
    return { parejas };
  },
  /** Una historia de 3 a 6 situaciones con 2 o 3 opciones; cada opción mueve 3 medidores. */
  SIMULADOR(c) {
    const personaje = texto(c?.personaje, 40, 'personaje', 2);
    const ingreso = entero(c?.ingreso, 50, 100_000, 'ingreso');
    const situaciones = lista(c?.situaciones, 3, 6, 'situaciones', 'situaciones').map((s, i) => {
      const opciones = lista(s?.opciones, 2, 3, `situaciones.${i}.opciones`, 'opciones').map((o, j) => {
        const campo = `situaciones.${i}.opciones.${j}`;
        const efecto = o?.efecto ?? {};
        return {
          texto: texto(o?.texto, 120, campo + '.texto', 2),
          efecto: {
            dinero: entero(efecto.dinero ?? 0, -100_000, 100_000, campo + '.dinero'),
            ahorro: entero(efecto.ahorro ?? 0, -100_000, 100_000, campo + '.ahorro'),
            deuda: entero(efecto.deuda ?? 0, -100_000, 100_000, campo + '.deuda'),
          },
          recomendada: o?.recomendada === true,
          explicacion: texto(o?.explicacion, 220, campo + '.explicacion', 5),
        };
      });
      if (opciones.filter((o) => o.recomendada).length !== 1)
        fallo('Cada situación necesita exactamente una opción recomendada.', { [`situaciones.${i}`]: 'Marca una sola opción recomendada.' });
      return { titulo: texto(s?.titulo, 60, `situaciones.${i}.titulo`, 2), texto: texto(s?.texto, 300, `situaciones.${i}.texto`, 10), opciones };
    });
    return { personaje, ingreso, situaciones };
  },
};

export class Juego {
  static validar(datos) {
    if (!Object.hasOwn(TIPOS_JUEGO, datos?.tipo)) fallo('Elige el tipo de juego.', { tipo: 'Elige Clasifica, Parejas o Simulador.' });
    const titulo = texto(datos?.titulo, 80, 'titulo', 3);
    const descripcion = texto(datos?.descripcion ?? '', 240, 'descripcion', 0);
    if (!TEMAS.includes(datos?.tema)) fallo('Elige el tema.', { tema: 'Elige un tema de la lista.' });
    const contenido = CONTENIDO[datos.tipo](datos?.contenido);
    return { tipo: datos.tipo, titulo, descripcion, tema: datos.tema, contenido };
  }

  /** Para publicar un borrador generado con IA, el gestor debe confirmar que lo revisó. */
  static validarPublicacion(juego, revisado) {
    if (juego.generadoIA && revisado !== true)
      fallo('Revisa el contenido generado con IA antes de publicarlo.', { revisado: 'Confirma que revisaste cada elemento.' });
  }

  /**
   * Corrige la partida en el servidor. Devuelve aciertos y total.
   * - Clasifica: respuestas[i] = canasta elegida para la tarjeta i.
   * - Parejas: se completa siempre; los intentos de más bajan el puntaje.
   * - Simulador: respuestas[i] = opción elegida en la situación i; cuenta las recomendadas.
   */
  static corregir(tipo, contenido, respuestas, intentos) {
    if (tipo === 'CLASIFICA') {
      const r = Array.isArray(respuestas) ? respuestas : [];
      if (r.length !== contenido.tarjetas.length) fallo('Clasifica todas las tarjetas.', undefined, 409);
      return { aciertos: contenido.tarjetas.filter((t, i) => r[i] === t.canasta).length, total: contenido.tarjetas.length };
    }
    if (tipo === 'PAREJAS') {
      const total = contenido.parejas.length;
      const usados = Number.isInteger(intentos) && intentos >= total ? intentos : total;
      // Cada intento fallido descuenta una pareja; nunca baja de la mitad.
      return { aciertos: Math.max(Math.ceil(total / 2), total - (usados - total)), total };
    }
    const r = Array.isArray(respuestas) ? respuestas : [];
    if (r.length !== contenido.situaciones.length) fallo('Responde todas las situaciones.', undefined, 409);
    return {
      aciertos: contenido.situaciones.filter((s, i) => s.opciones[r[i]]?.recomendada).length,
      total: contenido.situaciones.length,
    };
  }

  /** Puntos proporcionales al resultado sobre el parámetro puntosJuego. */
  static puntos(aciertos, total, puntosJuego) {
    return total ? Math.round((aciertos / total) * Number(puntosJuego || 0)) : 0;
  }
}
