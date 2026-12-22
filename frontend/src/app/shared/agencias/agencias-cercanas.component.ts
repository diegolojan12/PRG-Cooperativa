import { Component, computed, inject, input, signal } from '@angular/core';
import { SessionStore } from '../../core/auth/session.store';
import { IconComponent } from '../icon/icon.component';
import { AGENCIAS, Agencia, distanciaKm } from './agencias';

const VISIBLES = 4;
/** Caracteres mínimos para buscar, como en la banca virtual de la Cooperativa. */
const MIN_BUSQUEDA = 2;
/** Minúsculas y sin tildes: "pinas" encuentra "Piñas" y "gonzanama", "Gonzanamá". */
const normalizar = (texto: string) => texto.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase().trim();
/** iPhone, iPad y Mac abren Apple Maps; el resto, Google Maps. */
const ES_APPLE = typeof navigator !== 'undefined' && /iPhone|iPad|iPod|Macintosh/.test(navigator.userAgent);

/**
 * "Ver agencias cercanas": lista desplegable de agencias, primero las de la provincia de la persona.
 * Opcionalmente las ordena por distancia con la ubicación del dispositivo; la ubicación se usa solo
 * en el navegador y no se envía a SUMA. "Cómo llegar" abre la app de mapas con la ruta.
 */
@Component({
  selector: 'app-agencias-cercanas',
  imports: [IconComponent],
  template: `
    <button
      type="button"
      class="ag-toggle"
      [attr.aria-expanded]="abierto()"
      [attr.aria-controls]="idPanel"
      (click)="abierto.set(!abierto())"
    >
      <app-icon name="lucide-agencia" />
      {{ abierto() ? 'Ocultar agencias' : 'Ver agencias cercanas' }}
    </button>

    <div class="ag-panel" [id]="idPanel" [hidden]="!abierto()">
      <div class="ag-buscar">
        <label [for]="idPanel + '-buscar'">Buscar agencia</label>
        <span class="ag-campo">
          <app-icon name="search" />
          <input
            [id]="idPanel + '-buscar'"
            type="search"
            autocomplete="off"
            placeholder="Nombre, ciudad o provincia"
            [attr.aria-describedby]="idPanel + '-ayuda'"
            [value]="consulta()"
            (input)="buscar($any($event.target).value)"
          />
        </span>
        <small [id]="idPanel + '-ayuda'">Escribe al menos {{ minBusqueda }} letras. Por ejemplo: Quito, Zamora o Piñas.</small>
      </div>

      <div class="ag-cabecera">
        <p class="ag-intro" aria-live="polite">{{ intro() }}</p>
        <button type="button" class="ag-enlace" (click)="cambiarOrden()" [disabled]="buscando()">
          {{ buscando() ? 'Buscando tu ubicación…' : distancias() ? 'Ver primero mi provincia' : 'Ordenar por cercanía' }}
        </button>
      </div>

      @if (filtradas()?.length === 0) {
        <p class="ag-vacio">
          No hay agencias con ese nombre. Prueba con la ciudad o la provincia, o borra la búsqueda para ver todas.
        </p>
      }
      <ul class="ag-lista">
        @for (a of visibles(); track a.nombre) {
          <li class="ag-item">
            <strong>{{ a.nombre }}</strong>
            <span>
              {{ a.direccion }}, {{ a.ciudad }}
              @if (distancias()?.get(a.nombre); as km) {
                · a {{ kilometros(km) }}
              }
            </span>
            <span>Lun. a vie. {{ a.lunesViernes }} · {{ a.finDeSemana }}</span>
            <span class="ag-acciones">
              <a [href]="ruta(a)" target="_blank" rel="noopener">
                Cómo llegar<span class="ag-sr"> a {{ a.nombre }} (se abre en {{ app }})</span>
              </a>
              @if (a.tel) {
                <a [href]="'tel:' + a.tel"><span class="ag-sr">Llamar a {{ a.nombre }}: </span>{{ a.telefono }}</a>
              }
            </span>
          </li>
        }
      </ul>

      @if (!filtradas() && lista().length > visiblesMin) {
        <button type="button" class="ag-enlace" [attr.aria-expanded]="todas()" (click)="todas.set(!todas())">
          {{ todas() ? 'Ver menos' : 'Ver las ' + (lista().length - visiblesMin) + ' agencias restantes' }}
        </button>
      }
    </div>
  `,
  styles: `
    :host {
      display: grid;
      gap: 12px;
      container-type: inline-size;
    }
    .ag-toggle {
      justify-self: start;
      display: inline-flex;
      align-items: center;
      gap: 8px;
      padding: 9px 16px;
      border: 1px solid #c9d5e6;
      border-radius: 999px;
      background: #fff;
      color: #12315f;
      font: inherit;
      font-size: 14px;
      font-weight: 600;
      cursor: pointer;
      transition: background-color 0.15s;
    }
    .ag-toggle:hover {
      background: #eef4fb;
    }
    .ag-toggle app-icon {
      width: 18px;
      height: 18px;
    }
    .ag-panel {
      display: grid;
      gap: 12px;
    }
    .ag-panel[hidden] {
      display: none;
    }
    .ag-buscar {
      display: grid;
      gap: 6px;
    }
    .ag-buscar label {
      font-size: 14px;
      font-weight: 600;
      color: #12315f;
    }
    .ag-buscar small {
      font-size: 12px;
      color: #4d617b;
    }
    .ag-campo {
      position: relative;
      display: block;
      max-width: 420px;
    }
    .ag-campo app-icon {
      position: absolute;
      left: 12px;
      top: 50%;
      width: 18px;
      height: 18px;
      transform: translateY(-50%);
      color: #4d617b;
      pointer-events: none;
    }
    .ag-campo input {
      width: 100%;
      box-sizing: border-box;
      min-height: 44px;
      padding: 10px 12px 10px 38px;
      border: 1px solid #8a9ab0;
      border-radius: 10px;
      background: #fff;
      color: #12315f;
      font: inherit;
      font-size: 14px;
    }
    .ag-campo input::placeholder {
      color: #5d6b80;
    }
    .ag-campo input:focus-visible {
      outline: 3px solid #2b6cb5;
      outline-offset: 2px;
    }
    .ag-vacio {
      margin: 0;
      padding: 12px 14px;
      border: 1px dashed #c9d5e6;
      border-radius: 12px;
      font-size: 13px;
      color: #4d617b;
    }
    .ag-cabecera {
      display: flex;
      flex-wrap: wrap;
      align-items: baseline;
      justify-content: space-between;
      gap: 4px 12px;
    }
    .ag-intro {
      margin: 0;
      font-size: 13px;
      color: #4d617b;
    }
    .ag-enlace {
      justify-self: start;
      padding: 2px 0;
      border: 0;
      background: none;
      color: #2b6cb5;
      font: inherit;
      font-size: 13px;
      font-weight: 600;
      text-decoration: underline;
      text-underline-offset: 3px;
      cursor: pointer;
    }
    .ag-enlace:disabled {
      color: #4d617b;
      cursor: default;
    }
    .ag-lista {
      list-style: none;
      margin: 0;
      padding: 0;
      display: grid;
      gap: 10px;
    }
    .ag-item {
      display: grid;
      gap: 3px;
      padding: 12px 14px;
      border: 1px solid #e1e8f2;
      border-radius: 12px;
      background: #f8fafc;
      font-size: 13px;
      line-height: 1.45;
      color: #4d617b;
    }
    .ag-item strong {
      font-size: 14px;
      font-weight: 600;
      color: #12315f;
    }
    .ag-acciones {
      display: flex;
      flex-wrap: wrap;
      gap: 4px 16px;
      margin-top: 4px;
    }
    .ag-acciones a {
      color: #2b6cb5;
      font-weight: 600;
      text-underline-offset: 3px;
    }
    .ag-sr {
      position: absolute;
      width: 1px;
      height: 1px;
      overflow: hidden;
      clip: rect(0 0 0 0);
      white-space: nowrap;
    }
    @container (min-width: 560px) {
      .ag-lista {
        grid-template-columns: repeat(2, minmax(0, 1fr));
      }
    }
  `,
})
export class AgenciasCercanasComponent {
  /** Id del panel (único si el componente se usa más de una vez en la página). */
  readonly idPanel = 'agencias-' + Math.random().toString(36).slice(2, 8);
  /** Provincia para ordenar; por defecto, la del perfil de la persona. */
  readonly provincia = input<string | null | undefined>(undefined);
  private readonly sesion = inject(SessionStore);
  protected readonly provinciaUsada = computed(() => this.provincia() ?? this.sesion.usuario()?.provincia ?? null);

  protected readonly app = ES_APPLE ? 'Apple Maps' : 'Google Maps';
  protected readonly visiblesMin = VISIBLES;
  protected readonly minBusqueda = MIN_BUSQUEDA;
  protected readonly consulta = signal('');
  protected readonly abierto = signal(false);
  protected readonly todas = signal(false);
  protected readonly buscando = signal(false);
  protected readonly errorUbicacion = signal(false);
  /** Km a cada agencia, solo si la persona compartió su ubicación. */
  protected readonly distancias = signal<Map<string, number> | null>(null);

  private readonly enProvincia = computed(() => AGENCIAS.filter((a) => a.provincia === this.provinciaUsada()));

  protected readonly lista = computed<Agencia[]>(() => {
    const km = this.distancias();
    if (km) return [...AGENCIAS].sort((a, b) => km.get(a.nombre)! - km.get(b.nombre)!);
    const propias = this.enProvincia();
    return [...propias, ...AGENCIAS.filter((a) => !propias.includes(a))];
  });

  /** Coincidencias de la búsqueda (null si aún no hay 2 letras). Conserva el orden actual. */
  protected readonly filtradas = computed<Agencia[] | null>(() => {
    const q = normalizar(this.consulta());
    if (q.length < MIN_BUSQUEDA) return null;
    return this.lista().filter((a) =>
      normalizar(`${a.nombre} ${a.otroNombre ?? ''} ${a.ciudad} ${a.provincia}`).includes(q),
    );
  });

  protected readonly visibles = computed(
    () => this.filtradas() ?? (this.todas() ? this.lista() : this.lista().slice(0, VISIBLES)),
  );

  protected readonly intro = computed(() => {
    const encontradas = this.filtradas();
    if (encontradas) {
      const n = encontradas.length;
      const orden = n > 1 && this.distancias() ? ', de la más cercana a la más lejana' : '';
      return n === 0
        ? 'Ninguna agencia coincide con tu búsqueda.'
        : `${n} ${n === 1 ? 'agencia coincide' : 'agencias coinciden'} con tu búsqueda${orden}.`;
    }
    if (this.distancias()) return 'Ordenadas de la más cercana a la más lejana.';
    const aviso = this.errorUbicacion() ? 'No pudimos usar tu ubicación. ' : '';
    const n = this.enProvincia().length;
    if (n) return aviso + `Primero las de ${this.provinciaUsada()} (${n}).`;
    return aviso + 'La cuenta se abre en cualquiera de estas agencias.';
  });

  protected ruta(a: Agencia): string {
    const destino = `${a.lat},${a.lng}`;
    return ES_APPLE
      ? `https://maps.apple.com/?daddr=${destino}&q=${encodeURIComponent(a.nombre)}`
      : `https://www.google.com/maps/dir/?api=1&destination=${destino}`;
  }

  protected kilometros(km: number): string {
    return (km < 10 ? km.toFixed(1).replace('.', ',') : Math.round(km).toLocaleString('es-EC')) + ' km';
  }

  protected buscar(texto: string): void {
    this.consulta.set(texto);
  }

  protected cambiarOrden(): void {
    if (this.distancias()) this.distancias.set(null);
    else this.usarUbicacion();
  }

  private usarUbicacion(): void {
    if (!navigator.geolocation) {
      this.errorUbicacion.set(true);
      return;
    }
    this.buscando.set(true);
    navigator.geolocation.getCurrentPosition(
      ({ coords }) => {
        const yo = { lat: coords.latitude, lng: coords.longitude };
        this.distancias.set(new Map(AGENCIAS.map((a) => [a.nombre, distanciaKm(yo, a)])));
        this.errorUbicacion.set(false);
        this.buscando.set(false);
      },
      () => {
        this.errorUbicacion.set(true);
        this.buscando.set(false);
      },
      { enableHighAccuracy: false, timeout: 10_000, maximumAge: 600_000 },
    );
  }
}
