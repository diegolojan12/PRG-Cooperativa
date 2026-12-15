import { Component, OnInit, computed, inject, input, signal } from '@angular/core';
import { firstValueFrom } from 'rxjs';
import { leerError } from '../../core/http/api-error';
import { AvisoService } from '../../core/ui/aviso.service';
import { IconComponent } from '../../shared/icon/icon.component';
import { ReferidosApi } from './referidos.api';

let secuencia = 0;

@Component({
  selector: 'app-invitacion',
  imports: [IconComponent],
  styles: `
    :host {
      display: block;
    }
    .inv {
      display: grid;
      grid-template-columns: auto minmax(0, 1fr);
      gap: 22px;
      align-items: center;
    }
    .inv-qr-marco {
      display: grid;
      justify-items: center;
      gap: 10px;
      padding: 16px;
      border-radius: 20px;
      background: linear-gradient(135deg, #fffdf5 0%, #fff4cf 100%);
      border: 1px solid #f0cd59;
    }
    .inv-qr {
      display: block;
      width: 200px;
      height: 200px;
      padding: 8px;
      border-radius: 12px;
      background: #fff;
      image-rendering: pixelated;
    }
    .inv-codigo {
      display: inline-flex;
      align-items: center;
      gap: 6px;
      padding: 5px 12px;
      border-radius: 999px;
      border: 1px solid #ecc94b;
      background: #fff;
      color: #3d4f66;
      font-size: 13px;
      font-weight: 500;
    }
    .inv-codigo strong {
      color: #12315f; /* 13.6:1 sobre blanco */
      font-weight: 650;
      letter-spacing: 0.06em;
    }
    .inv-cuerpo {
      display: grid;
      gap: 14px;
      min-width: 0;
    }
    .inv-canales {
      display: grid;
      grid-template-columns: repeat(auto-fill, minmax(118px, 1fr));
      gap: 10px;
    }
    .inv-canal {
      display: grid;
      justify-items: center;
      gap: 6px;
      padding: 12px 8px;
      min-height: 76px;
      border-radius: 16px;
      border: 1px solid #dfe6f0;
      background: #fff;
      color: #12315f;
      font: inherit;
      font-size: 13px;
      font-weight: 500;
      text-align: center;
      text-decoration: none;
      cursor: pointer;
      transition: transform 0.15s ease, border-color 0.15s ease, box-shadow 0.15s ease;
    }
    .inv-canal:hover {
      transform: translateY(-2px);
      border-color: #ecc94b;
      box-shadow: 0 8px 18px #12315f14;
    }
    .inv-canal:focus-visible {
      outline: 3px solid #2b6cb5;
      outline-offset: 2px;
    }
    .inv-canal__icono {
      display: grid;
      place-items: center;
      width: 36px;
      height: 36px;
      border-radius: 12px;
    }
    .inv-canal__icono app-icon {
      width: 20px;
      height: 20px;
    }
    .inv-canal--copiar {
      background: #fff8df;
      border-color: #ecc94b;
      font-weight: 600;
    }
    .inv-canal--copiar .inv-canal__icono {
      background: #ffc400;
      color: #12315f;
    }
    .inv-canal--whatsapp .inv-canal__icono {
      background: #e3f6ea;
      color: #11703a; /* 5.9:1 sobre #e3f6ea */
    }
    .inv-canal--facebook .inv-canal__icono {
      background: #e7effb;
      color: #1d4f8c;
    }
    .inv-canal--compartir .inv-canal__icono,
    .inv-canal--qr .inv-canal__icono {
      background: #fff4cc;
      color: #8a6400; /* 5.0:1 sobre #fff4cc */
    }
    .inv-enlace label {
      display: block;
      margin-bottom: 6px;
      font-size: 13px;
      font-weight: 600;
    }
    .inv-enlace__fila {
      display: flex;
      gap: 8px;
    }
    .inv-enlace input {
      flex: 1 1 auto;
      min-width: 0;
      width: 100%;
    }
    .inv-enlace__copiar {
      display: inline-flex;
      align-items: center;
      gap: 6px;
      flex: 0 0 auto;
      padding: 0 16px;
      border: 1px solid #12315f;
      border-radius: 10px;
      background: #12315f;
      color: #fff; /* 13.1:1 */
      font: inherit;
      font-size: 14px;
      font-weight: 600;
      cursor: pointer;
    }
    .inv-enlace__copiar:hover {
      background: #2b6cb5;
      border-color: #2b6cb5;
    }
    .inv-enlace__copiar:focus-visible {
      outline: 3px solid #ffc400;
      outline-offset: 2px;
    }
    .inv-enlace__copiar app-icon {
      width: 16px;
      height: 16px;
    }
    /* Versión compacta (inicio): una fila de botones pequeños con icono. */
    :host(.compacta) .inv-canales {
      grid-template-columns: repeat(auto-fill, minmax(78px, 1fr));
      gap: 8px;
    }
    :host(.compacta) .inv-canal {
      min-height: 0;
      padding: 8px 4px;
      border-radius: 13px;
      font-size: 12px;
    }
    :host(.compacta) .inv-canal__icono {
      width: 28px;
      height: 28px;
      border-radius: 9px;
    }
    :host(.compacta) .inv-canal__icono app-icon {
      width: 16px;
      height: 16px;
    }
    @media (max-width: 640px) {
      .inv {
        grid-template-columns: 1fr;
        justify-items: stretch;
      }
      .inv-qr-marco {
        justify-self: center;
      }
    }
    @media (prefers-reduced-motion: reduce) {
      .inv-canal {
        transition: none;
      }
      .inv-canal:hover {
        transform: none;
      }
    }
  `,
  host: { '[class.compacta]': 'compacta()' },
  template: `
    @if (invitacion(); as i) {
      <div [class.inv]="!compacta()">
        @if (!compacta()) {
          <!-- RF-09-2: QR PNG de al menos 256 x 256 px que apunta al enlace oficial. -->
          <div class="inv-qr-marco">
            <img class="inv-qr" [src]="i.qr" width="256" height="256" alt="Código QR de tu invitación a SUMA" />
            <p class="inv-codigo">Tu código <strong>{{ i.codigo }}</strong></p>
          </div>
        }
        <div class="inv-cuerpo">
          <div class="inv-canales" role="group" aria-label="Compartir mi invitación">
            <button type="button" class="inv-canal inv-canal--copiar" (click)="copiar()">
              <span class="inv-canal__icono"><app-icon name="lucide-copiar" /></span>Copiar enlace
            </button>
            <a class="inv-canal inv-canal--whatsapp" [href]="whatsapp()" target="_blank" rel="noopener noreferrer">
              <span class="inv-canal__icono"><app-icon name="lucide-mensaje" /></span>WhatsApp<span class="s-sr-only"> (se abre en otra pestaña)</span>
            </a>
            <a class="inv-canal inv-canal--facebook" [href]="facebook()" target="_blank" rel="noopener noreferrer">
              <span class="inv-canal__icono"><app-icon name="lucide-facebook" /></span>Facebook<span class="s-sr-only"> (se abre en otra pestaña)</span>
            </a>
            <button type="button" class="inv-canal inv-canal--compartir" (click)="compartir()">
              <span class="inv-canal__icono"><app-icon name="lucide-compartir" /></span>Más opciones
            </button>
            <a class="inv-canal inv-canal--qr" [href]="i.qr" download="SUMA-invitacion.png">
              <span class="inv-canal__icono"><app-icon name="download" /></span>Descargar QR
            </a>
          </div>
          <div class="inv-enlace">
            <label [for]="idEnlace">Enlace oficial</label>
            <div class="inv-enlace__fila">
              <input [id]="idEnlace" readonly [value]="i.enlace" />
              <button type="button" class="inv-enlace__copiar" (click)="copiar()">
                <app-icon name="lucide-copiar" />Copiar
              </button>
            </div>
          </div>
        </div>
      </div>
    } @else if (error()) {
      <p role="alert">{{ error() }}</p>
      <button type="button" class="s-secondary" (click)="cargar()">Volver a intentar</button>
    } @else {
      <p role="status">Cargando tu invitación…</p>
    }
  `,
})
/** HU-017 / HU-018: enlace oficial, QR y canales para compartir (RF-09, RF-10). */
export class InvitacionComponent implements OnInit {
  /** Versión corta para el inicio: solo los botones de compartir. */
  readonly compacta = input(false);
  /** Id propio: la invitación puede estar en la página y en el diálogo a la vez. */
  readonly idEnlace = `enlace-oficial-${++secuencia}`;
  private api = inject(ReferidosApi);
  private avisos = inject(AvisoService);
  readonly invitacion = signal<{ codigo: string; enlace: string; qr: string } | null>(null);
  readonly error = signal('');
  readonly whatsapp = computed(() => 'https://wa.me/?text=' + encodeURIComponent(this.mensaje()));
  readonly facebook = computed(
    () =>
      'https://www.facebook.com/sharer/sharer.php?u=' +
      encodeURIComponent(this.invitacion()?.enlace ?? ''),
  );

  ngOnInit(): void {
    void this.cargar();
  }

  async cargar(): Promise<void> {
    this.error.set('');
    try {
      this.invitacion.set(await firstValueFrom(this.api.miCodigo()));
    } catch (error) {
      this.error.set(leerError(error).mensaje);
    }
  }

  private mensaje(): string {
    const enlace = this.invitacion()?.enlace ?? '';
    const invitacion = 'Te invito a sumarte a la comunidad SUMA. ';
    return invitacion.slice(0, Math.max(0, 300 - enlace.length)) + enlace;
  }

  async copiar(): Promise<void> {
    const enlace = this.invitacion()?.enlace;
    if (!enlace) return;
    try {
      await navigator.clipboard.writeText(enlace);
      this.avisos.exito('Enlace copiado.');
    } catch {
      this.avisos.error('Selecciona el enlace oficial y cópialo desde el campo.');
    }
  }

  async compartir(): Promise<void> {
    const enlace = this.invitacion()?.enlace;
    if (!enlace) return;
    if (!navigator.share) return this.copiar();
    try {
      await navigator.share({
        title: 'Invitación a SUMA',
        text: 'Te invito a la comunidad SUMA.',
        url: enlace,
      });
    } catch (error) {
      if (!(error instanceof DOMException && error.name === 'AbortError'))
        this.avisos.error('No se pudo abrir el menú. Puedes copiar el enlace.');
    }
  }
}
