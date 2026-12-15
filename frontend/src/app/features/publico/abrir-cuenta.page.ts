import { HttpClient } from '@angular/common/http';
import { Component, DestroyRef, OnInit, computed, inject, signal } from '@angular/core';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import { firstValueFrom } from 'rxjs';
import { leerError } from '../../core/http/api-error';
import { AuthApi } from '../../core/auth/auth.api';
import { SessionStore } from '../../core/auth/session.store';

type EstadoSolicitud = 'RECIBIDA' | 'EN_VERIFICACION' | 'APROBADA' | 'RECHAZADA';
interface Opciones {
  agencias: string[];
  productos: Record<string, string[]>;
  esperaSegundos: number;
}
interface Solicitud {
  id: string;
  estado: EstadoSolicitud;
  nombre: string;
  agencia: string;
  producto: string;
  productoAhorro: string;
  creadaEn: string;
  verificacionEn: string;
  aprobarEn: string;
  resueltaEn: string | null;
  segundosRestantes: number;
  numeroCuenta: string | null;
  motivo: string | null;
}
type Campo =
  | 'nombre'
  | 'apellidos'
  | 'cedula'
  | 'correo'
  | 'telefono'
  | 'agencia'
  | 'producto'
  | 'productoAhorro'
  | 'comentarios'
  | 'tratamientoDatos'
  | 'noSoyRobot';

/**
 * SIMULADOR del formulario público de la Cooperativa para abrir una cuenta de ahorro.
 * La solicitud pasa por Recibida → En verificación → Aprobada tras un tiempo de espera; al aprobarse
 * la cuenta queda activa en la base de la Cooperativa y el referido pasa a "Referido exitoso".
 */
@Component({
  selector: 'app-abrir-cuenta-page',
  imports: [RouterLink],
  templateUrl: './abrir-cuenta.page.html',
  styleUrl: './abrir-cuenta.page.css',
})
export class AbrirCuentaPage implements OnInit {
  private http = inject(HttpClient);
  private router = inject(Router);
  private route = inject(ActivatedRoute);
  private temporizador: ReturnType<typeof setInterval> | null = null;
  private session = inject(SessionStore);
  private auth = inject(AuthApi);

  /** Abierto desde el panel de SUMA: datos del perfil precargados y vinculación automática. */
  readonly enPanel = this.route.snapshot.data['enPanel'] === true;
  readonly usuario = this.session.usuario;
  readonly nombrePerfil = computed(() => (this.usuario()?.nombre ?? '').trim().split(/\s+/)[0] ?? '');
  readonly apellidosPerfil = computed(() =>
    (this.usuario()?.nombre ?? '').trim().split(/\s+/).slice(1).join(' '),
  );
  readonly vinculada = signal(false);

  readonly opciones = signal<Opciones | null>(null);
  readonly producto = signal('Ahorro');
  readonly productosAhorro = computed(() => this.opciones()?.productos[this.producto()] ?? []);
  readonly errores = signal<Partial<Record<Campo, string>>>({});
  readonly mensaje = signal('');
  readonly enviando = signal(false);
  readonly robot = signal(false);
  readonly solicitud = signal<Solicitud | null>(null);
  readonly restante = signal(0);

  readonly etapas = computed(() => {
    const s = this.solicitud();
    if (!s) return [];
    const orden: EstadoSolicitud[] = ['RECIBIDA', 'EN_VERIFICACION', 'APROBADA'];
    const actual = s.estado === 'RECHAZADA' ? 2 : orden.indexOf(s.estado);
    const final = s.estado === 'APROBADA' || s.estado === 'RECHAZADA';
    const estado = (i: number) => (i < actual || (final && i === actual) ? 'hecha' : i === actual ? 'curso' : 'pendiente');
    return [
      { titulo: 'Solicitud recibida', detalle: 'Registramos tus datos.', estado: estado(0), fecha: s.creadaEn },
      {
        titulo: 'Verificación de datos',
        detalle: 'La Cooperativa revisa tu información.',
        estado: estado(1),
        fecha: actual >= 1 ? s.verificacionEn : null,
      },
      s.estado === 'RECHAZADA'
        ? { titulo: 'Solicitud rechazada', detalle: s.motivo ?? '', estado: 'rechazada', fecha: s.resueltaEn }
        : {
            titulo: 'Cuenta aprobada',
            detalle: s.numeroCuenta ? 'Cuenta N.º ' + s.numeroCuenta + ' activa.' : 'Tu cuenta quedará activa.',
            estado: estado(2),
            fecha: s.resueltaEn,
          },
    ];
  });

  constructor() {
    inject(DestroyRef).onDestroy(() => this.detener());
  }

  async ngOnInit(): Promise<void> {
    try {
      this.opciones.set(await firstValueFrom(this.http.get<Opciones>('/api/apertura/opciones')));
    } catch (error) {
      this.mensaje.set(leerError(error).mensaje);
    }
    const id = this.route.snapshot.queryParamMap.get('solicitud');
    if (id) await this.consultar(id);
  }

  cambiarProducto(valor: string): void {
    this.producto.set(valor);
  }

  async enviar(event: Event, form: HTMLFormElement): Promise<void> {
    event.preventDefault();
    if (this.enviando()) return;
    const v = (n: string) => (form.elements.namedItem(n) as HTMLInputElement | null)?.value ?? '';
    const tratamiento = (form.querySelector('input[name="tratamientoDatos"]:checked') as HTMLInputElement | null)?.value;
    const datos = {
      nombre: v('nombre'),
      apellidos: v('apellidos'),
      cedula: v('cedula'),
      correo: v('correo'),
      telefono: v('telefono'),
      agencia: v('agencia'),
      producto: v('producto'),
      productoAhorro: v('productoAhorro'),
      comentarios: v('comentarios'),
      tratamientoDatos: tratamiento ?? '',
      noSoyRobot: this.robot(),
      desdeSuma: this.enPanel,
    };
    this.mensaje.set('');
    this.errores.set({});
    this.enviando.set(true);
    try {
      const s = await firstValueFrom(this.http.post<Solicitud>('/api/apertura/solicitudes', datos));
      this.mostrar(s);
      await this.router.navigate([], { queryParams: { solicitud: s.id }, replaceUrl: true });
    } catch (error) {
      const e = leerError(error);
      this.mensaje.set(e.mensaje);
      this.errores.set(e.campos as Partial<Record<Campo, string>>);
    } finally {
      this.enviando.set(false);
    }
  }

  private async consultar(id: string): Promise<void> {
    try {
      this.mostrar(await firstValueFrom(this.http.get<Solicitud>('/api/apertura/solicitudes/' + id)));
    } catch (error) {
      this.detener();
      this.mensaje.set(leerError(error).mensaje);
    }
  }

  private mostrar(s: Solicitud): void {
    this.solicitud.set(s);
    this.restante.set(s.segundosRestantes);
    const final = s.estado === 'APROBADA' || s.estado === 'RECHAZADA';
    if (final) {
      this.detener();
      if (s.estado === 'APROBADA' && this.enPanel && !this.vinculada()) void this.reconocer();
      return;
    }
    if (this.temporizador) return;
    // Cuenta regresiva local; cada 3 s se consulta el estado real al servidor.
    let tic = 0;
    this.temporizador = setInterval(() => {
      this.restante.update((r) => Math.max(0, r - 1));
      if (++tic % 3 === 0 || this.restante() === 0) void this.consultar(s.id);
    }, 1000);
  }

  /** La cuenta ya existe en la Cooperativa: SUMA la consulta ahora, sin esperar al próximo turno. */
  private async reconocer(): Promise<void> {
    try {
      const r = await firstValueFrom(this.auth.reconocerCuenta());
      if (r.cuentaVerificada) await this.session.refrescar();
      this.vinculada.set(r.cuentaVerificada);
    } catch (error) {
      this.mensaje.set(leerError(error).mensaje);
    }
  }

  private detener(): void {
    if (this.temporizador) clearInterval(this.temporizador);
    this.temporizador = null;
  }

  async nuevaSolicitud(): Promise<void> {
    this.detener();
    this.solicitud.set(null);
    this.robot.set(false);
    this.mensaje.set('');
    await this.router.navigate([], { queryParams: {}, replaceUrl: true });
  }

  progreso(): number {
    const s = this.solicitud();
    const total = this.opciones()?.esperaSegundos || 60;
    if (!s || s.estado === 'APROBADA' || s.estado === 'RECHAZADA') return 100;
    return Math.min(100, Math.round(((total - this.restante()) / total) * 100));
  }
}
