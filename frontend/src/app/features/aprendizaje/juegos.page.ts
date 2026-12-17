import { DatePipe } from '@angular/common';
import { Component, OnInit, inject, signal } from '@angular/core';
import { Router, RouterLink } from '@angular/router';
import { firstValueFrom } from 'rxjs';
import { SessionStore } from '../../core/auth/session.store';
import { leerError } from '../../core/http/api-error';
import { IconComponent } from '../../shared/icon/icon.component';
import { ModalComponent } from '../../shared/modal/modal.component';
import { AprendizajeApi, EstadoTrivia, ListaJuegos, TipoJuego } from './aprendizaje.api';
import { devolverFoco, recordarOrigen } from './aprendizaje.util';

/** Portada, ícono y frase de cada tipo de juego. */
export const TIPOS: Record<TipoJuego, { portada: string; icono: string; nombre: string; como: string }> = {
  CLASIFICA: { portada: '/portadas/juego-clasifica.svg', icono: 'capas', nombre: 'Clasifica', como: 'Arrastra cada tarjeta a su canasta.' },
  PAREJAS: { portada: '/portadas/juego-parejas.svg', icono: 'link', nombre: 'Parejas', como: 'Une cada concepto con su significado.' },
  SIMULADOR: { portada: '/portadas/juego-simulador.svg', icono: 'lucide-monedas', nombre: 'Simulador del mes', como: 'Toma decisiones y mira cómo cambia tu dinero.' },
};

/**
 * Juegos: la trivia y los juegos interactivos (Clasifica, Parejas y Simulador del mes).
 * El socio elige qué jugar; el gestor ve todos los juegos, los crea a mano o con IA y los publica.
 */
@Component({
  selector: 'app-juegos-page',
  imports: [DatePipe, RouterLink, IconComponent, ModalComponent],
  template: `
    <div class="s-page-heading">
      <div>
        <span class="s-eyebrow muted">{{ gestion ? 'GESTIONA LA COMUNIDAD' : 'APRENDE JUGANDO' }}</span>
        <h1>Juegos</h1>
        <p>
          {{
            gestion
              ? 'Crea juegos a mano o con un borrador de IA. Solo los publicados los ven los socios.'
              : 'Aprende de finanzas jugando. Cada juego te da puntos la primera vez que lo completas.'
          }}
        </p>
      </div>
      @if (gestion) {
        <div class="s-heading-actions">
          <a class="s-secondary" routerLink="/panel/juegos/trivia"><app-icon name="game" />Banco de trivia</a>
          <button type="button" class="s-primary" id="btnNuevoJuego" (click)="abrirNuevo()"><app-icon name="plus" />Nuevo juego</button>
        </div>
      }
    </div>

    @if (error()) {
      <div class="s-inline-empty" role="alert">
        {{ error() }}
        <button type="button" class="s-secondary" (click)="cargar()">Volver a intentar</button>
      </div>
    }

    @if (gestion) {
      <section class="s-card s-table-card" aria-labelledby="listaJuegos">
        <h2 id="listaJuegos" class="s-card-title">Juegos interactivos</h2>
        <ul class="g-lista j-gestion" [attr.aria-busy]="cargando()">
          @for (j of datos()?.items ?? []; track j.id) {
            <li>
              <span class="j-gestion__icono" aria-hidden="true"><app-icon [name]="tipos[j.tipo].icono" /></span>
              <div>
                <strong>{{ j.titulo }}</strong>
                <small>{{ tipos[j.tipo].nombre }} · {{ j.tema }} · {{ j.partidas }} partida(s) · editado {{ j.actualizadoEn | date: 'dd/MM/yyyy' : '-0500' }}</small>
              </div>
              <span class="j-gestion__estados">
                @if (j.generadoIA && j.estado === 'BORRADOR') {
                  <span class="g-pill" data-tono="alerta"><app-icon name="lucide-estrella" />IA · por revisar</span>
                }
                <span class="g-pill" [attr.data-tono]="j.estado === 'PUBLICADO' ? 'ok' : 'apagado'">{{ estadoTexto[j.estado ?? 'BORRADOR'] }}</span>
              </span>
              <a class="s-secondary" [id]="'juego-' + j.id" [routerLink]="['/panel/juegos', j.id]" (click)="recordarOrigen('juego-' + j.id)" [attr.aria-label]="'Editar ' + j.titulo">
                <app-icon name="edit" />Editar
              </a>
            </li>
          } @empty {
            @if (!cargando()) {
              <li>Todavía no hay juegos. Crea el primero con «Nuevo juego».</li>
            }
          }
        </ul>
      </section>
    } @else {
      <ul class="j-catalogo" [attr.aria-busy]="cargando()">
        <li class="j-tarjeta">
          <div class="j-tarjeta__portada">
            <img src="/portadas/trivia.svg" alt="" width="640" height="360" loading="lazy" />
            <span class="j-tarjeta__tipo"><app-icon name="game" />Trivia</span>
          </div>
          <div class="j-tarjeta__cuerpo">
            <h2><a id="juego-trivia" routerLink="/panel/juegos/trivia" (click)="recordarOrigen('juego-trivia')">Trivia financiera</a></h2>
            <p>10 preguntas, 30 segundos cada una. Mientras más aciertes, más puntos ganas.</p>
            @if (trivia(); as t) {
              <p class="j-tarjeta__estado">
                <app-icon name="clock" />Te quedan {{ t.restantes }} de {{ t.maximo }} partidas hoy · hasta {{ t.puntosMaximos }} pts
              </p>
            }
          </div>
        </li>
        @for (j of datos()?.items ?? []; track j.id) {
          <li class="j-tarjeta">
            <div class="j-tarjeta__portada">
              <img [src]="tipos[j.tipo].portada" alt="" width="640" height="360" loading="lazy" />
              <span class="j-tarjeta__tipo"><app-icon [name]="tipos[j.tipo].icono" />{{ tipos[j.tipo].nombre }}</span>
            </div>
            <div class="j-tarjeta__cuerpo">
              <p class="j-tarjeta__tema">{{ j.tema }}</p>
              <h2><a [id]="'juego-' + j.id" [routerLink]="['/panel/juegos', j.id]" (click)="recordarOrigen('juego-' + j.id)">{{ j.titulo }}</a></h2>
              <p>{{ j.descripcion || tipos[j.tipo].como }}</p>
              @if (j.ganado) {
                <p class="j-tarjeta__estado" data-tono="ok"><app-icon name="check" />Completado · mejor resultado {{ j.mejor }} %</p>
              } @else {
                <p class="j-tarjeta__estado"><app-icon name="gift" />Gana hasta {{ datos()?.puntos }} pts</p>
              }
            </div>
          </li>
        }
      </ul>
    }

    @if (nuevo()) {
      <app-modal idTitulo="nuevoJuegoTitulo" (cerrar)="nuevo.set(false)">
        <h2 id="nuevoJuegoTitulo" tabindex="-1">¿Qué juego quieres crear?</h2>
        <p class="j-nuevo__intro">Después podrás llenarlo a mano o pedir un borrador a la IA.</p>
        <div class="j-nuevo">
          @for (t of tiposLista; track t) {
            <button type="button" class="j-nuevo__opcion" (click)="crear(t)">
              <img [src]="tipos[t].portada" alt="" width="160" height="90" />
              <strong>{{ tipos[t].nombre }}</strong>
              <small>{{ tipos[t].como }}</small>
            </button>
          }
        </div>
      </app-modal>
    }
  `,
})
export class JuegosPage implements OnInit {
  private api = inject(AprendizajeApi);
  private router = inject(Router);
  private session = inject(SessionStore);
  readonly gestion = this.session.interfaz() === 'ADMINISTRACION';
  readonly tipos = TIPOS;
  readonly tiposLista = Object.keys(TIPOS) as TipoJuego[];
  readonly estadoTexto: Record<string, string> = { BORRADOR: 'Borrador', PUBLICADO: 'Publicado', INACTIVO: 'Inactivo' };
  readonly recordarOrigen = recordarOrigen;

  readonly datos = signal<ListaJuegos | null>(null);
  readonly trivia = signal<EstadoTrivia | null>(null);
  readonly cargando = signal(true);
  readonly error = signal('');
  readonly nuevo = signal(false);

  ngOnInit(): void {
    void this.cargar();
  }

  async cargar(): Promise<void> {
    this.cargando.set(true);
    this.error.set('');
    try {
      this.datos.set(await firstValueFrom(this.api.juegos()));
      if (!this.gestion) this.trivia.set(await firstValueFrom(this.api.estadoTrivia()).catch(() => null));
    } catch (e) {
      this.error.set(leerError(e).mensaje);
    } finally {
      this.cargando.set(false);
      setTimeout(devolverFoco);
    }
  }

  abrirNuevo(): void {
    this.nuevo.set(true);
    setTimeout(() => document.getElementById('nuevoJuegoTitulo')?.focus(), 30);
  }
  crear(tipo: TipoJuego): void {
    this.nuevo.set(false);
    void this.router.navigate(['/panel/juegos/nuevo'], { queryParams: { tipo } });
  }
}

