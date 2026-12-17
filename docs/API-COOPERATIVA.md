# Core financiero de la Cooperativa (FitCoop simulado)

SUMA pregunta a la Cooperativa Padre Julián Lorente si una persona ya tiene cuenta de ahorro. Como la Cooperativa aún no entrega su API, el proyecto incluye una **simulada**: un programa aparte, con su propia base de datos, que se carga con los CSV de `backend/datos/`. SUMA solo la conoce por HTTP, así que cambiarla por la real consiste en cambiar la dirección, la clave y, si el contrato es distinto, un solo archivo.

```text
 Navegador ──> SUMA (3000) ──HTTP + X-Api-Key──> API de la Cooperativa (4100)
                   │                                     │
             esquema public                      esquema cooperativa  <── backend/datos/*.csv
```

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
| `deposito` | `estado_cuenta` | D01 · Estado de la cuenta | `1` activa, `2` inactiva, `3` cancelada; vacío si aún está en trámite |
| `deposito` | `oficina` | D01 · Código de oficina | Nombre de la agencia |
| `deposito` | `fecha_apertura` | D01 · Fecha de emisión o apertura de depósitos | Fecha |

Son propios de la simulación el correo y el celular (datos de contacto), el producto comercial, el origen y las solicitudes virtuales. Los saldos y movimientos, que D01 sí incluye, se omiten a propósito: SUMA no debe conocerlos (RNF-23).

Fuentes: manuales de la SEPS de [socios, S01 v4.0](https://www.seps.gob.ec/wp-content/uploads/Manual-de-socios-Version-V4-0-23ago2024.pdf), [depósitos, D01 v10.0](https://www.seps.gob.ec/wp-content/uploads/01.-Manual-de-Depositos_V10.0_17jul2026.pdf) y [tablas de información v30.0](https://www.seps.gob.ec/wp-content/uploads/Manual-Te%CC%81cnico-de-Tablas-de-Informacio%CC%81n-V30-0_14ago2025.pdf).

## Cómo pasa una persona de referido a socio

1. Se registra en SUMA con su **cédula** (se comprueba el dígito verificador y se guarda cifrada; una cédula, un perfil).
2. Abre su cuenta en la Cooperativa. En la realidad es **en persona**; en la demostración se registra en la ventanilla simulada.
3. SUMA consulta a la API **a las 8:00, 12:00, 16:00 y 20:00** (hora de Ecuador) por todos los que aún no son socios. También al entrar a *Mi cuenta*, con *Volver a consultar* o cuando administración pulsa *Verificar ahora* en el tablero.
4. Si la API responde `SOCIO`, la persona pasa a socio y, si fue invitada, el referido se aprueba y ambos reciben sus puntos.

Reglas:

- La cédula sola no basta: debe coincidir también el **correo confirmado** o el **celular** registrados en la Cooperativa. Así nadie se hace socio con la cédula de otra persona.
- Si los datos no coinciden, el mensaje es el mismo que cuando no hay cuenta, para no revelar quién es cliente.
- Si la cuenta es anterior a la invitación, la persona es socia, pero el referido se rechaza y no da puntos.
- Si la API no responde, nadie cambia de estado. Se reintenta cada 5 minutos (`reintentoValidacionMinutos`). Al arrancar, SUMA recupera el turno que se haya perdido.

## Probarlo

`INICIAR-SUMA.cmd` ya arranca la API. A mano, desde `backend/`:

```powershell
npm run cooperativa:api
```

Demostración (clave de las cuentas: `Suma2026!`):

1. Entra como `maria@suma.ec`: aparece como **Referido**.
2. Abre la [ventanilla simulada](http://localhost:4100/ventanilla/) y registra a María López, cédula `1105551111`, correo `maria@suma.ec`, celular `0990000002`.
3. Vuelve a *Mi cuenta* de María: ya es **Socio**.
4. En la ventanilla, activa la cuenta **por crear** de Jorge Loján. Entra como `admin@suma.ec`, abre el tablero completo y pulsa *Verificar ahora*: Jorge pasa a socio por la revisión por lotes.

Para borrar lo hecho en la ventanilla y volver a los CSV:

```powershell
npm run cooperativa:reiniciar
```

Las personas que ya son socias en SUMA siguen siéndolo.

En los CSV, la última columna indica si la cuenta está creada (`Sí`) o por crear (`No`). La fila de Mateo Rivera (`1150124951`) tiene una cédula con dígito verificador incorrecto: está en la Cooperativa simulada, pero no puede registrarse en SUMA.

## Contrato

Todas las rutas `/v1`, salvo `/v1/salud`, exigen la cabecera `X-Api-Key`. La cédula viaja siempre en el cuerpo, nunca en la dirección.

| Método y ruta | Para qué |
| --- | --- |
| `GET /v1/salud` | Saber si la API está en marcha |
| `POST /v1/socios/verificacion` | Consultar a una persona |
| `POST /v1/socios/verificacion-lote` | Consultar de 1 a 200 personas |
| `GET /v1/catalogo` | Agencias y productos |
| `POST /v1/solicitudes` | Apertura virtual (solo demostración) |
| `GET /v1/solicitudes/:id` | Estado de una solicitud |

```http
POST /v1/socios/verificacion
X-Api-Key: clave-demo-lorente
Content-Type: application/json

{ "cedula": "1105551111", "correo": "maria@suma.ec", "celular": "0990000002" }
```

```json
{ "estado": "SOCIO", "coincidencia": "CEDULA", "abiertaEn": "2026-12-15" }
```

| Estado | Significado |
| --- | --- |
| `SOCIO` | Tiene una cuenta activa |
| `EN_TRAMITE` | La cuenta está por crear |
| `SIN_CUENTA_ACTIVA` | Tuvo una cuenta, hoy inactiva o cancelada |
| `NO_REGISTRADO` | No consta en la Cooperativa |
| `DATOS_NO_COINCIDEN` | La cédula existe, pero no el correo ni el celular |

El lote recibe `{ "personas": [...] }` y devuelve `{ "resultados": [...] }` en el mismo orden. Nunca se devuelven nombres, números de cuenta ni saldos. Errores: `400` datos incorrectos, `401` clave ausente o incorrecta.

## Apertura virtual

La Cooperativa **no abre cuentas en línea**. El formulario virtual de SUMA existe solo para la demostración: envía la solicitud a la API simulada, que la aprueba tras `COOPERATIVA_ESPERA_SEGUNDOS` (60 por defecto). La solución para el uso real es la otra vía: SUMA invita a ir a la agencia y detecta la cuenta en la siguiente consulta, sin que la Cooperativa cambie su proceso.

La ventanilla muestra datos de los clientes ficticios, por eso solo se abre desde el mismo equipo.

## Configuración (`backend/.env`)

| Variable | Por defecto | Uso |
| --- | --- | --- |
| `COOPERATIVA_API_URL` | `http://127.0.0.1:4100` | Dirección de la API |
| `COOPERATIVA_API_KEY` | `clave-demo-lorente` | Clave de acceso |
| `SUMA_VERIFICACION_HORAS` | `8,12,16,20` | Horas de consulta (Ecuador) |
| `COOPERATIVA_PORT` | `4100` | Puerto de la API simulada |
| `COOPERATIVA_ESPERA_SEGUNDOS` | `60` | Espera de la apertura virtual |

Con `NODE_ENV=production`, la API simulada no arranca y SUMA exige definir la dirección y la clave.

## Para conectar la real

La Cooperativa debería entregar: dirección HTTPS, forma de autenticación, campos con que identifica a la persona (cédula y correo o celular), significado de cada estado, fecha de apertura y límite de consultas por día. También hace falta su acuerdo para tratar la cédula y que el aviso de privacidad publicado en SUMA mencione este uso.
