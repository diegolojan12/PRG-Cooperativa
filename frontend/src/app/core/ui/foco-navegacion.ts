import { NavigationEnd, NavigationStart, Router } from '@angular/router';
import { filter } from 'rxjs';

/**
 * Manejo del foco al navegar (WCAG 2.4.3), compartido por las dos interfaces:
 * al entrar a una pantalla el foco va a su título (h1); al volver atrás, regresa
 * al elemento del contenido desde el que se salió.
 */
export function gestionarFocoAlNavegar(router: Router, contenido: () => HTMLElement): void {
  const origenes = new Map<string, string>();
  let volviendo = false;
  let primera = true;

  router.events.pipe(filter((e) => e instanceof NavigationStart)).subscribe((e) => {
    volviendo = e.navigationTrigger === 'popstate';
    const origen = localizar(document.activeElement, contenido());
    if (origen) origenes.set(router.url, origen);
  });
  router.events.pipe(filter((e) => e instanceof NavigationEnd)).subscribe((e) => {
    // La primera carga no mueve el foco: el lector de pantalla ya anuncia la página.
    if (primera) {
      primera = false;
      return;
    }
    enfocar(contenido(), volviendo ? origenes.get(e.urlAfterRedirects) : undefined);
  });
}

/** Selector estable del elemento enfocado dentro del contenido (id o enlace). */
function localizar(el: Element | null, main: HTMLElement): string | undefined {
  if (!(el instanceof HTMLElement) || !main.contains(el)) return undefined;
  if (el.id) return '#' + CSS.escape(el.id);
  const href = el.getAttribute('href');
  if (el.tagName === 'A' && href) return `a[href="${CSS.escape(href)}"]`;
  return undefined;
}

/**
 * Enfoca el elemento de origen o, si no aparece, el título de la pantalla.
 * Reintenta hasta 2 s: el origen puede depender de datos que aún se están cargando.
 */
function enfocar(main: HTMLElement, origen?: string, intentos = 40): void {
  // Con un diálogo abierto (por ejemplo, uno que abre la propia ruta) el foco se queda dentro de él.
  if (document.querySelector('.s-modal')) return;
  const enOrigen = origen ? main.querySelector<HTMLElement>(origen) : null;
  const destino = enOrigen ?? (origen && intentos > 0 ? null : main.querySelector<HTMLElement>('h1'));
  if (!destino && intentos > 0) {
    setTimeout(() => enfocar(main, origen, intentos - 1), 50);
    return;
  }
  const elemento = destino ?? main;
  if (elemento.tagName === 'H1' && !elemento.hasAttribute('tabindex')) elemento.setAttribute('tabindex', '-1');
  elemento.focus({ preventScroll: elemento.tagName === 'H1' });
}

/**
 * Enfoca el primer elemento que coincide con el selector en cuanto se puede enfocar
 * (por ejemplo, un menú que se acaba de abrir). Reintenta cada 20 ms, hasta ~0,6 s.
 */
export function enfocarAlAparecer(selector: string, intentos = 30): void {
  const el = document.querySelector<HTMLElement>(selector);
  el?.focus();
  if (el && document.activeElement === el) return;
  if (intentos > 0) setTimeout(() => enfocarAlAparecer(selector, intentos - 1), 20);
}
