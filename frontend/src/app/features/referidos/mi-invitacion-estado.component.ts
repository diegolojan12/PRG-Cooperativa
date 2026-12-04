import { HttpClient } from '@angular/common/http';
import { Component, OnInit, computed, inject, signal } from '@angular/core';
import { RouterLink } from '@angular/router';
import { firstValueFrom } from 'rxjs';
import { SessionStore } from '../../core/auth/session.store';
import { EstadoReferido, EtapaReferido } from '../../core/models/domain';
import { AgenciasCercanasComponent } from '../../shared/agencias/agencias-cercanas.component';
import { Etapa, LineaEtapasComponent } from '../../shared/etapas/linea-etapas.component';

interface MiInvitacion {
  socio: string;
  estado: EstadoReferido;
  causa: string | null;
  progreso: EtapaReferido[];
}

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

/**
 * Seguimiento de la invitación para la persona referida (Inicial → En revisión → Exitoso),
 * en su propio panel. La cuenta de ahorro se abre en persona, en una agencia. No se muestra si la cuenta no llegó por una invitación.
 */
@Component({
  selector: 'app-mi-invitacion-estado',
  imports: [RouterLink, LineaEtapasComponent, AgenciasCercanasComponent],
  template: `
    @if (datos(); as d) {
      <section class="cm-card cm-invite-status" aria-labelledby="miInvitacionTitulo">
        <header>
          <h2 id="miInvitacionTitulo">Tu invitación de {{ d.socio }}</h2>
          <p>{{ resumen() }}</p>
        </header>
        <app-linea-etapas [etapas]="etapas()" etiqueta="Etapas de tu invitación" />
        @if (d.estado === 'INICIAL' || d.estado === 'EN_REVISION') {
          <p class="cm-invite-correo">
            Al abrir tu cuenta, da este mismo correo: <strong>{{ correo() }}</strong>. Así la
            reconocemos sola y completas tu invitación.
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
  private http = inject(HttpClient);
  private sesion = inject(SessionStore);
  readonly correo = computed(() => this.sesion.usuario()?.correo ?? '');
  readonly datos = signal<MiInvitacion | null>(null);

  readonly etapas = computed<Etapa[]>(() =>
    (this.datos()?.progreso ?? []).map((e) => {
      const t = TEXTOS[e.clave];
      const fallida = e.clave === 'RECHAZADO';
      return {
        titulo: t.titulo,
        detalle: fallida ? (this.datos()?.causa ?? undefined) : e.estado === 'EN_CURSO' ? t.enCurso : e.estado === 'HECHA' ? t.hecha : undefined,
        estado: fallida ? 'FALLIDA' : e.estado,
        fecha: e.fecha,
      };
    }),
  );

  /** Frase corta con lo que falta, para leer el estado sin recorrer las etapas. */
  readonly resumen = computed(() => {
    switch (this.datos()?.estado) {
      case 'INICIAL':
        return 'Ya diste el primer paso. El siguiente es abrir tu cuenta de ahorro en una agencia de la Cooperativa.';
      case 'EN_REVISION':
        return 'Vas en el paso 2 de 3: abre tu cuenta de ahorro en una agencia de la Cooperativa para completar la invitación.';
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
      this.datos.set(await firstValueFrom(this.http.get<MiInvitacion | null>('/api/mi-invitacion')));
    } catch {
      this.datos.set(null); // sin invitación o sin conexión: la tarjeta simplemente no aparece
    }
  }
}
