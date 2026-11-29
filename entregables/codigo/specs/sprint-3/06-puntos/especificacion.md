# Especificación · Saldo, historial y reglas de puntos

| Campo | Valor |
| ----- | ----- |
| Sprint | 3 |
| Historias | HU-028 · HU-029 |
| Épicas | EPI-10 Ganar puntos, niveles e insignias |
| Módulos y casos de uso | Puntos · CU-08 Consultar puntos y logros · CU-08.1 · Configuración · CU-19.1 |
| Requisitos | UR-24 · UR-46 · RF-12-3 · RF-12-4 · RF-14-2 · RF-14-3 · RF-14-4 · RF-42 · RNF-20 |
| Estado | Implementada (2026-11-29) · aceptación del PO pendiente |

## 1. Problema y objetivo

El socio necesita saber cuántos puntos tiene para usar y de dónde salieron; la administración necesita fijar cuánto
vale cada acción y cuánto cuesta un punto para medir el costo por captación (RF-45-2).

## 2. Actores

| Actor | Qué puede hacer |
| ----- | --------------- |
| Socio / Cliente | Consulta su saldo disponible, sus puntos acumulados y su historial. |
| Administrador | Configura los puntos por acción y el valor del punto. |

## 3. Historias de usuario

- **HU-028** — Como socio/cliente, deseo consultar mi saldo y mi historial de puntos para saber cuántos puntos tengo para usar.
- **HU-029** — Como administrador, deseo configurar los puntos por acción y el valor del punto para definir las reglas de las recompensas.

## 4. Criterios de aceptación

| ID | Requisito | Dado | Cuando | Entonces |
| -- | --------- | ---- | ------ | -------- |
| CA-01 | HU-028 · RF-12-4 | un socio con movimientos | abre *Mis puntos* | ve por separado el saldo disponible y los puntos acumulados históricos |
| CA-02 | HU-028 · RF-12-3 | el historial | se muestra | presenta 20 movimientos por página, del más reciente al más antiguo, con fecha, detalle y cantidad |
| CA-03 | HU-028 · RNF-20 | cualquier consulta | se calcula el saldo | es exactamente la suma de los movimientos del usuario |
| CA-04 | HU-028 | un rol sin el módulo `puntos` | pide su saldo | se niega (403) |
| CA-05 | HU-029 · RF-14-3 | puntos por capacitación, trivia, taller o reto fuera de 0 a 10 000 o con decimales | se guardan | se rechazan indicando el campo |
| CA-06 | HU-029 · RF-14-4 | un valor del punto con más de 2 decimales | se guarda | se rechaza; con 2 decimales se guarda |
| CA-07 | HU-029 · RF-14-2 | cada parámetro cambiado | se guarda | queda 1 fila en la bitácora con parámetro, valor anterior y nuevo |
| CA-08 | RF-12-1 | un cambio posterior de los parámetros | se guarda | no altera los puntos ya acreditados |

## 5. Reglas de negocio

1. Saldo disponible = suma de todos los movimientos (los canjes del Sprint 5 serán movimientos negativos). Acumulado = suma de los créditos.
2. Cada movimiento guarda un detalle legible (p. ej. «Referido aprobado: Ana · Campaña Loja suma»).
3. El valor del punto no se muestra como dinero del socio: solo sirve para indicadores (RF-45-2).

## 6. Fuera de alcance

- Canje de premios y su descuento (HU-045 · Sprint 5).
- Ajuste manual de puntos (HU-060 · RF-15).

## 7. Historial

| Fecha | Cambio | Autor |
| ----- | ------ | ----- |
| 2026-11-29 | Especificación e implementación de HU-028; HU-029 especificada sobre la configuración adelantada | Equipo |
