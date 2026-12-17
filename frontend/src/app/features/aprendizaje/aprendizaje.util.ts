/** Mueve el foco a un elemento cuando Angular ya lo pintó (WCAG 2.4.3). */
export const enfocar = (id: string, desplazar = true) =>
  setTimeout(() => {
    const el = document.getElementById(id);
    if (!el) return;
    el.focus({ preventScroll: !desplazar });
    if (desplazar) el.scrollIntoView({ block: 'start', behavior: 'auto' });
  });

/** Al volver a un listado, devuelve el foco al enlace que abrió el detalle. */
const CLAVE_FOCO = 'suma:aprende:foco';
export const recordarOrigen = (id: string) => sessionStorage.setItem(CLAVE_FOCO, id);
export const devolverFoco = () => {
  const id = sessionStorage.getItem(CLAVE_FOCO);
  if (!id) return;
  sessionStorage.removeItem(CLAVE_FOCO);
  enfocar(id, false);
  setTimeout(() => document.getElementById(id)?.scrollIntoView({ block: 'center' }));
};

/** Agrupa por mes en hora de Ecuador, del más cercano al más lejano. */
export function porMes<T extends { fecha: string }>(items: T[]): { nombre: string; talleres: T[] }[] {
  const grupos = new Map<string, T[]>();
  for (const item of [...items].sort((a, b) => Date.parse(a.fecha) - Date.parse(b.fecha))) {
    const mes = new Date(item.fecha).toLocaleDateString('es-EC', {
      timeZone: 'America/Guayaquil',
      month: 'long',
      year: 'numeric',
    });
    const nombre = mes[0].toUpperCase() + mes.slice(1);
    grupos.set(nombre, [...(grupos.get(nombre) ?? []), item]);
  }
  return [...grupos].map(([nombre, talleres]) => ({ nombre, talleres }));
}
