import { DOCUMENT, isPlatformBrowser } from '@angular/common';
import { PLATFORM_ID, inject } from '@angular/core';
import { CanActivateFn } from '@angular/router';

let carga: Promise<boolean> | null = null;

/**
 * El CSS del panel (panel.css) no viaja con las páginas públicas: se pide al entrar por primera vez
 * y la pantalla espera a tenerlo, para no mostrarse sin estilos. Si falla, el panel abre igual.
 */
export const estilosPanel: CanActivateFn = () => {
  if (!isPlatformBrowser(inject(PLATFORM_ID))) return true;
  const documento = inject(DOCUMENT);
  carga ??= new Promise<boolean>((listo) => {
    const enlace = documento.createElement('link');
    enlace.rel = 'stylesheet';
    enlace.href = 'panel.css';
    enlace.onload = enlace.onerror = () => listo(true);
    documento.head.appendChild(enlace);
  });
  return carga;
};
