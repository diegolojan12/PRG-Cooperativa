import { DatePipe, DecimalPipe } from '@angular/common';
import { HttpClient } from '@angular/common/http';
import { Component, OnInit, inject, signal } from '@angular/core';
import { RouterLink } from '@angular/router';
import { firstValueFrom } from 'rxjs';
import { SessionStore } from '../../core/auth/session.store';
import { leerError } from '../../core/http/api-error';
import { CampaniaVigente, PaginaPuntos } from '../../core/models/domain';
import { IconComponent } from '../../shared/icon/icon.component';
import { PaginadorComponent } from '../../shared/paginador/paginador.component';
import { ReferidosApi } from '../referidos/referidos.api';

/**
 * Mis puntos (HU-028 · RF-12-3, RF-12-4): saldo disponible y acumulado por separado, e historial
 * de 20 movimientos por página del más reciente al más antiguo. Incluye las campañas vigentes
 * de la provincia (HU-027) para saber cuánto se gana por referir.
 */
@Component({
  selector: 'app-puntos-page',
  imports: [DatePipe, DecimalPipe, RouterLink, IconComponent, PaginadorComponent],
  template: `
    <div class="s-page-heading">
      <div>
        <span class="s-eyebrow muted">TU ESPACIO SUMA</span>
        <h1>Mis puntos</h1>
        <p>Cada actividad confirmada suma a tu saldo.</p>
      </div>
    </div>

    @if (error()) {
      <div class="s-inline-empty" role="alert">
        {{ error() }}
        <button type="button" class="s-secondary" (click)="cargar(pagina())">Volver a intentar</button>
      </div>
    }

    @if (datos(); as d) {
      <section class="s-points-summary" aria-label="Saldo de puntos">
        <div>
          <span>Saldo disponible</span>
          <strong>{{ d.disponible | number }} pts</strong>
          <small>Lo que puedes usar en canjes.</small>
        </div>
        <div>
          <span>Puntos acumulados</span>
          <strong>{{ d.acumulado | number }} pts</strong>
          <small>Todo lo que has ganado desde que te uniste.</small>
        </div>
      </section>
    }

    @if (campanias().length) {
      <section class="s-card s-settings" aria-labelledby="campVigTitulo">
        <h2 id="campVigTitulo">Campañas vigentes en tu provincia</h2>
        <ul class="s-campaign-list">
          @for (c of campanias(); track c.id) {
            <li>
              <span class="s-feature-icon yellow"><app-icon name="campania" /></span>
              <div>
                <strong>{{ c.titulo }}</strong>
                <small
                  >Por cada referido aprobado: tú <b>{{ c.puntosSocio }} pts</b>, tu referido
                  <b>{{ c.puntosReferido }} pts</b> · hasta el
                  {{ c.fin + 'T12:00:00' | date: 'dd/MM/yyyy' }}</small
                >
              </div>
            </li>
          }
        </ul>
        @if (session.puede('referidos')) {
          <a class="s-text-link" routerLink="/panel/referidos">Invitar ahora <app-icon name="arrow" /></a>
        }
      </section>
    }

    <section class="s-card s-table-card" aria-labelledby="historialTitulo">
      <h2 id="historialTitulo" class="s-card-title">Historial de movimientos</h2>
      <div class="s-table-scroll" [attr.aria-busy]="cargando()">
        <table>
          <caption class="s-sr-only">
            Movimientos de puntos, 20 por página, del más reciente al más antiguo.
          </caption>
          <thead>
            <tr>
              <th scope="col">Fecha</th>
              <th scope="col">Detalle</th>
              <th scope="col" class="s-align-right">Puntos</th>
            </tr>
          </thead>
          <tbody>
            @for (m of datos()?.items ?? []; track m.clave) {
              <tr>
                <td class="s-nowrap">{{ m.fecha | date: 'dd/MM/yyyy HH:mm' : '-0500' }}</td>
                <td>{{ m.detalle }}</td>
                <td class="s-align-right">
                  <span [class]="m.cantidad >= 0 ? 's-amount-positive' : 's-amount-negative'"
                    >{{ m.cantidad >= 0 ? '+' : '' }}{{ m.cantidad | number }}</span
                  >
                </td>
              </tr>
            } @empty {
              <tr>
                <td colspan="3">
                  <div class="s-empty">
                    <app-icon name="points" />
                    @if (cargando()) {
                      <h3>Cargando tus movimientos…</h3>
                    } @else {
                      <h3>Aún no tienes movimientos</h3>
                      <p>Cuando se apruebe tu primer referido verás aquí tus puntos.</p>
                    }
                  </div>
                </td>
              </tr>
            }
          </tbody>
        </table>
      </div>
      @if (datos(); as d) {
        <app-paginador
          [pagina]="d.pagina"
          [total]="d.total"
          [porPagina]="d.porPagina"
          (cambiar)="cargar($event)"
        />
      }
    </section>
  `,
})
export class PuntosPage implements OnInit {
  private http = inject(HttpClient);
  private referidos = inject(ReferidosApi);
  protected session = inject(SessionStore);

  readonly datos = signal<PaginaPuntos | null>(null);
  readonly campanias = signal<CampaniaVigente[]>([]);
  readonly pagina = signal(1);
  readonly cargando = signal(true);
  readonly error = signal('');

  ngOnInit(): void {
    void this.cargar(1);
    if (this.session.puede('referidos'))
      firstValueFrom(this.referidos.campaniasVigentes())
        .then((r) => this.campanias.set(r.items))
        .catch(() => this.campanias.set([]));
  }

  async cargar(pagina: number): Promise<void> {
    this.pagina.set(pagina);
    this.cargando.set(true);
    this.error.set('');
    try {
      this.datos.set(
        await firstValueFrom(
          this.http.get<PaginaPuntos>('/api/puntos', { params: { pagina: String(pagina) } }),
        ),
      );
    } catch (error) {
      this.error.set(leerError(error).mensaje);
    } finally {
      this.cargando.set(false);
    }
  }
}
