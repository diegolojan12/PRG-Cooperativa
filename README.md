# SUMA · Plataforma de referidos y fidelización

SUMA es la plataforma de referidos y fidelización de la Cooperativa de Ahorro y Crédito Padre Julián Lorente. Un socio invita a otras personas, gana puntos cuando abren su cuenta, sube de nivel, aprende, juega y accede a beneficios de la Cooperativa.

**Stack:** Angular 22 (PWA) · Node.js 24 + NestJS 12 sobre Express 5 · PostgreSQL 16. Sin Docker.

![Arquitectura de SUMA](docs/arquitectura/arquitectura-suma.png)

## Qué hace

| Área | Funcionalidad |
| ---- | ------------- |
| Acceso | Registro con confirmación por correo, inicio de sesión, recuperación de contraseña, segundo factor para roles que lo requieren, sesión con vencimiento a los 15 minutos |
| Referidos | Enlace e invitación (WhatsApp, Facebook, QR), vinculación y **validación automática** contra la réplica institucional con reintentos; hasta confirmarse, la persona aparece como «Referido» y no como socio |
| Puntos y campañas | Saldo y movimientos, temporadas, campañas con reglas, vencimiento y avisos |
| Gamificación (Sprint 4) | Niveles, insignias, retos |
| Comunidad (Sprint 5) | Muro con imágenes, comentarios, reacciones, contenido oficial fijado y moderación por reportes |
| Recompensas (Sprint 5) | Catálogo de premios, canje con código de retiro, entrega, favoritos y meta |
| Aprendizaje (Sprint 4) | Capacitaciones con evaluación y certificado, talleres con inscripción y valoración, trivia |
| Juegos e IA (Sprint 5, en curso) | Juegos interactivos y borradores asistidos por IA que el gestor revisa antes de publicar |
| Comercial | Productos de la Cooperativa, solicitud de contacto, bandeja del asesor, convenios |
| Administración | Usuarios, roles y permisos por módulo, configuración, bitácora inmutable, indicadores con exportación CSV |

## Estado por sprint

| Sprint | Contenido | Estado |
| ------ | --------- | ------ |
| 1 | Roles, menú por rol, sesión, protección de datos | Entregado |
| 2 | Registro, vinculación, invitaciones, perfil y cuenta cooperativa | Entregado |
| 3 | Campañas, saldo e historial de puntos, reglas | Entregado |
| 4 | Gamificación, aprendizaje, asesor comercial | Entregado (cierre 15 de dic.) |
| 5 | Juegos, IA, recompensas, comunidad y reportes | En curso (entrega 22 de dic.). Faltan bienestar, soporte, búsqueda, cupones, beneficios financieros, términos de canje y mediciones |

Después: pruebas de SonarQube, usabilidad y accesibilidad (5 de enero), documentación final (12 de enero) y presentación al usuario (19 de enero).

## Arquitectura

Monolito modular en tres niveles: la presentación (PWA en Angular), el negocio (API REST en Node.js con NestJS) y los datos (PostgreSQL más archivos en disco). Documentado según la *Guía de decisiones de arquitectura de software* (FIS v3.5.1); el mismo contenido está en [docs/ARQUITECTURA.md](docs/ARQUITECTURA.md).

> **Estado de la evidencia.** En cada decisión se distingue la evidencia **ejecutada** (una prueba o medición que ya se corrió) de la **planificada** (definida, con su criterio de aceptación, pero aún sin ejecutar). Las pruebas de carga, usabilidad y accesibilidad están planificadas para el 5 de enero de 2027.

### 1. Cómo se tomó cada decisión

1. **Identificar** requisitos y restricciones (matriz de requisitos del proyecto).
2. **Priorizar** los requisitos arquitectónicamente significativos (ASR): los que, si cambian, probablemente cambie la arquitectura.
3. **Proponer** al menos dos alternativas y **comparar** beneficios, costos y riesgos.
4. **Documentar** en la matriz (matriz de decisiones), en los ADR (ADR) y en los diagramas (vistas).
5. **Validar** con pruebas automáticas y mediciones; lo que falta queda marcado como planificado.

### 2. Requisitos arquitectónicamente significativos

| ID | Requisito (resumen) | Por qué condiciona la arquitectura |
| -- | ------------------- | ---------------------------------- |
| RF-50 · RNF-24 | La validación de cuentas y referidos es automática, idempotente y se concentra en una interfaz de acceso a datos institucionales | Exige un adaptador intercambiable y reintentos persistidos |
| RNF-05 · RNF-23 | Datos personales cifrados con AES-256; no se guardan saldos ni movimientos de la Cooperativa | Condiciona la persistencia y la forma de buscar (índices HMAC) |
| RNF-13 · RF-42 | Bitácora inmutable con conservación de 5 años | Exige restricciones en la base de datos, no solo en la aplicación |
| RNF-20 | El saldo de puntos es siempre la suma de sus movimientos; los créditos a ambas partes son atómicos | Condiciona las transacciones y el modelo de datos |
| RNF-04 · RNF-06 · RNF-12 | Contraseñas con hash y sal, segundo factor para el administrador, validación de entradas en el servidor | La autorización se decide en el servidor, nunca solo en la interfaz |
| RNF-14 | Los correos se entregan en 60 s, con reintentos, y un fallo del correo no bloquea la operación | Separa el envío de la operación principal |
| RF-38 · RF-39 | Los avisos de puntos, cuenta y referidos llegan en 5 s como máximo | Condiciona cómo se entera el navegador y la carga sobre la base |
| RNF-25 · RNF-27 · RNF-28 | Agregar un juego, un tipo de reto o un proveedor de IA debe tocar un solo módulo; si la IA falla, la creación manual sigue | Exige módulos con fronteras claras y proveedores en cadena |
| RNF-15 · RNF-17 · RNF-18 | WCAG 2.2 AA, 4 navegadores y anchos de 360 a 1 920 px | Condiciona la presentación (PWA responsiva) |
| RNF-01 · RNF-02 · RNF-11 | 95 % de las consultas en 3 s o menos con 500 usuarios a la vez; 1 000 usuarios a la vez con menos del 1 % de fallos internos; CPU promedio bajo el 75 % | Condiciona los procesos, el pool de conexiones, los índices y la posibilidad de ejecutar varias copias |
| RNF-07 | Disponibilidad del 99,5 % al mes: unas 3 h 36 min de caída en 30 días, sin contar mantenimientos avisados | Condiciona el reinicio automático, la redundancia y la ubicación |
| RNF-08 · RNF-09 | Respaldo cada 24 horas y recuperación en 4 horas como máximo, sin duplicar puntos ni avisos | Condiciona los respaldos, la restauración y la persistencia de los reintentos |
| RES-01 · Restricción | Equipo de tres personas y sin presupuesto de infraestructura | Apoya las decisiones de operación sencilla; no basta por sí sola para elegir la estructura |

No son ASR, por ejemplo, el color de un botón o el texto de un aviso: se resuelven en la presentación sin afectar la arquitectura.

#### Supuestos por validar

Lo que no pudo confirmarse con la Cooperativa se registra como supuesto, con lo que cambiaría si resultara falso.

| ID | Supuesto | En qué se apoya | Si resulta falso |
| -- | -------- | --------------- | ---------------- |
| SUP-01 | El core financiero de la Cooperativa (FitCoop) permite una consulta de solo lectura para saber si una persona es socia | El producto tiene una capa de canales externos; no se encontró una API pública documentada | Se recibe un archivo periódico; cambia solo el adaptador |
| SUP-02 | SUMA y sus datos se instalan en el centro de datos de la Cooperativa | La Cooperativa renovó su centro de datos, servidores y respaldos en 2024 ([IT ahora](https://itahora.com/2024/12/19/cooperativa-padre-julian-lorente-proyecto-it-fortalecimiento-de-la-infraestructura-tecnologica-de-la-institucion/)) | Se usa una nube que cumpla la [norma de riesgo operativo de la SEPS](https://www.seps.gob.ec/wp-content/uploads/NORMA-DE-RIESGO-OPERATIVO.pdf): TIER III, ISO 27017 e ISO 27018 |
| SUP-03 | Habrá hasta 500 usuarios a la vez en uso normal y 1 000 en los picos | Estimación de la tabla siguiente | Se ejecutan más copias de la aplicación |
| SUP-04 | Las 400 a 800 cuentas que la Cooperativa abre en persona son mensuales | Sus socios crecieron en 1 106 entre diciembre de 2025 y marzo de 2026, unos 370 netos al mes | Se recalcula la estimación |

**Estimación de usuarios.** La Cooperativa tenía 100 920 socios en marzo de 2026 y 20 agencias en 8 provincias ([Global Ratings](https://globalratings.com.ec/wp-content/uploads/022-SEPS-COAC-2026-INFORME-FINAL-PADRE-JULIAN-LORENTE-JUN.pdf)); en 2024, el 50,1 % eran socios activos ([Balance Social 2024](https://lorente.fin.ec/wp-content/uploads/2025/04/Ano-2024.pdf)). Se parte de unos 50 000 socios activos. Los porcentajes de la tabla son supuestos propios.

| Escenario | Se registra | Entra cada día | Usuarios a la vez (10 % de los del día) |
| --------- | ----------- | -------------- | --------------------------------------- |
| Bajo | 10 % · 5 000 | 10 % · 500 | 50 |
| Medio | 30 % · 15 000 | 20 % · 3 000 | 300 |
| Alto | 60 % · 30 000 | 30 % · 9 000 | 900 |

#### Escenarios de calidad

Cada escenario usa una característica de ISO/IEC 25010:2023 y se comprueba con una medida observable. *Ejecutada*: la prueba existe y se corrió. *Parcial*: cubre una parte. *Planificada*: tiene criterio de aceptación y aún no se ejecuta.

| ID | Atributo | Requisito | Estímulo y entorno | Respuesta | Medida | Evidencia |
| -- | -------- | --------- | ------------------ | --------- | ------ | --------- |
| EC-01 | Adecuación funcional (corrección) | RNF-20 | El mismo referido se reevalúa varias veces a la vez | Se aprueba y acredita a ambas partes una sola vez | 0 créditos duplicados | Ejecutada: `sprint3.test.mjs` |
| EC-02 | Adecuación funcional (corrección) | RF-33 | Dos socios canjean a la vez la última unidad de un premio | Uno la obtiene y el otro recibe un conflicto | El stock nunca queda bajo cero | Ejecutada: `comunidad-recompensas.test.mjs` |
| EC-03 | Fiabilidad (tolerancia a fallos) | RF-50 · RNF-07 | El core de la Cooperativa deja de responder durante una revisión | Nadie cambia de estado y la consulta se repite a los 5 minutos | 0 aprobaciones o rechazos sin evidencia | Ejecutada: `cooperativa.test.mjs` |
| EC-04 | Seguridad | RNF-12 | Un socio autenticado intenta una acción reservada al administrador | El servidor la rechaza | Respuesta 403 en las pruebas negativas | Ejecutada: `sprint.test.mjs`, `sprint3.test.mjs` |
| EC-05 | Fiabilidad (tolerancia a fallos) | RNF-14 | El servicio de correo falla, o el worker se apaga a mitad de un envío | Otro intento u otro worker lo retoma, sin bloquear la operación | 95 % entregado en 60 s; ningún correo pendiente perdido | Parcial: `cola-correo.test.mjs` prueba reintentos, apagado y pérdida de la cola; falta medir la entrega real |
| EC-06 | Mantenibilidad | RNF-24 | La Cooperativa cambia el formato de su respuesta | Se modifica solo el adaptador | Como máximo 1 módulo modificado y pruebas de contrato superadas | Parcial: `cooperativa.test.mjs` contra el core simulado; falta el contrato real |
| EC-07 | Eficiencia de desempeño | RNF-01 · RNF-02 | 500 y luego 1 000 usuarios a la vez consultan e inician sesión en el entorno de prueba | Responde dentro de los límites | p95 de 3 s o menos con 500; menos del 1 % de fallos con 1 000 | Planificada: [protocolo](docs/PROTOCOLO-PRUEBAS-USUARIOS.md), prueba 9 |
| EC-08 | Fiabilidad (recuperabilidad) | RNF-08 · RNF-09 | Se daña el servidor y se restaura el último respaldo | Vuelve el servicio y se reanudan los reintentos | 4 horas como máximo, sin duplicados | Planificada: prueba de restauración |
| EC-09 | Capacidad de interacción | RNF-15 | Una persona usa SUMA solo con el teclado en un navegador de escritorio | Alcanza todas las acciones con el foco visible | Tarea completada sin ratón; WCAG 2.2, criterios 2.1.1, 2.4.3 y 2.4.7 | Planificada: revisión manual de accesibilidad |
| EC-10 | Eficiencia de desempeño | RF-38 · RF-39 | Cambia el estado de un referido con 1 000 personas conectadas | El servidor avisa solo a su destinatario | 5 s como máximo | Parcial: `avisos-en-vivo.test.mjs` y medición local del 17 de diciembre de 2026 (ADR-09); falta en el servidor definitivo |

### 3. Matriz de decisiones

Las trece dimensiones del mapa de decisiones de la guía, con las mismas columnas del caso resuelto. «No aplica» se justifica.

| Dimensión | ID | Alternativas | Decisión | Justificación | Compromiso | Evidencia |
| --------- | -- | ------------ | -------- | ------------- | ---------- | --------- |
| **Estructura** | RNF-20 · RNF-25 · RES-01 | Monolito modular · microservicios | **Monolito modular**: una API y un worker que comparten código y base de datos | Aprobar un referido, acreditar puntos y avisar ocurre en una sola transacción; con microservicios habría que coordinarla entre servicios. No hay partes que necesiten desplegarse por separado | Todo se publica junto y hay que proteger las fronteras entre módulos | Ejecutada: la suite de API recorre todos los módulos y `arquitectura.test.mjs` vigila sus fronteras |
| **Organización** | RNF-25 | Capas para toda la aplicación · Clean u Onion completo · módulos por área con capas dentro | **Módulos por área de negocio** (ADR-11): accesos, referidos, puntos y premios, aprendizaje, comunidad y administración, más una parte común y otra de sistema. Cada tabla tiene un solo módulo dueño. **Dentro de cada módulo, capas abiertas** (ADR-14): `rutas/` (presentación) → `aplicacion/` (casos de uso) → `dominio/` (reglas), con `repositorios/` (persistencia) detrás de puertos. El único salto permitido es de `rutas/` a `dominio/` | Cada cambio se ubica por lo que hace y toca un solo módulo. Capas solo para toda la aplicación harían que un cambio funcional atraviese todo el código | Para usar un dato de otro módulo hay que pedirlo por su contrato. **Sumidero aceptado:** unas pocas lecturas pasan por su caso de uso sin agregar lógica (por ejemplo, los convenios del asesor, los niveles de puntos o la lista de avisos). Se acepta para que cada módulo tenga una sola entrada y una regla nueva no se salte esas rutas; si un módulo llegara a tener sobre todo lecturas así, se le daría una vía de consulta aparte | Ejecutada: `arquitectura.test.mjs` falla si un módulo usa los servicios internos de otro o toca sus tablas, si hay SQL fuera de `repositorios/`, HTTP fuera de `rutas/` o si una capa importa otra no permitida |
| **Interacción** | RNF-14 · RF-38 · RF-39 | Todo síncrono · cola y worker · sondeo, SSE o WebSocket para los avisos | **Petición/respuesta** para las operaciones; **cola con worker** para el correo (ADR-06); **SSE** para avisar al navegador (ADR-09) y tareas programadas cada minuto para los reintentos de validación | Un proveedor lento o caído no bloquea a la persona, y la base se consulta solo cuando hay novedades | Un proceso más que mantener encendido y una conexión abierta por persona activa | Ejecutada: `cola-correo.test.mjs` y `avisos-en-vivo.test.mjs`. Planificada: carga en el servidor definitivo |
| **Integración** | RNF-24 · RF-50 | REST, GraphQL o gRPC hacia el cliente · base directa, archivo o API hacia la Cooperativa | **REST versionada (`/api/v1`) con contrato OpenAPI** y errores `problem+json` (ADR-13) ([SUMA](docs/openapi.json), [Cooperativa](docs/openapi-cooperativa.json)) y **adaptadores** hacia fuera: Cooperativa (simulada), réplica institucional, SMTP e IA | Hay un solo cliente con consultas conocidas: GraphQL no aporta y REST es más simple de probar; solo se guardan huellas, nunca saldos (RNF-23) | El contrato debe actualizarse con cada ruta; el de la Cooperativa es una propuesta hasta que ella lo confirme | Ejecutada: `contrato.test.mjs` compara rutas y sesión con el código; `cooperativa.test.mjs` usa la API simulada. Pendiente: contrato real |
| **Partición** | RNF-15 · RNF-17 · RNF-18 | Todo en el navegador (CSR) · en el servidor (SSR) · generadas al compilar (SSG) · una API por cliente (BFF) | **PWA en Angular** con una sola API REST: **SSG** en las páginas públicas y **CSR** en el panel (ADR-12) | Lo público es igual para todos y se sirve como archivo; lo privado cambia por persona. Con un solo cliente, un BFF sobra | Cambiar un texto público exige compilar; la autorización se repite (el servidor manda) | Ejecutada: 26 pruebas de la web, 8 rutas generadas y `e2e/smoke.cjs` en Chromium. Planificada: pruebas en Android e iOS reales |
| **Persistencia** | RNF-20 · RNF-13 | PostgreSQL · base documental · varias bases | **PostgreSQL 16** como único motor, con restricciones, índices únicos y triggers (bitácora inmutable) | Integridad transaccional para puntos y referidos; reglas que se cumplen en toda ruta de escritura | Dependencia del motor; el esquema crece por migraciones | Ejecutada: pruebas sobre PostgreSQL real con esquema aislado; saldo = suma de movimientos; trigger de inmutabilidad |
| **Diseño interno** | RNF-24 · RNF-25 | MVC · MVVM · hexagonal · Clean | **Hexagonal por módulo** (ADR-14): `dominio/`, `aplicacion/`, `rutas/` y `repositorios/`. Completa en los siete módulos. En la web, **MVVM**: plantilla, clase con señales y archivo `*.api.ts` | Las reglas y los casos de uso no dependen de HTTP, PostgreSQL ni de la Cooperativa | Más archivos por operación | Ejecutada: `arquitectura.test.mjs`, `npm run tipos`, `puertos.test.mjs` (Puntos sin base de datos), y pruebas con `ReplicaInstitucional` y `BaseClientesMemoria` en lugar de los sistemas reales |
| **Patrones** | RNF-24 · RNF-28 | Los 23 GoF y los empresariales, uno por uno (ADR-16) | Solo los que resuelven un problema identificado. **Creacional:** Singleton (conexión a la base). **Estructurales:** Adapter (Cooperativa, correo, IA, archivos, PDF), Facade (`modulo.mjs`) y Proxy (service worker). **De comportamiento:** Strategy (tipos de juego), Observer (avisos en vivo), Chain of Responsibility (proveedores de IA), Command (correos en cola) y Template Method (consulta por lotes). **Empresarial:** Repository. Además, Simple Factory, que no es GoF. Sin bus de eventos (ADR-15) | Hay varios sistemas externos intercambiables, reglas que cambian según el tipo y recursos que deben ser únicos | Más nombres que conocer; los que no resuelven un problema quedan fuera | Ejecutada: `patrones.test.mjs`, `arquitectura.test.mjs`, pruebas de IA, de correo y de avisos |
| **Ubicación** | Supuesto por validar | Nube pública · propio de la Cooperativa · híbrido | **Servidor propio** (on-premise): backend y datos en infraestructura controlada | Los datos personales permanecen en la institución mientras no se evalúe su transferencia (LOPDP) | La operación, el respaldo y la disponibilidad son responsabilidad del equipo | Planificada: revisión de protección de datos |
| **Topología** | Restricción | Un nivel · dos niveles · tres niveles | **Tres niveles**: presentación (servidor web que entrega la PWA, que corre en el navegador), negocio (API y worker en Node.js) y datos (PostgreSQL en su propio servidor) | El navegador solo habla con el servidor web, que reenvía `/api`, así que no hay CORS. Con la base en otro servidor, quien comprometa la API no tiene la base en la misma máquina, y cada nivel crece por separado | Más servidores que montar y operar, y una conexión de red entre la API y la base | Ejecutada: arranque con `INICIAR-SUMA.cmd`, guía de instalación y aviso del servidor web cuando el backend no responde. Planificada: instalación en servidores separados |
| **Infraestructura** | Restricción | Contenedores · máquinas virtuales · instalación directa | **Instalación directa** de Node.js 24 y PostgreSQL 16, sin Docker | El equipo no necesita aprender ni operar contenedores; menos piezas | Menos portabilidad que una imagen de contenedor | Ejecutada: instalación y arranque documentados en `docs/LABORATORIO.md` |
| **Ejecución** | RNF-02 · RNF-11 · RNF-14 | Un proceso · varios procesos · serverless | **Dos procesos Node.js**: la API (NestJS sobre Express) y el worker de correo. Pueden ejecutarse varias copias del worker | El envío de correo no compite con las consultas; si el worker se apaga, los correos esperan guardados | Hay que vigilar dos procesos. Varias copias de la API exigen antes compartir los archivos, el límite de intentos y las tareas programadas | Ejecutada: dos workers sin envíos repetidos y avisos entre dos copias de la API. Planificada: prueba de carga con 500 usuarios (RNF-01, RNF-11) |
| **Servicio** | RNF-07 · RNF-08 · RNF-09 | Sin respaldo · respaldo diario programado | **Respaldo diario** con `npm run db:respaldo` (`pg_dump`, 35 diarios y 1 mensual por 5 años) | Recuperar en 4 horas y conservar la bitácora | Hay que programar la tarea en el servidor | Ejecutada: el script existe. Planificada: programación diaria y prueba de restauración |
| **Seguridad** (transversal) | RNF-03 · RNF-04 · RNF-05 · RNF-06 · RNF-12 | Autorización en la interfaz · en el servidor | **Autorización en el servidor** por módulo en cada petición; sesión en cookie `httpOnly` y `sameSite=lax`; hash con sal; cifrado AES-256-GCM con índices HMAC; segundo factor por correo para el administrador; `helmet` y límites de intentos | La interfaz solo oculta lo que el servidor ya niega | La clave `SUMA_DATA_KEY` debe custodiarse fuera del repositorio | Ejecutada: pruebas de roles, sesión, 2FA, cifrado y bitácora. Planificada: TLS 1.2+ en el servidor de producción (RNF-03) |

### 4. Registros de decisión (ADR)

Cada registro sigue el formato de Nygard: estado, contexto, alternativas, decisión, consecuencias, vistas afectadas y validación.

#### ADR-01 · Monolito modular

- **Estado:** aceptado.
- **Contexto:** las reglas principales cruzan áreas en una sola transacción: aprobar un referido acredita puntos a dos personas, registra la bitácora y avisa (RNF-20). Lo mantienen tres personas.
- **Alternativas:** monolito modular; microservicios.
- **Decisión:** monolito modular con módulos por área de negocio. El worker es otro proceso del mismo código y la misma base, no un microservicio.
- **Consecuencias:** transacciones simples y una sola versión que publicar; todo se despliega junto y hay que cuidar las fronteras entre módulos.
- **Cuándo revisarlo:** si un área necesita desplegarse o escalar por separado, con mediciones que lo demuestren.
- **Vistas afectadas:** desarrollo (módulos) y física (despliegue).
- **Validación:** suite de API y `arquitectura.test.mjs` (ejecutadas); carga (planificada).

#### ADR-02 · PostgreSQL como único motor

- **Estado:** aceptado.
- **Contexto:** puntos y referidos exigen transacciones y reglas que valgan en toda ruta de escritura (RNF-20, RNF-13).
- **Alternativas:** PostgreSQL; base documental; varias bases especializadas.
- **Decisión:** PostgreSQL 16, con migraciones SQL por sprint, índices únicos y triggers.
- **Consecuencias:** dependencia del motor; el esquema crece con migraciones idempotentes.
- **Vistas afectadas:** lógica (modelo de datos) y física (servidor de BD).
- **Validación:** pruebas con esquema aislado por ejecución; saldo igual a la suma de movimientos (ejecutada).

#### ADR-03 · Validación automática detrás de un adaptador de fuente institucional

- **Estado:** aceptado; el contrato definitivo con la Cooperativa está pendiente.
- **Contexto:** la Cooperativa no entrega acceso directo a sus sistemas ni, por ahora, una API (RF-50, RNF-23, RNF-24).
- **Alternativas:** acceso directo; aprobación manual del administrador; réplica autorizada con adaptador.
- **Decisión:** una API REST simulada de la Cooperativa confirma por cédula quién ya es socio, varias veces al día; las cuentas vinculadas se validan con una réplica autorizada con huellas HMAC. Reintentos cada 5 minutos y evidencia inmutable; el administrador solo consulta.
- **Consecuencias:** SUMA debe pedir y proteger la cédula; el resultado depende de que la API responda y de la vigencia del corte; no se guardan saldos.
- **Vistas afectadas:** lógica, procesos (reintentos) y física (carga del corte).
- **Validación:** `sprint.test.mjs` y `sprint3.test.mjs` contra la réplica y `cooperativa.test.mjs` contra la API (ejecutadas); medición de carga (planificada).

#### ADR-04 · Sesión en cookie `httpOnly` y autorización en el servidor

- **Estado:** aceptado.
- **Contexto:** la interfaz no es una frontera de seguridad (RNF-12).
- **Alternativas:** token en el almacenamiento del navegador; cookie `httpOnly` con sesión en la base.
- **Decisión:** cookie `httpOnly`, `sameSite=lax`, `secure` en producción, con vencimiento a los 15 minutos sin acciones; permisos por módulo comprobados en cada petición.
- **Consecuencias:** hay que mantener la tabla de sesiones; el cliente no lee el token.
- **Validación:** pruebas de roles, sesión y cierre de sesión (ejecutada).

#### ADR-05 · Datos personales cifrados con índices HMAC

- **Estado:** aceptado; custodia de la clave pendiente.
- **Contexto:** RNF-05 exige cifrado AES-256 y búsqueda por correo o cuenta.
- **Alternativas:** cifrado de disco; cifrado por columna con índice determinista; texto plano con control de acceso.
- **Decisión:** AES-256-GCM por campo y un índice HMAC para buscar sin descifrar.
- **Consecuencias:** sin la clave `SUMA_DATA_KEY` los datos no se recuperan; las búsquedas son por igualdad.
- **Validación:** pruebas de migración y de arranque sin clave en producción (ejecutada).

#### ADR-06 · Correo con cola persistente y worker

- **Estado:** aceptado. Sustituye a la cola en memoria, que perdía los correos pendientes al reiniciar.
- **Contexto:** un fallo del proveedor no debe impedir registrarse ni perder el mensaje (RNF-14), y los códigos vencen en minutos.
- **Alternativas:** envío síncrono; cola en memoria; BullMQ sobre PostgreSQL; BullMQ sobre Redis; RabbitMQ; Amazon SQS.
- **Decisión:** la API guarda el correo, cifrado, en la misma transacción que la operación (patrón *outbox*, tabla `CorreoPendiente`). Un worker lo pasa a una cola BullMQ sobre PostgreSQL y lo envía. Los códigos se reintentan tras esperar 5, 15 y 30 segundos; los demás, cada 5 minutos. Son 4 intentos en total.
- **Por qué PostgreSQL:** ya está en uso y se respalda; Redis y RabbitMQ añaden un servidor que operar, y SQS, una dependencia externa. Cambiar a Redis afecta un solo archivo (`infraestructura/cola.mjs`).
- **Consecuencias:** hay que mantener encendido el worker. La entrega es «al menos una vez»: si el worker se apaga después de enviar y antes de registrarlo, el correo puede repetirse. El soporte de PostgreSQL en BullMQ es reciente (v6, 2026).
- **Mejora futura:** el MVP envía por Gmail; en producción lo reemplaza un servicio de correo transaccional (Amazon SES, si la Cooperativa no ofrece su propio servidor). Cambia la configuración, no el código ([comparación](docs/CORREO-TRANSACCIONAL.md#mejora-futura-servicio-de-correo-transaccional)).
- **Vistas afectadas:** procesos y física.
- **Validación:** `cola-correo.test.mjs`: operación revertida, worker apagado, interrupción a mitad de envío, reintentos, códigos vencidos, dos workers y pérdida de la cola (ejecutada). Entrega a una cuenta real de Gmail, comprobada a mano (ejecutada); medición del plazo de 60 s (planificada).

#### ADR-07 · Proveedores de IA en cadena, sin datos personales

- **Estado:** aceptado.
- **Contexto:** la IA ayuda a redactar borradores de capacitaciones, juegos y talleres (RF-23-5), pero no debe frenar la creación manual (RNF-27, RNF-28).
- **Alternativas:** un solo proveedor; cadena de proveedores y modelos; sin IA.
- **Decisión:** formato común «chat/completions» y una lista ordenada de proveedores (OpenRouter, DeepSeek, Ollama); solo se envía tema, nivel y texto del temario; el gestor revisa antes de publicar.
- **Consecuencias:** la calidad varía según el modelo; las claves van en variables de entorno.
- **Validación:** pruebas con proveedor simulado (ejecutada).

#### ADR-08 · Cliente PWA en Angular con carga diferida

- **Estado:** aceptado.
- **Contexto:** acceso desde celular y computador, WCAG 2.2 AA y anchos de 360 a 1 920 px (RNF-15, RNF-18).
- **Alternativas:** aplicaciones nativas; vistas renderizadas en el servidor; SPA/PWA.
- **Decisión:** Angular 22 con `loadComponent` por ruta, guards por rol y service worker. El navegador recibe solo lo necesario:
  - **CSS:** las páginas públicas llevan lo suyo (7 KB comprimido); el del panel (`panel.css`, 20 KB) se pide al entrar al panel.
  - **Pantallas:** se instala lo básico; cada pantalla se guarda cuando se abre, así un socio no descarga las de administración.
  - **Sin conexión:** solo lo que ya es de la persona y le hace falta fuera de casa: su sesión y sus talleres inscritos (fecha, hora y lugar), aunque nunca haya abierto Talleres. Lo demás muestra «Necesitas internet para ver esto». Los canjes del Sprint 5 seguirán la misma regla.
  - **Copia en el teléfono:** la clave lleva el id del usuario, no guarda celular ni cédula, caduca a los 30 días y se borra al cerrar sesión o al vencer la sesión. Siempre manda el servidor: al volver la conexión se actualiza.
- **Consecuencias:** la interfaz y el servidor versionan por separado. Tras una actualización, una pantalla que nunca se abrió no está disponible sin conexión.
- **Validación:** 26 pruebas de la web, lint y build (ejecutada); `e2e/smoke.cjs` abre sin conexión los talleres inscritos y comprueba que la copia se borra al cerrar sesión (ejecutada); pruebas de accesibilidad y usabilidad (planificadas).

#### ADR-09 · Avisos en vivo con SSE

- **Estado:** aceptado. Sustituye la consulta de la bandeja cada 3 segundos.
- **Contexto:** los avisos deben llegar en 5 s como máximo (RF-38, RF-39). La consulta periódica lo intentaba a costa de 5 consultas a la base por persona cada 3 s, aunque no hubiera novedades.
- **Alternativas:** mantener el sondeo; espaciarlo a 30 o 60 s, que incumple el requisito; WebSocket, pensado para comunicación en ambos sentidos; SSE.
- **Decisión:** un trigger de PostgreSQL avisa (`NOTIFY`) cuando se confirma la transacción y la API lo reenvía por SSE a esa persona. El aviso no lleva datos: el navegador consulta la bandeja, donde se comprueban sesión y permisos.
- **Consecuencias:** una conexión abierta por pestaña visible (5 por persona como máximo); se cierra al ocultar la pestaña y, en segundos, al terminar la sesión. Como respaldo, el navegador consulta cada minuto. Un proxy no debe retener la respuesta (`X-Accel-Buffering: no`).
- **Vistas afectadas:** procesos y física.
- **Validación:** `avisos-en-vivo.test.mjs`: solo al destinatario, entre dos copias de la API, operación revertida, corte de PostgreSQL y fin de la sesión (ejecutada). Medición local en un Intel i3-2100, con la API, la base y los clientes en el mismo equipo:

| Personas conectadas | Sondeo cada 3 s: consultas a la base | Sondeo: respuesta p95 | SSE: consultas sin novedades | SSE: aviso individual p95 |
| ------------------- | ------------------------------------ | --------------------- | ---------------------------- | ------------------------- |
| 500 | 780 por segundo | 2,5 s | 0 | 8 ms |
| 1 000 | 742 por segundo (saturado) | 6,4 s | 0 | 6 ms |

Con SSE no se cuenta la consulta de respaldo, de una por persona cada minuto. Un aviso para las 1 000 personas a la vez llegó en 0,3 s, y el 95 % tuvo la bandeja al día en 8,5 s; las campañas admiten 60 s (RF-37).

#### ADR-10 · Contrato OpenAPI comprobado por pruebas

- **Estado:** aceptado; el de la Cooperativa es una propuesta hasta que ella lo confirme.
- **Contexto:** la web y la API se publican por separado y la integración con la Cooperativa necesita un acuerdo escrito (RNF-24).
- **Alternativas:** documentación manual; contrato sin comprobar; contrato comprobado en las pruebas.
- **Decisión:** dos contratos OpenAPI 3.1: [SUMA](docs/openapi.json), con 172 operaciones, y la [API de la Cooperativa](docs/openapi-cooperativa.json), con 6.
- **Consecuencias:** agregar o quitar una ruta obliga a actualizar el contrato. Los campos se obtuvieron del tráfico de las pruebas y del código, y no se comparan automáticamente.
- **Validación:** `contrato.test.mjs` compara las rutas y cuáles exigen sesión (ejecutada).

#### ADR-11 · Módulos por área de negocio y hexagonal hacia fuera

- **Estado:** aceptado; ADR-14 reemplaza su parte sobre PostgreSQL y las tablas ajenas.
- **Contexto:** el código estaba repartido por sprint (`api`, `sprint4`, `sprint5`) y tres archivos de reglas consultaban la base. Para cambiar algo había que saber en qué sprint se hizo (RNF-25).
- **Alternativas:** seguir por sprint; Clean, Onion o hexagonal completo, con una interfaz por cada tabla; módulos por área con adaptadores solo para los sistemas externos.
- **Decisión:** módulos por área. En cada uno, las rutas y los casos de uso consultan PostgreSQL directamente y las reglas viven en `dominio/`, sin base, red ni archivos. Solo lo externo queda detrás de un adaptador. Un módulo importa de otro únicamente sus reglas; sus servicios los recibe desde `api.mjs`.
- **Consecuencias:** se ve de inmediato dónde va cada cambio, sin el peso de una capa de repositorios. A cambio, las consultas simples están en las rutas, algunas leen tablas de otro módulo y cambiar de motor costaría más. Referidos es el único que modifica una tabla ajena: guarda en `Usuario` el código para invitar y el resultado de validar la cuenta.
- **Cuándo revisarlo:** si un área debe separarse como servicio o si se plantea otro motor de base de datos.
- **Vistas afectadas:** lógica y desarrollo.
- **Validación:** `arquitectura.test.mjs` (ejecutada). Las 170 rutas y los datos de partida son iguales antes y después del cambio.

#### ADR-12 · Páginas públicas generadas y panel en el navegador

- **Estado:** aceptado.
- **Contexto:** la portada tardaba 5,5 s en mostrar contenido en un celular simulado y los buscadores recibían una página vacía (RNF-15, RNF-17).
- **Alternativas:** todo en el navegador (CSR); generar cada página en el servidor al pedirla (SSR); generarlas al compilar (SSG) y dejar el panel en el navegador.
- **Decisión:** SSG para las páginas públicas (portada, registro, ingreso, recuperación, apertura y verificación de certificados) y CSR para el panel. Lo privado cambia por persona y no debe quedar en un archivo, así que no se genera. SSR exigiría otro proceso encendido sin dar más, porque lo público es igual para todos.
- **Consecuencias:** las páginas públicas se sirven como archivos, se ven antes de que cargue JavaScript y una dirección inexistente responde 404. Cambiar sus textos exige volver a compilar. `SITIO_URL` debe llevar el dominio real al compilar para publicar.
- **Vistas afectadas:** desarrollo y física.
- **Validación:** 8 rutas generadas; primer contenido entre 0,4 y 1,4 s en la simulación local; `e2e/smoke.cjs` comprueba el contenido inicial, el 404 y la apertura sin conexión (ejecutada).

#### ADR-13 · API versionada, errores uniformes y caché explícita

- **Estado:** aceptado.
- **Contexto:** la PWA instalada puede quedar una versión atrás de la API; todo dato repetido respondía «ese correo ya está registrado», y casi nada se guardaba en caché (RNF-11, RNF-24).
- **Alternativas:** sin versión, versión por cabecera o en la dirección; errores con formato propio o `application/problem+json` (RFC 9457).
- **Decisión:** versión en la dirección (`/api/v1`); errores con `problem+json`, un mensaje propio por cada dato repetido y `Retry-After` cuando conviene esperar; los errores internos llevan un identificador que también queda en el registro y no muestran detalles. Caché pública solo en catálogos iguales para todos; lo personal, `no-store`. Administración recibe un aviso al día si hay correos sin entregar y puede reenviarlos desde Configuración.
- **Consecuencias:** un cambio incompatible se publica como `/api/v2` sin romper a quien no ha actualizado. Mientras convivan dos versiones, hay que mantener ambas.
- **Validación:** `errores.test.mjs`, `contrato.test.mjs` y las pruebas de correo (ejecutadas).

#### ADR-14 · Arquitectura hexagonal por módulo y contratos entre módulos

- **Estado:** aceptado; reemplaza de ADR-11 el «hexagonal solo hacia fuera». Completo en los siete módulos: Accesos, Referidos, Puntos, Aprendizaje, Comunidad, Administración y Sistema. Accesos se arma en dos tiempos: primero la sesión, que todos usan para autorizar, y después sus rutas, que necesitan servicios de Referidos.
- **Contexto:** las reglas de puntos y referidos estaban mezcladas con HTTP y SQL, y varios módulos leían tablas de otros: cambiar una tabla podía romper pantallas ajenas (RNF-24, RNF-25).
- **Alternativas:** mantener el SQL en los casos de uso; hexagonal con una interfaz por tabla y un ORM; puertos deducidos del código de cada repositorio; hexagonal por módulo, con repositorios escritos según lo que pide cada caso de uso.
- **Decisión:** cada módulo se organiza en `dominio/` (reglas), `aplicacion/` (casos de uso y `puertos.mts`), `rutas/` (entrada HTTP), `repositorios/` (salida PostgreSQL) y `modulo.mjs`, que los conecta. `puertos.mts` declara con interfaces lo que los casos de uso piden al exterior, y cada repositorio indica cuál cumple. Las dependencias apuntan al dominio. Cada tabla tiene un solo módulo dueño; los demás usan las funciones que este entrega desde `api.mjs` o las vistas `pub_persona` y `pub_archivo`, que no incluyen cédula, cuenta ni contraseña.
- **Consecuencias:** un caso de uso puede probarse sin servidor ni base, y cambiar una tabla afecta a un solo módulo. A cambio hay más archivos, y una operación sencilla pasa por tres capas. Para usar otra base de datos se escriben otros repositorios que cumplan los mismos puertos; los casos de uso y el dominio no cambian. Bitácora, avisos y configuración siguen siendo tablas comunes.
- **Cuándo revisarlo:** si un módulo debe salir como servicio, su contrato es el punto de corte.
- **Vistas afectadas:** lógica y desarrollo.
- **Validación:** `arquitectura.test.mjs` falla si un módulo toca una tabla ajena, si aparece SQL fuera de `repositorios/` o HTTP fuera de `rutas/` en los módulos completos, si una dependencia apunta hacia fuera, si un repositorio no cumple un puerto declarado o si un caso de uso menciona un repositorio (ejecutada). `npm run tipos` comprueba que repositorios y casos de uso respeten los puertos (ejecutada). `puertos.test.mjs` corre los casos de uso de Puntos con puertos en memoria, sin PostgreSQL (ejecutada). La lista de módulos por convertir solo puede achicarse.

#### ADR-15 · Sin bus de eventos entre módulos

- **Estado:** aceptado.
- **Contexto:** aprobar un referido cambia su estado, acredita puntos, avisa y envía un correo. La guía propone evaluar una arquitectura dirigida por eventos.
- **Alternativas:** bus de eventos (en memoria o RabbitMQ); llamada directa por contrato; una mezcla según lo que necesita cada efecto.
- **Decisión:** lo que debe ocurrir junto (estado, puntos, bitácora y aviso) va en una sola transacción mediante el contrato del módulo; lo que puede esperar (correo) va a la cola persistente (ADR-06), y el aviso en pantalla usa `NOTIFY` (ADR-09).
- **Consecuencias:** nunca queda un referido aprobado sin sus puntos y el flujo se lee en un solo lugar. Los módulos se conocen por su contrato, no por eventos.
- **Cuándo revisarlo:** si otro sistema debe enterarse de lo que pasa en SUMA o si un módulo sale como servicio. La cola actual ya permite publicar esos eventos en la misma transacción.
- **Validación:** pruebas de acreditación única con solicitudes simultáneas en `sprint.test.mjs` y `sprint3.test.mjs` (ejecutadas).

#### ADR-16 · Patrones de diseño: solo los que resuelven un problema

- **Estado:** aceptado (2026-12-22).
- **Contexto:** la guía pide introducir un patrón solo si resuelve un problema identificado. Había tres sin resolver: nada impedía abrir una segunda conexión a la base, corregir una partida era una cadena de `if` por tipo de juego y escribir en un navegador que se estaba cerrando podía lanzar un error sin atender.
- **Alternativas:** aplicar la mayor cantidad de patrones posible; dejar el código como estaba; revisar los 23 GoF y los empresariales y quedarse con los justificados.
- **Decisión:** la tercera.

| Patrón | Dónde está | Qué resuelve |
| ------ | ---------- | ------------ |
| **Singleton** | `Database.instancia()` en `database.mjs` | Un solo grupo de conexiones por proceso (la API y el worker tienen el suyo). Solo lo pide el arranque; los módulos reciben la base como parámetro y las pruebas crean la suya |
| **Adapter** | `infraestructura/`: Cooperativa, réplica institucional, SMTP, IA, archivos, PDF | Traduce cada sistema externo a lo que espera la aplicación. Un fallo de la Cooperativa nunca se toma como «no es socio» |
| **Facade** | `modulo.mjs` de cada módulo | Los demás usan un módulo sin conocer lo que tiene dentro |
| **Proxy** | Service worker de la PWA (`ngsw-config.json`) | Responde con la copia guardada cuando no hay conexión |
| **Strategy** | `ESTRATEGIAS` en `aprendizaje/dominio/juegos.mjs` | Cada tipo de juego reúne su validación y su corrección |
| **Observer** | `avisos-en-vivo.mjs` | Avisa a cada navegador; el fallo de uno no afecta a los demás. No es durable: el aviso queda guardado en `Notificacion` |
| **Chain of Responsibility** | `ia.mjs`; interceptores HTTP de Angular | Si un proveedor de IA falla, sigue el siguiente (ADR-07) |
| **Command** | `bandeja-correo.mjs` y `cola.mjs` | Cada correo es un trabajo que se guarda, se reintenta y se envía después (ADR-06) |
| **Template Method** | `BaseClientes.buscarLote()` | Define el recorrido del lote; cada subclase pone `buscar()`. `CooperativaApi` lo reemplaza para pedir hasta 200 personas a la vez |
| **Repository** (empresarial) | `repositorios/` de cada módulo | El SQL no llega a los casos de uso (ADR-14) |
| **Simple Factory** (no es GoF) | `crearFuenteInstitucional()`, `crearCooperativaApi()`, `crearCorreo()` | Elige el adaptador una vez, al arrancar, según la configuración |

- **Uso parcial:** `route()` envuelve cada ruta con validación y manejo de errores, con la idea de Decorator pero sin sus clases. Iterator lo da el lenguaje (`for...of`). Angular ya entrega una sola instancia de cada servicio con `providedIn: 'root'`.
- **Planificado:** Factory Method, para los reportes en PDF y CSV (RF-43, Sprint 5). Hoy solo hay un formato y no se justifica.
- **Descartados:** State (una tabla de transiciones basta para las campañas), Builder (los datos ya se pasan con nombre), Abstract Factory, Prototype, Bridge, Composite, Flyweight, Mediator, Memento, Interpreter y Visitor: no hay un problema que los pida.
- **Consecuencias:** un juego nuevo agrega su estrategia sin tocar `Juego`; también necesita su pantalla, su texto para la IA y una migración que admita el tipo.
- **Cuándo revisarlo:** si aparece un problema que otro patrón resuelva, como un nuevo formato de reporte.
- **Validación:** `patrones.test.mjs` (Singleton, Observer y 14 casos del adaptador de la Cooperativa), `sprint5.test.mjs` (juegos) y `arquitectura.test.mjs`, que falla si otro archivo abre su propia conexión (ejecutadas).

## 5. Vistas 4+1

| Vista | Qué muestra | Dónde está |
| ----- | ----------- | ---------- |
| **Lógica** | Dominio y clases: carpeta `dominio/` de cada módulo, clases del modelo y modelo de datos de 56 tablas | [Modelo de datos](docs/base-de-datos/modelo-datos.png) · diagramas de clases en el [Documento de Visión](entregables/Anexo_02_-_Documento_Vision_Proyecto_PRG%20(con%20diagramas).docx) y el modelo `SUMA-Diagramas_Actualizados_2026-12-07.eapx` |
| **De desarrollo** | Módulos y sus fronteras: `backend/src/{modulos,comun,infraestructura}` y `frontend/src/app/{core,shared,layout,features}` | Estructura del repositorio (más abajo) |
| **De procesos** | Concurrencia y flujos: validación automática de referidos, reintentos, crédito de puntos, cola de correo y avisos en vivo | [Entrega de correos](docs/arquitectura/procesos-correo.png) y [avisos en vivo](docs/arquitectura/procesos-avisos.png), abajo · los demás flujos, en los diagramas de secuencia y de actividades del modelo `.eapx` |
| **Física** | Nodos y despliegue: navegador, servidor de aplicación, PostgreSQL, SMTP, fuente institucional | Imagen de arquitectura (arriba) y el apartado Despliegue |
| **Escenarios (+1)** | Casos de uso y escenarios de calidad que justifican las demás vistas | Diagramas de casos de uso y la [trazabilidad](specs/TRAZABILIDAD.md) |

#### Vista de procesos: entrega de correos

![Secuencia de la entrega de correos: la API guarda el correo, el worker lo pasa a la cola y lo envía, con reintentos](docs/arquitectura/procesos-correo.png)

#### Vista de procesos: avisos en vivo

![Secuencia de los avisos en vivo: PostgreSQL avisa a la API, la API avisa al navegador y este consulta su bandeja](docs/arquitectura/procesos-avisos.png)

Los originales editables, en Mermaid, son [procesos-correo.mmd](docs/arquitectura/procesos-correo.mmd) y [procesos-avisos.mmd](docs/arquitectura/procesos-avisos.mmd).

### 6. Estructura del código

```text
backend/
  src/main.ts            arranque (NestJS): helmet, CORS, montaje de /api
  src/worker.mjs         proceso aparte que entrega los correos
  src/api.mjs            arma la aplicación: crea cada módulo y le entrega lo que necesita
  src/modulos/           un módulo por área, cada uno con dominio/, aplicacion/, rutas/, repositorios/ y modulo.mjs
    accesos/             registro, ingreso, perfil, cuenta, usuarios y roles
    referidos/           invitaciones, validación automática, campañas y apertura de cuenta
    puntos/              saldo, niveles, insignias, retos y recompensas
    aprendizaje/         capacitaciones, talleres, trivia, juegos y borradores con IA
    comunidad/           muro y moderación
    administracion/      configuración, bitácora, indicadores y asesoría comercial
    sistema/             estado del servicio, inicio, notificaciones y archivos
  src/comun/             entrada HTTP, validación de campos, bitácora y avisos, cifrado, fechas
  src/infraestructura/   adaptadores: Cooperativa, correo, cola, IA, archivos, avisos en vivo, PDF
  src/database.mjs       conexión a PostgreSQL, migraciones y datos de partida
  migraciones/           20 migraciones por sprint
  cooperativa-api/       API simulada de la Cooperativa (proceso aparte, puerto 4100)
  scripts/               base de datos, cuentas de prueba, respaldo, correo
  test/                  pruebas de integración sobre PostgreSQL
frontend/src/app/
  core/                  autenticación, HTTP, PWA, avisos
  shared/                componentes reutilizables
  layout/                estructuras de la interfaz (comunidad y administración)
  features/              una carpeta por área: pantallas y su archivo *.api.ts
specs/                   especificaciones por sprint (SDD)
docs/                    guías, auditorías y esta documentación
```

### 7. Despliegue

![Diagrama de despliegue de SUMA](docs/arquitectura/despliegue-suma.png)

| Nodo | Qué corre | Puerto |
| ---- | --------- | ------ |
| Equipo del usuario | Navegador o PWA instalada | — |
| Servidor web | Sirve la web y reenvía `/api` al backend | 4200 |
| Servidor de aplicación | API: Node.js 24 con NestJS 12 | 3000 |
| Servidor de aplicación | Worker de correo: Node.js 24 con BullMQ | — |
| Servidor de datos | PostgreSQL 16, base `suma`; la cola usa el esquema `cola` | 5432 (solo local) |
| API de la Cooperativa, simulada (servidor de aplicación) | Node.js, esquema `cooperativa` ([detalle](docs/API-COOPERATIVA.md)) | 4100 (solo local) |
| Externos | SMTP, base institucional de la Cooperativa, proveedores de IA | — |

Las instrucciones paso a paso están en [LABORATORIO.md](docs/LABORATORIO.md). La conexión simulada con la Cooperativa, en [API-COOPERATIVA.md](docs/API-COOPERATIVA.md).

### 8. Trazabilidad requisito → decisión → evidencia

| Requisito | Decisión | Evidencia |
| --------- | -------- | --------- |
| RF-50, RNF-24 | ADR-03: adaptador de fuente institucional | `sprint.test.mjs`, `sprint3.test.mjs`, `cooperativa.test.mjs` |
| RNF-05, RNF-23 | ADR-05: AES-256-GCM e índices HMAC | `sprint.test.mjs` (migración de datos personales) |
| RNF-13, RF-42 | Persistencia: trigger de inmutabilidad en `Actividad` | pruebas de bitácora (`sprint.test.mjs`) |
| RNF-20 | Persistencia: movimientos atómicos | `sprint3.test.mjs`, `sprint4.test.mjs` |
| RNF-04, RNF-06, RNF-12 | ADR-04: sesión y autorización en el servidor | pruebas de roles, sesión y 2FA |
| RNF-14 | ADR-06: cola persistente y worker | `cola-correo.test.mjs`, `correo.test.mjs`, `correo-integracion.test.mjs`; medición de 60 s planificada |
| RF-38, RF-39 | ADR-09: avisos en vivo con SSE | `avisos-en-vivo.test.mjs` y medición local |
| RNF-24 | ADR-10: contratos OpenAPI | `contrato.test.mjs` |
| RNF-24, RNF-25 | ADR-11 y ADR-14: módulos por área, hexagonales y con contratos | `arquitectura.test.mjs`, `puertos.test.mjs` |
| RNF-15, RNF-17 | ADR-12: páginas públicas generadas | `e2e/smoke.cjs` |
| RNF-11, RNF-24 | ADR-13: API versionada, errores y caché | `errores.test.mjs` |
| RNF-20 | ADR-15: efectos en una sola transacción, sin bus de eventos | `sprint3.test.mjs` |
| RNF-24, RNF-25 | ADR-16: patrones de diseño | `patrones.test.mjs`, `arquitectura.test.mjs` |
| RNF-25, RNF-27, RNF-28 | ADR-07: proveedores de IA en cadena | `sprint5.test.mjs` |
| RNF-15, RNF-17, RNF-18 | ADR-08: PWA responsiva | pruebas de la web; accesibilidad planificada |
| RNF-01, RNF-02, RNF-11 | Ejecución: API y worker separados, con pool de conexiones | planificada (carga con 500 usuarios) |
| RNF-07, RNF-08, RNF-09 | Servicio: respaldo diario | script disponible; programación y restauración planificadas |

### 9. Riesgos y deuda conocida

- Si el worker de correo está apagado, los correos quedan guardados pero no salen; la API lo advierte en su registro cada minuto.
- Las cifras de la portada son ficticias y están marcadas así; deben reemplazarse antes de publicar.
- Para ejecutar varias copias de la API falta compartir los archivos subidos, el límite de intentos (hoy en memoria) y las tareas programadas.
- En la medición local, la consulta de la bandeja llegó a unas 150 peticiones por segundo; la capacidad real se conocerá con la prueba de carga.
- Los archivos de capacitaciones se guardan en disco local; la interfaz de almacenamiento permite cambiarlos a un servicio compatible con S3 sin tocar las rutas.
- La API de la Cooperativa es simulada; el contrato definitivo sigue pendiente.
- La custodia de `SUMA_DATA_KEY` en producción está abierta (specs Sprint 1, protección de datos).
- Las mediciones de carga, accesibilidad y usabilidad están planificadas para el 5 de enero de 2027.
- El Sprint 5 está en curso: cupones, beneficios financieros y agencias solo existen como diseño.
- Falta el reporte de referidos por fechas y campaña (RF-43), el rango de fechas del tablero y la descarga en PDF; se construyen en el Sprint 5 (HU-054).

## Base de datos

PostgreSQL 16, base `suma`, usuario `suma` (puerto 5432, solo local). El backend se conecta con `DATABASE_URL` de `backend/.env`: 56 tablas, 67 relaciones y 18 migraciones (Sprints 1 a 5).

![Modelo de datos](docs/base-de-datos/modelo-datos.png)

*Esquema completo: [esquema.sql](docs/base-de-datos/esquema.sql). La imagen es anterior a `VerificacionCooperativa` y a las tablas de recompensas y comunidad.*

### Dejarla completa y lista

```powershell
cd backend
npm run db:crear      # una sola vez: crea usuario y base (necesita PGADMIN_URL)
npm run db:completa   # migraciones + datos de partida + demostración
```

`npm run db:completa` ([base-completa.mjs](backend/scripts/base-completa.mjs)) es **idempotente**: se puede repetir sin duplicar datos. Hace lo siguiente:

1. Aplica las 20 migraciones pendientes (Sprints 1 a 5) y los datos de partida (roles, módulos, configuración).
2. Siembra referidos de demostración, niveles, insignias, retos, capacitaciones, talleres, trivia, juegos, productos, convenios, premios y publicaciones oficiales.
3. Carga una réplica institucional de demostración si no hay ninguna.
4. Imprime el resumen de conexión (sin contraseña), tablas, relaciones y filas por grupo, y las cuentas de prueba.

Se niega a ejecutarse con `NODE_ENV=production`.

### Cuentas de prueba

Contraseña de todas: `Suma2026!` (solo laboratorio).

| Rol | Correo |
| --- | ------ |
| Administrador | admin@suma.ec (o el definido en `SUMA_ADMIN_DEMO_EMAIL`) |
| Gestor | gestor@suma.ec |
| Socio | socio@suma.ec · jorge@suma.ec · maria@suma.ec |
| Asesor comercial | asesor@suma.ec |

### Tablas por módulo

| Módulo | Tablas |
| ------ | ------ |
| Acceso, roles y privacidad | Usuario, Rol, RolPermiso, Modulo, Sesion, DosFactor, Recuperacion, ConfirmacionCorreo, CambioCorreo, AvisoPrivacidad, AceptacionTerminos, Configuracion |
| Referidos y validación | Referido, ValidacionCuenta, VerificacionCooperativa, CargaInstitucional, RegistroInstitucional |
| Puntos, campañas y logros | TemporadaPuntos, Campania, MovimientoPuntos, Nivel, Insignia, InsigniaUsuario, Reto, RetoCumplido |
| Aprendizaje, talleres y juegos | Capacitacion, ModuloCapacitacion, MaterialCapacitacion, PreguntaCapacitacion, InscripcionCapacitacion, IntentoCapacitacion, Certificado, Archivo, Taller, InscripcionTaller, Valoracion, PreguntaTrivia, PartidaTrivia, Juego, PartidaJuego, FuenteIA |
| Recompensas | Premio, Canje, PremioFavorito, MetaCanje |
| Comunidad | Publicacion, Comentario, Reaccion, ReporteContenido |
| Comercial y operación | ProductoCooperativa, SolicitudContacto, Convenio, Notificacion, CorreoPendiente, Actividad, SumaMigracion |

### Reglas que la base garantiza

- **Datos personales cifrados** (correo, celular, cédula) con AES-256-GCM y búsqueda por índice HMAC; la clave es `SUMA_DATA_KEY`.
- **Bitácora inmutable:** `Actividad` rechaza `UPDATE` y `DELETE` mediante el trigger `bitacora_inmutable`.
- **Saldo de puntos** = suma de `MovimientoPuntos`; no se guarda aparte.
- **Migraciones** en `backend/migraciones/sprintN-tema.sql`, idempotentes y registradas en `SumaMigracion`. No se editan las ya publicadas.

### Respaldo y restauración

```powershell
cd backend
npm run db:respaldo
```

Genera un respaldo con `pg_dump`. En Windows, `pg_dump.exe` está en `C:\Program Files\PostgreSQL\16\bin` y puede no estar en el `PATH`. La programación diaria y la prueba de restauración siguen planificadas (RNF-08, RNF-09).

## Cómo ejecutarla

Requisitos: **Node.js 24+** y **PostgreSQL 14+** (probado con 16). No usa Docker, Redis ni SQLite.

```powershell
# 1) Backend: instalar, crear la base y cargarla completa (una sola vez)
cd backend
npm ci
$env:PGADMIN_URL="postgresql://postgres:TU_CLAVE@localhost:5432/postgres"
npm run db:crear
npm run db:completa

# 2) Backend: compilar e iniciar (http://localhost:3000)
npm run build
npm run start:local

# 2b) Worker de correo, en otra terminal dentro de backend
npm run worker

# 3) Frontend, en otra terminal (http://localhost:4200)
cd ../frontend
npm ci
npm start
```

Atajos en Windows: `INICIAR-POSTGRES.cmd` y `DETENER-POSTGRES.cmd` controlan el servicio de PostgreSQL; `INICIAR-SUMA.cmd` prepara todo, verifica el correo y abre el navegador (`scripts/iniciar.ps1` admite los modos `Todo`, `Backend` y `Frontend`, y `-CorreoReal`). La instalación en varios equipos y la configuración del correo están en [docs/LABORATORIO.md](docs/LABORATORIO.md) y [docs/CORREO-TRANSACCIONAL.md](docs/CORREO-TRANSACCIONAL.md).

### Variables de entorno principales (`backend/.env`)

| Variable | Uso |
| -------- | --- |
| `DATABASE_URL` | Conexión a PostgreSQL (por defecto `postgresql://suma:suma_dev@localhost:5432/suma`) |
| `FRONTEND_URL` | Origen permitido por CORS y por la verificación de origen |
| `SUMA_DATA_KEY` | Clave de cifrado de datos personales (obligatoria en producción) |
| `SMTP_*` | Servidor de correo para códigos y avisos |
| `SEED_DEMO`, `SUMA_ADMIN_DEMO_EMAIL` | Datos y administrador de demostración (solo laboratorio) |
| `IA_PROVEEDORES` y claves | Orden y credenciales de los proveedores de IA |
| `SUMA_ARCHIVOS_DIR` | Carpeta de los materiales de capacitación |

Al compilar la web para publicarla, define `SITIO_URL` con la dirección pública (por ejemplo, `https://suma.ejemplo.ec`): se usa en la dirección oficial de cada página y en las vistas previas al compartir.

No subas `backend/.env` ni claves al repositorio.

## Pruebas

```powershell
cd backend
npm test            # puertos, API y correo contra PostgreSQL (esquema aislado por prueba)
npm run lint
cd ../frontend
npm test            # pruebas de la web
npm run lint
npm run build
```

## Estructura del repositorio

```text
backend/      API (NestJS), dominio, infraestructura, migraciones, scripts y pruebas
frontend/     Aplicación Angular (core, shared, layout, features)
specs/        Especificaciones por sprint (SDD) y constitución del proyecto
docs/         Arquitectura, base de datos, laboratorio, auditorías y trazabilidad
entregables/  Documento de visión, diagramas UML, trazabilidad y guiones de defensa
scripts/      Arranque en Windows
```

## Documentación

- **Especificaciones (SDD), fuente de verdad del producto:** [specs/README.md](specs/README.md) · [constitución](specs/constitucion.md) · [trazabilidad](specs/TRAZABILIDAD.md)
- **Contratos de API (OpenAPI 3.1):** [SUMA](docs/openapi.json) · [Cooperativa](docs/openapi-cooperativa.json)
- **Arquitectura:** [docs/ARQUITECTURA.md](docs/ARQUITECTURA.md) · **Base de datos:** [docs/base-de-datos/README.md](docs/base-de-datos/README.md)
- **Revisión de la primera auditoría (2026-11-26):** [Validación automática de asociados y referidos](specs/validacion-automatica.md). Implementada y probada el 2026-11-29; falta el contrato definitivo de la fuente con la Cooperativa.
- **Sprint 3 (HU-017 a HU-029):** [specs/sprint-3](specs/sprint-3/README.md)
- **Cómo ejecutarla y instalarla en varios equipos:** [docs/LABORATORIO.md](docs/LABORATORIO.md)
- **HU-001, HU-002 y HU-003 (roles, menú por rol, sesión):** [docs/SPRINT1-HU-001-002-003.md](docs/SPRINT1-HU-001-002-003.md) · **Trazabilidad del Sprint 1:** [docs/CORRECCIONES-AUDITORIA-SPRINT1.md](docs/CORRECCIONES-AUDITORIA-SPRINT1.md)
- **Trazabilidad del Sprint 2:** [docs/TRAZABILIDAD-SPRINT2.md](docs/TRAZABILIDAD-SPRINT2.md) · [specs/sprint-2](specs/sprint-2/README.md)
- **Documento de visión con diagramas:** [Anexo 02](entregables/Anexo_02_-_Documento_Vision_Proyecto_PRG%20(con%20diagramas).docx)
- **Diagramas UML:** [modelo editable](entregables/SUMA-Diagramas_Actualizados_2026-12-07.eapx), [PDF con casos y clases](entregables/SUMA-Casos-de-uso-y-clases-Auditoria1.pdf) e [índice de diagramas SVG](entregables/diagramas/Revision-auditoria-1/index.html). Las secuencias y actividades manuales anteriores están marcadas como históricas.
- **Clases:** [CRC en Word](entregables/SUMA-CRC-Clases.docx) y [diagrama único ampliable](entregables/SUMA-Clases-Unificado.pdf).
