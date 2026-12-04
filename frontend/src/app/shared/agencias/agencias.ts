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
}

/**
 * Lista oficial publicada en la banca virtual de la Cooperativa
 * (https://bancavirtual.lorente.fin.ec, sección Agencias; consultada el 2026-12-04).
 * Si la Cooperativa abre o cambia una agencia, se actualiza aquí.
 */
export const AGENCIAS: readonly Agencia[] = [
  { nombre: 'Agencia Matriz', direccion: 'Mercadillo 162-18 y Olmedo', ciudad: 'Loja', provincia: 'Loja', telefono: '07 258 8389', tel: '+59372588389', lunesViernes: '08:30 a 18:00', finDeSemana: '08:30 a 12:30', lat: -3.998139, lng: -79.201299 },
  { nombre: 'Agencia Centro', direccion: '18 de Noviembre y José Antonio Eguiguren', ciudad: 'Loja', provincia: 'Loja', telefono: '07 257 1157', tel: '+59372571157', lunesViernes: '08:30 a 18:00', finDeSemana: '08:30 a 12:30', lat: -3.991666, lng: -79.201835 },
  { nombre: 'Agencia Loja', direccion: 'Av. Gran Colombia y Ancón', ciudad: 'Loja', provincia: 'Loja', telefono: '07 257 9414', tel: '+59372579414', lunesViernes: '08:30 a 18:00', finDeSemana: '08:30 a 12:30', lat: -3.985604, lng: -79.201997 },
  { nombre: 'Agencia Catamayo', direccion: 'Av. Catamayo e Isidro Ayora y Bolívar', ciudad: 'Catamayo', provincia: 'Loja', telefono: '07 267 6363', tel: '+59372676363', lunesViernes: '08:00 a 17:30', finDeSemana: '08:30 a 12:30', lat: -3.984343, lng: -79.354519 },
  { nombre: 'Agencia Gonzanamá', direccion: 'Loja entre Bolívar y Av. 10 de Agosto', ciudad: 'Gonzanamá', provincia: 'Loja', telefono: '07 266 4587', tel: '+59372664587', lunesViernes: '08:00 a 17:30', finDeSemana: '08:30 a 12:30', lat: -4.227246, lng: -79.4345 },
  { nombre: 'Agencia Cariamanga', direccion: 'Velasco Ibarra y 18 de Noviembre', ciudad: 'Cariamanga', provincia: 'Loja', telefono: '07 268 9429', tel: '+59372689429', lunesViernes: '08:00 a 17:30', finDeSemana: '08:30 a 12:30', lat: -4.323501, lng: -79.554047 },
  { nombre: 'Agencia Amaluza', direccion: 'Francisca Chigua y Manuel Rojas', ciudad: 'Amaluza', provincia: 'Loja', telefono: '07 265 3106', tel: '+59372653106', lunesViernes: '07:30 a 17:00', finDeSemana: '07:30 a 12:30', lat: -4.579148, lng: -79.429555 },
  { nombre: 'Agencia Celica', direccion: 'García Moreno y 12 de Diciembre', ciudad: 'Celica', provincia: 'Loja', telefono: '07 265 7222', tel: '+59372657222', lunesViernes: '08:30 a 18:00', finDeSemana: '08:30 a 12:30', lat: -4.100765, lng: -79.953141 },
  { nombre: 'Agencia Yantzaza', direccion: 'Jorge Mosquera y 26 de Febrero', ciudad: 'Yantzaza', provincia: 'Zamora Chinchipe', telefono: '07 230 0799', tel: '+59372300799', lunesViernes: '08:00 a 17:30', finDeSemana: '08:30 a 12:30', lat: -3.831303, lng: -78.764412 },
  { nombre: 'Agencia El Pangui', direccion: 'Calle Loja entre Benigno Cruz y Av. Jorge Mosquera', ciudad: 'El Pangui', provincia: 'Zamora Chinchipe', telefono: '07 231 0171', tel: '+59372310171', lunesViernes: '08:00 a 17:30', finDeSemana: '08:30 a 12:30', lat: -3.626283, lng: -78.591344 },
  { nombre: 'Agencia Piñas', direccion: 'Juan José Loaiza entre García Moreno y Juan León Mera', ciudad: 'Piñas', provincia: 'El Oro', telefono: '07 297 5500', tel: '+59372975500', lunesViernes: '08:00 a 17:30', finDeSemana: '08:30 a 12:30', lat: -3.678857, lng: -79.679549 },
  { nombre: 'Agencia Santo Domingo', direccion: 'Av. Quito entre Río Mulaute y Calle Pallatanga', ciudad: 'Santo Domingo', provincia: 'Santo Domingo de los Tsáchilas', telefono: '02 275 9301', tel: '+59322759301', lunesViernes: '08:30 a 18:00', finDeSemana: '08:30 a 12:30', lat: -0.2483, lng: -79.166092 },
  { nombre: 'Agencia El Carmen', direccion: 'Av. Chone y Abdón Calderón', ciudad: 'El Carmen', provincia: 'Manabí', telefono: null, tel: null, lunesViernes: '08:30 a 18:00', finDeSemana: '08:30 a 12:30', lat: -0.269596, lng: -79.457135 },
  { nombre: 'Agencia Quito Sur', direccion: 'Av. Mariscal Sucre y Ajaví', ciudad: 'Quito', provincia: 'Pichincha', telefono: '02 263 8222', tel: '+59322638222', lunesViernes: '09:00 a 17:30', finDeSemana: '09:00 a 13:00', lat: -0.254066, lng: -78.545633 },
];

/** Distancia aproximada en km entre dos puntos (fórmula del haversine). */
export function distanciaKm(a: { lat: number; lng: number }, b: { lat: number; lng: number }): number {
  const rad = (g: number) => (g * Math.PI) / 180;
  const dLat = rad(b.lat - a.lat);
  const dLng = rad(b.lng - a.lng);
  const h = Math.sin(dLat / 2) ** 2 + Math.cos(rad(a.lat)) * Math.cos(rad(b.lat)) * Math.sin(dLng / 2) ** 2;
  return 2 * 6371 * Math.asin(Math.sqrt(h));
}
