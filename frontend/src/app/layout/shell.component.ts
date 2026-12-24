import {
  Component,
  DestroyRef,
  ElementRef,
  computed,
  inject,
  signal,
  viewChild,
} from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import {
  ActivatedRouteSnapshot,
  NavigationEnd,
  Router,
  RouterLink,
  RouterLinkActive,
  RouterOutlet,
} from '@angular/router';
import { filter, firstValueFrom, map } from 'rxjs';
import { AuthApi } from '../core/auth/auth.api';
import { InactividadService } from '../core/auth/inactividad.service';
import { SessionStore } from '../core/auth/session.store';
import { leerError } from '../core/http/api-error';
import { ItemMenu } from '../core/models/domain';
import { AvisoService } from '../core/ui/aviso.service';
import { enfocarAlAparecer, gestionarFocoAlNavegar } from '../core/ui/foco-navegacion';
import { NotificacionesStore } from '../features/notificaciones/notificaciones.store';
import { IconComponent } from '../shared/icon/icon.component';
import { IconoMarcaComponent } from '../shared/icono-marca/icono-marca.component';
import { ModalComponent } from '../shared/modal/modal.component';

const tituloDe = (snapshot: ActivatedRouteSnapshot): string => {
  let route: ActivatedRouteSnapshot | null = snapshot;
  let titulo = 'Mi comunidad';
  while (route) {
    titulo = (route.data['titulo'] as string | undefined) ?? titulo;
    route = route.firstChild;
  }
  return titulo;
};

/** Menú por rol, barra superior y <router-outlet> de las páginas del panel (G19). */
@Component({
  selector: 'app-shell',
  imports: [RouterOutlet, RouterLink, RouterLinkActive, IconComponent, IconoMarcaComponent, ModalComponent],
  templateUrl: './shell.component.html',
  // Escape cierra el menú lateral (móvil) y devuelve el foco a su botón.
  host: { '(document:keydown.escape)': 'menuAbierto() && cerrarMenu()' },
})
export class ShellComponent {
  private router = inject(Router);
  private auth = inject(AuthApi);
  private avisos = inject(AvisoService);
  protected session = inject(SessionStore);
  protected notificaciones = inject(NotificacionesStore);

  readonly contenido = viewChild.required<ElementRef<HTMLElement>>('content');
  readonly botonMenu = viewChild<ElementRef<HTMLButtonElement>>('botonMenu');
  readonly menuAbierto = signal(false);
  readonly confirmarSalida = signal(false);
  readonly saliendo = signal(false);
  readonly anio = new Date().getFullYear();
  readonly vistaContenidos = computed(
    () => this.session.interfaz() === 'ADMINISTRACION' && !this.session.esAdmin(),
  );

  readonly titulo = toSignal(
    this.router.events.pipe(
      filter((e) => e instanceof NavigationEnd),
      map(() => tituloDe(this.router.routerState.snapshot.root)),
    ),
    { initialValue: tituloDe(this.router.routerState.snapshot.root) },
  );
  /** HU-002: el menú lo calcula el servidor según el rol; aquí solo se agrupa para mostrarlo. */
  readonly grupos = computed(() => {
    const porGrupo = new Map<string, ItemMenu[]>();
    for (const item of this.session.menu().filter((m) => m.disponible))
      porGrupo.set(item.grupo, [...(porGrupo.get(item.grupo) ?? []), item]);
    return [...porGrupo].map(([nombre, items]) => ({ nombre, items }));
  });
  readonly futuros = computed(() => this.session.menu().filter((m) => !m.disponible));
  readonly rolNombre = computed(() => this.session.usuario()?.rolNombre ?? '');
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
    this.router.events
      .pipe(filter((e) => e instanceof NavigationEnd))
      .subscribe(() => this.menuAbierto.set(false));
    gestionarFocoAlNavegar(this.router, () => this.contenido().nativeElement);
    if (this.session.puede('notificaciones')) this.notificaciones.escuchar(destruccion);
  }

  /** Abre o cierra el menú lateral del móvil; al abrirlo, el foco entra a su primera opción. */
  alternarMenu(): void {
    if (this.menuAbierto()) {
      this.cerrarMenu();
      return;
    }
    this.menuAbierto.set(true);
    enfocarAlAparecer('#menu-lateral nav a');
  }

  /** Cierra el menú lateral y devuelve el foco al botón que lo abrió. */
  cerrarMenu(): void {
    this.menuAbierto.set(false);
    this.botonMenu()?.nativeElement.focus();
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
