import { Component, DestroyRef, OnInit, inject, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { ActivatedRoute, RouterLink } from '@angular/router';
import { firstValueFrom } from 'rxjs';
import { leerError } from '../../core/http/api-error';
import { AvisoService } from '../../core/ui/aviso.service';
import { IconComponent } from '../../shared/icon/icon.component';
import { JuegoClasificaComponent } from './juego-clasifica.component';
import { JuegoParejasComponent } from './juego-parejas.component';
import { JuegoSimuladorComponent } from './juego-simulador.component';
import { TIPOS } from './juegos.page';
import { AprendizajeApi, ContenidoClasifica, ContenidoParejas, ContenidoSimulador, Efecto, Juego } from './aprendizaje.api';

/** Pantalla de juego del socio: muestra el juego según su tipo y, al terminar, el resultado y los puntos. */
@Component({
  selector: 'app-juego-page',
  imports: [RouterLink, IconComponent, JuegoClasificaComponent, JuegoParejasComponent, JuegoSimuladorComponent],
  template: `
    <a class="a-volver" routerLink="/panel/juegos"><app-icon name="lucide-volver" />Juegos</a>

    @if (error()) {
      <div class="s-inline-empty" role="alert">{{ error() }}</div>
    }

    @if (juego(); as j) {
      <div class="s-page-heading j-cabeza">
        <div>
          <span class="s-eyebrow muted">{{ tipos[j.tipo].nombre.toUpperCase() }} · {{ j.tema.toUpperCase() }}</span>
          <h1>{{ j.titulo }}</h1>
          <p>{{ j.descripcion || tipos[j.tipo].como }}</p>
        </div>
      </div>

      @if (resultado(); as r) {
        <section class="g-card g-resultado j-resultado" aria-labelledby="resTitulo">
          <span class="s-feature-icon yellow"><app-icon name="lucide-medalla" /></span>
          <h2 id="resTitulo" tabindex="-1">{{ mensaje(r.aciertos, r.total) }}</h2>
          <span class="g-numero">{{ r.aciertos }}/{{ r.total }}</span>
          <p>{{ etiqueta(j) }}</p>
          @if (r.medidores; as m) {
            <p class="j-resultado__mes">
              {{ simulador(j).personaje }} terminó el mes con <strong>USD {{ m.dinero }}</strong> disponibles, <strong>USD {{ m.ahorro }}</strong> ahorrados
              y <strong>USD {{ m.deuda }}</strong> de deuda.
            </p>
          }
          <p class="j-resultado__puntos">
            @if (r.puntos > 0) {
              <app-icon name="gift" />Ganaste <strong>{{ r.puntos }} pts</strong>
            } @else if (r.yaGanado) {
              Ya ganaste los puntos de este juego. ¡Jugar de nuevo igual te ayuda a practicar!
            } @else {
              Esta vez no sumaste puntos. ¡Inténtalo otra vez!
            }
          </p>
          <div class="g-acciones">
            <button type="button" class="s-secondary" (click)="reiniciar()">Jugar otra vez</button>
            <a class="s-primary" routerLink="/panel/juegos">Ver más juegos</a>
          </div>
        </section>
      } @else {
        <section class="g-card j-juego" [attr.aria-busy]="enviando()">
          @switch (j.tipo) {
            @case ('CLASIFICA') {
              <app-juego-clasifica [contenido]="clasifica(j)" (terminar)="enviar($event.respuestas)" />
            }
            @case ('PAREJAS') {
              <app-juego-parejas [contenido]="parejas(j)" (terminar)="enviar([], $event.intentos)" />
            }
            @case ('SIMULADOR') {
              <app-juego-simulador [contenido]="simulador(j)" (terminar)="enviar($event.respuestas, undefined, $event.medidores)" />
            }
          }
        </section>
        @if (!j.ganado && j.puntos) {
          <p class="g-aviso"><app-icon name="gift" />Gana hasta {{ j.puntos }} pts la primera vez que lo completes.</p>
        }
      }
    }
  `,
})
export class JuegoPage implements OnInit {
  private api = inject(AprendizajeApi);
  private ruta = inject(ActivatedRoute);
  private avisos = inject(AvisoService);
  private destruir = inject(DestroyRef);
  readonly tipos = TIPOS;
  readonly juego = signal<(Juego & { ganado: boolean }) | null>(null);
  readonly resultado = signal<{ aciertos: number; total: number; puntos: number; yaGanado: boolean; medidores?: Efecto } | null>(null);
  readonly enviando = signal(false);
  readonly error = signal('');

  clasifica = (j: Juego) => j.contenido as ContenidoClasifica;
  parejas = (j: Juego) => j.contenido as ContenidoParejas;
  simulador = (j: Juego) => j.contenido as ContenidoSimulador;

  /** Atrás/Adelante entre dos juegos reutiliza esta pantalla: se recarga cuando cambia el id. */
  ngOnInit(): void {
    this.ruta.paramMap.pipe(takeUntilDestroyed(this.destruir)).subscribe((p) => void this.cargar(Number(p.get('id'))));
  }

  private async cargar(id: number): Promise<void> {
    this.juego.set(null);
    this.resultado.set(null);
    this.error.set('');
    try {
      this.juego.set(await firstValueFrom(this.api.juego(id)));
    } catch (e) {
      this.error.set(leerError(e).mensaje);
    }
  }

  async enviar(respuestas: number[], intentos?: number, medidores?: Efecto): Promise<void> {
    const j = this.juego();
    if (!j || this.enviando()) return;
    this.enviando.set(true);
    try {
      const r = await firstValueFrom(this.api.jugarJuego(j.id, respuestas, intentos));
      this.resultado.set({ ...r, medidores });
      if (r.puntos > 0) this.juego.set({ ...j, ganado: true });
      setTimeout(() => document.getElementById('resTitulo')?.focus());
    } catch (e) {
      this.avisos.error(leerError(e).mensaje);
    } finally {
      this.enviando.set(false);
    }
  }

  mensaje(aciertos: number, total: number): string {
    const p = aciertos / total;
    return p === 1 ? '¡Perfecto!' : p >= 0.7 ? '¡Muy bien!' : p >= 0.4 ? '¡Buen intento!' : 'Sigue practicando';
  }
  etiqueta(j: Juego): string {
    return { CLASIFICA: 'tarjetas en su canasta correcta', PAREJAS: 'puntaje por parejas (los intentos fallidos restan)', SIMULADOR: 'decisiones recomendadas' }[j.tipo];
  }

  reiniciar(): void {
    const j = this.juego();
    this.resultado.set(null);
    // Recrea el juego para barajar de nuevo.
    this.juego.set(null);
    setTimeout(() => {
      this.juego.set(j);
      setTimeout(() => document.querySelector<HTMLElement>('.j-juego button:not(:disabled)')?.focus());
    });
  }
}
