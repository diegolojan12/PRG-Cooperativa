/**
 * Servicio de IA externo para borradores (juegos, trivia y capacitaciones).
 *
 * Todos los proveedores hablan el formato «chat/completions» de OpenAI, así que un solo cliente
 * sirve para OpenRouter, DeepSeek u Ollama. Se prueban en el orden de IA_PROVEEDORES y, dentro de
 * cada uno, en el orden de sus modelos: si uno falla, se queda sin saldo, tarda demasiado o
 * devuelve algo que no pasa la validación, se pasa al siguiente.
 *
 * Privacidad (LOPDP): solo se envía contenido educativo; nunca datos de socios.
 * Variables (.env): IA_PROVEEDORES, OPENROUTER_API_KEY, OPENROUTER_MODELOS, DEEPSEEK_API_KEY,
 * DEEPSEEK_MODELOS, OLLAMA_URL, OLLAMA_MODELOS, IA_ESPERA_SEGUNDOS.
 */
const lista = (valor) =>
  String(valor ?? '')
    .split(',')
    .map((x) => x.trim())
    .filter(Boolean);

const CATALOGO = {
  openrouter: (env) =>
    env.OPENROUTER_API_KEY && {
      nombre: 'OpenRouter',
      url: 'https://openrouter.ai/api/v1/chat/completions',
      clave: env.OPENROUTER_API_KEY,
      modelos: lista(
        env.OPENROUTER_MODELOS ||
          'nvidia/nemotron-3.5-super-vl:free,google/gemma-4-31b-it:free',
      ),
      cabeceras: { 'X-Title': 'SUMA' },
    },
  deepseek: (env) =>
    env.DEEPSEEK_API_KEY && {
      nombre: 'DeepSeek',
      url: 'https://api.deepseek.com/chat/completions',
      clave: env.DEEPSEEK_API_KEY,
      modelos: lista(env.DEEPSEEK_MODELOS || 'deepseek-chat'),
    },
  ollama: (env) =>
    (env.OLLAMA_URL || env.OLLAMA_MODELOS) && {
      nombre: 'Ollama',
      url:
        (env.OLLAMA_URL || 'http://localhost:11434').replace(/\/$/, '') +
        '/v1/chat/completions',
      clave: null,
      modelos: lista(env.OLLAMA_MODELOS || 'qwen2.5:3b'),
    },
};

/** Saca el primer objeto JSON de la respuesta (algunos modelos lo envuelven en ``` o texto). */
export function extraerJson(texto) {
  const limpio = String(texto ?? '')
    .replace(/<think>[\s\S]*?<\/think>/g, '')
    .replace(/```(?:json)?/gi, '');
  const inicio = limpio.indexOf('{');
  const fin = limpio.lastIndexOf('}');
  if (inicio < 0 || fin <= inicio)
    throw new Error('La respuesta no trae JSON.');
  return JSON.parse(limpio.slice(inicio, fin + 1));
}

export class ClienteIA {
  constructor(
    env = process.env,
    { fetch: buscar = globalThis.fetch, registrar = () => {} } = {},
  ) {
    this.proveedores = lista(env.IA_PROVEEDORES || 'openrouter,deepseek,ollama')
      .map((clave) => CATALOGO[clave]?.(env))
      .filter(Boolean);
    this.espera = (Number(env.IA_ESPERA_SEGUNDOS) || 90) * 1000;
    this.buscar = buscar;
    this.registrar = registrar;
  }

  get disponible() {
    return this.proveedores.length > 0;
  }

  /**
   * Pide un JSON y lo pasa por `validar` (la misma validación del dominio que usa el formulario).
   * Devuelve { datos, proveedor, modelo }. Si nadie responde bien, lanza el último error.
   */
  async generarJson({ sistema, usuario, validar = (x) => x }) {
    if (!this.disponible)
      throw Object.assign(new Error('El servicio de IA no está configurado.'), {
        status: 409,
      });
    let ultimo;
    for (const p of this.proveedores) {
      for (const modelo of p.modelos) {
        // Si el modelo responde pero el JSON no pasa la validación, se le da una segunda oportunidad;
        // si el proveedor falla (429, 5xx, tiempo agotado) se pasa de inmediato al siguiente modelo.
        for (let intento = 1; intento <= 2; intento++) {
          let respondio = false;
          try {
            const r = await this.buscar(p.url, {
              method: 'POST',
              headers: {
                'Content-Type': 'application/json',
                ...(p.clave ? { Authorization: 'Bearer ' + p.clave } : {}),
                ...p.cabeceras,
              },
              body: JSON.stringify({
                model: modelo,
                temperature: 0.4,
                messages: [
                  { role: 'system', content: sistema },
                  { role: 'user', content: usuario },
                ],
              }),
              signal: AbortSignal.timeout(this.espera),
            });
            if (!r.ok) throw new Error(`${p.nombre} respondió ${r.status}`);
            respondio = true;
            const cuerpo = await r.json();
            const datos = validar(
              extraerJson(cuerpo?.choices?.[0]?.message?.content),
            );
            this.registrar({ proveedor: p.nombre, modelo, ok: true });
            return { datos, proveedor: p.nombre, modelo };
          } catch (error) {
            ultimo = error;
            this.registrar({
              proveedor: p.nombre,
              modelo,
              ok: false,
              error: String(error?.message ?? error).slice(0, 200),
            });
            if (!respondio) break;
          }
        }
      }
    }
    throw Object.assign(
      new Error(
        'La IA no pudo generar un borrador válido. Intenta de nuevo o hazlo a mano.',
      ),
      { status: 424, causa: ultimo },
    );
  }
}
