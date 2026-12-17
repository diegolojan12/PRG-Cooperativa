import { Component, OnInit, inject, signal } from '@angular/core';
import { firstValueFrom } from 'rxjs';
import { leerError } from '../../core/http/api-error';
import { AvisoService } from '../../core/ui/aviso.service';
import { IconComponent } from '../../shared/icon/icon.component';
import { AdministracionApi, EstadoCorreos } from './administracion.api';

/** RNF-14: solo aparece cuando hay correos detenidos o que agotaron sus intentos. */
@Component({
  selector: 'app-correos-sin-entregar',
  imports: [IconComponent],
  template: `
    @if (estado(); as e) {
      @if (e.reenviables || e.atrasados) {
        <section class="s-card s-settings" aria-labelledby="correosTitulo">
          <div class="s-card-heading">
            <div>
              <h2 id="correosTitulo">Correos sin entregar</h2>
              @if (e.reenviables) {
                <p>
                  {{ e.reenviables === 1 ? '1 correo no salió' : e.reenviables + ' correos no salieron' }}:
                  {{ e.causa }}.
                </p>
              }
              @if (e.atrasados) {
                <p>
                  Hay {{ e.atrasados }} en espera más de lo normal. Pide al equipo técnico que compruebe el
                  servicio que los envía.
                </p>
              }
            </div>
            <app-icon name="mail" />
          </div>
          @if (e.reenviables) {
            <button type="button" class="s-primary" [disabled]="ocupado()" (click)="reenviar()">
              {{ ocupado() ? 'Reenviando…' : 'Volver a enviar' }}
            </button>
          }
        </section>
      }
    }
  `,
})
export class CorreosSinEntregarComponent implements OnInit {
  private api = inject(AdministracionApi);
  private avisos = inject(AvisoService);
  readonly estado = signal<EstadoCorreos | null>(null);
  readonly ocupado = signal(false);

  ngOnInit(): void {
    void this.cargar();
  }

  private async cargar(): Promise<void> {
    try {
      this.estado.set(await firstValueFrom(this.api.estadoCorreos()));
    } catch (error) {
      this.avisos.error(leerError(error).mensaje);
    }
  }

  async reenviar(): Promise<void> {
    if (this.ocupado()) return;
    this.ocupado.set(true);
    try {
      const { reenviados } = await firstValueFrom(this.api.reenviarCorreos());
      this.avisos.exito(
        reenviados === 1 ? 'El correo volvió a la cola de envío.' : `${reenviados} correos volvieron a la cola de envío.`,
      );
      await this.cargar();
    } catch (error) {
      this.avisos.error(leerError(error).mensaje);
    } finally {
      this.ocupado.set(false);
    }
  }
}
