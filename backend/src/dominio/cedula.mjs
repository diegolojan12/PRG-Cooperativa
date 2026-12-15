/**
 * Cédula ecuatoriana: 10 dígitos, provincia 01-24 (o 30, emitida en el exterior), tercer dígito
 * menor que 6 y último dígito verificador (módulo 10). Solo comprueba que el número está bien
 * escrito; que la persona sea socia lo confirma la API de la Cooperativa.
 */
export function cedulaValida(cedula) {
  if (!/^\d{10}$/.test(cedula ?? '')) return false;
  const provincia = Number(cedula.slice(0, 2));
  if (!((provincia >= 1 && provincia <= 24) || provincia === 30) || Number(cedula[2]) >= 6) return false;
  let suma = 0;
  for (let i = 0; i < 9; i++) {
    let v = Number(cedula[i]) * (i % 2 ? 1 : 2);
    if (v > 9) v -= 9;
    suma += v;
  }
  return (10 - (suma % 10)) % 10 === Number(cedula[9]);
}

/** Lo único que se muestra de una cédula guardada: sus últimos 4 dígitos. */
export const cedulaEnmascarada = (cedula) => (cedula ? '••••••' + cedula.slice(-4) : null);
