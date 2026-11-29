const { chromium, expect } = require("@playwright/test");
const { spawn } = require("node:child_process");
const http = require("node:http");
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
const dist = path.join(root, "frontend/dist/frontend/browser");
const mime = {
  ".js": "application/javascript",
  ".css": "text/css",
  ".html": "text/html",
  ".png": "image/png",
  ".ico": "image/x-icon",
  ".json": "application/json",
};
const web = http.createServer((req, res) => {
  if (req.url.startsWith("/api/")) {
    const proxy = http.request(
      {
        hostname: "127.0.0.1",
        port: 4301,
        path: req.url,
        method: req.method,
        headers: req.headers,
      },
      (r) => {
        res.writeHead(r.statusCode, r.headers);
        r.pipe(res);
      },
    );
    proxy.on("error", () => {
      res.writeHead(502);
      res.end("API unavailable");
    });
    req.pipe(proxy);
    return;
  }
  const filename = path.resolve(
    dist,
    "." + decodeURIComponent(req.url.split("?")[0]),
  );
  if (!filename.startsWith(dist + path.sep) && filename !== dist) {
    res.writeHead(403);
    res.end();
    return;
  }
  const file =
    fs.existsSync(filename) && fs.statSync(filename).isFile()
      ? filename
      : path.join(dist, "index.html");
  res.setHeader(
    "Content-Type",
    mime[path.extname(file)] || "application/octet-stream",
  );
  fs.createReadStream(file).pipe(res);
});
(async () => {
  let browser;
  try {
    await adminPg.query("CREATE SCHEMA " + esquema);
    iniciarApi();
    api.stdout.on("data", (x) => (logs += x));
    api.stderr.on("data", (x) => (logs += x));
    await new Promise((resolve) => web.listen(4300, "127.0.0.1", resolve));
    for (let i = 0; i < 80; i++) {
      try {
        if ((await fetch(base + "/api/health")).ok) break;
      } catch {}
      if (i === 79) throw Error("API did not start: " + logs);
      await new Promise((r) => setTimeout(r, 250));
    }
    browser = await chromium.launch({ headless: true });
    const context = await browser.newContext({
        viewport: { width: 1440, height: 1080 },
      }),
      page = await context.newPage(),
      errors = [];
    page.on("pageerror", (e) => errors.push(e.message));
    await page.goto(base);
    await expect(page.locator(".logotipo").first()).toContainText("SUMA");
    await page.goto(base + "/internas/iniciar-sesion.html");
    await page.locator("#correo").fill("admin@suma.ec");
    await page.locator("#clave").fill("Suma2026!");
    await page.getByRole("button", { name: "Iniciar sesión" }).click();
    // RNF-06: segundo factor por correo para administradores.
    await expect(
      page.getByRole("heading", { name: "Revisa tu correo" }),
    ).toBeVisible();
    const code = (await page.locator(".recoveryStatus").textContent()).match(
      /\d{6}/,
    )[0];
    await page.locator("#codigo").fill(code);
    await page.getByRole("button", { name: "Verificar y entrar" }).click();
    await expect(page.getByRole("heading", { name: /^Hola/ })).toBeVisible();
    const indicadores = await (await context.request.get(base + "/api/indicadores")).json();
    const tarjetas = page.getByRole("region", { name: "Indicadores del sistema" });
    for (const [nombre, valor] of [
      ["Usuarios registrados", indicadores.usuariosRegistrados],
      ["Referidos aprobados", indicadores.estados.APROBADO],
      ["Campañas activas", 0],
      ["Contenidos publicados", 0],
    ]) {
      const tarjeta = tarjetas.getByRole("article").filter({ has: page.getByRole("heading", { name: nombre, exact: true }) });
      await expect(tarjeta.locator("strong")).toHaveText(String(valor));
    }
    await expect(page.getByRole("heading", { name: "Pendientes por atender" })).toBeVisible();
    await page.getByText("Ver datos de la gráfica", { exact: true }).press("Enter");
    await expect(page.getByRole("table", { name: "Actividad de ejemplo por fecha" })).toBeVisible();
    await page.getByText("Ver datos de la gráfica", { exact: true }).press("Enter");
    await page.screenshot({
      path: path.join(output, "SUMA-panel-administrador.png"),
      fullPage: true,
    });
    await page.setViewportSize({ width: 360, height: 800 });
    await expect(page.getByRole("button", { name: "Abrir menú" })).toBeVisible();
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(360);
    await page.screenshot({ path: path.join(output, "SUMA-panel-administrador-movil.png"), fullPage: true });
    await page.setViewportSize({ width: 1440, height: 1080 });
    await page.getByRole("link", { name: "Ver tablero completo" }).click();
    await expect(page.getByRole("heading", { name: "Así vamos creciendo" })).toBeVisible();
    console.log("PASS: portada, acceso administrador con 2FA y tablero");
    for (const [route, title] of [
      ["referidos", "Referidos"],
      ["usuarios", "Usuarios"],
      ["roles", "Roles y permisos"],
      ["campanias", "Campañas de referidos"],
      ["configuracion", "Configuración"],
      ["actividad", "Registro de actividad"],
      ["notificaciones", "Notificaciones"],
      ["ayuda", "Centro de ayuda"],
    ]) {
      await page.goto(base + "/panel/" + route);
      await expect(
        page.getByRole("heading", { name: title, exact: true }),
      ).toBeVisible();
      await expect(page.locator(".s-loading")).toHaveCount(0);
      await page.screenshot({
        path: path.join(output, "SUMA-" + route + ".png"),
        fullPage: true,
      });
    }
    console.log("PASS: las nueve pantallas de administración");
    await page.goto(base + "/panel/referidos");
    await page.getByRole("button", { name: "Nuevo referido" }).click();
    await page.getByRole("button", { name: "Registrar referido" }).click();
    await expect(page.locator(".s-field-error")).not.toHaveCount(0);
    await page.locator("#refNombre").fill("Ana Visual");
    await page.locator("#refCorreo").fill("visual@ejemplo.ec");
    await page.locator("#refCelular").fill("0991234567");
    await page.locator("#refConsentimiento").check();
    await page.getByRole("button", { name: "Registrar referido" }).click();
    await expect(page.locator(".s-modal")).toHaveCount(0);
    await expect(page.getByText("Ana Visual", { exact: true })).toBeVisible();
    await page.reload();
    await expect(page.getByText("Ana Visual", { exact: true })).toBeVisible();
    await page
      .getByRole("button", { name: "Editar a Ana Visual", exact: true })
      .click();
    await page.locator("#refNotas").fill("Prefiere llamadas en la tarde");
    await page.getByRole("button", { name: "Guardar cambios" }).click();
    await expect(page.locator(".s-modal")).toHaveCount(0);
    // Revisión de auditoría 1: el estado lo decide la validación automática; no hay dictamen manual.
    await expect(page.getByRole("button", { name: "Dictaminar a Ana Visual", exact: true })).toHaveCount(0);
    await expect(page.getByText("La persona aún no crea su cuenta en SUMA.").first()).toBeVisible();
    await page
      .getByRole("button", { name: "Dar de baja a Ana Visual", exact: true })
      .click();
    await page.locator("#bajaMotivo").fill("Datos de prueba");
    await page
      .getByRole("button", { name: "Dar de baja", exact: true })
      .click();
    await expect(page.locator(".s-modal")).toHaveCount(0);
    await expect(page.getByText("Ana Visual", { exact: true })).toHaveCount(0);
    console.log("PASS: crear, editar, ver la causa automática y dar de baja (lógica) un referido");
    const downloadPromise = page.waitForEvent("download");
    await page.getByRole("button", { name: "Exportar" }).click();
    await downloadPromise;
    await page.goto(base + "/panel/configuracion");
    await page.locator("#cfgPuntos").fill("17.5");
    await page.getByRole("button", { name: "Guardar configuración" }).click();
    await expect(page.locator("#cfgPuntos-error")).toContainText("sin decimales");
    await page.locator("#cfgPuntos").fill("175");
    await page.getByRole("button", { name: "Guardar configuración" }).click();
    await expect(page.getByRole("status")).toContainText(
      "Configuración guardada",
    );
    await page.reload();
    await expect(page.locator("#cfgPuntos")).toHaveValue("175");
    console.log("PASS: exportación y configuración persistente");
    await page
      .getByRole("button", { name: "Cerrar sesión", exact: true })
      .click();
    await page
      .getByRole("dialog")
      .getByRole("button", { name: "Cerrar sesión", exact: true })
      .click();
    await expect(page).toHaveURL(/iniciar-sesion/);
    const mobile = await browser.newContext({
        viewport: { width: 390, height: 844 },
        isMobile: true,
        hasTouch: true,
      }),
      mp = await mobile.newPage();
    mp.on("pageerror", (e) => errors.push(e.message));
    await mp.goto(base + "/internas/iniciar-sesion.html");
    await mp.locator("#correo").fill("socio@suma.ec");
    await mp.locator("#clave").fill("Suma2026!");
    await mp.getByRole("button", { name: "Iniciar sesión" }).click();
    await expect(
      mp.getByRole("heading", { name: "Hola, Daniela" }),
    ).toBeVisible();
    await mp.screenshot({
      path: path.join(output, "SUMA-panel-movil.png"),
      fullPage: true,
    });
    // Desde el Sprint 2 el socio usa la experiencia Comunidad: en móvil, barra inferior + «Más».
    await mp.getByRole("button", { name: "Más", exact: true }).click();
    const secciones = mp.getByRole("menu", { name: "Todas las secciones" });
    await expect(
      secciones.getByRole("menuitem", { name: "Usuarios", exact: true }),
    ).toHaveCount(0);
    await expect(mp.getByRole("link", { name: "Usuarios", exact: true })).toHaveCount(0);
    await secciones.getByRole("menuitem", { name: /Referidos/ }).first().click();
    await expect(
      mp.getByRole("heading", { name: "Referidos", exact: true }),
    ).toBeVisible();
    const invitacion = await mp.locator("#enlace-oficial").inputValue();
    const codigoReferido = new URL(invitacion).searchParams.get("ref");
    expect(codigoReferido).toMatch(/^[A-Z0-9]{8}$/);
    await expect(mp.getByRole("link", { name: "WhatsApp" })).toHaveAttribute("href", /wa\.me/);
    const qr = mp.waitForEvent("download");
    await mp.getByRole("link", { name: "Descargar QR" }).click();
    expect((await qr).suggestedFilename()).toBe("SUMA-invitacion.png");
    await mp.screenshot({
      path: path.join(output, "SUMA-referidos-movil.png"),
      fullPage: true,
    });
    const overflow = await mp.evaluate(
      () => document.documentElement.scrollWidth > innerWidth,
    );
    if (overflow) throw Error("Mobile horizontal overflow");
    await mp.goto(base + "/panel/usuarios");
    await expect(
      mp.getByRole("heading", { name: "Acceso denegado" }),
    ).toBeVisible();
    console.log("PASS: móvil, menú por rol y acceso denegado");
    await mp.goto(base + "/internas/recuperar.html");
    await mp.locator("#correo").fill("socio@suma.ec");
    await mp.getByRole("button", { name: "Enviar instrucciones" }).click();
    await mp
      .getByRole("link", { name: "Abrir enlace de recuperación" })
      .click();
    await mp.locator("#clave").fill("Nueva2026!");
    await mp.locator("#confirmar").fill("Nueva2026!");
    await mp.getByRole("button", { name: "Guardar contraseña" }).click();
    await expect(mp.locator("#message")).toContainText(
      "Contraseña actualizada",
    );
    console.log("PASS: recuperación de contraseña desde interfaz");
    await mp.goto(invitacion);
    await mp.locator("#nombre").fill("Prueba Interfaz");
    await mp.locator("#correo").fill("registro-ui@ejemplo.ec");
    await mp.locator("#celular").fill("0992222222");
    await mp.locator("#provincia").selectOption("Loja");
    await mp.locator("#sig1").click();
    await mp.locator("#opNo").click();
    await mp.locator("#sig2").click();
    await expect(mp.locator("#codigoReferido")).toHaveValue(codigoReferido);
    await mp.locator("#clave").fill("Registro2026!");
    await mp.locator("#clave2").fill("Registro2026!");
    await mp.locator("#acepto").check();
    await mp.locator("#crear").click();
    await expect(mp).toHaveURL(/confirmar-correo/);
    const codigoConfirmacion = await mp.getByTestId("codigo-confirmacion").textContent();
    await mp.locator("#confirmacionCodigo").fill(codigoConfirmacion);
    await mp.getByRole("button", { name: "Confirmar correo" }).click();
    await expect(mp).toHaveURL(/iniciar-sesion/, { timeout: 10000 });
    await mp.locator("#correo").fill("registro-ui@ejemplo.ec");
    await mp.locator("#clave").fill("Registro2026!");
    await mp.getByRole("button", { name: "Iniciar sesión" }).click();
    await expect(
      mp.getByRole("heading", { name: "Hola, Prueba" }),
    ).toBeVisible();
    await mp.getByRole("link", { name: "Vincular mi cuenta" }).click();
    await mp.locator("#numeroCuentaVinculada").fill("2144556677");
    await mp.getByRole("button", { name: "Solicitar vinculación" }).click();
    await expect(mp.getByText("******6677", { exact: true })).toBeVisible();
    // Sin corte institucional cargado, la validación queda Pendiente con reintento automático.
    await expect(mp.getByText("Reintento automático").first()).toBeVisible();
    await mp.getByRole("button", { name: "Mostrar número" }).click();
    await expect(mp.getByText("2144556677", { exact: true })).toBeVisible();
    console.log("PASS: invitación por QR, código precargado, confirmación y vinculación en el perfil");
    if (errors.length) throw Error("Browser errors: " + errors.join("\n"));
    console.log("PASS: sin errores de JavaScript. Capturas: " + output);
  } finally {
    if (browser) await browser.close();
    await new Promise((resolve) => web.close(resolve));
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
