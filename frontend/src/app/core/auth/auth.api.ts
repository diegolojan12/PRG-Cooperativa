import { HttpClient } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import {
  AvisoPrivacidad,
  CuentaVinculada,
  DesafioConfirmacion,
  ResultadoReconocer,
  EstadoCuenta,
  EstadoInvitado,
  RespuestaLogin,
  TipoCausa,
  Usuario,
} from '../models/domain';

export interface NuevoSocio {
  nombre: string;
  correo: string;
  celular: string;
  /** Solo con invitación: la Cooperativa confirma que es una persona nueva. */
  cedula?: string;
  fechaNacimiento?: string;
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
    return this.http.post<RespuestaLogin>('/api/v1/auth/login', { correo, clave });
  }
  verificar2fa(desafioId: string, codigo: string) {
    return this.http.post<Usuario>('/api/v1/auth/2fa', { desafioId, codigo });
  }
  logout() {
    return this.http.post<{ ok: true }>('/api/v1/auth/logout', {});
  }
  registrar(datos: NuevoSocio) {
    return this.http.post<DesafioConfirmacion>('/api/v1/auth/register', datos);
  }
  /** Antes de pedir la contraseña: 409 con el campo que ya usa otra cuenta. */
  revisarDisponibles(correo: string, celular: string) {
    return this.http.post<{ ok: boolean }>('/api/v1/auth/registro/disponibles', { correo, celular });
  }
  /** Antes de pedir la cédula: 400 si el código de invitación no es válido. */
  revisarInvitacion(codigoReferido: string) {
    return this.http.post<{ ok: boolean }>('/api/v1/auth/invitacion', { codigoReferido });
  }
  /** Antes de llenar el registro: ¿esta cédula puede aceptar la invitación? */
  revisarInvitado(codigoReferido: string, cedula: string) {
    return this.http.post<{ estado: EstadoInvitado }>('/api/v1/auth/invitacion/cedula', { codigoReferido, cedula });
  }
  avisoPrivacidad() {
    return this.http.get<AvisoPrivacidad>('/api/v1/auth/aviso-privacidad');
  }
  provincias() {
    return this.http.get<string[]>('/api/v1/auth/provincias');
  }
  confirmarCorreo(token: string, codigo: string) {
    return this.http.post<{ ok: true }>('/api/v1/auth/confirmar-correo', {
      token,
      codigo,
    });
  }
  reenviarConfirmacion(token: string) {
    return this.http.post<{ ok: true; devCodigo?: string }>('/api/v1/auth/reenviar-confirmacion', {
      token,
    });
  }
  cuentaVinculada(mostrar = false) {
    return this.http.get<CuentaVinculada | null>(
      '/api/v1/auth/cuenta',
      { params: mostrar ? { mostrar: '1' } : {} },
    );
  }
  /** Pregunta a la Cooperativa si la cédula ya tiene una cuenta activa (abierta en agencia). */
  reconocerCuenta() {
    return this.http.post<ResultadoReconocer>('/api/v1/auth/cuenta/reconocer', {});
  }
  /** Registra o corrige la cédula y la fecha de nacimiento mientras la cuenta no esté verificada. */
  guardarIdentidad(cedula: string, fechaNacimiento: string) {
    return this.http.put<Usuario>('/api/v1/auth/cedula', { cedula, fechaNacimiento });
  }
  vincularCuenta(datos: { cuenta: string; tipoCuenta: string }) {
    /** HU-015 / HU-016: devuelve el resultado de la validación automática (máximo 5 s). */
    return this.http.post<{
      cuentaEstado: EstadoCuenta;
      cuentaVerificada: boolean;
      causa: string | null;
      tipoCausa: TipoCausa | null;
    }>('/api/v1/auth/cuenta', datos);
  }
  /* ---------- HU-055 / HU-056: configuración del perfil ---------- */
  actualizarPerfil(datos: { nombre?: string; nombreCertificado?: string; celular?: string; provincia?: string }) {
    return this.http.patch<Usuario>('/api/v1/auth/perfil', datos);
  }
  solicitarCambioCorreo(correo: string, clave: string) {
    return this.http.post<{ ok: true; destino: string; devCodigo?: string }>(
      '/api/v1/auth/perfil/correo',
      { correo, clave },
    );
  }
  confirmarCambioCorreo(codigo: string) {
    return this.http.post<Usuario>('/api/v1/auth/perfil/correo/confirmar', { codigo });
  }
  cambiarClave(actual: string, nueva: string, confirmacion: string) {
    return this.http.post<{ ok: true }>('/api/v1/auth/perfil/clave', { actual, nueva, confirmacion });
  }
  actualizarPrivacidad(perfilPublico: boolean) {
    return this.http.patch<Usuario>('/api/v1/auth/perfil/privacidad', { perfilPublico });
  }
  darDeBaja(clave: string, motivo: string) {
    return this.http.post<{ ok: true }>('/api/v1/auth/perfil/baja', { clave, motivo });
  }
  olvido(correo: string) {
    return this.http.post<{ message: string; devResetUrl?: string }>('/api/v1/auth/forgot', {
      correo,
    });
  }
  restablecer(token: string, clave: string) {
    return this.http.post<{ message: string }>('/api/v1/auth/reset', { token, clave });
  }
}
