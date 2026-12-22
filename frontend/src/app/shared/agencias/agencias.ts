/** Agencia de la Cooperativa donde se abre la cuenta de ahorro (en persona). */
export interface Agencia {
  nombre: string;
  direccion: string;
  ciudad: string;
  provincia: string;
  /** Número para mostrar y su versión para enlaces tel: (sin teléfono publicado: null). */
  telefono: string | null;
  tel: string | null;
  lunesViernes: string;
  finDeSemana: string;
  lat: number;
  lng: number;
  /** Nombre corto del formulario «Solicitar producto» del sitio de la Cooperativa (para la búsqueda). */
  otroNombre?: string;
}

/**
 * Las 21 agencias de la Cooperativa, según https://www.lorente.fin.ec/agencias/ (consultada el
 * 2026-12-20): dirección, teléfono y horario. Las 14 primeras se tomaron antes de la banca virtual
 * (https://bancavirtual.lorente.fin.ec, consultada el 2026-12-04); donde no coincidía, vale la web, que
 * tiene las 21 agencias, salvo la dirección de Yantzaza (ver abajo).
 * Ubicación: el marcador del mapa de cada agencia en esa página (Piñas y Guayaquil California no tienen
 * marcador: es el centro de su mapa). La dirección es la de la calle donde está el marcador: así se
 * corrigieron Centro, Gonzanamá, Celica y El Pangui, y en Yantzaza queda «26 de Febrero» (la web dice
 * «12 de Febrero», a 550 m del marcador).
 * Las 21 abrieron cuentas en 2026, según el reporte de captaciones de la Cooperativa. Si la Cooperativa
 * abre o cambia una agencia, se actualiza aquí.
 */
export const AGENCIAS: readonly Agencia[] = [
  { nombre: 'Agencia Matriz', direccion: 'Mercadillo 162-18 y Olmedo', ciudad: 'Loja', provincia: 'Loja', telefono: '07 258 8389', tel: '+59372588389', lunesViernes: '08:30 a 18:00', finDeSemana: 'Sáb. 08:30 a 12:30', lat: -4.001111, lng: -79.199472 },
  { nombre: 'Agencia Centro', direccion: '18 de Noviembre e Imbabura', ciudad: 'Loja', provincia: 'Loja', telefono: '07 257 1157', tel: '+59372571157', lunesViernes: '08:00 a 17:30', finDeSemana: 'Sáb. 08:30 a 12:30', lat: -3.994111, lng: -79.204361 },
  { nombre: 'Agencia Loja', direccion: 'Av. Gran Colombia y Ancón', ciudad: 'Loja', provincia: 'Loja', telefono: '07 257 9414', tel: '+59372579414', lunesViernes: '07:30 a 16:30', finDeSemana: 'Sáb. y dom. 08:30 a 12:30', lat: -3.988, lng: -79.204611 },
  { nombre: 'Agencia Catamayo', direccion: 'Av. Catamayo e Isidro Ayora y Bolívar', ciudad: 'Catamayo', provincia: 'Loja', telefono: '07 267 6363', tel: '+59372676363', lunesViernes: '08:00 a 17:30', finDeSemana: 'Sáb. y dom. 08:30 a 12:30', lat: -3.986778, lng: -79.357028 },
  { nombre: 'Agencia Gonzanamá', direccion: 'Sucre entre Quito y Loja', ciudad: 'Gonzanamá', provincia: 'Loja', telefono: '07 266 4587', tel: '+59372664587', lunesViernes: '08:00 a 17:30', finDeSemana: 'Dom. 08:30 a 12:30', lat: -4.231444, lng: -79.435861 },
  { nombre: 'Agencia Cariamanga', direccion: 'Velasco Ibarra y 18 de Noviembre', ciudad: 'Cariamanga', provincia: 'Loja', telefono: '07 268 9429', tel: '+59372689429', lunesViernes: '08:00 a 17:00', finDeSemana: 'Sáb. y dom. 08:30 a 13:00', lat: -4.325889, lng: -79.556528 },
  { nombre: 'Agencia Amaluza', direccion: 'Francisca Chigua y Manuel Rojas', ciudad: 'Amaluza', provincia: 'Loja', telefono: '07 265 3106', tel: '+59372653106', lunesViernes: '07:30 a 17:00', finDeSemana: 'Sáb. y dom. 07:30 a 12:30', lat: -4.582167, lng: -79.427111 },
  { nombre: 'Agencia Celica', direccion: 'García Moreno entre 10 de Agosto y Carlos Bustamante', ciudad: 'Celica', provincia: 'Loja', telefono: '07 265 7392', tel: '+59372657392', lunesViernes: '08:00 a 17:00', finDeSemana: 'Dom. 08:30 a 12:30', lat: -4.103833, lng: -79.956056 },
  { nombre: 'Agencia Yantzaza', direccion: 'Jorge Mosquera y 26 de Febrero', ciudad: 'Yantzaza', provincia: 'Zamora Chinchipe', telefono: '07 230 0799', tel: '+59372300799', lunesViernes: '08:30 a 18:00', finDeSemana: 'Dom. 08:30 a 12:30', lat: -3.829306, lng: -78.761389 },
  { nombre: 'Agencia El Pangui', direccion: 'Luis Imaicela entre Quito y Cordillera del Cóndor', ciudad: 'El Pangui', provincia: 'Zamora Chinchipe', telefono: '07 231 0171', tel: '+59372310171', lunesViernes: '08:30 a 18:00', finDeSemana: 'Dom. 08:30 a 12:30', lat: -3.626972, lng: -78.588944 },
  { nombre: 'Agencia Piñas', direccion: 'Juan José Loaiza entre García Moreno y Juan León Mera', ciudad: 'Piñas', provincia: 'El Oro', telefono: '07 297 5500', tel: '+59372975500', lunesViernes: '08:00 a 17:00', finDeSemana: 'Sáb. 08:30 a 12:30', lat: -3.678857, lng: -79.679549 },
  { nombre: 'Agencia Santo Domingo', direccion: 'Av. Quito entre Río Mulaute y Calle Pallatanga', ciudad: 'Santo Domingo', provincia: 'Santo Domingo de los Tsáchilas', telefono: '02 275 9301', tel: '+59322759301', lunesViernes: '08:00 a 17:00', finDeSemana: 'Sáb. y dom. sin atención', lat: -0.250639, lng: -79.163444 },
  { nombre: 'Agencia El Carmen', direccion: 'Av. Chone y Abdón Calderón', ciudad: 'El Carmen', provincia: 'Manabí', telefono: '05 266 2588', tel: '+59352662588', lunesViernes: '08:00 a 16:30', finDeSemana: 'Sáb. 09:00 a 13:00', lat: -0.272583, lng: -79.459944 },
  { nombre: 'Agencia Quito Sur', direccion: 'Av. Mariscal Sucre y Ajaví', ciudad: 'Quito', provincia: 'Pichincha', telefono: '02 263 8222', tel: '+59322638222', lunesViernes: '08:30 a 17:00', finDeSemana: 'Sáb. 09:00 a 13:00', lat: -0.257278, lng: -78.543417 },
  { nombre: 'Agencia Quito El Ejido', direccion: '10 de Agosto N21-171 y San Gregorio (sector El Ejido)', ciudad: 'Quito', provincia: 'Pichincha', telefono: '02 256 1970', tel: '+59322561970', lunesViernes: '08:30 a 17:00', finDeSemana: 'Sáb. y dom. sin atención', lat: -0.203278, lng: -78.498472, otroNombre: 'Agencia Quito' },
  { nombre: 'Agencia Machachi', direccion: 'Av. Amazonas y Manuel Germán', ciudad: 'Machachi', provincia: 'Pichincha', telefono: '098 568 7649', tel: '+593985687649', lunesViernes: '08:00 a 17:00', finDeSemana: 'Sáb. 08:00 a 13:00', lat: -0.514611, lng: -78.570472 },
  { nombre: 'Agencia Riobamba', direccion: 'Av. Isabel de Godín y Francia', ciudad: 'Riobamba', provincia: 'Chimborazo', telefono: '098 486 6864', tel: '+593984866864', lunesViernes: '08:30 a 17:50', finDeSemana: 'Sáb. y dom. sin atención', lat: -1.672056, lng: -78.658417 },
  { nombre: 'Agencia Licto', direccion: 'Av. Riobamba y Ecuador', ciudad: 'Licto', provincia: 'Chimborazo', telefono: '098 568 9931', tel: '+593985689931', lunesViernes: '08:00 a 17:00', finDeSemana: 'Dom. 08:00 a 13:00', lat: -1.804667, lng: -78.604889 },
  { nombre: 'Agencia Cebadas', direccion: 'Av. Justo Elías Ortiz y Calderón', ciudad: 'Cebadas', provincia: 'Chimborazo', telefono: '096 254 2037', tel: '+593962542037', lunesViernes: '08:00 a 17:00', finDeSemana: 'Dom. 08:00 a 13:00', lat: -1.910306, lng: -78.643806 },
  { nombre: 'Agencia Guayaquil Centro', direccion: 'Alfredo Baquerizo Moreno entre Francisco P. Icaza y 9 de Octubre', ciudad: 'Guayaquil', provincia: 'Guayas', telefono: '099 272 6350', tel: '+593992726350', lunesViernes: '08:30 a 17:00', finDeSemana: 'Sáb. 08:30 a 12:30', lat: -2.195889, lng: -79.893667, otroNombre: 'Agencia 9 de Octubre' },
  { nombre: 'Agencia Guayaquil California', direccion: 'Centro Comercial California (sector bancario)', ciudad: 'Guayaquil', provincia: 'Guayas', telefono: '097 934 3536', tel: '+593979343536', lunesViernes: '08:30 a 17:00', finDeSemana: 'Sáb. 08:30 a 12:30', lat: -2.101424, lng: -79.939251, otroNombre: 'Agencia Parque California' },
];

/** Distancia aproximada en km entre dos puntos (fórmula del haversine). */
export function distanciaKm(a: { lat: number; lng: number }, b: { lat: number; lng: number }): number {
  const rad = (g: number) => (g * Math.PI) / 180;
  const dLat = rad(b.lat - a.lat);
  const dLng = rad(b.lng - a.lng);
  const h = Math.sin(dLat / 2) ** 2 + Math.cos(rad(a.lat)) * Math.cos(rad(b.lat)) * Math.sin(dLng / 2) ** 2;
  return 2 * 6371 * Math.asin(Math.sqrt(h));
}
