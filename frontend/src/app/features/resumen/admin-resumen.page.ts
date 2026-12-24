import { DatePipe, DecimalPipe } from '@angular/common';
import { Component, OnInit, computed, inject, signal } from '@angular/core';
import { RouterLink } from '@angular/router';
import { Observable, catchError, firstValueFrom, of } from 'rxjs';
import { SessionStore } from '../../core/auth/session.store';
import { leerError } from '../../core/http/api-error';
import { ESTADOS, ETIQUETAS_ESTADO, EstadoVerificaciones, Modulo, Tablero } from '../../core/models/domain';
import { ContarDirective } from '../../shared/contador/contar.directive';
import { IconoMarcaComponent } from '../../shared/icono-marca/icono-marca.component';
import { diaMes, haceCuanto } from '../comunidad/comunidad.api';
import { ResumenApi } from './resumen.api';

type Tendencia = 'sube' | 'baja' | 'igual';
interface Cifra {
  icono: string;
  etiqueta: string;
  modulo: Modulo;
  ruta: string;
  filtro?: Record<string, string>;
  valor?: number;
  unidad?: string;
  detalle?: string;
  tendencia?: Tendencia;
}

const DIA_HORA = new Intl.DateTimeFormat('es-EC', {
  day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit', hour12: false, timeZone: 'America/Guayaquil',
});
const saludar = (hora: number) => (hora < 12 ? 'Buenos días' : hora < 19 ? 'Buenas tardes' : 'Buenas noches');
const plural = (n: number, uno: string, varios: string) => `${n} ${n === 1 ? uno : varios}`;
/** Compara con la semana anterior en palabras: la flecha y el color solo acompañan. */
const comparar = (actual = 0, anterior = 0): { tendencia: Tendencia; detalle: string } => {
  const diferencia = actual - anterior;
  if (!diferencia) return { tendencia: 'igual', detalle: 'Igual que la semana anterior' };
  return diferencia > 0
    ? { tendencia: 'sube', detalle: `${diferencia} más que la semana anterior` }
    : { tendencia: 'baja', detalle: `${-diferencia} menos que la semana anterior` };
};

/** Portada de administración: lo pendiente, las cifras de la semana y la conexión con la Cooperativa. */
@Component({
  selector: 'app-admin-resumen',
  imports: [RouterLink, IconoMarcaComponent, ContarDirective, DatePipe, DecimalPipe],
  templateUrl: './admin-resumen.page.html',
  styleUrl: './admin-resumen.page.css',
})
export class AdminResumenPage implements OnInit {
  private readonly api = inject(ResumenApi);
  protected readonly session = inject(SessionStore);
  protected readonly hoy = new Intl.DateTimeFormat('es-EC', { weekday: 'long', day: 'numeric', month: 'long' }).format();
  protected readonly saludo = saludar(new Date().getHours());
  protected readonly nombre = computed(() => this.session.usuario()?.nombre.trim().split(/\s+/)[0]);
  protected readonly tablero = signal<Tablero | null>(null);
  protected readonly conexion = signal<EstadoVerificaciones | null>(null);
  protected readonly correosSinEntregar = signal<number | null>(null);
  protected readonly cargando = signal(true);
  protected readonly error = signal(false);
  protected readonly verificando = signal(false);
  protected readonly avisoConexion = signal('');
  protected readonly hace = haceCuanto;
  protected readonly diaMes = diaMes;
  protected readonly diaHora = (fecha: string) => DIA_HORA.format(new Date(fecha));

  ngOnInit(): void {
    void this.cargarIndicadores();
  }

  protected async cargarIndicadores(): Promise<void> {
    this.cargando.set(true);
    this.error.set(false);
    // Lo secundario no detiene la página: si falla, solo falta su dato.
    const opcional = <T>(modulo: Modulo, pedir: () => Observable<T>) =>
      firstValueFrom(this.session.puede(modulo) ? pedir().pipe(catchError(() => of(null))) : of(null));
    try {
      const [tablero, conexion, correos] = await Promise.all([
        firstValueFrom(this.api.indicadores()),
        opcional('usuarios', this.api.verificaciones),
        opcional('configuracion', this.api.correos),
      ]);
      this.tablero.set(tablero);
      this.conexion.set(conexion);
      this.correosSinEntregar.set(correos ? correos.atrasados + correos.reenviables : null);
    } catch {
      this.error.set(true);
    } finally {
      this.cargando.set(false);
    }
  }

  /** Adelanta la revisión; el resultado lo decide la Cooperativa (RNF-12). */
  protected async verificar(): Promise<void> {
    this.verificando.set(true);
    this.avisoConexion.set('');
    try {
      const r = await firstValueFrom(this.api.verificarAhora());
      this.avisoConexion.set(
        !r.completa
          ? 'La Cooperativa no respondió por todas las personas.'
          : r.nuevosSocios
            ? `Listo: ${plural(r.nuevosSocios, 'cuenta confirmada', 'cuentas confirmadas')}.`
            : 'Listo: no hay cuentas nuevas.',
      );
      await this.cargarIndicadores();
    } catch (error) {
      this.avisoConexion.set(leerError(error).mensaje);
    } finally {
      this.verificando.set(false);
    }
  }

  /* ---------- Portada ---------- */
  protected readonly serie = computed(() => this.tablero()?.portada.semanas ?? []);
  protected readonly frase = computed(() => {
    const semana = this.serie().at(-1);
    if (!semana) return 'Este es el resumen de tu comunidad.';
    const partes = [
      semana.nuevos ? `${plural(semana.nuevos, 'persona nueva', 'personas nuevas')}` : '',
      semana.referidos ? `${plural(semana.referidos, 'referido', 'referidos')}` : '',
    ].filter(Boolean);
    return partes.length
      ? `En los últimos 7 días sumamos ${partes.join(' y ')}.`
      : 'En los últimos 7 días no hubo personas nuevas ni referidos.';
  });

  /* ---------- Por atender ---------- */
  private readonly pendientes = computed(() => {
    const t = this.tablero();
    const p = t?.portada.pendientes;
    return [
      { icono: 'publicaciones', texto: 'Contenido por moderar', cantidad: p?.moderar ?? 0, modulo: 'publicaciones' as Modulo },
      { icono: 'recompensas', texto: 'Canjes por entregar', cantidad: p?.canjes ?? 0, modulo: 'recompensas' as Modulo },
      { icono: 'oportunidades', texto: 'Solicitudes de contacto', cantidad: p?.contactos ?? 0, modulo: 'oportunidades' as Modulo },
      { icono: 'reintento', texto: 'Validaciones en reintento', cantidad: t?.incidenciasTecnicas ?? 0, modulo: 'referidos' as Modulo },
      ...(this.correosSinEntregar() === null
        ? []
        : [{ icono: 'correo', texto: 'Correos sin entregar', cantidad: this.correosSinEntregar()!, modulo: 'configuracion' as Modulo }]),
    ];
  });
  protected readonly porAtender = computed(() => this.pendientes().filter((p) => p.cantidad));
  protected readonly totalPendientes = computed(() => this.pendientes().reduce((suma, p) => suma + p.cantidad, 0));
  protected readonly alDia = computed(() =>
    this.pendientes()
      .filter((p) => !p.cantidad)
      .map((p) => p.texto.toLowerCase())
      .join(', '),
  );

  /* ---------- Cifras ---------- */
  protected readonly cifras = computed((): Cifra[] => {
    const t = this.tablero();
    const [anterior, actual] = this.serie().slice(-2);
    const total = t ? ESTADOS.reduce((suma, e) => suma + t.estados[e], 0) : 0;
    const exitosos = t?.estados.EXITOSO ?? 0;
    return [
      {
        icono: 'usuarios', etiqueta: 'En la comunidad', modulo: 'usuarios', ruta: '/panel/usuarios',
        valor: t?.sociosActivos,
        detalle: actual?.nuevos ? `${plural(actual.nuevos, 'nueva', 'nuevas')} en 7 días` : 'Sin personas nuevas en 7 días',
        tendencia: actual?.nuevos ? 'sube' : 'igual',
      },
      {
        icono: 'pulso', etiqueta: 'Activas en 7 días', modulo: 'panel', ruta: '/panel/indicadores',
        valor: actual?.activos, ...comparar(actual?.activos, anterior?.activos),
      },
      {
        icono: 'referidos', etiqueta: 'Referidos en 7 días', modulo: 'referidos', ruta: '/panel/referidos',
        valor: actual?.referidos, ...comparar(actual?.referidos, anterior?.referidos),
      },
      {
        icono: 'listo', etiqueta: 'Referidos exitosos', modulo: 'referidos', ruta: '/panel/referidos', filtro: { estado: 'EXITOSO' },
        valor: t ? (total ? Math.round((exitosos / total) * 100) : 0) : undefined, unidad: ' %',
        detalle: total ? `${exitosos} de ${plural(total, 'registrado', 'registrados')}` : 'Aún no hay referidos',
      },
    ];
  });

  /* ---------- Gráfico ---------- */
  /** Semana que la persona señala; sin señalar, la más reciente. */
  protected readonly elegida = signal<number | null>(null);
  protected readonly indice = computed(() => this.elegida() ?? this.serie().length - 1);
  protected readonly semana = computed(() => this.serie()[this.indice()]);
  /** Tope del eje: el menor múltiplo de 4 que contiene todos los valores. */
  private readonly tope = computed(() => Math.max(4, Math.ceil(Math.max(0, ...this.serie().flatMap((f) => [f.referidos, f.activos])) / 4) * 4));
  protected readonly escala = computed(() => [4, 3, 2, 1, 0].map((n) => (this.tope() / 4) * n));
  protected readonly trazos = computed(() => {
    const serie = this.serie();
    if (serie.length < 2) return null;
    const trazar = (campo: 'referidos' | 'activos') => {
      const puntos = serie.map((fila, i) => ({ x: (100 * (i + 0.5)) / serie.length, y: 100 - (100 * fila[campo]) / this.tope() }));
      return { puntos, linea: 'M' + puntos.map(({ x, y }) => `${x} ${y}`).join('L') };
    };
    const activos = trazar('activos');
    return {
      activos,
      referidos: trazar('referidos'),
      area: `${activos.linea}L${activos.puntos.at(-1)!.x} 100L${activos.puntos[0].x} 100Z`,
    };
  });

  /* ---------- Referidos, vínculo y participación ---------- */
  protected readonly embudo = computed(() => {
    const estados = this.tablero()?.estados;
    const mayor = Math.max(1, ...ESTADOS.map((e) => estados?.[e] ?? 0));
    return ESTADOS.map((e) => ({
      etiqueta: ETIQUETAS_ESTADO[e], valor: estados?.[e] ?? 0,
      porcentaje: (100 * (estados?.[e] ?? 0)) / mayor, logro: e === 'EXITOSO',
    }));
  });
  protected readonly vinculos = computed(() => {
    const v = this.tablero()?.portada.vinculos;
    return [
      { clave: 'socios', etiqueta: 'Socios', ayuda: 'Con cuenta verificada y certificados de aportación', valor: v?.socios ?? 0 },
      { clave: 'clientes', etiqueta: 'Clientes', ayuda: 'Con cuenta verificada', valor: v?.clientes ?? 0 },
      { clave: 'sin-cuenta', etiqueta: 'Sin cuenta verificada', ayuda: 'Aún no la abren o no la han verificado', valor: v?.sinCuenta ?? 0 },
    ];
  });
  protected readonly participacion = computed(() =>
    (this.tablero()?.participacion ?? [])
      .filter((p) => p.participantes)
      .sort((a, b) => b.participantes - a.participantes)
      .slice(0, 4),
  );
}
