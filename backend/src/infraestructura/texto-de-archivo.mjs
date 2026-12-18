/** Extrae el texto de un PDF, Word (.docx) o archivo de texto, para usarlo como fuente de la IA. */
export const TIPOS_FUENTE = {
  'application/pdf': 'pdf',
  'application/vnd.openxmlformats-officedocument.wordprocessingml.document': 'docx',
  'text/plain': 'txt',
  'text/markdown': 'txt',
};

/** @returns {Promise<string>} lanza un error si el archivo está dañado o protegido */
export async function textoDeArchivo(datos, tipo) {
  if (TIPOS_FUENTE[tipo] === 'pdf') {
    const { extractText, getDocumentProxy } = await import('unpdf');
    return (await extractText(await getDocumentProxy(new Uint8Array(datos)), { mergePages: true })).text;
  }
  if (TIPOS_FUENTE[tipo] === 'docx') {
    const mammoth = await import('mammoth');
    return (await (mammoth.default ?? mammoth).extractRawText({ buffer: datos })).value;
  }
  return datos.toString('utf8');
}
