import { Component, OnInit, inject, input, signal } from '@angular/core';
import { RouterLink } from '@angular/router';
import { firstValueFrom } from 'rxjs';
import { leerError } from '../../core/http/api-error';
import { AprendizajeApi } from '../aprendizaje/aprendizaje.api';
import { AuthPreviewComponent } from './auth-preview.component';

/** Verificación pública de certificados de capacitación (RF-22-2) por su código único. */
@Component({
  selector: 'app-verificar-certificado-page',
  imports: [RouterLink, AuthPreviewComponent],
  template: `
    <div class="authLayout">
      <section class="authLado">
        <div class="authCard">
          <h1>Verificar un certificado</h1>
          <p>Escribe el código que aparece al pie del certificado de SUMA.</p>
          <form (submit)="$event.preventDefault(); verificar(codigo.value)" novalidate>
            <div class="campo" [class.error]="!!error()">
              <label for="certCodigo">Código del certificado</label>
              <input #codigo id="certCodigo" maxlength="40" autocomplete="off" placeholder="SUMA-XXXXX-XXXXX" [attr.value]="inicial()" aria-describedby="certAyuda certError" [attr.aria-invalid]="!!error()" />
              <span id="certAyuda" class="ayuda">Formato SUMA-XXXXX-XXXXX.</span>
              @if (error()) {
                <span id="certError" class="msgError" role="alert">{{ error() }}</span>
              }
            </div>
            <div class="accionesPaso">
              <button type="submit" class="btnPrimario btnBtn" [disabled]="ocupado()">{{ ocupado() ? 'Verificando…' : 'Verificar' }}</button>
            </div>
          </form>
          <div aria-live="polite">
            @if (resultado(); as r) {
              @if (r.valido) {
                <p class="nota">
                  <strong>Certificado válido.</strong> {{ r.nombre }} aprobó «{{ r.capacitacion }}» el
                  {{ fecha(r.fecha!) }}.
                </p>
              } @else {
                <p class="nota"><strong>No encontramos ese código.</strong> Revisa que esté bien escrito.</p>
              }
            }
          </div>
          <a routerLink="/">Volver al inicio</a>
        </div>
      </section>
      <aside class="authPanel">
        <h2>Aprender también suma</h2>
        <p>Los socios de SUMA se capacitan en finanzas personales y obtienen certificados verificables.</p>
        <app-auth-preview badgeLabel="Certificado" badgeValue="Código verificable" />
      </aside>
    </div>
  `,
})
export class VerificarCertificadoPage implements OnInit {
  private api = inject(AprendizajeApi);
  readonly c = input<string>('');
  readonly inicial = signal('');
  readonly ocupado = signal(false);
  readonly error = signal('');
  readonly resultado = signal<{ valido: boolean; nombre?: string; capacitacion?: string; fecha?: string } | null>(null);

  ngOnInit(): void {
    if (this.c()) {
      this.inicial.set(this.c());
      void this.verificar(this.c());
    }
  }

  fecha = (iso: string) =>
    new Date(iso).toLocaleDateString('es-EC', { timeZone: 'America/Guayaquil', day: 'numeric', month: 'long', year: 'numeric' });

  async verificar(codigo: string): Promise<void> {
    const limpio = codigo.trim().toUpperCase();
    this.resultado.set(null);
    if (!/^SUMA-[A-Z0-9]{5}-[A-Z0-9]{5}$/.test(limpio)) {
      this.error.set('El código tiene el formato SUMA-XXXXX-XXXXX.');
      return;
    }
    this.error.set('');
    this.ocupado.set(true);
    try {
      this.resultado.set(await firstValueFrom(this.api.verificarCertificado(limpio)));
    } catch (e) {
      this.error.set(leerError(e).mensaje);
    } finally {
      this.ocupado.set(false);
    }
  }
}
