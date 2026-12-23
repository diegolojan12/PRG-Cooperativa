import { Component, OnInit, computed, inject, signal } from '@angular/core';
import { RouterLink } from '@angular/router';
import { firstValueFrom } from 'rxjs';
import { SessionStore } from '../../core/auth/session.store';
import { EtapaReferido } from '../../core/models/domain';
import { AgenciasCercanasComponent } from '../../shared/agencias/agencias-cercanas.component';
import { Etapa, LineaEtapasComponent } from '../../shared/etapas/linea-etapas.component';
import { MiInvitacion, ReferidosApi } from './referidos.api';

/** Textos de cada etapa vistos por la persona referida (en primera persona). */
const TEXTOS: Record<EtapaReferido['clave'], { titulo: string; enCurso?: string; hecha: string }> = {
  INICIAL: { titulo: 'Te registraste en SUMA', hecha: 'Tu perfil quedó creado.' },
  EN_REVISION: {
    titulo: 'Abre tu cuenta de ahorro',
    enCurso: 'Acércate a una agencia de la Cooperativa: la cuenta se abre en persona.',
    hecha: 'La Cooperativa confirmó tu cuenta.',
  },
  EXITOSO: { titulo: 'Invitación exitosa', hecha: 'Tú y quien te invitó reciben sus puntos.' },
  RECHAZADO: { titulo: 'Invitación no completada', hecha: '' },
};

/** Textos para quien se registró sin invitación: el mismo camino, sin socio que invita. */
const SIN_INVITACION: Partial<typeof TEXTOS> = {
  INICIAL: { titulo: 'Te registraste en SUMA', hecha: 'Tu perfil quedó creado.' },
  EN_REVISION: {
    titulo: 'Verifica tu cuenta de la Cooperativa',
    enCurso: 'Con tu cédula y tu fecha de nacimiento. Si aún no tienes cuenta, se abre en persona en una agencia.',
    hecha: 'La Cooperativa confirmó tu cuenta.',
  },
  EXITOSO: { titulo: 'Invita y canjea', hecha: 'Ya puedes invitar y canjear tus puntos.' },
};

/**
 * Seguimiento de la invitación para la persona referida (Inicial → En revisión → Exitoso),
 * en su propio panel. La cuenta de ahorro se abre en persona, en una agencia. Quien se registró sin invitación ve el mismo camino mientras su cuenta no esté reconocida.
 */
@Component({
  selector: 'app-mi-invitacion-estado',
  imports: [RouterLink, LineaEtapasComponent, AgenciasCercanasComponent],
  template: `
    @if (datos(); as d) {
      <section class="cm-card cm-invite-status" aria-labelledby="miInvitacionTitulo">
        <header>
          <h2 id="miInvitacionTitulo">
            {{ d.socio ? 'Tu invitación de ' + d.socio : 'Verifica tu cuenta de la Cooperativa' }}
          </h2>
          <p>{{ resumen() }}</p>
        </header>
        <app-linea-etapas [etapas]="etapas()" etiqueta="Etapas de tu invitación" />
        @if (d.estado === 'INICIAL' || d.estado === 'EN_REVISION') {
          <p class="cm-invite-correo">
            @if (completa()) {
              Abre tu cuenta con la misma cédula que diste en SUMA. Consultamos a la Cooperativa varias veces al día para
              reconocerla{{ d.socio ? ' y completar tu invitación' : ' y que ya puedas invitar' }}.
            } @else if (d.socio) {
              Falta tu cédula: sin ella la Cooperativa no puede confirmar tu cuenta.
              <a routerLink="/panel/perfil">Registrar mi cédula</a>
            } @else {
              Es opcional: puedes aprender, jugar y ganar puntos sin ella. Sirve para invitar y canjear.
              <a routerLink="/panel/perfil">Verificar mi cuenta</a>
            }
          </p>
          <app-agencias-cercanas />
        } @else if (d.estado === 'EXITOSO') {
          <a class="cm-cta" routerLink="/panel/puntos">Ver mis puntos</a>
        }
      </section>
    }
  `,
})
export class MiInvitacionEstadoComponent implements OnInit {
  private api = inject(ReferidosApi);
  private sesion = inject(SessionStore);
  readonly completa = computed(() => !!this.sesion.usuario()?.identidadCompleta);
  readonly datos = signal<MiInvitacion | null>(null);

  readonly etapas = computed<Etapa[]>(() =>
    (this.datos()?.progreso ?? []).map((e) => {
      const t = this.datos()?.socio ? TEXTOS[e.clave] : (SIN_INVITACION[e.clave] ?? TEXTOS[e.clave]);
      const fallida = e.clave === 'RECHAZADO';
      return {
        titulo: t.titulo,
        detalle: fallida ? (this.datos()?.causa ?? undefined) : e.estado === 'EN_CURSO' ? t.enCurso : e.estado === 'HECHA' ? t.hecha : undefined,
        estado: fallida ? 'FALLIDA' : e.estado,
        fecha: e.fecha,
        // Si la cuenta no aparece, casi siempre es un dato mal escrito: se revisa desde aquí.
        ...(e.clave === 'EN_REVISION' && e.estado === 'EN_CURSO' && this.completa()
          ? { enlace: { texto: 'Revisar mi cédula y fecha de nacimiento', ruta: '/panel/perfil' } }
          : {}),
      };
    }),
  );

  /** Frase corta con lo que falta, para leer el estado sin recorrer las etapas. */
  readonly resumen = computed(() => {
    switch (this.datos()?.estado) {
      case 'EN_REVISION':
        if (!this.datos()?.socio)
          return this.completa()
            ? 'Aún no encontramos una cuenta activa con tus datos. Ábrela en una agencia y la reconoceremos.'
            : 'Ya eres parte de la comunidad. Si tienes una cuenta en la Cooperativa, verifícala cuando quieras.';
        return 'Vas en el paso 2 de 3: abre tu cuenta de ahorro en una agencia de la Cooperativa para completar la invitación.';
      case 'INICIAL':
        return 'Ya diste el primer paso. El siguiente es abrir tu cuenta de ahorro en una agencia de la Cooperativa.';
      case 'EXITOSO':
        return '¡Completaste tu invitación! Ya eres parte de la Cooperativa.';
      case 'RECHAZADO':
        return 'Tu invitación no se completó. Escríbenos desde el Centro de ayuda si tienes dudas.';
      default:
        return '';
    }
  });

  async ngOnInit(): Promise<void> {
    try {
      this.datos.set(await firstValueFrom(this.api.miInvitacion()));
    } catch {
      this.datos.set(null); // sin invitación o sin conexión: la tarjeta simplemente no aparece
    }
  }
}
