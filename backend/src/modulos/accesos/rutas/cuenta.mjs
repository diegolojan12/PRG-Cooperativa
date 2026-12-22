/** Rutas de la cédula y la cuenta de la Cooperativa (RF-05, RF-50). */
export function rutasCuenta({ route, rate, current, actorDe, cuenta }) {
  route('get', '/auth/cuenta', async (req, res) => {
    res.json(await cuenta.ver(await current(req), req.query.mostrar === '1'));
  });
  route('post', '/auth/cuenta/reconocer', async (req, res) => {
    // Cada persona consulta a la Cooperativa a lo más una vez por minuto (ESPERA_CONSULTA_MS); el límite
    // por IP es solo una defensa extra y es alto porque muchas personas comparten red.
    rate(req, 'reconocer', 300);
    res.json(await cuenta.reconocer(await current(req)));
  });
  route('put', '/auth/cedula', async (req, res) => {
    rate(req, 'cedula', 10);
    res.json(await cuenta.cambiarIdentidad(actorDe(req, await current(req)), req.body));
  });
  route('post', '/auth/cuenta', async (req, res) => {
    res.status(201).json(await cuenta.vincular(actorDe(req, await current(req)), req.body));
  });
}
