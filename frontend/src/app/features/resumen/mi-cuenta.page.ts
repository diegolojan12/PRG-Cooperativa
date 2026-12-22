import { DatePipe } from '@angular/common';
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
import { cedulaValida, hoyLocal, nacimientoValido } from '../../shared/validacion';
import { InvitacionComponent } from '../referidos/invitacion.component';

/**
 * Mi cuenta de la Cooperativa. La cuenta de ahorro se abre en persona, en una agencia, y la
 * Cooperativa no comparte números de cuenta: SUMA la reconoce por la cédula, varias veces al día.
 * HU-017: con la cuenta verificada aparece el enlace y el QR para invitar.
 */
@Component({
  selector: 'app-mi-cuenta-page',
  imports: [DatePipe, CampoComponent, InvitacionComponent, AgenciasCercanasComponent],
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
          La Cooperativa confirma una cuenta de ahorro activa con tu cédula{{
            vinculo() === 'SOCIO' ? ': ya constas como socio' : vinculo() === 'CLIENTE' ? ': ya constas como cliente' : ''
          }}. Ya puedes invitar a tus conocidos y canjear tus puntos.
        </p>
        @if (cuenta(); as c) {
          <p>
            Número de cuenta <strong>{{ c.numero }}</strong>
          </p>
        }
      } @else {
        <h2 id="estadoCuentaTitulo" tabindex="-1">
          {{ completa() ? 'Aún no encontramos tu cuenta' : '¿Ya tienes cuenta en la Cooperativa?' }}
        </h2>
        @if (completa() && !corrigiendo()) {
          <p>
            Consultamos a la Cooperativa con tu cédula <strong>{{ cedula() }}</strong> y tu fecha de nacimiento.&ngsp;
            <button type="button" class="s-text-link" (click)="corrigiendo.set(true)">Corregir</button>
          </p>
        } @else {
          <p>
            Verifícala con tu cédula y tu fecha de nacimiento. Se guardan cifradas y los demás
            participantes no las ven.
          </p>
          <form class="mc-cedula" (submit)="$event.preventDefault(); guardarIdentidad(numero.value, nacimiento.value)" novalidate>
            <app-campo para="miCedula" etiqueta="Cédula" [requerido]="true"
              ayuda="10 dígitos, sin guion. Se guarda cifrada." [error]="errorCedula()">
              <input #numero id="miCedula" inputmode="numeric" maxlength="10" autocomplete="off"
                aria-describedby="miCedula-ayuda miCedula-error" [attr.aria-invalid]="!!errorCedula()" />
            </app-campo>
            <app-campo para="miNacimiento" etiqueta="Fecha de nacimiento" [requerido]="true"
              ayuda="La que consta en tu cédula." [error]="errorNacimiento()">
              <input #nacimiento id="miNacimiento" type="date" min="1900-01-01" [max]="hoy" autocomplete="bday"
                aria-describedby="miNacimiento-ayuda miNacimiento-error" [attr.aria-invalid]="!!errorNacimiento()" />
            </app-campo>
            <div class="mc-consulta">
              <button type="submit" class="s-primary" [disabled]="ocupado()">
                {{ ocupado() ? 'Verificando…' : 'Verificar mi cuenta' }}
              </button>
              @if (corrigiendo()) {
                <button type="button" class="s-secondary" (click)="corrigiendo.set(false); errorCedula.set(null); errorNacimiento.set(null)">Cancelar</button>
              }
            </div>
          </form>
        }
        <ul class="mc-casos">
          <li>
            <strong>Si aún no tienes cuenta:</strong> se abre en persona, en una agencia, con tu cédula.
            Después la reconocemos solos.
          </li>
          <li>
            <strong>Si ya la tienes y no aparece:</strong> revisa que la cédula y la fecha de nacimiento estén
            bien escritas. Puedes corregirlas hasta 3 veces al día.
          </li>
        </ul>
        @if (completa()) {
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
    @if (vinculo() === 'CLIENTE') {
      <section class="s-card s-settings mc-estado" aria-labelledby="hazteSocioTitulo">
        <h2 id="hazteSocioTitulo" tabindex="-1">Hazte socio de la Cooperativa</h2>
        <p>
          Hoy eres <strong>cliente</strong>: tienes una cuenta de ahorro, pero aún no tus certificados de
          aportación. Al comprarlos pasas a ser <strong>socio</strong>, es decir, dueño de una parte de la
          Cooperativa.
        </p>
        <ul class="mc-casos">
          <li>Tienes voz y voto: una persona, un voto, sin importar cuánto ahorres.</li>
          <li>Eliges y puedes ser elegido como representante de los socios.</li>
          <li>Participas de los excedentes del año, según lo que resuelva la asamblea.</li>
        </ul>
        <p>Pregunta en cualquier agencia cuánto cuestan los certificados; lleva tu cédula.</p>
        <div class="mc-consulta">
          <button type="button" class="s-secondary" (click)="consultar()" [attr.aria-disabled]="ocupado()">
            {{ ocupado() ? 'Consultando…' : 'Ya los compré: volver a consultar' }}
          </button>
          <p class="mc-mensaje" role="status">{{ mensaje() }}</p>
        </div>
        <app-agencias-cercanas />
      </section>
    }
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
    .mc-cedula .mc-consulta {
      margin-top: 14px;
    }
    .mc-estado .s-text-link {
      padding: 0;
      border: 0;
      background: none;
      color: #2b6cb5;
      font: inherit;
      text-decoration: underline;
      cursor: pointer;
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
  readonly vinculo = computed(() => this.sesion.usuario()?.vinculo ?? null);
  readonly completa = computed(() => !!this.sesion.usuario()?.identidadCompleta);
  readonly hoy = hoyLocal();
  readonly cedula = computed(() => this.sesion.usuario()?.cedula ?? null);
  readonly corrigiendo = signal(false);
  readonly errorCedula = signal<string | null>(null);
  readonly errorNacimiento = signal<string | null>(null);
  readonly proxima = signal<string | null>(null);
  /** Solo para cuentas vinculadas antes por número (se muestra enmascarado). */
  readonly cuenta = signal<CuentaVinculada | null>(null);
  readonly ocupado = signal(false);
  readonly mensaje = signal('');

  ngOnInit(): void {
    if (this.verificada()) void this.cargarNumero();
    // Sin cuenta verificada, o cliente que quizá ya compró sus certificados: se consulta al entrar.
    if (!this.verificada() || this.vinculo() === 'CLIENTE') void this.consultar(true);
  }

  private async cargarNumero(): Promise<void> {
    try {
      this.cuenta.set(await firstValueFrom(this.auth.cuentaVinculada()));
    } catch {
      this.cuenta.set(null);
    }
  }

  async guardarIdentidad(valor: string, nacimiento: string): Promise<void> {
    const cedula = valor.trim();
    if (this.ocupado()) return;
    this.errorCedula.set(cedulaValida(cedula) ? null : 'Revisa los 10 dígitos: ese número de cédula no es válido.');
    this.errorNacimiento.set(nacimientoValido(nacimiento) ? null : 'Escribe la fecha de nacimiento que consta en tu cédula.');
    if (this.errorCedula() || this.errorNacimiento()) return;
    this.ocupado.set(true);
    try {
      await firstValueFrom(this.auth.guardarIdentidad(cedula, nacimiento));
      await this.sesion.refrescar();
      this.corrigiendo.set(false);
    } catch (error) {
      const e = leerError(error);
      if (e.campos['fechaNacimiento']) this.errorNacimiento.set(e.mensaje);
      else this.errorCedula.set(e.mensaje);
      return;
    } finally {
      this.ocupado.set(false);
    }
    this.mensaje.set('');
    if (this.verificada()) this.avisos.exito(this.listo());
    else await this.consultar();
    enfocarAlAparecer('#estadoCuentaTitulo');
  }

  private listo(): string {
    const como = this.vinculo() === 'SOCIO' ? 'Ya constas como socio' : this.vinculo() === 'CLIENTE' ? 'Ya constas como cliente' : 'La Cooperativa confirmó tu cuenta';
    return `¡Listo! ${como}. Ya puedes invitar y canjear tus puntos.`;
  }

  /** Si se respondió con la consulta anterior: cuánto falta para volver a preguntar a la Cooperativa. */
  private espera(r: ResultadoReconocer): string {
    if (!r.consultaReciente || !r.siguienteConsultaEn) return '';
    const segundos = Math.max(1, Math.ceil((Date.parse(r.siguienteConsultaEn) - Date.now()) / 1000));
    return ` Consultamos hace un momento: podrás volver a consultar en ${segundos} s.`;
  }

  /** Pregunta a la Cooperativa si la persona ya tiene una cuenta activa. */
  async consultar(silencioso = false): Promise<void> {
    if (this.ocupado()) return;
    this.ocupado.set(true);
    this.mensaje.set('');
    try {
      const r: ResultadoReconocer = await firstValueFrom(this.auth.reconocerCuenta());
      this.proxima.set(r.proximaVerificacion);
      if (r.cuentaVerificada && !r.reconocida) {
        // Cliente que vuelve a consultar: ¿ya compró sus certificados de aportación?
        await this.sesion.refrescar();
        if (r.vinculo === 'SOCIO') {
          this.avisos.exito('¡Listo! La Cooperativa registró tus certificados de aportación. Ya eres socio.');
          enfocarAlAparecer('#estadoCuentaTitulo');
        } else if (!silencioso)
          this.mensaje.set(
            'Aún no aparecen tus certificados de aportación. Si los compraste hoy, vuelve a consultar más tarde.' + this.espera(r),
          );
      } else if (r.cuentaVerificada) {
        await this.sesion.refrescar();
        this.avisos.exito(this.listo());
        // El botón desaparece al verificarse: el foco pasa al nuevo título del estado.
        if (!silencioso) enfocarAlAparecer('#estadoCuentaTitulo');
        void this.cargarNumero();
      } else if (!silencioso) {
        this.mensaje.set(
          (r.motivo === 'SIN_RESPUESTA'
            ? 'La Cooperativa no respondió. Volveremos a consultar automáticamente.'
            : r.motivo === 'CUENTA_INACTIVA'
              ? 'Tu cuenta en la Cooperativa está inactiva. Reactívala en cualquier agencia con tu cédula y la reconoceremos sola.'
              : 'Todavía no aparece una cuenta activa con tus datos. Vuelve a consultar después de abrirla.') + this.espera(r),
        );
      }
    } catch (error) {
      if (!silencioso) this.mensaje.set(leerError(error).mensaje);
    } finally {
      this.ocupado.set(false);
    }
  }
}
