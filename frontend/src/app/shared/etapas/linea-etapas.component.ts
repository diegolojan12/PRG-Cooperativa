import { DatePipe } from '@angular/common';
import { Component, input } from '@angular/core';
import { RouterLink } from '@angular/router';
import { IconComponent } from '../icon/icon.component';

/** Una etapa del recorrido: hecha, en curso, pendiente o cerrada sin éxito. */
export interface Etapa {
  titulo: string;
  detalle?: string;
  estado: 'HECHA' | 'EN_CURSO' | 'PENDIENTE' | 'FALLIDA';
  fecha?: string | null;
  /** Ícono en lugar del número (p. ej. un reloj de arena mientras la etapa está en curso). */
  icono?: string;
  /** Acceso a lo que se puede revisar en esta etapa. */
  enlace?: { texto: string; ruta: string };
}

const TEXTO_ESTADO: Record<Etapa['estado'], string> = {
  HECHA: 'completado',
  EN_CURSO: 'en curso',
  PENDIENTE: 'pendiente',
  FALLIDA: 'no completado',
};

/**
 * Línea de tiempo numerada (1, 2, 3): horizontal cuando hay espacio y vertical en pantallas angostas.
 * Tiene estilos propios para usarse igual en el sitio público y dentro del panel.
 */
@Component({
  selector: 'app-linea-etapas',
  imports: [DatePipe, IconComponent, RouterLink],
  host: { '[class.le-fila]': 'horizontal()' },
  template: `
    <ol class="le" [attr.aria-label]="etiqueta()">
      @for (e of etapas(); track $index) {
        <li class="le-paso" [attr.data-estado]="e.estado" [attr.aria-current]="e.estado === 'EN_CURSO' ? 'step' : null">
          <span class="le-punto" aria-hidden="true">
            @switch (e.estado) {
              @case ('HECHA') { ✓ }
              @case ('FALLIDA') { ✕ }
              @default {
                @if (e.icono) {
                  <app-icon [name]="e.icono" />
                } @else {
                  {{ $index + 1 }}
                }
              }
            }
          </span>
          <div class="le-texto">
            <strong>
              <span class="le-sr">Paso {{ $index + 1 }} de {{ etapas().length }}, {{ textoEstado[e.estado] }}: </span>
              {{ e.titulo }}
            </strong>
            @if (e.detalle) {
              <small>{{ e.detalle }}</small>
            }
            @if (e.fecha && e.estado !== 'PENDIENTE') {
              <time [attr.datetime]="e.fecha">{{ e.fecha | date: 'dd/MM/yyyy' : '-0500' }}</time>
            }
            @if (e.enlace; as enlace) {
              <a class="le-enlace" [routerLink]="enlace.ruta">{{ enlace.texto }}</a>
            }
          </div>
        </li>
      }
    </ol>
  `,
  styles: `
    :host {
      display: block;
      container-type: inline-size;
    }
    .le {
      list-style: none;
      margin: 0;
      padding: 0;
      display: grid;
      gap: 0;
    }
    /* Vertical (móvil): número a la izquierda y una línea que baja hasta el siguiente paso. */
    .le-paso {
      position: relative;
      display: grid;
      grid-template-columns: 32px 1fr;
      column-gap: 12px;
      padding-bottom: 18px;
    }
    .le-paso:last-child {
      padding-bottom: 0;
    }
    .le-paso:not(:last-child)::after {
      content: '';
      position: absolute;
      left: 15px;
      top: 34px;
      bottom: 2px;
      width: 2px;
      border-radius: 2px;
      background: #d5dde8;
    }
    .le-paso[data-estado='HECHA']:not(:last-child)::after {
      background: #2f7d62;
    }
    .le-punto {
      position: relative;
      z-index: 1;
      display: grid;
      place-items: center;
      width: 32px;
      height: 32px;
      border-radius: 50%;
      border: 2px solid #8a9ab0;
      background: #fff;
      color: #4d617b;
      font-size: 14px;
      font-weight: 700;
      line-height: 1;
    }
    .le-paso[data-estado='HECHA'] .le-punto {
      background: #2f7d62;
      border-color: #2f7d62;
      color: #fff;
    }
    .le-paso[data-estado='EN_CURSO'] .le-punto {
      background: #12315f;
      border-color: #12315f;
      color: #fff;
      box-shadow: 0 0 0 5px rgba(43, 108, 181, 0.18);
    }
    .le-paso[data-estado='FALLIDA'] .le-punto {
      background: #b3434c;
      border-color: #b3434c;
      color: #fff;
    }
    .le-texto {
      display: grid;
      gap: 2px;
      padding-top: 5px;
      min-width: 0;
    }
    .le-texto strong {
      font-size: 14px;
      font-weight: 600;
      color: #12315f;
      line-height: 1.3;
    }
    .le-paso[data-estado='PENDIENTE'] .le-texto strong {
      font-weight: 500;
      color: #4d617b;
    }
    .le-texto small,
    .le-texto time {
      font-size: 13px;
      line-height: 1.45;
      color: #4d617b;
    }
    .le-texto time {
      font-size: 12px;
      color: #56677d;
    }
    .le-enlace {
      justify-self: start;
      padding: 4px 0;
      font-size: 13px;
      font-weight: 600;
      color: #2b6cb5;
      text-decoration: underline;
      text-underline-offset: 3px;
    }
    .le-sr {
      position: absolute;
      width: 1px;
      height: 1px;
      overflow: hidden;
      clip: rect(0 0 0 0);
      white-space: nowrap;
    }
    .le-punto app-icon {
      width: 16px;
      height: 16px;
    }
    /* Fila forzada (registro): siempre horizontal, aunque el contenedor sea angosto. */
    :host(.le-fila) .le {
      grid-auto-flow: column;
      grid-auto-columns: minmax(0, 1fr);
      column-gap: 10px;
    }
    :host(.le-fila) .le-paso {
      grid-template-columns: 1fr;
      justify-items: start;
      row-gap: 8px;
      padding-bottom: 0;
    }
    :host(.le-fila) .le-paso:not(:last-child)::after {
      left: 40px;
      right: -6px;
      top: 15px;
      bottom: auto;
      width: auto;
      height: 2px;
    }
    :host(.le-fila) .le-texto {
      padding-top: 0;
    }
    :host(.le-fila) .le-texto strong {
      font-size: 13px;
    }
    /* Horizontal cuando el contenedor es ancho: números en fila unidos por una línea, texto debajo. */
    @container (min-width: 520px) {
      .le {
        grid-auto-flow: column;
        grid-auto-columns: minmax(0, 1fr);
        column-gap: 16px;
      }
      .le-paso {
        grid-template-columns: 1fr;
        justify-items: start;
        row-gap: 10px;
        padding-bottom: 0;
      }
      .le-paso:not(:last-child)::after {
        left: 40px;
        right: -12px;
        top: 15px;
        bottom: auto;
        width: auto;
        height: 2px;
      }
      .le-texto {
        padding-top: 0;
      }
    }
  `,
})
export class LineaEtapasComponent {
  readonly etapas = input.required<Etapa[]>();
  readonly etiqueta = input('Etapas');
  /** Siempre en fila, también en pantallas angostas. */
  readonly horizontal = input(false);
  protected readonly textoEstado = TEXTO_ESTADO;
}
