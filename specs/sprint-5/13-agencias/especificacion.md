# Especificación · Agencias cercanas

| Campo | Valor |
| ----- | ----- |
| Sprint | 5 (construida en el Sprint 3) |
| Historias | HU-074 |
| Épicas | EPI-06 |
| Casos de uso | CU-47 Encontrar agencias cercanas (47.1, 47.2) |
| Requisitos | UR-62 · RF-60, RF-60-1 a RF-60-5 · RNF-29 |
| Estado | Construida; faltan pruebas automáticas y la aceptación del PO |
| Responsable | Equipo SUMA |
| Aprobada por (PO) / fecha | Pendiente |

## 1. Problema y objetivo

La cuenta de ahorro se abre en persona. Quien se registra necesita saber qué agencia le queda cerca, cuándo atiende y cómo llegar.

## 2. Actores

| Actor | Qué puede hacer |
| ----- | --------------- |
| Socio / Cliente o Referido | Busca una agencia, la ordena por cercanía, llama o abre la ruta |

## 3. Historia de usuario

- **HU-074** — Como *Socio / Cliente o Referido*, deseo encontrar las agencias de la Cooperativa más cercanas, con su dirección, horario y teléfono, y saber cómo llegar, para abrir mi cuenta o activar mis beneficios en persona.

## 4. Criterios de aceptación

| ID | Requisito | Dado | Cuando | Entonces |
| -- | --------- | ---- | ------ | -------- |
| CA-01 | RF-60-1 | la lista oficial | la persona la abre | cada agencia muestra dirección, ciudad, provincia, horario y teléfono cuando existe |
| CA-02 | RF-60-2 | la persona tiene provincia en su perfil | abre la lista | ve primero las de su provincia: 4 y «ver todas» |
| CA-03 | RF-60-3 | escribe 2 o más letras | busca por nombre, ciudad o provincia | encuentra sin importar tildes ni mayúsculas y se anuncia cuántas hay |
| CA-04 | RF-60-4 · RNF-29 | da permiso de ubicación | pide ordenar por cercanía | se ordenan por distancia y la ubicación no sale del navegador |
| CA-05 | RF-60-4 | niega el permiso o pasan 10 segundos | pide ordenar por cercanía | ve un aviso y conserva la lista |
| CA-06 | RF-60-5 | una agencia | pulsa «Cómo llegar» o el teléfono | se abre la ruta o la llamada con 1 toque |

## 5. Reglas de negocio

1. Son 21 agencias, según la página de agencias del sitio web de la Cooperativa (consultada el 2026-12-20). 14 se habían tomado de su banca virtual (2026-12-04); donde no coincidía, vale el sitio web, que tiene las 21 y se actualiza más. Las 21 abrieron cuentas en 2026, según el reporte de captaciones de la Cooperativa al 2026-10-31. Hay que revisarlas si la Cooperativa abre, cierra o cambia horarios.
2. Cada agencia se ubica en el marcador de su mapa en esa página (Piñas y Guayaquil California no tienen marcador: es el centro de su mapa). La dirección es la de la calle donde está el marcador; por eso Yantzaza queda en «26 de Febrero» aunque la página diga «12 de Febrero».
3. La ubicación se usa solo cuando la persona la pide; no se envía ni se guarda.

## 6. Fuera de alcance

- Turnos o citas en la agencia.

## 7. Historial

| Fecha | Cambio | Autor |
| ----- | ------ | ----- |
| 2026-12-18 | Creación a partir de lo construido en el Sprint 3 | Equipo SUMA |
| 2026-12-20 | 21 agencias; dirección, ubicación, teléfono y horario según el sitio web de la Cooperativa | Equipo SUMA |
