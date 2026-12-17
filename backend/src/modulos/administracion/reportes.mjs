/**
 * Indicadores del tablero y las portadas de gestión (HU-054 · RF-45). No consulta tablas de otros
 * módulos: cada uno entrega sus cifras por su contrato de reportes y aquí solo se combinan.
 */
const DIA = 86_400_000;
const SESION = `('Inicio de sesión','Cierre de sesión')`;

/** @param fuentes contratos de reportes: { puntos, referidos, aprendizaje, comunidad, personas } */
export function crearReportes({ db, ajustes, fuentes: { puntos, referidos, aprendizaje, comunidad, personas } }) {
  /** RF-45-2: (puntos por referidos × valor del punto) / referidos exitosos. */
  async function costoPorCaptacion(porReferidos, exitosos) {
    const valor = Number((await ajustes(['valorPunto'])).valorPunto ?? 0);
    return exitosos ? Math.round(((porReferidos * valor) / exitosos) * 100) / 100 : 0;
  }
  /** RF-45-3: participantes y porcentaje que completó cada reto y juego. */
  async function participacion() {
    return [...(await puntos.participacion()), ...(await aprendizaje.participacion())].map((x) => ({
      ...x,
      porcentaje: x.participantes ? Math.round((x.completaron / x.participantes) * 100) : 0,
    }));
  }
  const contenidos = async () => ({ publicaciones: await comunidad.publicacionesOficiales(), ...(await aprendizaje.contenidos()) });
  /** Portada de administración: pendientes, actividad y las últimas 5 semanas. */
  async function portada() {
    const c = await contenidos();
    const [contactos] = await db.query(`SELECT COUNT(*)::int AS n FROM "SolicitudContacto" WHERE estado='NUEVA'`);
    const hoy = new Date(Date.now() - 5 * 3_600_000).toISOString().slice(0, 10);
    const finDeHoy = Date.parse(hoy + 'T23:59:59.999-05:00');
    const semanas = [];
    for (let i = 4; i >= 0; i--) {
      const hasta = finDeHoy - i * 7 * DIA;
      const rango = [new Date(hasta - 7 * DIA).toISOString(), new Date(hasta).toISOString()];
      semanas.push({
        fecha: new Date(hasta - 5 * 3_600_000).toISOString().slice(0, 10),
        referidos: await referidos.registradosEntre(...rango),
        activos: await personas.conActividad(...rango),
      });
    }
    return {
      campaniasActivas: await referidos.campaniasActivas(),
      contenidosPublicados: c.publicaciones + c.juegos + c.capacitaciones + c.talleres,
      pendientes: { moderar: await comunidad.porModerar(), canjes: await puntos.canjesPorEntregar(), contactos: contactos.n },
      actividad: await db.query(`SELECT accion,detalle,fecha FROM "Actividad" WHERE accion NOT IN ${SESION} ORDER BY id DESC LIMIT 5`),
      semanas,
    };
  }
  /** Portada del gestor de contenidos. */
  async function portadaGestor() {
    const recientes = [...(await comunidad.recientes(6)), ...(await aprendizaje.recientes(6))];
    return {
      ...(await contenidos()),
      recientes: recientes.toSorted((a, b) => String(b.fecha).localeCompare(String(a.fecha))).slice(0, 6),
      proximos: await aprendizaje.proximosTalleres(3),
      participacion: await aprendizaje.participacionSemanal(),
    };
  }

  return { costoPorCaptacion, participacion, portada, portadaGestor };
}
