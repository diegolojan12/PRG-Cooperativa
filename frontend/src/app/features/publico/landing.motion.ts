/**
 * Animaciones de la página de inicio (GSAP + ScrollTrigger + SplitText + Lenis).
 * Se carga con import() solo en esta página y solo si la persona no pidió reducir
 * el movimiento. Todo anima transform/opacity/clip-path para no forzar reflujos.
 */
import { gsap } from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import { SplitText } from 'gsap/SplitText';
import Lenis from 'lenis';
import type { Gesto } from '../../shared/hormiga/hormiga.component';

export interface AvisosMovimiento {
  alOcultarCabecera(ocultar: boolean): void;
  /** Los paneles de «¿Desde dónde empiezas tú?» pasan a abrirse por turno (o dejan de hacerlo). */
  alCambiarEscena(activa: boolean): void;
  alCambiarCamino(indice: number): void;
}
export interface Movimiento {
  detener(): void;
  /** Detiene o reanuda lo que avanza solo (la cinta); el resto lo pausa el CSS. */
  pausar(quieto: boolean): void;
  /** Lleva el scroll al panel pedido. */
  irACamino(indice: number): void;
}

const ESCRITORIO = '(min-width: 900px) and (min-height: 600px)';
/** Con menos alto, el contenido de un panel no cabe entero. */
const ESCENA = '(min-width: 1000px) and (min-height: 700px)';
const PUNTERO_FINO = '(hover: hover) and (pointer: fine) and (min-width: 900px)';
const formato = new Intl.NumberFormat('es-EC');

/** @param conEntrada anima la aparición de la portada; falso si ya estaba a la vista (HTML generado). */
export function iniciarMovimiento(host: HTMLElement, conEntrada: boolean, avisos: AvisosMovimiento): Movimiento {
  gsap.registerPlugin(ScrollTrigger, SplitText);
  const raiz = host.querySelector<HTMLElement>('.ld') ?? host;
  const uno = <T extends Element = HTMLElement>(s: string) => raiz.querySelector<T>(s);
  const todos = <T extends Element = HTMLElement>(s: string) => Array.from(raiz.querySelectorAll<T>(s));

  // Scroll suave sincronizado con el reloj de GSAP (un solo requestAnimationFrame).
  const lenis = new Lenis({ lerp: 0.1, anchors: { offset: -80 } });
  lenis.on('scroll', ScrollTrigger.update);
  const latido = (tiempo: number) => lenis.raf(tiempo * 1000);
  gsap.ticker.add(latido);
  gsap.ticker.lagSmoothing(0);

  const limpiezas: (() => void)[] = [];
  const escuchar = <K extends keyof HTMLElementEventMap>(
    el: HTMLElement,
    tipo: K,
    fn: (e: HTMLElementEventMap[K]) => void,
  ) => {
    el.addEventListener(tipo, fn as EventListener, { passive: true });
    limpiezas.push(() => el.removeEventListener(tipo, fn as EventListener));
  };

  const ctx = gsap.context(() => undefined, raiz);
  const mm = gsap.matchMedia(raiz);
  let cancelado = false;
  let cintas: gsap.core.Tween[] = [];
  let quieto = false;
  let caminos: ScrollTrigger | undefined;

  const gesto = (zona: Element | null | undefined, cual: Gesto) =>
    zona?.querySelector('app-hormiga')?.dispatchEvent(new CustomEvent('gesto', { detail: cual }));

  // SplitText mide líneas: espera a que las tipografías estén listas.
  void document.fonts.ready.then(() => {
    if (cancelado) return;
    ctx.add(construir);
    // Ordena los disparadores (el anclaje de los pasos primero) y recalcula posiciones.
    ScrollTrigger.sort();
    ScrollTrigger.refresh();
  });
  const alCargar = () => ScrollTrigger.refresh();
  window.addEventListener('load', alCargar);
  limpiezas.push(() => window.removeEventListener('load', alCargar));

  /**
   * Muestra los elementos al entrar en pantalla y los oculta al salir, siempre en la
   * dirección del scroll: bajando entran desde abajo y salen por arriba; subiendo, al revés.
   */
  function entrarYSalir(
    objetivos: Element[],
    disparador: Element,
    abajo: gsap.TweenVars,
    visible: gsap.TweenVars,
    arriba: gsap.TweenVars,
    escalonado = 0.06,
  ): ScrollTrigger {
    gsap.set(objetivos, abajo);
    const entrar = (desde: gsap.TweenVars) =>
      gsap.fromTo(objetivos, desde, {
        ...visible,
        duration: 1.1,
        ease: 'expo.out',
        stagger: escalonado,
        overwrite: true,
      });
    const salir = (hacia: gsap.TweenVars) =>
      gsap.to(objetivos, { ...hacia, duration: 0.6, ease: 'power3.in', stagger: escalonado / 2, overwrite: true });
    return ScrollTrigger.create({
      trigger: disparador,
      start: 'top 88%',
      end: 'bottom 8%',
      onEnter: () => entrar(abajo),
      onLeave: () => salir(arriba),
      onEnterBack: () => entrar(arriba),
      onLeaveBack: () => salir(abajo),
    });
  }

  /**
   * Zona que decide cuándo un elemento entra o sale. Dentro de un bloque fijo (sticky)
   * se usa la sección entera: el elemento sigue a la vista mientras la sección pasa.
   */
  const zonaDe = (el: Element): Element => (el.closest('[data-fijo], [data-pasos-pin], [data-caminos]') && el.closest('section')) || el;

  function construir(): void {
    /* ---------- 1. Portada: entrada de letras, textos y teléfono ---------- */
    // Perspectiva propia del teléfono: gira en 3D sin compartir plano con el círculo.
    gsap.set('[data-phone]', { transformPerspective: 1200 });
    const titulo = conEntrada && SplitText.create(todos('[data-hero-linea]'), { type: 'words,chars', mask: 'chars' });
    const intro = titulo && gsap
      .timeline({ paused: true, defaults: { ease: 'expo.out' } })
      .from(titulo.chars, { yPercent: 118, rotate: 9, duration: 1.15, stagger: 0.024 })
      .from('[data-intro]', { y: 30, autoAlpha: 0, duration: 0.9, stagger: 0.09 }, '-=0.85')
      .from(
        '[data-phone]',
        { y: 180, rotationX: 30, rotationZ: -10, autoAlpha: 0, duration: 1.5 },
        '-=1.15',
      )
      .from('.ld-sol', { scale: 0.3, autoAlpha: 0, duration: 1.5 }, '<')
      .from(
        '[data-flota]',
        { scale: 0.5, autoAlpha: 0, duration: 0.9, stagger: 0.12, ease: 'back.out(1.8)' },
        '-=0.9',
      )
      .from('[data-mascota]', { yPercent: 45, scale: 0.7, autoAlpha: 0, duration: 1.1, ease: 'back.out(1.5)' }, '-=1.1')
      .from('.ld-header', { autoAlpha: 0, y: -24, duration: 0.8, clearProps: 'all' }, '-=1.3')
      .from('.ld-hero__bajar', { autoAlpha: 0, y: 14, duration: 0.6 }, '-=0.5');
    // Los estados iniciales ya están aplicados en línea: se puede quitar el ocultado por CSS.
    raiz.classList.remove('ld--anim');

    if (intro) intro.play();
    gsap.delayedCall(conEntrada ? 2 : 1, () => gesto(uno('[data-mascota]'), 'saludar'));

    /* ---------- 2. Portada al hacer scroll: el teléfono gira y el título se separa ---------- */
    gsap
      .timeline({
        scrollTrigger: { trigger: '.ld-hero', start: 'top top', end: 'bottom top', scrub: 0.6 },
        defaults: { ease: 'none' },
      })
      .to('[data-phone]', { yPercent: -16, rotationY: -24, rotationZ: 7, scale: 0.88 }, 0)
      .to('.ld-sol', { scale: 1.4, yPercent: 18 }, 0)
      .to('[data-hero-linea]:nth-child(1)', { xPercent: -10 }, 0)
      .to('[data-hero-linea]:nth-child(2)', { xPercent: 8 }, 0)
      .to('[data-hero-linea]:nth-child(3)', { xPercent: -5 }, 0)
      .to('[data-mascota]', { yPercent: 14, rotation: 4 }, 0)
      .to('[data-campo]', { yPercent: (_, el: SVGElement) => -Number(el.dataset['campo']) }, 0)
      .to('.ld-hero__texto', { autoAlpha: 0.15, yPercent: -12 }, 0.25);

    /* ---------- 3. Cinta: avanza sola y acelera/invierte con la velocidad del scroll ---------- */
    cintas = todos('[data-cinta]').map((fila) => {
      const sentido = Number(fila.dataset['cinta']) || 1;
      const cinta = gsap.fromTo(
        fila,
        { xPercent: sentido > 0 ? 0 : -50 },
        { xPercent: sentido > 0 ? -50 : 0, duration: 32, ease: 'none', repeat: -1 },
      );
      // Con varias vueltas por delante también puede retroceder sin llegar al inicio y detenerse.
      return cinta.totalTime(32 * 50).paused(quieto);
    });
    ScrollTrigger.create({
      trigger: '.ld-cinta',
      start: 'top bottom',
      end: 'bottom top',
      onUpdate: (st) => {
        const impulso = gsap.utils.clamp(1, 6, 1 + Math.abs(st.getVelocity()) / 350);
        for (const cinta of cintas)
          gsap
            .timeline({ overwrite: true })
            .to(cinta, { timeScale: impulso * st.direction, duration: 0.2 })
            .to(cinta, { timeScale: st.direction, duration: 1.1, ease: 'power2.out' });
      },
    });

    /* ---------- 4. Manifiesto: las palabras se encienden al avanzar y el resaltado se traza ---------- */
    const manifiesto = uno('[data-palabras]');
    if (manifiesto) {
      const palabras = SplitText.create(manifiesto, { type: 'words' });
      for (const acento of Array.from(manifiesto.querySelectorAll('em')))
        gsap.from(acento, {
          backgroundSize: '0% 32%',
          duration: 0.9,
          ease: 'power3.out',
          scrollTrigger: { trigger: acento, start: 'top 62%', toggleActions: 'play none none reverse' },
        });
      gsap.fromTo(
        palabras.words,
        // Desde 0.65 el texto aún se lee bien (4.5:1) aunque nadie siga bajando.
        { opacity: 0.65 },
        {
          opacity: 1,
          stagger: 0.1,
          ease: 'none',
          scrollTrigger: { trigger: manifiesto, start: 'top 82%', end: 'bottom 48%', scrub: true },
        },
      );
    }

    /* ---------- 5. Títulos: cada línea sube al entrar y sale hacia arriba al pasar ---------- */
    const disparadores = new Map<Element, ScrollTrigger>();
    for (const el of todos('[data-lineas]')) {
      SplitText.create(el, {
        type: 'lines',
        mask: 'lines',
        autoSplit: true,
        // Si el ancho cambia, SplitText vuelve a partir las líneas: se rehace el disparador.
        onSplit: (s) => {
          disparadores.get(el)?.kill();
          disparadores.set(
            el,
            entrarYSalir(s.lines, zonaDe(el), { yPercent: 112 }, { yPercent: 0 }, { yPercent: -112 }, 0.12),
          );
        },
      });
    }

    /* ---------- 6. Textos y tarjetas: aparecen al entrar y se desvanecen al salir ---------- */
    for (const el of todos('[data-aparecer]'))
      entrarYSalir([el], zonaDe(el), { autoAlpha: 0, y: 50 }, { autoAlpha: 1, y: 0 }, { autoAlpha: 0, y: -50 });

    /* ---------- 7. Cifras que cuentan y barras que se llenan ---------- */
    for (const el of todos('[data-contar]')) {
      const fin = Number(el.dataset['contar']);
      const valor = { v: 0 };
      ScrollTrigger.create({
        trigger: el,
        start: 'top 92%',
        once: true,
        onEnter: () =>
          gsap.to(valor, {
            v: fin,
            duration: 1.8,
            ease: 'power3.out',
            onUpdate: () => (el.textContent = formato.format(Math.round(valor.v))),
          }),
      });
    }
    gsap.from('[data-llenar]', {
      scaleX: 0,
      transformOrigin: '0 50%',
      duration: 1.6,
      ease: 'expo.out',
      scrollTrigger: { trigger: '[data-llenar]', start: 'top 90%', once: true },
    });

    /* ---------- 8. Recompensas: cada tarjeta se achica cuando llega la siguiente ---------- */
    const cartas = todos('[data-carta]');
    cartas.forEach((carta, i) => {
      const siguiente = cartas[i + 1];
      if (!siguiente) return;
      gsap.to(carta, {
        scale: 0.9,
        rotation: i % 2 ? 2 : -2,
        ease: 'none',
        scrollTrigger: { trigger: siguiente, start: 'top bottom', end: 'top 22%', scrub: true },
      });
    });

    /* ---------- 9. Llamada a la acción: el círculo amarillo se expande ---------- */
    gsap.fromTo(
      '[data-cta-circulo]',
      { clipPath: 'circle(9% at 50% 62%)' },
      {
        clipPath: 'circle(74% at 50% 50%)',
        ease: 'none',
        scrollTrigger: { trigger: '.ld-cta', start: 'top 85%', end: 'center 55%', scrub: true },
      },
    );

    const mascotaCta = uno('[data-mascota-cta]');
    if (mascotaCta)
      gsap.from(mascotaCta, {
        yPercent: 105,
        duration: 1.1,
        ease: 'back.out(1.3)',
        onComplete: () => gesto(mascotaCta, 'saltar'),
        scrollTrigger: { trigger: '.ld-cta', start: 'top 35%', toggleActions: 'play none none reverse' },
      });

    /* ---------- 9b. Cómo empezar: la sección se fija y cada tramo del scroll abre un panel ---------- */
    mm.add(ESCENA, () => {
      const zona = uno('[data-caminos]');
      const paneles = todos('[data-panel]');
      if (!zona || !paneles.length) return;
      avisos.alCambiarEscena(true);
      let actual = -1;
      const abrir = (indice: number) => {
        if (indice === actual) return;
        actual = indice;
        avisos.alCambiarCamino(indice);
        gsap.delayedCall(0.35, () => gesto(paneles[indice], 'saltar'));
      };
      const entrada = gsap.from(paneles, {
        yPercent: 40,
        rotation: (i) => [-5, 3, 6][i],
        opacity: 0,
        duration: 1,
        stagger: 0.11,
        ease: 'back.out(1.35)',
        paused: true,
      });
      ScrollTrigger.create({ trigger: zona, start: 'top 45%', onEnter: () => entrada.play(), onLeaveBack: () => entrada.reverse() });
      caminos = ScrollTrigger.create({
        trigger: zona,
        start: 'top top',
        end: () => '+=' + innerHeight * 1.5,
        pin: true,
        anticipatePin: 1,
        // Igual que los pasos: su espacio extra se cuenta antes que los demás disparadores.
        refreshPriority: 1,
        onToggle: (st) => st.isActive && abrir(Math.min(2, Math.floor(st.progress * 3))),
        onUpdate: (st) => abrir(Math.min(2, Math.floor(st.progress * 3))),
      });
      // Con el teclado, el foco puede llegar antes que la animación: se lleva la escena a la pantalla.
      const alEnfocar = (e: FocusEvent) =>
        setTimeout(() => {
          const el = e.target as HTMLElement;
          if (document.activeElement !== el || !caminos) return;
          const r = el.getBoundingClientRect();
          if (r.top < 0 || r.bottom > innerHeight) lenis.scrollTo(caminos.start + 2, { duration: 0.5 });
        }, 150);
      zona.addEventListener('focusin', alEnfocar);
      // Angular aplica la nueva distribución en el siguiente cuadro: se vuelve a medir después.
      const medir = setTimeout(() => {
        ScrollTrigger.sort();
        ScrollTrigger.refresh();
      }, 80);
      return () => {
        clearTimeout(medir);
        zona.removeEventListener('focusin', alEnfocar);
        caminos = undefined;
        avisos.alCambiarEscena(false);
      };
    });
    // Sin escena (celular y tableta): cada panel entra con su hormiga saltando.
    mm.add('not all and ' + ESCENA, () => {
      for (const panel of todos('[data-panel]'))
        gsap.from(panel, {
          y: 90,
          rotation: 3,
          opacity: 0,
          duration: 0.9,
          ease: 'back.out(1.3)',
          onComplete: () => gesto(panel, 'saltar'),
          scrollTrigger: { trigger: panel, start: 'top 82%', once: true },
        });
    });

    /* ---------- 10. Pie: los campos dorados llenan SUMA y suben donde está el puntero ---------- */
    const gigante = uno('[data-gigante]');
    const nivel = uno('[data-nivel]');
    if (gigante && nivel) {
      const REPOSO = 118;
      gsap.set(nivel, { y: 270 });
      const subir = gsap.quickTo(nivel, 'y', { duration: 1.4, ease: 'elastic.out(1, 0.55)' });
      // Una onda mide 500 unidades: al recorrerlas, el dibujo coincide y la vuelta no se nota.
      const olas = todos<SVGPathElement>('[data-onda]').map((onda) =>
        gsap.fromTo(
          onda,
          { x: 0 },
          { x: 500 * Number(onda.dataset['onda']), duration: 7, ease: 'none', repeat: -1, paused: true },
        ),
      );
      const ritmo = (v: number) => olas.forEach((o) => gsap.to(o, { timeScale: v, duration: 0.6 }));
      ScrollTrigger.create({
        trigger: gigante,
        start: 'top 92%',
        onToggle: (st) => olas.forEach((o) => o.paused(!st.isActive || quieto)),
        onEnter: () => subir(REPOSO),
        onLeaveBack: () => subir(270),
      });
      const agitar = (e: PointerEvent | MouseEvent) => {
        const r = gigante.getBoundingClientRect();
        subir(gsap.utils.clamp(-70, 175, ((e.clientY - r.top) / r.height) * 270 - 95));
        ritmo(2.6);
      };
      escuchar(gigante, 'pointermove', agitar);
      escuchar(gigante, 'click', () => {
        subir(-100);
        ritmo(4);
        gsap.delayedCall(1.4, () => {
          subir(REPOSO);
          ritmo(1);
        });
      });
      escuchar(gigante, 'pointerleave', () => {
        subir(REPOSO);
        ritmo(1);
      });
    }

    /* ---------- 11. Cabecera: se oculta al bajar y vuelve al subir ---------- */
    ScrollTrigger.create({
      start: 0,
      end: 'max',
      onUpdate: (st) => avisos.alOcultarCabecera(st.direction === 1 && st.scroll() > innerHeight * 0.7),
    });

    /* ---------- 12. Escritorio: scroll horizontal de los pasos, con la mascota caminando por la barra ---------- */
    mm.add(ESCRITORIO, () => {
      const pista = uno('[data-pista]');
      const ventana = pista?.parentElement;
      if (!pista || !ventana) return;
      gsap.set(ventana, { overflow: 'hidden' });
      const recorrido = () => Math.max(0, pista.scrollWidth - ventana.clientWidth);
      const barra = uno('[data-pasos-barra]');
      const caminante = uno('[data-caminante]');
      const caminar = (p: number) => {
        if (barra) gsap.set(barra, { scaleX: p });
        if (!caminante?.parentElement) return;
        const paso = p * 46;
        gsap.set(caminante, {
          x: p * (caminante.parentElement.clientWidth - caminante.offsetWidth),
          y: -Math.abs(Math.sin(paso)) * 7,
          rotation: Math.sin(paso) * 5,
        });
      };
      const horizontal = gsap.to(pista, {
        x: () => -recorrido(),
        ease: 'none',
        scrollTrigger: {
          trigger: '[data-pasos-pin]',
          start: 'top top',
          end: () => '+=' + recorrido(),
          pin: true,
          scrub: 0.6,
          anticipatePin: 1,
          // Se calcula primero: el espacio que agrega al anclarse desplaza todo lo que viene después.
          refreshPriority: 1,
          invalidateOnRefresh: true,
          onUpdate: (st) => caminar(st.progress),
        },
      });
      // Los números grandes se desplazan dentro de cada tarjeta (parallax horizontal).
      for (const numero of todos('.ld-paso__num'))
        gsap.fromTo(
          numero,
          { xPercent: 14 },
          {
            xPercent: -30,
            ease: 'none',
            scrollTrigger: {
              trigger: numero.parentElement,
              containerAnimation: horizontal,
              start: 'left right',
              end: 'right left',
              scrub: true,
            },
          },
        );
    });

    /* ---------- 13. Con mouse: inclinación 3D, botones magnéticos y vista previa ---------- */
    mm.add(PUNTERO_FINO, () => {
      // Teléfono e insignias siguen al puntero con distinta profundidad.
      const hero = uno('.ld-hero');
      const escena = uno('[data-escena]');
      if (hero && escena) {
        gsap.set(escena, { transformPerspective: 1100 });
        const giroX = gsap.quickTo(escena, 'rotationX', { duration: 0.8, ease: 'power3' });
        const giroY = gsap.quickTo(escena, 'rotationY', { duration: 0.8, ease: 'power3' });
        const capas = todos('[data-profundidad]').map((el) => ({
          x: gsap.quickTo(el, 'x', { duration: 1, ease: 'power3' }),
          y: gsap.quickTo(el, 'y', { duration: 1, ease: 'power3' }),
          k: Number(el.dataset['profundidad']) || 1,
        }));
        escuchar(hero, 'pointermove', (e) => {
          const r = hero.getBoundingClientRect();
          const px = (e.clientX - r.left) / r.width - 0.5;
          const py = (e.clientY - r.top) / r.height - 0.5;
          giroY(px * 14);
          giroX(-py * 10);
          for (const c of capas) {
            c.x(px * 46 * c.k);
            c.y(py * 34 * c.k);
          }
        });
        escuchar(hero, 'pointerleave', () => {
          giroX(0);
          giroY(0);
          for (const c of capas) {
            c.x(0);
            c.y(0);
          }
        });
      }

      // Botones magnéticos: se acercan al puntero y vuelven con rebote.
      for (const boton of todos('[data-magnetico]')) {
        const x = gsap.quickTo(boton, 'x', { duration: 0.6, ease: 'elastic.out(1, 0.45)' });
        const y = gsap.quickTo(boton, 'y', { duration: 0.6, ease: 'elastic.out(1, 0.45)' });
        escuchar(boton, 'pointermove', (e) => {
          const r = boton.getBoundingClientRect();
          x((e.clientX - (r.left + r.width / 2)) * 0.3);
          y((e.clientY - (r.top + r.height / 2)) * 0.4);
        });
        escuchar(boton, 'pointerleave', () => {
          x(0);
          y(0);
        });
      }

      // Vista previa que sigue al puntero sobre la lista "Explora".
      const seccion = uno('.ld-explora');
      const lista = uno('[data-lista]');
      const vista = uno('[data-vista]');
      if (seccion && lista && vista) {
        const tarjetas = Array.from(vista.children) as HTMLElement[];
        gsap.set(vista, { xPercent: -50, yPercent: -50, scale: 0.5, autoAlpha: 0 });
        const vx = gsap.quickTo(vista, 'x', { duration: 0.7, ease: 'power3' });
        const vy = gsap.quickTo(vista, 'y', { duration: 0.7, ease: 'power3' });
        const giro = gsap.quickTo(vista, 'rotation', { duration: 0.9, ease: 'power3' });
        let ultimoX = 0;
        let activo = -1;
        escuchar(seccion, 'pointermove', (e) => {
          const r = seccion.getBoundingClientRect();
          // A la derecha del texto y sin salirse de la sección.
          vx(gsap.utils.clamp(r.width * 0.62, r.width - 170, e.clientX - r.left));
          vy(gsap.utils.clamp(200, r.height - 190, e.clientY - r.top));
          giro(gsap.utils.clamp(-14, 14, (e.clientX - ultimoX) * 0.7));
          ultimoX = e.clientX;
        });
        escuchar(lista, 'pointerover', (e) => {
          const item = (e.target as HTMLElement).closest<HTMLElement>('[data-indice]');
          if (!item) return;
          const indice = Number(item.dataset['indice']);
          if (indice === activo) return;
          activo = indice;
          gsap.to(vista, { autoAlpha: 1, scale: 1, duration: 0.45, ease: 'back.out(1.6)' });
          // Efecto "tragamonedas": la tarjeta activa entra y las demás salen en vertical.
          tarjetas.forEach((t, i) =>
            gsap.to(t, { yPercent: (i - indice) * 100, duration: 0.6, ease: 'expo.out' }),
          );
        });
        const guardar = () => {
          activo = -1;
          gsap.to(vista, { autoAlpha: 0, scale: 0.5, duration: 0.35, ease: 'power3.in' });
        };
        escuchar(lista, 'pointerleave', guardar);
        // Al bajar con la rueda el puntero no «sale» de la lista: se guarda al pasar la sección.
        ScrollTrigger.create({ trigger: lista, start: 'top 70%', end: 'bottom 45%', onLeave: guardar, onLeaveBack: guardar });
      }
    });
  }

  const detener = () => {
    cancelado = true;
    for (const quitar of limpiezas) quitar();
    mm.revert();
    ctx.revert();
    gsap.ticker.remove(latido);
    lenis.destroy();
  };
  return {
    detener,
    pausar: (valor) => {
      quieto = valor;
      for (const cinta of cintas) cinta.paused(valor);
    },
    irACamino: (indice) => {
      if (caminos) lenis.scrollTo(caminos.start + ((indice + 0.5) / 3) * (caminos.end - caminos.start), { duration: 0.9 });
    },
  };
}
