/** Cifrado e índices de los datos personales (ADR-05). */

export function crearCifrado({ db }) {
  const cifrar = (campo, valor) => db.datos.cifrar(campo, valor);
  const correoIndice = (correo) => db.datos.correoIndice(correo);
  const cuentaIndice = (numero) => numero ? db.datos.huella('cuenta:' + numero) ?? null : null;
  const cedulaIndice = (cedula) => db.datos.huella('cedula:' + cedula) ?? null;
  const celularIndice = (celular) => db.datos.huella('celular:' + celular) ?? null;
  const claveCorreo = (correo) => correoIndice(correo) ?? correo;

  return { cifrar, correoIndice, cuentaIndice, cedulaIndice, celularIndice, claveCorreo };
}
