import { ViewportScroller } from '@angular/common';
import { Component, afterNextRender, computed, inject, signal } from '@angular/core';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import { firstValueFrom } from 'rxjs';
import { AuthApi } from '../../core/auth/auth.api';
import { AvisoPrivacidad } from '../../core/models/domain';
import { leerError } from '../../core/http/api-error';
import { AvisoService } from '../../core/ui/aviso.service';
import { cedulaValida, celularPattern, emailPattern, passwordRules, toggle } from '../../shared/validacion';
import { etapasRegistro } from '../../shared/etapas/etapas-registro';
import { LineaEtapasComponent } from '../../shared/etapas/linea-etapas.component';
import { IconComponent } from '../../shared/icon/icon.component';
import { AuthPreviewComponent } from './auth-preview.component';

/** Campos del formulario que el servidor puede marcar con error. */
const CAMPO_SERVIDOR: Record<string, string> = {
  nombre: 'nombre',
  correo: 'correo',
  celular: 'celular',
  cedula: 'cedula',
  provincia: 'provincia',
  codigoReferido: 'codigoReferido',
  clave: 'clave',
  confirmacionClave: 'clave2',
  aceptaTerminos: 'terms',
};
const PASO_DE: Record<string, number> = {
  nombre: 1,
  correo: 1,
  celular: 1,
  cedula: 1,
  provincia: 1,
  codigoReferido: 3,
  clave2: 3,
  terms: 3,
  clave: 3,
};

@Component({
  selector: 'app-registro-page',
  imports: [RouterLink, AuthPreviewComponent, LineaEtapasComponent, IconComponent],
  templateUrl: './registro.page.html',
})
export class RegistroPage {
  private auth = inject(AuthApi);
  private router = inject(Router);
  private viewport = inject(ViewportScroller);
  private avisos = inject(AvisoService);
  private identity = { nombre: '', correo: '', celular: '', cedula: '', provincia: '' };

  readonly aviso = signal<AvisoPrivacidad | null>(null);
  readonly provincias = signal<string[]>([]);
  readonly errorAviso = signal('');
  readonly codigoReferido = signal(inject(ActivatedRoute).snapshot.queryParamMap.get('ref') ?? '');
  /**
   * Quien llega con un código es referido: por definición no tiene cuenta en la Cooperativa,
   * así que no se le pregunta. La cuenta se abre en persona, en una agencia.
   */
  readonly esReferido = computed(() => /^[A-Z0-9]{8}$/.test(this.codigoReferido().trim().toUpperCase()));
  /** Mismo recorrido que verá luego en su panel; aquí el paso 1 está en espera. */
  readonly etapas = computed(() => etapasRegistro(false, this.esReferido()));
  readonly steps = ['Tus datos', 'Tu cuenta', 'Crea tu acceso'];
  readonly step = signal(1);
  readonly progress = computed(() => Math.round((this.step() / this.steps.length) * 100));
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
    // Solo en el navegador: al construir la página no hay servidor al que preguntar.
    afterNextRender(() => {
      void this.cargarAviso();
      void this.cargarProvincias();
    });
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

  continueIdentity(name: string, email: string, phone: string, province: string, idCard: string): void {
    const nombre = name.trim();
    const correo = email.trim();
    const celular = phone.trim();
    const cedula = idCard.trim();
    const errors: string[] = [];
    if (!cedulaValida(cedula)) errors.push('cedula');
    if (nombre.length < 3 || nombre.split(/\s+/).length < 2) errors.push('nombre');
    if (!emailPattern.test(correo)) errors.push('correo');
    if (!celularPattern.test(celular)) errors.push('celular');
    if (!this.provincias().includes(province)) errors.push('provincia');
    if (errors.length) return this.showErrors(errors);
    this.identity = { nombre, correo, celular, cedula, provincia: province };
    this.goTo(2);
  }

  /** Al salir del campo se avisa si la cédula está mal escrita, sin esperar a «Continuar». */
  revisarCedula(valor: string): void {
    const cedula = valor.trim();
    this.errors.update((e) => [
      ...e.filter((campo) => campo !== 'cedula'),
      ...(cedula && !cedulaValida(cedula) ? ['cedula'] : []),
    ]);
  }

  /**
   * La cuenta se abre en persona y la Cooperativa no comparte números de cuenta: no se pide.
   * Quien ya es cliente se reconoce por su cédula al confirmar el correo.
   */
  continueAccount(): void {
    this.goTo(3);
  }

  async submit(clave: string, confirmation: string, accepted: boolean): Promise<void> {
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
      const confirmacion = await firstValueFrom(
        this.auth.registrar({
          ...this.identity,
          clave,
          codigoReferido: codigo,
          confirmacionClave: confirmation,
          aceptaTerminos: accepted,
          versionAviso: aviso.version,
        }),
      );
      await this.router.navigate(['/confirmar-correo'], { state: { confirmacion, referido: this.esReferido() } });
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
