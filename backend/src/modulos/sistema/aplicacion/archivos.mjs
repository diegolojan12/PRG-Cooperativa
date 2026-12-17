/** Archivos subidos (RF-21-1). Los demás módulos usan `guardar` e `imagenPropia`. */
import { fail, idDe, now, text } from '../../../comun/entrada.mjs';
import { ARCHIVO_MAX_BYTES, TIPOS_ARCHIVO } from '../../aprendizaje/dominio/aprendizaje.mjs';

const IMAGENES = ['image/png', 'image/jpeg'];

/**
 * @param {{ archivos: import('./puertos.mjs').RepositorioArchivos, almacenamiento: import('./puertos.mjs').Almacenamiento,
 *   registrar: import('./puertos.mjs').Registrar }} puertos
 */
export function crearArchivos({ archivos, almacenamiento, registrar }) {
  async function guardar({ nombre, tipo, extension, datos }, usuarioId) {
    const clave = await almacenamiento.guardar(datos, extension);
    return archivos.crear({ nombre, tipo, tamano: datos.length, clave, por: usuarioId, fecha: now() });
  }
  return {
    guardar,
    /** Comprueba que la imagen exista y la haya subido esa persona. Sin imagen devuelve null. */
    async imagenPropia(imagenId, usuarioId) {
      if (imagenId === null || imagenId === undefined || imagenId === '') return null;
      const a = await archivos.porId(idDe(imagenId, 'No se encontró la imagen.'));
      if (!a || a.creadoPor !== usuarioId || !IMAGENES.includes(a.tipo)) fail('No se encontró la imagen.', 404);
      return a.id;
    },
    async subir(actor, { tipo, nombre, datos }) {
      if (!Object.hasOwn(TIPOS_ARCHIVO, tipo)) fail('Formato no admitido. Usa PDF, MP4, WEBM, PNG o JPG.', 415);
      if (!Buffer.isBuffer(datos) || !datos.length) fail('El archivo está vacío.');
      if (datos.length > ARCHIVO_MAX_BYTES) fail('El archivo supera 50 MB.', 413);
      let legible = 'archivo.' + TIPOS_ARCHIVO[tipo];
      try {
        legible = text(decodeURIComponent(nombre ?? legible), 150, 'nombre') || legible;
      } catch {
        /* nombre por defecto */
      }
      const fila = await guardar({ nombre: legible, tipo, extension: TIPOS_ARCHIVO[tipo], datos }, actor.usuario.id);
      await registrar(actor, 'Archivo subido', legible, undefined, { objetivoId: fila.id, datos: { tamano: datos.length } });
      return fila;
    },
    async abrir(id) {
      const a = (await archivos.porId(id)) ?? fail('No se encontró el archivo.', 404);
      return { nombre: a.nombre, tipo: a.tipo, contenido: await almacenamiento.leer(a.clave) };
    },
  };
}
