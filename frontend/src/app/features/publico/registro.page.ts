import { NgTemplateOutlet, ViewportScroller } from '@angular/common';
import { Component, afterNextRender, computed, inject, signal } from '@angular/core';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import { firstValueFrom } from 'rxjs';
import { AuthApi } from '../../core/auth/auth.api';
import { AvisoPrivacidad, EstadoInvitado } from '../../core/models/domain';
import { ErrorApi, leerError } from '../../core/http/api-error';
import { AvisoService } from '../../core/ui/aviso.service';
import { cedulaValida, celularPattern, emailPattern, hoyLocal, nacimientoValido, passwordRules, toggle } from '../../shared/validacion';
import { etapasRegistro } from '../../shared/etapas/etapas-registro';
import { LineaEtapasComponent } from '../../shared/etapas/linea-etapas.component';
import { AuthPreviewComponent } from './auth-preview.component';

/** Campos del formulario que el servidor puede marcar con error. */
const CAMPO_SERVIDOR: Record<string, string> = {
  nombre: 'nombre',
  correo: 'correo',
  celular: 'celular',
  cedula: 'cedula',
  fechaNacimiento: 'fechaNacimiento',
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
  fechaNacimiento: 1,
  provincia: 1,
  codigoReferido: 1,
  clave2: 2,
  terms: 2,
  clave: 2,
};

@Component({
  selector: 'app-registro-page',
  imports: [NgTemplateOutlet, RouterLink, AuthPreviewComponent, LineaEtapasComponent],
  templateUrl: './registro.page.html',
})
export class RegistroPage {
  private auth = inject(AuthApi);
  private router = inject(Router);
  private viewport = inject(ViewportScroller);
  private avisos = inject(AvisoService);
  private identity = { nombre: '', correo: '', celular: '', provincia: '' };

  readonly aviso = signal<AvisoPrivacidad | null>(null);
  readonly provincias = signal<string[]>([]);
  readonly errorAviso = signal('');
  readonly codigoReferido = signal(inject(ActivatedRoute).snapshot.queryParamMap.get('ref') ?? '');
  /**
   * Quien trae un código válido es referido: por definición no tiene cuenta en la Cooperativa,
   * así que primero se revisa su cédula. A los demás no se les pide: la dan después, en «Mi perfil».
   */
  readonly esReferido = computed(() => this.estadoCodigo() === 'VALIDO');
  /** Resultado de consultar el código; null mientras está incompleto o sin consultar. */
  readonly estadoCodigo = signal<'REVISANDO' | 'VALIDO' | 'INVALIDO' | null>(null);
  private readonly codigo = computed(() => this.codigoReferido().trim().toUpperCase());
  private readonly codigoCompleto = computed(() => /^[A-Z0-9]{8}$/.test(this.codigo()));
  /** Con el enlace de un socio, la invitación va primero y lo demás espera; escrita a mano, va al final. */
  readonly porEnlace = signal(this.codigoCompleto());
  readonly cedula = signal('');
  readonly nacimiento = signal('');
  readonly hoy = hoyLocal();
  /** Resultado de revisar la cédula del invitado; null mientras no se revisa. */
  readonly invitado = signal<EstadoInvitado | 'REVISANDO' | null>(null);
  private readonly puedeAceptar = computed(() => this.invitado() === 'NUEVA' || this.invitado() === 'SIN_RESPUESTA');
  /** Con el enlace, lo demás aparece cuando la cédula ya se revisó. */
  readonly mostrarDatos = computed(
    () => !this.porEnlace() || (this.esReferido() ? this.puedeAceptar() : this.estadoCodigo() === 'INVALIDO' || !this.codigoCompleto()),
  );
  /** Mismo recorrido que verá luego en su panel; aquí el paso 1 está en espera. */
  readonly etapas = computed(() => etapasRegistro(false, this.esReferido() || (this.porEnlace() && this.estadoCodigo() === 'REVISANDO')));
  readonly steps = ['Tus datos', 'Crea tu acceso'];
  readonly step = signal(1);
  readonly progress = computed(() => Math.round((this.step() / this.steps.length) * 100));
  readonly errors = signal<string[]>([]);
  /** Lo que respondió el servidor sobre un campo; si no hay, se muestra la ayuda de formato. */
  readonly mensajes = signal<Record<string, string>>({});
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
      void this.revisarCodigo();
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

  cambiarCodigo(valor: string): void {
    this.codigoReferido.set(valor);
    this.invitado.set(null);
    this.estadoCodigo.set(null);
    this.corregir('codigoReferido');
    void this.revisarCodigo();
  }

  /** Con las 8 letras o números se consulta el código; solo si es válido se piden la cédula y la fecha. */
  private async revisarCodigo(): Promise<void> {
    const codigo = this.codigo();
    if (!this.codigoCompleto() || this.estadoCodigo()) return;
    this.estadoCodigo.set('REVISANDO');
    try {
      await firstValueFrom(this.auth.revisarInvitacion(codigo));
      if (this.codigo() === codigo) this.estadoCodigo.set('VALIDO');
    } catch (error) {
      if (this.codigo() !== codigo) return; // ya escribió otro
      const e = leerError(error);
      const mensaje = e.campos['codigoReferido'];
      this.estadoCodigo.set(mensaje ? 'INVALIDO' : null); // sin respuesta: se reintenta con «Continuar»
      if (!mensaje) return this.avisos.error(e.mensaje);
      this.errors.update((campos) => [...campos.filter((c) => c !== 'codigoReferido'), 'codigoReferido']);
      this.mensajes.update((m) => ({ ...m, codigoReferido: mensaje }));
    }
  }

  /** Al cambiar un campo se quita su error. */
  corregir(campo: string): void {
    this.errors.update((e) => e.filter((c) => c !== campo));
    this.mensajes.update((m) => Object.fromEntries(Object.entries(m).filter(([c]) => c !== campo)));
  }

  cambiarCedula(valor: string): void {
    this.cedula.set(valor.trim());
    this.corregir('cedula');
    this.invitado.set(null);
  }

  /** Quien ya tiene cuenta se registra como cualquiera y la verifica después. */
  sinInvitacion(): void {
    this.cedula.set('');
    this.nacimiento.set('');
    this.cambiarCodigo('');
    const siguiente = this.porEnlace() ? 'nombre' : 'sig1';
    this.porEnlace.set(false);
    setTimeout(() => document.getElementById(siguiente)?.focus());
  }

  /** Al salir del campo, o con «Continuar», se pregunta si la cédula puede aceptar la invitación. */
  async revisarCedula(): Promise<void> {
    const cedula = this.cedula();
    if (!cedula || this.invitado()) return;
    const valida = cedulaValida(cedula);
    this.errors.update((e) => [...e.filter((campo) => campo !== 'cedula'), ...(valida ? [] : ['cedula'])]);
    if (!valida) return;
    this.invitado.set('REVISANDO');
    try {
      const { estado } = await firstValueFrom(
        this.auth.revisarInvitado(this.codigo(), cedula),
      );
      if (this.cedula() === cedula && this.esReferido()) this.invitado.set(estado);
    } catch (error) {
      this.invitado.set(null);
      this.marcar(leerError(error));
    }
  }

  async continueIdentity(name: string, email: string, phone: string, province: string): Promise<void> {
    if (this.busy()) return;
    // Si el código no se pudo consultar antes, se intenta otra vez; al ser válido aparece la cédula.
    if (this.codigoCompleto() && !this.estadoCodigo()) return this.revisarCodigo();
    if (!this.mostrarDatos()) {
      if (!this.cedula()) return this.showErrors(['cedula']);
      return this.revisarCedula();
    }
    const nombre = name.trim();
    const correo = email.trim();
    const celular = phone.trim();
    const errors: string[] = [];
    if (nombre.length < 2 || !/\p{L}/u.test(nombre)) errors.push('nombre');
    if (!emailPattern.test(correo)) errors.push('correo');
    if (!celularPattern.test(celular)) errors.push('celular');
    if (!this.provincias().includes(province)) errors.push('provincia');
    if (this.codigo() && !this.esReferido()) errors.push('codigoReferido');
    if (this.esReferido() && !cedulaValida(this.cedula())) errors.push('cedula');
    if (this.esReferido() && !nacimientoValido(this.nacimiento())) errors.push('fechaNacimiento');
    if (errors.length) return this.showErrors(errors);
    if (this.esReferido()) {
      await this.revisarCedula();
      if (!this.puedeAceptar()) return;
    }
    // Antes de pedir la contraseña: si el correo o el celular ya tienen cuenta, se dice aquí.
    this.errors.set([]);
    this.busy.set(true);
    try {
      await firstValueFrom(this.auth.revisarDisponibles(correo, celular));
    } catch (error) {
      this.marcar(leerError(error));
      return;
    } finally {
      this.busy.set(false);
    }
    this.identity = { nombre, correo, celular, provincia: province };
    this.goTo(2);
  }

  async submit(clave: string, confirmation: string, accepted: boolean): Promise<void> {
    if (this.busy()) return;
    const errors: string[] = [];
    if (!this.rules.every((rule) => rule.test(clave))) errors.push('clave');
    if (!confirmation || confirmation !== clave) errors.push('clave2');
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
          ...(this.esReferido()
            ? {
                codigoReferido: this.codigo(),
                cedula: this.cedula(),
                fechaNacimiento: this.nacimiento(),
              }
            : {}),
          confirmacionClave: confirmation,
          aceptaTerminos: accepted,
          versionAviso: aviso.version,
        }),
      );
      await this.router.navigate(['/confirmar-correo'], { state: { confirmacion, referido: this.esReferido() } });
    } catch (error) {
      this.marcar(leerError(error));
    } finally {
      this.busy.set(false);
    }
  }

  /** Marca lo que rechazó el servidor, con su mensaje, y vuelve al paso donde se corrige. */
  private marcar(e: ErrorApi): void {
    const campos = Object.keys(e.campos).filter((c) => CAMPO_SERVIDOR[c]);
    if (campos.length) {
      this.step.set(Math.min(...campos.map((c) => PASO_DE[CAMPO_SERVIDOR[c]])));
      this.errors.set(campos.map((c) => CAMPO_SERVIDOR[c]));
      this.mensajes.set(Object.fromEntries(campos.map((c) => [CAMPO_SERVIDOR[c], e.campos[c]])));
      this.enfocarError();
    }
    this.avisos.error(e.mensaje);
  }

  private enfocarError(): void {
    setTimeout(() => document.querySelector<HTMLElement>('.pasoForm.activo [aria-invalid="true"]')?.focus());
  }

  private showErrors(errors: string[]): void {
    this.mensajes.set({});
    this.errors.set(errors);
    this.enfocarError();
    this.avisos.error('Revisa los campos marcados: debajo de cada uno se indica cómo corregirlo.');
  }
}
