import { DatePipe } from '@angular/common';
import { Component, OnInit, inject, signal } from '@angular/core';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { firstValueFrom } from 'rxjs';
import { AuthApi } from '../../core/auth/auth.api';
import { leerError } from '../../core/http/api-error';
import {
  Campania,
  DatosCampania,
  ETIQUETAS_CAMPANIA,
  EstadoCampania,
  Pagina,
  TRANSICIONES_CAMPANIA,
} from '../../core/models/domain';
import { AvisoService } from '../../core/ui/aviso.service';
import { CampoComponent } from '../../shared/campo/campo.component';
import { IconComponent } from '../../shared/icon/icon.component';
import { ModalComponent } from '../../shared/modal/modal.component';
import { PaginadorComponent } from '../../shared/paginador/paginador.component';
import { MENSAJE_SIN_CODIGO, sinCodigo } from '../../shared/validacion';
import { AdministracionApi } from '../administracion/administracion.api';

type CampoCampania = keyof DatosCampania;

/** Fecha calendario de Ecuador continental (UTC−5) en formato AAAA-MM-DD. */
const hoy = () => new Date(Date.now() - 5 * 3_600_000).toISOString().slice(0, 10);

/**
 * Campañas de referidos (HU-025 crear y configurar, HU-026 activar, pausar o finalizar).
 * RF-13-1 a RF-13-7. El servidor repite todas las validaciones (RNF-12).
 */
@Component({
  selector: 'app-campanias-page',
  imports: [
    DatePipe,
    ReactiveFormsModule,
    CampoComponent,
    IconComponent,
    ModalComponent,
    PaginadorComponent,
  ],
  templateUrl: './campanias.page.html',
})
export class CampaniasPage implements OnInit {
  private api = inject(AdministracionApi);
  private auth = inject(AuthApi);
  private avisos = inject(AvisoService);
  private fb = inject(FormBuilder).nonNullable;

  readonly etiquetas = ETIQUETAS_CAMPANIA;
  readonly estados = Object.keys(ETIQUETAS_CAMPANIA) as EstadoCampania[];
  readonly provincias = signal<string[]>([]);
  readonly datos = signal<Pagina<Campania> | null>(null);
  readonly filtroEstado = signal<EstadoCampania | ''>('');
  readonly pagina = signal(1);
  readonly cargando = signal(true);
  readonly error = signal('');
  readonly modal = signal<'form' | 'estado' | null>(null);
  readonly seleccionada = signal<Campania | null>(null);
  readonly destino = signal<EstadoCampania | null>(null);
  readonly ocupado = signal(false);
  readonly enviado = signal(false);
  readonly erroresServidor = signal<Record<string, string>>({});
  readonly errorModal = signal('');
  readonly elegidas = signal<string[]>([]);
  readonly hoy = hoy();

  readonly form = this.fb.group({
    titulo: ['', [Validators.required, Validators.maxLength(100), sinCodigo]],
    descripcion: ['', [Validators.maxLength(500), sinCodigo]],
    inicio: [hoy(), Validators.required],
    fin: ['', Validators.required],
    puntosSocio: [100, [Validators.required, Validators.min(1), Validators.max(10000)]],
    puntosReferido: [100, [Validators.required, Validators.min(1), Validators.max(10000)]],
  });

  ngOnInit(): void {
    firstValueFrom(this.auth.provincias())
      .then((lista) => this.provincias.set(lista))
      .catch(() => this.provincias.set([]));
    void this.cargar();
  }

  async cargar(): Promise<void> {
    this.cargando.set(true);
    this.error.set('');
    try {
      this.datos.set(await firstValueFrom(this.api.campanias(this.pagina(), this.filtroEstado())));
    } catch (error) {
      this.error.set(leerError(error).mensaje);
    } finally {
      this.cargando.set(false);
    }
  }
  filtrar(estado: EstadoCampania | ''): void {
    this.filtroEstado.set(estado);
    this.pagina.set(1);
    void this.cargar();
  }
  irA(pagina: number): void {
    this.pagina.set(pagina);
    void this.cargar();
  }

  transiciones(c: Campania): EstadoCampania[] {
    return TRANSICIONES_CAMPANIA[c.estado];
  }
  accion(estado: EstadoCampania, actual: EstadoCampania): string {
    if (estado === 'ACTIVA') return actual === 'PAUSADA' ? 'Reanudar' : 'Activar';
    return estado === 'PAUSADA' ? 'Pausar' : 'Finalizar';
  }

  /* ---------- Formulario (HU-025) ---------- */
  abrirFormulario(c?: Campania): void {
    this.enviado.set(false);
    this.erroresServidor.set({});
    this.errorModal.set('');
    this.seleccionada.set(c ?? null);
    this.form.reset({
      titulo: c?.titulo ?? '',
      descripcion: c?.descripcion ?? '',
      inicio: c?.inicio ?? hoy(),
      fin: c?.fin ?? '',
      puntosSocio: c?.puntosSocio ?? 100,
      puntosReferido: c?.puntosReferido ?? 100,
    });
    this.elegidas.set(c ? [...c.provincias] : []);
    this.modal.set('form');
  }
  alternarProvincia(provincia: string, marcada: boolean): void {
    this.elegidas.update((lista) =>
      marcada ? [...new Set([...lista, provincia])] : lista.filter((p) => p !== provincia),
    );
  }
  errorCampo(campo: CampoCampania): string | null {
    const servidor = this.erroresServidor()[campo];
    if (servidor) return servidor;
    if (!this.enviado()) return null;
    if (campo === 'provincias') {
      const n = this.elegidas().length;
      return n < 1 || n > 8 ? 'Elige entre 1 y 8 provincias.' : null;
    }
    const c = this.form.controls[campo];
    if (campo === 'fin') {
      if (c.invalid) return 'Elige la fecha de fin.';
      return c.value <= this.form.controls.inicio.value
        ? 'La fecha de fin debe ser posterior a la de inicio.'
        : null;
    }
    if (c.valid) return null;
    if (c.hasError('codigo')) return MENSAJE_SIN_CODIGO;
    switch (campo) {
      case 'titulo':
        return 'Escribe un título de hasta 100 caracteres. Ej. Loja suma en diciembre';
      case 'descripcion':
        return 'Acorta la descripción a 500 caracteres.';
      case 'inicio':
        return 'Elige la fecha de inicio.';
      default:
        return 'Escribe un número entero entre 1 y 10 000.';
    }
  }
  private formularioValido(): boolean {
    return (['titulo', 'descripcion', 'inicio', 'fin', 'provincias', 'puntosSocio', 'puntosReferido'] as const).every(
      (campo) => !this.errorCampo(campo),
    );
  }
  async guardar(): Promise<void> {
    this.enviado.set(true);
    this.erroresServidor.set({});
    if (!this.formularioValido() || this.ocupado()) return;
    const valores = this.form.getRawValue();
    const datos: DatosCampania = {
      ...valores,
      titulo: valores.titulo.trim(),
      descripcion: valores.descripcion.trim(),
      puntosSocio: Number(valores.puntosSocio),
      puntosReferido: Number(valores.puntosReferido),
      provincias: this.elegidas(),
    };
    this.ocupado.set(true);
    this.errorModal.set('');
    try {
      const actual = this.seleccionada();
      if (actual) await firstValueFrom(this.api.editarCampania(actual.id, datos));
      else await firstValueFrom(this.api.crearCampania(datos));
      this.modal.set(null);
      this.avisos.exito(actual ? 'Campaña actualizada.' : 'Campaña creada en Borrador. Actívala cuando esté lista.');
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

  /* ---------- Estado (HU-026) ---------- */
  confirmarEstado(c: Campania, estado: EstadoCampania): void {
    this.seleccionada.set(c);
    this.destino.set(estado);
    this.errorModal.set('');
    this.modal.set('estado');
  }
  async cambiarEstado(): Promise<void> {
    const c = this.seleccionada();
    const estado = this.destino();
    if (!c || !estado || this.ocupado()) return;
    this.ocupado.set(true);
    this.errorModal.set('');
    try {
      const r = await firstValueFrom(this.api.cambiarEstadoCampania(c.id, estado));
      this.modal.set(null);
      this.avisos.exito(
        estado === 'ACTIVA' && r.avisados
          ? `Campaña activa. Avisamos a ${r.avisados} persona(s) de sus provincias.`
          : `Campaña ${this.etiquetas[estado].toLowerCase()}.`,
      );
      await this.cargar();
    } catch (error) {
      const e = leerError(error);
      this.errorModal.set(e.mensaje);
      this.avisos.error(e.mensaje);
    } finally {
      this.ocupado.set(false);
    }
  }
  cerrar(): void {
    if (!this.ocupado()) this.modal.set(null);
  }
}
