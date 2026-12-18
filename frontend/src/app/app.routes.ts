import { inject } from '@angular/core';
import { RedirectFunction, Router, Routes } from '@angular/router';
import { authGuard, esAdminMatch, interfazMatch, moduloGuard } from './core/auth/guards';
import { Modulo } from './core/models/domain';
import { Metadatos } from './core/seo/metadatos.strategy';
import { estilosPanel } from './core/ui/estilos-panel';

const legacyAuth =
  (path: string): RedirectFunction =>
  ({ queryParams }) =>
    inject(Router).createUrlTree([path], { queryParams });

/** Ruta de un módulo del panel protegida por permiso del rol (RF-08-3, RF-08-4). */
const modulo = (id: Modulo, titulo: string, load: Routes[number]['loadComponent']) => ({
  path: id,
  canActivate: [moduloGuard],
  data: { modulo: id, titulo },
  title: `${titulo} · SUMA`,
  loadComponent: load,
});

/** Páginas que sí deben aparecer en los buscadores. */
const enBuscadores = (datos: Metadatos): Metadatos & Record<string, unknown> => ({ ...datos, indexar: true });

export const routes: Routes = [
  {
    path: '',
    title: 'SUMA · Tu comunidad',
    data: enBuscadores({
      descripcion:
        'Invita a más personas a la Cooperativa Padre Julián Lorente, aprende a manejar tu dinero y gana puntos y recompensas.',
    }),
    loadComponent: () => import('./features/publico/landing.page').then((m) => m.LandingPage),
  },
  { path: 'index.html', redirectTo: '', pathMatch: 'full' },
  {
    path: 'iniciar-sesion',
    title: 'Iniciar sesión · SUMA',
    loadComponent: () => import('./features/publico/login.page').then((m) => m.LoginPage),
  },
  {
    path: 'registro',
    title: 'Crear cuenta · SUMA',
    data: enBuscadores({
      tituloCompartir: 'Te invitan a SUMA',
      descripcion:
        'Crea tu cuenta y únete a la comunidad de la Cooperativa Padre Julián Lorente: aprende, participa y gana puntos.',
    }),
    loadComponent: () => import('./features/publico/registro.page').then((m) => m.RegistroPage),
  },
  {
    // Simulador del formulario de apertura de cuentas de la Cooperativa (demostración de referidos).
    path: 'abrir-cuenta',
    title: 'Abrir cuenta de ahorro · Cooperativa',
    loadComponent: () => import('./features/publico/abrir-cuenta.page').then((m) => m.AbrirCuentaPage),
  },
  {
    path: 'confirmar-correo',
    title: 'Confirmar correo · SUMA',
    loadComponent: () =>
      import('./features/publico/confirmar-correo.page').then((m) => m.ConfirmarCorreoPage),
  },
  {
    path: 'recuperar-contrasena',
    title: 'Recuperar acceso · SUMA',
    loadComponent: () => import('./features/publico/recuperar.page').then((m) => m.RecuperarPage),
  },
  {
    // RF-22-2: verificación pública del certificado por su código.
    path: 'verificar-certificado',
    title: 'Verificar certificado · SUMA',
    loadComponent: () =>
      import('./features/publico/verificar-certificado.page').then((m) => m.VerificarCertificadoPage),
  },
  {
    path: 'internas/iniciar-sesion.html',
    redirectTo: legacyAuth('/iniciar-sesion'),
    pathMatch: 'full',
  },
  { path: 'internas/registro.html', redirectTo: legacyAuth('/registro'), pathMatch: 'full' },
  {
    path: 'internas/recuperar.html',
    redirectTo: legacyAuth('/recuperar-contrasena'),
    pathMatch: 'full',
  },
  {
    // HU-002: la experiencia de entrada la define el rol (tabla Rol.interfaz), no su nombre.
    path: 'panel',
    canActivate: [authGuard, estilosPanel],
    canMatch: [interfazMatch('COMUNIDAD')],
    loadComponent: () =>
      import('./layout/comunidad-shell.component').then((m) => m.ComunidadShellComponent),
    children: [
      {
        path: '',
        pathMatch: 'full',
        title: 'Inicio · SUMA',
        loadComponent: () => import('./features/comunidad/feed.page').then((m) => m.FeedPage),
      },
      {
        path: 'referidos',
        canActivate: [moduloGuard],
        data: { modulo: 'referidos' },
        title: 'Referidos · SUMA',
        loadChildren: () =>
          import('./features/referidos/referidos.routes').then((m) => m.REFERIDOS_ROUTES),
      },
      // HU-028: saldo disponible, acumulado e historial de puntos.
      modulo('puntos', 'Mis puntos', () =>
        import('./features/puntos/puntos.page').then((m) => m.PuntosPage),
      ),
      modulo('notificaciones', 'Notificaciones', () =>
        import('./features/notificaciones/notificaciones.page').then((m) => m.NotificacionesPage),
      ),
      modulo('ayuda', 'Centro de ayuda', () =>
        import('./features/ayuda/ayuda.page').then((m) => m.AyudaPage),
      ),
      {
        // HU-055 / HU-056 (Sprint 2): configuración del perfil.
        path: 'perfil',
        title: 'Mi perfil · SUMA',
        loadComponent: () => import('./features/perfil/perfil.page').then((m) => m.PerfilPage),
      },
      {
        // HU-015 / HU-017: cuenta vinculada, enlace y QR del socio (experiencia Comunidad).
        path: 'mi-cuenta',
        title: 'Mi cuenta · SUMA',
        loadComponent: () =>
          import('./features/resumen/mi-cuenta.page').then((m) => m.MiCuentaPage),
      },
      {
        // Abrir la cuenta de ahorro desde SUMA (simulador): al aprobarse queda vinculada al perfil.
        path: 'abrir-cuenta',
        title: 'Crear cuenta de ahorro · SUMA',
        data: { enPanel: true },
        loadComponent: () =>
          import('./features/publico/abrir-cuenta.page').then((m) => m.AbrirCuentaPage),
      },
      // Sprint 4: retos, trivia, capacitaciones y talleres, productos de la Cooperativa.
      modulo('retos', 'Retos', () => import('./features/puntos/retos.page').then((m) => m.RetosPage)),
      modulo('juegos', 'Juegos', () => import('./features/aprendizaje/juegos.page').then((m) => m.JuegosPage)),
      {
        ...modulo('juegos', 'Trivia financiera', () => import('./features/aprendizaje/trivia.page').then((m) => m.TriviaPage)),
        path: 'juegos/trivia',
      },
      {
        ...modulo('juegos', 'Juego', () => import('./features/aprendizaje/juego.page').then((m) => m.JuegoPage)),
        path: 'juegos/:id',
      },
      modulo('aprende', 'Capacitaciones y talleres', () =>
        import('./features/aprendizaje/aprende.page').then((m) => m.AprendePage),
      ),
      {
        ...modulo('aprende', 'Mis certificados', () =>
          import('./features/aprendizaje/certificados.page').then((m) => m.CertificadosPage),
        ),
        path: 'aprende/certificados',
      },
      {
        ...modulo('aprende', 'Taller', () => import('./features/aprendizaje/taller.page').then((m) => m.TallerPage)),
        path: 'aprende/taller/:id',
      },
      {
        ...modulo('aprende', 'Capacitación', () =>
          import('./features/aprendizaje/capacitacion.page').then((m) => m.CapacitacionPage),
        ),
        path: 'aprende/:id',
      },
      {
        ...modulo('aprende', 'Capacitación en curso', () => import('./features/aprendizaje/curso.page').then((m) => m.CursoPage)),
        path: 'aprende/:id/curso',
      },
      modulo('productos', 'Productos para ti', () =>
        import('./features/asesoria/productos.page').then((m) => m.ProductosPage),
      ),
      // Sprint 5: muro de la comunidad y recompensas.
      modulo('comunidad', 'Comunidad', () => import('./features/comunidad/comunidad.page').then((m) => m.ComunidadPage)),
      modulo('recompensas', 'Recompensas', () =>
        import('./features/recompensas/recompensas.page').then((m) => m.RecompensasPage),
      ),
      {
        path: 'acceso-denegado',
        title: 'Acceso denegado · SUMA',
        loadComponent: () =>
          import('./features/ayuda/acceso-denegado.page').then((m) => m.AccesoDenegadoPage),
      },
      {
        path: ':modulo',
        canActivate: [moduloGuard],
        title: 'Comunidad · SUMA',
        loadComponent: () =>
          import('./features/comunidad/seccion.page').then((m) => m.SeccionPage),
      },
    ],
  },
  {
    path: 'panel',
    canActivate: [authGuard, estilosPanel],
    loadComponent: () => import('./layout/shell.component').then((m) => m.ShellComponent),
    children: [
      {
        path: '',
        pathMatch: 'full',
        canMatch: [esAdminMatch(true)],
        data: { titulo: 'Resumen', modulo: 'panel' },
        canActivate: [moduloGuard],
        title: 'Resumen de administración · SUMA',
        loadComponent: () =>
          import('./features/resumen/admin-resumen.page').then((m) => m.AdminResumenPage),
      },
      {
        ...modulo('indicadores', 'Indicadores', () =>
          import('./features/resumen/tablero.page').then((m) => m.TableroPage),
        ),
        canMatch: [esAdminMatch(true)],
        data: { titulo: 'Indicadores', modulo: 'panel' },
      },
      {
        path: '',
        pathMatch: 'full',
        data: { titulo: 'Resumen' },
        title: 'Resumen de contenidos · SUMA',
        loadComponent: () => import('./features/resumen/gestor.page').then((m) => m.GestorPage),
      },
      {
        path: 'referidos',
        canActivate: [moduloGuard],
        data: { modulo: 'referidos', titulo: 'Referidos' },
        title: 'Referidos · SUMA',
        loadChildren: () =>
          import('./features/referidos/referidos.routes').then((m) => m.REFERIDOS_ROUTES),
      },
      modulo('usuarios', 'Usuarios', () =>
        import('./features/administracion/usuarios.page').then((m) => m.UsuariosPage),
      ),
      modulo('roles', 'Roles y permisos', () =>
        import('./features/administracion/roles.page').then((m) => m.RolesPage),
      ),
      // HU-025 / HU-026: campañas de referidos.
      modulo('campanias', 'Campañas', () =>
        import('./features/campanias/campanias.page').then((m) => m.CampaniasPage),
      ),
      modulo('configuracion', 'Configuración', () =>
        import('./features/administracion/configuracion.page').then((m) => m.ConfiguracionPage),
      ),
      modulo('actividad', 'Registro de actividad', () =>
        import('./features/administracion/actividad.page').then((m) => m.ActividadPage),
      ),
      modulo('notificaciones', 'Notificaciones', () =>
        import('./features/notificaciones/notificaciones.page').then((m) => m.NotificacionesPage),
      ),
      modulo('ayuda', 'Centro de ayuda', () =>
        import('./features/ayuda/ayuda.page').then((m) => m.AyudaPage),
      ),
      {
        // HU-055 / HU-056 (Sprint 2): configuración del perfil.
        path: 'perfil',
        data: { titulo: 'Mi perfil' },
        title: 'Mi perfil · SUMA',
        loadComponent: () => import('./features/perfil/perfil.page').then((m) => m.PerfilPage),
      },
      // Sprint 4: gestión de retos, trivia, capacitaciones y talleres; bandeja del asesor.
      modulo('retos', 'Retos', () => import('./features/puntos/retos.page').then((m) => m.RetosPage)),
      modulo('juegos', 'Juegos', () => import('./features/aprendizaje/juegos.page').then((m) => m.JuegosPage)),
      {
        ...modulo('juegos', 'Banco de trivia', () => import('./features/aprendizaje/trivia.page').then((m) => m.TriviaPage)),
        path: 'juegos/trivia',
      },
      {
        ...modulo('juegos', 'Editor de juego', () => import('./features/aprendizaje/juego-editor.page').then((m) => m.JuegoEditorPage)),
        path: 'juegos/:id',
      },
      modulo('aprende', 'Capacitaciones y talleres', () =>
        import('./features/aprendizaje/aprende-gestion.page').then((m) => m.AprendeGestionPage),
      ),
      {
        ...modulo('aprende', 'Capacitación', () =>
          import('./features/aprendizaje/capacitacion-gestion.page').then((m) => m.CapacitacionGestionPage),
        ),
        path: 'aprende/:id',
      },
      modulo('oportunidades', 'Solicitudes de contacto', () =>
        import('./features/asesoria/oportunidades.page').then((m) => m.OportunidadesPage),
      ),
      // Sprint 5: contenido oficial, moderación, premios y entregas.
      modulo('publicaciones', 'Publicaciones', () =>
        import('./features/comunidad/publicaciones.page').then((m) => m.PublicacionesPage),
      ),
      modulo('recompensas', 'Recompensas', () =>
        import('./features/recompensas/premios-gestion.page').then((m) => m.PremiosGestionPage),
      ),
      {
        // El módulo Reportes muestra el tablero de indicadores, exclusivo de administración (RF-45).
        ...modulo('reportes', 'Reportes', () => import('./features/resumen/tablero.page').then((m) => m.TableroPage)),
        canMatch: [esAdminMatch(true)],
      },
      {
        path: 'acceso-denegado',
        data: { titulo: 'Acceso denegado' },
        title: 'Acceso denegado · SUMA',
        loadComponent: () =>
          import('./features/ayuda/acceso-denegado.page').then((m) => m.AccesoDenegadoPage),
      },
      {
        path: ':modulo',
        canActivate: [moduloGuard],
        data: { titulo: 'Próximamente' },
        loadComponent: () =>
          import('./features/ayuda/proximamente.page').then((m) => m.ProximamentePage),
      },
    ],
  },
  {
    path: 'pagina-no-encontrada',
    title: 'Página no encontrada · SUMA',
    loadComponent: () => import('./features/publico/no-encontrada.page').then((m) => m.NoEncontradaPage),
  },
  {
    path: '**',
    title: 'Página no encontrada · SUMA',
    loadComponent: () => import('./features/publico/no-encontrada.page').then((m) => m.NoEncontradaPage),
  },
];
