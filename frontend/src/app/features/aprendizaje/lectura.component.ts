import { Component, computed, input } from '@angular/core';

type Bloque = { tipo: 'p' | 'h'; texto: string } | { tipo: 'ul'; items: string[] };

/**
 * Lectura de una lección en texto plano: línea en blanco separa párrafos, «## » marca un
 * subtítulo y «- » una viñeta. No interpreta HTML (el contenido se muestra como texto).
 */
@Component({
  selector: 'app-lectura',
  template: `
    <div class="a-lectura">
      @for (b of bloques(); track $index) {
        @switch (b.tipo) {
          @case ('h') {
            <h3>{{ $any(b).texto }}</h3>
          }
          @case ('ul') {
            <ul>
              @for (i of $any(b).items; track $index) {
                <li>{{ i }}</li>
              }
            </ul>
          }
          @default {
            <p>{{ $any(b).texto }}</p>
          }
        }
      }
    </div>
  `,
})
export class LecturaComponent {
  readonly texto = input.required<string>();
  readonly bloques = computed<Bloque[]>(() => {
    const salida: Bloque[] = [];
    for (const parrafo of this.texto().split(/\n\s*\n/)) {
      const lineas = parrafo.split('\n').map((l) => l.trim()).filter(Boolean);
      let lista: string[] | null = null;
      let texto: string[] = [];
      const cerrarTexto = () => {
        if (texto.length) salida.push({ tipo: 'p', texto: texto.join(' ') });
        texto = [];
      };
      for (const l of lineas) {
        if (l.startsWith('## ')) {
          cerrarTexto();
          lista = null;
          salida.push({ tipo: 'h', texto: l.slice(3) });
        } else if (l.startsWith('- ')) {
          cerrarTexto();
          if (!lista) salida.push({ tipo: 'ul', items: (lista = []) });
          lista.push(l.slice(2));
        } else {
          lista = null;
          texto.push(l);
        }
      }
      cerrarTexto();
    }
    return salida;
  });
}
