import { Component, OnInit, computed, inject, signal } from '@angular/core';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { Router } from '@angular/router';
import { firstValueFrom } from 'rxjs';
import { AuthApi } from '../../core/auth/auth.api';
import { SessionStore } from '../../core/auth/session.store';
import { leerError } from '../../core/http/api-error';
import { Usuario } from '../../core/models/domain';
import { AvisoService } from '../../core/ui/aviso.service';
import { enfocarAlAparecer } from '../../core/ui/foco-navegacion';
import { CampoComponent } from '../../shared/campo/campo.component';
import { CuentaCooperativaComponent } from './cuenta-cooperativa.component';

/** Lo que se cambia rara vez está cerrado; se abre de a uno. */
type Panel = 'correo' | 'clave' | 'baja';
const PRIMER_CAMPO: Record<Panel, string> = { correo: '#correoNuevo', clave: '#claveActual', baja: '#bajaMotivo' };

/**
 * Configuración del perfil (Sprint 2).
 * HU-055 · UR-06 · RF-03: consultar los 4 datos, actualizar nombre, celular, provincia, correo (confirmado
 * con código) y contraseña, o dar de baja la cuenta (baja lógica).
 * HU-056 · UR-51 · RF-46: perfil Público o Privado (Privado por defecto); correo, celular y cuenta nunca se muestran.
 * HU-015 · RF-05: el estado de la cuenta de la Cooperativa, que se verifica aquí mismo.
 */
@Component({
  selector: 'app-perfil-page',
  imports: [ReactiveFormsModule, CampoComponent, CuentaCooperativaComponent],
  template: `
    <div class="s-page-heading"><h1>Mi perfil</h1></div>

    @if (participa()) {
      <app-cuenta-cooperativa />
    }

    <section class="s-card s-settings" aria-labelledby="datosTitulo">
      <h2 id="datosTitulo">Datos personales</h2>
      <form [formGroup]="datos" (ngSubmit)="guardarDatos()" novalidate>
        <app-campo para="perfilNombre" etiqueta="Nombre en SUMA" [requerido]="true"
          ayuda="Como quieres que te vean los demás. Puede ser tu nombre o un apodo." [error]="errores()['nombre'] ?? null">
          <input id="perfilNombre" formControlName="nombre" maxlength="100" autocomplete="nickname"
            aria-describedby="perfilNombre-ayuda perfilNombre-error" [attr.aria-invalid]="!!errores()['nombre']" />
        </app-campo>
        <app-campo para="perfilCertificado" etiqueta="Nombre para tus certificados" [opcional]="true"
          ayuda="Nombre y apellido, como en tu cédula. Si lo dejas vacío usamos tu nombre en SUMA." [error]="errores()['nombreCertificado'] ?? null">
          <input id="perfilCertificado" formControlName="nombreCertificado" maxlength="100" autocomplete="name"
            aria-describedby="perfilCertificado-ayuda perfilCertificado-error" [attr.aria-invalid]="!!errores()['nombreCertificado']" />
        </app-campo>
        <app-campo para="perfilCelular" etiqueta="Celular" [requerido]="true"
          ayuda="10 dígitos que empiecen por 09. Ej. 0991234567." [error]="errores()['celular'] ?? null">
          <input id="perfilCelular" formControlName="celular" inputmode="numeric" maxlength="10" autocomplete="tel"
            aria-describedby="perfilCelular-ayuda perfilCelular-error" [attr.aria-invalid]="!!errores()['celular']" />
        </app-campo>
        <app-campo para="perfilProvincia" etiqueta="Provincia" [requerido]="true"
          ayuda="Con ella verás las campañas de tu provincia." [error]="errores()['provincia'] ?? null">
          <select id="perfilProvincia" formControlName="provincia"
            aria-describedby="perfilProvincia-ayuda perfilProvincia-error" [attr.aria-invalid]="!!errores()['provincia']">
            <option value="" disabled>Elige tu provincia</option>
            @for (p of provincias(); track p) {
              <option [value]="p">{{ p }}</option>
            }
          </select>
        </app-campo>
        <button type="submit" class="s-primary" [disabled]="ocupado() || datos.pristine">Guardar cambios</button>
      </form>
    </section>

    <section class="s-card s-settings" aria-labelledby="accesoTitulo">
      <h2 id="accesoTitulo">Acceso</h2>
      <div class="pf-fila">
        <p>Correo<br /><strong>{{ usuario()?.correo }}</strong></p>
        @if (panel() !== 'correo') {
          <button type="button" class="s-secondary" id="abrir-correo" aria-label="Cambiar el correo" (click)="abrir('correo')">Cambiar</button>
        }
      </div>
      @if (panel() === 'correo' && !destino()) {
        <form [formGroup]="correo" (ngSubmit)="pedirCodigo()" novalidate>
          <app-campo para="correoNuevo" etiqueta="Correo nuevo" [requerido]="true"
            ayuda="Te enviaremos un código para confirmarlo. Ej. nombre@correo.com." [error]="errores()['correo'] ?? null">
            <input id="correoNuevo" type="email" formControlName="correo" maxlength="254" autocomplete="email"
              aria-describedby="correoNuevo-ayuda correoNuevo-error" [attr.aria-invalid]="!!errores()['correo']" />
          </app-campo>
          <app-campo para="correoClave" etiqueta="Contraseña actual" [requerido]="true"
            ayuda="La pedimos para proteger tu perfil." [error]="errores()['claveCorreo'] ?? null">
            <input id="correoClave" type="password" formControlName="clave" autocomplete="current-password"
              aria-describedby="correoClave-ayuda correoClave-error" [attr.aria-invalid]="!!errores()['claveCorreo']" />
          </app-campo>
          <div class="s-heading-actions">
            <button type="button" class="s-secondary" (click)="cerrar()">Cancelar</button>
            <button type="submit" class="s-primary" [disabled]="ocupado()">Enviar código</button>
          </div>
        </form>
      } @else if (panel() === 'correo') {
        <form (submit)="$event.preventDefault(); confirmarCorreo(codigo.value)" novalidate>
          <p>Escribe el código que enviamos a {{ destino() }}. Vence en 10 minutos.</p>
          @if (devCodigo(); as demo) {
            <p class="s-muted">Código de prueba <strong>{{ demo }}</strong></p>
          }
          <app-campo para="codigoCorreo" etiqueta="Código de confirmación" [requerido]="true"
            ayuda="Seis dígitos." [error]="errores()['codigo'] ?? null">
            <input #codigo id="codigoCorreo" inputmode="numeric" maxlength="6" autocomplete="one-time-code"
              aria-describedby="codigoCorreo-ayuda codigoCorreo-error" [attr.aria-invalid]="!!errores()['codigo']" />
          </app-campo>
          <div class="s-heading-actions">
            <button type="button" class="s-secondary" (click)="cerrar()">Cancelar</button>
            <button type="submit" class="s-primary" [disabled]="ocupado()">Confirmar correo</button>
          </div>
        </form>
      }

      <div class="pf-fila">
        <p>Contraseña<br /><span aria-hidden="true">••••••••</span></p>
        @if (panel() !== 'clave') {
          <button type="button" class="s-secondary" id="abrir-clave" aria-label="Cambiar la contraseña" (click)="abrir('clave')">Cambiar</button>
        }
      </div>
      @if (panel() === 'clave') {
      <form [formGroup]="clave" (ngSubmit)="cambiarClave()" novalidate>
        <app-campo para="claveActual" etiqueta="Contraseña actual" [requerido]="true"
          ayuda="La que usas hoy para entrar." [error]="errores()['actual'] ?? null">
          <input id="claveActual" type="password" formControlName="actual" autocomplete="current-password"
            aria-describedby="claveActual-ayuda claveActual-error" [attr.aria-invalid]="!!errores()['actual']" />
        </app-campo>
        <app-campo para="claveNueva" etiqueta="Contraseña nueva" [requerido]="true"
          ayuda="Al menos 8 caracteres, una mayúscula y un número." [error]="errores()['nueva'] ?? null">
          <input id="claveNueva" type="password" formControlName="nueva" autocomplete="new-password"
            aria-describedby="claveNueva-ayuda claveNueva-error" [attr.aria-invalid]="!!errores()['nueva']" />
        </app-campo>
        <app-campo para="claveConfirmacion" etiqueta="Repite la contraseña nueva" [requerido]="true"
          ayuda="Escríbela igual que arriba." [error]="errores()['confirmacion'] ?? null">
          <input id="claveConfirmacion" type="password" formControlName="confirmacion" autocomplete="new-password"
            aria-describedby="claveConfirmacion-ayuda claveConfirmacion-error" [attr.aria-invalid]="!!errores()['confirmacion']" />
        </app-campo>
        <div class="s-heading-actions">
          <button type="button" class="s-secondary" (click)="cerrar()">Cancelar</button>
          <button type="submit" class="s-primary" [disabled]="ocupado()">Cambiar contraseña</button>
        </div>
      </form>
      }
    </section>

    <section class="s-card s-settings" aria-labelledby="privacidadTitulo">
      <h2 id="privacidadTitulo">Privacidad</h2>
      <p>
        Con el perfil <strong>Público</strong>, los demás socios ven solo tu nombre de pila, tu nivel y tus insignias.
        Tu correo, tu celular y tu número de cuenta nunca se muestran a nadie.
      </p>
      <fieldset class="s-choice-row">
        <legend class="cm-sr">Visibilidad del perfil</legend>
        <label class="s-check-row">
          <input type="radio" name="visibilidad" [checked]="!usuario()?.perfilPublico" [disabled]="ocupado()"
            (change)="cambiarPrivacidad(false)" />
          Privado <span class="s-muted">(recomendado)</span>
        </label>
        <label class="s-check-row">
          <input type="radio" name="visibilidad" [checked]="!!usuario()?.perfilPublico" [disabled]="ocupado()"
            (change)="cambiarPrivacidad(true)" />
          Público
        </label>
      </fieldset>
    </section>

    @if (!usuario()?.esAdmin) {
      <section class="s-card s-settings s-danger-zone" aria-labelledby="bajaTitulo">
        <h2 id="bajaTitulo">Dejar SUMA</h2>
        <p>Tu perfil se desactiva y se cierra tu sesión. Conservamos tu historial y tus referidos; para volver, contacta a soporte. Tu cuenta de ahorro en la Cooperativa no cambia.</p>
        @if (panel() !== 'baja') {
          <button type="button" class="s-secondary" id="abrir-baja" (click)="abrir('baja')">Dar de baja mi perfil</button>
        } @else {
        <form [formGroup]="baja" (ngSubmit)="darDeBaja()" novalidate>
          <app-campo para="bajaMotivo" etiqueta="Motivo" [opcional]="true"
            ayuda="Nos ayuda a mejorar. Hasta 200 caracteres." [error]="errores()['motivo'] ?? null">
            <textarea id="bajaMotivo" formControlName="motivo" maxlength="200"
              aria-describedby="bajaMotivo-ayuda bajaMotivo-error"></textarea>
          </app-campo>
          <app-campo para="bajaClave" etiqueta="Contraseña actual" [requerido]="true"
            ayuda="Confirma que eres tú." [error]="errores()['claveBaja'] ?? null">
            <input id="bajaClave" type="password" formControlName="clave" autocomplete="current-password"
              aria-describedby="bajaClave-ayuda bajaClave-error" [attr.aria-invalid]="!!errores()['claveBaja']" />
          </app-campo>
          <label class="s-check-row">
            <input type="checkbox" formControlName="confirmo" />
            Entiendo que mi perfil de SUMA quedará desactivado.
          </label>
          <div class="s-heading-actions">
            <button type="button" class="s-secondary" (click)="cerrar()">Cancelar</button>
            <button type="submit" class="s-danger" [disabled]="ocupado() || !baja.controls.confirmo.value">
              Dar de baja mi perfil
            </button>
          </div>
        </form>
        }
      </section>
    }
  `,
  styles: `
    .pf-fila {
      display: flex;
      align-items: center;
      justify-content: space-between;
      gap: 14px;
      padding: 12px 0;
    }
    .pf-fila p {
      min-width: 0;
      overflow-wrap: anywhere;
    }
    .pf-fila .s-secondary {
      flex: none;
      margin-top: 0 !important;
    }
    form + .pf-fila,
    .pf-fila + .pf-fila {
      margin-top: 8px;
      border-top: 1px solid #dfe6ef;
    }
  `,
})
export class PerfilPage implements OnInit {
  private auth = inject(AuthApi);
  private sesion = inject(SessionStore);
  private avisos = inject(AvisoService);
  private router = inject(Router);
  private fb = inject(FormBuilder).nonNullable;

  readonly usuario = this.sesion.usuario;
  /** Solo quien participa en la comunidad tiene una cuenta que verificar; el equipo no. */
  readonly participa = computed(() => !this.usuario()?.esAdmin && this.usuario()?.interfaz === 'COMUNIDAD');
  readonly panel = signal<Panel | null>(null);
  readonly provincias = signal<string[]>([]);
  readonly ocupado = signal(false);
  readonly errores = signal<Record<string, string>>({});
  readonly destino = signal('');
  readonly devCodigo = signal<string | undefined>(undefined);

  readonly datos = this.fb.group({
    nombre: ['', Validators.required],
    nombreCertificado: [''],
    celular: ['', [Validators.required, Validators.pattern(/^09\d{8}$/)]],
    provincia: ['', Validators.required],
  });
  readonly correo = this.fb.group({ correo: ['', [Validators.required, Validators.email]], clave: [''] });
  readonly clave = this.fb.group({ actual: [''], nueva: [''], confirmacion: [''] });
  readonly baja = this.fb.group({ motivo: [''], clave: [''], confirmo: [false] });

  ngOnInit(): void {
    this.llenarDatos(this.usuario());
    firstValueFrom(this.auth.provincias())
      .then((lista) => this.provincias.set(lista))
      .catch(() => this.avisos.error('No pudimos cargar las provincias.'));
  }

  abrir(panel: Panel): void {
    this.limpiar();
    this.panel.set(panel);
    enfocarAlAparecer(PRIMER_CAMPO[panel]);
  }

  /** Cierra el formulario abierto y devuelve el foco a su botón. */
  cerrar(): void {
    const panel = this.panel();
    this.limpiar();
    this.panel.set(null);
    if (panel) enfocarAlAparecer('#abrir-' + panel);
  }

  /** Nada de lo escrito, contraseñas incluidas, queda al cerrar. */
  private limpiar(): void {
    this.errores.set({});
    this.destino.set('');
    this.devCodigo.set(undefined);
    this.correo.reset();
    this.clave.reset();
    this.baja.reset();
  }

  private llenarDatos(u: Usuario | null): void {
    if (!u) return;
    this.datos.reset({ nombre: u.nombre, nombreCertificado: u.nombreCertificado ?? '', celular: u.celular ?? '', provincia: u.provincia ?? '' });
  }

  /** Ejecuta una acción y traduce los errores del servidor a los campos del formulario. */
  private async ejecutar<T>(accion: () => Promise<T>, renombrar: Record<string, string> = {}): Promise<T | null> {
    if (this.ocupado()) return null;
    this.ocupado.set(true);
    this.errores.set({});
    try {
      return await accion();
    } catch (error) {
      const e = leerError(error);
      const campos: Record<string, string> = {};
      for (const [campo, mensaje] of Object.entries(e.campos)) campos[renombrar[campo] ?? campo] = mensaje;
      this.errores.set(campos);
      this.avisos.error(e.mensaje);
      return null;
    } finally {
      this.ocupado.set(false);
    }
  }

  async guardarDatos(): Promise<void> {
    const cambios = Object.fromEntries(
      Object.entries(this.datos.getRawValue()).filter(([k]) => this.datos.get(k)?.dirty),
    );
    const usuario = await this.ejecutar(() => firstValueFrom(this.auth.actualizarPerfil(cambios)));
    if (!usuario) return;
    this.sesion.usuario.set(usuario);
    this.llenarDatos(usuario);
    this.avisos.exito('Tus datos se actualizaron.');
  }

  async pedirCodigo(): Promise<void> {
    const { correo, clave } = this.correo.getRawValue();
    const r = await this.ejecutar(() => firstValueFrom(this.auth.solicitarCambioCorreo(correo.trim(), clave)), {
      clave: 'claveCorreo',
    });
    if (!r) return;
    this.destino.set(r.destino);
    this.devCodigo.set(r.devCodigo);
    this.correo.reset();
    enfocarAlAparecer('#codigoCorreo');
  }

  async confirmarCorreo(codigo: string): Promise<void> {
    const usuario = await this.ejecutar(() => firstValueFrom(this.auth.confirmarCambioCorreo(codigo.trim())));
    if (!usuario) return;
    this.sesion.usuario.set(usuario);
    this.cerrar();
    this.avisos.exito('Tu correo cambió. Desde ahora inicias sesión con él.');
  }

  async cambiarClave(): Promise<void> {
    const { actual, nueva, confirmacion } = this.clave.getRawValue();
    const r = await this.ejecutar(() => firstValueFrom(this.auth.cambiarClave(actual, nueva, confirmacion)), {
      clave: 'nueva',
    });
    if (!r) return;
    this.cerrar();
    this.avisos.exito('Tu contraseña cambió. Cerramos tus otras sesiones abiertas.');
  }

  async cambiarPrivacidad(perfilPublico: boolean): Promise<void> {
    const usuario = await this.ejecutar(() => firstValueFrom(this.auth.actualizarPrivacidad(perfilPublico)));
    if (!usuario) return;
    this.sesion.usuario.set(usuario);
    this.avisos.exito(perfilPublico ? 'Tu perfil ahora es Público.' : 'Tu perfil ahora es Privado.');
  }

  async darDeBaja(): Promise<void> {
    const { clave, motivo } = this.baja.getRawValue();
    const r = await this.ejecutar(() => firstValueFrom(this.auth.darDeBaja(clave, motivo.trim())), {
      clave: 'claveBaja',
    });
    if (!r) return;
    this.sesion.limpiar();
    this.avisos.exito('Tu perfil se dio de baja. Gracias por ser parte de SUMA.');
    await this.router.navigate(['/']);
  }
}
