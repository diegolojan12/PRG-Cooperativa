# Guía de ejecución y laboratorio (sin Docker)

SUMA necesita solo **Node.js 24+** y **PostgreSQL 14+**. No usa Docker, Redis ni SQLite.

## 1. Una sola computadora (desarrollo)

```bash
# 1) Crear el usuario y la base (una sola vez). Usa la cuenta administradora de TU PostgreSQL:
cd backend
npm ci
set PGADMIN_URL=postgresql://postgres:TU_CLAVE@localhost:5432/postgres
npm run db:crear

# 2) Migraciones + compilar + iniciar
npm run db:init
npm run build
npm run start:local          # http://localhost:3000

# 2b) En otra terminal, dentro de backend: la API simulada de la Cooperativa
npm run cooperativa:api      # http://localhost:4100/ventanilla/

# 2c) Con correo configurado, en otra terminal: el worker que entrega los correos
npm run worker

# 3) En otra terminal: la web
cd ../frontend
npm ci
npm start                    # desarrollo con recarga: http://localhost:4200
```

`backend/.env` (copia de `.env.example`) trae `DATABASE_URL=postgresql://suma:suma_dev@localhost:5432/suma`.
En PowerShell usa `$env:PGADMIN_URL="..."` en lugar de `set`.

Atajo: `INICIAR-SUMA.cmd` prepara PostgreSQL, verifica el correo real y abre el navegador. Si falta SMTP,
pide una cuenta remitente de Gmail y su contraseña de aplicación en un campo oculto. Las credenciales
quedan en el `backend/.env` local. Luego pide el correo que recibe el código del administrador de prueba
si todavía no está configurado. El remitente y el destinatario pueden ser cuentas distintas.

Para usar otro correo con el administrador de prueba, añade `SUMA_ADMIN_DEMO_EMAIL=correo-admin@ejemplo.ec`
a tu `backend/.env`, deja `SEED_DEMO=true` y ejecuta el atajo. SUMA prepara el PostgreSQL indicado por
`DATABASE_URL` y actualiza el correo de `admin@suma.ec`, conservando su contraseña. Si ya está configurado,
el siguiente arranque continúa sin volver a modificarlo. La opción solo se aplica en laboratorio.

Al iniciar con `INICIAR-SUMA.cmd`, el backend oculta los códigos de prueba. Para demostrar la entrega,
inicia sesión con el administrador y comprueba que el código de SUMA aparece en su bandeja. La verificación
SMTP del arranque solo comprueba conexión y autenticación. Si varias instalaciones usan el mismo correo de
administrador, todos los códigos se dirigen a esa bandeja. Ver [Correo transaccional](CORREO-TRANSACCIONAL.md).

## 2. Laboratorio de dos niveles (2-tier) con 2 computadoras

SUMA se ejecuta en **dos niveles**, cada uno en una PC distinta del aula:

| PC | Nivel | Qué corre | Puerto |
| --- | --- | --- | --- |
| **1 · Frontend** | Tier 1: presentación | Servidor web de SUMA (sirve la web y reenvía `/api` a la PC 2) | 4200 |
| **2 · Backend** | Tier 2: negocio y persistencia | API + PostgreSQL (+ worker si hay correo) | 3000 (API), 5432 (solo local) |

La persona usuaria entra desde el navegador de un celular o de la propia PC 1. No es un nivel más: el código de
la web corre en su navegador, pero lo entrega la PC 1.

El navegador habla **únicamente** con la PC 1, y la PC 1 reenvía `/api` a la PC 2. Así no hay problemas de CORS
ni de cookies entre equipos, y la base de datos nunca queda expuesta a la red.

### 2.1 La red: un celular como punto de acceso

1. Activa el punto de acceso (hotspot) del celular y conecta las **dos PC** a esa red.
2. En cada PC ejecuta `ipconfig` y anota la dirección IPv4 del adaptador Wi-Fi. En los ejemplos:
   PC 1 = `192.168.43.21`, PC 2 = `192.168.43.20`. **Las IP cambian cada vez que se conectan**: revísalas en cada
   sesión y ajusta `FRONTEND_URL` y `BACKEND_URL`.
3. Comprueba que se ven entre sí: desde la PC 1, `ping 192.168.43.20`. Si no responde, el celular aísla a los
   equipos conectados (busca «aislamiento de clientes» o «AP isolation» en sus ajustes) o el firewall bloquea el
   ping; si ambas PC tienen Wi-Fi y no se ven, usa otro celular o un router.
4. Windows suele marcar la red del celular como **Pública**. Las reglas de firewall de abajo se aplican a todos los
   perfiles, así que funcionan igual.

### 2.2 PC 2 (backend, tier 2)

```bash
cd backend
# backend/.env:
#   FRONTEND_URL=http://192.168.43.21:4200    <- dirección EXACTA con la que se abrirá la web (IP de la PC 1)
#   TRUST_PROXY=1                              <- el backend está detrás de un único proxy (la PC 1)
#   SEED_DEMO=true  ENABLE_DEV_RESET_LINK=true <- sin correo configurado, los códigos salen en pantalla
npm ci && npm run db:crear && npm run db:init && npm run build
npm run start:local
```

Si hay correo configurado, deja también `npm run worker` en otra terminal de la PC 2.

En otra terminal de la PC 2, `npm run cooperativa:api` arranca la API simulada de la Cooperativa (puerto 4100, solo local:
no lo abras en el firewall; la ventanilla se usa en la propia PC 2).

Abre el puerto 3000 en el Firewall de Windows **solo para la IP de la PC 1** (PowerShell como administrador):

```powershell
New-NetFirewallRule -DisplayName "SUMA API" -Direction Inbound -Protocol TCP -LocalPort 3000 -RemoteAddress 192.168.43.21 -Action Allow
```

Si la IP de la PC 1 cambia, actualiza la regla:
`Set-NetFirewallRule -DisplayName "SUMA API" -RemoteAddress <nueva IP de la PC 1>`.
No abras el puerto 5432: PostgreSQL solo lo usa el backend en la misma PC.

### 2.3 PC 1 (frontend, tier 1)

```bash
cd frontend
npm ci && npm run build
set BACKEND_URL=http://192.168.43.20:3000
npm run serve:lab            # http://0.0.0.0:4200
```

En PowerShell usa `$env:BACKEND_URL="http://192.168.43.20:3000"` en lugar de `set`. Abre el puerto 4200
(PowerShell como administrador):

```powershell
New-NetFirewallRule -DisplayName "SUMA Web" -Direction Inbound -Protocol TCP -LocalPort 4200 -Action Allow
```

### 2.4 Entrar a la aplicación

En el celular (o en la PC 1) abre `http://192.168.43.21:4200`. **Todos deben usar esa misma dirección**, también
en la PC 1: el backend acepta un solo origen (`FRONTEND_URL`), y entrar por `localhost` da «Origen no permitido».
Se puede registrar, entrar con las cuentas de prueba, explorar y cerrar sesión.

Al entrar por `http://` y una IP, el navegador no permite **instalar la PWA ni usarla sin conexión**: exige HTTPS
o `localhost`. El resto funciona igual. Para instalarla, usa una de las dos formas de la sección 2.5.

Para demostrar que los niveles están separados: con la app abierta, detén la API en la PC 2 (`Ctrl+C`). La web
sigue cargando desde la PC 1, pero al pedir datos muestra «No se pudo conectar con el servidor de SUMA». Al
volver a arrancar la API, todo sigue funcionando con los mismos datos.

Problemas típicos:

| Síntoma | Causa |
| --- | --- |
| La página no abre en el celular | La PC 1 no está en la red del celular, su IP cambió, el firewall bloquea el 4200 o el celular aísla a los equipos. |
| "Origen no permitido" al iniciar sesión | `FRONTEND_URL` del backend no coincide con la dirección escrita en el navegador (incluye protocolo, IP y puerto), o se entró por `localhost`. |
| "No se pudo conectar con el servidor de SUMA" | La PC 2 está apagada, `BACKEND_URL` es incorrecto, cambió la IP de la PC 2 o el firewall bloquea el 3000 (revisa la IP permitida en la regla). |
| El administrador no recibe el código de 2 pasos | El worker está apagado (`npm run worker`) o no hay SMTP configurado. Con `ENABLE_DEV_RESET_LINK=true` el código aparece en pantalla (solo laboratorio). Para correo real, configura `SMTP_*`; el celular debe tener datos móviles para que la PC 2 salga a internet. |
| Los registros nuevos no persisten tras reiniciar | Se usó otra `DATABASE_URL`; verifica que sea la base `suma`. |

### 2.5 Instalar la PWA en el celular

Chrome solo instala una PWA, y solo activa su modo sin conexión, si la página llega por HTTPS o desde `localhost`.
En el laboratorio se entra por una IP, así que hay dos formas:

| | Forma A · Ajuste de Chrome | Forma B · HTTPS con mkcert |
| --- | --- | --- |
| Cambia código | No | Sí, en `frontend/servidor.mjs` (solo laboratorio) |
| Preparación | Un minuto en el celular | Crear un certificado e instalar su raíz en el celular |
| Se ve el candado | No | Sí |
| Si cambia la IP | Repetir el ajuste | Crear otro certificado |
| Celulares | Android con Chrome | Android con Chrome; iPhone con Safari |

**Las dos son solo para el aula.** En el despliegue real, el HTTPS lo da el proxy del centro de datos de la
Cooperativa con un certificado de una autoridad pública para un dominio, y ningún celular necesita ajustes.

#### Forma A · Marcar la dirección como segura en Chrome (Android)

1. En Chrome del celular abre `chrome://flags`.
2. Busca **Insecure origins treated as secure**, actívalo (*Enabled*) y escribe la dirección exacta de la PC 1,
   por ejemplo `http://192.168.43.21:4200`.
3. Toca **Relaunch** para reiniciar Chrome.
4. Abre `http://192.168.43.21:4200` y navega unos segundos: el *service worker* se registra cuando la página
   termina de cargar, hasta 30 s después.
5. Menú **⋮ → Instalar app** (o **Agregar a la pantalla principal**). SUMA aparece como una app más.
6. Al terminar la clase, vuelve a poner el ajuste en *Default*.

En iPhone no existe este ajuste: «Agregar a inicio» en Safari crea el acceso, pero sin modo sin conexión. Para
iPhone usa la forma B.

#### Forma B · HTTPS en la PC 1 con un certificado de mkcert

[mkcert](https://github.com/FiloSottile/mkcert) crea una autoridad certificadora propia en la PC y, con ella,
certificados que aceptan los equipos donde instales su raíz. Descárgalo desde su página oficial de versiones
(`mkcert-vX.Y.Z-windows-amd64.exe`) y renómbralo `mkcert.exe`.

**1. Crear el certificado en la PC 1** (en la carpeta `frontend`; usa la IP de la PC 1 de esa sesión):

```powershell
.\mkcert.exe -install
.\mkcert.exe -cert-file certificado.pem -key-file certificado-clave.pem 192.168.43.21 localhost
.\mkcert.exe -CAROOT
```

El último comando muestra la carpeta donde está `rootCA.pem`, la raíz que irá al celular. **Nunca compartas ni
subas a git `rootCA-key.pem` ni `certificado-clave.pem`**: con ellas se pueden falsificar certificados que tus
equipos aceptarían. No las guardes dentro del repositorio, o añádelas a `.gitignore`.

**2. Instalar la raíz en el celular.** Copia `rootCA.pem` al celular, por cable o por correo a ti mismo, y
renómbralo `rootCA.crt`.

- **Android:** Ajustes → Seguridad → Más ajustes de seguridad → Cifrado y credenciales → Instalar un certificado →
  **Certificado de CA**. El nombre del menú cambia un poco según la marca; búscalo como «certificado de CA».
- **iPhone:** abre el archivo, ve a Ajustes → Perfil descargado → Instalar. Luego Ajustes → General → Información →
  Ajustes de confianza de certificados, y activa la confianza total para la raíz de mkcert.

**3. Añadir HTTPS a `frontend/servidor.mjs`.** Son dos cambios.

Primero, cambia la línea que importa de `node:https`:

```js
import { createServer as crearHttps, request as httpsRequest } from 'node:https';
```

Luego, reemplaza el bloque final, desde `createServer((req, res) => {` hasta el final del archivo, por este:

```js
const manejar = (req, res) => {
  if (req.url?.startsWith('/api/') || req.url === '/api') reenviar(req, res);
  else servirArchivo(req, res);
};

// HTTPS opcional, solo para el laboratorio: CERT y CERT_KEY son los archivos que crea mkcert.
const CON_HTTPS = Boolean(process.env.CERT && process.env.CERT_KEY);
const servidor = CON_HTTPS
  ? crearHttps({ cert: readFileSync(process.env.CERT), key: readFileSync(process.env.CERT_KEY) }, manejar)
  : createServer(manejar);
const protocolo = CON_HTTPS ? 'https' : 'http';

servidor.listen(PUERTO, HOST, () => {
  console.log(`SUMA (web) en ${protocolo}://${HOST === '0.0.0.0' ? 'localhost' : HOST}:${PUERTO}  →  backend ${BACKEND.origin}`);
  console.log(`Para otras computadoras usa la IP de este equipo, por ejemplo ${protocolo}://192.168.1.10:${PUERTO}`);
});
```

Sin `CERT` ni `CERT_KEY` el servidor sigue funcionando por HTTP como antes. La conexión entre la PC 1 y la PC 2
sigue siendo HTTP dentro de la red del aula; el celular solo habla con la PC 1.

**4. Arrancar con HTTPS en la PC 1:**

```powershell
$env:BACKEND_URL="http://192.168.43.20:3000"
$env:CERT="certificado.pem"
$env:CERT_KEY="certificado-clave.pem"
npm run serve:lab
```

**5. Cambiar el origen en la PC 2.** En `backend/.env`, `FRONTEND_URL` debe llevar ahora `https`:
`FRONTEND_URL=https://192.168.43.21:4200`. Reinicia la API.

**6. Instalar.** En el celular abre `https://192.168.43.21:4200`: debe verse el candado, sin advertencias. Navega
unos segundos y usa **⋮ → Instalar app** en Android, o **Compartir → Agregar a inicio** en iPhone.

**Al terminar la clase:** quita la raíz del celular (en la misma sección de certificados), ejecuta
`.\mkcert.exe -uninstall` en la PC 1 y borra los archivos `.pem`.

#### Probar el modo sin conexión

Con la PWA instalada y la sesión iniciada, detén el servidor web de la PC 1 (`Ctrl+C`) y abre SUMA desde el ícono
del celular. La app abre desde lo guardado en el teléfono y muestra la sesión y los talleres inscritos; lo que
necesita datos nuevos avisa que falta conexión. Al arrancar de nuevo la PC 1, vuelve a cargar datos.

## 3. Para quien continúa el proyecto (otra PC, Sprint 2 en adelante)

**¿Qué pasa con la base de datos?** Cada persona tiene la suya, en su propio PostgreSQL. La base **no viaja en git**:
viaja el *esquema* (las migraciones `backend/migraciones/*.sql`) y los datos de prueba se generan solos. Es decir:
quien clona el repositorio solo necesita crear una base vacía; el resto lo hace el proyecto.

```bash
git clone https://github.com/diegolojan12/PRG-Cooperativa.git
cd PRG-Cooperativa
git checkout sprint-1            # o la rama que corresponda

cd backend
npm ci
copy .env.example .env           # (cp en Git Bash). Revisa DATABASE_URL
set PGADMIN_URL=postgresql://postgres:LA_CLAVE_DE_SU_POSTGRES@localhost:5432/postgres
npm run db:crear                 # crea el usuario "suma" y la base "suma" (si ya existen, no hace nada)
npm run db:init                  # aplica las migraciones y siembra roles, módulos y las 3 cuentas de prueba
npm run build
npm run start:local              # API en http://localhost:3000

# otra terminal
cd frontend
npm ci
npm start                        # web en http://localhost:4200
```

Si su PostgreSQL usa otro puerto o contraseña, solo cambia `DATABASE_URL` en `backend/.env` (archivo local, no se sube a git).
Cuentas de prueba: ver la sección 4.

**Cómo agregar tablas o columnas en el Sprint 2** (para que las migraciones lleguen a todos):

1. Crear un archivo nuevo en `backend/migraciones/`, por ejemplo `sprint2-campanias.sql`, con sentencias idempotentes
   (`CREATE TABLE IF NOT EXISTS ...`, `ALTER TABLE ... ADD COLUMN IF NOT EXISTS ...`).
2. Agregar su nombre (sin `.sql`) al final de la lista `MIGRACIONES` en `backend/src/database.mjs`.
3. Al iniciar el backend (o con `npm run db:init`) se aplica una sola vez en cada PC. **No editar migraciones ya publicadas.**
4. Si el módulo nuevo debe aparecer en el menú, agregar su fila en `backend/src/modulos/accesos/dominio/catalogo-inicial.mjs`
   (el administrador lo asigna a los roles desde Roles y permisos).

Si alguien quiere compartir datos reales entre PCs: `pg_dump -U suma -d suma -F c -f suma.dump` y en la otra PC
`pg_restore -U suma -d suma --clean suma.dump`. No subir ese archivo al repositorio.

## 4. Cuentas de prueba

Clave de las tres: `Suma2026!`

| Rol | Correo |
| --- | --- |
| Administrador | `admin@suma.ec` (pide código de 2 pasos) |
| Gestor de contenidos | `gestor@suma.ec` |
| Socio | `socio@suma.ec` |

Para producción: `SEED_DEMO=false`, define `SUMA_DATA_KEY` y crea el primer administrador con
`ADMIN_EMAIL=... ADMIN_NAME=... ADMIN_PASSWORD=... npm run admin:create`.

## 5. Validación automática de cuentas y referidos (Sprint 3)

Las cuentas vinculadas y los referidos ya no se aprueban a mano: el sistema los valida contra la réplica autorizada
de la base institucional (ver [validación automática](../specs/validacion-automatica.md)).

```bash
cd backend
# Corte entregado por la Cooperativa: identificador,tipoCuenta,numero,correo,habilitada
npm run db:replica -- ruta/al/corte.csv CORTE-2026-11-29
# Para el laboratorio hay un corte FICTICIO con 4 cuentas (2100000001 a 2100000004):
npm run db:replica -- scripts/replica-demo.csv DEMO-LAB
```

- Sin corte cargado, las solicitudes quedan **Pendientes** con causa técnica y se reintentan solas cada 5 minutos.
- Un corte vence a las 24 h (`fuenteVigenciaHoras` en la tabla `Configuracion`); vencido, también queda Pendiente.
- La titularidad se acepta cuando el correo del corte coincide con el correo de SUMA **ya confirmado**. Para probar
  en el laboratorio, regístrate con `invitado1@ejemplo.ec` y la cuenta de ahorros `2100000001`.
- El administrador consulta las validaciones en *Usuarios → Validaciones en curso* y la bitácora filtrando por
  *Sistema*. Las campañas se gestionan en *Campañas*; el socio ve su saldo en *Mis puntos*.

### De referido a socio con la API de la Cooperativa

SUMA consulta por cédula y fecha de nacimiento a una API simulada de la Cooperativa a las 8, 12, 16 y 20 horas. Los pasos de la demostración,
las reglas y el contrato están en [API-COOPERATIVA.md](API-COOPERATIVA.md).

## 6. Pruebas

```bash
cd backend && npm run test:sprint     # Sprints 1 a 3; usa DATABASE_URL; cada prueba corre en un esquema aislado y lo elimina
cd frontend && npx ng test --watch=false && npx ng lint
```
