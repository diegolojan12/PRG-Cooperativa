/** Límites de la organización por módulos (ADR-01 y ADR-11): falla si el código se vuelve a mezclar. */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readdirSync, readFileSync } from 'node:fs';
import { dirname, join, relative, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const SRC = fileURLToPath(new URL('../src', import.meta.url));
const archivos = readdirSync(SRC, { recursive: true, withFileTypes: true })
  .filter((f) => f.isFile() && f.name.endsWith('.mjs'))
  .map((f) => {
    const ruta = join(f.parentPath, f.name);
    const codigo = readFileSync(ruta, 'utf8');
    const nombre = relative(SRC, ruta).replaceAll('\\', '/');
    const importa = [...codigo.matchAll(/(?:from|import\()\s*'([^']+)'/g)].map(([, de]) =>
      de.startsWith('.') ? relative(SRC, resolve(dirname(ruta), de)).replaceAll('\\', '/') : de);
    return { nombre, codigo, importa, dominio: nombre.includes('/dominio/'), modulo: /^modulos\/([^/]+)/.exec(nombre)?.[1] };
  });
const importaciones = (filtro, permitido) =>
  archivos.filter(filtro).flatMap((a) => a.importa.filter((i) => !permitido(i, a)).map((i) => `${a.nombre} importa ${i}`));

void test('las reglas de negocio no conocen la base, la red ni los archivos', () => {
  assert.ok(archivos.some((a) => a.dominio));
  assert.deepEqual(importaciones((a) => a.dominio, (i) => i.includes('/dominio/') || i === 'node:crypto'), []);
  assert.deepEqual(archivos.filter((a) => a.dominio && /\.query(Raw)?\(|\bfetch\(/.test(a.codigo)).map((a) => a.nombre), []);
});

void test('un módulo solo importa las reglas de otro; sus servicios los recibe desde api.mjs', () => {
  assert.deepEqual(
    importaciones((a) => a.modulo, (i, a) => !i.startsWith('modulos/') || i.startsWith(`modulos/${a.modulo}/`) || i.includes('/dominio/')),
    [],
  );
  assert.deepEqual(importaciones((a) => /^(comun|infraestructura)\//.test(a.nombre), (i) => !i.startsWith('modulos/')), []);
});

void test('api.mjs solo arma los módulos: no tiene rutas ni consultas', () => {
  const { codigo } = archivos.find((a) => a.nombre === 'api.mjs');
  assert.doesNotMatch(codigo, /\broute\('|\.query\(|\b(SELECT|INSERT|UPDATE|DELETE)\b/);
});

void test('cada tabla la modifica un solo módulo', () => {
  // Las de uso común: bitácora, avisos, parámetros y archivos subidos.
  const comunes = new Set(['Actividad', 'Notificacion', 'Configuracion', 'Archivo']);
  // Referidos guarda en «Usuario» el código para invitar y el resultado de validar la cuenta (RF-09, RF-50).
  const excepciones = new Set(['Usuario: accesos, referidos']);
  const dueños = {};
  for (const { modulo, codigo } of archivos.filter((a) => a.modulo))
    for (const [, tabla] of codigo.matchAll(/(?:INSERT INTO|UPDATE|DELETE FROM) "(\w+)"/g))
      if (!comunes.has(tabla)) (dueños[tabla] ??= new Set()).add(modulo);
  const compartidas = Object.entries(dueños)
    .filter(([, modulos]) => modulos.size > 1)
    .map(([tabla, modulos]) => `${tabla}: ${[...modulos].toSorted().join(', ')}`);
  assert.deepEqual(compartidas.filter((x) => !excepciones.has(x)), []);
});

void test('en la web, las pantallas y componentes piden los datos a su archivo *.api.ts (MVVM)', () => {
  const web = fileURLToPath(new URL('../../frontend/src/app', import.meta.url));
  const directas = readdirSync(web, { recursive: true, withFileTypes: true })
    .filter((f) => /\.(page|component)\.ts$/.test(f.name))
    .filter((f) => readFileSync(join(f.parentPath, f.name), 'utf8').includes('HttpClient'))
    .map((f) => f.name);
  assert.deepEqual(directas, []);
});
