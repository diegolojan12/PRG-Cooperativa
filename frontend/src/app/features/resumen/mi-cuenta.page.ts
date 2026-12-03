import { RouterLink } from '@angular/router';
import { DatePipe } from '@angular/common';
import { Component, OnInit, inject, signal } from '@angular/core';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { firstValueFrom } from 'rxjs';
import { AuthApi } from '../../core/auth/auth.api';
import { SessionStore } from '../../core/auth/session.store';
import { leerError } from '../../core/http/api-error';
import { CuentaVinculada, ETIQUETAS_CAUSA, ETIQUETAS_ESTADO_CUENTA } from '../../core/models/domain';
import { AvisoService } from '../../core/ui/aviso.service';
import { CampoComponent } from '../../shared/campo/campo.component';
import { InvitacionComponent } from '../referidos/invitacion.component';

@Component({
  selector: 'app-mi-cuenta-page',
  imports: [DatePipe, ReactiveFormsModule, RouterLink, CampoComponent, InvitacionComponent],
  template: `
    <div class="s-page-heading"><h1>Mi cuenta de la Cooperativa</h1></div>
    <section class="s-card s-settings">
      @if (error()) {
        <p role="alert">{{ error() }}</p>
      }
      @if (cargando()) {
        <p role="status">Consultando tu cuenta…</p>
      } @else {
        @if (cuenta(); as c) {
          <p>
            {{ c.tipo === 'ahorros' ? 'Ahorros' : 'Corriente' }} ·
            <span class="s-status" [attr.data-state]="c.estado">{{ estados[c.estado] }}</span>
          </p>
          <p>
            Número de cuenta <strong>{{ c.numero }}</strong>
          </p>
          <!-- HU-016 / RNF-16: resultado de la validación automática con su causa. -->
          @if (c.estado === 'APROBADO') {
            <p>Validada automáticamente con la base de la Cooperativa. Ya puedes referir y canjear.</p>
          } @else if (c.causa) {
            <p role="status">
              @if (c.tipoCausa) {
                <span class="s-chip">{{ causas[c.tipoCausa] }}</span>
              }
              {{ c.causa }}
            </p>
            @if (c.estado === 'PENDIENTE' && c.siguienteReintento) {
              <p class="s-cause" data-causa="TECNICA">
                Próximo intento automático: {{ c.siguienteReintento | date: 'dd/MM/yyyy HH:mm' : '-0500' }}.
                No necesitas hacer nada.
              </p>
            }
            @if (c.estado === 'RECHAZADO') {
              <p class="s-cause">Revisa el tipo y el número, y vuelve a solicitar la vinculación.</p>
            }
          }
          <div class="s-heading-actions">
            <button
              type="button"
              class="s-secondary"
              (click)="cargar(!visible())"
              [disabled]="ocupado()"
            >
              {{ visible() ? 'Ocultar número' : 'Mostrar número' }}
            </button>
            <button type="button" class="s-secondary" (click)="cargar()" [disabled]="ocupado()">
              Actualizar estado
            </button>
          </div>
        }
        @if (cargada() && (!cuenta() || cuenta()?.estado === 'RECHAZADO')) {
          <form [formGroup]="form" (ngSubmit)="vincular()" novalidate>
            <h2>Vincular mi cuenta</h2>
            <p class="s-cause">
              ¿Aún no tienes cuenta en la Cooperativa?
              <a routerLink="/panel/abrir-cuenta">Crea tu cuenta de ahorro</a> y se vinculará sola al aprobarse.
            </p>
            <app-campo
              para="tipoCuentaVinculada"
              etiqueta="Tipo de cuenta"
              ayuda="Elige Ahorros o Corriente."
            >
              <select
                id="tipoCuentaVinculada"
                formControlName="tipoCuenta"
                aria-describedby="tipoCuentaVinculada-ayuda"
              >
                <option value="ahorros">Ahorros</option>
                <option value="corriente">Corriente</option>
              </select>
            </app-campo>
            <app-campo
              para="numeroCuentaVinculada"
              etiqueta="Número de cuenta"
              ayuda="Ingresa exactamente 10 dígitos. Ej. 2100123456."
              [requerido]="true"
              [error]="errorNumero() || null"
            >
              <input
                id="numeroCuentaVinculada"
                formControlName="cuenta"
                inputmode="numeric"
                maxlength="10"
                aria-describedby="numeroCuentaVinculada-ayuda numeroCuentaVinculada-error"
                [attr.aria-invalid]="!!errorNumero()"
              />
            </app-campo>
            <button type="submit" class="s-primary" [disabled]="ocupado()">
              Solicitar vinculación
            </button>
          </form>
        } @else if (!cargada()) {
          <button type="button" class="s-secondary" (click)="cargar()">Volver a intentar</button>
        }
      }
    </section>
    @if (cuenta()?.estado === 'APROBADO') {
      <section class="s-card s-settings" aria-labelledby="invitacionTitulo">
        <h2 id="invitacionTitulo">Mi invitación</h2>
        <app-invitacion />
      </section>
    }
  `,
})
/** HU-015 (vincular), HU-017 (enlace y QR al aprobarse) y RF-05-5 (número enmascarado). */
export class MiCuentaPage implements OnInit {
  private auth = inject(AuthApi);
  private avisos = inject(AvisoService);
  private sesion = inject(SessionStore);
  private fb = inject(FormBuilder).nonNullable;

  readonly estados = ETIQUETAS_ESTADO_CUENTA;
  readonly causas = ETIQUETAS_CAUSA;
  readonly cuenta = signal<CuentaVinculada | null>(null);
  readonly cargada = signal(false);
  readonly cargando = signal(false);
  readonly visible = signal(false);
  readonly ocupado = signal(false);
  readonly error = signal('');
  readonly errorNumero = signal('');
  readonly form = this.fb.group({
    tipoCuenta: ['ahorros'],
    cuenta: ['', [Validators.required, Validators.pattern(/^\d{10}$/)]],
  });

  ngOnInit(): void {
    void this.cargar();
  }

  async cargar(mostrar = false): Promise<void> {
    this.cargando.set(true);
    this.error.set('');
    try {
      const cuenta = await firstValueFrom(this.auth.cuentaVinculada(mostrar));
      this.cuenta.set(cuenta);
      this.visible.set(mostrar);
      this.cargada.set(true);
      this.sesion.usuario.update(
        (u) =>
          u && {
            ...u,
            cuentaEstado: cuenta?.estado ?? null,
            cuentaVerificada: cuenta?.estado === 'APROBADO',
          },
      );
    } catch (error) {
      this.error.set(leerError(error).mensaje);
    } finally {
      this.cargando.set(false);
    }
  }

  async vincular(): Promise<void> {
    if (this.ocupado()) return;
    this.error.set('');
    this.errorNumero.set(this.form.invalid ? 'Ingresa exactamente 10 dígitos.' : '');
    if (this.form.invalid) return;
    this.ocupado.set(true);
    try {
      const r = await firstValueFrom(this.auth.vincularCuenta(this.form.getRawValue()));
      this.form.reset();
      // HU-015: el resultado llega en la misma respuesta cuando la base institucional está disponible.
      if (r.cuentaEstado === 'APROBADO')
        this.avisos.exito('¡Listo! Validamos tu cuenta con la Cooperativa. Ya puedes referir.');
      else if (r.cuentaEstado === 'RECHAZADO')
        this.avisos.error('No pudimos validar la cuenta. ' + (r.causa ?? ''));
      else
        this.avisos.exito(
          'Recibimos tu solicitud. ' + (r.causa ?? 'La validaremos automáticamente en unos minutos.'),
        );
      await this.cargar();
      await this.sesion.refrescar();
    } catch (error) {
      const e = leerError(error);
      this.errorNumero.set(e.campos['cuenta'] ?? '');
      this.error.set(e.mensaje);
    } finally {
      this.ocupado.set(false);
    }
  }
}
