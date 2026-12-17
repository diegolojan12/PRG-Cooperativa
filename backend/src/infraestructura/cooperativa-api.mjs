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

  static aConsulta({ estado, coincidencia, abiertaEn }) {
    // EN_TRAMITE, SIN_CUENTA_ACTIVA, NO_REGISTRADO y DATOS_NO_COINCIDEN: aún no hay una cuenta activa atribuible.
    const cliente = estado === 'SOCIO'
      ? { activa: true, titularConfirmado: coincidencia === 'CEDULA', abiertaEn: abiertaEn ?? null }
      : null;
    return { disponible: true, cliente };
  }
  static persona = ({ cedula, correo, celular }) => ({
    ...(cedula ? { cedula } : {}), ...(correo ? { correo } : {}), ...(celular ? { celular } : {}),
  });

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
  /* Formulario virtual de apertura (demostración). */
  catalogo() {
    return this.pedir('GET', '/catalogo');
  }
  solicitarCuenta(datos) {
    return this.pedir('POST', '/solicitudes', datos);
  }
  consultarSolicitud(id) {
    if (!/^[a-f0-9]{24}$/.test(String(id))) throw errorDeDominio('No encontramos esa solicitud de apertura.', 404);
    return this.pedir('GET', '/solicitudes/' + id);
  }
}

export function crearCooperativaApi({ COOPERATIVA_API_URL: url, COOPERATIVA_API_KEY: clave, NODE_ENV } = process.env) {
  if (NODE_ENV === 'production' && (!url || !clave))
    throw new Error('Configura COOPERATIVA_API_URL y COOPERATIVA_API_KEY antes de iniciar SUMA en producción.');
  return new CooperativaApi({ url: url || 'http://127.0.0.1:4100', clave: clave || 'clave-demo-lorente' });
}
