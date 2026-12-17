/** Juegos interactivos: Clasifica, Parejas y Simulador del mes. */
import { fail, json, now } from '../../comun/entrada.mjs';
import { TEMAS } from './dominio/aprendizaje.mjs';
import { JUEGOS_INICIALES } from './dominio/contenido-inicial.mjs';
import { ESTADOS_JUEGO, Juego, TIPOS_JUEGO } from './dominio/juegos.mjs';

export function crearJuegos({ db, route, ajustes, acreditar, log, participante, gestor }) {
  /* ---------- Juegos: gestión ---------- */
  const juego = (fila) =>
    fila && { ...fila, contenido: json(fila.contenido, {}) };
  const cargarJuego = async (id, client) => {
    const n = Number.parseInt(id, 10);
    if (!Number.isSafeInteger(n) || n < 1)
      fail('No se encontró el juego.', 404);
    const [fila] = await db.query(
      'SELECT * FROM "Juego" WHERE id=$1',
      [n],
      client,
    );
    if (!fila) fail('No se encontró el juego.', 404);
    return juego(fila);
  };

  route('get', '/juegos', async (req, res) => {
    const user = await quienJuega(req);
    const { puntosJuego } = await ajustes(['puntosJuego']);
    if (user.gestion) {
      const items = await db.query(
        `SELECT j.id,j.tipo,j.titulo,j.descripcion,j.tema,j.estado,j."generadoIA",j."actualizadoEn",
           (SELECT COUNT(*) FROM "PartidaJuego" p WHERE p."juegoId"=j.id) AS partidas
         FROM "Juego" j ORDER BY j."actualizadoEn" DESC`,
      );
      res.json({
        gestion: true,
        items: items.map((x) => ({ ...x, partidas: Number(x.partidas) })),
        tipos: TIPOS_JUEGO,
        temas: TEMAS,
        puntos: Number(puntosJuego ?? 0),
      });
      return;
    }
    const items = await db.query(
      `SELECT j.id,j.tipo,j.titulo,j.descripcion,j.tema,
         (SELECT MAX(p.aciertos::float / NULLIF(p.total,0)) FROM "PartidaJuego" p WHERE p."juegoId"=j.id AND p."usuarioId"=$1) AS mejor,
         EXISTS (SELECT 1 FROM "PartidaJuego" p WHERE p."juegoId"=j.id AND p."usuarioId"=$1 AND p.puntos>0) AS ganado
       FROM "Juego" j WHERE estado='PUBLICADO' ORDER BY j."publicadoEn" DESC, j.id DESC`,
      [user.id],
    );
    res.json({
      gestion: false,
      items: items.map((x) => ({
        ...x,
        mejor: x.mejor === null ? null : Math.round(Number(x.mejor) * 100),
      })),
      tipos: TIPOS_JUEGO,
      puntos: Number(puntosJuego ?? 0),
    });
  });

  /** Quién llama: gestor (interfaz de administración) o socio. */
  async function quienJuega(req) {
    try {
      return { ...(await gestor(req, 'juegos')), gestion: true };
    } catch (error) {
      if (error.status !== 403) throw error;
      return { ...(await participante(req, 'juegos')), gestion: false };
    }
  }

  route('get', '/juegos/:id', async (req, res) => {
    const user = await quienJuega(req);
    const j = await cargarJuego(req.params.id);
    if (!user.gestion && j.estado !== 'PUBLICADO')
      fail('Este juego no está disponible.', 404);
    const { puntosJuego } = await ajustes(['puntosJuego']);
    const ganado = user.gestion
      ? false
      : Boolean(
          (
            await db.query(
              'SELECT 1 FROM "PartidaJuego" WHERE "juegoId"=$1 AND "usuarioId"=$2 AND puntos>0',
              [j.id, user.id],
            )
          ).length,
        );
    res.json({ ...j, puntos: Number(puntosJuego ?? 0), ganado });
  });

  route('post', '/juegos', async (req, res) => {
    const user = await gestor(req, 'juegos');
    const j = Juego.validar(req.body);
    const ahora = now();
    const [fila] = await db.query(
      `INSERT INTO "Juego" (tipo,titulo,descripcion,tema,contenido,"generadoIA","creadoPor","creadoEn","actualizadoEn") VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$8) RETURNING *`,
      [
        j.tipo,
        j.titulo,
        j.descripcion,
        j.tema,
        JSON.stringify(j.contenido),
        req.body.generadoIA === true,
        user.id,
        ahora,
      ],
    );
    await log(req, user, 'Juego creado', j.titulo, undefined, {
      objetivoId: fila.id,
      datos: { tipo: j.tipo, ia: req.body.generadoIA === true },
    });
    res.status(201).json(juego(fila));
  });

  route('put', '/juegos/:id', async (req, res) => {
    const user = await gestor(req, 'juegos');
    const actual = await cargarJuego(req.params.id);
    const j = Juego.validar({ ...req.body, tipo: actual.tipo });
    const [fila] = await db.query(
      'UPDATE "Juego" SET titulo=$2,descripcion=$3,tema=$4,contenido=$5,"actualizadoEn"=$6,"generadoIA"=("generadoIA" OR $7) WHERE id=$1 RETURNING *',
      [
        actual.id,
        j.titulo,
        j.descripcion,
        j.tema,
        JSON.stringify(j.contenido),
        now(),
        req.body.generadoIA === true,
      ],
    );
    await log(req, user, 'Juego editado', j.titulo, undefined, {
      objetivoId: actual.id,
    });
    res.json(juego(fila));
  });

  route('patch', '/juegos/:id/estado', async (req, res) => {
    const user = await gestor(req, 'juegos');
    const j = await cargarJuego(req.params.id);
    const estado = req.body.estado;
    if (!ESTADOS_JUEGO.includes(estado)) fail('Elige un estado válido.');
    if (estado === 'PUBLICADO') Juego.validarPublicacion(j, req.body.revisado);
    const ahora = now();
    const [fila] = await db.query(
      `UPDATE "Juego" SET estado=$2,"actualizadoEn"=$3,"publicadoEn"=CASE WHEN $2='PUBLICADO' THEN COALESCE("publicadoEn",$3) ELSE "publicadoEn" END WHERE id=$1 RETURNING *`,
      [j.id, estado, ahora],
    );
    await log(
      req,
      user,
      {
        PUBLICADO: 'Juego publicado',
        INACTIVO: 'Juego desactivado',
        BORRADOR: 'Juego en borrador',
      }[estado],
      j.titulo,
      undefined,
      { objetivoId: j.id },
    );
    res.json(juego(fila));
  });

  /* ---------- Juegos: partida del socio ---------- */
  route('post', '/juegos/:id/partidas', async (req, res) => {
    const user = await participante(req, 'juegos');
    const resultado = await db.transaction(async (client) => {
      await db.query(
        'SELECT id FROM "Usuario" WHERE id=$1 FOR UPDATE',
        [user.id],
        client,
      );
      const j = await cargarJuego(req.params.id, client);
      if (j.estado !== 'PUBLICADO') fail('Este juego no está disponible.', 404);
      const { aciertos, total } = Juego.corregir(
        j.tipo,
        j.contenido,
        req.body.respuestas,
        req.body.intentos,
      );
      // Los puntos se ganan una sola vez por juego: la primera vez que se completa.
      const ganado =
        (
          await db.query(
            'SELECT 1 FROM "PartidaJuego" WHERE "juegoId"=$1 AND "usuarioId"=$2 AND puntos>0',
            [j.id, user.id],
            client,
          )
        ).length > 0;
      const { puntosJuego } = await ajustes(['puntosJuego'], client);
      const puntos = ganado ? 0 : Juego.puntos(aciertos, total, puntosJuego);
      const [p] = await db.query(
        'INSERT INTO "PartidaJuego" ("juegoId","usuarioId",aciertos,total,puntos,fecha) VALUES ($1,$2,$3,$4,$5,$6) RETURNING id',
        [j.id, user.id, aciertos, total, puntos, now()],
        client,
      );
      if (puntos > 0)
        await acreditar('JUEGO', j.id, user.id, client, {
          importe: puntos,
          detalle: TIPOS_JUEGO[j.tipo] + ': ' + j.titulo,
        });
      return { id: p.id, aciertos, total, puntos, yaGanado: ganado };
    });
    res.status(201).json(resultado);
  });

  /** Juegos de partida: se agregan una sola vez (si el gestor los borra o edita, no vuelven). */
  async function sembrar() {
    const [hecho] = await db.query(
      'SELECT valor FROM "Configuracion" WHERE clave=$1',
      ['demoJuegosV1'],
    );
    if (hecho) return;
    await db.transaction(async (client) => {
      const ahora = now();
      for (const datos of JUEGOS_INICIALES) {
        const j = Juego.validar(datos);
        await db.query(
          `INSERT INTO "Juego" (tipo,titulo,descripcion,tema,contenido,estado,"creadoEn","actualizadoEn","publicadoEn") VALUES ($1,$2,$3,$4,$5,'PUBLICADO',$6,$6,$6)`,
          [
            j.tipo,
            j.titulo,
            j.descripcion,
            j.tema,
            JSON.stringify(j.contenido),
            ahora,
          ],
          client,
        );
      }
      await db.query(
        'INSERT INTO "Configuracion" (clave,valor) VALUES ($1,$2) ON CONFLICT (clave) DO NOTHING',
        ['demoJuegosV1', 'true'],
        client,
      );
    });
  }

  return { sembrar };
}
