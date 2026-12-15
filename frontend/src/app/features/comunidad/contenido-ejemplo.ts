/** Vista previa de los módulos de la comunidad que aún no tienen pantalla. */
export interface SeccionEjemplo {
  titulo: string;
  descripcion: string;
  icono: string;
  tarjetas: { titulo: string; texto: string; icono: string; etiqueta: string }[];
}
export const SECCIONES: Record<string, SeccionEjemplo> = {
  bienestar: {
    titulo: 'Salud y bienestar',
    descripcion: 'Consejos y servicios de salud asociados a tu membresía.',
    icono: 'heart',
    tarjetas: [
      { titulo: 'Pausas activas', texto: 'Rutinas de 5 minutos para tu jornada.', icono: 'heart', etiqueta: 'Guía' },
      { titulo: 'Servicios de salud', texto: 'Convenios y beneficios disponibles.', icono: 'roles', etiqueta: 'Próximamente' },
    ],
  },
};
