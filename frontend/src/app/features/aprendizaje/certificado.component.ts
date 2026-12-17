import { Component, computed, input } from '@angular/core';
import { IconComponent } from '../../shared/icon/icon.component';

/**
 * Vista en pantalla del certificado (RF-22-2): misma composición que el PDF, con los logos de la
 * Cooperativa y de SUMA, y el QR que abre la página pública de verificación.
 */
@Component({
  selector: 'app-certificado',
  imports: [IconComponent],
  template: `
    <article class="g-cert" [attr.aria-label]="'Certificado de ' + nombre()">
      <div class="g-cert__lado">
        <div class="g-cert__coop">
          <img src="/logo-padre-julian-lorente.png" alt="" width="52" height="52" />
          <div>
            <small>Cooperativa de Ahorro y Crédito</small>
            <strong>Padre Julián Lorente</strong>
          </div>
        </div>
        <div>
          <p class="g-cert__suma" aria-label="SUMA">
            <span class="logoIcon" aria-hidden="true"><i></i><i></i><i></i></span>
            <span aria-hidden="true">SUMA<em>.</em></span>
          </p>
          <p class="g-cert__lema">Conectamos para crecer</p>
        </div>
        <div class="g-cert__qr">
          <img [src]="'/api/v1/certificados/' + codigo() + '/qr'" alt="Código QR de verificación del certificado" width="104" height="104" />
          <small>Código</small>
          <strong>{{ codigo() }}</strong>
        </div>
      </div>
      <div class="g-cert__cuerpo">
        <span class="g-cert__sello" aria-hidden="true"><app-icon name="lucide-estrella" /></span>
        <p class="g-cert__tipo">Certificado de aprobación</p>
        <p class="g-cert__texto">Se otorga a</p>
        <p class="g-cert__nombre">{{ nombre() }}</p>
        <p class="g-cert__texto">por aprobar la capacitación de educación financiera</p>
        <p class="g-cert__curso">«{{ capacitacion() }}»</p>
        <dl class="g-cert__datos">
          <div><dt>Puntaje</dt><dd>{{ puntaje() }} / 100</dd></div>
          <div><dt>Fecha</dt><dd>{{ fechaTexto() }}</dd></div>
        </dl>
        <p class="g-cert__pie">Emitido por la Cooperativa de Ahorro y Crédito Padre Julián Lorente a través de SUMA.</p>
      </div>
    </article>
  `,
})
export class CertificadoComponent {
  readonly nombre = input.required<string>();
  readonly capacitacion = input.required<string>();
  readonly codigo = input.required<string>();
  readonly puntaje = input.required<number>();
  readonly fecha = input.required<string>();
  readonly fechaTexto = computed(() =>
    new Date(this.fecha()).toLocaleDateString('es-EC', {
      timeZone: 'America/Guayaquil',
      day: 'numeric',
      month: 'long',
      year: 'numeric',
    }),
  );
}
