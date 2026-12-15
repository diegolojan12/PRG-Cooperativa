import { DatePipe } from '@angular/common';
import { Component, DestroyRef, OnDestroy, OnInit, computed, inject, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import { firstValueFrom } from 'rxjs';
import { SessionStore } from '../../core/auth/session.store';
import { leerError } from '../../core/http/api-error';
import {
  Asociables,
  CampaniaVigente,
  ESTADOS,
  ESTADOS_EN_CURSO,
  ETIQUETAS_CAUSA,
  ETIQUETAS_ESTADO,
  EstadoReferido,
  PaginaReferidos,
  Referido,
  enCurso,
} from '../../core/models/domain';
import { AvisoService } from '../../core/ui/aviso.service';
import { CampoComponent } from '../../shared/campo/campo.component';
import { IconComponent } from '../../shared/icon/icon.component';
import { ModalComponent } from '../../shared/modal/modal.component';
import { PaginadorComponent } from '../../shared/paginador/paginador.component';
import {
  MENSAJE_SIN_CODIGO,
  celularPattern,
  emailPattern,
  nombreCompleto,
  sinCodigo,
} from '../../shared/validacion';
import { InvitacionComponent } from './invitacion.component';
import { FiltroReferidos, ReferidosApi } from './referidos.api';

type Modal = 'invitar' | 'form' | 'baja' | 'asociar';

@Component({
  selector: 'app-referidos-page',
  imports: [
    DatePipe,
    RouterLink,
    InvitacionComponent,
    ReactiveFormsModule,
    CampoComponent,
    IconComponent,
    ModalComponent,
    PaginadorComponent,
  ],
  templateUrl: './referidos.page.html',
})
export class ReferidosPage implements OnInit, OnDestroy {
  private api = inject(ReferidosApi);
  private avisos = inject(AvisoService);
  private route = inject(ActivatedRoute);
  private router = inject(Router);
  private destroyRef = inject(DestroyRef);
  protected session = inject(SessionStore);
  private fb = inject(FormBuilder).nonNullable;
  private consulta = 0;
  private busquedaTimer?: ReturnType<typeof setTimeout>;

  /**
   * «Inicial» solo ocurre cuando administración registra a alguien sin cuenta en SUMA:
   * quien llega por el enlace o el QR pasa directo a «En revisión». Al socio no se le muestra.
   */
  readonly estados = computed(() =>
    this.session.esAdmin() ? ESTADOS : ESTADOS.filter((e) => e !== 'INICIAL'),
  );
  readonly etiquetas = ETIQUETAS_ESTADO;
  readonly etiquetasCausa = ETIQUETAS_CAUSA;
  readonly enCurso = enCurso;
  readonly textoEtapa = { HECHA: 'completada', EN_CURSO: 'en curso', PENDIENTE: 'pendiente' } as const;
  readonly iconoEstado: Record<EstadoReferido, string> = {
    INICIAL: 'lucide-enviar',
    EN_REVISION: 'lucide-reloj-arena',
    EXITOSO: 'lucide-check-circulo',
    RECHAZADO: 'lucide-x-circulo',
  };
  readonly ayudaEstado: Record<EstadoReferido, string> = {
    INICIAL: 'Registrados, aún sin cuenta',
    EN_REVISION: 'Están abriendo su cuenta',
    EXITOSO: 'Ya son socios de la cooperativa',
    RECHAZADO: 'No completaron el proceso',
  };
  total(porEstado: Record<EstadoReferido, number>): number {
    return ESTADOS.reduce((suma, e) => suma + (porEstado[e] ?? 0), 0);
  }
  /** HU-027: campañas activas de la provincia del socio, con los puntos para ambas partes. */
  readonly campanias = signal<CampaniaVigente[]>([]);
  readonly cargandoFormulario = signal(false);
  readonly porPagina = computed(
    () => this.datos()?.porPagina ?? (this.session.esAdmin() ? 20 : 10),
  );
  readonly filtros = signal<FiltroReferidos>({
    pagina: 1,
    estado: '',
    buscar: '',
    desde: '',
    hasta: '',
    campania: '',
    provincia: '',
  });
  readonly datos = signal<PaginaReferidos | null>(null);
  readonly cargando = signal(true);
  readonly error = signal('');
  readonly modal = signal<Modal | null>(null);
  readonly seleccionado = signal<Referido | null>(null);
  readonly ocupado = signal(false);
  readonly enviado = signal(false);
  readonly erroresServidor = signal<Record<string, string>>({});
  readonly errorModal = signal('');
  readonly asociables = signal<Asociables | null>(null);
  readonly hayFiltros = computed(() => {
    const f = this.filtros();
    return !!(f.estado || f.buscar || f.desde || f.hasta || f.campania || f.provincia);
  });

  readonly form = this.fb.group({
    nombre: ['', [Validators.required, nombreCompleto, Validators.maxLength(100), sinCodigo]],
    correo: [
      '',
      [Validators.required, Validators.pattern(emailPattern), Validators.maxLength(254)],
    ],
    celular: ['', [Validators.required, Validators.pattern(celularPattern)]],
    notas: ['', [Validators.maxLength(500), sinCodigo]],
    consentimiento: [false],
  });
  readonly bajaForm = this.fb.group({
    motivo: [
      '',
      [Validators.required, Validators.minLength(5), Validators.maxLength(300), sinCodigo],
    ],
  });
  readonly asociarForm = this.fb.group({
    usuarioId: [0, Validators.min(1)],
    socioId: [0, Validators.min(1)],
  });

  ngOnInit(): void {
    const params = this.route.snapshot.queryParamMap;
    const estado = params.get('estado') as EstadoReferido | null;
    if (estado && ESTADOS.includes(estado)) this.filtros.update((f) => ({ ...f, estado }));
    void this.cargar();
    if (!this.session.esAdmin())
      firstValueFrom(this.api.campaniasVigentes())
        .then((r) => this.campanias.set(r.items))
        .catch(() => this.campanias.set([]));
    // «Nuevo referido» del menú o de la barra superior: abre la invitación aunque ya estés en esta página.
    this.route.queryParamMap.pipe(takeUntilDestroyed(this.destroyRef)).subscribe((q) => {
      if (!q.has('nuevo') || !(this.session.esAdmin() || this.session.usuario()?.cuentaVerificada)) return;
      this.nuevoReferido();
      void this.router.navigate([], { relativeTo: this.route, queryParams: { nuevo: null }, queryParamsHandling: 'merge', replaceUrl: true });
    });
  }
  ngOnDestroy(): void {
    clearTimeout(this.busquedaTimer);
  }

  async cargar(): Promise<void> {
    const consulta = ++this.consulta;
    this.cargando.set(true);
    this.error.set('');
    try {
      const datos = await firstValueFrom(this.api.listar(this.filtros()));
      if (consulta === this.consulta) this.datos.set(datos);
    } catch (error) {
      if (consulta === this.consulta) this.error.set(leerError(error).mensaje);
    } finally {
      if (consulta === this.consulta) this.cargando.set(false);
    }
  }

  filtrar(cambio: Partial<FiltroReferidos>): void {
    this.filtros.update((f) => ({ ...f, ...cambio, pagina: cambio.pagina ?? 1 }));
    void this.cargar();
  }
  buscar(valor: string): void {
    clearTimeout(this.busquedaTimer);
    this.busquedaTimer = setTimeout(() => this.filtrar({ buscar: valor.trim() }), 300);
  }
  limpiarFiltros(): void {
    this.filtrar({ estado: '', buscar: '', desde: '', hasta: '', campania: '', provincia: '' });
  }

  /** HU-011: solo los Iniciales cargados a mano y sin cuenta se corrigen; el estado no se edita. */
  puedeEditar(ref: Referido): boolean {
    return ref.editable === true;
  }
  puedeDarDeBaja(ref: Referido): boolean {
    return this.session.esAdmin() || ESTADOS_EN_CURSO.includes(ref.estado);
  }

  /* ---------- Errores por campo: causa y corrección (RF-49-2) ---------- */
  private reiniciarErrores(): void {
    this.enviado.set(false);
    this.erroresServidor.set({});
    this.errorModal.set('');
  }
  errorReferido(
    campo: 'nombre' | 'correo' | 'celular' | 'notas' | 'consentimiento',
  ): string | null {
    const servidor = this.erroresServidor()[campo];
    if (servidor) return servidor;
    if (!this.enviado()) return null;
    const c = this.form.controls[campo];
    switch (campo) {
      case 'nombre':
        if (c.hasError('codigo')) return MENSAJE_SIN_CODIGO;
        return c.invalid
          ? 'Falta el apellido. Escribe nombre y apellido, por ejemplo Carlos Torres.'
          : null;
      case 'correo':
        return c.invalid
          ? 'El correo está incompleto. Escríbelo completo, por ejemplo nombre@correo.com.'
          : null;
      case 'celular':
        return c.invalid ? 'Usa 10 dígitos que empiecen por 09, por ejemplo 0991234567.' : null;
      case 'notas':
        if (c.hasError('codigo')) return MENSAJE_SIN_CODIGO;
        return c.invalid ? 'Acorta la nota a 500 caracteres como máximo.' : null;
      case 'consentimiento':
        return !this.seleccionado() && !c.value
          ? 'Marca la casilla para confirmar que la persona te autorizó a compartir sus datos.'
          : null;
    }
  }
  errorBaja(): string | null {
    const servidor = this.erroresServidor()['motivo'];
    if (servidor) return servidor;
    const c = this.bajaForm.controls.motivo;
    if (!this.enviado() || c.valid) return null;
    if (c.hasError('codigo')) return MENSAJE_SIN_CODIGO;
    return 'Escribe el motivo con al menos 5 caracteres, por ejemplo: Datos duplicados.';
  }
  errorAsociar(campo: 'usuarioId' | 'socioId'): string | null {
    const servidor = this.erroresServidor()[campo];
    if (servidor) return servidor;
    if (!this.enviado() || this.asociarForm.controls[campo].valid) return null;
    return campo === 'usuarioId'
      ? 'Elige a la persona que se registró sin código.'
      : 'Elige al socio que la recomendó.';
  }

  /* ---------- Modales ---------- */
  /** «Nuevo referido»: el socio comparte su enlace o QR; la administración registra los datos. */
  nuevoReferido(): void {
    if (this.session.esAdmin()) {
      void this.abrirFormulario();
      return;
    }
    this.reiniciarErrores();
    this.modal.set('invitar');
    setTimeout(() => document.getElementById('invitarTitulo')?.focus(), 30);
  }
  async abrirFormulario(ref?: Referido): Promise<void> {
    this.reiniciarErrores();
    this.seleccionado.set(ref ?? null);
    this.form.reset({ nombre: '', correo: '', celular: '', notas: '', consentimiento: false });
    this.modal.set('form');
    if (!ref) return;
    // El socio solo ve el nombre de pila en la lista: los datos completos que él cargó se piden aparte.
    this.cargandoFormulario.set(true);
    try {
      const datos = await firstValueFrom(this.api.obtener(ref.id));
      this.form.patchValue({
        nombre: datos.nombre,
        correo: datos.correo,
        celular: datos.celular,
        notas: datos.notas ?? '',
      });
    } catch (error) {
      this.errorModal.set(leerError(error).mensaje);
    } finally {
      this.cargandoFormulario.set(false);
    }
  }
  abrirBaja(ref: Referido): void {
    this.reiniciarErrores();
    this.seleccionado.set(ref);
    this.bajaForm.reset({ motivo: '' });
    this.modal.set('baja');
  }
  async abrirAsociar(): Promise<void> {
    this.reiniciarErrores();
    this.asociarForm.reset({ usuarioId: 0, socioId: 0 });
    this.asociables.set(null);
    this.modal.set('asociar');
    try {
      this.asociables.set(await firstValueFrom(this.api.asociables()));
    } catch (error) {
      this.errorModal.set(leerError(error).mensaje);
    }
  }
  cerrarModal(): void {
    if (!this.ocupado()) this.modal.set(null);
  }

  private async ejecutar(accion: () => Promise<string>): Promise<void> {
    if (this.ocupado()) return;
    this.ocupado.set(true);
    this.erroresServidor.set({});
    this.errorModal.set('');
    try {
      const mensaje = await accion();
      this.modal.set(null);
      this.avisos.exito(mensaje);
      await this.cargar();
    } catch (error) {
      const e = leerError(error);
      this.erroresServidor.set(e.campos);
      this.errorModal.set(e.mensaje);
      this.avisos.error(e.mensaje);
    } finally {
      this.ocupado.set(false);
    }
  }

  async guardar(): Promise<void> {
    this.enviado.set(true);
    const nuevo = !this.seleccionado();
    if (this.form.invalid || (nuevo && !this.form.controls.consentimiento.value)) return;
    const datos = this.form.getRawValue();
    await this.ejecutar(async () => {
      const ref = this.seleccionado();
      if (ref) {
        await firstValueFrom(this.api.editar(ref.id, datos));
        return 'Referido actualizado. Su validación automática se volvió a ejecutar.';
      }
      await firstValueFrom(this.api.crear({ ...datos, consentimiento: true }));
      return '¡Una nueva conexión! Tu referido fue registrado.';
    });
  }
  async darDeBaja(): Promise<void> {
    this.enviado.set(true);
    const ref = this.seleccionado();
    if (this.bajaForm.invalid || !ref) return;
    await this.ejecutar(async () => {
      await firstValueFrom(this.api.darDeBaja(ref.id, this.bajaForm.controls.motivo.value.trim()));
      return 'Referido dado de baja. Su historial se conserva en la bitácora.';
    });
  }
  async asociar(): Promise<void> {
    this.enviado.set(true);
    if (this.asociarForm.invalid) return;
    const { usuarioId, socioId } = this.asociarForm.getRawValue();
    await this.ejecutar(async () => {
      await firstValueFrom(this.api.asociar(Number(usuarioId), Number(socioId)));
      return 'Asociación registrada correctamente.';
    });
  }

  async exportar(): Promise<void> {
    try {
      const archivo = await firstValueFrom(this.api.exportar(this.filtros()));
      const url = URL.createObjectURL(archivo);
      const a = document.createElement('a');
      a.href = url;
      a.download = 'SUMA-referidos.csv';
      a.click();
      setTimeout(() => URL.revokeObjectURL(url), 0);
      this.avisos.exito('Listado de referidos en curso exportado.');
    } catch (error) {
      this.avisos.error(leerError(error).mensaje);
    }
  }
}
