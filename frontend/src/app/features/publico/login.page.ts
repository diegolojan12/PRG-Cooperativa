import { DatePipe } from '@angular/common';
import { Component, inject, signal } from '@angular/core';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import { firstValueFrom } from 'rxjs';
import { AuthApi } from '../../core/auth/auth.api';
import { SessionStore } from '../../core/auth/session.store';
import { leerError } from '../../core/http/api-error';
import { Desafio2fa, Usuario, requiere2fa } from '../../core/models/domain';
import { AvisoService } from '../../core/ui/aviso.service';
import { ReferidosApi } from '../referidos/referidos.api';
import { emailPattern, toggle } from '../../shared/validacion';
import { etapasRegistro } from '../../shared/etapas/etapas-registro';
import { LineaEtapasComponent } from '../../shared/etapas/linea-etapas.component';
import { AuthPreviewComponent } from './auth-preview.component';

@Component({
  selector: 'app-login-page',
  imports: [DatePipe, RouterLink, AuthPreviewComponent, LineaEtapasComponent],
  templateUrl: './login.page.html',
})
export class LoginPage {
  private auth = inject(AuthApi);
  private session = inject(SessionStore);
  private router = inject(Router);
  private avisos = inject(AvisoService);
  private params = inject(ActivatedRoute).snapshot.queryParamMap;
  private referidos = inject(ReferidosApi);

  /**
   * HU-019 / RF-11-5: código de un enlace de invitación abierto por quien ya tiene cuenta.
   * Se guarda en la pestaña para no perderlo si antes debe confirmar el correo o pasar el 2FA.
   */
  readonly invitacion = signal<string | null>(LoginPage.leerInvitacion(this.params.get('ref')));
  private static readonly CLAVE_INVITACION = 'suma_invitacion';
  private static leerInvitacion(ref: string | null): string | null {
    try {
      const codigo = (ref ?? '').trim().toUpperCase();
      if (/^[A-Z0-9]{8}$/.test(codigo)) {
        sessionStorage.setItem(LoginPage.CLAVE_INVITACION, codigo);
        return codigo;
      }
      return sessionStorage.getItem(LoginPage.CLAVE_INVITACION);
    } catch {
      return /^[A-Z0-9]{8}$/i.test(ref ?? '') ? ref!.toUpperCase() : null;
    }
  }

  /** Solo se informa "inactividad" cuando realmente había una sesión (A3). */
  readonly inactividad = signal(this.params.get('motivo') === 'inactividad');
  readonly bloqueadoHasta = signal<string | null>(null);
  readonly desafio = signal<Desafio2fa | null>(null);
  readonly showPassword = signal(false);
  readonly invalidEmail = signal(false);
  readonly invalidPassword = signal(false);
  readonly invalidCode = signal<string | null>(null);
  readonly busy = signal(false);
  readonly toggle = toggle;

  /** Recién registrado: el paso 1 ya está hecho; el siguiente es abrir la cuenta de ahorro. */
  readonly etapasCuenta = this.params.has('registered')
    ? etapasRegistro(true, this.params.get('referido') === '1')
    : null;

  constructor() {
    if (this.params.has('registered'))
      this.avisos.exito('¡Cuenta creada! Ya puedes iniciar sesión.');
    else if (this.invitacion())
      this.avisos.exito('Inicia sesión con tu cuenta para aceptar la invitación.');
  }

  async submit(event: Event, email: string, clave: string): Promise<void> {
    event.preventDefault();
    if (this.busy()) return;
    const correo = email.trim();
    this.invalidEmail.set(!emailPattern.test(correo));
    // Enter con el correo listo y la contraseña aún vacía: pasa a la contraseña sin marcar error.
    if (!this.invalidEmail() && !clave) {
      this.invalidPassword.set(false);
      document.getElementById('clave')?.focus();
      return;
    }
    this.invalidPassword.set(clave.length < 8);
    // Si algo falla, el foco va al primer campo con error (el lector anuncia su mensaje).
    if (this.invalidEmail() || this.invalidPassword()) {
      document.getElementById(this.invalidEmail() ? 'correo' : 'clave')?.focus();
      return;
    }

    this.busy.set(true);
    this.bloqueadoHasta.set(null);
    try {
      const respuesta = await firstValueFrom(this.auth.login(correo, clave));
      if ('requiereConfirmacion' in respuesta) {
        await this.router.navigate(['/confirmar-correo'], { state: { confirmacion: respuesta } });
        return;
      }
      if (requiere2fa(respuesta)) {
        this.desafio.set(respuesta);
        return;
      }
      await this.entrar(respuesta);
    } catch (error) {
      const e = leerError(error);
      if (e.status === 423) this.bloqueadoHasta.set(e.bloqueadoHasta ?? new Date().toISOString());
      else this.avisos.error(e.mensaje);
    } finally {
      this.busy.set(false);
    }
  }

  async verificar(event: Event, codigo: string): Promise<void> {
    event.preventDefault();
    const desafio = this.desafio();
    if (this.busy() || !desafio) return;
    const limpio = codigo.replace(/\s/g, '');
    if (!/^\d{6}$/.test(limpio)) {
      this.invalidCode.set('Escribe los 6 dígitos que enviamos a tu correo, por ejemplo 482913.');
      return;
    }
    this.invalidCode.set(null);
    this.busy.set(true);
    try {
      await this.entrar(await firstValueFrom(this.auth.verificar2fa(desafio.desafioId, limpio)));
    } catch (error) {
      const e = leerError(error);
      this.invalidCode.set(e.campos['codigo'] ?? e.mensaje);
    } finally {
      this.busy.set(false);
    }
  }

  volver(): void {
    this.desafio.set(null);
    this.invalidCode.set(null);
  }

  private async entrar(usuario: Usuario): Promise<void> {
    this.session.usuario.set(usuario);
    await this.aceptarInvitacion(usuario);
    await this.router.navigate(['/panel']);
  }

  /** Asocia la cuenta al socio que invitó; el estado del referido lo decide la validación automática. */
  private async aceptarInvitacion(usuario: Usuario): Promise<void> {
    const codigo = this.invitacion();
    if (!codigo) return;
    try {
      sessionStorage.removeItem(LoginPage.CLAVE_INVITACION);
    } catch {
      /* almacenamiento no disponible */
    }
    this.invitacion.set(null);
    if (usuario.esAdmin || usuario.interfaz !== 'COMUNIDAD') return;
    try {
      const r = await firstValueFrom(this.referidos.aceptarInvitacion(codigo));
      this.avisos.exito(`Aceptaste la invitación de ${r.socio}. Tu estado como referido se valida automáticamente.`);
    } catch (error) {
      this.avisos.error(leerError(error).mensaje);
    }
  }
}
