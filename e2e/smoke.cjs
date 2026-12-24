const { chromium, expect } = require("@playwright/test");
const { spawn } = require("node:child_process");
const fs = require("node:fs");
const path = require("node:path");
const os = require("node:os");
const root = path.resolve(__dirname, ".."),
  output = process.env.SUMA_QA_OUTPUT || path.join(__dirname, "test-results");
const temporary = fs.mkdtempSync(path.join(os.tmpdir(), "suma-ui-"));
// SUMA usa solo PostgreSQL: la prueba crea un esquema propio y lo borra al terminar.
const pg = require(path.join(root, "backend/node_modules/pg"));
const leerEnv = (archivo) =>
  fs.existsSync(archivo)
    ? Object.fromEntries(
        fs.readFileSync(archivo, "utf8").split(/\r?\n/)
          .map((l) => l.match(/^\s*([A-Z_]+)\s*=\s*(.*)\s*$/))
          .filter(Boolean)
          .map((m) => [m[1], m[2].replace(/^["']|["']$/g, "")]),
      )
    : {};
const envBackend = leerEnv(path.join(root, "backend/.env"));
const databaseUrl =
  process.env.TEST_DATABASE_URL || process.env.DATABASE_URL ||
  envBackend.TEST_DATABASE_URL || envBackend.DATABASE_URL;
if (!/^postgres(ql)?:\/\//.test(databaseUrl ?? "")) {
  console.error("Define TEST_DATABASE_URL o DATABASE_URL (PostgreSQL) para la prueba de navegador.");
  process.exit(1);
}
const esquema = "e2e_" + require("node:crypto").randomBytes(5).toString("hex");
const adminPg = new pg.Pool({ connectionString: databaseUrl, max: 1 });
const base = "http://127.0.0.1:4300";
fs.mkdirSync(output, { recursive: true });
let api;
const iniciarApi = () => (api = spawn(process.execPath, ["dist/main.js"], {
  cwd: path.join(root, "backend"),
  env: {
    ...process.env,
    PORT: "4301",
    DATABASE_URL: databaseUrl,
    DATABASE_SCHEMA: esquema,
    FRONTEND_URL: base,
    SEED_DEMO: "true",
    ENABLE_DEV_RESET_LINK: "true",
    NODE_ENV: "test",
    SMTP_SERVICE: "",
    SMTP_HOST: "",
    SMTP_USER: "",
    SMTP_PASSWORD: "",
    SMTP_ACCESS_TOKEN: "",
  },
  stdio: ["ignore", "pipe", "pipe"],
}));
let logs = "";
// La web se sirve como en el despliegue: páginas generadas, caché y reenvío de /api.
const web = spawn(process.execPath, ["servidor.mjs"], {
  cwd: path.join(root, "frontend"),
  env: { ...process.env, PORT: "4300", HOST: "127.0.0.1", BACKEND_URL: "http://127.0.0.1:4301" },
  stdio: "ignore",
});
(async () => {
  let browser;
  try {
    await adminPg.query("CREATE SCHEMA " + esquema);
    iniciarApi();
    api.stdout.on("data", (x) => (logs += x));
    api.stderr.on("data", (x) => (logs += x));
    for (let i = 0; i < 80; i++) {
      try {
        if ((await fetch(base + "/api/v1/health")).ok) break;
      } catch {}
      if (i === 79) throw Error("API did not start: " + logs);
      await new Promise((r) => setTimeout(r, 250));
    }
    browser = await chromium.launch({ headless: true });
    const errores = [];
    const abrir = async (opciones) => {
      const page = await (await browser.newContext(opciones)).newPage();
      page.on("pageerror", (e) => errores.push(page.url() + " · " + e.message));
      page.on("response", (r) => {
        // 504: la app instalada sin conexión (lo responde el service worker, no la API).
        if (r.url().includes("/api/") && r.status() >= 400 && r.status() !== 504 && !r.url().includes("/auth/")) errores.push(r.status() + " " + r.url());
      });
      return page;
    };
    const escritorio = { viewport: { width: 1280, height: 900 } };
    const celular = { viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true };
    const entrar = async (page, correo, clave = "Suma2026!") => {
      await page.goto(base + "/iniciar-sesion");
      await page.locator("#correo").fill(correo);
      await page.locator("#clave").fill(clave);
      await page.getByRole("button", { name: "Iniciar sesión" }).click();
      const codigo = page.locator("#codigo");
      await expect(codigo.or(page.locator("main h1").filter({ hasText: /Hola|Resumen/ })).first()).toBeVisible();
      if (await codigo.isVisible()) {
        // RNF-06: segundo factor por correo para administradores.
        await codigo.fill((await page.locator(".recoveryStatus").textContent()).match(/\d{6}/)[0]);
        await page.getByRole("button", { name: "Verificar y entrar" }).click();
      }
      await expect(page).toHaveURL(/\/panel/);
    };
    /** Abre cada pantalla del rol: debe cargar su título y no salirse del ancho. */
    const recorrer = async (page, rol, rutas) => {
      for (const ruta of rutas) {
        await page.goto(base + "/panel/" + ruta);
        await expect(page.locator("h1:visible, h2:visible").first()).toBeVisible();
        await page.waitForLoadState("networkidle");
        if (/acceso-denegado|no-encontrada/.test(page.url())) errores.push(rol + " no pudo abrir " + ruta);
        if (await page.evaluate(() => document.documentElement.scrollWidth > innerWidth + 1)) errores.push(rol + ": " + ruta + " se sale del ancho");
        await page.screenshot({ path: path.join(output, `SUMA-${rol}-${ruta.replaceAll("/", "-") || "inicio"}.png`), fullPage: true });
      }
      console.log(`PASS: ${rutas.length} pantallas de ${rol}`);
    };

    // Páginas públicas: el texto llega en el HTML, antes de ejecutar JavaScript.
    for (const ruta of ["/", "/registro", "/iniciar-sesion", "/verificar-certificado"]) {
      const r = await fetch(base + ruta);
      if (!r.ok || !/<h1/.test(await r.text())) throw Error("Sin contenido inicial: " + ruta);
    }
    if ((await fetch(base + "/esto-no-existe")).status !== 404) throw Error("Una dirección inexistente debe responder 404");
    console.log("PASS: páginas públicas generadas y 404");

    // Sin service worker: así la prueba puede simular una respuesta de la API.
    const admin = await abrir({ ...escritorio, serviceWorkers: "block" });
    await entrar(admin, "admin@suma.ec");
    await recorrer(admin, "admin", ["", "indicadores", "referidos", "usuarios", "roles", "campanias", "configuracion", "actividad",
      "notificaciones", "ayuda", "perfil", "recompensas", "reportes"]);
    // RF-11: administración registra un referido y la causa la decide el sistema.
    await admin.goto(base + "/panel/referidos");
    await admin.getByRole("button", { name: "Nuevo referido" }).click();
    await admin.locator("#refNombre").fill("Ana Visual");
    await admin.locator("#refCorreo").fill("visual@ejemplo.ec");
    await admin.locator("#refCelular").fill("0991234567");
    await admin.locator("#refConsentimiento").check();
    await admin.getByRole("button", { name: "Registrar referido" }).click();
    await expect(admin.locator(".s-modal")).toHaveCount(0);
    await expect(admin.getByText("Ana Visual", { exact: true }).first()).toBeVisible();
    console.log("PASS: registrar un referido");
    // RNF-14: aviso de correos sin entregar (respuesta simulada).
    await admin.route("**/correos/estado", (r) => r.fulfill({ json: { pendientes: 0, atrasados: 2, reenviables: 3, causa: "El servidor de correo rechazó la conexión" } }));
    await admin.goto(base + "/panel/configuracion");
    await expect(admin.getByRole("heading", { name: "Correos sin entregar" })).toBeVisible();
    await admin.screenshot({ path: path.join(output, "SUMA-correos-sin-entregar.png"), fullPage: true });
    console.log("PASS: aviso de correos sin entregar");

    const gestor = await abrir(escritorio);
    await entrar(gestor, "gestor@suma.ec");
    await recorrer(gestor, "gestor", ["", "retos", "juegos", "juegos/trivia", "aprende", "publicaciones", "notificaciones", "perfil"]);

    const socio = await abrir(celular);
    await entrar(socio, "socio@suma.ec");
    await recorrer(socio, "socio", ["", "referidos", "puntos", "mi-cuenta", "perfil", "retos", "juegos", "juegos/trivia", "aprende",
      "aprende/certificados", "productos", "comunidad", "recompensas", "notificaciones", "ayuda"]);
    // HU-032 / RF-48-2: con la cuenta verificada, «Nuevo referido» está a 1 toque en la barra superior del celular.
    await socio.goto(base + "/panel");
    await expect(socio.getByRole("link", { name: "Nuevo referido" }).first()).toBeVisible();
    console.log("PASS: inicio del socio verificado con «Nuevo referido» a 1 toque");
    await socio.goto(base + "/panel/usuarios");
    await expect(socio.getByRole("heading", { name: "Acceso denegado" })).toBeVisible();
    console.log("PASS: el socio no entra a pantallas de administración");

    // Código para invitar (HU-019, más abajo): se pide antes de que el socio cierre sesión.
    const { codigo, enlace } = await (await socio.request.post(base + "/api/v1/referidos/mi-codigo", { data: {}, headers: { origin: base } })).json();

    // Sin conexión: sus talleres inscritos se guardan al abrir SUMA, aunque no entre a Talleres, y por usuario.
    const { items: talleres } = await (await socio.request.get(base + "/api/v1/talleres")).json();
    const taller = talleres.find((t) => t.miEstado === "INSCRITO") ?? talleres.find((t) => t.estado === "PUBLICADO" && t.libres);
    if (taller.miEstado !== "INSCRITO")
      expect((await socio.request.post(base + "/api/v1/talleres/" + taller.id + "/inscripcion", { data: {}, headers: { origin: base } })).ok()).toBe(true);
    await socio.goto(base + "/panel/perfil");
    await socio.evaluate(() => navigator.serviceWorker.ready);
    const guardado = () => socio.evaluate((id) => Object.entries(localStorage).some(([k, v]) => /^suma:sin-conexion:\d+:talleres$/.test(k) && JSON.parse(v).datos.some((t) => t.id === id)), taller.id);
    await expect.poll(guardado, { timeout: 15000 }).toBe(true);
    await socio.context().setOffline(true);
    await socio.goto(base + "/panel/aprende");
    await expect(socio.locator(".sc-barra")).toContainText("sin conexión");
    await expect(socio.locator(".sc-talleres")).toContainText(taller.titulo);
    await socio.screenshot({ path: path.join(output, "SUMA-socio-talleres-sin-conexion.png"), fullPage: true });
    await socio.goto(base + "/panel/juegos");
    await expect(socio.getByText("Necesitas internet para ver esto")).toBeVisible();
    await socio.context().setOffline(false);
    await socio.goto(base + "/panel");
    await expect(socio.locator(".sc-barra")).toHaveCount(0);
    await socio.getByRole("button", { name: "Cerrar sesión" }).first().click();
    await socio.locator("app-modal").getByRole("button", { name: "Cerrar sesión" }).click();
    await expect(socio).toHaveURL(/iniciar-sesion/);
    expect(await socio.evaluate(() => Object.keys(localStorage).filter((k) => k.startsWith("suma:")))).toEqual([]);
    console.log("PASS: talleres inscritos sin conexión; la copia se borra al cerrar sesión");

    // HU-019: la persona invitada abre el enlace, crea su cuenta, confirma su correo y entra.
    const invitada = await abrir(celular);
    await invitada.goto(enlace);
    // Con el enlace, la cédula va primero: los demás datos aparecen cuando la invitación se puede aceptar.
    await invitada.locator("#cedula").fill("1104567894");
    await invitada.locator("#cedula").blur();
    await invitada.locator("#fechaNacimiento").fill("1995-05-10");
    await invitada.locator("#nombre").fill("Prueba Interfaz");
    await invitada.locator("#correo").fill("registro-ui@ejemplo.ec");
    await invitada.locator("#celular").fill("0992222222");
    await invitada.locator("#provincia").selectOption("Loja");
    await invitada.locator("#sig1").click();
    await expect(invitada.locator("#codigoReferido")).toHaveValue(codigo);
    await invitada.locator("#clave").fill("Registro2026!");
    await invitada.locator("#clave2").fill("Registro2026!");
    await invitada.locator("#acepto").check();
    await invitada.locator("#crear").click();
    await expect(invitada).toHaveURL(/confirmar-correo/);
    await invitada.locator("#confirmacionCodigo").fill(await invitada.getByTestId("codigo-confirmacion").textContent());
    await invitada.getByRole("button", { name: "Confirmar correo" }).click();
    await expect(invitada).toHaveURL(/iniciar-sesion/, { timeout: 10000 });
    await entrar(invitada, "registro-ui@ejemplo.ec", "Registro2026!");
    await recorrer(invitada, "referida", [""]);
    console.log("PASS: invitación, registro, confirmación del correo e ingreso");
    // HU-032 / RF-48-2: sin cuenta verificada no puede referir y el inicio le indica abrir su cuenta en una agencia.
    await expect(invitada.getByRole("link", { name: "Nuevo referido" })).toHaveCount(0);
    await expect(invitada.locator("app-mi-invitacion-estado")).toContainText("agencia");
    console.log("PASS: inicio sin cuenta verificada con el aviso de apertura en agencia");

    // La aplicación instalada abre sin conexión.
    await invitada.evaluate(() => navigator.serviceWorker.ready);
    await invitada.waitForTimeout(3000);
    await invitada.context().setOffline(true);
    await invitada.goto(base + "/panel");
    await expect(invitada.locator("app-root")).not.toBeEmpty();
    await invitada.screenshot({ path: path.join(output, "SUMA-sin-conexion.png") });
    console.log("PASS: abre sin conexión");

    if (errores.length) throw Error("Problemas encontrados:\n" + errores.join("\n"));
    console.log("PASS: sin errores de JavaScript ni de la API. Capturas: " + output);
  } finally {
    if (browser) await browser.close();
    web.kill();
    if (api) {
      api.kill();
      await new Promise((r) => (api.exitCode !== null ? r() : api.once("exit", r)));
    }
    await adminPg.query("DROP SCHEMA IF EXISTS " + esquema + " CASCADE");
    await adminPg.end();
    fs.rmSync(temporary, { recursive: true, force: true });
  }
})().catch((e) => {
  console.error(e);
  console.error(logs);
  process.exitCode = 1;
});
