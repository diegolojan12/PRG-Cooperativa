import { RouterLink } from '@angular/router';
import { Component, OnInit, computed, inject, signal } from '@angular/core';
import { firstValueFrom } from 'rxjs';
import { AuthApi } from '../../core/auth/auth.api';
import { SessionStore } from '../../core/auth/session.store';
import { leerError } from '../../core/http/api-error';
import { CuentaVinculada } from '../../core/models/domain';
import { AvisoService } from '../../core/ui/aviso.service';
import { enfocarAlAparecer } from '../../core/ui/foco-navegacion';
import { AgenciasCercanasComponent } from '../../shared/agencias/agencias-cercanas.component';
import { InvitacionComponent } from '../referidos/invitacion.component';

/**
 * Mi cuenta de la Cooperativa. La cuenta de ahorro se abre en persona, en una agencia, y la
 * Cooperativa no comparte números de cuenta: SUMA la reconoce por el correo confirmado.
 * HU-017: con la cuenta verificada aparece el enlace y el QR para invitar.
 */
@Component({
  selector: 'app-mi-cuenta-page',
  imports: [RouterLink, InvitacionComponent, AgenciasCercanasComponent],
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
          La Cooperativa confirma una cuenta de ahorro activa con tu correo. Ya puedes invitar a tus
          conocidos y canjear tus puntos.
        </p>
        @if (cuenta(); as c) {
          <p>
            Número de cuenta <strong>{{ c.numero }}</strong>
          </p>
        }
      } @else {
        <h2 id="estadoCuentaTitulo" tabindex="-1">Aún no encontramos tu cuenta</h2>
        <p>
          Reconocemos tu cuenta de ahorro por tu correo,
          <strong>{{ correo() }}</strong>. No necesitas escribir el número de cuenta.
        </p>
        <ul class="mc-casos">
          <li>
            <strong>Si aún no tienes cuenta:</strong> acércate a una agencia y, al abrirla, da este
            mismo correo.
          </li>
          <li>
            <strong>Si ya eres cliente:</strong> puede que en la Cooperativa tengas registrado otro
            correo. Actualízalo en tu agencia o cambia tu correo en
            <a routerLink="/panel/perfil">Mi perfil</a>.
          </li>
        </ul>
        <div class="mc-consulta">
          <!-- aria-disabled (no disabled) para que el foco no se pierda mientras consulta. -->
          <button type="button" class="s-secondary" (click)="consultar()" [attr.aria-disabled]="ocupado()">
            {{ ocupado() ? 'Consultando…' : 'Volver a consultar' }}
          </button>
          <p class="mc-mensaje" role="status">{{ mensaje() }}</p>
        </div>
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

  /** Pregunta a la base de clientes si el correo ya tiene una cuenta activa. */
  async consultar(silencioso = false): Promise<void> {
    if (this.ocupado()) return;
    this.ocupado.set(true);
    this.mensaje.set('');
    try {
      const r = await firstValueFrom(this.auth.reconocerCuenta());
      if (r.cuentaVerificada) {
        await this.sesion.refrescar();
        this.avisos.exito('¡Listo! Encontramos tu cuenta de la Cooperativa. Ya puedes invitar.');
        // El botón desaparece al verificarse: el foco pasa al nuevo título del estado.
        if (!silencioso) enfocarAlAparecer('#estadoCuentaTitulo');
        void this.cargarNumero();
      } else if (!silencioso) {
        this.mensaje.set('Todavía no aparece una cuenta activa con tu correo. Vuelve a consultar después de abrirla.');
      }
    } catch (error) {
      if (!silencioso) this.mensaje.set(leerError(error).mensaje);
    } finally {
      this.ocupado.set(false);
    }
  }
}
