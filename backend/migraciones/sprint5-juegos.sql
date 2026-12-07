-- Juegos interactivos además de la trivia: Clasifica, Parejas y Simulador del mes.
-- El contenido es JSON validado por el dominio (src/dominio/juegos.mjs).
CREATE TABLE IF NOT EXISTS "Juego" (
  id SERIAL PRIMARY KEY,
  tipo TEXT NOT NULL CHECK (tipo IN ('CLASIFICA', 'PAREJAS', 'SIMULADOR')),
  titulo TEXT NOT NULL,
  descripcion TEXT NOT NULL DEFAULT '',
  tema TEXT NOT NULL,
  contenido TEXT NOT NULL,
  estado TEXT NOT NULL DEFAULT 'BORRADOR' CHECK (estado IN ('BORRADOR', 'PUBLICADO', 'INACTIVO')),
  -- Borrador hecho con IA: no se publica sin que el gestor confirme que lo revisó.
  "generadoIA" BOOLEAN NOT NULL DEFAULT false,
  "creadoPor" INTEGER REFERENCES "Usuario"(id),
  "creadoEn" TEXT NOT NULL,
  "actualizadoEn" TEXT NOT NULL,
  "publicadoEn" TEXT
);
CREATE INDEX IF NOT EXISTS juego_estado ON "Juego"(estado, "publicadoEn" DESC);

CREATE TABLE IF NOT EXISTS "PartidaJuego" (
  id SERIAL PRIMARY KEY,
  "juegoId" INTEGER NOT NULL REFERENCES "Juego"(id),
  "usuarioId" INTEGER NOT NULL REFERENCES "Usuario"(id),
  aciertos INTEGER NOT NULL,
  total INTEGER NOT NULL,
  puntos INTEGER NOT NULL DEFAULT 0,
  fecha TEXT NOT NULL
);
CREATE INDEX IF NOT EXISTS partida_juego_usuario ON "PartidaJuego"("usuarioId", fecha DESC);
