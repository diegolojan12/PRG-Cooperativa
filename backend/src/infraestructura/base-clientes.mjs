/**
 * Puerto hacia la base de clientes de la Cooperativa (RNF-24). SUMA la consulta por cédula.
 *
 * Contrato de `buscar({ cedula, fechaNacimiento, correo })`:
 *   { disponible: false, causa }          la Cooperativa no respondió (se reintenta)
 *   { disponible: true, cliente: null }   nunca tuvo una cuenta que se le pueda atribuir
 *   { disponible: true, cliente: { activa, titularConfirmado, vinculo, abiertaEn, clienteDesde } }
 * activa: false si todas sus cuentas están inactivas o canceladas. clienteDesde: fecha de su primera
 * cuenta, de cualquier estado; sirve para saber si ya era cliente antes de que lo refirieran.
 * titularConfirmado: coinciden la cédula y la fecha de nacimiento. Es false si la cédula consta con otra
 * fecha (o no se envió) y si solo se buscó por correo, que se usa cuando aún no hay cédula. vinculo: SOCIO (tiene certificados de aportación) o CLIENTE; null si
 * la Cooperativa no lo dice o el titular no está confirmado. Nunca se reciben nombres, números de cuenta, saldos ni productos.
 */
export class BaseClientes {
  async buscar(_persona) {
    throw new Error('Implementa buscar() en la base de clientes.');
  }
  /** Consulta varias personas; responde en el mismo orden. */
  async buscarLote(personas) {
    const respuestas = [];
    for (const p of personas) respuestas.push(await this.buscar(p));
    return respuestas;
  }
}

/** Base fija en memoria, por correo: la usan las pruebas automáticas. */
export class BaseClientesMemoria extends BaseClientes {
  constructor(registros = {}) {
    super();
    this.registros = new Map(Object.entries(registros).map(([c, v]) => [c.toLowerCase(), v]));
  }
  /** Simula que la Cooperativa abrió (o rechazó) la cuenta de ese correo. */
  abrir(correo, activa = true, abiertaEn = null, clienteDesde = abiertaEn, vinculo = 'SOCIO') {
    this.registros.set(String(correo).toLowerCase(), { activa, abiertaEn, clienteDesde, vinculo });
  }
  async buscar({ correo }) {
    const c = this.registros.get(String(correo ?? '').toLowerCase());
    return {
      disponible: true,
      cliente: c
        ? {
          activa: c.activa !== false, titularConfirmado: true, vinculo: c.vinculo ?? 'SOCIO',
          abiertaEn: c.abiertaEn ?? null, clienteDesde: c.clienteDesde ?? c.abiertaEn ?? null,
        }
        : null,
    };
  }
}
