/** Límites de la organización por módulos (ADR-01, ADR-11 y ADR-14): falla si el código se vuelve a mezclar. */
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
    // Sin comentarios: los tipos de JSDoc no crean dependencias.
    const codigo = readFileSync(ruta, 'utf8').replace(/\/\*[\s\S]*?\*\//g, '').replace(/^\s*\/\/.*$/gm, '');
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

void test('una sola conexión por proceso: solo el arranque pide la base compartida (Singleton)', () => {
  assert.deepEqual(archivos.filter((a) => /new Database\(/.test(a.codigo)).map((a) => a.nombre), ['database.mjs']);
  assert.deepEqual(archivos.filter((a) => /Database\.instancia\(/.test(a.codigo)).map((a) => a.nombre).toSorted(), ['api.mjs', 'worker.mjs']);
});

/* ---------- Contratos de datos: cada tabla es de un solo módulo ---------- */
// Bitácora, avisos y parámetros: cada módulo escribe los suyos y Sistema o Administración los muestran.
const COMUNES = new Set(['Actividad', 'Notificacion', 'Configuracion']);
const tablasDe = (codigo) =>
  [...codigo.matchAll(/\b(?:FROM|JOIN|INTO|UPDATE)\s+"(\w+)"/g)].map(([, tabla]) => tabla).filter((tabla) => !COMUNES.has(tabla));

void test('ningún módulo lee ni modifica las tablas de otro: usa su contrato o una vista pub_', () => {
  const usan = {};
  for (const { modulo, codigo } of archivos.filter((a) => a.modulo))
    for (const tabla of tablasDe(codigo)) (usan[tabla] ??= new Set()).add(modulo);
  assert.ok(Object.keys(usan).length > 20);
  const compartidas = Object.entries(usan).filter(([, modulos]) => modulos.size > 1).map(([tabla, modulos]) => `${tabla}: ${[...modulos].toSorted().join(', ')}`);
  assert.deepEqual(compartidas, []);
});

/* ---------- Arquitectura hexagonal ---------- */
// Módulos que aún tienen consultas junto a sus rutas. La lista solo puede achicarse.
const POR_CONVERTIR = [];
const hexagonales = archivos.filter((a) => a.modulo && !POR_CONVERTIR.includes(a.modulo));
const capa = (nombre) => /^modulos\/[^/]+\/([^/]+)\//.exec(nombre)?.[1] ?? 'armado';

void test('en los módulos hexagonales el SQL vive solo en repositorios/ y HTTP solo en rutas/', () => {
  assert.deepEqual([...new Set(hexagonales.map((a) => a.modulo))].toSorted(), ['accesos', 'administracion', 'aprendizaje', 'comunidad', 'puntos', 'referidos', 'sistema']);
  const conSql = hexagonales.filter((a) => capa(a.nombre) !== 'repositorios' && /\.query(Raw)?\(|\b(SELECT|INSERT INTO|DELETE FROM)\b/.test(a.codigo));
  assert.deepEqual(conSql.map((a) => a.nombre), []);
  const conHttp = hexagonales.filter((a) => capa(a.nombre) !== 'rutas' && /\broute\('|\bres\.|\breq\./.test(a.codigo));
  assert.deepEqual(conHttp.map((a) => a.nombre), []);
});

void test('en los módulos hexagonales las dependencias apuntan hacia el dominio', () => {
  const puede = {
    dominio: ['dominio'], aplicacion: ['aplicacion', 'dominio'], rutas: ['dominio'], repositorios: ['dominio'],
    armado: ['aplicacion', 'dominio', 'rutas', 'repositorios'],
  };
  assert.deepEqual(
    importaciones((a) => hexagonales.includes(a), (i, a) => !i.startsWith('modulos/') || puede[capa(a.nombre)].includes(capa(i))),
    [],
  );
  // Los casos de uso no conocen la base, el servidor web ni librerías: todo les llega por sus puertos.
  assert.deepEqual(
    importaciones((a) => hexagonales.includes(a) && capa(a.nombre) === 'aplicacion', (i) => /^(modulos|comun)\//.test(i) || i === 'node:crypto'),
    [],
  );
});

void test('cada repositorio cumple un puerto declarado y los casos de uso no mencionan los repositorios', () => {
  // Aquí cuentan también los comentarios: un tipo tomado del repositorio ataría el caso de uso a PostgreSQL.
  const crudo = (nombre) => readFileSync(join(SRC, nombre), 'utf8');
  const deCapa = (cual) => readdirSync(SRC, { recursive: true }).map((f) => String(f).replaceAll('\\', '/'))
    .filter((f) => capa(f) === cual && /\.m[jt]s$/.test(f));
  assert.deepEqual(deCapa('aplicacion').filter((f) => /repositorios\//.test(crudo(f))), []);
  const repositorios = deCapa('repositorios');
  assert.equal(repositorios.length, 30);
  const sinPuerto = repositorios.filter((f) => {
    const puerto = /@returns \{import\('\.\.\/aplicacion\/puertos\.mjs'\)\.(\w+)\} \*\/\s+export (?:function|const) crear/.exec(crudo(f))?.[1];
    return !puerto || !crudo(f.replace(/repositorios\/.+/, 'aplicacion/puertos.mts')).includes(`export interface ${puerto} {`);
  });
  assert.deepEqual(sinPuerto, []);
});

void test('en la web, las pantallas y componentes piden los datos a su archivo *.api.ts (MVVM)', () => {
  const web = fileURLToPath(new URL('../../frontend/src/app', import.meta.url));
  const directas = readdirSync(web, { recursive: true, withFileTypes: true })
    .filter((f) => /\.(page|component)\.ts$/.test(f.name))
    .filter((f) => readFileSync(join(f.parentPath, f.name), 'utf8').includes('HttpClient'))
    .map((f) => f.name);
  assert.deepEqual(directas, []);
});
