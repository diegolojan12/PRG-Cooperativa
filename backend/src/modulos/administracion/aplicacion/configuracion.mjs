/** Parámetros globales (RF-14). Cada cambio queda en la bitácora con su valor anterior y el nuevo. */
import { email, fail, text } from '../../../comun/entrada.mjs';
import { FiltroContenido } from '../../comunidad/dominio/moderacion.mjs';
import { TemporadaPuntos } from '../../puntos/dominio/gamificacion.mjs';
import { PUNTOS_POR_ACCION } from '../../puntos/dominio/movimientos.mjs';
import { ParametroGlobal } from '../dominio/parametros.mjs';

const TEXTO_MAX_CONFIG = 500; // RF-14-1
const PALABRAS_BLOQUEADAS_MAX = 2000; // parámetro de moderación (lista separada por comas)
/** Valores internos que no se muestran ni se editan desde la pantalla. */
const OCULTOS = ['verificadorCifrado', 'demoInicializado'];

/**
 * @param {{ configuracion: import('./puertos.mjs').RepositorioConfiguracion, transaccion: import('./puertos.mjs').Transaccion,
 *   registrar: import('./puertos.mjs').Registrar }} puertos
 */
export function crearConfiguracion({ configuracion, transaccion, registrar }) {
  return {
    leer: () => configuracion.visibles(OCULTOS),
    async guardar(actor, datos) {
      const valores = {
        contacto: email(datos.contacto, 'contacto'),
        registroAbierto: typeof datos.registroAbierto === 'boolean'
          ? String(datos.registroAbierto)
          : datos.registroAbierto,
        mensajeBienvenida: text(datos.mensajeBienvenida, TEXTO_MAX_CONFIG, 'mensajeBienvenida'),
        puntosReferido: new ParametroGlobal('puntosReferido').actualizar(datos.puntosReferido),
      };
      if (Object.hasOwn(datos, 'palabrasBloqueadas'))
        valores.palabrasBloqueadas = FiltroContenido.terminosDe(
          text(datos.palabrasBloqueadas, PALABRAS_BLOQUEADAS_MAX, 'palabrasBloqueadas'),
        ).join(', ');
      // HU-064 / HU-065: duración de la campaña de premios y umbral de atención preferente.
      if (Object.hasOwn(datos, 'temporadaMeses'))
        valores.temporadaMeses = String(TemporadaPuntos.validarMeses(datos.temporadaMeses));
      if (Object.hasOwn(datos, 'puntosAtencionPreferente')) {
        const umbral = Number(datos.puntosAtencionPreferente);
        if (!Number.isInteger(umbral) || umbral < 0 || umbral > 100000)
          fail('El umbral de atención preferente va de 0 a 100 000 puntos.', 400, { puntosAtencionPreferente: 'Usa un entero de 0 a 100 000.' });
        valores.puntosAtencionPreferente = String(umbral);
      }
      for (const clave of [...Object.keys(PUNTOS_POR_ACCION), 'valorPunto']) {
        if (Object.hasOwn(datos, clave))
          valores[clave] = new ParametroGlobal(clave).actualizar(datos[clave]);
      }
      if (!['true', 'false'].includes(valores.registroAbierto)) fail('Elige si el registro está abierto.');
      if (!valores.mensajeBienvenida || valores.mensajeBienvenida.length > TEXTO_MAX_CONFIG)
        fail(`El mensaje de bienvenida debe tener entre 1 y ${TEXTO_MAX_CONFIG} caracteres.`, 400, {
          mensajeBienvenida: `Escribe un saludo de máximo ${TEXTO_MAX_CONFIG} caracteres.`,
        });
      await transaccion(async (tx) => {
        const anteriores = await configuracion.bloquear(tx);
        for (const [parametro, nuevo] of Object.entries(valores)) {
          if (anteriores[parametro] === nuevo) continue;
          await configuracion.cambiar(parametro, nuevo, tx);
          // RF-14-2: parámetro, valor anterior y valor nuevo.
          await registrar(actor, 'Parámetro actualizado', parametro, tx, { datos: { parametro, anterior: anteriores[parametro], nuevo } });
        }
      });
    },
  };
}
