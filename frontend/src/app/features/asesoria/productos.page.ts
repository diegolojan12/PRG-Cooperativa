import { DatePipe, LowerCasePipe } from '@angular/common';
import { Component, OnInit, inject, signal } from '@angular/core';
import { firstValueFrom } from 'rxjs';
import { leerError } from '../../core/http/api-error';
import { AvisoService } from '../../core/ui/aviso.service';
import { CampoComponent } from '../../shared/campo/campo.component';
import { IconComponent } from '../../shared/icon/icon.component';
import { ModalComponent } from '../../shared/modal/modal.component';
import { AsesoriaApi, Producto, Solicitud } from './asesoria.api';
import { EnvioFormulario } from '../../shared/envio-formulario';

const TIPOS: Record<string, string> = { AHORRO: 'Ahorro', INVERSION: 'Inversión', CREDITO: 'Crédito' };

/**
 * Productos para ti (HU-065): el socio conoce los productos de la Cooperativa y pide que un
 * asesor lo contacte por el canal y horario que prefiera. SUMA no aprueba ni precalifica.
 */
@Component({
  selector: 'app-productos-page',
  imports: [DatePipe, LowerCasePipe, CampoComponent, IconComponent, ModalComponent],
  template: `
    <div class="s-page-heading">
      <div>
        <span class="s-eyebrow muted">TU COOPERATIVA</span>
        <h1>Productos para ti</h1>
        <p>¿Te interesa alguno? Pide que un asesor te contacte. Sin trámites en línea ni compromiso.</p>
      </div>
    </div>

    @if (error()) {
      <div class="s-inline-empty" role="alert">
        {{ error() }}
        <button type="button" class="s-secondary" (click)="cargar()">Volver a intentar</button>
      </div>
    }

    @if (preferente()) {
      <p class="g-aviso g-seccion" role="status">
        <app-icon name="lucide-medalla" />Tienes <strong>atención preferente</strong>: por tu participación en SUMA, un asesor te contactará primero.
      </p>
    }

    <div class="g-grid g-seccion" [attr.aria-busy]="cargando()">
      @for (p of productos(); track p.clave) {
        <article class="g-card">
          <span class="s-feature-icon yellow"><app-icon [name]="p.icono" /></span>
          <span class="g-pill" data-tono="marca">{{ tipos[p.tipo] }}</span>
          <h2>{{ p.nombre }}</h2>
          <p>{{ p.resumen }}</p>
          <details>
            <summary class="s-text-link">Condiciones</summary>
            <p>{{ p.condiciones }}</p>
          </details>
          <div class="g-acciones">
            @if (abierta(p.clave); as s) {
              <span class="g-pill" data-tono="ok"><app-icon name="check" />Solicitud {{ estados()[s.estado] | lowercase }}</span>
            } @else {
              <button type="button" class="s-primary" (click)="abrir(p)"><app-icon name="lucide-telefono" />Quiero que me contacten</button>
            }
          </div>
        </article>
      }
    </div>

    <section class="s-card g-seccion" aria-labelledby="misSolTitulo">
      <h2 id="misSolTitulo">Mis solicitudes</h2>
      <ul class="g-lista">
        @for (s of solicitudes(); track s.id) {
          <li>
            <div>
              <strong>{{ nombre(s.producto) }}</strong>
              <small>{{ canales()[s.canal] }} · {{ horarios()[s.horario] }} · {{ s.creadoEn | date: 'dd/MM/yyyy' : '-0500' }}</small>
            </div>
            <span class="g-pill" [attr.data-tono]="tono(s.estado)">{{ estados()[s.estado] }}</span>
          </li>
        } @empty {
          <li>Aún no has pedido que te contacten.</li>
        }
      </ul>
    </section>

    @if (elegido(); as p) {
      <app-modal [ocupado]="envio.ocupado()" (cerrar)="elegido.set(null)">
        <span class="s-feature-icon yellow"><app-icon [name]="p.icono" /></span>
        <h2 id="dialogTitle">{{ p.nombre }}</h2>
        <p>Un asesor de la Cooperativa te contactará con tus datos de perfil.</p>
        <form class="g-form" (submit)="$event.preventDefault(); enviar(p)" novalidate>
          <app-campo para="solCanal" etiqueta="¿Cómo te contactamos?" ayuda="Usaremos el correo y celular de tu perfil." [requerido]="true" [error]="envio.error('canal')">
            <select id="solCanal" (change)="canal = $any($event.target).value" aria-describedby="solCanal-ayuda solCanal-error">
              @for (c of claves(canales()); track c) {
                <option [value]="c" [selected]="canal === c">{{ canales()[c] }}</option>
              }
            </select>
          </app-campo>
          <app-campo para="solHorario" etiqueta="¿Cuándo?" ayuda="Lunes a viernes." [requerido]="true" [error]="envio.error('horario')">
            <select id="solHorario" (change)="horario = $any($event.target).value" aria-describedby="solHorario-ayuda solHorario-error">
              @for (h of claves(horarios()); track h) {
                <option [value]="h" [selected]="horario === h">{{ horarios()[h] }}</option>
              }
            </select>
          </app-campo>
          <app-campo para="solMensaje" etiqueta="Mensaje" ayuda="Cuéntanos qué necesitas. Hasta 300 caracteres." [opcional]="true" [error]="envio.error('mensaje')">
            <textarea id="solMensaje" rows="3" maxlength="300" (input)="mensaje = $any($event.target).value" aria-describedby="solMensaje-ayuda solMensaje-error"></textarea>
          </app-campo>
          <label class="g-check">
            <input type="checkbox" [checked]="consentimiento" (change)="consentimiento = $any($event.target).checked" aria-describedby="solConsent-error" />
            <span>Autorizo a la Cooperativa a contactarme para darme información de este producto. Puedo retirar mi autorización cuando quiera.</span>
          </label>
          @if (envio.error('consentimiento'); as m) {
            <small class="s-error" id="solConsent-error">{{ m }}</small>
          }
          <div class="s-form-actions">
            <button type="button" class="s-secondary" [disabled]="envio.ocupado()" (click)="elegido.set(null)">Cancelar</button>
            <button type="submit" class="s-primary" [disabled]="envio.ocupado()">{{ envio.ocupado() ? 'Enviando…' : 'Enviar solicitud' }}</button>
          </div>
        </form>
      </app-modal>
    }
  `,
})
export class ProductosPage implements OnInit {
  private api = inject(AsesoriaApi);
  readonly envio = new EnvioFormulario(inject(AvisoService));
  readonly tipos = TIPOS;

  readonly productos = signal<Producto[]>([]);
  readonly solicitudes = signal<Solicitud[]>([]);
  readonly canales = signal<Record<string, string>>({});
  readonly horarios = signal<Record<string, string>>({});
  readonly estados = signal<Record<string, string>>({});
  readonly preferente = signal(false);
  readonly cargando = signal(true);
  readonly error = signal('');
  readonly elegido = signal<Producto | null>(null);
  canal = 'WHATSAPP';
  horario = 'CUALQUIERA';
  mensaje = '';
  consentimiento = false;

  ngOnInit(): void {
    void this.cargar();
  }

  claves = (o: Record<string, string>) => Object.keys(o);
  nombre = (clave: string) => this.productos().find((p) => p.clave === clave)?.nombre ?? clave;
  abierta = (clave: string) =>
    this.solicitudes().find((s) => s.producto === clave && ['NUEVA', 'CONTACTADA', 'EN_TRAMITE'].includes(s.estado)) ?? null;
  tono = (estado: string) =>
    ({ NUEVA: 'marca', CONTACTADA: 'alerta', EN_TRAMITE: 'alerta', CERRADA: 'ok' })[estado] ?? 'apagado';

  async cargar(): Promise<void> {
    this.cargando.set(true);
    this.error.set('');
    try {
      const r = await firstValueFrom(this.api.productos());
      this.productos.set(r.productos);
      this.solicitudes.set(r.solicitudes);
      this.canales.set(r.canales);
      this.horarios.set(r.horarios);
      this.estados.set(r.estados);
      this.preferente.set(r.atencionPreferente);
    } catch (e) {
      this.error.set(leerError(e).mensaje);
    } finally {
      this.cargando.set(false);
    }
  }

  abrir(p: Producto): void {
    this.envio.limpiar();
    this.mensaje = '';
    this.consentimiento = false;
    this.elegido.set(p);
  }

  async enviar(p: Producto): Promise<void> {
    const ok = await this.envio.enviar(
      this.api.solicitarContacto({
        producto: p.clave,
        canal: this.canal,
        horario: this.horario,
        mensaje: this.mensaje.trim(),
        consentimiento: this.consentimiento,
      }),
      'Listo. Un asesor te contactará pronto.',
    );
    if (ok) {
      this.elegido.set(null);
      void this.cargar();
    }
  }
}
