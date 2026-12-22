# Core financiero de la Cooperativa (FitCoop simulado)

SUMA pregunta a la Cooperativa Padre Julián Lorente si una persona ya tiene cuenta de ahorro. Como la Cooperativa aún no entrega su API, el proyecto incluye una **simulada**: un programa aparte, con su propia base de datos, que se carga con el archivo `backend/datos/cuentas-cooperativa.csv`. SUMA solo la conoce por HTTP, así que cambiarla por la real consiste en cambiar la dirección, la clave y, si el contrato es distinto, un solo archivo.

```text
 Navegador ──> SUMA (3000) ──HTTP + X-Api-Key──> API de la Cooperativa (4100)
                   │                                     │
             esquema public                      esquema cooperativa  <── backend/datos/cuentas-cooperativa.csv
```

El CSV solo es la **carga inicial**: se lee una vez y desde ahí todo vive en PostgreSQL, esquema `cooperativa`. SUMA nunca lee el archivo. Todas sus personas son inventadas, también las fechas de nacimiento.

| Pieza | Dónde |
| --- | --- |
| API simulada | `backend/cooperativa-api/` |
| Adaptador de SUMA | `backend/src/infraestructura/cooperativa-api.mjs` |
| Reglas de referido a socio | `backend/src/modulos/referidos/dominio/validacion.mjs` |
| Horario de las consultas | `backend/src/modulos/referidos/dominio/turnos.mjs` |

## Qué se simula de FitCoop

La Cooperativa trabaja con el core financiero **FitCoop**, según su [calificación de riesgo](https://globalratings.com.ec/wp-content/uploads/038-COAC-2025-INFORMEFINAL-COAC-PADRE_JULIAN_LORENTE-DIC.pdf). Su proveedor no publica las tablas ni una API, así que aquí **no se copia FitCoop**: se simula lo único que SUMA necesita, saber si una persona tiene una cuenta activa.

Para que los datos se parezcan a los reales, las tablas usan campos y códigos que la Superintendencia de Economía Popular y Solidaria (SEPS) obliga a reportar a toda cooperativa:

| Tabla simulada | Columna | Campo oficial | Valores |
| --- | --- | --- | --- |
| `socio` | `tipo_identificacion` | S01 · Tipo de identificación | `C` cédula |
| `socio` | `identificacion` | S01 · Identificación del sujeto | 10 dígitos |
| `socio` | `nombres`, `apellidos` | S01 · Apellidos y nombres (un solo campo) | — |
| `deposito` | `numero_cuenta` | D01 · Número de cuenta – documento | 10 dígitos |
| `deposito` | `tipo_cuenta` | D01 · Tipo de cuenta | `V` depósitos a la vista |
| `deposito` | `tipo_deposito` | D01 · Tipo de depósito | `DA` depósitos de ahorro |
| `deposito` | `estado_cuenta` | D01 · Estado de la cuenta | `1` activa, `2` inactiva, `3` cancelada |
| `deposito` | `oficina` | D01 · Código de oficina | Nombre de la agencia |
| `deposito` | `fecha_apertura` | D01 · Fecha de emisión o apertura de depósitos | Fecha |

Son propios de la simulación la fecha de nacimiento, el correo y el celular, el producto comercial y el origen. Los saldos y movimientos, que D01 sí incluye, se omiten a propósito: SUMA no debe conocerlos (RNF-23).

Fuentes: manuales de la SEPS de [socios, S01 v4.0](https://www.seps.gob.ec/wp-content/uploads/Manual-de-socios-Version-V4-0-23ago2024.pdf), [depósitos, D01 v10.0](https://www.seps.gob.ec/wp-content/uploads/01.-Manual-de-Depositos_V10.0_17jul2026.pdf) y [tablas de información v30.0](https://www.seps.gob.ec/wp-content/uploads/Manual-Te%CC%81cnico-de-Tablas-de-Informacio%CC%81n-V30-0_14ago2025.pdf).

## Cómo se verifica una persona

El registro va **por etapas**: se pide cada dato cuando hace falta.

| Quién | Qué se le pide y cuándo |
| --- | --- |
| Llega sin invitación | Nombre (puede ser un apodo), correo, celular y provincia. Queda como «Comunidad SUMA». Si tiene cuenta en la Cooperativa, la verifica cuando quiera en *Mi cuenta*, con su cédula y su fecha de nacimiento |
| Llega con una invitación | Primero su cédula. Si es una persona nueva, aparecen los demás datos y su fecha de nacimiento. Si ya tiene o tuvo una cuenta, se le ofrece registrarse sin la invitación; si ya tiene perfil en SUMA, iniciar sesión |

Después:

1. La persona sin cuenta la abre en la Cooperativa. En la realidad es **en persona**; en la demostración se registra en la ventanilla simulada.
2. SUMA consulta a la API **a las 8:00, 12:00, 16:00 y 20:00** (hora de Ecuador) por quienes dieron su cédula y su fecha de nacimiento y aún no están verificados, durante 30 días desde que las dieron. También al entrar a *Mi cuenta*, con *Volver a consultar* o cuando administración pulsa *Verificar ahora* en el tablero.
3. Si la API responde `SOCIO`, la persona queda verificada y, si fue invitada, el referido se aprueba y ambos reciben sus puntos.

Reglas:

- La cédula sola no basta: debe coincidir también la **fecha de nacimiento** registrada en la Cooperativa. El correo, el celular y el nombre no se comparan, porque cambian o se escriben de otra forma.
- La cédula y la fecha se pueden corregir hasta 3 veces al día, para que nadie adivine la fecha de otra persona. Se guardan cifradas; una cédula, un perfil.
- Si los datos no coinciden, el mensaje es el mismo que cuando no hay cuenta, para no revelar quién es cliente. La revisión de la cédula con una invitación sí dice si la persona es nueva; por eso exige un código válido y admite 20 consultas cada 15 minutos por conexión.
- El nombre de los certificados se escribe aparte, en *Mi perfil*, y es opcional.
- Si la cuenta es anterior a la invitación, la persona queda verificada, pero el referido se rechaza y no da puntos.
- Si la API no responde, nadie cambia de estado. Se reintenta cada 5 minutos (`reintentoValidacionMinutos`). Al arrancar, SUMA recupera el turno que se haya perdido.

**Límite conocido:** quien sepa la cédula y la fecha de nacimiento de otra persona, por ejemplo un familiar, podría hacerse pasar por ella. SUMA no mueve dinero ni muestra saldos, y soporte puede liberar una cédula mal usada.

### Mejora futura: foto de la cédula y del rostro

Para comprobar que la persona es quien dice ser haría falta comparar su rostro con la foto de su cédula, como hacen los bancos al abrir cuentas en línea. No se construyó porque necesita terceros que la Cooperativa debe contratar:

- El [Registro Civil](https://www.gob.ec/dgrcic/tramites/verificacion-sistema-nacional-identificacion-ciudadana-consulta-demografico-mas-biometrico) ofrece la consulta demográfica más biométrica a entidades con un contrato de adhesión (US$ 0,30 por consulta; US$ 0,15 la demográfica).
- El rostro es un dato biométrico: la norma de protección de datos de septiembre de 2026 pide consentimiento explícito, evaluación de impacto y una alternativa que no use el rostro ([resumen de prensa](https://www.primicias.ec/sociedad/imagen-huella-rostro-voz-datos-biometricos-personales-norma-ecuador-132986/)).

El código dactilar tampoco se pide: no está en los datos que entregó la Cooperativa.

## Probarlo

`INICIAR-SUMA.cmd` ya arranca la API. A mano, desde `backend/`:

```powershell
npm run cooperativa:api
```

Demostración (clave de las cuentas: `Suma2026!`):

1. Entra como `maria@suma.ec`: aparece como **Comunidad SUMA**.
2. Abre la [ventanilla simulada](http://localhost:4100/ventanilla/) y registra a María López, cédula `1105551111`, fecha de nacimiento `25/09/2001`, correo `maria@suma.ec`, celular `0990000002`.
3. Vuelve a *Mi cuenta* de María: ya es **Socio / Cliente**.
4. En la ventanilla, registra a Jorge Loján, cédula `1105550006`, fecha de nacimiento `12/04/1999`, correo `jorge@suma.ec`, celular `0990000004`, sin la casilla de certificados. Entra como `admin@suma.ec`, abre el tablero completo y pulsa *Verificar ahora*: Jorge queda verificado por la revisión por lotes.
5. Sin invitación: crea un perfil nuevo con cualquier apodo y, en *Mi cuenta*, verifica a Ana Villacís con la cédula `0926581349` y la fecha `06/07/1963`.

Para borrar lo hecho en la ventanilla y volver al CSV:

```powershell
npm run cooperativa:reiniciar
```

Las personas ya verificadas en SUMA siguen siéndolo.

En el CSV, la columna «Cuenta Activa» vale `Sí`, `Inactiva` o `Cancelada`. No hay cuentas «por crear»: en la agencia la cuenta queda abierta en el momento, y el reporte de cuentas de la Cooperativa solo tiene cuentas activas e inmovilizadas. La simulación las tuvo hasta el 2026-12-20; al arrancar, la API quita las que quedaban. La fila de Mateo Rivera (`1150124951`) tiene una cédula con dígito verificador incorrecto: está en la Cooperativa simulada, pero no puede registrarse en SUMA.

## Contrato

Todas las rutas `/v1`, salvo `/v1/salud`, exigen la cabecera `X-Api-Key`. La cédula viaja siempre en el cuerpo, nunca en la dirección.

| Método y ruta | Para qué |
| --- | --- |
| `GET /v1/salud` | Saber si la API está en marcha |
| `POST /v1/socios/verificacion` | Consultar a una persona |
| `POST /v1/socios/verificacion-lote` | Consultar de 1 a 200 personas |
| `GET /v1/catalogo` | Agencias (código y nombre) |

```http
POST /v1/socios/verificacion
X-Api-Key: clave-demo-lorente
Content-Type: application/json

{ "cedula": "1105551111", "fechaNacimiento": "2001-09-25" }
```

El `correo` solo sirve para personas sin cédula en SUMA (cuentas antiguas) y se ignora si se envía la cédula.

```json
{ "estado": "SOCIO", "coincidencia": "CEDULA", "vinculo": "CLIENTE", "abiertaEn": "2026-12-15", "clienteDesde": "2026-12-15" }
```

| Estado | Significado |
| --- | --- |
| `SOCIO` | Tiene una cuenta activa |
| `SIN_CUENTA_ACTIVA` | Tuvo una cuenta, hoy inactiva o cancelada |
| `NO_REGISTRADO` | No consta en la Cooperativa |
| `DATOS_NO_COINCIDEN` | La cédula existe, pero falta la fecha de nacimiento o no es la registrada |

`abiertaEn` es la apertura de su cuenta activa más antigua. `clienteDesde` es la de su primera cuenta, aunque hoy esté inactiva o cancelada. SUMA usa `clienteDesde` para saber si la persona ya era cliente antes de que la refirieran: reactivar una cuenta o abrir otra no la convierte en un referido nuevo. En el reporte de la Cooperativa del 2026-10-31, 23 062 socios tenían todas sus cuentas inmovilizadas.

El estado `SOCIO` solo dice que la cuenta está activa. Si la persona es socia o cliente lo dice `vinculo`:

| Vínculo | Significado |
| --- | --- |
| `SOCIO` | Compró certificados de aportación: tiene número de socio, voz y voto |
| `CLIENTE` | Tiene una cuenta, pero no certificados de aportación |
| `null` | La cédula no se confirmó con la fecha de nacimiento: no se dice a otra persona |

En SUMA, quien tiene la cuenta verificada aparece como «Socio / Cliente», y *Mi cuenta* le dice cuál de los dos es. Al cliente se le invita a comprar sus certificados en una agencia, y SUMA lo sigue consultando en cada revisión hasta que pase a socio. En la ventanilla simulada, la casilla «Compra sus certificados de aportación» decide el vínculo al abrir la cuenta, y el botón «Hacer socio» lo cambia después.

El lote recibe `{ "personas": [...] }` y devuelve `{ "resultados": [...] }` en el mismo orden. Nunca se devuelven nombres, números de cuenta ni saldos. Errores: `400` datos incorrectos, `401` clave ausente o incorrecta.

## Agencias

Como en los reportes de FitBank, el core guarda el **código** de la sucursal (`CSUCURSAL`) y no su nombre; el catálogo da el nombre. Son las 21 agencias de [lorente.fin.ec/agencias](https://www.lorente.fin.ec/agencias/). Los códigos se dedujeron del reporte de captaciones del 2026-10-31, por la provincia de domicilio de los socios de cada sucursal:

| Código | Agencia | Certeza |
| --- | --- | --- |
| 1 | Matriz | Probable: la sucursal más grande de Loja |
| 10 | Piñas | Segura: única sucursal de El Oro |
| 15 | El Carmen | Segura: única de Manabí |
| 16 | Santo Domingo | Segura: única de Santo Domingo |
| 2 y 4 | Yantzaza y El Pangui | Por confirmar (el 4 tiene socios de Morona Santiago, vecina de El Pangui) |
| 3, 5, 6, 8, 9, 11 y 12 | Centro, Loja, Catamayo, Amaluza, Cariamanga, Gonzanamá y Celica | Por confirmar: todas son de Loja |
| 13, 17 y 18 | Quito El Ejido, Quito Sur y Machachi | Por confirmar (el 18 tiene socios de Cotopaxi, vecina de Machachi) |
| 19, 20 y 21 | Riobamba, Licto y Cebadas | Por confirmar |
| 25 y 26 | Guayaquil Centro y Guayaquil California | Por confirmar |

Los nombres son los de la página de agencias. El formulario «Solicitar producto» del mismo sitio llama a tres de ellas de otra forma: «Quito» (Quito El Ejido), «9 de Octubre» (Guayaquil Centro, en Baquerizo Moreno y 9 de Octubre) y «Parque California» (Guayaquil California). La API acepta también esos nombres, y el buscador de agencias de SUMA los encuentra.

El código 27 solo aparece en los depósitos a plazo fijo y no se asignó. Con la API real basta con reemplazar esta tabla en `cooperativa-api/formulario.mjs`.

## Productos de ahorro

Los nombres son los del reporte de cuentas de la Cooperativa del 2026-10-31. Quién abre cada uno sale del mismo reporte: si casi todas sus cuentas tienen número de socio, es de socios; si casi ninguna, de clientes.

| Producto | Lo abre | Cuentas con número de socio |
| --- | --- | --- |
| Ahorro Socio | Socio | 67 670 de 81 254 |
| Ahorro Clientes | Cliente | 3 297 de 27 126 |
| Ahorro Programado | Socio | 1 050 de 1 054 |
| Ahorro Programado Clientes | Cliente | 50 de 557 |
| Ahorro Programado Navideño, Gold, Escolar, Ejecutivo y Futuro | Ambos | de 64 % a 81 % |
| Ahorro Programado Infantil | Ambos | 25 de 286 |
| Cuenta Básica | Ambos | 198 de 541 |

No se ofrecen Ahorro Obligatorio ni Ahorro Encaje, que van con los certificados de aportación o con un crédito; tampoco Ahorro Convenio, que es para empresas con convenio, ni Ahorro Plus y Ahorro Coop Virtual, que casi no se usan. Ahorro Programado En Línea tampoco se ofrece: lo contrata quien ya tiene una cuenta (ver «Apertura de cuentas»). La ventanilla muestra los productos según la casilla de certificados, y la API rechaza un producto de socios sin certificados o uno de clientes con ellos. Las cuentas con los 4 nombres inventados de la primera versión pasan solas al producto real al arrancar.

## Apertura de cuentas

La **primera cuenta** se abre en una agencia: una persona nueva no la puede abrir en línea. En línea solo contrata productos quien **ya tiene una cuenta**:

- Coop Virtual, la banca en línea de la Cooperativa, se activa con la cédula y un código que llega al correo registrado en la Cooperativa; sin correo registrado, hay que ir a la agencia ([manual de Coop Virtual](https://www.lorente.fin.ec/wp-content/uploads/2022/01/manual-coop-virtual-PJL.pdf), 2022).
- Desde ahí se abre un depósito a plazo fijo con débito de una cuenta propia ([manual «Inversión en línea»](https://www.lorente.fin.ec/wp-content/uploads/2023/11/Manual_COOPVIRTUAL1.pdf), 2023).
- Ahorro Programado En Línea existe desde 2024 (811 abiertas en 2026). No hay una página oficial que explique cómo se abre, pero en el reporte de cuentas 748 de sus 749 socios ya tenían otra cuenta y 536 de sus 935 cuentas tienen transferencia automática desde otra cuenta: todo indica que también se contrata desde Coop Virtual.

Por eso estos productos no cuentan para los referidos, que exigen una primera cuenta. Sí sirven para retos de quien ya tiene su cuenta verificada.

El formulario «Solicitar producto» del sitio de la Cooperativa tampoco abre una cuenta: pide los datos y un asesor se comunica. Por eso SUMA no simula una apertura en línea (la tuvo hasta el 2026-12-20): invita a ir a la agencia con un correo y detecta la cuenta en la siguiente consulta, sin que la Cooperativa cambie su proceso. En la demostración, la cuenta se abre en la ventanilla simulada. Las cuentas que la simulación anterior abrió en línea conservan el origen `VIRTUAL`.

La ventanilla muestra datos de los clientes ficticios, por eso solo se abre desde el mismo equipo.

## Configuración (`backend/.env`)

| Variable | Por defecto | Uso |
| --- | --- | --- |
| `COOPERATIVA_API_URL` | `http://127.0.0.1:4100` | Dirección de la API |
| `COOPERATIVA_API_KEY` | `clave-demo-lorente` | Clave de acceso |
| `SUMA_VERIFICACION_HORAS` | `8,12,16,20` | Horas de consulta (Ecuador) |
| `COOPERATIVA_PORT` | `4100` | Puerto de la API simulada |

Con `NODE_ENV=production`, la API simulada no arranca y SUMA exige definir la dirección y la clave.

## Para conectar la real

La Cooperativa debería entregar: dirección HTTPS, forma de autenticación, campos con que identifica a la persona (cédula y fecha de nacimiento), significado de cada estado, fecha de apertura y límite de consultas por día. También hace falta su acuerdo para tratar la cédula y que el aviso de privacidad publicado en SUMA mencione este uso.
