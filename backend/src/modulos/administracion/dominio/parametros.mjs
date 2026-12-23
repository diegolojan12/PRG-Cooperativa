import { errorDeDominio } from '../../../comun/dominio/errores.mjs';

export class ParametroGlobal {
  constructor(nombre, valor) {
    this.nombre = nombre;
    this.valor = valor;
  }
  actualizar(valor) {
    const nuevo =
      typeof valor === 'string' || typeof valor === 'number'
        ? String(valor).trim()
        : '';
    if (this.nombre === 'valorPunto') {
      if (!/^\d{1,8}(?:\.\d{1,2})?$/.test(nuevo))
        throw errorDeDominio(
          'Ingresa un valor en dólares con hasta dos decimales.',
          400,
          {
            valorPunto: 'Ejemplo: 0.25.',
          },
        );
      this.valor = Number(nuevo).toFixed(2);
    } else {
      if (!/^\d{1,5}$/.test(nuevo) || Number(nuevo) > 10000)
        throw errorDeDominio(
          'Los puntos deben ser un número entero entre 0 y 10000.',
          400,
          {
            [this.nombre]:
              'Escribe un número entero sin decimales entre 0 y 10000.',
          },
        );
      this.valor = String(Number(nuevo));
    }
    return this.valor;
  }
}
