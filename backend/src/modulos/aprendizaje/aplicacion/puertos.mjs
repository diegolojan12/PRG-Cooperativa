/**
 * Puertos del módulo: lo que los casos de uso piden al exterior; modulo.mjs los conecta con sus adaptadores.
 *
 * @typedef {import('../../../comun/puertos.mjs').Transaccion} Transaccion
 * @typedef {import('../../../comun/puertos.mjs').Notificar} Notificar
 * @typedef {import('../../../comun/puertos.mjs').Registrar} Registrar
 * @typedef {import('../../../comun/puertos.mjs').Parametros} Parametros
 *
 * @typedef {(origen: string, origenId: number, usuarioId: number, tx?: unknown,
 *   extra?: { importe?: number, detalle?: string }) => Promise<unknown>} Acreditar  contrato de Puntos
 * @typedef {{ bloquear: (usuarioId: number, tx?: unknown) => Promise<void> }} Personas  contrato de Accesos
 * @typedef {(actividad: string, ids: number[]) => Promise<(id: number) => unknown>} ValoracionDe
 *
 * @typedef {{ disponible: boolean, proveedores: { nombre: string }[],
 *   generarJson: (pedido: { sistema?: string, usuario: string, validar: (x: any) => any }) =>
 *     Promise<{ datos: any, proveedor: string, modelo: string }> }} ServicioIA
 * @typedef {(datos: Buffer, tipo: string) => Promise<string>} LeerArchivo  texto de un PDF, Word o .txt
 * @typedef {(datos: { nombre: string, capacitacion: string, fecha: string, codigo: string,
 *   puntaje: number, verificarEn: string }) => Buffer} CertificadoPdf
 * @typedef {(destino: string) => Promise<string>} CodigoQr  SVG que abre la URL
 *
 * @typedef {ReturnType<typeof import('../repositorios/valoraciones-pg.mjs').crearValoracionesPg>} RepositorioValoraciones
 * @typedef {ReturnType<typeof import('../repositorios/trivia-pg.mjs').crearTriviaPg>} RepositorioTrivia
 * @typedef {ReturnType<typeof import('../repositorios/juegos-pg.mjs').crearJuegosPg>} RepositorioJuegos
 * @typedef {ReturnType<typeof import('../repositorios/talleres-pg.mjs').crearTalleresPg>} RepositorioTalleres
 * @typedef {ReturnType<typeof import('../repositorios/capacitaciones-pg.mjs').crearCapacitacionesPg>} RepositorioCapacitaciones
 * @typedef {ReturnType<typeof import('../repositorios/fuentes-ia-pg.mjs').crearFuentesIAPg>} RepositorioFuentesIA
 */
export {};
