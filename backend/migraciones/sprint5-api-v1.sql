-- La API pasa a /api/v1 (ADR-13): las portadas subidas guardan su dirección completa.
UPDATE "Capacitacion" SET portada = replace(portada, '/api/archivos/', '/api/v1/archivos/') WHERE portada LIKE '/api/archivos/%';
UPDATE "Taller" SET portada = replace(portada, '/api/archivos/', '/api/v1/archivos/') WHERE portada LIKE '/api/archivos/%';
UPDATE "Publicacion" SET portada = replace(portada, '/api/archivos/', '/api/v1/archivos/') WHERE portada LIKE '/api/archivos/%';
