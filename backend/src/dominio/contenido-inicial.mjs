/**
 * Contenido SEMILLA del Sprint 4. Solo se inserta si la tabla está vacía; luego se administra
 * desde las pantallas de Configuración, Juegos y Capacitaciones.
 */

export const NIVELES_INICIALES = [
  { nombre: 'Semilla', umbral: 0, orden: 1 },
  { nombre: 'Brote', umbral: 200, orden: 2 },
  { nombre: 'Raíz', umbral: 600, orden: 3 },
  { nombre: 'Árbol', umbral: 1500, orden: 4 },
  { nombre: 'Bosque', umbral: 4000, orden: 5 },
];

export const INSIGNIAS_INICIALES = [
  { nombre: 'Conector', descripcion: 'Tu primer referido abrió su cuenta.', icono: 'lucide-invitar', tipoLogro: 'REFERIDO', meta: 1 },
  { nombre: 'Aprendiz financiero', descripcion: 'Aprobaste tu primera capacitación.', icono: 'book', tipoLogro: 'CAPACITACION', meta: 1 },
  { nombre: 'Mente ágil', descripcion: 'Completaste 5 partidas de trivia.', icono: 'game', tipoLogro: 'TRIVIA', meta: 5 },
  { nombre: 'Siempre presente', descripcion: 'Asististe a tu primer taller.', icono: 'lucide-agencia', tipoLogro: 'TALLER', meta: 1 },
  { nombre: 'Retador', descripcion: 'Cumpliste 3 retos.', icono: 'lucide-objetivo', tipoLogro: 'RETO', meta: 3 },
];

/** Logos oficiales guardados en frontend/public/marcas (fuentes en FUENTES.md). */
export const CONVENIOS_INICIALES = [
  { nombre: 'Tooth & Teeth', logo: 'marcas/tooth.png', fondo: '#1d5fa8', categoria: 'Salud dental', ciudad: 'Loja', vigente: true,
    beneficio: 'Hasta 30 % en tratamientos y diagnóstico sin costo' },
  { nombre: 'La Academia by PuRòs', categoria: 'Baile', ciudad: 'Loja', vigente: true, beneficio: 'Clases de baile a $35 en lugar de $40' },
  { nombre: 'Oderbiz', logo: 'marcas/oderbiz.png', categoria: 'Marketing para tu negocio', ciudad: 'Loja', vigente: true,
    beneficio: 'Planes de marketing desde $50 + IVA' },
  { nombre: 'KFC', logo: 'marcas/kfc.svg', categoria: 'Comida', ciudad: 'Loja', vigente: false, beneficio: '2x1 en combos los martes' },
  { nombre: 'Mama Lola', logo: 'marcas/mamalola.svg', categoria: 'Comida típica', ciudad: 'Loja', vigente: false, beneficio: '10 % en tu cuenta' },
  { nombre: 'Marathon Sports', logo: 'marcas/marathon.png', categoria: 'Deporte', ciudad: 'Loja', vigente: false, beneficio: '15 % en calzado deportivo' },
  { nombre: 'Sweet & Coffee', logo: 'marcas/sweet.png', fondo: '#4a2a1c', categoria: 'Cafetería', ciudad: 'Loja', vigente: false,
    beneficio: 'Café americano gratis con tu postre' },
  { nombre: 'Fybeca', logo: 'marcas/fybeca.png', categoria: 'Farmacia', ciudad: 'Loja', vigente: false, beneficio: '10 % en cuidado personal' },
  { nombre: 'Farmacias Cruz Azul', logo: 'marcas/cruzazul.png', categoria: 'Farmacia', ciudad: 'Loja', vigente: false,
    beneficio: '8 % en medicamentos genéricos' },
  { nombre: 'Tía', logo: 'marcas/tia.svg', categoria: 'Supermercado', ciudad: 'Loja', vigente: false, beneficio: '$5 menos en compras desde $50' },
];

const p = (tema, dificultad, enunciado, opciones, correcta, explicacion) => ({ tema, dificultad, enunciado, opciones, correcta, explicacion });
export const PREGUNTAS_TRIVIA_INICIALES = [
  p('Ahorro', 'Básico', '¿Qué es un fondo de emergencia?', ['Dinero guardado para imprevistos', 'Un préstamo rápido', 'Un seguro de vida'], 0,
    'Es un ahorro reservado para gastos inesperados, como una enfermedad o una reparación.'),
  p('Ahorro', 'Básico', '¿Cuántos meses de gastos se recomienda tener en un fondo de emergencia?', ['1 semana', 'De 3 a 6 meses', '2 años'], 1,
    'Lo recomendado es cubrir de 3 a 6 meses de gastos básicos.'),
  p('Ahorro', 'Intermedio', '¿Qué conviene hacer primero al recibir tu ingreso?', ['Gastar en lo que quieras', 'Separar tu ahorro', 'Pagar solo lo mínimo de tus deudas'], 1,
    'Pagarte a ti primero: separa el ahorro antes de gastar.'),
  p('Ahorro', 'Básico', '¿Para qué sirve un ahorro programado?', ['Para ahorrar una cuota fija hacia una meta', 'Para pedir un crédito', 'Para pagar impuestos'], 0,
    'Te ayuda a llegar a una meta con aportes constantes.'),
  p('Ahorro', 'Intermedio', 'Si ahorras $2 al día, ¿cuánto juntas aproximadamente en un año?', ['$73', '$730', '$7 300'], 1,
    '$2 × 365 días = $730. Los pequeños montos suman.'),
  p('Crédito', 'Básico', '¿Qué es la tasa de interés de un crédito?', ['El costo de usar dinero prestado', 'Un descuento', 'Un impuesto municipal'], 0,
    'Es lo que pagas por usar el dinero de otra persona o institución.'),
  p('Crédito', 'Intermedio', '¿Qué muestra mejor el costo real de un crédito?', ['La cuota mensual', 'La tasa efectiva anual', 'El plazo'], 1,
    'La tasa efectiva anual incluye el efecto de capitalizar los intereses.'),
  p('Crédito', 'Básico', '¿Qué pasa si pagas tarde una cuota?', ['Nada', 'Pagas interés de mora y afecta tu historial', 'Te devuelven dinero'], 1,
    'El atraso genera recargos y baja tu calificación crediticia.'),
  p('Crédito', 'Avanzado', '¿Qué porcentaje de tu ingreso se recomienda como máximo para pagar deudas?', ['Hasta el 30 % al 40 %', 'El 80 %', 'El 100 %'], 0,
    'Destinar más del 30 % a 40 % a deudas pone en riesgo tus gastos básicos.'),
  p('Crédito', 'Intermedio', '¿Qué es un garante?', ['Quien responde por la deuda si tú no pagas', 'Quien te presta el dinero', 'Un asesor de inversiones'], 0,
    'El garante asume la obligación si el deudor no cumple.'),
  p('Presupuesto', 'Básico', '¿Qué es un presupuesto personal?', ['Un plan de ingresos y gastos', 'Una lista de compras', 'Un tipo de cuenta'], 0,
    'Te permite saber cuánto entra, cuánto sale y cuánto puedes ahorrar.'),
  p('Presupuesto', 'Intermedio', 'En la regla 50-30-20, ¿qué parte va al ahorro?', ['50 %', '30 %', '20 %'], 2,
    '50 % necesidades, 30 % gustos y 20 % ahorro o pago de deudas.'),
  p('Presupuesto', 'Básico', '¿Cuál de estos es un gasto fijo?', ['El arriendo', 'Una salida al cine', 'Un regalo'], 0,
    'Los gastos fijos se repiten cada mes con un monto parecido.'),
  p('Presupuesto', 'Intermedio', '¿Qué son los gastos hormiga?', ['Pequeños gastos diarios que suman mucho', 'Gastos de mascotas', 'Pagos de servicios básicos'], 0,
    'Un café o un snack diario parecen poco, pero al mes suman bastante.'),
  p('Presupuesto', 'Avanzado', 'Si tus gastos superan tus ingresos, ¿qué conviene hacer primero?', ['Pedir otro crédito', 'Revisar y recortar gastos', 'Ignorarlo'], 1,
    'Ajustar los gastos evita endeudarte para cubrir el día a día.'),
  p('Inversión', 'Básico', '¿Qué es un depósito a plazo fijo?', ['Dinero que dejas por un tiempo a cambio de intereses', 'Un préstamo', 'Una cuenta para pagos diarios'], 0,
    'Inmovilizas tu dinero un plazo pactado y recibes una tasa de interés.'),
  p('Inversión', 'Intermedio', 'En general, a mayor plazo de una inversión a plazo fijo…', ['Menor tasa', 'Mayor tasa', 'No hay tasa'], 1,
    'Las instituciones suelen pagar más cuando dejas el dinero más tiempo.'),
  p('Inversión', 'Avanzado', '¿Qué significa diversificar?', ['Poner todo en una sola inversión', 'Repartir el dinero en distintas opciones', 'Retirar todo el dinero'], 1,
    'Repartir reduce el riesgo de perderlo todo en una sola apuesta.'),
  p('Inversión', 'Intermedio', '¿Qué es el interés compuesto?', ['Interés que también gana interés', 'Un recargo por mora', 'Una comisión fija'], 0,
    'Los intereses se suman al capital y generan nuevos intereses.'),
  p('Inversión', 'Básico', 'Una oferta que promete ganancias muy altas y sin riesgo probablemente es…', ['Una buena oportunidad', 'Una posible estafa', 'Un ahorro programado'], 1,
    'Desconfía de rendimientos garantizados muy altos: suelen ser esquemas fraudulentos.'),
];

/* ---------- Capacitación «Arma tu primer presupuesto» (HU-039): contenido de partida ---------- */
// Datos de Ecuador: SBU 2026, aporte personal al IESS, décimos, fondos de reserva, SEPS y COSEDE.
// Lecturas en texto plano: línea en blanco = párrafo, «## » = subtítulo, «- » = viñeta.
const unica = (enunciado, opciones, correcta, tema, explicacion) => ({ tipo: 'UNICA', enunciado, opciones, correctas: [correcta], tema, explicacion });
const multiple = (enunciado, opciones, correctas, tema, explicacion) => ({ tipo: 'MULTIPLE', enunciado, opciones, correctas, tema, explicacion });
const vf = (enunciado, verdadero, tema, explicacion) => ({ tipo: 'VF', enunciado, opciones: ['Verdadero', 'Falso'], correctas: [verdadero ? 0 : 1], tema, explicacion });

export const CAPACITACION_PRESUPUESTO = {
  titulo: 'Arma tu primer presupuesto',
  descripcion:
    'Ordena tu dinero mes a mes con herramientas sencillas y pensadas para Ecuador: calcula tu ingreso real después del aporte al IESS, aplica la regla 50-30-20, detecta los gastos hormiga y arma tu fondo de emergencia.',
  tema: 'Presupuesto',
  nivel: 'Básico',
  duracionMin: 85, // 67 min de lecciones más las evaluaciones
  puntajeMinimo: 70,
  portada: '/portadas/presupuesto.svg',
  aprendizajes: [
    'Calcular tu ingreso neto mensual y planificar los décimos',
    'Separar gastos fijos, variables y gastos hormiga',
    'Aplicar la regla 50-30-20 a tu propio sueldo',
    'Definir la meta de tu fondo de emergencia',
    'Saber cuánto de tu ingreso puedes destinar a deudas',
    'Reconocer quién protege tus ahorros en una cooperativa',
  ],
  requisitos: ['No necesitas conocimientos previos', 'Ten a mano tu último rol de pagos o un registro de tus ingresos'],
  modulos: [
    {
      titulo: 'Tu dinero, en claro',
      descripcion: 'Qué es un presupuesto, cuánto ingresa de verdad a tu bolsillo y en qué se va.',
      lecciones: [
        {
          tipo: 'TEXTO',
          titulo: 'Qué es un presupuesto y para qué sirve',
          minutos: 5,
          contenido: `Un presupuesto es un plan sencillo: antes de que empiece el mes decides cuánto dinero vas a recibir y en qué lo vas a usar. No es solo para personas con ingresos altos; mientras más ajustado es el dinero, más ayuda tener un plan.

## Lo que logras con un presupuesto
- Saber a dónde se va tu dinero, sin sorpresas a fin de mes.
- Separar una parte para ahorrar antes de gastarla.
- Evitar endeudarte para cubrir gastos del día a día.
- Avanzar hacia metas concretas: un fondo para imprevistos, estudios o tu negocio.

## Cómo empezar
Necesitas tres datos: lo que ingresa, lo que gastas y lo que quieres ahorrar. Puedes usar un cuaderno, una hoja de cálculo o la plantilla de este módulo. Lo importante es revisarlo cada mes y ajustarlo cuando cambien tus ingresos o tus gastos.`,
        },
        {
          tipo: 'VIDEO',
          titulo: 'Domina tus finanzas: cómo armar tu presupuesto',
          minutos: 8,
          url: 'https://www.youtube.com/watch?v=MZcJq8wo6QY',
          transcripcion: `Dolores Muñoz, contadora general de la Cooperativa Padre Julián Lorente, explica cómo planificar tus finanzas con un presupuesto.

## Beneficios de un presupuesto
- Entender la importancia del dinero que recibes.
- Llevar el control de tus gastos.

## Los pasos
- Primer paso, el objetivo: define qué quieres lograr con tu dinero.
- Segundo paso, establecer un plazo: fija en cuánto tiempo quieres cumplir tu objetivo para poder medir tu avance.
- Tercer paso, tus ingresos: identifica cuáles son todos los ingresos con los que cuentas.

## Directrices para tu presupuesto
Planifica respondiendo tres preguntas: ¿cómo nos organizamos?, ¿cómo lo dirigimos? y ¿cómo lo controlamos?

## Objetivos en común
En familia, pónganse de acuerdo en qué quieren lograr, por ejemplo ahorrar para la educación universitaria de los hijos.

## Revisión de gastos
Revisa tus gastos con frecuencia para saber cómo controlarlos y ajustar tu presupuesto a tiempo.`,
        },
        {
          tipo: 'TEXTO',
          titulo: 'Tu ingreso real en Ecuador',
          minutos: 8,
          contenido: `Para tu presupuesto usa el dinero que realmente recibes, no el sueldo que figura en el contrato.

## Sueldo neto
Si trabajas en relación de dependencia en el sector privado, cada mes se descuenta tu aporte personal al IESS: el 9,45 % de tu sueldo. Con el salario básico unificado de 2026, USD 482, el aporte es de USD 45,55 y recibes USD 436,45. Revisa tu rol de pagos: también pueden descontarse anticipos, préstamos quirografarios o hipotecarios del IESS y otros valores.

## Ingresos que llegan en fechas fijas
- Décimo tercer sueldo: equivale a la doceava parte de todo lo que ganaste en el año y se paga hasta el 24 de diciembre. Puedes pedir que te lo paguen mes a mes.
- Décimo cuarto sueldo: equivale a un salario básico unificado. En la Costa y Galápagos se paga hasta el 15 de marzo; en la Sierra y la Amazonía, hasta el 15 de agosto. También puede mensualizarse.
- Fondos de reserva: desde el segundo año con el mismo empleador recibes el 8,33 % de tu sueldo. Puedes cobrarlos cada mes o dejar que se acumulen en el IESS.

## Consejo
Si cobras los décimos de una sola vez, decide desde ahora en qué los usarás: una parte para ahorro, otra para gastos de temporada como útiles escolares o fiestas de fin de año. Así no se te van sin darte cuenta.

Si trabajas por cuenta propia, calcula el promedio de lo que ganaste en los últimos tres a seis meses y usa ese valor como base, separando primero lo que corresponde a tu negocio.`,
        },
        {
          tipo: 'TEXTO',
          titulo: 'Gastos fijos y gastos variables',
          minutos: 6,
          contenido: `Para controlar tus gastos, primero clasifícalos.

## Gastos fijos
Se repiten cada mes y casi siempre por el mismo valor: arriendo, cuotas de créditos, plan de celular, internet, pensión escolar o transporte al trabajo.

## Gastos variables
Cambian de un mes a otro: alimentación, luz y agua, salidas, ropa, regalos o reparaciones.

## Ejercicio
Durante una semana anota cada gasto, por pequeño que sea, con la fecha y el motivo. Al final suma por categoría. Muchas personas descubren que gastan más en comidas fuera de casa o en recargas de lo que creían.`,
        },
        {
          tipo: 'PDF',
          titulo: 'Plantilla: presupuesto mensual y registro de gastos',
          minutos: 6,
          url: '/recursos/plantilla-presupuesto-mensual.pdf',
        },
      ],
      preguntas: [
        unica(
          'Ganas el salario básico de USD 482 y estás afiliado al IESS en relación de dependencia. ¿Qué valor usas para tu presupuesto?',
          ['USD 482, el sueldo completo', 'Lo que queda después del aporte personal del 9,45 %: unos USD 436', 'Solo el valor de los décimos'],
          1,
          'Ingreso real',
          'El presupuesto se hace con el sueldo neto: el aporte personal al IESS se descuenta antes de que recibas el dinero.',
        ),
        vf('El décimo cuarto sueldo se paga hasta el 15 de agosto en la Sierra y la Amazonía.', true, 'Décimos y fondos de reserva', 'En la Sierra y la Amazonía se paga hasta el 15 de agosto; en la Costa y Galápagos, hasta el 15 de marzo.'),
        multiple(
          '¿Cuáles de estos son gastos fijos?',
          ['Arriendo', 'Cuota de un crédito', 'Salida a comer el fin de semana', 'Plan de celular'],
          [0, 1, 3],
          'Gastos fijos y variables',
          'Los gastos fijos se repiten cada mes por un valor parecido. Las salidas cambian de un mes a otro: son variables.',
        ),
      ],
    },
    {
      titulo: 'La regla 50-30-20 y los gastos hormiga',
      descripcion: 'Reparte tu ingreso con una regla fácil de recordar y recupera el dinero que se escapa en gastos pequeños.',
      lecciones: [
        {
          tipo: 'TEXTO',
          titulo: 'La regla 50-30-20 paso a paso',
          minutos: 7,
          contenido: `La regla 50-30-20 reparte tu ingreso neto en tres partes:

- 50 % para necesidades: vivienda, alimentación, servicios básicos, transporte, salud y educación.
- 30 % para gustos: salidas, entretenimiento, ropa que no es indispensable, suscripciones.
- 20 % para ahorro o para pagar deudas más rápido.

## Un ejemplo con el salario básico
Con un ingreso neto de USD 436,45, la regla sugiere unos USD 218 para necesidades, USD 131 para gustos y USD 87 para ahorro.

## Ajústala a tu realidad
Si tus necesidades pasan del 50 %, no te desanimes: empieza con lo que puedas, aunque sea el 5 % o el 10 % para ahorro, y recorta primero en la parte de gustos. Lo importante es que el ahorro sea un hábito de cada mes, no lo que sobra.

## Págate primero
Apenas recibes tu ingreso, separa el monto de ahorro y llévalo a tu cuenta de ahorros. Si esperas a fin de mes, casi nunca sobra.`,
        },
        {
          tipo: 'TEXTO',
          titulo: 'Gastos hormiga: el dinero que no ves',
          minutos: 6,
          contenido: `Los gastos hormiga son consumos pequeños y frecuentes que parecen no importar: un café para llevar, un snack en la tienda, recargas pequeñas, envíos a domicilio o comisiones por retiros.

## Haz la cuenta
USD 1,50 al día suman USD 45 en un mes de 30 días y USD 547,50 en un año. Con ese valor podrías empezar tu fondo de emergencia.

## Cómo reducirlos
- Anota durante 7 días todo lo que gastas, incluso las monedas.
- Elige uno o dos gastos hormiga para reducir, no todos a la vez.
- Lleva tu propio café o refrigerio desde casa algunos días.
- Pasa el dinero que ahorras a tu cuenta de ahorros cada semana para que no se diluya.

No se trata de no darte gustos, sino de decidir en qué los gastas.`,
        },
      ],
      preguntas: [
        unica('Tu ingreso neto es USD 600. Según la regla 50-30-20, ¿cuánto destinas al ahorro?', ['USD 60', 'USD 120', 'USD 180'], 1, 'Regla 50-30-20', 'El 20 % de USD 600 es USD 120.'),
        unica('Si gastas USD 1,50 diarios en un snack, ¿cuánto suma en un mes de 30 días?', ['USD 15', 'USD 45', 'USD 150'], 1, 'Gastos hormiga', 'USD 1,50 × 30 días = USD 45 al mes.'),
        multiple(
          '¿Cuáles van en el 50 % destinado a necesidades?',
          ['Alimentación', 'Arriendo o vivienda', 'Suscripción a plataformas de video', 'Transporte al trabajo'],
          [0, 1, 3],
          'Necesidades y gustos',
          'Las suscripciones de entretenimiento son gustos; las otras tres son necesidades.',
        ),
      ],
    },
    {
      titulo: 'Ahorro, imprevistos y deudas',
      descripcion: 'Arma tu fondo de emergencia, define cuánto puedes pagar en cuotas y conoce quién protege tus ahorros.',
      lecciones: [
        {
          tipo: 'TEXTO',
          titulo: 'Tu fondo de emergencia',
          minutos: 6,
          contenido: `Un fondo de emergencia es dinero reservado solo para imprevistos: una enfermedad, una reparación urgente o quedarte sin trabajo por un tiempo.

## ¿Cuánto necesitas?
La meta habitual es cubrir de 3 a 6 meses de tus gastos esenciales. Si tus gastos esenciales son USD 400 al mes, tu meta está entre USD 1.200 y USD 2.400.

## Cómo construirlo
- Empieza con una meta pequeña, por ejemplo un mes de gastos.
- Ahorra un monto fijo cada vez que recibes tu ingreso.
- Guárdalo en una cuenta de ahorros o en un plan de ahorro programado, separado del dinero del día a día.
- Úsalo solo para emergencias y, si lo usas, vuelve a llenarlo.

Pregunta en tu agencia por las opciones de ahorro programado de la Cooperativa.`,
        },
        {
          tipo: 'TEXTO',
          titulo: 'Deudas: cuánto puedes pagar',
          minutos: 6,
          contenido: `Un crédito bien usado te ayuda a crecer; uno mal planificado se come tu presupuesto.

## Tu capacidad de pago
Una referencia prudente es que todas tus cuotas juntas no superen el 30 % de tu ingreso neto mensual. Si recibes USD 800, procura que tus cuotas no pasen de USD 240.

## Antes de pedir un crédito
- Compara la tasa efectiva anual: muestra el costo real del crédito.
- Revisa el plazo y la cuota que vas a pagar, no solo el monto que recibes.
- Lee la tabla de amortización antes de firmar.

## Tu historial crediticio
Tus pagos quedan registrados en los burós de información crediticia. Pagar a tiempo mejora tu historial; los atrasos lo afectan y pueden encarecer o negar créditos futuros.`,
        },
        {
          tipo: 'TEXTO',
          titulo: 'Quién cuida tus ahorros',
          minutos: 4,
          contenido: `En Ecuador, las cooperativas de ahorro y crédito son controladas por la Superintendencia de Economía Popular y Solidaria (SEPS), que vigila que funcionen de forma segura.

Además, la Corporación del Seguro de Depósitos (COSEDE) administra el seguro de depósitos: si una entidad cerrara, tus ahorros están protegidos hasta el monto que corresponde según el segmento de la entidad. En bancos, mutualistas y cooperativas del segmento 1 la cobertura es de hasta USD 32.000 por depositante. Puedes consultar los montos vigentes en el sitio de la COSEDE.

Ahorrar en una entidad controlada es más seguro que guardar dinero en casa, donde puede perderse o gastarse con facilidad.`,
        },
        {
          tipo: 'VIDEO',
          titulo: 'Cómo funciona el seguro de depósitos',
          minutos: 2,
          url: 'https://www.youtube.com/watch?v=OJ5qAANpB80',
          transcripcion: `Video de la Cooperativa Padre Julián Lorente sobre el seguro de depósitos.

## Para qué existe
El seguro de depósitos protege los ahorros de las personas. Lo administra la Corporación del Seguro de Depósitos (COSEDE), una entidad pública creada para proteger los depósitos en bancos y cooperativas.

## Cuándo se paga
Si una superintendencia declara en liquidación forzosa a una entidad, la COSEDE paga el seguro a los depositantes mediante un cronograma de pagos.

## Cuánto cubre
La cobertura depende del segmento de la entidad y llega a todo el país. Para bancos, mutualistas y cooperativas del segmento 1 cubre hasta 32 mil dólares por depositante.

## Consulta tu cobertura
Revisa la cobertura de tu entidad financiera en www.cosede.gob.ec.`,
        },
        { tipo: 'ENLACE', titulo: 'Seguro de depósitos de la COSEDE', minutos: 3, url: 'https://www.cosede.gob.ec/' },
      ],
      preguntas: [
        unica(
          '¿Cuánto debería cubrir un fondo de emergencia?',
          ['Un mes de gastos', 'De 3 a 6 meses de gastos esenciales', 'Un año completo de sueldo'],
          1,
          'Fondo de emergencia',
          'La meta habitual es de 3 a 6 meses de gastos esenciales; puedes empezar con un mes.',
        ),
        vf('Las cooperativas de ahorro y crédito del Ecuador son controladas por la Superintendencia de Economía Popular y Solidaria (SEPS).', true, 'Protección de tus ahorros', 'La SEPS controla a las cooperativas de ahorro y crédito.'),
        unica(
          'Recibes USD 800 netos al mes. Según la referencia prudente del 30 %, ¿cuánto podrías destinar como máximo a cuotas?',
          ['USD 240', 'USD 400', 'USD 560'],
          0,
          'Capacidad de pago',
          'El 30 % de USD 800 es USD 240.',
        ),
      ],
    },
  ],
  final: [
    unica('¿Qué es un presupuesto?', ['Un plan de cómo usarás tu dinero cada mes', 'Una lista de compras del supermercado', 'Un tipo de crédito'], 0, 'Qué es un presupuesto'),
    vf('El décimo tercer sueldo se paga hasta el 24 de diciembre.', true, 'Décimos y fondos de reserva'),
    unica('Con USD 500 netos y la regla 50-30-20, ¿cuánto va a necesidades?', ['USD 150', 'USD 250', 'USD 100'], 1, 'Regla 50-30-20'),
    multiple('¿Cuáles son gastos hormiga?', ['Café diario para llevar', 'Recargas pequeñas y frecuentes', 'Pago del arriendo', 'Snacks en la tienda'], [0, 1, 3], 'Gastos hormiga'),
    unica('Tus gastos superan tus ingresos. ¿Qué haces primero?', ['Pido otro crédito', 'Recorto gastos de la parte de gustos', 'Dejo de pagar los servicios básicos'], 1, 'Ajustar el presupuesto'),
    unica('Tus gastos esenciales son USD 400 al mes. ¿Cuál es una meta razonable para tu fondo de emergencia?', ['USD 400', 'Entre USD 1.200 y USD 2.400', 'USD 10.000'], 1, 'Fondo de emergencia'),
    vf('Atrasarte en las cuotas no afecta tu historial crediticio.', false, 'Deudas e historial crediticio'),
    unica('¿Qué significa «págate primero»?', ['Separar tu ahorro apenas recibes tu ingreso', 'Ahorrar lo que sobre a fin de mes', 'Pagar primero tus gustos'], 0, 'Hábito de ahorro'),
    { tipo: 'ABIERTA', enunciado: '¿Qué meta de ahorro te propones para los próximos 3 meses?', opciones: [], correctas: [], tema: 'Tu plan', explicacion: '' },
  ],
};

/* ---------- Capacitación «Criterios de economía circular» ---------- */
// Base legal: Ley Orgánica de Economía Circular Inclusiva (RO 4.º Supl. 488, 6-VII-2021) y su Reglamento
// (Decreto Ejecutivo 844, RO 3.er Supl. 379, 22-VIII-2023). Cifras del INEC.
export const CAPACITACION_ECONOMIA_CIRCULAR = {
  titulo: 'Criterios de economía circular',
  descripcion:
    'Entiende qué es la economía circular, qué dice la Ley Orgánica de Economía Circular Inclusiva del Ecuador y cómo aplicarla en tu casa, en tu bolsillo y en tu negocio: separar, reparar, reutilizar y emprender.',
  tema: 'Economía circular',
  nivel: 'Básico',
  duracionMin: 80, // 64 min de lecciones más las evaluaciones
  puntajeMinimo: 70,
  portada: '/portadas/criterios-economia-circular.svg',
  aprendizajes: [
    'Diferenciar la economía lineal de la economía circular',
    'Conocer los puntos clave de la Ley Orgánica de Economía Circular Inclusiva',
    'Aplicar la jerarquía de manejo de residuos en tu día a día',
    'Separar en la fuente los residuos de tu hogar',
    'Valorar el trabajo de los recicladores de base',
    'Ahorrar reparando y reutilizando, e identificar ideas de negocio circular',
  ],
  requisitos: ['No necesitas conocimientos previos', 'Ten a mano una funda o recipiente para practicar la separación en casa'],
  modulos: [
    {
      titulo: 'De lo lineal a lo circular',
      descripcion: 'Por qué el modelo de usar y tirar ya no alcanza y qué propone la economía circular.',
      lecciones: [
        {
          tipo: 'TEXTO',
          titulo: 'Usar, tirar… o volver a usar',
          minutos: 6,
          contenido: `La mayor parte de lo que consumimos sigue un camino en línea recta: se extraen recursos, se fabrica un producto, se usa y se tira. A eso se le llama economía lineal.

## ¿Qué es la economía circular?
La Ley Orgánica de Economía Circular Inclusiva la define como un modelo que plantea la regeneración y restauración de ecosistemas a través de un cambio estratégico de producción y consumo que tienda a evitar la generación de residuos desde el diseño.

Dicho de forma sencilla: en lugar de tirar, los productos y materiales se mantienen en uso el mayor tiempo posible, y lo que ya no sirve vuelve a la naturaleza o a la producción como materia prima.

## Sus tres ideas principales
- Eliminar los residuos y la contaminación desde el diseño del producto.
- Mantener productos y materiales en circulación: reparar, reutilizar, remanufacturar y reciclar.
- Regenerar la naturaleza, por ejemplo devolviendo los residuos orgánicos al suelo como abono.

## ¿Y lo «inclusiva»?
En el Ecuador la ley suma un componente social: la transición debe incluir a los recicladores de base y a la economía popular y solidaria, como las cooperativas.`,
        },
        {
          tipo: 'VIDEO',
          titulo: 'Repensar el futuro: la economía circular en la práctica',
          minutos: 3,
          url: 'https://www.youtube.com/watch?v=F8bxgpWTHUI',
          transcripcion: `Video de la Fundación Ellen MacArthur, organización internacional dedicada a la economía circular. Personas de distintas empresas cuentan cómo la aplican.

Vivimos en un mundo con recursos finitos. Hemos desechado una cantidad enorme de electrónicos, plásticos, alimento, alfombras, ropas: es un desperdicio de materiales preciosos.

Si pudiéramos construir una economía que usara las cosas en lugar de agotarlas, podríamos construir un futuro que realmente pudiera funcionar a largo plazo.

Tú diseñas el producto de tal manera que se lo puede desmontar. Luego el consumidor termina de usarlo, puedes remanufacturarlo y redistribuirlo. Si lo haces correctamente, puedes reducir mucho sus costos de producción.

En lugar de desechar las ropas en vertederos, las empresas las pueden resignificar, reutilizar y obtener lucro de los residuos.

Nosotros extraemos recursos de la naturaleza y los traemos de vuelta en forma de nutrientes. Es más que nada un ciclo natural. Usamos 70 % menos agua que los métodos de agricultura convencional.

Nuestros empaques no son residuos: los podemos consumir. Rediseñamos productos cotidianos para que sean totalmente reciclables. Cultivamos lo más cercano posible a la naturaleza.

El grupo H&M estableció metas ambiciosas para usar materiales 100 % sostenibles. Hay mucha conversación sobre no comprar ropa, sino adoptar diferentes modelos donde se la puede alquilar. Desarrollamos auriculares modulares y los ofrecemos mediante suscripción.

En mi opinión, la economía circular es inevitable. No es una reparación, sino un rediseño de todo el sistema. Para mí, esta es la única manera de combatir el cambio climático, la polución y los residuos. Es un modelo de negocio que tiene sentido. Las empresas no pueden sobrevivir en el futuro sin una transición hacia una economía circular. Es un futuro apasionante.`,
        },
        {
          tipo: 'TEXTO',
          titulo: 'Los residuos en el Ecuador, en cifras',
          minutos: 5,
          contenido: `Conocer el tamaño del problema ayuda a entender por qué cada hogar cuenta.

## Lo que dicen los datos
- En 2024 se recolectó en el país un promedio de 14.193 toneladas diarias de residuos sólidos, según el INEC.
- El 77,1 % de esos residuos llegó a los sistemas de recolección sin separar.
- Según el INEC, 6 de cada 10 hogares clasifica o separa algún tipo de residuo, pero separar en casa no sirve de mucho si después todo se mezcla en una sola funda.

## Loja, un referente
Loja es una de las ciudades pioneras del país en clasificación de residuos en la fuente. Desde hace décadas sus hogares separan los residuos en dos recipientes: uno para lo que se descompone (orgánicos) y otro para lo que no se descompone (inorgánicos). Los orgánicos se transforman en abono y parte de los inorgánicos se recupera como material reciclable.

## Lo que está en tus manos
Cada residuo que separas bien puede volver a la producción como materia prima, genera trabajo para los recicladores y reduce lo que llega al relleno sanitario.`,
        },
      ],
      preguntas: [
        unica(
          '¿Qué describe mejor a la economía lineal?',
          ['Extraer, fabricar, usar y tirar', 'Reparar, reutilizar y reciclar', 'Producir solo con energía solar'],
          0,
          'Economía lineal y circular',
          'La economía lineal sigue un camino de una sola vía: extraer, fabricar, usar y tirar.',
        ),
        multiple(
          '¿Cuáles son ideas principales de la economía circular?',
          ['Eliminar residuos y contaminación desde el diseño', 'Mantener productos y materiales en uso', 'Regenerar la naturaleza', 'Comprar productos nuevos con más frecuencia'],
          [0, 1, 2],
          'Principios de la economía circular',
          'Diseñar sin residuos, mantener los materiales en uso y regenerar la naturaleza son sus tres ideas centrales.',
        ),
        vf(
          'Según el INEC, la mayor parte de los residuos que se recolectan en el Ecuador llega a la recolección sin separar.',
          true,
          'Residuos en el Ecuador',
          'El 77,1 % de los residuos recolectados llegó sin separar.',
        ),
      ],
    },
    {
      titulo: 'La ley de economía circular y tú',
      descripcion: 'Qué establece la Ley Orgánica de Economía Circular Inclusiva, qué te pide y qué derechos te da.',
      lecciones: [
        {
          tipo: 'TEXTO',
          titulo: 'La Ley Orgánica de Economía Circular Inclusiva',
          minutos: 7,
          contenido: `El Ecuador cuenta con una ley específica para pasar de una economía lineal a una economía circular inclusiva.

## Datos clave
- Se publicó en el Cuarto Suplemento del Registro Oficial n.º 488, del 6 de julio de 2021.
- Su Reglamento General se expidió mediante el Decreto Ejecutivo n.º 844, publicado el 22 de agosto de 2023.
- Se aplica en todo el territorio nacional y es de cumplimiento obligatorio y progresivo para el sector público, las personas naturales y jurídicas, las comunas, comunidades, pueblos y nacionalidades (art. 2).

## ¿Qué busca?
Implementar el ecodiseño, la producción y el consumo sostenibles, disminuir la generación de residuos y fomentar su gestión integral e inclusiva, como mecanismo de bienestar económico, creación de empleo y desarrollo sostenible (art. 1).

## Algunos de sus principios (art. 3)
- El que contamina paga: quien contamina debe incluir en sus costos las medidas para prevenir o reducir esa contaminación.
- De la cuna a la cuna: se considera todo el ciclo de vida del producto, para que sus materiales vuelvan a un nuevo ciclo de producción o se biodegraden.
- Ecodiseño: productos de larga vida útil, con materiales fáciles de recuperar.
- Inclusión: integrar de forma digna y rentable a los recicladores de base.
- Progresividad: las obligaciones se exigen de forma gradual.

## La economía popular y solidaria
La ley reconoce a las cooperativas y demás organizaciones de la economía popular y solidaria como actores de la transición (art. 4).`,
        },
        {
          tipo: 'TEXTO',
          titulo: 'La jerarquía: primero, no generar',
          minutos: 6,
          contenido: `La ley establece un orden de prioridad para manejar los residuos (art. 3, numeral 4). Reciclar es importante, pero no es lo primero.

## El orden que fija la ley
- Ecodiseño: pensar el producto para que dure y no genere residuos.
- Reutilizar: volver a usar lo que tienes.
- Reparar: arreglar antes de reemplazar.
- Restaurar: devolver a un objeto su estado original.
- Remanufacturar: usar productos o piezas desechadas para fabricar de nuevo.
- Reducir: consumir menos y mejor.
- Re-proponer: darle a un objeto un uso distinto.
- Reciclar y recuperar energía.
- Y, solo al final, la eliminación ambientalmente adecuada.

## En tu casa
- Antes de comprar, pregúntate si lo necesitas o si puedes repararlo o pedirlo prestado.
- Prefiere productos duraderos y con repuestos disponibles.
- Lleva tu propia funda o recipiente para tus compras.
- Lo que ya no te sirve puede servirle a alguien más: dónalo, véndelo o intercámbialo.`,
        },
        {
          tipo: 'TEXTO',
          titulo: 'Tus deberes y tus derechos',
          minutos: 6,
          contenido: `La economía circular es una responsabilidad compartida entre el Estado, las empresas y la ciudadanía.

## Lo que la ley te pide (art. 29)
- Separar en origen los residuos orgánicos e inorgánicos donde el municipio tenga recolección diferenciada.
- Almacenar tus residuos de forma adecuada para facilitar su recolección.
- Entregar los residuos de productos prioritarios al sistema de gestión que corresponda, según las ordenanzas de tu municipio.
- En edificios y conjuntos habitacionales, contar con recipientes para separar los residuos.

## Lo que la ley te reconoce (art. 31)
- La protección de tu salud y del ambiente en todas las etapas del consumo.
- Participar en los planes y proyectos de reciclaje de tu municipio.
- Recibir formación básica para manejar bien tus residuos.
- Contar con información sencilla para decidir qué compras y cómo lo usas.

## Productores y vendedores también responden
- Responsabilidad extendida del productor (art. 19): quien fabrica responde por su producto en todo su ciclo de vida, incluso cuando se convierte en residuo.
- Obsolescencia programada (art. 14): las políticas públicas apuntan a reemplazar de forma progresiva los productos diseñados para dañarse antes de tiempo.`,
        },
        {
          tipo: 'TEXTO',
          titulo: 'Recicladores de base: el primer eslabón',
          minutos: 4,
          contenido: `Los recicladores de base son las personas que, de forma directa y habitual, individual o colectiva, recuperan y recolectan residuos para clasificarlos y revalorizarlos (art. 5).

## Lo que establece la ley
- El Estado reconoce y valoriza el oficio de reciclador de base como parte de la gestión de residuos (art. 15).
- Los municipios deben fomentar su organización con asistencia jurídica y técnica, carnetización, registro y equipos de protección (art. 16).
- Se promueve el reciclaje inclusivo: aquel que integra a los recicladores de manera rentable, competitiva, digna y segura.

## Cómo puedes ayudar
- Entrega tus reciclables limpios y secos, separados de los residuos orgánicos y sanitarios.
- Si en tu barrio trabaja una recicladora o un reciclador, entrégale directamente cartón, papel, plástico, vidrio o metal.
- Trátales con respeto: su trabajo evita que toneladas de material terminen en el relleno sanitario.`,
        },
        {
          tipo: 'VIDEO',
          titulo: 'Aprende a reciclar con Juana, recicladora de base',
          minutos: 5,
          url: 'https://www.youtube.com/watch?v=kIBvWqA_s3g',
          transcripcion: `Video de WWF Ecuador sobre el trabajo de las recicladoras y los recicladores de base.

## Quiénes aparecen
Recicladoras y recicladores de base cuentan su experiencia mientras clasifican cartón, papel y plástico en su centro de acopio y recorren la ciudad con sus carretillas. Una de ellas recuerda que, en una reunión con una universidad, descubrieron que lo que hacían a diario era economía circular.

## Lo que muestra Juana
En su cocina, Juana enseña qué residuos del hogar se pueden recuperar y cómo prepararlos: envases plásticos, como las botellas de cloro; fundas y envolturas; latas; botellas de vidrio; cartón, papel y revistas.

## La entrega
Al final se ve cómo los reciclables separados en casa, en una funda aparte, llegan a manos de las recicladoras y los recicladores que los recogen en la calle.`,
        },
        { tipo: 'ENLACE', titulo: 'Texto completo de la Ley Orgánica de Economía Circular Inclusiva', minutos: 2, url: 'https://ecuadorcircular.org/wp-content/uploads/2024/01/Ley-Organica-Economia-Circular-Inclusiva-.pdf' },
      ],
      preguntas: [
        unica(
          'Según la jerarquía de manejo de residuos de la ley, ¿qué opción tiene prioridad?',
          ['Reciclar', 'Reutilizar y reparar', 'Eliminar en el relleno sanitario'],
          1,
          'Jerarquía de residuos',
          'La ley pone primero el ecodiseño, luego reutilizar y reparar; reciclar viene después y la eliminación al final.',
        ),
        vf(
          'La ley obliga a la ciudadanía a separar sus residuos orgánicos e inorgánicos donde el municipio tiene recolección diferenciada.',
          true,
          'Deberes de la ciudadanía',
          'El art. 29 establece la separación en origen donde existe recolección diferenciada.',
        ),
        unica(
          '¿Qué significa el principio «el que contamina paga»?',
          ['El Estado paga la limpieza de toda contaminación', 'Quien contamina incluye en sus costos las medidas para prevenirla o reducirla', 'Los consumidores pagan una multa por cada funda'],
          1,
          'Principios de la ley',
          'Quien realiza una actividad que contamina debe asumir en sus costos las medidas para prevenirla, evitarla o reducirla.',
        ),
      ],
    },
    {
      titulo: 'Circularidad en casa, en tu bolsillo y en tu negocio',
      descripcion: 'Separa bien en casa, ahorra reparando y reutilizando, y descubre oportunidades para emprender.',
      lecciones: [
        {
          tipo: 'TEXTO',
          titulo: 'Separar en casa, paso a paso',
          minutos: 5,
          contenido: `Separar en la fuente es seleccionar y guardar los residuos en el lugar donde se producen, para facilitar su aprovechamiento.

## En Loja: dos recipientes
- Recipiente verde: residuos que se descomponen, como cáscaras, restos de comida, hojas y residuos de jardín.
- Recipiente negro: residuos que no se descomponen, como plásticos, papel, cartón, vidrio y metales.

Saca cada recipiente en los días que corresponden a tu barrio. Consulta el horario vigente con el Municipio de Loja.

## Consejos para que sirva
- Entrega los reciclables limpios y secos: enjuaga los envases y aplasta las botellas y cajas para que ocupen menos espacio.
- No mezcles papel higiénico, pañales ni residuos sanitarios con los reciclables.
- Pilas, medicinas caducadas, aceites usados y aparatos electrónicos no van en la funda común: llévalos a los puntos de recolección que habilite tu municipio.
- Los restos de cocina pueden convertirse en abono con una compostera casera.`,
        },
        {
          tipo: 'VIDEO',
          titulo: 'Loja, ejemplo en el manejo de residuos sólidos',
          minutos: 3,
          url: 'https://www.youtube.com/watch?v=BDjDxQENapk',
          transcripcion: `Reportaje del Municipio de Loja sobre su sistema de manejo de residuos sólidos, que nació en la década de los 80 y es un ejemplo a nivel nacional e internacional.

## Lo que muestra el video
- La recolección diferenciada en la ciudad, con camiones recolectores y el personal de higiene municipal.
- La planta donde los trabajadores separan los materiales reciclables en bandas de clasificación.
- El tratamiento de los residuos orgánicos para convertirlos en abono.
- El mensaje de la campaña municipal: «En Loja la basura es materia prima».

## Quién habla
Carlos Espinosa, entonces director municipal de Higiene, explica cómo funciona el sistema y la importancia de que la ciudadanía clasifique sus residuos en casa.`,
        },
        {
          tipo: 'TEXTO',
          titulo: 'Reparar y reutilizar también es ahorrar',
          minutos: 6,
          contenido: `La economía circular no solo cuida el ambiente: también cuida tu presupuesto.

## Un ejemplo
Se daña tu licuadora. Comprar una nueva cuesta, por ejemplo, USD 60. Cambiarle el vaso o las cuchillas en un taller cuesta USD 15. Al repararla ahorras USD 45 y evitas un residuo electrónico.

## Ideas para tu hogar
- Repara ropa, calzado y electrodomésticos antes de reemplazarlos.
- Compra artículos de segunda mano en buen estado o intercámbialos con vecinos y familiares.
- Pide prestadas o alquila las herramientas que usas pocas veces.
- Prefiere productos duraderos, recargables o a granel.
- Planifica las compras de comida para no botar alimentos.

## Registra lo que ahorras
Anota cada mes cuánto dejaste de gastar gracias a reparar, reutilizar o comprar de segunda mano. Ese dinero puede ir directo a tu ahorro o a tu fondo de emergencia, como aprendiste en «Arma tu primer presupuesto».`,
        },
        {
          tipo: 'TEXTO',
          titulo: 'Emprender en circular y las finanzas verdes',
          minutos: 6,
          contenido: `La economía circular abre oportunidades de negocio, sobre todo para emprendimientos pequeños y asociativos.

## Ideas de negocio circular
- Talleres de reparación de ropa, calzado, electrodomésticos o celulares.
- Venta de productos de segunda mano o restaurados.
- Elaboración y venta de abono orgánico.
- Productos hechos con materiales recuperados.
- Servicios de alquiler de herramientas, ropa o equipos.

## Lo que prevé la ley
- Sello de economía circular (art. 47): un sistema de calificación para productores y proveedores que cumplan criterios como ecodiseño, reparación, reciclaje y sistemas asociativos y cooperativos. Puede vincularse con estímulos, acceso a crédito de la banca pública e incentivos municipales.
- Acceso a crédito (art. 50): la banca pública debe ofrecer productos con condiciones preferenciales para proyectos de economía circular inclusiva, con prioridad para la economía popular y solidaria.

## Las cooperativas y el ambiente
Las cooperativas de ahorro y crédito controladas por la Superintendencia de Economía Popular y Solidaria (SEPS) gestionan los riesgos ambientales y sociales de los créditos que otorgan. La Cooperativa Padre Julián Lorente publica en su página de Transparencia su Política de Administración de Riesgos Ambientales y Sociales y su Lista de Exclusión.

Si tienes una idea de negocio circular, acércate a tu agencia para conocer las opciones de crédito y acompañamiento.`,
        },
      ],
      preguntas: [
        unica(
          'En Loja, ¿en qué recipiente van las cáscaras y los restos de comida?',
          ['En el recipiente verde', 'En el recipiente negro', 'En cualquiera de los dos'],
          0,
          'Separación en la fuente',
          'El recipiente verde es para los residuos que se descomponen; el negro, para los que no se descomponen.',
        ),
        multiple(
          '¿Qué residuos NO deben ir en la funda común?',
          ['Pilas', 'Medicinas caducadas', 'Aceite de cocina usado', 'Cáscaras de fruta'],
          [0, 1, 2],
          'Residuos especiales',
          'Pilas, medicinas y aceites usados se llevan a los puntos de recolección que habilita el municipio.',
        ),
        unica(
          'Una licuadora nueva cuesta USD 60 y repararla cuesta USD 15. ¿Cuánto ahorras si la reparas?',
          ['USD 15', 'USD 45', 'USD 75'],
          1,
          'Ahorro circular',
          'USD 60 menos USD 15 da un ahorro de USD 45.',
        ),
      ],
    },
  ],
  final: [
    unica(
      '¿Cómo define la Ley Orgánica de Economía Circular Inclusiva a la economía circular?',
      [
        'Un modelo que busca evitar la generación de residuos desde el diseño y regenerar los ecosistemas',
        'Un programa municipal de recolección de basura',
        'Un impuesto a los productos de plástico',
      ],
      0,
      'Qué es la economía circular',
    ),
    vf('La Ley Orgánica de Economía Circular Inclusiva se publicó en el Registro Oficial en 2021.', true, 'La ley'),
    unica('Según la jerarquía de la ley, ¿qué va al final?', ['Reparar', 'Reciclar', 'La eliminación ambientalmente adecuada'], 2, 'Jerarquía de residuos'),
    multiple(
      '¿Cuáles son derechos que la ley reconoce a las personas como consumidoras?',
      ['Recibir formación básica para manejar sus residuos', 'Contar con información sencilla para decidir sus compras', 'Participar en los planes de reciclaje de su municipio', 'No separar sus residuos en ningún caso'],
      [0, 1, 2],
      'Derechos de la ciudadanía',
    ),
    unica(
      '¿Qué es la responsabilidad extendida del productor?',
      ['El consumidor responde por el producto toda su vida', 'Quien fabrica responde por su producto en todo su ciclo de vida, incluso como residuo', 'El municipio paga por los productos dañados'],
      1,
      'Responsabilidad del productor',
    ),
    vf('El Estado reconoce y valoriza el oficio de reciclador de base.', true, 'Recicladores de base'),
    unica(
      'Tienes un pantalón con el cierre dañado. ¿Qué opción es la más circular?',
      ['Botarlo y comprar otro', 'Cambiar el cierre en una sastrería', 'Guardarlo sin usar'],
      1,
      'Reparar y reutilizar',
    ),
    unica(
      '¿Para qué sirve separar los residuos en la fuente?',
      ['Para facilitar su aprovechamiento y que vuelvan como materia prima', 'Para que el camión pase menos días', 'No tiene ningún efecto'],
      0,
      'Separación en la fuente',
    ),
    { tipo: 'ABIERTA', enunciado: '¿Qué práctica circular vas a aplicar en tu hogar o negocio este mes?', opciones: [], correctas: [], tema: 'Tu compromiso', explicacion: '' },
  ],
};

/*
 * Crédito responsable. Los derechos citan el Código Orgánico Monetario y Financiero
 * (arts. 130 y 152 a 158.6, texto reformado por la ley publicada en el R. O. Supl. 1
 * del 11-II-2022) y la usura, el art. 309 del Código Orgánico Integral Penal.
 */
export const CAPACITACION_CREDITO = {
  titulo: 'Crédito responsable y tus derechos',
  descripcion:
    'Aprende a decidir cuándo te conviene un crédito, cuánto puedes pagar, cómo leer la tasa y la tabla de amortización, qué derechos te da la ley como usuario financiero y cómo salir de las deudas sin caer en el chulco.',
  tema: 'Crédito',
  nivel: 'Básico',
  duracionMin: 95, // 80 min de lecciones más las evaluaciones
  puntajeMinimo: 70,
  portada: '/portadas/credito-responsable.svg',
  aprendizajes: [
    'Decidir si un crédito te conviene y para qué usarlo',
    'Calcular tu capacidad de pago antes de endeudarte',
    'Comparar créditos por su tasa efectiva y sus costos',
    'Leer una tabla de amortización francesa y alemana',
    'Conocer tus derechos como usuario financiero y cómo reclamar',
    'Reconocer el chulco y armar un plan para salir de las deudas',
  ],
  requisitos: ['No necesitas conocimientos previos', 'Ten a mano tus ingresos y tus cuotas actuales para hacer tus cálculos'],
  modulos: [
    {
      titulo: 'Antes de pedir un crédito',
      descripcion: 'Para qué endeudarte, cuánto puedes pagar y cuánto te cuesta de verdad.',
      lecciones: [
        {
          tipo: 'TEXTO',
          titulo: '¿Necesito un crédito?',
          minutos: 6,
          contenido: `Un crédito es dinero que una entidad te presta hoy y que tú devuelves en cuotas, con intereses. Bien usado te ayuda a crecer; mal usado se come tu presupuesto durante meses o años.

## Cuándo suele tener sentido
- Para algo que genera ingresos, como capital de trabajo o una máquina para tu negocio.
- Para algo que construye patrimonio, como tu vivienda o un terreno.
- Para formarte, si los estudios mejoran tus ingresos futuros.

## Cuándo conviene pensarlo dos veces
- Para gastos del día a día o compras por impulso.
- Para pagar otra deuda sin un plan, porque solo cambias el problema de lugar.
- Cuando tus ingresos son inciertos y no tienes un fondo de emergencia.

## Cuatro preguntas antes de solicitarlo
- ¿Para qué lo necesito exactamente?
- ¿Cuánto necesito, sin redondear hacia arriba?
- ¿Puedo pagar la cuota sin dejar de cubrir lo básico?
- ¿Qué haría si mis ingresos bajan unos meses?`,
        },
        {
          tipo: 'VIDEO',
          titulo: 'Todo lo que necesitas saber sobre créditos',
          minutos: 7,
          url: 'https://www.youtube.com/watch?v=vGb5fZNAyrg',
          transcripcion: `Video de la Cooperativa Padre Julián Lorente. Habla Alex Orellana, jefe de crédito y cobranza de la cooperativa.

## Requisitos básicos
Para solicitar un crédito en nuestra cooperativa los requisitos básicos son: la copia de la cédula de ciudadanía del deudor y, cuando amerita, también del garante; la copia del pago de una planilla de servicio básico; y la justificación de ingresos.

## Tipos de crédito
Actualmente tenemos crédito de consumo y microcrédito. El consumo es para personas bajo relación de dependencia, que justifican sus ingresos con un rol de pagos o un justificativo de ingresos. El microcrédito está dedicado a los emprendedores: capital de trabajo, transportistas y, en general, todas las actividades de índole comercial.

## Si tu historial crediticio tiene problemas
Las personas con un historial negativo, lastimosamente, no son sujetas de crédito por su baja calificación en el sistema financiero. Para ellas la cooperativa creó una línea relacionada con el depósito a plazo fijo: el certificado de inversión queda como garantía y se presta hasta el 90 % de su valor. No son montos elevados; la idea es que, con pagos puntuales y en plazos cortos, la persona vaya mejorando su calificación en el buró de crédito.

## Tiempos de respuesta
El otorgamiento va desde un día hasta 48 horas, siempre que toda la documentación esté en manos de nuestros oficiales de crédito. Según el monto, la respuesta puede llegar en un par de horas; si la solicitud debe pasar por el análisis de nuestra área especializada, la llamada fábrica de crédito, puede tardar hasta 48 horas. Para otorgar un crédito nos basamos en la calificación del socio y en ese análisis.

## Consejos para tu primer crédito
Solicita montos pequeños y a plazos cortos: te ayudan a obtener una buena calificación y a construir un historial que las instituciones financieras revisan para conocer tu comportamiento de pago. Paga puntualmente tus cuotas y evita el sobreendeudamiento. Tu historial crediticio será tu carta de presentación al pedir un crédito en cualquier institución financiera.

## Educación financiera
La cooperativa capacita de forma constante a sus socios y llega también a los jóvenes de los colegios, que están a un paso de insertarse en la sociedad, para que aprendan a evitar el sobreendeudamiento. Nuestros oficiales de crédito te asesoran y apoyan tus emprendimientos en nuestras 24 oficinas a nivel nacional.`,
        },
        {
          tipo: 'TEXTO',
          titulo: 'Tu capacidad de pago',
          minutos: 7,
          contenido: `Tu capacidad de pago es cuánto puedes destinar cada mes a cuotas sin dejar de cubrir tus gastos básicos ni tu ahorro.

## Una referencia prudente
En esta capacitación usamos esta referencia: que todas tus cuotas juntas no superen el 30 % de tu ingreso neto mensual, es decir, lo que recibes después de descuentos. Muchas entidades aceptan porcentajes más altos, pero que te aprueben un crédito no significa que te convenga.

## Haz la cuenta
- Ingreso neto mensual: USD 900.
- El 30 % es USD 270: ese es tu techo para todas las cuotas.
- Si ya pagas USD 80 de otra cuota, te quedan USD 190 para una nueva.

## Antes de firmar, prueba tu presupuesto
Durante dos o tres meses aparta el valor de la cuota que vas a pagar. Si lo logras sin apuros, vas bien; si no, busca un monto menor o un plazo distinto.

## No olvides los imprevistos
Si comprometes todo tu margen en cuotas, cualquier gasto inesperado te lleva a atrasarte. Mantén tu fondo de emergencia aunque estés pagando un crédito.`,
        },
        {
          tipo: 'TEXTO',
          titulo: 'Lo que cuesta un crédito',
          minutos: 8,
          contenido: `El precio de un crédito no es solo la tasa que aparece en la publicidad. Para comparar, mira el costo completo.

## Tasa nominal y tasa efectiva
La tasa nominal es la tasa anual con la que se calculan los intereses de cada periodo. La tasa efectiva anual suma el efecto de pagar intereses cada mes y muestra el costo real en un año. Por ejemplo, una tasa nominal del 15 % anual con pagos mensuales equivale a una tasa efectiva cercana al 16,08 %. Compara siempre créditos por su tasa efectiva.

## Quién pone el techo
En el Ecuador, la Junta de Política y Regulación fija las tasas máximas que pueden cobrar las entidades financieras, según el tipo de crédito (art. 130 del Código Orgánico Monetario y Financiero). El Banco Central del Ecuador publica las tasas vigentes. Ese mismo artículo prohíbe el anatocismo, es decir, cobrar intereses sobre intereses.

## Otros costos que debes preguntar
- Seguros asociados al crédito, como el de desgravamen.
- Gastos de avalúo, notaría o registro, en créditos con hipoteca.
- Cualquier servicio adicional que te ofrezcan junto con el crédito.

La ley dice que los cargos por servicios solo pueden cobrarse si los aceptaste antes y de forma expresa (art. 154). Si no lo pediste, no tienes por qué pagarlo.`,
        },
        {
          tipo: 'TEXTO',
          titulo: 'La tabla de amortización: francés y alemán',
          minutos: 7,
          contenido: `La tabla de amortización muestra, cuota por cuota, cuánto pagas de capital, cuánto de intereses y cuánto te falta. Pídela y léela antes de firmar.

## Sistema francés: cuota fija
Pagas el mismo valor todos los meses. Al inicio, la mayor parte de la cuota son intereses; al final, casi todo es capital.

## Sistema alemán: capital fijo
Pagas siempre el mismo capital y los intereses se calculan sobre lo que debes. Por eso la primera cuota es la más alta y luego bajan cada mes.

## Un mismo crédito, dos tablas
Préstamo de USD 1.200 a 12 meses, con una tasa nominal del 15 % anual:
- Francés: 12 cuotas de USD 108,31. En total pagas USD 99,72 de intereses.
- Alemán: la primera cuota es de USD 115,00 y la última de USD 101,25. En total pagas USD 97,50 de intereses.

## ¿Cuál te conviene?
El alemán suele costar menos en intereses, pero exige cuotas más altas al inicio. El francés te da una cuota estable, más fácil de planificar. Elige la que tu presupuesto aguante desde el primer mes.`,
        },
      ],
      preguntas: [
        unica(
          'Tu ingreso neto es de USD 1.000 y no tienes otras deudas. Según la referencia del 30 %, ¿cuál es la cuota máxima prudente?',
          ['USD 300', 'USD 500', 'USD 1.000'],
          0,
          'Capacidad de pago',
          'El 30 % de USD 1.000 es USD 300; ese es el techo para la suma de todas tus cuotas.',
        ),
        unica(
          '¿Qué tasa te sirve para comparar el costo real de dos créditos?',
          ['La tasa efectiva anual', 'La tasa nominal', 'La tasa de los depósitos'],
          0,
          'Costo del crédito',
          'La tasa efectiva anual incluye el efecto de pagar intereses en cada periodo y muestra el costo real.',
        ),
        vf(
          'En el sistema alemán la primera cuota es la más alta y las siguientes van bajando.',
          true,
          'Tabla de amortización',
          'Se paga el mismo capital cada mes y los intereses se calculan sobre un saldo que baja.',
        ),
      ],
    },
    {
      titulo: 'Tus derechos como usuario financiero',
      descripcion: 'Qué te garantiza la ley, qué cobros puedes rechazar y cómo presentar un reclamo.',
      lecciones: [
        {
          tipo: 'TEXTO',
          titulo: 'Lo que dice la ley',
          minutos: 6,
          contenido: `El Código Orgánico Monetario y Financiero reconoce derechos a todas las personas que usan bancos, cooperativas y mutualistas. Sus artículos 152 a 158 fueron reforzados en 2022.

## Tus derechos principales
- Recibir servicios de calidad e información precisa y no engañosa sobre lo que contratas (art. 152).
- Elegir con libertad productos y servicios, comparando precios, tarifas y costos, sin que te presionen ni te induzcan (art. 152).
- Que tu información y tus reportes crediticios sean exactos y estén actualizados (art. 152).
- Que tu información personal se proteja y se guarde con confidencialidad (art. 155).

## Nadie te los puede quitar
Estos derechos son irrenunciables: si un contrato dice lo contrario, esa cláusula no produce efecto (art. 152.1). Y si hay dudas sobre cómo aplicar una norma, la entidad debe resolver a favor de los derechos del usuario (art. 152.2).

## Pide los documentos
Tienes derecho a recibir la información y los documentos de tu contrato, y las entidades deben publicar en su página web los modelos de contrato que usan (art. 155.1).`,
        },
        {
          tipo: 'TEXTO',
          titulo: 'Cobros que no aceptaste',
          minutos: 6,
          contenido: `¿Te apareció en el estado de cuenta un cobro por un seguro o un servicio que nunca pediste? La ley te protege.

## Solo con tu aceptación previa
Los cargos por servicios financieros y no financieros solo pueden cobrarse si los aceptaste antes y de forma expresa (art. 154). Si hay un reclamo, es la entidad la que debe probar que tú lo aceptaste (art. 158.2).

## Te deben avisar cada cobro
Cada vez que te hagan un cargo, la entidad debe notificarte por los medios de contacto que registraste, con un mensaje claro, sin siglas ni palabras cortadas, y con un canal fácil para suspenderlo o reportar que no lo autorizaste (art. 158.4).

## Devolución aunque no reclames
Si la entidad no tiene el respaldo de tu autorización, debe devolverte lo cobrado más intereses, por su cuenta, en un máximo de 30 días (art. 158.3).

## Qué hacer
- Revisa cada mes tu estado de cuenta.
- Si ves un cobro que no reconoces, repórtalo por el canal que aparece en la notificación.
- Guarda los mensajes y comprobantes.`,
        },
        {
          tipo: 'TEXTO',
          titulo: 'Tu historial crediticio',
          minutos: 5,
          contenido: `Cada vez que pagas, o te atrasas, ese comportamiento queda registrado. Las entidades lo revisan para decidir si te prestan y en qué condiciones.

## Pagar a tiempo es tu mejor carta
Un historial con pagos puntuales te abre la puerta a montos mayores y mejores condiciones. Los atrasos, aunque sean de pocos días, lo afectan.

## Revísalo gratis
La Superintendencia de Bancos entrega de forma gratuita tu reporte del Registro de Datos Crediticios. También existen burós de información crediticia autorizados. Desconfía de quien te ofrezca «limpiar» tu historial a cambio de dinero.

## Si hay un error
Tienes derecho a acceder a tus datos crediticios y a exigir que se corrijan sin costo cuando la información sea inexacta o errónea (art. 155.1, numeral 3). Pide la corrección a la entidad que reportó el dato.`,
        },
        {
          tipo: 'TEXTO',
          titulo: 'Cómo presentar un reclamo',
          minutos: 6,
          contenido: `Si sientes que no respetaron tus derechos, tienes un camino claro para reclamar.

## Paso 1: en la propia entidad
Presenta tu reclamo en cualquier agencia o por los canales de la entidad. Deben responderte, a favor o en contra, en un máximo de 15 días; si el caso viene de una transacción internacional, en un máximo de 40 días (art. 158.1).

## Paso 2: el defensor del cliente
Cada entidad tiene un defensor del cliente, independiente de sus accionistas y administradores, cuya función es proteger tus derechos. Sus datos de contacto deben constar en tus estados de cuenta (art. 158).

## Paso 3: la superintendencia
Si no estás de acuerdo con la respuesta, tienes 60 días para acudir a la superintendencia respectiva (art. 158.1). Las cooperativas de ahorro y crédito están bajo el control de la Superintendencia de Economía Popular y Solidaria; los bancos, de la Superintendencia de Bancos.

## Consejos
- Presenta el reclamo por escrito y guarda una copia con la fecha de recepción.
- Explica qué pasó, cuándo y qué solicitas.
- Adjunta estados de cuenta, mensajes o comprobantes.`,
        },
        {
          tipo: 'ENLACE',
          titulo: 'Código Orgánico Monetario y Financiero (Superintendencia de Bancos)',
          minutos: 2,
          url: 'https://www.superbancos.gob.ec/bancos/wp-content/uploads/downloads/2020/12/codigo_organico_monetario_financiero2.pdf',
        },
      ],
      preguntas: [
        vf(
          'Si firmaste un contrato donde renuncias a tus derechos como usuario financiero, esa cláusula no tiene efecto.',
          true,
          'Tus derechos',
          'El art. 152.1 dice que estos derechos son irrenunciables y que toda estipulación en contrario no produce efecto.',
        ),
        unica(
          '¿En cuántos días debe responder la entidad un reclamo originado en el país?',
          ['En un máximo de 15 días', 'En un máximo de 90 días', 'No tiene un plazo'],
          0,
          'Reclamos',
          'El art. 158.1 fija un máximo de 15 días; 40 días si el reclamo es por transacciones internacionales.',
        ),
        multiple(
          '¿Qué puedes exigir si aparece un cobro por un servicio que nunca aceptaste?',
          ['Que la entidad pruebe que lo aceptaste', 'Que suspendan el cobro', 'Que te devuelvan lo cobrado', 'Pagarlo sin reclamar'],
          [0, 1, 2],
          'Cobros no autorizados',
          'Los cargos requieren tu aceptación previa y expresa; sin ese respaldo, deben suspenderse y devolverse.',
        ),
      ],
    },
    {
      titulo: 'Deudas sanas y señales de alerta',
      descripcion: 'Cómo reconocer el chulco, qué cobranza no es aceptable y cómo salir de las deudas.',
      lecciones: [
        {
          tipo: 'TEXTO',
          titulo: 'El chulco: un préstamo que sale carísimo',
          minutos: 6,
          contenido: `El chulco, o usura, es prestar dinero cobrando intereses por encima de lo que permite la ley. Suele ofrecerse como «plata rápida, sin papeles», pero los intereses diarios o semanales vuelven la deuda impagable.

## Es un delito
El art. 309 del Código Orgánico Integral Penal sanciona con prisión de cinco a siete años a quien preste dinero y fije un interés mayor al permitido por la ley.

## Señales de alerta
- Te prestan sin contrato ni tabla de amortización.
- Te cobran intereses por día o por semana.
- Te piden dejar tu cédula, escrituras o letras de cambio firmadas en blanco.
- Te amenazan a ti o a tu familia cuando te atrasas.

## Si ya caíste
No estás solo: busca asesoría, guarda pruebas de los pagos y los mensajes, y denuncia en la Fiscalía. Acércate a la cooperativa para conocer las opciones de crédito formal, con contrato y una tasa dentro de la ley.`,
        },
        {
          tipo: 'TEXTO',
          titulo: 'Cobranza con respeto',
          minutos: 5,
          contenido: `Si te atrasas, la entidad puede cobrarte, pero no de cualquier manera.

## Lo que la ley protege
Puedes pedir protección cuando una entidad usa métodos de cobranza, judicial o extrajudicial, que atentan contra tu privacidad, tu dignidad personal y familiar, tu honra o tu buena reputación (art. 155.1, numeral 4).

## Tampoco pueden cambiarte las reglas
Las modificaciones unilaterales de las condiciones de tu contrato son otro caso en el que puedes exigir protección (art. 155.1, numeral 5).

## Y cuando terminas de pagar
Pide el documento que certifica que cancelaste tu deuda. Tienes derecho a obtener los documentos de la obligación pagada (art. 155.1, numeral 8).

## Tu parte
La mejor defensa es no esperar a que te llamen: si sabes que te vas a atrasar, comunícate antes con la entidad.`,
        },
        {
          tipo: 'TEXTO',
          titulo: 'Si ya estás endeudado: un plan de salida',
          minutos: 9,
          contenido: `Salir de las deudas toma tiempo, pero se logra con un plan y constancia.

## 1. Haz la lista completa
Anota cada deuda con el saldo, la cuota, la tasa y la fecha de pago. Incluye tarjetas, casas comerciales y préstamos de familiares.

## 2. Frena las deudas nuevas
Mientras pagas, no saques créditos nuevos para consumo. Si usas tarjeta, paga más que el mínimo: pagando solo el mínimo la deuda dura mucho más y pagas más intereses.

## 3. Elige un método
- Avalancha: pagas el mínimo en todas y lo extra va a la deuda con la tasa más alta. Ahorras más en intereses.
- Bola de nieve: lo extra va a la deuda más pequeña. Cancelas deudas antes y eso te motiva a seguir.

## 4. Conversa con tu entidad
Si la cuota ya no te alcanza, acércate antes de atrasarte y pregunta por opciones como ampliar el plazo o reorganizar la deuda. Pide siempre la nueva tabla de amortización por escrito.

## 5. Celebra cada deuda cancelada
Cuando termines una, suma esa cuota a la siguiente deuda de tu lista. Al final, sigue apartando ese valor, pero para tu ahorro.`,
        },
      ],
      preguntas: [
        unica(
          '¿Cuál de estas es una señal de chulco?',
          ['Te piden firmar letras de cambio en blanco y cobran interés diario', 'Te entregan contrato y tabla de amortización', 'Te informan la tasa efectiva anual'],
          0,
          'Chulco',
          'El préstamo informal sin contrato, con intereses diarios y garantías en blanco es típico de la usura.',
        ),
        unica(
          'En el método avalancha, ¿a qué deuda va el dinero extra?',
          ['A la de tasa más alta', 'A la de saldo más pequeño', 'A la más reciente'],
          0,
          'Plan de salida',
          'La avalancha ataca primero la deuda más cara, por eso ahorras más en intereses.',
        ),
        vf(
          'Una entidad puede usar métodos de cobranza que afecten tu dignidad o tu reputación si te atrasaste.',
          false,
          'Cobranza',
          'El art. 155.1 te protege frente a métodos de cobranza que atenten contra tu privacidad, dignidad u honra.',
        ),
      ],
    },
  ],
  final: [
    unica(
      'Ganas USD 800 netos y ya pagas USD 100 de una cuota. Con la referencia del 30 %, ¿cuánto te queda para una cuota nueva?',
      ['USD 140', 'USD 240', 'USD 340'],
      0,
      'Capacidad de pago',
    ),
    unica(
      '¿Para qué tiene más sentido pedir un crédito?',
      ['Para comprar una máquina que hará crecer tu negocio', 'Para pagar los gastos de una fiesta', 'Para cubrir el supermercado de cada mes'],
      0,
      'Uso del crédito',
    ),
    unica(
      '¿Qué indica la tasa efectiva anual?',
      ['El costo real del crédito en un año', 'La cuota mensual', 'El monto que te prestan'],
      0,
      'Costo del crédito',
    ),
    vf('En el sistema francés pagas la misma cuota todos los meses.', true, 'Tabla de amortización'),
    vf('El Código Orgánico Monetario y Financiero prohíbe cobrar intereses sobre intereses.', true, 'Costo del crédito'),
    multiple(
      '¿Cuáles son derechos que te reconoce la ley como usuario financiero?',
      ['Recibir información precisa y no engañosa', 'Que tus reportes crediticios sean exactos', 'Elegir productos sin presiones', 'Que te cobren servicios que no pediste'],
      [0, 1, 2],
      'Tus derechos',
    ),
    unica(
      'No estás de acuerdo con la respuesta de tu cooperativa a un reclamo. ¿A dónde puedes acudir?',
      ['A la Superintendencia de Economía Popular y Solidaria', 'A ningún lugar', 'Solo a otra cooperativa'],
      0,
      'Reclamos',
    ),
    unica(
      '¿Qué sanción prevé el Código Orgánico Integral Penal para la usura?',
      ['Prisión de cinco a siete años', 'Solo una multa pequeña', 'No es delito'],
      0,
      'Chulco',
    ),
    { tipo: 'ABIERTA', enunciado: '¿Qué decisión vas a tomar sobre tus deudas o tu próximo crédito después de esta capacitación?', opciones: [], correctas: [], tema: 'Tu plan', explicacion: '' },
  ],
};

/* ---------- Talleres de partida (HU-041) ---------- */
export const TALLERES_INICIALES = [
  {
    titulo: 'Economía circular: ahorra reutilizando',
    descripcion: 'Ideas prácticas para reducir los gastos del hogar reparando, reutilizando y reciclando. Incluye un ejercicio de presupuesto familiar.',
    modalidad: 'PRESENCIAL',
    lugar: 'Agencia Matriz · Mercadillo 162-18 y Olmedo, Loja',
    enlace: null,
    dias: 6,
    hora: '17:00',
    duracionMin: 90,
    cupos: 25,
    facilitador: 'Equipo de Educación Financiera de la Cooperativa',
    portada: '/portadas/economia-circular.svg',
    agenda: ['Qué es la economía circular en el hogar', 'Reparar antes de comprar: casos reales', 'Ejercicio: cuánto ahorras en un mes', 'Compromisos y preguntas'],
  },
  {
    titulo: 'Tu primer crédito sin sorpresas',
    descripcion: 'Aprende a comparar ofertas de crédito, leer una tabla de amortización y calcular cuánto puedes pagar cada mes sin poner en riesgo tu presupuesto.',
    modalidad: 'VIRTUAL',
    lugar: 'En línea por Zoom',
    enlace: 'https://us06web.zoom.us/j/84512367890',
    dias: 10,
    hora: '19:00',
    duracionMin: 75,
    cupos: 100,
    facilitador: 'Equipo de Educación Financiera de la Cooperativa',
    portada: '/portadas/primer-credito.svg',
    agenda: ['Tasa nominal y tasa efectiva anual', 'Cómo leer la tabla de amortización', 'Tu capacidad de pago', 'Preguntas en vivo'],
  },
  {
    titulo: 'Emprende con números claros',
    descripcion: 'Para quienes tienen o quieren empezar un negocio: separa el dinero del negocio del personal, calcula tus costos y fija un precio de venta que deje ganancia.',
    modalidad: 'PRESENCIAL',
    lugar: 'Agencia Centro · 18 de Noviembre y José Antonio Eguiguren, Loja',
    enlace: null,
    dias: 15,
    hora: '09:30',
    duracionMin: 120,
    cupos: 30,
    facilitador: 'Equipo de Educación Financiera de la Cooperativa',
    portada: '/portadas/emprende.svg',
    agenda: ['Dinero del negocio y dinero personal', 'Costos fijos y variables de tu negocio', 'Cómo fijar el precio de venta', 'Ejercicio práctico con tu propio producto'],
  },
];

/** Juegos de partida (Sprint 5): uno de cada tipo, publicados. */
export const JUEGOS_INICIALES = [
  {
    tipo: 'CLASIFICA',
    titulo: '¿Necesidad o deseo?',
    descripcion: 'Arrastra cada gasto a su canasta. Distinguir lo que necesitas de lo que quieres es el primer paso de un buen presupuesto.',
    tema: 'Presupuesto',
    contenido: {
      canastas: [{ nombre: 'Necesidad' }, { nombre: 'Deseo' }],
      tarjetas: [
        { texto: 'Pagar el arriendo de la casa', canasta: 0, explicacion: 'La vivienda es un gasto básico: sin ella se afecta todo lo demás.' },
        { texto: 'Comprar el celular del último modelo', canasta: 1, explicacion: 'Si tu celular actual funciona, cambiarlo es un gusto, no una necesidad.' },
        { texto: 'Pagar la luz y el agua', canasta: 0, explicacion: 'Los servicios básicos son necesarios y su atraso genera recargos y cortes.' },
        { texto: 'Salir a comer todos los fines de semana', canasta: 1, explicacion: 'Comer fuera de vez en cuando está bien, pero es un gasto que puedes ajustar.' },
        { texto: 'Comprar los útiles escolares de tus hijos', canasta: 0, explicacion: 'La educación de los hijos es una prioridad del presupuesto familiar.' },
        { texto: 'Suscribirte a una tercera plataforma de películas', canasta: 1, explicacion: 'El entretenimiento es un deseo: revisa cuántas suscripciones usas de verdad.' },
        { texto: 'Pagar la cuota de tu crédito a tiempo', canasta: 0, explicacion: 'Pagar puntual evita intereses de mora y cuida tu historial crediticio.' },
        { texto: 'Cambiar los muebles de la sala que aún sirven', canasta: 1, explicacion: 'Renovar algo que todavía funciona es un deseo que puede esperar.' },
      ],
    },
  },
  {
    tipo: 'PAREJAS',
    titulo: 'Palabras del crédito',
    descripcion: 'Une cada concepto con su significado. Entender estas palabras te ayuda a comparar créditos antes de firmar.',
    tema: 'Crédito',
    contenido: {
      parejas: [
        { concepto: 'Tasa nominal', definicion: 'El porcentaje de interés anual que se anuncia, sin contar cómo se capitalizan los intereses.' },
        { concepto: 'Tasa efectiva', definicion: 'El costo real anual del crédito: incluye la capitalización de los intereses. Es la que debes comparar.' },
        { concepto: 'Cuota', definicion: 'El valor que pagas cada periodo, normalmente cada mes, hasta terminar el crédito.' },
        { concepto: 'Plazo', definicion: 'El tiempo total que tienes para pagar el crédito.' },
        { concepto: 'Garante', definicion: 'La persona que se compromete a pagar la deuda si quien pidió el crédito no lo hace.' },
        { concepto: 'Tabla de amortización', definicion: 'El detalle de cada cuota: cuánto va a capital, cuánto a interés y cuánto queda por pagar.' },
      ],
    },
  },
  {
    tipo: 'SIMULADOR',
    titulo: 'El mes de Rosa',
    descripcion: 'Rosa vive en Loja y acaba de recibir su sueldo. Ayúdala a decidir en cada situación y mira cómo cambian su dinero, su ahorro y sus deudas.',
    tema: 'Presupuesto',
    contenido: {
      personaje: 'Rosa',
      ingreso: 600,
      situaciones: [
        {
          titulo: 'Llegó el sueldo',
          texto: 'Rosa recibe USD 600. Su arriendo y los servicios básicos suman USD 300 y todavía no los paga. ¿Qué hace primero?',
          opciones: [
            { texto: 'Paga los gastos fijos y separa USD 120 de ahorro apenas cobra', efecto: { dinero: -420, ahorro: 120, deuda: 0 }, recomendada: true, explicacion: 'Ahorrar primero (aquí el 20 % del sueldo) y pagar los gastos fijos evita quedarse sin dinero a fin de mes.' },
            { texto: 'Se da un gusto de USD 80 y paga lo demás después', efecto: { dinero: -380, ahorro: 0, deuda: 0 }, recomendada: false, explicacion: 'Gastar antes de planificar deja el ahorro para «lo que sobre», y casi nunca sobra.' },
          ],
        },
        {
          titulo: 'Una oferta tentadora',
          texto: 'Un almacén ofrece un televisor a 12 cuotas «sin entrada». Rosa ya tiene un televisor que funciona.',
          opciones: [
            { texto: 'Lo compra a crédito: las cuotas parecen pequeñas', efecto: { dinero: -45, ahorro: 0, deuda: 480 }, recomendada: false, explicacion: 'Las cuotas pequeñas esconden el costo total. Endeudarse por un deseo reduce tu capacidad de pago.' },
            { texto: 'No lo compra y sigue con su plan', efecto: { dinero: 0, ahorro: 0, deuda: 0 }, recomendada: true, explicacion: 'Si no lo necesitas, no lo financies. Si de verdad lo quiere, puede ahorrar para comprarlo de contado.' },
          ],
        },
        {
          titulo: 'Un imprevisto',
          texto: 'Se daña la refrigeradora y el arreglo cuesta USD 90.',
          opciones: [
            { texto: 'Lo paga con su ahorro y luego lo repone poco a poco', efecto: { dinero: 0, ahorro: -90, deuda: 0 }, recomendada: true, explicacion: 'Para esto sirve un fondo de emergencia: cubrir imprevistos sin endeudarse.' },
            { texto: 'Pide prestado a un prestamista del barrio', efecto: { dinero: 0, ahorro: 0, deuda: 130 }, recomendada: false, explicacion: 'Los prestamistas informales (chulqueros) cobran intereses abusivos; la usura es delito en Ecuador (COIP, art. 309).' },
            { texto: 'Lo paga con la tarjeta de crédito al mínimo', efecto: { dinero: 0, ahorro: 0, deuda: 100 }, recomendada: false, explicacion: 'Pagar solo el mínimo hace que la deuda dure meses y genere más intereses.' },
          ],
        },
        {
          titulo: 'Fin de mes',
          texto: 'Rosa paga USD 140 de comida y transporte del resto del mes y aún le quedan USD 40.',
          opciones: [
            { texto: 'Suma los USD 40 a su ahorro en la cooperativa', efecto: { dinero: -180, ahorro: 40, deuda: 0 }, recomendada: true, explicacion: 'Ahorrar lo que sobra hace crecer su fondo y le da tranquilidad para el próximo mes.' },
            { texto: 'Los gasta porque «ya cumplió»', efecto: { dinero: -180, ahorro: 0, deuda: 0 }, recomendada: false, explicacion: 'No está mal darse un gusto, pero convertir lo que sobra en ahorro te acerca a tus metas.' },
          ],
        },
      ],
    },
  },
];
