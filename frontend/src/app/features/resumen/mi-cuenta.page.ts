import { DatePipe } from '@angular/common';
import { RouterLink } from '@angular/router';
import { Component, OnInit, computed, inject, signal } from '@angular/core';
import { firstValueFrom } from 'rxjs';
import { AuthApi } from '../../core/auth/auth.api';
import { SessionStore } from '../../core/auth/session.store';
import { leerError } from '../../core/http/api-error';
import { CuentaVinculada, ResultadoReconocer } from '../../core/models/domain';
import { AvisoService } from '../../core/ui/aviso.service';
import { enfocarAlAparecer } from '../../core/ui/foco-navegacion';
import { AgenciasCercanasComponent } from '../../shared/agencias/agencias-cercanas.component';
import { CampoComponent } from '../../shared/campo/campo.component';
import { cedulaValida } from '../../shared/validacion';
import { InvitacionComponent } from '../referidos/invitacion.component';

/**
 * Mi cuenta de la Cooperativa. La cuenta de ahorro se abre en persona, en una agencia, y la
 * Cooperativa no comparte números de cuenta: SUMA la reconoce por la cédula, varias veces al día.
 * HU-017: con la cuenta verificada aparece el enlace y el QR para invitar.
 */
@Component({
  selector: 'app-mi-cuenta-page',
  imports: [DatePipe, RouterLink, CampoComponent, InvitacionComponent, AgenciasCercanasComponent],
  template: `
    <div class="s-page-heading">
      <div>
        <h1>Mi cuenta de la Cooperativa</h1>
        <p>La cuenta de ahorro se abre en persona, en una agencia de la Cooperativa.</p>
      </div>
    </div>
    <section class="s-card s-settings mc-estado" aria-labelledby="estadoCuentaTitulo">
      @if (verificada()) {
        <h2 id="estadoCuentaTitulo" tabindex="-1">Tu cuenta está verificada</h2>
        <p>
          La Cooperativa confirma una cuenta de ahorro activa con tu cédula. Ya puedes invitar a tus
          conocidos y canjear tus puntos.
        </p>
        @if (cuenta(); as c) {
          <p>
            Número de cuenta <strong>{{ c.numero }}</strong>
          </p>
        }
      } @else {
        <h2 id="estadoCuentaTitulo" tabindex="-1">
          {{ cedula() ? 'Aún no encontramos tu cuenta' : 'Registra tu cédula' }}
        </h2>
        @if (cedula() && !corrigiendo()) {
          <p>
            Consultamos a la Cooperativa con tu cédula <strong>{{ cedula() }}</strong>&ngsp;
            <button type="button" class="s-text-link" (click)="corrigiendo.set(true)">Corregir</button>
          </p>
        } @else {
          <p>Con ella la Cooperativa nos confirma si ya tienes una cuenta de ahorro activa.</p>
          <form class="mc-cedula" (submit)="$event.preventDefault(); guardarCedula(numero.value)" novalidate>
            <app-campo para="miCedula" etiqueta="Cédula" [requerido]="true"
              ayuda="10 dígitos, sin guion. Se guarda cifrada." [error]="errorCedula()">
              <input #numero id="miCedula" inputmode="numeric" maxlength="10" autocomplete="off"
                aria-describedby="miCedula-ayuda miCedula-error" [attr.aria-invalid]="!!errorCedula()" />
            </app-campo>
            <div class="mc-consulta">
              <button type="submit" class="s-primary" [disabled]="ocupado()">Guardar cédula</button>
              @if (corrigiendo()) {
                <button type="button" class="s-secondary" (click)="corrigiendo.set(false); errorCedula.set(null)">Cancelar</button>
              }
            </div>
          </form>
        }
        <ul class="mc-casos">
          <li>
            <strong>Si aún no tienes cuenta:</strong> acércate a una agencia y, al abrirla, da tu
            cédula y este correo, <strong>{{ correo() }}</strong>, o tu mismo celular.
          </li>
          <li>
            <strong>Si ya eres cliente:</strong> tu correo o tu celular deben ser los que diste en la
            Cooperativa. Actualízalos en tu agencia o en
            <a routerLink="/panel/perfil">Mi perfil</a>.
          </li>
        </ul>
        @if (cedula()) {
        <div class="mc-consulta">
          <!-- aria-disabled (no disabled) para que el foco no se pierda mientras consulta. -->
          <button type="button" class="s-secondary" (click)="consultar()" [attr.aria-disabled]="ocupado()">
            {{ ocupado() ? 'Consultando…' : 'Volver a consultar' }}
          </button>
          <p class="mc-mensaje" role="status">{{ mensaje() }}</p>
        </div>
        @if (proxima(); as p) {
          <p class="mc-mensaje">
            También consultamos solos varias veces al día. Próxima revisión:
            {{ p | date: 'dd/MM/yyyy · HH:mm' : '-0500' }}.
          </p>
        }
        }
        <app-agencias-cercanas />
      }
    </section>
    @if (verificada()) {
      <section class="s-card s-settings" aria-labelledby="invitacionTitulo">
        <h2 id="invitacionTitulo">Mi invitación</h2>
        <app-invitacion />
      </section>
    }
  `,
  styles: `
    .mc-estado {
      display: grid;
      gap: 12px;
    }
    .mc-estado h2,
    .mc-estado p {
      margin: 0;
    }
    .mc-casos {
      margin: 0;
      padding-left: 20px;
      display: grid;
      gap: 6px;
      line-height: 1.5;
    }
    .mc-cedula {
      max-width: 380px;
    }
    .mc-consulta {
      display: flex;
      flex-wrap: wrap;
      align-items: center;
      gap: 8px 14px;
    }
    .mc-mensaje {
      font-size: 13px;
      color: #4d617b;
    }
  `,
})
export class MiCuentaPage implements OnInit {
  private auth = inject(AuthApi);
  private avisos = inject(AvisoService);
  private sesion = inject(SessionStore);

  readonly verificada = computed(() => !!this.sesion.usuario()?.cuentaVerificada);
  readonly correo = computed(() => this.sesion.usuario()?.correo ?? '');
  readonly cedula = computed(() => this.sesion.usuario()?.cedula ?? null);
  readonly corrigiendo = signal(false);
  readonly errorCedula = signal<string | null>(null);
  readonly proxima = signal<string | null>(null);
  /** Solo para cuentas vinculadas antes por número (se muestra enmascarado). */
  readonly cuenta = signal<CuentaVinculada | null>(null);
  readonly ocupado = signal(false);
  readonly mensaje = signal('');

  ngOnInit(): void {
    if (this.verificada()) void this.cargarNumero();
    else void this.consultar(true);
  }

  private async cargarNumero(): Promise<void> {
    try {
      this.cuenta.set(await firstValueFrom(this.auth.cuentaVinculada()));
    } catch {
      this.cuenta.set(null);
    }
  }

  async guardarCedula(valor: string): Promise<void> {
    const cedula = valor.trim();
    if (this.ocupado()) return;
    if (!cedulaValida(cedula)) {
      this.errorCedula.set('Revisa los 10 dígitos: ese número de cédula no es válido.');
      return;
    }
    this.errorCedula.set(null);
    this.ocupado.set(true);
    try {
      await firstValueFrom(this.auth.guardarCedula(cedula));
      await this.sesion.refrescar();
      this.corrigiendo.set(false);
    } catch (error) {
      const e = leerError(error);
      this.errorCedula.set(e.mensaje);
      return;
    } finally {
      this.ocupado.set(false);
    }
    if (this.verificada()) this.avisos.exito('¡Listo! La Cooperativa confirmó tu cuenta. Ya eres socio.');
    else await this.consultar();
    enfocarAlAparecer('#estadoCuentaTitulo');
  }

  /** Pregunta a la Cooperativa si la cédula ya tiene una cuenta activa. */
  async consultar(silencioso = false): Promise<void> {
    if (this.ocupado()) return;
    this.ocupado.set(true);
    this.mensaje.set('');
    try {
      const r: ResultadoReconocer = await firstValueFrom(this.auth.reconocerCuenta());
      this.proxima.set(r.proximaVerificacion);
      if (r.cuentaVerificada) {
        await this.sesion.refrescar();
        this.avisos.exito('¡Listo! La Cooperativa confirmó tu cuenta. Ya eres socio y puedes invitar.');
        // El botón desaparece al verificarse: el foco pasa al nuevo título del estado.
        if (!silencioso) enfocarAlAparecer('#estadoCuentaTitulo');
        void this.cargarNumero();
      } else if (!silencioso) {
        this.mensaje.set(
          r.motivo === 'SIN_RESPUESTA'
            ? 'La Cooperativa no respondió. Volveremos a consultar automáticamente.'
            : 'Todavía no aparece una cuenta activa con tus datos. Vuelve a consultar después de abrirla.',
        );
      }
    } catch (error) {
      if (!silencioso) this.mensaje.set(leerError(error).mensaje);
    } finally {
      this.ocupado.set(false);
    }
  }
}
