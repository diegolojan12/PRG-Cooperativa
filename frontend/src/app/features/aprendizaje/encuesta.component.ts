import { Component, computed, inject, input, output, signal } from '@angular/core';
import { AvisoService } from '../../core/ui/aviso.service';
import { IconComponent } from '../../shared/icon/icon.component';
import { AprendizajeApi } from './aprendizaje.api';
import { EnvioFormulario } from '../../shared/envio-formulario';

/**
 * Encuesta de satisfacción (HU-061 · RF-26): 3 preguntas de 1 a 5 estrellas y un comentario
 * opcional. Las estrellas son grupos de radio, operables con flechas del teclado.
 * Con [pasos]="true" muestra una pregunta por pantalla y lleva el foco a cada una.
 */
@Component({
  selector: 'app-encuesta',
  imports: [IconComponent],
  template: `
    <form class="g-form" (submit)="$event.preventDefault(); avanzar()" [attr.aria-labelledby]="id() + '-titulo'">
      @if (pasos()) {
        <p class="a-paso-encuesta" [id]="id() + '-titulo'">
          {{ paso() < preguntas().length ? 'Pregunta ' + (paso() + 1) + ' de ' + preguntas().length : 'Último paso' }}
        </p>
        <div class="a-puntos" aria-hidden="true">
          @for (p of pasosTotales(); track $index; let i = $index) {
            <span [attr.data-on]="i <= paso()"></span>
          }
        </div>
      } @else {
        <h3 [id]="id() + '-titulo'">¿Qué te pareció?</h3>
      }
      @for (p of preguntas(); track $index; let i = $index) {
        @if (!pasos() || paso() === i) {
          <fieldset class="g-estrellas" [id]="id() + '-f' + i" tabindex="-1" [attr.aria-describedby]="faltaEn() === i ? id() + '-falta' : null">
            <legend>{{ p }}</legend>
            @for (n of [1, 2, 3, 4, 5]; track n) {
              <label [attr.data-on]="(valores()[i] ?? 0) >= n">
                <input type="radio" [name]="id() + '-p' + i" [value]="n" [checked]="valores()[i] === n" (change)="elegir(i, n)" [attr.aria-label]="n + (n === 1 ? ' estrella' : ' estrellas')" />
                <app-icon name="lucide-estrella" />
              </label>
            }
            @if (valores()[i]) {
              <span class="a-estrellas-texto">{{ etiquetas[valores()[i] - 1] }}</span>
            }
          </fieldset>
        }
      }
      @if (!pasos() || paso() === preguntas().length) {
        <div class="s-field">
          <label [for]="id() + '-comentario'">Comentario <span class="s-muted">(opcional)</span></label>
          <textarea [id]="id() + '-comentario'" rows="3" maxlength="300" [value]="comentario" (input)="comentario = $any($event.target).value" [attr.aria-describedby]="id() + '-ayuda'"></textarea>
          <small class="s-help" [id]="id() + '-ayuda'">Hasta 300 caracteres. Tu opinión es anónima para otros socios.</small>
        </div>
      }
      @if (envio.mensaje(); as m) {
        <small class="s-error" [id]="id() + '-falta'" role="alert">{{ m }}</small>
      }
      <div class="s-form-actions">
        @if (pasos() && paso() > 0) {
          <button type="button" class="s-secondary" (click)="ir(paso() - 1)">Anterior</button>
        }
        <button type="submit" class="s-primary" [disabled]="envio.ocupado()">
          {{ envio.ocupado() ? 'Enviando…' : pasos() && paso() < preguntas().length ? 'Siguiente' : 'Enviar opinión' }}
        </button>
      </div>
    </form>
  `,
})
export class EncuestaComponent {
  private api = inject(AprendizajeApi);
  readonly envio = new EnvioFormulario(inject(AvisoService));
  readonly actividad = input.required<'CAPACITACION' | 'TALLER'>();
  readonly actividadId = input.required<number>();
  readonly preguntas = input.required<string[]>();
  readonly id = input('encuesta');
  readonly pasos = input(false);
  readonly enviada = output<void>();
  readonly valores = signal<number[]>([]);
  readonly paso = signal(0);
  readonly faltaEn = signal(-1);
  readonly pasosTotales = computed(() => [...this.preguntas(), 'comentario']);
  readonly etiquetas = ['Muy malo', 'Malo', 'Regular', 'Bueno', 'Excelente'];
  comentario = '';

  elegir(i: number, n: number): void {
    this.valores.update((v) => {
      const copia = [...v];
      copia[i] = n;
      return copia;
    });
    if (this.faltaEn() === i) {
      this.faltaEn.set(-1);
      this.envio.mensaje.set('');
    }
  }

  ir(paso: number): void {
    this.envio.mensaje.set('');
    this.faltaEn.set(-1);
    this.paso.set(paso);
    setTimeout(() => document.getElementById(paso < this.preguntas().length ? this.id() + '-f' + paso : this.id() + '-comentario')?.focus());
  }

  avanzar(): void {
    if (this.pasos() && this.paso() < this.preguntas().length) {
      if (!this.valores()[this.paso()]) {
        this.faltaEn.set(this.paso());
        this.envio.mensaje.set('Elige de 1 a 5 estrellas para continuar.');
        return;
      }
      this.ir(this.paso() + 1);
      return;
    }
    void this.enviar();
  }

  async enviar(): Promise<void> {
    const r = this.valores();
    const falta = this.preguntas().findIndex((_, i) => !r[i]);
    if (falta >= 0) {
      this.faltaEn.set(falta);
      this.envio.mensaje.set('Elige de 1 a 5 estrellas en cada pregunta.');
      if (this.pasos()) this.paso.set(falta);
      setTimeout(() => document.getElementById(this.id() + '-f' + falta)?.focus());
      return;
    }
    if (await this.envio.enviar(this.api.valorar(this.actividad(), this.actividadId(), r, this.comentario.trim()), '¡Gracias por tu opinión!'))
      this.enviada.emit();
  }
}
