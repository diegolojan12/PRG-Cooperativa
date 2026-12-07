import { HttpClient } from '@angular/common/http';
import { Component, OnInit, computed, inject, signal } from '@angular/core';
import { firstValueFrom } from 'rxjs';
import { SessionStore } from '../../core/auth/session.store';
import { IconComponent } from '../../shared/icon/icon.component';

interface Pregunta {
  pregunta: string;
  respuesta: string;
}

/** Módulos de contenidos que administra el gestor (capacitaciones, juegos, publicaciones…). */
const MODULOS_CONTENIDO = ['aprende', 'juegos', 'retos', 'bienestar', 'publicaciones'];

const REFERIDOS: Pregunta[] = [
  {
    pregunta: '¿Cómo registro un referido?',
    respuesta:
      'Selecciona “Nuevo referido”: verás tu código QR, tu enlace y botones para compartirlo por WhatsApp, Facebook u otras apps. Si prefieres que la cooperativa contacte a esa persona, elige “Registrar sus datos”, completa su nombre, correo y celular, y confirma que tienes su autorización.',
  },
  {
    pregunta: '¿Qué significa cada estado?',
    respuesta:
      'Inicial: la persona aún no crea su cuenta en SUMA. En revisión: ya tiene su perfil y debe abrir su cuenta de ahorro en una agencia de la Cooperativa (es en persona). Exitoso: la Cooperativa registró su cuenta y ambos reciben sus puntos. Rechazado: no se cumplió un requisito, con la causa a la vista. Nadie cambia el estado a mano.',
  },
  {
    pregunta: '¿Puedo editar o dar de baja un referido?',
    respuesta:
      'Puedes editarlo mientras esté en Inicial y aún no haya creado su cuenta en SUMA. La baja lo oculta del listado, pero su historial se conserva.',
  },
];

const PUNTOS: Pregunta = {
  pregunta: '¿Cómo se calculan mis puntos?',
  respuesta:
    'Recibes puntos por cada referido exitoso, según los valores que define la administración o la campaña vigente. El canje de recompensas llegará en una próxima versión.',
};

const CONTENIDOS: Pregunta[] = [
  {
    pregunta: '¿Qué puedo hacer como gestor de contenidos?',
    respuesta:
      'Publicas y mantienes capacitaciones, talleres, juegos y material educativo para la comunidad. Ves solo las secciones que tu rol tiene asignadas.',
  },
  {
    pregunta: '¿Por qué algunas secciones dicen “Próximamente”?',
    respuesta:
      'Son secciones que ya forman parte de tu rol, pero cuya pantalla se habilitará en una próxima versión. Mientras tanto, el resumen muestra datos de ejemplo para que conozcas cómo se verá.',
  },
  {
    pregunta: '¿Puedo ver reportes o datos de los socios?',
    respuesta:
      'No. Los reportes generales, los usuarios y los referidos los gestiona la administración. En tu resumen verás los indicadores de tus propios contenidos.',
  },
];

const CUENTA: Pregunta[] = [
  {
    pregunta: '¿Por qué se cerró mi sesión?',
    respuesta:
      'Por seguridad, la sesión se cierra tras 15 minutos sin actividad. Tras 5 intentos fallidos de contraseña, la cuenta se bloquea 15 minutos.',
  },
  {
    pregunta: '¿Cómo recupero mi contraseña?',
    respuesta:
      'En la pantalla de inicio de sesión selecciona “¿Olvidaste tu contraseña?”. El enlace vence en 30 minutos y solo funciona una vez. Al actualizarla se cierran tus sesiones anteriores.',
  },
  {
    pregunta: '¿Por qué no veo algunos módulos?',
    respuesta: 'El menú depende de tu rol (Socio, Gestor de contenidos o Administrador) y de los permisos asignados.',
  },
];

/** Centro de ayuda: las preguntas dependen de los módulos que la persona tiene asignados. */
@Component({
  selector: 'app-ayuda-page',
  imports: [IconComponent],
  templateUrl: './ayuda.page.html',
})
export class AyudaPage implements OnInit {
  private http = inject(HttpClient);
  private session = inject(SessionStore);
  readonly contacto = signal('');

  readonly preguntas = computed<Pregunta[]>(() => {
    const usuario = this.session.usuario();
    const modulos = new Set((usuario?.menu ?? []).map((m) => m.id));
    const lista: Pregunta[] = [];
    if (modulos.has('referidos')) lista.push(...REFERIDOS);
    if (modulos.has('puntos')) lista.push(PUNTOS);
    if (!usuario?.esAdmin && MODULOS_CONTENIDO.some((m) => modulos.has(m))) lista.push(...CONTENIDOS);
    return [...lista, ...CUENTA];
  });

  ngOnInit(): void {
    void firstValueFrom(this.http.get<{ contacto: string }>('/api/ayuda'))
      .then((r) => this.contacto.set(r.contacto))
      .catch(() => null);
  }
}
