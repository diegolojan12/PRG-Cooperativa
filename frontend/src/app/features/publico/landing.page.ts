import {
  Component,
  ElementRef,
  HostListener,
  OnDestroy,
  PLATFORM_ID,
  ViewEncapsulation,
  afterNextRender,
  computed,
  inject,
  signal,
} from '@angular/core';
import { isPlatformServer } from '@angular/common';
import { Router, RouterLink } from '@angular/router';
import { firstValueFrom } from 'rxjs';
import { AGENCIAS } from '../../shared/agencias/agencias';
import { HormigaComponent } from '../../shared/hormiga/hormiga.component';
import { IconComponent } from '../../shared/icon/icon.component';
import { IconoMarcaComponent } from '../../shared/icono-marca/icono-marca.component';
import { AsesoriaApi } from '../asesoria/asesoria.api';
import { InstalarAppComponent } from './instalar-app.component';
import type { Movimiento } from './landing.motion';

interface Marca {
  nombre: string;
  logo?: string;
  /** Fondo del recuadro cuando el logo oficial es claro. */
  fondo?: string;
  categoria: string;
  ciudad: string;
  beneficio: string;
  /** Convenio firmado por la Cooperativa; si no, se muestra como ejemplo. */
  vigente: boolean;
}

const quiereMenosMovimiento = () =>
  typeof matchMedia !== 'undefined' && matchMedia('(prefers-reduced-motion: reduce)').matches;

/**
 * Página de inicio pública. El contenido es visible sin JavaScript;
 * las animaciones (GSAP + Lenis) se cargan aparte, solo aquí y solo si la
 * persona no pidió reducir el movimiento.
 */
@Component({
  selector: 'app-landing-page',
  imports: [RouterLink, IconComponent, HormigaComponent, IconoMarcaComponent, InstalarAppComponent],
  templateUrl: './landing.page.html',
  styleUrl: './landing.page.css',
  // Sin encapsulación: SplitText crea elementos que deben recibir estos estilos.
  // Todas las reglas van bajo la clase raíz .ld para no afectar a otras páginas.
  encapsulation: ViewEncapsulation.None,
})
export class LandingPage implements OnDestroy {
  private raiz = inject<ElementRef<HTMLElement>>(ElementRef);
  private router = inject(Router);
  private movimiento?: Movimiento;

  /** true cuando se van a ejecutar las animaciones. */
  readonly conMovimiento = !quiereMenosMovimiento();
  /**
   * La página llegó con su HTML listo (SSG): ya está a la vista y no se oculta para animarla.
   * Su entrada la hace el CSS. Al llegar desde otra pantalla, la entrada la anima GSAP.
   */
  readonly yaVisible = isPlatformServer(inject(PLATFORM_ID)) || !!this.raiz.nativeElement.querySelector('.ld');
  readonly menuOpen = signal(false);
  readonly headerOculto = signal(false);
  /** La persona detuvo lo que se mueve solo: cinta, tarjetas flotantes y carrusel de marcas. */
  readonly pausado = signal(false);

  protected readonly secciones = [
    { id: 'como-funciona', texto: 'Cómo funciona' },
    { id: 'recompensas', texto: 'Recompensas' },
    { id: 'comunidad', texto: 'Comunidad' },
    { id: 'aprende', texto: 'Aprende' },
    { id: 'bienestar', texto: 'Bienestar' },
  ];

  /** Demostración interactiva dentro del teléfono. */
  protected readonly vistas = [
    {
      nombre: 'Referir',
      icono: 'lucide-invitar',
      titulo: 'Comparte tu invitación',
      detalle: 'Invita con tu enlace. Cuando se apruebe su registro, sumas puntos.',
    },
    {
      nombre: 'Retos',
      icono: 'lucide-objetivo',
      titulo: 'Ahorra con propósito',
      detalle: 'Ejemplo de reto semanal: completa 3 acciones y gana 120 puntos.',
    },
    {
      nombre: 'Premios',
      icono: 'lucide-regalo',
      titulo: 'Encuentra tu próximo premio',
      detalle: 'Explora las recompensas y mira cuántos puntos necesitas.',
    },
  ];
  protected readonly seleccion = signal(1);
  protected readonly vista = computed(() => this.vistas[this.seleccion()]);

  protected readonly palabrasCinta = ['Refiere', 'aprende', 'Juega', 'participa', 'Gana', 'crece'];

  protected readonly pasos = [
    {
      numero: '01',
      icono: 'compartir',
      titulo: 'Invita.',
      texto: 'Comparte tu enlace con familiares, amigos o colegas.',
      destacado: false,
    },
    {
      numero: '02',
      icono: 'referidos',
      titulo: 'Se une.',
      texto: 'La persona invitada se registra en SUMA con tu enlace.',
      destacado: true,
    },
    {
      numero: '03',
      icono: 'puntos',
      titulo: 'Suman.',
      texto: 'Cuando se aprueba el referido, tu participación se convierte en puntos.',
      destacado: false,
    },
  ];

  protected readonly beneficios = [
    {
      tono: 'amarillo',
      icono: 'puntos',
      titulo: 'Puntos por cada acción',
      texto: 'Refiere, aprende, participa y completa retos.',
    },
    {
      tono: 'azul',
      icono: 'indicadores',
      titulo: 'Niveles que reconocen tu avance',
      texto: 'De Explorador a Líder de la comunidad.',
    },
    {
      tono: 'blanco',
      icono: 'medalla',
      titulo: 'Insignias para celebrar logros',
      texto: 'Colecciona hitos y compártelos con orgullo.',
    },
    {
      tono: 'naranja',
      icono: 'recompensas',
      titulo: 'Recompensas que sí disfrutas',
      texto: 'Canjea beneficios, experiencias y premios.',
    },
  ];

  protected readonly modulos = [
    {
      id: 'comunidad',
      tono: 'amarillo',
      icono: 'comunidad',
      titulo: 'Comunidad',
      texto: 'Comparte ideas, celebra logros y súmate a actividades entre socios.',
      etiqueta: 'Muro de la comunidad',
      dato: 'Publica, comenta y reacciona',
    },
    {
      id: 'aprende',
      tono: 'naranja',
      icono: 'cursos',
      titulo: 'Aprende',
      texto: 'Cursos y talleres prácticos de educación financiera, a tu ritmo.',
      etiqueta: 'Curso · 25 min',
      dato: 'Haz que tu dinero trabaje para ti',
    },
    {
      id: 'juegos',
      tono: 'papel',
      icono: 'trivia',
      titulo: 'Juegos',
      texto: 'Trivias y desafíos financieros que suman puntos mientras aprendes.',
      etiqueta: 'Trivia financiera',
      dato: 'Responde y gana puntos extra',
    },
    {
      id: 'bienestar',
      tono: 'cielo',
      icono: 'bienestar',
      titulo: 'Bienestar',
      texto: 'Actividades, consejos y retos para una vida más equilibrada.',
      etiqueta: 'Racha saludable',
      dato: '7 días activos',
    },
  ];

  /** Agencias reales donde se abre la cuenta; la primera es la matriz. */
  protected readonly agencias = AGENCIAS;
  protected readonly agencia = signal(AGENCIAS[0]);
  protected readonly errorCodigo = signal('');
  /** «¿Desde dónde empiezas tú?»: con espacio y movimiento, los paneles se abren de uno en uno. */
  protected readonly escena = signal(false);
  protected readonly camino = signal(0);

  /** Convenios vigentes (folleto «Descuentos para socios») y marcas de ejemplo para la demostración. */
  /** Respaldo si /api/v1/convenios no responde (mismos datos que la semilla del servidor). */
  private static readonly MARCAS_RESPALDO: readonly Marca[] = [
    { nombre: 'Tooth & Teeth', logo: 'marcas/tooth.png', fondo: '#1d5fa8', categoria: 'Salud dental', ciudad: 'Loja', vigente: true,
      beneficio: 'Hasta 30 % en tratamientos y diagnóstico sin costo' },
    { nombre: 'La Academia by PuRòs', categoria: 'Baile', ciudad: 'Loja', vigente: true,
      beneficio: 'Clases de baile a $35 en lugar de $40' },
    { nombre: 'Oderbiz', logo: 'marcas/oderbiz.png', categoria: 'Marketing para tu negocio', ciudad: 'Loja', vigente: true,
      beneficio: 'Planes de marketing desde $50 + IVA' },
    { nombre: 'KFC', logo: 'marcas/kfc.svg', categoria: 'Comida', ciudad: 'Loja', vigente: false, beneficio: '2x1 en combos los martes' },
    { nombre: 'Mama Lola', logo: 'marcas/mamalola.svg', categoria: 'Comida típica', ciudad: 'Loja', vigente: false, beneficio: '10 % en tu cuenta' },
    { nombre: 'Marathon Sports', logo: 'marcas/marathon.png', categoria: 'Deporte', ciudad: 'Loja', vigente: false,
      beneficio: '15 % en calzado deportivo' },
    { nombre: 'Sweet & Coffee', logo: 'marcas/sweet.png', fondo: '#4a2a1c', categoria: 'Cafetería', ciudad: 'Loja', vigente: false,
      beneficio: 'Café americano gratis con tu postre' },
    { nombre: 'Fybeca', logo: 'marcas/fybeca.png', categoria: 'Farmacia', ciudad: 'Loja', vigente: false,
      beneficio: '10 % en cuidado personal' },
    { nombre: 'Farmacias Cruz Azul', logo: 'marcas/cruzazul.png', categoria: 'Farmacia', ciudad: 'Loja', vigente: false,
      beneficio: '8 % en medicamentos genéricos' },
    { nombre: 'Tía', logo: 'marcas/tia.svg', categoria: 'Supermercado', ciudad: 'Loja', vigente: false,
      beneficio: '$5 menos en compras desde $50' },
  ];

  /** HU-067: marcas aliadas administradas en el servidor (tabla Convenio). */
  protected readonly marcas = signal<readonly Marca[]>(LandingPage.MARCAS_RESPALDO);

  constructor() {
    const asesoria = inject(AsesoriaApi);
    afterNextRender(() => {
      firstValueFrom(asesoria.convenios())
        .then((lista) => {
          if (lista.length)
            this.marcas.set(
              lista.map((c) => ({ ...c, logo: c.logo ?? undefined, fondo: c.fondo ?? undefined })),
            );
        })
        .catch(() => null);
      if (!this.conMovimiento) return;
      // El módulo de animación (y GSAP) se descarga en un archivo aparte, solo para esta página.
      import('./landing.motion')
        .then(({ iniciarMovimiento }) => {
          this.movimiento = iniciarMovimiento(this.raiz.nativeElement, !this.yaVisible, {
            alOcultarCabecera: (ocultar) => this.headerOculto.set(ocultar),
            alCambiarEscena: (activa) => this.escena.set(activa),
            alCambiarCamino: (indice) => this.camino.set(indice),
          });
        })
        .catch(() => {
          // Si la animación no carga, la página se muestra completa y estática.
          this.raiz.nativeElement.querySelector('.ld')?.classList.remove('ld--anim');
        });
    });
  }

  ngOnDestroy(): void {
    this.movimiento?.detener();
  }

  protected alternarMovimiento(): void {
    this.pausado.update((v) => !v);
    this.movimiento?.pausar(this.pausado());
  }

  /** Abre un panel y deja el foco en él, porque el botón pulsado desaparece. */
  protected abrirCamino(indice: number): void {
    this.camino.set(indice);
    this.movimiento?.irACamino(indice);
    this.raiz.nativeElement.querySelectorAll<HTMLElement>('[data-panel]')[indice]?.focus({ preventScroll: true });
  }

  /** Lleva el código al registro, que comprueba si existe. Sin JavaScript, el formulario hace lo mismo. */
  protected usarCodigo(evento: Event, valor: string): void {
    evento.preventDefault();
    const ref = valor.trim().toUpperCase();
    if (!/^[A-Z0-9]{8}$/.test(ref)) {
      this.errorCodigo.set('Revisa el código: son 8 letras y números, sin espacios.');
      return;
    }
    void this.router.navigate(['/registro'], { queryParams: { ref } });
  }

  @HostListener('document:keydown.escape')
  cerrarMenu(): void {
    this.menuOpen.set(false);
  }
}
