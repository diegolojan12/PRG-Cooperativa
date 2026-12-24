import { Component, computed, input } from '@angular/core';
import { ICONOS_MARCA } from './iconos-marca';

/** Ícono de dos tonos del área administrativa; toma el color del texto. Es decorativo: siempre va con su etiqueta. */
@Component({
  selector: 'app-icono-marca',
  template: `<svg viewBox="0 0 256 256" fill="currentColor" aria-hidden="true">
    <path [attr.d]="trazos()[0]" opacity="0.22" />
    <path [attr.d]="trazos()[1]" />
  </svg>`,
  styles: ':host{display:inline-flex;width:22px;height:22px;flex-shrink:0}svg{width:100%;height:100%}',
})
export class IconoMarcaComponent {
  readonly nombre = input.required<string>();
  protected readonly trazos = computed(() => ICONOS_MARCA[this.nombre()] ?? ICONOS_MARCA['panel']);
}
