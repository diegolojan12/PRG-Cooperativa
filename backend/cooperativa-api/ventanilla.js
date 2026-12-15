/* Pantalla de la ventanilla simulada. Todo se escribe con textContent: nunca se interpreta HTML. */
const $ = (id) => document.getElementById(id);
const form = $('alta');

async function pedir(ruta, datos) {
  const r = await fetch('/ventanilla/' + ruta, datos === undefined ? {} : {
    method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(datos),
  });
  const cuerpo = await r.json();
  if (!r.ok) throw Object.assign(new Error(cuerpo.mensaje), { campos: cuerpo.campos ?? {} });
  return cuerpo;
}
function filas(id, lista, celdas, vacio) {
  const nuevas = (lista.length ? lista : [null]).map((item) => {
    const tr = document.createElement('tr');
    for (const valor of item ? celdas(item) : [vacio]) {
      const td = document.createElement('td');
      if (valor instanceof Node) td.append(valor);
      else td.textContent = valor ?? '';
      if (!item) td.colSpan = 5;
      tr.append(td);
    }
    return tr;
  });
  $(id).replaceChildren(...nuevas);
}
function opciones(nombre, lista) {
  if (form.elements[nombre].options.length) return;
  form.elements[nombre].append(...lista.map((v) => new Option(v, v)));
}
const origen = { VENTANILLA: 'Ventanilla', VIRTUAL: 'Formulario virtual' };

async function cargar() {
  const d = await pedir('datos');
  opciones('agencia', d.agencias);
  opciones('productoAhorro', d.productos);
  $('totales').textContent = `${d.activas} cuentas activas · ${d.enTramite} por crear`;
  filas('porCrear', d.porCrear, (c) => {
    const boton = document.createElement('button');
    boton.textContent = 'Activar';
    boton.setAttribute('aria-label', 'Activar la cuenta de ' + c.nombre);
    boton.onclick = async () => {
      boton.disabled = true;
      try {
        await pedir(`cuentas/${c.numero}/activar`, {});
        $('mensaje').textContent = `La cuenta de ${c.nombre} quedó activa.`;
      } catch (error) {
        $('mensaje').textContent = error.message;
      }
      await cargar();
    };
    return [c.nombre, c.cedula, c.correo, c.agencia, boton];
  }, 'No hay cuentas por crear.');
  filas('recientes', d.recientes, (c) => [c.numero, c.nombre, c.cedula, c.agencia, origen[c.origen]], 'Aún no se abre ninguna cuenta.');
  filas('consultas', d.consultas, (c) => [
    new Date(c.fecha).toLocaleString('es-EC'), c.operacion === 'LOTE' ? 'Revisión por lote' : 'Una persona', c.personas, c.socios,
  ], 'SUMA aún no ha consultado.');
}
form.onsubmit = async (evento) => {
  evento.preventDefault();
  const boton = form.querySelector('button');
  const errores = (campos) => {
    for (const e of form.querySelectorAll('[data-error]')) {
      e.textContent = campos[e.dataset.error] ?? '';
      form.elements[e.dataset.error].setAttribute('aria-invalid', String(!!campos[e.dataset.error]));
    }
  };
  boton.disabled = true;
  errores({});
  try {
    const r = await pedir('cuentas', Object.fromEntries(new FormData(form)));
    form.reset();
    $('mensaje').textContent = `Cuenta ${r.numero} abierta y activa para ${r.nombre}.`;
    await cargar();
  } catch (error) {
    errores(error.campos ?? {});
    $('mensaje').textContent = error.message;
  } finally {
    boton.disabled = false;
  }
};
const refrescar = () => cargar().catch(() => ($('totales').textContent = 'Sin respuesta de la API de la Cooperativa.'));
refrescar();
setInterval(refrescar, 10_000);
