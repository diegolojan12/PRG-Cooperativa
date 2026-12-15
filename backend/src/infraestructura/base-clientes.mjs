/**
 * Puerto hacia la base de clientes de la Cooperativa (RNF-24). SUMA la consulta por cédula.
 *
 * Contrato de `buscar({ cedula, correo, celular })`:
 *   { disponible: false, causa }          la Cooperativa no respondió (se reintenta)
 *   { disponible: true, cliente: null }   no hay una cuenta activa que se pueda atribuir a la persona
 *   { disponible: true, cliente: { activa, titularConfirmado, abiertaEn } }
 * titularConfirmado: la cédula coincide y además el correo o el celular registrados allí. Es false
 * cuando solo coincide el correo. Nunca se reciben nombres, números de cuenta, saldos ni productos.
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
  abrir(correo, activa = true, abiertaEn = null) {
    this.registros.set(String(correo).toLowerCase(), { activa, abiertaEn });
  }
  async buscar({ correo }) {
    const c = this.registros.get(String(correo ?? '').toLowerCase());
    return {
      disponible: true,
      cliente: c ? { activa: c.activa !== false, titularConfirmado: true, abiertaEn: c.abiertaEn ?? null } : null,
    };
  }
}
