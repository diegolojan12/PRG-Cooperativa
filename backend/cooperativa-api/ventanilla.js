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
      if (!item) td.colSpan = 6;
      tr.append(td);
    }
    return tr;
  });
  $(id).replaceChildren(...nuevas);
}
function opciones(nombre, lista) {
  if (form.elements[nombre].options.length) return;
  // Las agencias llegan como { codigo, nombre }: se elige por nombre y se guarda el código.
  form.elements[nombre].append(...lista.map((v) => (typeof v === 'object' ? new Option(v.nombre, v.codigo) : new Option(v, v))));
}
const origen = { VENTANILLA: 'Ventanilla', VIRTUAL: 'Formulario virtual' };

/** Productos de ahorro { nombre, para }: se muestran los de socio o los de cliente según la casilla. */
let productos = [];
function productosSegunVinculo() {
  const socio = form.elements.haceSocio.checked;
  const lista = form.elements.productoAhorro;
  const elegido = lista.value;
  const visibles = productos.filter((p) => p.para === 'TODOS' || p.para === (socio ? 'SOCIO' : 'CLIENTE'));
  lista.replaceChildren(...visibles.map((p) => new Option(p.nombre, p.nombre)));
  if (visibles.some((p) => p.nombre === elegido)) lista.value = elegido;
}
form.elements.haceSocio.addEventListener('change', productosSegunVinculo);

/** Socio con su número, o cliente con el botón para que compre sus certificados de aportación. */
function vinculo(c) {
  if (c.numeroSocio) return 'Socio n.º ' + c.numeroSocio;
  const boton = document.createElement('button');
  boton.textContent = 'Hacer socio';
  boton.setAttribute('aria-label', 'Registrar los certificados de aportación de ' + c.nombre);
  boton.onclick = async () => {
    boton.disabled = true;
    try {
      const r = await pedir('socios/' + c.cedula, {});
      $('mensaje').textContent = `${r.nombre} ya es socio: número ${r.numeroSocio}.`;
    } catch (error) {
      $('mensaje').textContent = error.message;
    }
    await cargar();
  };
  const caja = document.createElement('span');
  caja.append('Cliente ', boton);
  return caja;
}

async function cargar() {
  const d = await pedir('datos');
  opciones('agencia', d.agencias);
  if (!productos.length) {
    productos = d.productos;
    productosSegunVinculo();
  }
  $('totales').textContent = `${d.activas} cuentas activas`;
  filas('recientes', d.recientes, (c) => [c.numero, c.nombre, c.cedula, c.agencia, origen[c.origen], vinculo(c)], 'Aún no se abre ninguna cuenta.');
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
    const r = await pedir('cuentas', { ...Object.fromEntries(new FormData(form)), haceSocio: form.elements.haceSocio.checked });
    form.reset();
    productosSegunVinculo();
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
void refrescar();
setInterval(refrescar, 10_000);
