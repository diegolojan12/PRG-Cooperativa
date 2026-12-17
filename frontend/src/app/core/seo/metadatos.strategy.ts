import { DOCUMENT, Injectable, InjectionToken, inject } from '@angular/core';
import { Meta, Title } from '@angular/platform-browser';
import { ActivatedRouteSnapshot, RouterStateSnapshot, TitleStrategy } from '@angular/router';

/**
 * Dirección pública de SUMA. WhatsApp y Facebook piden la imagen y la dirección completas.
 * Al construir sale de la variable SITIO_URL; en el navegador, de la propia página.
 */
export const SITIO_URL = new InjectionToken<string>('SITIO_URL', {
  providedIn: 'root',
  factory: () => inject(DOCUMENT).location?.origin ?? '',
});

/** Datos opcionales de una ruta pública. */
export interface Metadatos {
  /** Resumen que muestran los buscadores y la vista previa al compartir el enlace. */
  descripcion?: string;
  /** Título de la vista previa; si falta, el de la página. */
  tituloCompartir?: string;
  /** Solo las páginas con contenido propio deben aparecer en los buscadores. */
  indexar?: boolean;
}

const DESCRIPCION =
  'SUMA es la comunidad de la Cooperativa Padre Julián Lorente: invita, aprende, participa y gana puntos.';

/** Pone en cada página su título, su descripción y su vista previa al compartir. */
@Injectable({ providedIn: 'root' })
export class MetadatosStrategy extends TitleStrategy {
  private readonly title = inject(Title);
  private readonly meta = inject(Meta);
  private readonly documento = inject(DOCUMENT);
  private readonly sitio = inject(SITIO_URL);

  override updateTitle(estado: RouterStateSnapshot): void {
    const titulo = this.buildTitle(estado) ?? 'SUMA · Tu comunidad';
    let hoja: ActivatedRouteSnapshot = estado.root;
    while (hoja.firstChild) hoja = hoja.firstChild;
    const datos = hoja.data as Metadatos;
    const descripcion = datos.descripcion ?? DESCRIPCION;
    // Sin parámetros: ?ref= o ?token= no deben quedar en la dirección oficial de la página.
    const direccion = this.sitio + (estado.url.split(/[?#]/)[0] || '/');

    this.title.setTitle(titulo);
    this.meta.updateTag({ name: 'description', content: descripcion });
    this.meta.updateTag({ name: 'robots', content: datos.indexar ? 'index, follow' : 'noindex' });
    const compartir: Record<string, string> = {
      'og:type': 'website',
      'og:site_name': 'SUMA',
      'og:locale': 'es_EC',
      'og:title': datos.tituloCompartir ?? titulo,
      'og:description': descripcion,
      'og:url': direccion,
      'og:image': `${this.sitio}/recursos/compartir.png`,
      'og:image:width': '1200',
      'og:image:height': '630',
      'og:image:alt': 'SUMA, la comunidad de la Cooperativa Padre Julián Lorente',
    };
    for (const [property, content] of Object.entries(compartir)) this.meta.updateTag({ property, content });
    this.meta.updateTag({ name: 'twitter:card', content: 'summary_large_image' });
    this.canonica(direccion);
  }

  private canonica(direccion: string): void {
    let enlace = this.documento.head.querySelector<HTMLLinkElement>('link[rel="canonical"]');
    if (!enlace) {
      enlace = this.documento.createElement('link');
      enlace.rel = 'canonical';
      this.documento.head.appendChild(enlace);
    }
    enlace.href = direccion;
  }
}
