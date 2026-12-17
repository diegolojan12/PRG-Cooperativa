import { porMes } from './aprendizaje.util';

describe('HU-042 / RF-23-2: talleres agrupados por mes', () => {
  it('ordena por fecha y separa los meses en hora de Ecuador', () => {
    const grupos = porMes([
      { id: 'enero', fecha: '2027-01-10T15:00:00.000Z' },
      // 1 de enero a las 02:00 UTC todavía es 31 de diciembre en Ecuador.
      { id: 'fin', fecha: '2027-01-01T02:00:00.000Z' },
      { id: 'inicio', fecha: '2026-12-13T22:00:00.000Z' },
    ]);
    expect(grupos.map((g) => g.nombre)).toEqual(['Diciembre de 2026', 'Enero de 2027']);
    expect(grupos.map((g) => g.talleres.map((t) => t.id))).toEqual([['inicio', 'fin'], ['enero']]);
  });
});
