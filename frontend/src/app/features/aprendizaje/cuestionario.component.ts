import { Component, input, output, signal } from '@angular/core';
import { PreguntaCurso } from './aprendizaje.api';

/**
 * Formulario de evaluación (módulo o prueba final). Cada pregunta es un fieldset con su
 * leyenda; si falta alguna, el mensaje lo dice y el foco va a la primera sin responder.
 */
@Component({
  selector: 'app-cuestionario',
  template: `
    <form class="a-cuestionario" (submit)="$event.preventDefault(); enviar()" novalidate>
      @for (p of preguntas(); track p.id; let i = $index) {
        <fieldset class="g-opciones a-pregunta" [id]="'preg-' + p.id" tabindex="-1" [attr.aria-describedby]="falta(p) ? 'falta-' + p.id : null">
          <legend><span class="a-pregunta__num">Pregunta {{ i + 1 }} de {{ preguntas().length }}</span>{{ p.enunciado }}</legend>
          @switch (p.tipo) {
            @case ('ABIERTA') {
              <label class="a-ayuda" [for]="'abierta-' + p.id">Tu respuesta (no suma ni resta al puntaje)</label>
              <textarea [id]="'abierta-' + p.id" rows="3" maxlength="1000" (input)="responder(p, $any($event.target).value)"></textarea>
            }
            @case ('MULTIPLE') {
              <p class="a-ayuda">Marca todas las que correspondan.</p>
              @for (o of p.opciones; track $index; let j = $index) {
                <label class="g-opcion">
                  <input type="checkbox" [checked]="marcada(p, j)" (change)="alternar(p, j)" />{{ o }}
                </label>
              }
            }
            @default {
              @for (o of p.opciones; track $index; let j = $index) {
                <label class="g-opcion">
                  <input type="radio" [name]="'p' + p.id" [checked]="respuestas()[p.id] === j" (change)="responder(p, j)" />{{ o }}
                </label>
              }
            }
          }
          @if (falta(p)) {
            <small class="s-error" [id]="'falta-' + p.id">Responde esta pregunta.</small>
          }
        </fieldset>
      }
      @if (mensaje()) {
        <p class="s-error" role="alert">{{ mensaje() }}</p>
      }
      <div class="a-acciones">
        <button type="submit" class="s-primary" [disabled]="ocupado()">{{ ocupado() ? 'Calificando…' : textoEnviar() }}</button>
      </div>
    </form>
  `,
})
export class CuestionarioComponent {
  readonly preguntas = input.required<PreguntaCurso[]>();
  readonly ocupado = input(false);
  readonly textoEnviar = input('Enviar respuestas');
  readonly enviado = output<Record<number, unknown>>();
  readonly respuestas = signal<Record<number, unknown>>({});
  readonly revisar = signal(false);
  readonly mensaje = signal('');

  marcada = (p: PreguntaCurso, j: number) => ((this.respuestas()[p.id] as number[] | undefined) ?? []).includes(j);
  falta = (p: PreguntaCurso) => this.revisar() && this.sinResponder(p);
  private sinResponder = (p: PreguntaCurso) => {
    if (p.tipo === 'ABIERTA') return false;
    const r = this.respuestas()[p.id];
    return r === undefined || (Array.isArray(r) && !r.length);
  };

  responder(p: PreguntaCurso, valor: unknown): void {
    this.respuestas.update((r) => ({ ...r, [p.id]: valor }));
  }
  alternar(p: PreguntaCurso, j: number): void {
    const actual = (this.respuestas()[p.id] as number[] | undefined) ?? [];
    this.responder(p, actual.includes(j) ? actual.filter((x) => x !== j) : [...actual, j]);
  }

  enviar(): void {
    const pendientes = this.preguntas().filter(this.sinResponder);
    this.revisar.set(pendientes.length > 0);
    if (pendientes.length) {
      this.mensaje.set(pendientes.length === 1 ? 'Te falta responder 1 pregunta.' : `Te falta responder ${pendientes.length} preguntas.`);
      setTimeout(() => document.getElementById('preg-' + pendientes[0].id)?.focus());
      return;
    }
    this.mensaje.set('');
    this.enviado.emit(this.respuestas());
  }
}
