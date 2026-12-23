import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { Component, DestroyRef, ElementRef, afterRenderEffect, computed, effect, inject, signal, untracked, viewChild } from '@angular/core';
import {
  NavigationEnd,
  Router,
  RouterLink,
  RouterLinkActive,
  RouterOutlet,
} from '@angular/router';
import { filter, fromEvent } from 'rxjs';
import { firstValueFrom } from 'rxjs';
import { AuthApi } from '../core/auth/auth.api';
import { InactividadService } from '../core/auth/inactividad.service';
import { SessionStore } from '../core/auth/session.store';
import { leerError } from '../core/http/api-error';
import { AvisoService } from '../core/ui/aviso.service';
import { enfocarAlAparecer, gestionarFocoAlNavegar } from '../core/ui/foco-navegacion';
import { TalleresSinConexion } from '../features/aprendizaje/talleres-sin-conexion';
import { NotificacionesStore } from '../features/notificaciones/notificaciones.store';
import { IconComponent } from '../shared/icon/icon.component';
import { ModalComponent } from '../shared/modal/modal.component';

/** Módulos que se muestran como pestañas en la barra inferior del móvil, en este orden de preferencia. */
const PESTANAS = ['panel', 'aprende', 'juegos', 'retos'];
/** Píxeles que hay que bajar o subir para recoger o desplegar la barra; evita que parpadee con el pulso del dedo. */
const RECORRIDO = 40;
/** Cerca del inicio de la página la barra siempre está completa. */
const INICIO = 80;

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
  private readonly barra = viewChild<ElementRef<HTMLElement>>('barra');
  private readonly fila = viewChild<ElementRef<HTMLElement>>('fila');
  private readonly pildora = viewChild<ElementRef<HTMLElement>>('pildora');
  /** La barra inferior está recogida en un solo ícono. */
  readonly recogida = signal(false);
  private readonly url = signal(this.router.url);
  private readonly idSeccion = computed(() => this.url().split(/[?#]/)[0].split('/')[2] ?? 'panel');
  /** Sección abierta: su ícono es el que queda a la vista al recoger la barra. */
  readonly seccion = computed(() => {
    const id = this.idSeccion();
    if (id === 'perfil') return { icono: 'profile', etiqueta: 'Mi perfil' };
    const item = this.session.menu().find((m) => m.id === id);
    return item && id !== 'panel' ? { icono: item.icono, etiqueta: item.etiqueta } : { icono: 'panel', etiqueta: 'Inicio' };
  });
  readonly confirmarSalida = signal(false);
  /** RF-49-4: en pantallas pequeñas el menú completo se despliega desde "Más". */
  readonly masAbierto = signal(false);
  readonly saliendo = signal(false);
  readonly anio = new Date().getFullYear();

  /** Solo quien tiene su cuenta de la Cooperativa verificada puede referir (la cuenta se abre en agencia). */
  readonly puedeReferir = computed(
    () => this.session.puede('referidos') && !!this.session.usuario()?.cuentaVerificada,
  );
  private readonly visibles = computed(() =>
    this.session.menu().filter((m) => m.id !== 'referidos' || this.puedeReferir()),
  );
  readonly menu = computed(() =>
    this.visibles().filter((m) => m.id !== 'notificaciones' && m.id !== 'ayuda'),
  );
  readonly utilidades = computed(() =>
    this.visibles().filter((m) => m.id === 'notificaciones' || m.id === 'ayuda'),
  );
  readonly pestanas = computed(() => {
    const permitidos = this.visibles().filter((m) => m.disponible || PESTANAS.includes(m.id));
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
    this.router.events
      .pipe(filter((e) => e instanceof NavigationEnd))
      .subscribe((e) => {
        this.masAbierto.set(false);
        this.recogida.set(false);
        this.url.set(e.urlAfterRedirects);
      });
    this.recogerAlBajar();
    this.seguirSeccion();
    gestionarFocoAlNavegar(this.router, () => this.contenido().nativeElement);
    if (this.session.puede('notificaciones')) this.notificaciones.escuchar(destruccion);
    this.prepararSinConexion();
  }

  /**
   * Con internet, deja en el teléfono lo que debe abrir sin conexión aunque la persona no lo haya visitado:
   * la pantalla de talleres y sus talleres inscritos. Se repite al volver la conexión.
   */
  private prepararSinConexion(): void {
    if (typeof window === 'undefined') return;
    const talleres = inject(TalleresSinConexion);
    effect((alLimpiar) => {
      if (this.session.sinConexion()) return;
      const espera = setTimeout(() => untracked(() => {
        void talleres.actualizar();
        if (this.session.puede('aprende')) void import('../features/aprendizaje/aprende.page');
      }), 2000);
      alLimpiar(() => clearTimeout(espera));
    });
  }

  /** El fondo amarillo se desliza hasta la pestaña de la sección abierta; fuera de las pestañas, se desvanece. */
  private seguirSeccion(): void {
    const colocar = () => {
      const fila = this.fila()?.nativeElement;
      const pildora = this.pildora()?.nativeElement;
      const indice = this.pestanas().findIndex((m) => m.id === this.idSeccion());
      if (!fila || !pildora) return;
      const pestana = fila.querySelectorAll('a')[indice];
      if (!pestana) {
        pildora.classList.remove('visible');
        return;
      }
      // Si estaba oculto aparece en su sitio, sin cruzar la barra.
      const aparece = !pildora.classList.contains('visible');
      if (aparece) pildora.style.transition = 'none';
      pildora.style.width = pestana.offsetWidth + 'px';
      pildora.style.transform = `translateX(${pestana.offsetLeft}px)`;
      if (aparece) {
        void pildora.offsetWidth; // aplica la posición antes de devolver la animación
        pildora.style.transition = '';
        pildora.classList.add('visible');
      }
    };
    afterRenderEffect(colocar);
    afterRenderEffect((alLimpiar) => {
      const fila = this.fila()?.nativeElement;
      if (!fila) return;
      const observador = new ResizeObserver(() => untracked(colocar));
      observador.observe(fila);
      alLimpiar(() => observador.disconnect());
    });
  }

  /** Deja ver más contenido: al bajar se recoge la barra inferior y al subir vuelve. */
  private recogerAlBajar(): void {
    if (typeof window === 'undefined') return;
    let referencia = window.scrollY; // último punto donde cambió el sentido
    let bajando = false;
    fromEvent(window, 'scroll', { passive: true })
      .pipe(takeUntilDestroyed())
      .subscribe(() => {
        const y = Math.max(0, window.scrollY); // el rebote de iOS da valores negativos
        if (y > referencia !== bajando && Math.abs(y - referencia) > 2) {
          bajando = y > referencia;
          this.origen = referencia;
        }
        referencia = y;
        if (y < INICIO) this.recogida.set(false);
        else if (Math.abs(y - this.origen) >= RECORRIDO) {
          if (!bajando) this.recogida.set(false);
          else if (!this.recogida()) this.recoger();
        }
      });
  }
  private origen = 0;

  private recoger(): void {
    const barra = this.barra()?.nativeElement;
    // Con el menú abierto o el foco del teclado dentro, la barra no se mueve.
    if (!barra || this.masAbierto() || barra.querySelector(':focus-visible')) return;
    // El ícono viaja desde la pestaña donde estaba hasta la izquierda.
    const desde = barra.querySelector('.cm-tabbar-fila .active') ?? this.botonMas()?.nativeElement;
    const abrir = barra.querySelector<HTMLElement>('.cm-tabbar-abrir');
    if (desde && abrir) {
      const centro = (el: Element) => {
        const { left, width } = el.getBoundingClientRect();
        return left + width / 2;
      };
      const desplazamiento = centro(desde) - centro(abrir);
      barra.style.setProperty('--cm-desde', desplazamiento + 'px'); // para el viaje de vuelta (CSS)
      if (!window.matchMedia('(prefers-reduced-motion: reduce)').matches)
        abrir.animate(
          [{ transform: `translate(${desplazamiento}px, -50%)` }, { transform: 'translate(0, -50%)' }],
          { duration: 340, easing: 'cubic-bezier(0.22, 1, 0.36, 1)' },
        );
    }
    this.recogida.set(true);
  }

  /** Al tocar el ícono: vuelve la barra completa y el foco queda en la sección actual. */
  desplegar(): void {
    this.origen = window.scrollY;
    this.recogida.set(false);
    const activa = '.cm-tabbar-fila .active';
    enfocarAlAparecer(document.querySelector(activa) ? activa : '.cm-tabbar-fila button');
  }

  /** Abre o cierra el menú "Más"; al abrirlo, el foco entra a su primera opción. */
  alternarMas(): void {
    if (this.masAbierto()) {
      this.cerrarMas();
      return;
    }
    this.masAbierto.set(true);
    enfocarAlAparecer('#menu-mas a');
  }

  /** Cierra el menú "Más" y, si corresponde, devuelve el foco al botón que lo abrió. */
  cerrarMas(devolverFoco = true): void {
    this.masAbierto.set(false);
    if (devolverFoco) this.botonMas()?.nativeElement.focus();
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
