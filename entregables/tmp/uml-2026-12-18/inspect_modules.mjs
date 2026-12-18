// Lee la forma real de los módulos: fábricas, puertos que reciben y operaciones que devuelven. No abre la base.
import { readdirSync, readFileSync, writeFileSync, existsSync } from 'node:fs';
import { pathToFileURL } from 'node:url';
const raiz = decodeURIComponent(new URL('../../../backend/src/', import.meta.url).pathname).replace(/^\/([A-Za-z]:)/, '$1');
const hueco = () => new Proxy(function () {}, { get: (_, k) => (k === Symbol.toPrimitive ? () => '' : k === 'then' ? undefined : hueco()), apply: () => hueco(), construct: () => hueco() });
const out = {};
for (const m of readdirSync(raiz + 'modulos')) {
  const mod = (out[m] = { aplicacion: [], repositorios: [], rutas: [], dominio: [] });
  for (const capa of Object.keys(mod)) {
    const dir = raiz + 'modulos/' + m + '/' + capa;
    if (!existsSync(dir)) continue;
    for (const f of readdirSync(dir)) {
      if (f === 'puertos.mjs') continue;
      const texto = readFileSync(dir + '/' + f, 'utf8');
      const exporta = await import(pathToFileURL(dir + '/' + f));
      for (const [nombre, v] of Object.entries(exporta)) {
        if (typeof v !== 'function') { continue; }
        const clase = /^class/.test(Function.prototype.toString.call(v));
        const item = { archivo: f, nombre, clase, linea: texto.slice(0, texto.indexOf(nombre)).split('\n').length, entradas: [], operaciones: [] };
        const firma = new RegExp(nombre + '(?: = )?\\s*\\((?:db, )?\\{([\\s\\S]*?)\\}(?:\\)| = )').exec(texto);
        if (firma) item.entradas = [...firma[1].replace(/:\s*\{[^}]*\}/g, '').replace(/\/\*[\s\S]*?\*\/|\/\/.*$/gm, '').matchAll(/(?:^|,)\s*(?:\.\.\.)?(\w+)/g)].map((x) => x[1]);
        if (/^crear/.test(nombre) && !clase) {
          try { const r = /repositorios/.test(capa) ? v(hueco(), hueco()) : v(hueco()); item.operaciones = typeof r === 'function' ? ['()'] : Object.keys(r ?? {}); } catch (e) { item.error = e.message; }
        }
        if (clase) { item.operaciones = [...Object.getOwnPropertyNames(v).filter((k) => typeof Object.getOwnPropertyDescriptor(v, k).value === 'function' && k !== 'prototype'), ...Object.getOwnPropertyNames(v.prototype).filter((k) => k !== 'constructor')]; }
        if (/^rutas/.test(nombre)) item.rutas = [...texto.matchAll(/route\(\s*'(\w+)',\s*'([^']+)'/g)].map((x) => x[1].toUpperCase() + ' ' + x[2]);
        mod[capa].push(item);
      }
    }
  }
}
writeFileSync(process.argv[2], JSON.stringify(out, null, 1));
for (const [m, x] of Object.entries(out)) for (const [c, l] of Object.entries(x)) for (const i of l) if (c !== 'dominio' || i.clase) console.log(m, c, i.nombre, i.error ?? '', i.entradas.length, i.operaciones.length, i.rutas?.length ?? '');
