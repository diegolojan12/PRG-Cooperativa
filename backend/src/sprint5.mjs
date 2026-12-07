/**
 * Sprint 5 · Juegos interactivos (Clasifica, Parejas, Simulador del mes) y borradores con IA
 * para juegos, trivia, capacitaciones y talleres. Todo se puede seguir haciendo a mano: la IA solo
 * propone un borrador que el gestor revisa antes de publicar.
 */
import express from 'express';
import {
  Capacitacion,
  DIFICULTADES,
  NIVELES_CURSO,
  PreguntaTrivia,
  TEMAS,
} from './dominio/aprendizaje.mjs';
import { ESTADOS_JUEGO, Juego, TIPOS_JUEGO } from './dominio/juegos.mjs';
import { JUEGOS_INICIALES } from './dominio/contenido-inicial.mjs';
import { ClienteIA } from './infraestructura/ia.mjs';

const json = (valor, porDefecto = null) => {
  try {
    return JSON.parse(valor ?? '');
  } catch {
    return porDefecto;
  }
};
const FUENTE_MAX_BYTES = 10 * 1024 * 1024;
const FUENTE_MAX_CARACTERES = 24_000;
const TIPOS_FUENTE = {
  'application/pdf': 'pdf',
  'application/vnd.openxmlformats-officedocument.wordprocessingml.document':
    'docx',
  'text/plain': 'txt',
  'text/markdown': 'txt',
};

/** Reglas comunes de todas las peticiones a la IA (contenido veraz y de Ecuador). */
const SISTEMA = `Eres el equipo de educación financiera de la Cooperativa de Ahorro y Crédito Padre Julián Lorente (Loja, Ecuador).
Escribes en español de Ecuador, claro y cercano, para socios adultos de cualquier nivel educativo.
Reglas:
- Usa SOLO la información del material fuente. No inventes cifras, tasas, leyes ni números de artículo.
- Si mencionas montos, usa dólares (USD) con coma decimal, como en Ecuador.
- Nada de HTML, Markdown ni emojis. Solo texto plano.
- Responde ÚNICAMENTE con un objeto JSON válido que cumpla el formato pedido, sin texto antes ni después.`;

const FORMATOS = {
  CLASIFICA: (
    n,
  ) => `Crea un juego «Clasifica»: el socio arrastra tarjetas a 2 o 3 canastas.
Formato: {"titulo": "máx 80", "descripcion": "máx 240", "contenido": {"canastas": [{"nombre": "máx 40"}], "tarjetas": [{"texto": "máx 90", "canasta": índice de la canasta desde 0, "explicacion": "por qué va ahí, máx 220"}]}}
Haz ${n} tarjetas (entre 4 y 16), situaciones cotidianas y concretas, repartidas entre todas las canastas.`,
  PAREJAS: (
    n,
  ) => `Crea un juego «Parejas»: el socio une cada concepto con su definición.
Formato: {"titulo": "máx 80", "descripcion": "máx 240", "contenido": {"parejas": [{"concepto": "máx 50", "definicion": "máx 160"}]}}
Haz ${n} parejas (entre 3 y 8), con conceptos distintos entre sí.`,
  SIMULADOR: (
    n,
  ) => `Crea un «Simulador del mes»: una historia corta de una persona de Loja que recibe su ingreso mensual y toma decisiones.
Formato: {"titulo": "máx 80", "descripcion": "máx 240", "contenido": {"personaje": "nombre, máx 40", "ingreso": entero en USD, "situaciones": [{"titulo": "máx 60", "texto": "máx 300", "opciones": [{"texto": "máx 120", "efecto": {"dinero": entero, "ahorro": entero, "deuda": entero}, "recomendada": true o false, "explicacion": "máx 220"}]}]}}
Haz ${n} situaciones (entre 3 y 6), cada una con 2 o 3 opciones y EXACTAMENTE una "recomendada": true. Los efectos son cambios en USD (positivos o negativos) coherentes con el ingreso.`,
};

export function crearSprint5({
  db,
  route,
  log,
  fail,
  now,
  sprint4,
  ia = new ClienteIA(process.env, {
    registrar: (x) =>
      !x.ok && console.warn('IA:', x.proveedor, x.modelo, x.error),
  }),
}) {
  const { gestor, participante, acreditar, cargarCapacitacion, ajustes } =
    sprint4;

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
    const user = await sprint4Usuario(req);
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
  async function sprint4Usuario(req) {
    try {
      return { ...(await gestor(req, 'juegos')), gestion: true };
    } catch (error) {
      if (error.status !== 403) throw error;
      return { ...(await participante(req, 'juegos')), gestion: false };
    }
  }

  route('get', '/juegos/:id', async (req, res) => {
    const user = await sprint4Usuario(req);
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

  /* ---------- IA: estado y fuentes ---------- */
  route('get', '/ia/estado', async (req, res) => {
    await gestorDeAlgo(req);
    res.json({
      disponible: ia.disponible,
      proveedores: ia.proveedores.map((p) => p.nombre),
    });
  });

  /** Juegos y trivia los gestiona el módulo «juegos»; capacitaciones y talleres, «aprende». */
  async function gestorDeAlgo(req) {
    try {
      return await gestor(req, 'juegos');
    } catch (error) {
      if (error.status !== 403) throw error;
      return gestor(req, 'aprende');
    }
  }
  const exigirIA = () => {
    if (!ia.disponible)
      fail(
        'El servicio de IA no está configurado. Puedes crear el contenido a mano.',
        409,
      );
  };

  route(
    'post',
    '/ia/fuentes',
    async (req, res) => {
      const user = await gestorDeAlgo(req);
      const tipo = String(req.headers['content-type'] ?? '')
        .split(';')[0]
        .trim();
      if (!Object.hasOwn(TIPOS_FUENTE, tipo))
        fail('Formato no admitido. Usa PDF, Word (.docx) o texto (.txt).', 415);
      const datos = req.body;
      if (!Buffer.isBuffer(datos) || !datos.length)
        fail('El archivo está vacío.');
      if (datos.length > FUENTE_MAX_BYTES)
        fail('El archivo supera 10 MB.', 413);
      let texto = '';
      try {
        if (TIPOS_FUENTE[tipo] === 'pdf') {
          const { extractText, getDocumentProxy } = await import('unpdf');
          texto = (
            await extractText(await getDocumentProxy(new Uint8Array(datos)), {
              mergePages: true,
            })
          ).text;
        } else if (TIPOS_FUENTE[tipo] === 'docx') {
          const mammoth = await import('mammoth');
          texto = (
            await (mammoth.default ?? mammoth).extractRawText({ buffer: datos })
          ).value;
        } else texto = datos.toString('utf8');
      } catch {
        fail(
          'No se pudo leer el archivo. Revisa que no esté dañado ni protegido con contraseña.',
          422,
        );
      }
      texto = texto
        .replace(/\u0000/g, '')
        .replace(/[ \t]+/g, ' ')
        .replace(/\n{3,}/g, '\n\n')
        .trim();
      if (texto.length < 200)
        fail(
          'El archivo casi no tiene texto (¿es una imagen escaneada?). Usa un archivo con texto seleccionable.',
          422,
        );
      let nombre = 'archivo';
      try {
        nombre =
          decodeURIComponent(
            String(req.headers['x-nombre-archivo'] ?? 'archivo'),
          )
            .replace(/[<>]/g, '')
            .slice(0, 150) || 'archivo';
      } catch {
        /* nombre por defecto */
      }
      await db.query(`DELETE FROM "FuenteIA" WHERE "creadoEn" < $1`, [
        new Date(Date.now() - 86_400_000).toISOString(),
      ]);
      const [fila] = await db.query(
        'INSERT INTO "FuenteIA" (nombre,texto,"creadoPor","creadoEn") VALUES ($1,$2,$3,$4) RETURNING id',
        [nombre, texto.slice(0, FUENTE_MAX_CARACTERES * 2), user.id, now()],
      );
      res.status(201).json({
        id: fila.id,
        nombre,
        caracteres: texto.length,
        recortado: texto.length > FUENTE_MAX_CARACTERES,
      });
    },
    express.raw({ type: () => true, limit: FUENTE_MAX_BYTES + 1 }),
  );

  /** Texto fuente: una capacitación existente o un archivo subido por el mismo gestor. */
  async function textoFuente(body, user) {
    if (body.capacitacionId) {
      const id = Number(body.capacitacionId);
      if (!Number.isSafeInteger(id) || id < 1)
        fail('No se encontró la capacitación.', 404);
      const c = await cargarCapacitacion(id);
      const partes = [c.titulo, c.descripcion];
      for (const m of c.modulos) {
        partes.push('\n## ' + m.titulo);
        for (const l of m.lecciones)
          partes.push(
            '### ' + l.titulo,
            l.contenido ?? '',
            l.transcripcion ?? '',
          );
      }
      return {
        texto: partes
          .filter(Boolean)
          .join('\n')
          .slice(0, FUENTE_MAX_CARACTERES),
        origen: 'la capacitación «' + c.titulo + '»',
      };
    }
    if (body.fuenteId) {
      const [f] = await db.query(
        'SELECT nombre,texto FROM "FuenteIA" WHERE id=$1 AND "creadoPor"=$2',
        [Number(body.fuenteId), user.id],
      );
      if (!f)
        fail('El archivo fuente ya no está disponible. Súbelo de nuevo.', 404);
      return {
        texto: f.texto.slice(0, FUENTE_MAX_CARACTERES),
        origen: 'el archivo «' + f.nombre + '»',
      };
    }
    fail('Elige una capacitación o sube un archivo como fuente.', 400, {
      fuente: 'Elige la fuente del contenido.',
    });
  }
  const tema = (valor) =>
    TEMAS.includes(valor)
      ? valor
      : fail('Elige el tema.', 400, { tema: 'Elige un tema.' });
  const cantidad = (valor, min, max, defecto) => {
    const n = Number(valor ?? defecto);
    return Number.isInteger(n) ? Math.min(max, Math.max(min, n)) : defecto;
  };
  const conFuente = (f, pedido) =>
    `Material fuente (${f.origen}):\n"""\n${f.texto}\n"""\n\n${pedido}`;

  /* ---------- IA: borradores (no se guardan: el gestor los revisa en el formulario) ---------- */
  route('post', '/ia/borradores/juego', async (req, res) => {
    const user = await gestor(req, 'juegos');
    exigirIA();
    const tipo = Object.hasOwn(TIPOS_JUEGO, req.body.tipo)
      ? req.body.tipo
      : fail('Elige el tipo de juego.', 400, { tipo: 'Elige un tipo.' });
    const t = tema(req.body.tema);
    const n = cantidad(
      req.body.cantidad,
      ...{ CLASIFICA: [4, 16, 8], PAREJAS: [3, 8, 6], SIMULADOR: [3, 6, 4] }[
        tipo
      ],
    );
    const f = await textoFuente(req.body, user);
    const r = await ia.generarJson({
      sistema: SISTEMA,
      usuario: conFuente(f, FORMATOS[tipo](n) + `\nTema del juego: ${t}.`),
      validar: (x) => Juego.validar({ ...x, tipo, tema: t }),
    });
    await log(
      req,
      user,
      'Borrador de juego generado con IA',
      r.datos.titulo,
      undefined,
      { datos: { tipo, proveedor: r.proveedor, modelo: r.modelo } },
    );
    res.json({
      ...r.datos,
      generadoIA: true,
      proveedor: r.proveedor,
      modelo: r.modelo,
    });
  });

  route('post', '/ia/borradores/trivia', async (req, res) => {
    const user = await gestor(req, 'juegos');
    exigirIA();
    const t = tema(req.body.tema);
    const dificultad = DIFICULTADES.includes(req.body.dificultad)
      ? req.body.dificultad
      : 'Básico';
    const n = cantidad(req.body.cantidad, 3, 15, 10);
    const f = await textoFuente(req.body, user);
    const r = await ia.generarJson({
      sistema: SISTEMA,
      usuario: conFuente(
        f,
        `Crea ${n} preguntas de trivia de dificultad ${dificultad} sobre el material.
Formato: {"preguntas": [{"enunciado": "10 a 300 caracteres", "opciones": ["2 a 4 opciones, máx 150 c/u"], "correcta": índice desde 0, "explicacion": "máx 300"}]}
Una sola opción correcta por pregunta; las incorrectas deben ser creíbles.`,
      ),
      validar: (x) => {
        const lista = (Array.isArray(x?.preguntas) ? x.preguntas : []).flatMap(
          (p) => {
            try {
              return [PreguntaTrivia.validar({ ...p, tema: t, dificultad })];
            } catch {
              return [];
            }
          },
        );
        if (lista.length < Math.ceil(n / 2))
          throw new Error('Muy pocas preguntas válidas.');
        return lista.slice(0, n);
      },
    });
    await log(
      req,
      user,
      'Preguntas de trivia generadas con IA',
      r.datos.length + ' preguntas',
      undefined,
      { datos: { proveedor: r.proveedor, modelo: r.modelo } },
    );
    res.json({ preguntas: r.datos, proveedor: r.proveedor, modelo: r.modelo });
  });

  route('post', '/ia/borradores/taller', async (req, res) => {
    const user = await gestor(req, 'aprende');
    exigirIA();
    const titulo = String(req.body.titulo ?? '')
      .trim()
      .slice(0, 100);
    const notas = String(req.body.notas ?? '')
      .trim()
      .slice(0, 2000);
    if (titulo.length < 5)
      fail('Escribe primero el título del taller.', 400, {
        titulo: 'Escribe el título.',
      });
    const r = await ia.generarJson({
      sistema: SISTEMA,
      usuario: `Redacta la descripción y la agenda de un taller presencial o virtual de la cooperativa.
Título: ${titulo}
Notas del gestor: ${notas || '(sin notas)'}
Formato: {"descripcion": "máx 600 caracteres, qué aprenderá y para quién es", "agenda": ["de 3 a 6 puntos, máx 120 c/u"]}
No inventes fechas, lugares, precios ni nombres de facilitadores.`,
      validar: (x) => {
        const descripcion = String(x?.descripcion ?? '').trim();
        const agenda = (Array.isArray(x?.agenda) ? x.agenda : [])
          .map((a) => String(a).trim())
          .filter((a) => a.length >= 3 && a.length <= 120)
          .slice(0, 10);
        if (
          descripcion.length < 30 ||
          descripcion.length > 600 ||
          /[<>]/.test(descripcion) ||
          agenda.length < 2
        )
          throw new Error('Formato no válido.');
        return { descripcion, agenda };
      },
    });
    await log(
      req,
      user,
      'Descripción de taller generada con IA',
      titulo,
      undefined,
      { datos: { proveedor: r.proveedor, modelo: r.modelo } },
    );
    res.json({ ...r.datos, proveedor: r.proveedor, modelo: r.modelo });
  });

  /**
   * Capacitación completa desde un archivo o el temario: plan → módulos (en paralelo) → prueba final.
   * Se guarda en BORRADOR y marcada como generada con IA; no se publica sin revisión.
   */
  route('post', '/ia/capacitaciones', async (req, res) => {
    const user = await gestor(req, 'aprende');
    exigirIA();
    const t = tema(req.body.tema);
    const nivel = NIVELES_CURSO.includes(req.body.nivel)
      ? req.body.nivel
      : 'Básico';
    const numModulos = cantidad(req.body.modulos, 2, 4, 3);
    // Una capacitación nueva nace de un temario propio, no de otra capacitación.
    if (!req.body.fuenteId)
      fail(
        'Sube el temario en PDF, Word o texto para generar la capacitación.',
        400,
        {
          fuente: 'Sube un archivo con el temario.',
        },
      );
    const f = await textoFuente({ fuenteId: req.body.fuenteId }, user);

    const plan = await ia.generarJson({
      sistema: SISTEMA,
      usuario: conFuente(
        f,
        `Diseña una capacitación virtual de nivel ${nivel} sobre el tema ${t}, basada en el material.
Formato: {"titulo": "5 a 100 caracteres", "descripcion": "máx 600", "aprendizajes": ["3 a 6 frases, máx 120 c/u"], "modulos": [{"titulo": "máx 100", "descripcion": "máx 300"}]}
Exactamente ${numModulos} módulos, en un orden lógico.`,
      ),
      validar: (x) => {
        const c = Capacitacion.validar({
          ...x,
          tema: t,
          nivel,
          puntajeMinimo: 70,
          duracionMin: 30,
        });
        const modulos = (Array.isArray(x?.modulos) ? x.modulos : [])
          .slice(0, numModulos)
          .map((m) => Capacitacion.validarModulo(m));
        if (modulos.length < 2) throw new Error('Faltan módulos.');
        return { ...c, aprendizajes: c.aprendizajes.slice(0, 6), modulos };
      },
    });
    const temario = plan.datos.modulos
      .map((m, i) => `${i + 1}. ${m.titulo}`)
      .join('\n');
    const pregunta = (p, temaPregunta) =>
      Capacitacion.validarPregunta({ ...p, tema: p?.tema || temaPregunta });

    const modulos = await Promise.all(
      plan.datos.modulos.map((m, i) =>
        ia.generarJson({
          sistema: SISTEMA,
          usuario: conFuente(
            f,
            `Capacitación: «${plan.datos.titulo}». Temario:\n${temario}\n
Escribe el contenido del módulo ${i + 1}: «${m.titulo}» (${m.descripcion}).
Formato: {"lecciones": [{"titulo": "máx 120", "contenido": "lectura de 600 a 2500 caracteres, con párrafos separados por saltos de línea", "minutos": entero de 3 a 10}], "preguntas": [{"tipo": "UNICA" o "MULTIPLE" o "VF", "enunciado": "máx 300", "opciones": ["2 a 4, máx 150 c/u; para VF no hace falta"], "correctas": [índices desde 0; para VF [0]=Verdadero o [1]=Falso], "explicacion": "máx 300"}]}
De 2 a 3 lecciones y de 2 a 3 preguntas sobre lo que dicen las lecciones.`,
          ),
          validar: (x) => {
            const lecciones = (Array.isArray(x?.lecciones) ? x.lecciones : [])
              .slice(0, 3)
              .map((l) =>
                Capacitacion.validarMaterial({ ...l, tipo: 'TEXTO' }),
              );
            const preguntas = (Array.isArray(x?.preguntas) ? x.preguntas : [])
              .slice(0, 3)
              .map((p) => pregunta(p, m.titulo.slice(0, 60)));
            if (!lecciones.length || !preguntas.length)
              throw new Error('Módulo incompleto.');
            return { ...m, lecciones, preguntas };
          },
        }),
      ),
    );
    const final = await ia.generarJson({
      sistema: SISTEMA,
      usuario: conFuente(
        f,
        `Capacitación: «${plan.datos.titulo}». Temario:\n${temario}\n
Escribe la prueba final.
Formato: {"preguntas": [{"tipo": "UNICA" o "MULTIPLE" o "VF", "enunciado": "máx 300", "opciones": [...], "correctas": [...], "explicacion": "máx 300", "tema": "módulo al que corresponde, máx 60"}], "abierta": "una pregunta de reflexión personal, máx 300"}
Haz 10 preguntas calificables que cubran todos los módulos. Las de tipo UNICA y MULTIPLE llevan de 2 a 4 opciones.`,
      ),
      validar: (x) => {
        const preguntas = (Array.isArray(x?.preguntas) ? x.preguntas : [])
          .slice(0, 12)
          .flatMap((p) => {
            try {
              return [pregunta(p, 'Prueba final')];
            } catch {
              return [];
            }
          });
        if (preguntas.length < Capacitacion.MIN_PREGUNTAS_FINAL)
          throw new Error('Faltan preguntas finales.');
        const abierta = String(x?.abierta ?? '').trim();
        if (abierta.length >= 10)
          preguntas.push(
            pregunta(
              { tipo: 'ABIERTA', enunciado: abierta.slice(0, 300) },
              'Reflexión',
            ),
          );
        return preguntas;
      },
    });

    const c = plan.datos;
    const minutos =
      modulos.reduce(
        (s, m) => s + m.datos.lecciones.reduce((a, l) => a + l.minutos, 0),
        0,
      ) + 10;
    const id = await db.transaction(async (client) => {
      const ahora = now();
      const [fila] = await db.query(
        `INSERT INTO "Capacitacion" (titulo,descripcion,tema,"duracionMin","puntajeMinimo",aleatorio,"mostrarRespuestas",nivel,portada,aprendizajes,requisitos,"creadoPor","creadoEn","actualizadoEn","generadoIA")
         VALUES ($1,$2,$3,$4,70,false,true,$5,NULL,$6,'[]',$7,$8,$8,true) RETURNING id`,
        [
          c.titulo,
          c.descripcion,
          t,
          Math.min(600, Math.max(5, minutos)),
          nivel,
          JSON.stringify(c.aprendizajes),
          user.id,
          ahora,
        ],
        client,
      );
      let ordenLeccion = 0;
      let ordenPregunta = 0;
      const guardarPregunta = (p, moduloId) =>
        db.query(
          'INSERT INTO "PreguntaCapacitacion" ("capacitacionId","moduloId",tipo,enunciado,opciones,correctas,tema,explicacion,orden) VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9)',
          [
            fila.id,
            moduloId,
            p.tipo,
            p.enunciado,
            JSON.stringify(p.opciones),
            JSON.stringify(p.correctas),
            p.tema,
            p.explicacion,
            ++ordenPregunta,
          ],
          client,
        );
      for (const [i, { datos: m }] of modulos.entries()) {
        const [mod] = await db.query(
          'INSERT INTO "ModuloCapacitacion" ("capacitacionId",titulo,descripcion,orden) VALUES ($1,$2,$3,$4) RETURNING id',
          [fila.id, m.titulo, m.descripcion, i + 1],
          client,
        );
        for (const l of m.lecciones)
          await db.query(
            'INSERT INTO "MaterialCapacitacion" ("capacitacionId","moduloId",tipo,titulo,contenido,transcripcion,minutos,orden) VALUES ($1,$2,$3,$4,$5,$6,$7,$8)',
            [
              fila.id,
              mod.id,
              'TEXTO',
              l.titulo,
              l.contenido,
              '',
              l.minutos,
              ++ordenLeccion,
            ],
            client,
          );
        for (const p of m.preguntas) await guardarPregunta(p, mod.id);
      }
      for (const p of final.datos) await guardarPregunta(p, null);
      return fila.id;
    });
    await log(
      req,
      user,
      'Capacitación generada con IA (borrador)',
      c.titulo,
      undefined,
      {
        objetivoId: id,
        datos: { proveedor: plan.proveedor, modelo: plan.modelo },
      },
    );
    res.status(201).json({
      id,
      titulo: c.titulo,
      modulos: modulos.length,
      proveedor: plan.proveedor,
      modelo: plan.modelo,
    });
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

  return { ia, sembrar };
}
