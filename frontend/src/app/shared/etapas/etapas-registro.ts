import { Etapa } from './linea-etapas.component';

/**
 * Las tres etapas de quien crea su cuenta, iguales a las del panel del referido:
 * mientras se registra el paso 1 está en espera; al confirmar el correo queda hecho.
 */
export function etapasRegistro(registrado: boolean, referido: boolean): Etapa[] {
  return [
    registrado
      ? { titulo: 'Te registraste en SUMA', estado: 'HECHA' }
      : { titulo: 'Te estás registrando en SUMA', estado: 'EN_CURSO', icono: 'lucide-reloj-arena' },
    { titulo: referido ? 'Abre tu cuenta de ahorro' : 'Verifica tu cuenta', estado: registrado ? 'EN_CURSO' : 'PENDIENTE' },
    { titulo: referido ? 'Invitación exitosa' : 'Invita y canjea', estado: 'PENDIENTE' },
  ];
}
