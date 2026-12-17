import { Component, inject, input, signal } from '@angular/core';
import { AvisoService } from '../../core/ui/aviso.service';
import { CampoComponent } from '../../shared/campo/campo.component';
import { IconComponent } from '../../shared/icon/icon.component';
import { ModalComponent } from '../../shared/modal/modal.component';
import { PuntosApi } from './puntos.api';
import { EnvioFormulario } from '../../shared/envio-formulario';

/**
 * Ajuste manual de puntos (HU-060 · RF-15-5): suma o resta con un motivo obligatorio. Queda en
 * el historial del socio y en el registro de actividad; el saldo nunca queda negativo.
 */
@Component({
  selector: 'app-ajuste-puntos',
  imports: [CampoComponent, IconComponent, ModalComponent],
  template: `
    <button type="button" class="s-secondary" (click)="abrir()" [attr.aria-label]="'Ajustar puntos de ' + nombre()">
      <app-icon name="points" />Puntos
    </button>
    @if (abierto()) {
      <app-modal [idTitulo]="'ajusteTitulo' + usuarioId()" [ocupado]="envio.ocupado()" (cerrar)="abierto.set(false)">
        <span class="s-feature-icon yellow"><app-icon name="points" /></span>
        <h2 [id]="'ajusteTitulo' + usuarioId()">Ajustar puntos de {{ nombre() }}</h2>
        <p>Usa un número negativo para restar. El socio verá el motivo en su historial.</p>
        <form class="g-form" (submit)="$event.preventDefault(); guardar()" novalidate>
          <app-campo para="ajCantidad" etiqueta="Cantidad" ayuda="Entero entre −10 000 y 10 000, distinto de 0. Ej. 50 o -20" [requerido]="true" [error]="envio.error('cantidad')">
            <input id="ajCantidad" type="number" step="1" min="-10000" max="10000" (input)="cantidad = $any($event.target).value" aria-describedby="ajCantidad-ayuda ajCantidad-error" />
          </app-campo>
          <app-campo para="ajMotivo" etiqueta="Motivo" ayuda="De 10 a 200 caracteres. Ej. Corrección por taller del 5 de diciembre" [requerido]="true" [error]="envio.error('motivo')">
            <textarea id="ajMotivo" rows="2" maxlength="200" (input)="motivo = $any($event.target).value" aria-describedby="ajMotivo-ayuda ajMotivo-error"></textarea>
          </app-campo>
          <div class="s-form-actions">
            <button type="button" class="s-secondary" [disabled]="envio.ocupado()" (click)="abierto.set(false)">Cancelar</button>
            <button type="submit" class="s-primary" [disabled]="envio.ocupado()">{{ envio.ocupado() ? 'Guardando…' : 'Aplicar ajuste' }}</button>
          </div>
        </form>
      </app-modal>
    }
  `,
})
export class AjustePuntosComponent {
  private api = inject(PuntosApi);
  private avisos = inject(AvisoService);
  readonly envio = new EnvioFormulario(this.avisos);
  readonly usuarioId = input.required<number>();
  readonly nombre = input.required<string>();
  readonly abierto = signal(false);
  cantidad = '';
  motivo = '';

  abrir(): void {
    this.envio.limpiar();
    this.cantidad = '';
    this.motivo = '';
    this.abierto.set(true);
  }

  async guardar(): Promise<void> {
    const r = await this.envio.enviar(this.api.ajustarPuntos(this.usuarioId(), Number(this.cantidad), this.motivo.trim()));
    if (r) {
      this.avisos.exito(`Ajuste aplicado. Saldo: ${r.anterior} → ${r.nuevo} pts.`);
      this.abierto.set(false);
    }
  }
}
