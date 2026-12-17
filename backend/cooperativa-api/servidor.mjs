/**
 * Arranca la API SIMULADA de la Cooperativa (proceso aparte de SUMA).
 *   npm run cooperativa:api         inicia en http://localhost:4100 (ventanilla en /ventanilla/)
 *   npm run cooperativa:reiniciar   borra lo registrado en la demo y recarga los CSV de datos/
 */
import { BaseCooperativa } from './base.mjs';
import { CLAVE_DEMO, crearAppCooperativa } from './app.mjs';

const { env } = process;
if (env.NODE_ENV === 'production') throw new Error('La API simulada de la Cooperativa es solo para demostración.');
const segundos = Number(env.COOPERATIVA_ESPERA_SEGUNDOS ?? 60);
const base = new BaseCooperativa(env.COOPERATIVA_DATABASE_URL || env.DATABASE_URL, {
  esperaMs: (Number.isFinite(segundos) && segundos >= 0 ? segundos : 60) * 1000,
});

if (process.argv.includes('--reiniciar')) {
  console.log('Base de la Cooperativa recargada: ' + (await base.reiniciar()) + ' registros de los CSV.');
  await base.cerrar();
} else {
  const registros = await base.iniciar();
  const puerto = Number(env.COOPERATIVA_PORT) || 4100;
  // Solo este equipo: el backend de SUMA corre al lado y la ventanilla muestra datos personales.
  const servidor = crearAppCooperativa(base, { clave: env.COOPERATIVA_API_KEY || CLAVE_DEMO }).listen(puerto, '127.0.0.1', (error) => {
    if (error) throw error;
    console.log(`Core FitCoop simulado de la Cooperativa en http://localhost:${puerto} (${registros} registros en los CSV).`);
    console.log(`Ventanilla de la agencia: http://localhost:${puerto}/ventanilla/`);
  });
  for (const evento of ['SIGINT', 'SIGTERM']) process.once(evento, () => servidor.close(() => void base.cerrar()));
}
