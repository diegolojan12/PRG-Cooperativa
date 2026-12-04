import { ViewportScroller } from '@angular/common';
import { Component, computed, inject, signal } from '@angular/core';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import { firstValueFrom } from 'rxjs';
import { AuthApi } from '../../core/auth/auth.api';
import { AvisoPrivacidad } from '../../core/models/domain';
import { leerError } from '../../core/http/api-error';
import { AvisoService } from '../../core/ui/aviso.service';
import { celularPattern, emailPattern, passwordRules, toggle } from '../../shared/validacion';
import { Etapa, LineaEtapasComponent } from '../../shared/etapas/linea-etapas.component';
import { IconComponent } from '../../shared/icon/icon.component';
import { AuthPreviewComponent } from './auth-preview.component';

/** Campos del formulario que el servidor puede marcar con error. */
const CAMPO_SERVIDOR: Record<string, string> = {
  nombre: 'nombre',
  correo: 'correo',
  celular: 'celular',
  provincia: 'provincia',
  cuenta: 'numCuenta',
  codigoReferido: 'codigoReferido',
  clave: 'clave',
  confirmacionClave: 'clave2',
  aceptaTerminos: 'terms',
};
const PASO_DE: Record<string, number> = {
  nombre: 1,
  correo: 1,
  celular: 1,
  provincia: 1,
  codigoReferido: 3,
  clave2: 3,
  terms: 3,
  numCuenta: 2,
  clave: 3,
};

@Component({
  selector: 'app-registro-page',
  imports: [RouterLink, AuthPreviewComponent, LineaEtapasComponent, IconComponent],
  templateUrl: './registro.page.html',
})
export class RegistroPage {
  /** Recorrido de quien llega invitado: está creando su perfil (paso 1). */
  readonly etapasReferido: Etapa[] = [
    { titulo: 'Creas tu perfil en SUMA', detalle: 'Estás aquí.', estado: 'EN_CURSO' },
    { titulo: 'Abres tu cuenta de ahorro', detalle: 'En persona, en una agencia de la Cooperativa.', estado: 'PENDIENTE' },
    { titulo: 'Invitación exitosa', detalle: 'La Cooperativa confirma tu cuenta y ambos suman puntos.', estado: 'PENDIENTE' },
  ];
  private auth = inject(AuthApi);
  private router = inject(Router);
  private viewport = inject(ViewportScroller);
  private avisos = inject(AvisoService);
  private identity = { nombre: '', correo: '', celular: '', provincia: '' };
  private cuenta = '';

  readonly aviso = signal<AvisoPrivacidad | null>(null);
  readonly provincias = signal<string[]>([]);
  readonly errorAviso = signal('');
  readonly codigoReferido = signal(inject(ActivatedRoute).snapshot.queryParamMap.get('ref') ?? '');
  /**
   * Quien llega con un código es referido: por definición no tiene cuenta en la Cooperativa,
   * así que no se le pregunta. La cuenta se abre en persona, en una agencia.
   */
  readonly esReferido = computed(() => /^[A-Z0-9]{8}$/.test(this.codigoReferido().trim().toUpperCase()));
  readonly steps = ['Tus datos', 'Tu cuenta', 'Crea tu acceso'];
  readonly step = signal(1);
  readonly progress = computed(() => Math.round((this.step() / this.steps.length) * 100));
  readonly linked = signal<boolean | null>(null);
  readonly errors = signal<string[]>([]);
  readonly busy = signal(false);
  readonly password = signal('');
  readonly showPassword = signal(false);
  readonly rules = passwordRules;
  readonly strength = computed(
    () => this.rules.filter((rule) => rule.test(this.password())).length,
  );
  readonly toggle = toggle;

  constructor() {
    void this.cargarAviso();
    void this.cargarProvincias();
  }

  async cargarProvincias(): Promise<void> {
    try {
      this.provincias.set(await firstValueFrom(this.auth.provincias()));
    } catch (error) {
      this.avisos.error(leerError(error).mensaje);
    }
  }

  async cargarAviso(): Promise<void> {
    this.errorAviso.set('');
    try {
      this.aviso.set(await firstValueFrom(this.auth.avisoPrivacidad()));
    } catch (error) {
      this.errorAviso.set(leerError(error).mensaje);
    }
  }

  goTo(step: number): void {
    this.errors.set([]);
    this.step.set(step);
    this.viewport.scrollToPosition([0, 0]);
  }

  continueIdentity(name: string, email: string, phone: string, province: string): void {
    const nombre = name.trim();
    const correo = email.trim();
    const celular = phone.trim();
    const errors: string[] = [];
    if (nombre.length < 3 || nombre.split(/\s+/).length < 2) errors.push('nombre');
    if (!emailPattern.test(correo)) errors.push('correo');
    if (!celularPattern.test(celular)) errors.push('celular');
    if (!this.provincias().includes(province)) errors.push('provincia');
    if (errors.length) return this.showErrors(errors);
    this.identity = { nombre, correo, celular, provincia: province };
    this.goTo(2);
  }

  chooseAccount(linked: boolean): void {
    this.linked.set(linked);
    this.errors.set([]);
  }

  /** La Visión v1.1.0 no pide cédula; la cuenta vinculada tiene 10 dígitos (HU-015). */
  continueAccount(account: string): void {
    if (this.esReferido()) return this.goTo(3);
    if (this.linked() === null) return this.showErrors(['account']);
    if (this.linked()) {
      const cuenta = account.trim();
      if (!/^\d{10}$/.test(cuenta)) return this.showErrors(['numCuenta']);
      this.cuenta = cuenta;
    }
    this.goTo(3);
  }

  async submit(
    clave: string,
    confirmation: string,
    accepted: boolean,
    tipoCuenta: string,
  ): Promise<void> {
    if (this.busy()) return;
    const errors: string[] = [];
    if (!this.rules.every((rule) => rule.test(clave))) errors.push('clave');
    if (!confirmation || confirmation !== clave) errors.push('clave2');
    const codigo = this.codigoReferido().trim().toUpperCase();
    if (codigo && !/^[A-Z0-9]{8}$/.test(codigo)) errors.push('codigoReferido');
    if (!accepted) errors.push('terms');
    const aviso = this.aviso();
    if (!aviso) {
      this.avisos.error('Carga los términos y el aviso de privacidad antes de continuar.');
      return;
    }
    if (errors.length) return this.showErrors(errors);

    this.errors.set([]);
    this.busy.set(true);
    try {
      const cuenta = this.linked() && !codigo
        ? { cuenta: this.cuenta, tipoCuenta: tipoCuenta as 'ahorros' | 'corriente' }
        : {};
      const confirmacion = await firstValueFrom(
        this.auth.registrar({
          ...this.identity,
          ...cuenta,
          clave,
          codigoReferido: codigo,
          confirmacionClave: confirmation,
          aceptaTerminos: accepted,
          versionAviso: aviso.version,
        }),
      );
      await this.router.navigate(['/confirmar-correo'], { state: { confirmacion } });
    } catch (error) {
      const e = leerError(error);
      const campos = Object.keys(e.campos)
        .map((c) => CAMPO_SERVIDOR[c])
        .filter(Boolean);
      if (campos.length) {
        this.step.set(Math.min(...campos.map((c) => PASO_DE[c])));
        this.errors.set(campos);
      }
      this.avisos.error(e.mensaje);
    } finally {
      this.busy.set(false);
    }
  }

  private showErrors(errors: string[]): void {
    this.errors.set(errors);
    this.avisos.error('Revisa los campos marcados: debajo de cada uno se indica cómo corregirlo.');
  }
}
