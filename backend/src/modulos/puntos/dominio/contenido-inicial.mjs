/** Niveles e insignias de partida: solo se insertan si la tabla está vacía. */

export const NIVELES_INICIALES = [
  { nombre: 'Semilla', umbral: 0, orden: 1 },
  { nombre: 'Brote', umbral: 200, orden: 2 },
  { nombre: 'Raíz', umbral: 600, orden: 3 },
  { nombre: 'Árbol', umbral: 1500, orden: 4 },
  { nombre: 'Bosque', umbral: 4000, orden: 5 },
];

export const INSIGNIAS_INICIALES = [
  { nombre: 'Conector', descripcion: 'Tu primer referido abrió su cuenta.', icono: 'lucide-invitar', tipoLogro: 'REFERIDO', meta: 1 },
  { nombre: 'Aprendiz financiero', descripcion: 'Aprobaste tu primera capacitación.', icono: 'book', tipoLogro: 'CAPACITACION', meta: 1 },
  { nombre: 'Mente ágil', descripcion: 'Completaste 5 partidas de trivia.', icono: 'game', tipoLogro: 'TRIVIA', meta: 5 },
  { nombre: 'Siempre presente', descripcion: 'Asististe a tu primer taller.', icono: 'lucide-agencia', tipoLogro: 'TALLER', meta: 1 },
  { nombre: 'Retador', descripcion: 'Cumpliste 3 retos.', icono: 'lucide-objetivo', tipoLogro: 'RETO', meta: 3 },
];
