import { DatePipe, DecimalPipe } from '@angular/common';
import { HttpClient } from '@angular/common/http';
import { Component, OnInit, computed, inject, signal } from '@angular/core';
import { RouterLink } from '@angular/router';
import { firstValueFrom } from 'rxjs';
import { SessionStore } from '../../core/auth/session.store';
import { leerError } from '../../core/http/api-error';
import { CampaniaVigente, PaginaPuntos } from '../../core/models/domain';
import { IconComponent } from '../../shared/icon/icon.component';
import { ModalComponent } from '../../shared/modal/modal.component';
import { GuayacanArbolComponent, etapaDeNivel } from '../sprint4/guayacan-arbol.component';
import { NivelesGuayacanComponent } from '../sprint4/niveles-guayacan.component';
import { PaginadorComponent } from '../../shared/paginador/paginador.component';
import { ReferidosApi } from '../referidos/referidos.api';
import { FilaRanking, Nivel, ResumenPuntos, Sprint4Api } from '../sprint4/sprint4.api';

/**
 * Mis puntos (HU-028 · RF-12-3, RF-12-4): saldo disponible y acumulado por separado, e historial
 * de 20 movimientos por página del más reciente al más antiguo. Incluye las campañas vigentes
 * de la provincia (HU-027) para saber cuánto se gana por referir.
 */
@Component({
  selector: 'app-puntos-page',
  imports: [DatePipe, DecimalPipe, RouterLink, IconComponent, ModalComponent, NivelesGuayacanComponent, GuayacanArbolComponent, PaginadorComponent],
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

    @if (resumen(); as r) {
      <section class="g-temporada" [attr.data-urgente]="r.temporada.diasRestantes <= 7" aria-label="Campaña de premios">
        <span class="s-feature-icon yellow"><app-icon name="lucide-objetivo" /></span>
        <div>
          <strong>{{ r.temporada.nombre }}</strong>
          <p>
            Tus puntos de esta campaña vencen el {{ r.temporada.ultimoDia + 'T12:00:00' | date: 'dd/MM/yyyy' }}.
            Úsalos antes de que termine.
          </p>
        </div>
        <span class="g-dias">
          <app-icon name="lucide-reloj-arena" />
          <span>
            Quedan <strong>{{ r.temporada.diasRestantes }} {{ r.temporada.diasRestantes === 1 ? 'día' : 'días' }}</strong>
          </span>
        </span>
      </section>

      <div class="g-grid g-grid--nivel g-seccion">
        <section class="g-card g-nivel" aria-labelledby="nivelTitulo">
          <div class="g-nivel__cabeza">
            <app-guayacan-arbol [cerca]="true" [etapa]="etapaActual()" [etiqueta]="'Tu guayacán en la etapa ' + (r.nivel.actual?.nombre ?? 'semilla')" />
            <div>
              <h2 id="nivelTitulo" class="g-nivel-titulo">Tu nivel</h2>
              <div class="g-nivel-top">
                <strong>{{ r.nivel.actual?.nombre ?? 'Sin nivel' }}</strong>
                @if (r.nivel.siguiente; as sig) {
                  <span>Siguiente: {{ sig.nombre }}</span>
                }
              </div>
            </div>
          </div>
          <div class="g-barra" role="progressbar" aria-valuemin="0" aria-valuemax="100" [attr.aria-valuenow]="r.nivel.progreso" aria-label="Avance al siguiente nivel">
            <span [style.width.%]="r.nivel.progreso"></span>
          </div>
          <p>
            @if (r.nivel.siguiente) {
              Te faltan <strong>{{ r.nivel.faltan | number }} pts</strong> acumulados para subir.
            } @else {
              ¡Llegaste al nivel más alto!
            }
          </p>
          <button type="button" class="s-secondary g-nivel-ver" (click)="abrirNiveles()">
            <app-icon name="lucide-brote" />Ver todos los niveles
          </button>
        </section>
        <section class="g-card" aria-labelledby="rankTitulo">
          <h2 id="rankTitulo">Ranking de la campaña</h2>
          <ol class="g-ranking">
            @for (f of ranking(); track f.posicion) {
              <li [attr.data-yo]="f.yo">
                <b>{{ f.posicion }}</b>
                <span>{{ f.yo ? 'Tú' : f.nombre }}<small>{{ f.nivel }}</small></span>
                <span>{{ f.puntos | number }} pts</span>
              </li>
            } @empty {
              <li><span></span><span>Aún no hay puntos en esta campaña.</span></li>
            }
          </ol>
          @if (!perfilPublico()) {
            <small class="g-nota">No apareces en el ranking porque tu perfil es privado. Puedes cambiarlo en <a routerLink="/panel/perfil">Mi perfil</a>.</small>
          }
        </section>
      </div>

      <section class="g-card g-seccion" aria-labelledby="insTitulo">
        <h2 id="insTitulo">Mis insignias</h2>
        @if (r.insignias.length) {
          <ul class="g-insignias">
            @for (i of r.insignias; track i.id) {
              <li>
                <span><app-icon [name]="i.icono" /></span>
                <strong>{{ i.nombre }}</strong>
                <small>{{ i.descripcion }}</small>
              </li>
            }
          </ul>
        } @else {
          <p>Participa en trivias, capacitaciones y talleres para ganar tu primera insignia.</p>
        }
      </section>
    }

    @if (datos(); as d) {
      <section class="g-saldos" aria-label="Saldo de puntos">
        <article class="g-saldo g-saldo--disponible">
          <div class="g-saldo__top">
            <span class="g-saldo__icono"><app-icon name="lucide-monedas" /></span>
            <span class="g-saldo__tag">Para canjear</span>
          </div>
          <p class="g-saldo__valor">{{ d.disponible | number }} <span>pts</span></p>
          <h2>Saldo disponible</h2>
          <p>Puntos de la campaña actual que puedes usar en canjes.</p>
          <a class="g-saldo__link" routerLink="/panel/recompensas">Ver recompensas <app-icon name="arrow" /></a>
        </article>
        <article class="g-saldo g-saldo--acumulado">
          <div class="g-saldo__top">
            <span class="g-saldo__icono"><app-icon name="lucide-medalla" /></span>
            <span class="g-saldo__tag">Desde que te uniste</span>
          </div>
          <p class="g-saldo__valor">{{ d.acumulado | number }} <span>pts</span></p>
          <h2>Puntos acumulados</h2>
          <p>Todo lo que has ganado. Con ellos subes de nivel y no vencen.</p>
        </article>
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

    @if (verNiveles()) {
      <app-modal idTitulo="nivelesTitulo" (cerrar)="verNiveles.set(false)">
        <h2 id="nivelesTitulo" tabindex="-1">Así crece tu guayacán</h2>
        <p class="g-arbol__intro">
          El guayacán es el árbol que pinta de amarillo los bosques secos de Loja. Cada nivel de SUMA es una etapa de su
          crecimiento: elige uno para verlo.
        </p>
        <app-niveles-guayacan [niveles]="niveles()" [acumulado]="datos()?.acumulado ?? resumen()?.acumulado ?? 0" />
      </app-modal>
    }
  `,
})
export class PuntosPage implements OnInit {
  private http = inject(HttpClient);
  private referidos = inject(ReferidosApi);
  protected session = inject(SessionStore);

  private sprint4 = inject(Sprint4Api);
  readonly datos = signal<PaginaPuntos | null>(null);
  readonly resumen = signal<ResumenPuntos | null>(null);
  readonly ranking = signal<FilaRanking[]>([]);
  readonly perfilPublico = signal(true);
  readonly campanias = signal<CampaniaVigente[]>([]);
  readonly pagina = signal(1);
  readonly cargando = signal(true);
  readonly error = signal('');
  readonly niveles = signal<Nivel[]>([]);
  readonly verNiveles = signal(false);
  /** Etapa del guayacán que corresponde al nivel actual del socio. */
  readonly etapaActual = computed(() => {
    const orden = [...this.niveles()].sort((a, b) => a.umbral - b.umbral);
    const indice = orden.findIndex((n) => n.nombre === this.resumen()?.nivel.actual?.nombre);
    return indice < 0 ? 0 : etapaDeNivel(indice, orden.length);
  });

  /** Abre el guayacán con todos los niveles y lleva el foco a su título. */
  async abrirNiveles(): Promise<void> {
    if (!this.niveles().length) await this.cargarNiveles();
    this.verNiveles.set(true);
    setTimeout(() => document.getElementById('nivelesTitulo')?.focus(), 30);
  }

  private async cargarNiveles(): Promise<void> {
    this.niveles.set(await firstValueFrom(this.sprint4.niveles()).catch(() => []));
  }

  ngOnInit(): void {
    void this.cargar(1);
    void this.cargarNiveles();
    firstValueFrom(this.sprint4.resumenPuntos())
      .then((r) => this.resumen.set(r))
      .catch(() => this.resumen.set(null));
    firstValueFrom(this.sprint4.ranking())
      .then((r) => {
        this.ranking.set(r.items);
        this.perfilPublico.set(r.perfilPublico);
      })
      .catch(() => this.ranking.set([]));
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
