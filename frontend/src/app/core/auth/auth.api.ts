import { HttpClient } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import {
  AvisoPrivacidad,
  CuentaVinculada,
  DesafioConfirmacion,
  ResultadoReconocer,
  EstadoCuenta,
  RespuestaLogin,
  TipoCausa,
  Usuario,
} from '../models/domain';

export interface NuevoSocio {
  nombre: string;
  correo: string;
  celular: string;
  /** Con ella la Cooperativa confirma si la persona ya es socia. */
  cedula: string;
  /** T-01: provincia donde vive la persona (una de las 24 del Ecuador). */
  provincia: string;
  clave: string;
  confirmacionClave: string;
  aceptaTerminos: boolean;
  versionAviso: string;
  cuenta?: string;
  codigoReferido?: string;
  tipoCuenta?: 'ahorros' | 'corriente';
}

@Injectable({ providedIn: 'root' })
export class AuthApi {
  private http = inject(HttpClient);

  login(correo: string, clave: string) {
    return this.http.post<RespuestaLogin>('/api/auth/login', { correo, clave });
  }
  verificar2fa(desafioId: string, codigo: string) {
    return this.http.post<Usuario>('/api/auth/2fa', { desafioId, codigo });
  }
  logout() {
    return this.http.post<{ ok: true }>('/api/auth/logout', {});
  }
  registrar(datos: NuevoSocio) {
    return this.http.post<DesafioConfirmacion>('/api/auth/register', datos);
  }
  avisoPrivacidad() {
    return this.http.get<AvisoPrivacidad>('/api/auth/aviso-privacidad');
  }
  provincias() {
    return this.http.get<string[]>('/api/auth/provincias');
  }
  confirmarCorreo(token: string, codigo: string) {
    return this.http.post<{ ok: true }>('/api/auth/confirmar-correo', {
      token,
      codigo,
    });
  }
  reenviarConfirmacion(token: string) {
    return this.http.post<{ ok: true; devCodigo?: string }>('/api/auth/reenviar-confirmacion', {
      token,
    });
  }
  cuentaVinculada(mostrar = false) {
    return this.http.get<CuentaVinculada | null>(
      '/api/auth/cuenta',
      { params: mostrar ? { mostrar: '1' } : {} },
    );
  }
  /** Pregunta a la Cooperativa si la cédula ya tiene una cuenta activa (abierta en agencia). */
  reconocerCuenta() {
    return this.http.post<ResultadoReconocer>('/api/auth/cuenta/reconocer', {});
  }
  /** Registra o corrige la cédula mientras la cuenta no esté verificada. */
  guardarCedula(cedula: string) {
    return this.http.put<Usuario>('/api/auth/cedula', { cedula });
  }
  vincularCuenta(datos: { cuenta: string; tipoCuenta: string }) {
    /** HU-015 / HU-016: devuelve el resultado de la validación automática (máximo 5 s). */
    return this.http.post<{
      cuentaEstado: EstadoCuenta;
      cuentaVerificada: boolean;
      causa: string | null;
      tipoCausa: TipoCausa | null;
    }>('/api/auth/cuenta', datos);
  }
  /* ---------- HU-055 / HU-056: configuración del perfil ---------- */
  actualizarPerfil(datos: { nombre?: string; celular?: string; provincia?: string }) {
    return this.http.patch<Usuario>('/api/auth/perfil', datos);
  }
  solicitarCambioCorreo(correo: string, clave: string) {
    return this.http.post<{ ok: true; destino: string; devCodigo?: string }>(
      '/api/auth/perfil/correo',
      { correo, clave },
    );
  }
  confirmarCambioCorreo(codigo: string) {
    return this.http.post<Usuario>('/api/auth/perfil/correo/confirmar', { codigo });
  }
  cambiarClave(actual: string, nueva: string, confirmacion: string) {
    return this.http.post<{ ok: true }>('/api/auth/perfil/clave', { actual, nueva, confirmacion });
  }
  actualizarPrivacidad(perfilPublico: boolean) {
    return this.http.patch<Usuario>('/api/auth/perfil/privacidad', { perfilPublico });
  }
  darDeBaja(clave: string, motivo: string) {
    return this.http.post<{ ok: true }>('/api/auth/perfil/baja', { clave, motivo });
  }
  olvido(correo: string) {
    return this.http.post<{ message: string; devResetUrl?: string }>('/api/auth/forgot', {
      correo,
    });
  }
  restablecer(token: string, clave: string) {
    return this.http.post<{ message: string }>('/api/auth/reset', { token, clave });
  }
}
