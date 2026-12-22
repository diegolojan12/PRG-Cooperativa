import { AbstractControl, ValidationErrors, ValidatorFn } from '@angular/forms';

export const emailPattern = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
export const celularPattern = /^09\d{8}$/;

/** Cédula ecuatoriana: provincia, tercer dígito y dígito verificador (el servidor repite el control). */
export function cedulaValida(cedula: string): boolean {
  if (!/^\d{10}$/.test(cedula)) return false;
  const provincia = Number(cedula.slice(0, 2));
  if (!((provincia >= 1 && provincia <= 24) || provincia === 30) || Number(cedula[2]) >= 6) return false;
  let suma = 0;
  for (let i = 0; i < 9; i++) {
    const valor = Number(cedula[i]) * (i % 2 ? 1 : 2);
    suma += valor > 9 ? valor - 9 : valor;
  }
  return (10 - (suma % 10)) % 10 === Number(cedula[9]);
}
/** Fecha de nacimiento real, entre 1900 y hoy (AAAA-MM-DD, como la entrega el campo de fecha). */
export const nacimientoValido = (fecha: string): boolean =>
  /^\d{4}-\d{2}-\d{2}$/.test(fecha) && fecha >= '1900' && fecha <= hoyLocal();
/** Hoy en Ecuador, para no ofrecer fechas futuras. */
export const hoyLocal = (): string => new Date(Date.now() - 5 * 3_600_000).toISOString().slice(0, 10);
export const passwordRules = [
  { label: 'Mínimo 8 caracteres', test: (value: string) => value.length >= 8 },
  { label: 'Una mayúscula', test: (value: string) => /[A-Z]/.test(value) },
  { label: 'Un número', test: (value: string) => /\d/.test(value) },
];
export const toggle = (value: boolean) => !value;

/** Nombre y apellido: al menos 5 caracteres y 2 palabras. */
export const nombreCompleto: ValidatorFn = (control: AbstractControl): ValidationErrors | null => {
  const value = String(control.value ?? '').trim();
  return value.length >= 5 && value.split(/\s+/).length >= 2 ? null : { nombreCompleto: true };
};

/** RNF-12: rechaza etiquetas HTML o código en campos de texto libre. */
export const sinCodigo: ValidatorFn = (control: AbstractControl): ValidationErrors | null =>
  /<\s*\/?\s*[a-z!]/i.test(String(control.value ?? '')) ? { codigo: true } : null;

export const MENSAJE_SIN_CODIGO = 'No uses los símbolos < > ni código. Escribe solo texto.';
