import { errorDeDominio } from '../comun/dominio/errores.mjs';
import { BaseClientes } from './base-clientes.mjs';

const LOTE = 200; // máximo de personas por petición que acepta la Cooperativa
const ESPERA_MS = 5000;
const SIN_RESPUESTA = 'La Cooperativa no respondió. Volveremos a consultar automáticamente.';

/**
 * Cliente HTTP de la API de la Cooperativa Padre Julián Lorente. Es el único punto de SUMA que la
 * conoce: hoy atiende la API simulada (backend/cooperativa-api); para usar la real basta con cambiar
 * COOPERATIVA_API_URL y COOPERATIVA_API_KEY, y ajustar aquí los nombres de los campos si difieren.
 */
export class CooperativaApi extends BaseClientes {
  constructor({ url, clave, esperaMs = ESPERA_MS }) {
    super();
    this.url = String(url).replace(/\/+$/, '');
    this.clave = clave;
    this.esperaMs = esperaMs;
  }

  async pedir(metodo, ruta, cuerpo) {
    let r;
    let datos;
    try {
      r = await fetch(this.url + '/v1' + ruta, {
        method: metodo,
        headers: { 'X-Api-Key': this.clave, ...(cuerpo ? { 'Content-Type': 'application/json' } : {}) },
        ...(cuerpo ? { body: JSON.stringify(cuerpo) } : {}),
        redirect: 'error', // la clave no se reenvía a otra dirección
        signal: AbortSignal.timeout(this.esperaMs),
      });
      datos = await r.json();
    } catch {
      throw errorDeDominio(SIN_RESPUESTA, 503);
    }
    if (r.ok) return datos;
    if (r.status === 401) console.error('API de la Cooperativa: COOPERATIVA_API_KEY no es válida.');
    // 401 y 5xx son problemas entre sistemas, no de la persona que usa SUMA.
    if (r.status === 401 || r.status >= 500) throw errorDeDominio(SIN_RESPUESTA, 503);
    throw errorDeDominio(datos?.mensaje ?? SIN_RESPUESTA, r.status, datos?.campos);
  }

  static aConsulta({ estado, coincidencia, vinculo, abiertaEn, clienteDesde }) {
    const titularConfirmado = coincidencia === 'CEDULA';
    // El estado SOCIO de la API significa «cuenta activa»; si es socio o cliente lo dice `vinculo`.
    const comun = { titularConfirmado, vinculo: titularConfirmado && ['SOCIO', 'CLIENTE'].includes(vinculo) ? vinculo : null };
    if (estado === 'SOCIO')
      return { disponible: true, cliente: { activa: true, ...comun, abiertaEn: abiertaEn ?? null, clienteDesde: clienteDesde ?? abiertaEn ?? null } };
    // Tuvo una cuenta, hoy inactiva o cancelada: ya fue cliente.
    if (clienteDesde && estado === 'SIN_CUENTA_ACTIVA')
      return { disponible: true, cliente: { activa: false, ...comun, abiertaEn: null, clienteDesde } };
    // La cédula consta en la Cooperativa, pero falta la fecha de nacimiento o no es la registrada.
    if (estado === 'DATOS_NO_COINCIDEN')
      return { disponible: true, cliente: { activa: false, titularConfirmado: false, vinculo: null, abiertaEn: null, clienteDesde: null } };
    return { disponible: true, cliente: null };
  }
  /** Con cédula solo viajan la cédula y la fecha de nacimiento; el correo, únicamente si no hay cédula. */
  static persona = ({ cedula, fechaNacimiento, correo }) =>
    cedula ? { cedula, ...(fechaNacimiento ? { fechaNacimiento } : {}) } : { correo };

  async buscar(persona) {
    try {
      return CooperativaApi.aConsulta(await this.pedir('POST', '/socios/verificacion', CooperativaApi.persona(persona)));
    } catch {
      return { disponible: false, causa: SIN_RESPUESTA };
    }
  }
  async buscarLote(personas) {
    const respuestas = [];
    for (let i = 0; i < personas.length; i += LOTE) {
      const parte = personas.slice(i, i + LOTE);
      try {
        const { resultados } = await this.pedir('POST', '/socios/verificacion-lote', { personas: parte.map(CooperativaApi.persona) });
        if (resultados?.length !== parte.length) throw new Error('Respuesta incompleta');
        respuestas.push(...resultados.map(CooperativaApi.aConsulta));
      } catch {
        respuestas.push(...parte.map(() => ({ disponible: false, causa: SIN_RESPUESTA })));
      }
    }
    return respuestas;
  }

  async disponible() {
    try {
      await this.pedir('GET', '/catalogo'); // comprueba también la clave
      return true;
    } catch {
      return false;
    }
  }
}

export function crearCooperativaApi({ COOPERATIVA_API_URL: url, COOPERATIVA_API_KEY: clave, NODE_ENV } = process.env) {
  if (NODE_ENV === 'production' && (!url || !clave))
    throw new Error('Configura COOPERATIVA_API_URL y COOPERATIVA_API_KEY antes de iniciar SUMA en producción.');
  return new CooperativaApi({ url: url || 'http://127.0.0.1:4100', clave: clave || 'clave-demo-lorente' });
}
