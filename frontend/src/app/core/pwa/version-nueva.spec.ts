import { DOCUMENT } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { SwUpdate } from '@angular/service-worker';
import { vi } from 'vitest';
import { AvisoService } from '../ui/aviso.service';
import { VersionNuevaService } from './version-nueva.service';

describe('Versión nueva con la página abierta', () => {
  const sw = { isEnabled: true, checkForUpdate: vi.fn(), activateUpdate: vi.fn() };
  const assign = vi.fn();
  const falta = { url: '/panel', error: new TypeError('Failed to fetch dynamically imported module: http://x/chunk-A.js') };
  let servicio: VersionNuevaService;
  let avisos: AvisoService;

  const conServiceWorker = (controller: object | null) =>
    Object.defineProperty(navigator, 'serviceWorker', { configurable: true, value: { controller } });
  afterAll(() => Reflect.deleteProperty(navigator, 'serviceWorker'));

  beforeEach(() => {
    conServiceWorker({});
    sessionStorage.clear();
    vi.resetAllMocks();
    TestBed.configureTestingModule({ providers: [{ provide: SwUpdate, useValue: sw }] });
    const real = TestBed.inject(DOCUMENT);
    TestBed.resetTestingModule();
    const documento = new Proxy(real, {
      get: (d, clave) => {
        if (clave === 'location') return { assign };
        const valor = Reflect.get(d, clave) as unknown;
        return typeof valor === 'function' ? (valor.bind(d) as unknown) : valor;
      },
    });
    TestBed.configureTestingModule({
      providers: [{ provide: SwUpdate, useValue: sw }, { provide: DOCUMENT, useValue: documento }],
    });
    servicio = TestBed.inject(VersionNuevaService);
    avisos = TestBed.inject(AvisoService);
  });

  it('activa la versión nueva y abre la pantalla pedida', async () => {
    sw.checkForUpdate.mockResolvedValue(true);
    await servicio.alFallar(falta);
    expect(sw.activateUpdate).toHaveBeenCalledOnce();
    expect(assign).toHaveBeenCalledWith('/panel');
    expect(avisos.actual()).toBeNull();
  });

  it('sin service worker recarga sin esperarlo', async () => {
    conServiceWorker(null);
    await servicio.alFallar(falta);
    expect(sw.checkForUpdate).not.toHaveBeenCalled();
    expect(assign).toHaveBeenCalledWith('/panel');
  });

  it('recarga una sola vez: si vuelve a fallar, avisa', async () => {
    sw.checkForUpdate.mockRejectedValue(new Error('sin respuesta'));
    await servicio.alFallar(falta);
    await servicio.alFallar(falta);
    expect(assign).toHaveBeenCalledOnce();
    expect(avisos.actual()?.tipo).toBe('error');
  });

  it('otro error no recarga la página', async () => {
    vi.spyOn(console, 'error').mockImplementation(() => undefined);
    await servicio.alFallar({ url: '/panel', error: new Error('otro') });
    expect(assign).not.toHaveBeenCalled();
    expect(avisos.actual()?.texto).toContain('No se pudo abrir esta pantalla');
  });
});
