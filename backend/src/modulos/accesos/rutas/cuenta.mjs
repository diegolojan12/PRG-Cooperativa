/** Rutas de la cédula y la cuenta de la Cooperativa (RF-05, RF-50). */
export function rutasCuenta({ route, rate, current, actorDe, cuenta }) {
  route('get', '/auth/cuenta', async (req, res) => {
    res.json(await cuenta.ver(await current(req), req.query.mostrar === '1'));
  });
  route('post', '/auth/cuenta/reconocer', async (req, res) => {
    rate(req, 'reconocer', 60);
    res.json(await cuenta.reconocer(await current(req)));
  });
  route('put', '/auth/cedula', async (req, res) => {
    rate(req, 'cedula', 10);
    res.json(await cuenta.cambiarCedula(actorDe(req, await current(req)), req.body.cedula));
  });
  route('post', '/auth/cuenta', async (req, res) => {
    res.status(201).json(await cuenta.vincular(actorDe(req, await current(req)), req.body));
  });
}
