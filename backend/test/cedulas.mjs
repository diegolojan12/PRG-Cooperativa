/** Cédula ficticia con dígito verificador correcto, distinta para cada celular de prueba. */
export function cedulaDePrueba(celular) {
  const base = '110' + String(celular ?? '').padStart(6, '0').slice(-6);
  let suma = 0;
  for (let i = 0; i < 9; i++) {
    let v = Number(base[i]) * (i % 2 ? 1 : 2);
    if (v > 9) v -= 9;
    suma += v;
  }
  return base + ((10 - (suma % 10)) % 10);
}

/** Fecha de nacimiento de las personas de prueba. */
export const NACIMIENTO = '1995-03-14';
