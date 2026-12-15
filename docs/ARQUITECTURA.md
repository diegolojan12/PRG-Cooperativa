# Arquitectura de SUMA

Documentación de las decisiones de arquitectura de la plataforma, organizada según la *Guía de decisiones de arquitectura de software* (FIS v3.5.1): requisitos arquitectónicamente significativos, matriz de decisiones por dimensión, registros de decisión (ADR), vistas 4+1 y trazabilidad hasta la evidencia.

![Arquitectura de SUMA](arquitectura/arquitectura-suma.png)

*Figura 1. Componentes y nodos de SUMA. Imagen: [arquitectura-suma.png](arquitectura/arquitectura-suma.png).*

> **Estado de la evidencia.** En cada decisión se distingue la evidencia **ejecutada** (una prueba o medición que ya se corrió) de la **planificada** (definida, con su criterio de aceptación, pero aún sin ejecutar). Las pruebas de carga, usabilidad y accesibilidad están planificadas para el 5 de enero de 2027.

## 1. Cómo se tomó cada decisión

1. **Identificar** requisitos y restricciones (matriz de requisitos del proyecto).
2. **Priorizar** los requisitos arquitectónicamente significativos (ASR): los que, si cambian, probablemente cambie la arquitectura.
3. **Proponer** al menos dos alternativas y **comparar** beneficios, costos y riesgos.
4. **Documentar** en la matriz (sección 3), en los ADR (sección 4) y en los diagramas (sección 5).
5. **Validar** con pruebas automáticas y mediciones; lo que falta queda marcado como planificado.

## 2. Requisitos arquitectónicamente significativos

| ID | Requisito (resumen) | Por qué condiciona la arquitectura |
| -- | ------------------- | ---------------------------------- |
| RF-50 · RNF-24 | La validación de cuentas y referidos es automática, idempotente y se concentra en una interfaz de acceso a datos institucionales | Exige un adaptador intercambiable y reintentos persistidos |
| RNF-05 · RNF-23 | Datos personales cifrados con AES-256; no se guardan saldos ni movimientos de la Cooperativa | Condiciona la persistencia y la forma de buscar (índices HMAC) |
| RNF-13 · RF-42 | Bitácora inmutable con conservación de 5 años | Exige restricciones en la base de datos, no solo en la aplicación |
| RNF-20 | El saldo de puntos es siempre la suma de sus movimientos; los créditos a ambas partes son atómicos | Condiciona las transacciones y el modelo de datos |
| RNF-04 · RNF-06 · RNF-12 | Contraseñas con hash y sal, segundo factor para el administrador, validación de entradas en el servidor | La autorización se decide en el servidor, nunca solo en la interfaz |
| RNF-14 · RF-39 | Los correos se entregan en 60 s con reintentos y un fallo del correo no bloquea la operación | Separa el envío de la operación principal |
| RNF-25 · RNF-27 · RNF-28 | Agregar un juego, un tipo de reto o un proveedor de IA debe tocar un solo módulo; si la IA falla, la creación manual sigue | Exige módulos con fronteras claras y proveedores en cadena |
| RNF-15 · RNF-17 · RNF-18 | WCAG 2.2 AA, 4 navegadores y anchos de 360 a 1 920 px | Condiciona la presentación (PWA responsiva) |
| Restricción (por validar) | Equipo pequeño y sin presupuesto de infraestructura | Favorece un despliegue único y sin contenedores |

No son ASR, por ejemplo, el color de un botón o el texto de un aviso: se resuelven en la presentación sin afectar la arquitectura.

## 3. Matriz de decisiones

Las trece dimensiones del mapa de decisiones de la guía, con las mismas columnas del caso resuelto. «No aplica» se justifica.

| Dimensión | ID | Alternativas | Decisión | Justificación | Compromiso | Evidencia |
| --------- | -- | ------------ | -------- | ------------- | ---------- | --------- |
| **Estructura** | Restricción · RNF-25 | Monolito modular · microservicios | **Monolito modular** (un solo backend desplegable) | Equipo pequeño, dominio acotado y una sola base de datos; los módulos (`dominio/`) ya aíslan responsabilidades | Escalado conjunto; hay que proteger las fronteras entre módulos | Ejecutada: la suite de API recorre todos los módulos sobre un solo proceso. Planificada: revisión de dependencias entre módulos |
| **Organización** | RNF-25 | Capas · módulos sin capas | **Capas dentro del backend**: rutas (`api.mjs`) → dominio (`dominio/`) → infraestructura (`infraestructura/`, `database.mjs`) | El dominio no depende de la infraestructura (constitución VII.3); cada capa se prueba por separado | Más archivos y traducción entre capas | Ejecutada: pruebas de dominio y de API (`backend/test`) |
| **Interacción** | RNF-14 · RF-39 | Todo síncrono · eventos y colas externas | **Petición/respuesta** para las operaciones del usuario y **tareas programadas** internas (cada minuto) para reintentos y avisos | Un fallo del correo o de la fuente institucional no debe bloquear la operación; sin broker externo que operar | La cola de correo está en memoria: los reintentos pendientes se pierden al reiniciar | Ejecutada: `correo.test.mjs` (reintentos y fallo del proveedor). Planificada: prueba de reinicio con cola persistida |
| **Integración** | RNF-24 · RF-50 | Acceso directo a la base de la Cooperativa · réplica autorizada · API externa | **REST** con el navegador y **adaptadores** hacia fuera: API de la Cooperativa (simulada), réplica institucional, SMTP, proveedores de IA | Una interfaz única y documentada; solo se guardan huellas, nunca saldos (RNF-23) | El contrato definitivo de la fuente con la Cooperativa sigue pendiente | Ejecutada: `sprint.test.mjs` y `sprint3.test.mjs` contra la réplica institucional y `cooperativa.test.mjs` contra la API simulada. Pendiente: contrato real |
| **Partición** | RNF-17 · RNF-18 | Servidor renderiza vistas · cliente liviano · SPA | **SPA/PWA en Angular** con API REST (cliente y servidor desacoplados) | Una sola API sirve a computador y celular; la PWA permite instalar y usar sin tienda de aplicaciones | Dos proyectos que versionar; la autorización se repite (el servidor manda) | Ejecutada: 24 pruebas de la web y `ng build`. Planificada: pruebas de navegador en Android e iOS |
| **Persistencia** | RNF-20 · RNF-13 | PostgreSQL · base documental · varias bases | **PostgreSQL 16** como único motor, con restricciones, índices únicos y triggers (bitácora inmutable) | Integridad transaccional para puntos y referidos; reglas que se cumplen en toda ruta de escritura | Dependencia del motor; el esquema crece por migraciones | Ejecutada: pruebas sobre PostgreSQL real con esquema aislado; saldo = suma de movimientos; trigger de inmutabilidad |
| **Diseño interno** | RNF-25 | MVC · hexagonal · clean | **Dominio aislado con adaptadores** (estilo hexagonal ligero): reglas en clases propias, puertos en `infraestructura/` | Cambiar la fuente institucional, el correo o el proveedor de IA toca un solo adaptador | Disciplina para no filtrar SQL ni HTTP al dominio | Ejecutada: pruebas con `ReplicaInstitucional` y `BaseClientesMemoria` en lugar de los sistemas reales |
| **Patrones** | RNF-24 · RNF-28 | Ninguno · varios | **Adapter** (fuente, correo, IA, almacenamiento) y **cadena de responsabilidad** simple entre proveedores de IA; Repository no aplica: se usa SQL parametrizado directo | Hay varios sistemas externos intercambiables; no hay problema recurrente de acceso a datos que justifique otra capa | Cada adaptador tiene su propia prueba | Ejecutada: pruebas de generación con IA y de correo |
| **Ubicación** | Supuesto por validar | Nube pública · propio de la Cooperativa · híbrido | **Servidor propio** (on-premise): backend y datos en infraestructura controlada | Los datos personales permanecen en la institución mientras no se evalúe su transferencia (LOPDP) | La operación, el respaldo y la disponibilidad son responsabilidad del equipo | Planificada: revisión de protección de datos |
| **Topología** | Restricción | Un nivel · tres niveles · más | **Tres niveles**: cliente (navegador/PWA), aplicación (Node.js) y datos (PostgreSQL). En laboratorio: 3 PC (backend + BD, servidor web, usuario) | Separa lo que se expone de lo que se protege; el servidor web de la PC B reenvía `/api` y evita CORS | Más piezas que montar que en un solo equipo | Ejecutada: arranque con `INICIAR-SUMA.cmd` y guía de laboratorio. Planificada: prueba del laboratorio de 3 PC |
| **Infraestructura** | Restricción | Contenedores · máquinas virtuales · instalación directa | **Instalación directa** de Node.js 24 y PostgreSQL 16, sin Docker | El equipo no necesita aprender ni operar contenedores; menos piezas | Menos portabilidad que una imagen de contenedor | Ejecutada: instalación y arranque documentados en `docs/LABORATORIO.md` |
| **Ejecución** | RNF-02 · RNF-11 | Un proceso · varios procesos · serverless | **Un proceso Node.js** (NestJS sobre Express) con pool de conexiones a PostgreSQL y un planificador interno | Menos complejidad operativa; suficiente para la carga esperada | Una caída detiene todo; escalar exige replicar el proceso | Planificada: prueba de carga con 500 usuarios (RNF-01, RNF-11) |
| **Servicio** | RNF-07 · RNF-08 · RNF-09 | Sin respaldo · respaldo diario programado | **Respaldo diario** con `npm run db:respaldo` (`pg_dump`, 35 diarios y 1 mensual por 5 años) | Recuperar en 4 horas y conservar la bitácora | Hay que programar la tarea en el servidor | Ejecutada: el script existe. Planificada: programación diaria y prueba de restauración |
| **Seguridad** (transversal) | RNF-03 · RNF-04 · RNF-05 · RNF-06 · RNF-12 | Autorización en la interfaz · en el servidor | **Autorización en el servidor** por módulo en cada petición; sesión en cookie `httpOnly` y `sameSite=lax`; hash con sal; cifrado AES-256-GCM con índices HMAC; segundo factor por correo para el administrador; `helmet` y límites de intentos | La interfaz solo oculta lo que el servidor ya niega | La clave `SUMA_DATA_KEY` debe custodiarse fuera del repositorio | Ejecutada: pruebas de roles, sesión, 2FA, cifrado y bitácora. Planificada: TLS 1.2+ en el servidor de producción (RNF-03) |

## 4. Registros de decisión (ADR)

Cada registro sigue el formato de Nygard: estado, contexto, alternativas, decisión, consecuencias, vistas afectadas y validación.

### ADR-01 · Monolito modular

- **Estado:** aceptado.
- **Contexto:** equipo pequeño, dominio acotado, una sola base de datos y sin presupuesto de operación (restricción por validar con el docente).
- **Alternativas:** monolito modular; microservicios.
- **Decisión:** monolito modular con módulos de dominio separados.
- **Consecuencias:** menor complejidad operativa; escalado conjunto; hay que cuidar las fronteras entre módulos.
- **Vistas afectadas:** desarrollo (módulos) y física (despliegue único).
- **Validación:** suite de API sobre un solo proceso (ejecutada); revisión de dependencias y carga (planificada).

### ADR-02 · PostgreSQL como único motor

- **Estado:** aceptado.
- **Contexto:** puntos y referidos exigen transacciones y reglas que valgan en toda ruta de escritura (RNF-20, RNF-13).
- **Alternativas:** PostgreSQL; base documental; varias bases especializadas.
- **Decisión:** PostgreSQL 16, con migraciones SQL por sprint, índices únicos y triggers.
- **Consecuencias:** dependencia del motor; el esquema crece con migraciones idempotentes.
- **Vistas afectadas:** lógica (modelo de datos) y física (servidor de BD).
- **Validación:** pruebas con esquema aislado por ejecución; saldo igual a la suma de movimientos (ejecutada).

### ADR-03 · Validación automática detrás de un adaptador de fuente institucional

- **Estado:** aceptado; el contrato definitivo con la Cooperativa está pendiente.
- **Contexto:** la Cooperativa no entrega acceso directo a sus sistemas ni, por ahora, una API (RF-50, RNF-23, RNF-24).
- **Alternativas:** acceso directo; aprobación manual del administrador; réplica autorizada con adaptador.
- **Decisión:** una API REST simulada de la Cooperativa confirma por cédula quién ya es socio, varias veces al día; las cuentas vinculadas se validan con una réplica autorizada con huellas HMAC. Reintentos cada 5 minutos y evidencia inmutable; el administrador solo consulta.
- **Consecuencias:** SUMA debe pedir y proteger la cédula; el resultado depende de que la API responda y de la vigencia del corte; no se guardan saldos.
- **Vistas afectadas:** lógica, procesos (reintentos) y física (carga del corte).
- **Validación:** `sprint.test.mjs` y `sprint3.test.mjs` contra la réplica y `cooperativa.test.mjs` contra la API (ejecutadas); medición de carga (planificada).

### ADR-04 · Sesión en cookie `httpOnly` y autorización en el servidor

- **Estado:** aceptado.
- **Contexto:** la interfaz no es una frontera de seguridad (RNF-12).
- **Alternativas:** token en el almacenamiento del navegador; cookie `httpOnly` con sesión en la base.
- **Decisión:** cookie `httpOnly`, `sameSite=lax`, `secure` en producción, con vencimiento a los 15 minutos sin acciones; permisos por módulo comprobados en cada petición.
- **Consecuencias:** hay que mantener la tabla de sesiones; el cliente no lee el token.
- **Validación:** pruebas de roles, sesión y cierre de sesión (ejecutada).

### ADR-05 · Datos personales cifrados con índices HMAC

- **Estado:** aceptado; custodia de la clave pendiente.
- **Contexto:** RNF-05 exige cifrado AES-256 y búsqueda por correo o cuenta.
- **Alternativas:** cifrado de disco; cifrado por columna con índice determinista; texto plano con control de acceso.
- **Decisión:** AES-256-GCM por campo y un índice HMAC para buscar sin descifrar.
- **Consecuencias:** sin la clave `SUMA_DATA_KEY` los datos no se recuperan; las búsquedas son por igualdad.
- **Validación:** pruebas de migración y de arranque sin clave en producción (ejecutada).

### ADR-06 · Correo con cola en memoria y reintentos

- **Estado:** aceptado con riesgo conocido.
- **Contexto:** un fallo del proveedor no debe impedir registrarse o confirmar (RNF-14).
- **Alternativas:** envío síncrono; cola en memoria con reintentos; cola persistida o broker.
- **Decisión:** cola en memoria con hasta 3 reintentos, sin persistir códigos ni enlaces.
- **Consecuencias:** los reintentos pendientes se pierden al reiniciar; no se guardan secretos en la base.
- **Validación:** `correo.test.mjs` (ejecutada); prueba de reinicio (planificada).

### ADR-07 · Proveedores de IA en cadena, sin datos personales

- **Estado:** aceptado.
- **Contexto:** la IA ayuda a redactar borradores de capacitaciones, juegos y talleres (RF-23-5), pero no debe frenar la creación manual (RNF-27, RNF-28).
- **Alternativas:** un solo proveedor; cadena de proveedores y modelos; sin IA.
- **Decisión:** formato común «chat/completions» y una lista ordenada de proveedores (OpenRouter, DeepSeek, Ollama); solo se envía tema, nivel y texto del temario; el gestor revisa antes de publicar.
- **Consecuencias:** la calidad varía según el modelo; las claves van en variables de entorno.
- **Validación:** pruebas con proveedor simulado (ejecutada).

### ADR-08 · Cliente PWA en Angular con carga diferida

- **Estado:** aceptado.
- **Contexto:** acceso desde celular y computador, WCAG 2.2 AA y anchos de 360 a 1 920 px (RNF-15, RNF-18).
- **Alternativas:** aplicaciones nativas; vistas renderizadas en el servidor; SPA/PWA.
- **Decisión:** Angular 22 con `loadComponent` por ruta, guards por rol y service worker.
- **Consecuencias:** la interfaz y el servidor versionan por separado.
- **Validación:** 24 pruebas de la web, lint y build (ejecutada); pruebas de accesibilidad y usabilidad (planificadas).

## 5. Vistas 4+1

| Vista | Qué muestra | Dónde está |
| ----- | ----------- | ---------- |
| **Lógica** | Dominio y clases: módulos `dominio/`, clases del modelo y modelo de datos de 55 tablas | [Modelo de datos](base-de-datos/modelo-datos.png) · diagramas de clases en el [Documento de Visión](../entregables/Anexo_02_-_Documento_Vision_Proyecto_PRG%20(con%20diagramas).docx) y el modelo `SUMA-Diagramas_Actualizados_2026-12-07.eapx` |
| **De desarrollo** | Módulos, paquetes e interfaces: `backend/src/{api,sprint4,sprint5,recompensas,comunidad,reportes}.mjs`, `dominio/`, `infraestructura/`; `frontend/src/app/{core,shared,layout,features}` | Sección 6 de este documento |
| **De procesos** | Concurrencia y flujos: validación automática de referidos, reintentos, crédito de puntos, correo | Diagramas de secuencia y de actividades del modelo `.eapx` |
| **Física** | Nodos y despliegue: navegador, servidor de aplicación, PostgreSQL, SMTP, fuente institucional | Figura 1 y la sección 7 |
| **Escenarios (+1)** | Casos de uso y escenarios de calidad que justifican las demás vistas | Diagramas de casos de uso y la [trazabilidad](../specs/TRAZABILIDAD.md) |

## 6. Estructura del código

```text
backend/
  src/main.ts            arranque (NestJS): helmet, CORS, montaje de /api
  src/api.mjs            rutas REST y orquestación de casos de uso
  src/sprint4.mjs        gamificación, aprendizaje, asesor comercial
  src/sprint5.mjs        juegos interactivos y borradores con IA
  src/recompensas.mjs    premios, canjes, favoritos y meta
  src/comunidad.mjs      muro, contenido oficial y moderación
  src/reportes.mjs       indicadores, portadas y CSV
  src/database.mjs       acceso a PostgreSQL, cifrado y migraciones
  src/dominio/           reglas de negocio (sin framework ni SQL)
  src/infraestructura/   adaptadores: correo, fuente institucional, IA, archivos
  migraciones/           16 migraciones por sprint
  cooperativa-api/       API simulada de la Cooperativa (proceso aparte, puerto 4100)
  scripts/               base de datos, cuentas de prueba, respaldo, correo
  test/                  pruebas de integración sobre PostgreSQL
frontend/src/app/
  core/                  autenticación, HTTP, PWA, avisos
  shared/                componentes reutilizables
  layout/                estructuras de la interfaz (comunidad y administración)
  features/              un módulo funcional por carpeta
specs/                   especificaciones por sprint (SDD)
docs/                    guías, auditorías y esta documentación
```

## 7. Despliegue

![Diagrama de despliegue de SUMA](arquitectura/despliegue-suma.png)

| Nodo | Qué corre | Puerto |
| ---- | --------- | ------ |
| Equipo del usuario | Navegador o PWA instalada | — |
| Servidor web (PC B en laboratorio) | Sirve la web y reenvía `/api` al backend | 4200 |
| Servidor de aplicación (PC A) | Node.js 24 con NestJS 12 | 3000 |
| Servidor de datos (PC A) | PostgreSQL 16, base `suma` | 5432 (solo local) |
| API de la Cooperativa, simulada (PC A) | Node.js, esquema `cooperativa` ([detalle](API-COOPERATIVA.md)) | 4100 (solo local) |
| Externos | SMTP, base institucional de la Cooperativa, proveedores de IA | — |

Las instrucciones paso a paso están en [LABORATORIO.md](LABORATORIO.md).

## 8. Trazabilidad requisito → decisión → evidencia

| Requisito | Decisión | Evidencia |
| --------- | -------- | --------- |
| RF-50, RNF-24 | ADR-03: adaptador de fuente institucional | `sprint.test.mjs`, `sprint3.test.mjs`, `cooperativa.test.mjs` |
| RNF-05, RNF-23 | ADR-05: AES-256-GCM e índices HMAC | `sprint.test.mjs` (migración de datos personales) |
| RNF-13, RF-42 | Persistencia: trigger de inmutabilidad en `Actividad` | pruebas de bitácora (`sprint.test.mjs`) |
| RNF-20 | Persistencia: movimientos atómicos | `sprint3.test.mjs`, `sprint4.test.mjs` |
| RNF-04, RNF-06, RNF-12 | ADR-04: sesión y autorización en el servidor | pruebas de roles, sesión y 2FA |
| RNF-14, RF-39 | ADR-06: correo con cola y reintentos | `correo.test.mjs` |
| RNF-25, RNF-27, RNF-28 | ADR-07: proveedores de IA en cadena | `sprint5.test.mjs` |
| RNF-15, RNF-17, RNF-18 | ADR-08: PWA responsiva | pruebas de la web; accesibilidad planificada |
| RNF-01, RNF-02, RNF-11 | Ejecución: un proceso con pool de conexiones | planificada (carga con 500 usuarios) |
| RNF-07, RNF-08, RNF-09 | Servicio: respaldo diario | script disponible; programación y restauración planificadas |

## 9. Riesgos y deuda conocida

- La cola de correo está en memoria: los reintentos pendientes se pierden al reiniciar el servidor.
- Los archivos de capacitaciones se guardan en disco local; la interfaz de almacenamiento permite cambiarlos a un servicio compatible con S3 sin tocar las rutas.
- La API de la Cooperativa es simulada; el contrato definitivo sigue pendiente.
- La custodia de `SUMA_DATA_KEY` en producción está abierta (specs Sprint 1, protección de datos).
- Las mediciones de carga, accesibilidad y usabilidad están planificadas para el 5 de enero de 2027.
- El Sprint 5 está en curso: cupones, beneficios financieros y agencias solo existen como diseño.
