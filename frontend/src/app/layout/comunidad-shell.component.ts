import { Component, DestroyRef, ElementRef, computed, inject, signal, viewChild } from '@angular/core';
import {
  NavigationEnd,
  NavigationStart,
  Router,
  RouterLink,
  RouterLinkActive,
  RouterOutlet,
} from '@angular/router';
import { filter } from 'rxjs';
import { firstValueFrom } from 'rxjs';
import { AuthApi } from '../core/auth/auth.api';
import { InactividadService } from '../core/auth/inactividad.service';
import { SessionStore } from '../core/auth/session.store';
import { leerError } from '../core/http/api-error';
import { AvisoService } from '../core/ui/aviso.service';
import { NotificacionesStore } from '../features/notificaciones/notificaciones.store';
import { IconComponent } from '../shared/icon/icon.component';
import { ModalComponent } from '../shared/modal/modal.component';

/** Módulos que se muestran como pestañas en la barra inferior del móvil, en este orden de preferencia. */
const PESTANAS = ['panel', 'aprende', 'juegos', 'retos'];

/**
 * Experiencia de comunidad (rol con interfaz COMUNIDAD, HU-002): navegación estilo red social.
 * El menú sale de los permisos del rol; aquí no se conoce ningún rol por nombre.
 */
@Component({
  selector: 'app-comunidad-shell',
  imports: [RouterOutlet, RouterLink, RouterLinkActive, IconComponent, ModalComponent],
  templateUrl: './comunidad-shell.component.html',
  // Escape cierra el menú "Más" y devuelve el foco a su botón.
  host: { '(document:keydown.escape)': 'masAbierto() && cerrarMas()' },
})
export class ComunidadShellComponent {
  private router = inject(Router);
  private auth = inject(AuthApi);
  private avisos = inject(AvisoService);
  protected session = inject(SessionStore);
  protected notificaciones = inject(NotificacionesStore);

  readonly contenido = viewChild.required<ElementRef<HTMLElement>>('content');
  readonly botonMas = viewChild<ElementRef<HTMLButtonElement>>('botonMas');
  /** Elemento desde el que se salió de cada pantalla, para devolverle el foco al volver. */
  private origenes = new Map<string, string>();
  private volviendo = false;
  readonly confirmarSalida = signal(false);
  /** RF-49-4: en pantallas pequeñas el menú completo se despliega desde "Más". */
  readonly masAbierto = signal(false);
  readonly saliendo = signal(false);
  readonly anio = new Date().getFullYear();

  readonly menu = computed(() =>
    this.session.menu().filter((m) => m.id !== 'notificaciones' && m.id !== 'ayuda'),
  );
  readonly utilidades = computed(() =>
    this.session.menu().filter((m) => m.id === 'notificaciones' || m.id === 'ayuda'),
  );
  readonly pestanas = computed(() => {
    const permitidos = this.session.menu().filter((m) => m.disponible || PESTANAS.includes(m.id));
    return PESTANAS.map((id) => permitidos.find((m) => m.id === id))
      .filter((m): m is NonNullable<typeof m> => !!m)
      .slice(0, 4);
  });
  readonly iniciales = computed(
    () =>
      this.session
        .usuario()
        ?.nombre.split(' ')
        .map((x) => x[0])
        .slice(0, 2)
        .join('') ?? '',
  );

  constructor() {
    const inactividad = inject(InactividadService);
    inactividad.iniciar();
    const destruccion = inject(DestroyRef);
    destruccion.onDestroy(() => inactividad.detener());
    // Manejo del foco al navegar (WCAG 2.4.3): al entrar a una pantalla el foco va a su título;
    // al volver atrás, regresa al elemento desde el que se salió.
    this.router.events
      .pipe(filter((e) => e instanceof NavigationStart))
      .subscribe((e) => {
        this.volviendo = e.navigationTrigger === 'popstate';
        const origen = this.localizar(document.activeElement);
        if (origen) this.origenes.set(this.router.url, origen);
      });
    let primera = true;
    this.router.events
      .pipe(filter((e) => e instanceof NavigationEnd))
      .subscribe((e) => {
        this.masAbierto.set(false);
        if (primera) {
          primera = false;
          return;
        }
        const origen = this.volviendo ? this.origenes.get(e.urlAfterRedirects) : undefined;
        this.enfocar(origen);
      });
    if (this.session.puede('notificaciones')) this.notificaciones.sondear(destruccion);
  }

  /** Abre o cierra el menú "Más"; al abrirlo, el foco entra a su primera opción. */
  alternarMas(): void {
    if (this.masAbierto()) {
      this.cerrarMas();
      return;
    }
    this.masAbierto.set(true);
    setTimeout(() => document.querySelector<HTMLElement>('#menu-mas a')?.focus());
  }

  /** Cierra el menú "Más" y, si corresponde, devuelve el foco al botón que lo abrió. */
  cerrarMas(devolverFoco = true): void {
    this.masAbierto.set(false);
    if (devolverFoco) this.botonMas()?.nativeElement.focus();
  }

  /** Selector estable del elemento enfocado dentro del contenido (id o enlace). */
  private localizar(el: Element | null): string | undefined {
    if (!(el instanceof HTMLElement) || !this.contenido().nativeElement.contains(el)) return undefined;
    if (el.id) return '#' + CSS.escape(el.id);
    const href = el.getAttribute('href');
    if (el.tagName === 'A' && href) return `a[href="${CSS.escape(href)}"]`;
    return undefined;
  }

  /**
   * Enfoca el elemento de origen o, si no existe, el título de la pantalla.
   * Espera a que se dibuje: el origen puede depender de datos que aún se están cargando.
   */
  private enfocar(origen?: string, intentos = 40): void {
    const main = this.contenido().nativeElement;
    const enOrigen = origen ? main.querySelector<HTMLElement>(origen) : null;
    const destino = enOrigen ?? (origen && intentos > 0 ? null : main.querySelector<HTMLElement>('h1'));
    if (!destino && intentos > 0) {
      setTimeout(() => this.enfocar(origen, intentos - 1), 50);
      return;
    }
    const elemento = destino ?? main;
    if (elemento.tagName === 'H1' && !elemento.hasAttribute('tabindex')) elemento.setAttribute('tabindex', '-1');
    elemento.focus({ preventScroll: elemento.tagName === 'H1' });
  }

  ruta(id: string): string {
    return id === 'panel' ? '/panel' : '/panel/' + id;
  }

  saltarAlContenido(event: Event): void {
    event.preventDefault();
    this.contenido().nativeElement.focus();
  }

  async salir(): Promise<void> {
    if (this.saliendo()) return;
    this.saliendo.set(true);
    try {
      await firstValueFrom(this.auth.logout());
      this.session.limpiar();
      this.notificaciones.limpiar();
      await this.router.navigate(['/iniciar-sesion']);
    } catch (error) {
      this.avisos.error(leerError(error).mensaje);
    } finally {
      this.saliendo.set(false);
      this.confirmarSalida.set(false);
    }
  }
}
