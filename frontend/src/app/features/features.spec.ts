import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { Component, Type, signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { SessionStore } from '../core/auth/session.store';
import { Interfaz, ItemMenu, Modulo, PaginaReferidos, Rol, Usuario } from '../core/models/domain';
import { ComunidadShellComponent } from '../layout/comunidad-shell.component';
import { ShellComponent } from '../layout/shell.component';
import { CampoComponent } from '../shared/campo/campo.component';
import { ConfiguracionPage } from './administracion/configuracion.page';
import { CampaniasPage } from './campanias/campanias.page';
import { MuroComponent } from './comunidad/muro.component';
import { NotificacionesStore } from './notificaciones/notificaciones.store';
import { PuntosPage } from './puntos/puntos.page';
import { RecompensasPage } from './recompensas/recompensas.page';
import { ReferidosPage } from './referidos/referidos.page';
import { GestorPage } from './resumen/gestor.page';

/** jsdom no incluye EventSource: este doble permite simular lo que envía el servidor. */
class FuenteFalsa {
  static readonly CLOSED = 2;
  static actual: FuenteFalsa;
  readyState = 1;
  onopen?: () => void;
  onmessage?: () => void;
  onerror?: () => void;
  constructor() {
    FuenteFalsa.actual = this;
  }
  close(): void {
    this.readyState = FuenteFalsa.CLOSED;
  }
}
beforeEach(() => vi.stubGlobal('EventSource', FuenteFalsa));
afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllGlobals();
});

describe('Avisos en vivo (RF-39)', () => {
  const bandeja = (sinLeer: number) => ({ items: [], total: sinLeer, pagina: 1, porPagina: 20, sinLeer });
  const url = '/api/v1/notificaciones/bandeja?pagina=1';

  it('consulta la bandeja solo cuando el servidor avisa y cierra la conexión al salir', async () => {
    vi.useFakeTimers();
    const http = setup('ADMIN');
    const fixture = TestBed.createComponent(ShellComponent);
    const store = TestBed.inject(NotificacionesStore);
    const fuente = FuenteFalsa.actual;
    fuente.onopen?.();
    http.expectOne(url).flush(bandeja(0));
    await vi.advanceTimersByTimeAsync(30_000);
    http.expectNone(url);

    fuente.onmessage?.();
    fuente.onmessage?.();
    await vi.advanceTimersByTimeAsync(1_000);
    http.expectOne(url).flush(bandeja(2));
    await vi.advanceTimersByTimeAsync(0);
    expect(store.sinLeer()).toBe(2);

    fixture.destroy();
    expect(fuente.readyState).toBe(FuenteFalsa.CLOSED);
  });

  it('sin conexión en vivo, consulta cada minuto y se detiene si terminó la sesión', async () => {
    vi.useFakeTimers();
    const http = setup('ADMIN');
    const fixture = TestBed.createComponent(ShellComponent);
    FuenteFalsa.actual.close();
    FuenteFalsa.actual.onerror?.();
    http.expectOne(url).flush(bandeja(1));
    await vi.advanceTimersByTimeAsync(60_000);
    http.expectOne(url).flush({ detail: 'Tu sesión terminó.' }, { status: 401, statusText: 'Unauthorized' });
    await vi.advanceTimersByTimeAsync(120_000);
    http.expectNone(url);
    fixture.destroy();
  });
});

describe('Inicio del gestor', () => {
  it('muestra sus contenidos reales y solamente accesos autorizados', async () => {
    const http = setup('GESTOR');
    const fixture = TestBed.createComponent(GestorPage);
    fixture.detectChanges();
    http.expectOne('/api/v1/gestion/portada').flush({
      publicaciones: 7,
      juegos: 2,
      capacitaciones: 3,
      talleres: 1,
      borradores: 4,
      recientes: [{ tipo: 'Juego', titulo: 'Arma tu presupuesto', estado: 'BORRADOR', fecha: '2026-12-01T15:00:00.000Z' }],
      proximos: [],
      participacion: [
        { dia: '2026-12-01', total: 2 },
        { dia: '2026-12-02', total: 5 },
      ],
    });
    await fixture.whenStable();
    fixture.detectChanges();
    const texto: string = fixture.nativeElement.textContent;
    expect(texto).toContain('Hola, Persona');
    expect(texto).toContain('3 capacitaciones · 1 talleres próximos');
    expect(texto).toContain('Arma tu presupuesto');
    expect(fixture.componentInstance.totalSemana()).toBe(7);
    const links = Array.from<HTMLAnchorElement>(fixture.nativeElement.querySelectorAll('a'));
    expect(links.map((a) => a.getAttribute('href'))).toEqual(['/panel/aprende', '/panel/publicaciones']);
    fixture.destroy();
  });
});

describe('Muro y recompensas', () => {
  const publicacion = {
    id: 9, autor: 'Ana P.', oficial: false, categoria: 'COMUNIDAD', titulo: '', texto: 'Hola a todos', imagenId: null, portada: null,
    enlace: null, enlaceTexto: null, fijada: false, fijadaHasta: null, creadoEn: new Date().toISOString(), editada: false,
    meGusta: false, reportada: false, mia: false, reacciones: 2, comentarios: 0,
  };
  it('HU-047 / HU-048: carga el muro y guarda la reacción en el servidor', async () => {
    const http = setup('SOCIO');
    const fixture = TestBed.createComponent(MuroComponent);
    fixture.detectChanges();
    http.expectOne((r) => r.url === '/api/v1/muro').flush({ items: [publicacion], total: 1, pagina: 1, porPagina: 10, motivos: { SPAM: 'Spam' }, gestion: false, modera: false });
    await fixture.whenStable();
    fixture.detectChanges();
    const el: HTMLElement = fixture.nativeElement;
    expect(el.textContent).toContain('Hola a todos');
    expect(el.textContent).not.toContain('Eliminar');
    el.querySelector<HTMLButtonElement>('[aria-label="Me gusta, 2"]')!.click();
    const peticion = http.expectOne('/api/v1/muro/9/reaccion');
    expect(peticion.request.body).toEqual({ meGusta: true });
    peticion.flush({ meGusta: true, reacciones: 3 });
    await fixture.whenStable();
    fixture.detectChanges();
    expect(el.querySelector('[aria-label="Me gusta, 3"]')?.getAttribute('aria-pressed')).toBe('true');
    fixture.destroy();
  });
  it('HU-045: el canje pide confirmación y muestra el código', async () => {
    const http = setup('SOCIO');
    const fixture = TestBed.createComponent(RecompensasPage);
    fixture.detectChanges();
    const catalogo = {
      gestion: false, saldo: 100, temporada: { nombre: 'Temporada 1', diasRestantes: 20 }, puedeCanjear: true, meta: null,
      estados: { PENDIENTE: 'Pendiente', LISTO: 'Listo para retiro', ENTREGADO: 'Entregado' },
      items: [
        { id: 1, nombre: 'Termo', descripcion: '', costo: 80, stock: 5, imagenId: null, favorito: false, faltan: 0 },
        { id: 2, nombre: 'Camiseta', descripcion: '', costo: 250, stock: 5, imagenId: null, favorito: false, faltan: 150 },
      ],
    };
    http.expectOne('/api/v1/recompensas').flush(catalogo);
    http.expectOne('/api/v1/canjes/mios').flush({ items: [] });
    // Las dos respuestas se esperan juntas (Promise.all).
    await new Promise((listo) => setTimeout(listo));
    await fixture.whenStable();
    fixture.detectChanges();
    const boton = (texto: string) =>
      Array.from<HTMLButtonElement>(fixture.nativeElement.querySelectorAll('button')).find((b) => b.textContent?.trim() === texto);
    expect(boton('Te faltan 150 pts')?.disabled).toBe(true);
    boton('Canjear')!.click();
    fixture.detectChanges();
    http.expectNone('/api/v1/premios/1/canje');
    boton('Confirmar canje')!.click();
    http.expectOne('/api/v1/premios/1/canje').flush({ id: 1, codigo: 'ABCD2345', premio: 'Termo', costo: 80, estado: 'PENDIENTE', creadoEn: new Date().toISOString() });
    await fixture.whenStable();
    fixture.detectChanges();
    expect(fixture.nativeElement.textContent).toContain('ABCD2345');
    fixture.destroy();
  });
});

/** Catálogo de módulos tal como lo entrega el servidor (tabla Modulo). */
const CATALOGO: ItemMenu[] = [
  { id: 'panel', etiqueta: 'Resumen', grupo: 'Tu espacio', icono: 'panel', disponible: true },
  { id: 'referidos', etiqueta: 'Referidos', grupo: 'Tu espacio', icono: 'referidos', disponible: true },
  { id: 'aprende', etiqueta: 'Capacitaciones y talleres', grupo: 'Comunidad', icono: 'book', disponible: false },
  { id: 'publicaciones', etiqueta: 'Publicaciones', grupo: 'Contenidos', icono: 'post', disponible: false },
  { id: 'usuarios', etiqueta: 'Usuarios', grupo: 'Administración', icono: 'usuarios', disponible: true },
  { id: 'actividad', etiqueta: 'Registro de actividad', grupo: 'Administración', icono: 'actividad', disponible: true },
  { id: 'configuracion', etiqueta: 'Configuración', grupo: 'Administración', icono: 'configuracion', disponible: true },
  { id: 'notificaciones', etiqueta: 'Notificaciones', grupo: 'Comunidad', icono: 'notificaciones', disponible: true },
  { id: 'ayuda', etiqueta: 'Centro de ayuda', grupo: 'Comunidad', icono: 'ayuda', disponible: true },
];
const PERFILES: Record<string, { modulos: Modulo[]; esAdmin: boolean; interfaz: Interfaz; rolNombre: string }> = {
  ADMIN: {
    modulos: ['panel', 'referidos', 'usuarios', 'actividad', 'configuracion', 'notificaciones', 'ayuda'],
    esAdmin: true,
    interfaz: 'ADMINISTRACION',
    rolNombre: 'Administrador',
  },
  GESTOR: {
    modulos: ['panel', 'aprende', 'publicaciones', 'notificaciones', 'ayuda'],
    esAdmin: false,
    interfaz: 'ADMINISTRACION',
    rolNombre: 'Gestor de contenidos',
  },
  SOCIO: {
    modulos: ['panel', 'referidos', 'aprende', 'notificaciones', 'ayuda'],
    esAdmin: false,
    interfaz: 'COMUNIDAD',
    rolNombre: 'Socio',
  },
};
const usuario = (rol: Rol): Usuario => {
  const perfil = PERFILES[rol];
  return {
    id: 1,
    nombre: 'Persona Prueba',
    correo: 'persona@suma.ec',
    rol,
    activo: true,
    ...perfil,
    menu: CATALOGO.filter((m) => perfil.modulos.includes(m.id)),
  };
};

const setup = (rol: Rol, extra: Partial<Usuario> = {}) => {
  TestBed.configureTestingModule({
    providers: [provideRouter([]), provideHttpClient(), provideHttpClientTesting()],
  });
  TestBed.inject(SessionStore).usuario.set({ ...usuario(rol), ...extra });
  return TestBed.inject(HttpTestingController);
};

describe('Menú por rol (HU-002, RF-08-3)', () => {
  const opciones = (
    rol: Rol,
    tipo: Type<unknown> = ShellComponent,
    etiqueta = 'Navegación principal',
    extra: Partial<Usuario> = {},
  ) => {
    const http = setup(rol, extra);
    const fixture = TestBed.createComponent(tipo);
    fixture.detectChanges();
    http.match(() => true).forEach((r) => r.flush([]));
    const enlaces = Array.from<HTMLElement>(
      fixture.nativeElement.querySelectorAll(`nav[aria-label="${etiqueta}"] a`),
    ).map((a) => a.textContent?.trim() ?? '');
    fixture.destroy();
    return enlaces;
  };

  it('el administrador ve los módulos de administración', () => {
    const menu = opciones('ADMIN');
    expect(menu).toContain('Usuarios');
    expect(menu).toContain('Registro de actividad');
  });
  it('el gestor de contenidos ve solo sus opciones', () => {
    const menu = opciones('GESTOR');
    expect(menu).not.toContain('Referidos');
    expect(menu).not.toContain('Usuarios');
    expect(menu).toContain('Notificaciones');
  });
  it('el socio recibe la experiencia de comunidad, sin opciones administrativas', () => {
    const menu = opciones('SOCIO', ComunidadShellComponent, 'Navegación principal', { cuentaVerificada: true });
    expect(menu).toContain('Inicio');
    expect(menu).toContain('Referidos');
    expect(menu).not.toContain('Usuarios');
    expect(menu).not.toContain('Configuración');
  });
  it('sin cuenta de ahorro verificada, el socio no ve Referidos (la cuenta se abre en agencia)', () => {
    const menu = opciones('SOCIO', ComunidadShellComponent);
    expect(menu).toContain('Inicio');
    expect(menu).not.toContain('Referidos');
  });
  it('un rol nuevo creado por el administrador obtiene exactamente el menú que se le asignó', () => {
    PERFILES['ASESOR'] = {
      modulos: ['panel', 'ayuda'],
      esAdmin: false,
      interfaz: 'COMUNIDAD',
      rolNombre: 'Asesor comercial',
    };
    const menu = opciones('ASESOR', ComunidadShellComponent);
    expect(menu).toEqual(['Inicio', 'Centro de ayuda']);
  });
});

@Component({
  imports: [CampoComponent],
  template: `<app-campo para="x" etiqueta="Correo" ayuda="Ej. nombre@correo.com" [error]="error()"
    ><input id="x"
  /></app-campo>`,
})
class CampoHost {
  readonly error = signal<string | null>(null);
}

describe('Campos con ayuda y error (RF-49-1, RF-49-2)', () => {
  it('muestra la ayuda y, si hay error, la causa y corrección debajo', () => {
    const fixture = TestBed.createComponent(CampoHost);
    fixture.detectChanges();
    const el: HTMLElement = fixture.nativeElement;
    expect(el.querySelector('#x-ayuda')?.textContent).toContain('nombre@correo.com');
    expect(el.querySelector('.s-field-error')).toBeNull();
    fixture.componentInstance.error.set('Falta el dominio. Escribe nombre@correo.com.');
    fixture.detectChanges();
    expect(el.querySelector('.s-field-error')).not.toBeNull();
    expect(el.querySelector('#x-error')?.textContent).toContain('Falta el dominio');
  });
});

describe('Referidos (RF-11-3, RF-11-6)', () => {
  const pagina: PaginaReferidos = {
    items: [
      {
        id: 1,
        nombre: 'Carlos Torres',
        correo: 'carlos@ejemplo.ec',
        celular: '0990000001',
        estado: 'INICIAL',
        socio: 'Daniela Medina',
        socioId: 2,
        notas: '',
        creadoEn: '2026-11-02T10:00:00.000Z',
        causa: 'La persona aún no confirma su correo.',
        tipoCausa: 'REQUISITO',
        editable: true,
      },
    ],
    total: 41,
    pagina: 1,
    porPagina: 20,
    porEstado: { INICIAL: 1, EN_REVISION: 0, EXITOSO: 0, RECHAZADO: 0 },
  };

  it('pide 20 por página, muestra la causa automática sin dictamen manual y da de baja con PATCH', async () => {
    const http = setup('ADMIN');
    const fixture = TestBed.createComponent(ReferidosPage);
    fixture.detectChanges();
    const req = http.expectOne((r) => r.url === '/api/v1/referidos');
    expect(req.request.params.has('porPagina')).toBe(false);
    req.flush(pagina);
    await fixture.whenStable();
    fixture.detectChanges();
    const el: HTMLElement = fixture.nativeElement;
    // HU-020 / RF-11-3: el Pendiente indica qué falta; nadie aprueba ni rechaza a mano.
    expect(el.querySelector('.s-cause')?.textContent).toContain('aún no confirma su correo');
    expect(el.querySelector('[aria-label^="Dictaminar"]')).toBeNull();
    expect(el.querySelector('[aria-label="Editar a Carlos Torres"]')).not.toBeNull();
    expect(el.textContent).toContain('Página 1 de 3');

    const page = fixture.componentInstance;
    page.abrirBaja(pagina.items[0]);
    page.bajaForm.controls.motivo.setValue('abc');
    void page.darDeBaja();
    expect(page.errorBaja()).toContain('al menos 5 caracteres');
    page.bajaForm.controls.motivo.setValue('Datos duplicados');
    const done = page.darDeBaja();
    const baja = http.expectOne('/api/v1/referidos/1/baja');
    expect(baja.request.method).toBe('PATCH');
    expect(baja.request.body).toEqual({ motivo: 'Datos duplicados' });
    baja.flush({ ok: true });
    await Promise.resolve();
    await Promise.resolve();
    http.expectOne((r) => r.url === '/api/v1/referidos').flush(pagina);
    await done;
  });

  it('no deshabilita el envío: marca los campos y explica la causa (RNF-16)', () => {
    setup('SOCIO');
    const page = TestBed.createComponent(ReferidosPage).componentInstance;
    page.abrirFormulario();
    page.form.patchValue({ nombre: 'Carlos', correo: 'carlos@', celular: '123' });
    void page.guardar();
    expect(page.errorReferido('nombre')).toContain('apellido');
    expect(page.errorReferido('correo')).toContain('nombre@correo.com');
    expect(page.errorReferido('celular')).toContain('09');
    expect(page.errorReferido('consentimiento')).toContain('Marca la casilla');
  });
});

describe('Configuración (RF-14-1)', () => {
  it('rechaza decimales con un mensaje que explica la corrección', () => {
    setup('ADMIN');
    const page = TestBed.createComponent(ConfiguracionPage).componentInstance;
    page.form.patchValue({
      contacto: 'soporte@suma.ec',
      mensajeBienvenida: 'Hola',
      puntosReferido: 10.5,
      registroAbierto: 'true',
    });
    void page.guardar();
    expect(page.errorDe('puntosReferido')).toContain('sin decimales');
  });
});

describe('Campañas (HU-025, RF-13-1, RF-13-4)', () => {
  it('explica la fecha de fin y el número de provincias antes de enviar', () => {
    setup('ADMIN');
    const page = TestBed.createComponent(CampaniasPage).componentInstance;
    page.abrirFormulario();
    page.form.patchValue({ titulo: 'Loja suma', inicio: '2026-12-10', fin: '2026-12-10' });
    void page.guardar();
    expect(page.errorCampo('fin')).toContain('posterior a la de inicio');
    expect(page.errorCampo('provincias')).toContain('entre 1 y 8');
    for (const p of ['Azuay', 'Bolívar', 'Cañar', 'Carchi', 'Chimborazo', 'Cotopaxi', 'El Oro', 'Loja', 'Napo'])
      page.alternarProvincia(p, true);
    expect(page.errorCampo('provincias')).toContain('entre 1 y 8');
    page.alternarProvincia('Napo', false);
    expect(page.errorCampo('provincias')).toBeNull();
  });
});

describe('Mis puntos (HU-028, RF-12-3, RF-12-4)', () => {
  it('muestra por separado el saldo disponible y el acumulado, y el historial', async () => {
    const http = setup('SOCIO');
    const fixture = TestBed.createComponent(PuntosPage);
    fixture.detectChanges();
    http.expectOne((r) => r.url === '/api/v1/campanias/vigentes').flush({ provincia: 'Loja', items: [] });
    const req = http.expectOne((r) => r.url === '/api/v1/puntos');
    expect(req.request.params.get('pagina')).toBe('1');
    req.flush({
      disponible: 350,
      acumulado: 400,
      valorPunto: '0.25',
      items: [
        { clave: 'referido:1:1', actividad: 'REFERIDO', cantidad: 100, fecha: '2026-11-20T15:00:00.000Z', detalle: 'Referido aprobado: Ana' },
      ],
      total: 1,
      pagina: 1,
      porPagina: 20,
    });
    await fixture.whenStable();
    fixture.detectChanges();
    const texto: string = fixture.nativeElement.textContent;
    expect(texto).toContain('Saldo disponible');
    expect(texto).toContain('350 pts');
    expect(texto).toContain('Puntos acumulados');
    expect(texto).toContain('400 pts');
    expect(texto).toContain('Referido aprobado: Ana');
    expect(texto).toContain('+100');
  });
});
