/** Una cuenta y una cédula pertenecen a un solo perfil. El bloqueo evita dos altas simultáneas. */
import { fail } from '../../comun/entrada.mjs';

export function crearUnicidad({ db, cedulaIndice, cuentaIndice }) {
  async function validarCuentaDisponible(numero, client) {
    const clave = cuentaIndice(numero) ?? numero;
    await db.query('SELECT pg_advisory_xact_lock(15274002, hashtext($1))', [clave], client);
    const [duplicada] = await db.query(
      'SELECT id FROM "Usuario" WHERE COALESCE("cuentaIndice",cuenta)=$1 AND "cuentaEstado" IN ($2,$3,$4)',
      [clave, 'PENDIENTE', 'APROBADA', 'APROBADO'], client,
    );
    if (duplicada) fail('La cuenta ya está vinculada a otro perfil.', 409, {
      cuenta: 'Ingresa otra cuenta o consulta con soporte.',
    });
  }
  /** Una cédula pertenece a un solo perfil de SUMA. */
  async function exigirCedulaLibre(cedula, usuarioId, client) {
    const clave = cedulaIndice(cedula) ?? cedula;
    await db.query('SELECT pg_advisory_xact_lock(15274005, hashtext($1))', [clave], client);
    const [otra] = await db.query(
      'SELECT id FROM "Usuario" WHERE COALESCE("cedulaIndice",cedula)=$1 AND id<>$2', [clave, usuarioId ?? 0], client,
    );
    if (otra) fail('Esa cédula ya está registrada en SUMA.', 409, { cedula: 'Revisa el número, recupera tu cuenta o escribe a soporte.' });
  }

  return { validarCuentaDisponible, exigirCedulaLibre };
}
