import { DatePipe, DecimalPipe } from '@angular/common';
import { Component, OnInit, computed, inject, signal } from '@angular/core';
import { RouterLink } from '@angular/router';
import { firstValueFrom } from 'rxjs';
import { leerError } from '../../core/http/api-error';
import { AvisoService } from '../../core/ui/aviso.service';
import { IconComponent } from '../../shared/icon/icon.component';
import { ModalComponent } from '../../shared/modal/modal.component';
import { EnvioFormulario } from '../../shared/envio-formulario';
import { Canje, Catalogo, Premio, RecompensasApi, TONO_CANJE } from './recompensas.api';

/** Recompensas del socio: catálogo, canje con confirmación, favoritos, meta e historial (HU-044, 045, 058). */
@Component({
  selector: 'app-recompensas-page',
  imports: [DatePipe, DecimalPipe, RouterLink, IconComponent, ModalComponent],
  template: `
    <div class="s-page-heading">
      <div>
        <span class="s-eyebrow muted">TU ESPACIO SUMA</span>
        <h1>Recompensas</h1>
        <p>Canjea tus puntos y retira tu premio en tu agencia.</p>
      </div>
    </div>
    @if (error()) {
      <div class="s-inline-empty" role="alert">
        {{ error() }} <button type="button" class="s-secondary" (click)="cargar()">Volver a intentar</button>
      </div>
    }
    @if (datos(); as d) {
      <section class="g-card r-saldo" aria-label="Tu saldo">
        <div>
          <p>Puntos para canjear</p>
          <strong>{{ d.saldo | number }} pts</strong>
          <small>Vencen en {{ d.temporada?.diasRestantes }} día(s), al cerrar la {{ d.temporada?.nombre }}.</small>
        </div>
        @if (d.meta; as m) {
          <div>
            <div class="g-nivel-top">
              <span>Tu meta: {{ m.nombre }}</span>
              <button type="button" class="cm-mini" [disabled]="envio.ocupado()" (click)="elegirMeta(null)">Quitar meta</button>
            </div>
            <div
              class="g-barra"
              [attr.data-tono]="m.faltan ? null : 'ok'"
              role="progressbar"
              aria-valuemin="0"
              aria-valuemax="100"
              [attr.aria-valuenow]="m.progreso"
              aria-label="Avance hacia tu meta"
            >
              <span [style.width.%]="m.progreso"></span>
            </div>
            <small>{{ m.faltan ? 'Te faltan ' + (m.faltan | number) + ' puntos.' : '¡Ya tienes los puntos!' }}</small>
          </div>
        }
      </section>
      @if (!d.puedeCanjear) {
        <p class="g-aviso">
          <app-icon name="lucide-candado" />
          <span>Para canjear necesitas tu cuenta de ahorro de la Cooperativa. <a routerLink="/panel/perfil">Verificar mi cuenta</a></span>
        </p>
      }
      <div class="g-tabs" role="tablist" aria-label="Secciones de recompensas">
        @for (t of pestanas(); track t.id) {
          <button type="button" role="tab" [attr.aria-selected]="ver() === t.id" (click)="ver.set(t.id)">{{ t.etiqueta }}</button>
        }
      </div>

      @if (ver() !== 'canjes') {
        <div class="g-grid" [attr.aria-busy]="cargando()">
          @for (p of premios(); track p.id) {
            <article class="g-card r-premio">
              <div class="r-foto">
                @if (p.imagenId) {
                  <img [src]="'/api/v1/archivos/' + p.imagenId" [alt]="p.nombre" loading="lazy" />
                } @else {
                  <app-icon name="lucide-regalo" />
                }
                <button
                  type="button"
                  class="r-favorito"
                  [attr.aria-pressed]="p.favorito"
                  [attr.aria-label]="'Favorito: ' + p.nombre"
                  (click)="alternarFavorito(p)"
                >
                  <app-icon name="heart" />
                </button>
              </div>
              <h2>{{ p.nombre }}</h2>
              <p>{{ p.descripcion }}</p>
              <div class="g-meta">
                <span><app-icon name="points" />{{ p.costo | number }} pts</span>
                <span>{{ p.stock }} disponible(s)</span>
              </div>
              <div class="g-acciones">
                <button type="button" class="s-primary" [disabled]="!d.puedeCanjear || !!p.faltan" (click)="elegido.set(p)">
                  {{ p.faltan ? 'Te faltan ' + (p.faltan | number) + ' pts' : 'Canjear' }}
                </button>
                @if (d.meta?.id === p.id) {
                  <span class="g-pill" data-tono="marca"><app-icon name="lucide-objetivo" />Tu meta</span>
                } @else {
                  <button type="button" class="s-secondary" [disabled]="envio.ocupado()" (click)="elegirMeta(p)">Elegir como meta</button>
                }
              </div>
            </article>
          } @empty {
            <div class="s-empty">
              <app-icon name="lucide-regalo" />
              <h3>{{ ver() === 'favoritos' ? 'Aún no tienes favoritos' : 'No hay premios disponibles' }}</h3>
              <p>{{ ver() === 'favoritos' ? 'Toca el corazón de un premio para guardarlo aquí.' : 'Vuelve pronto: se agregan premios nuevos.' }}</p>
            </div>
          }
        </div>
      } @else {
        <ul class="g-lista">
          @for (c of canjes(); track c.id) {
            <li>
              <div>
                <strong>{{ c.premio }}</strong>
                <small
                  >{{ c.creadoEn | date: 'dd/MM/yyyy · HH:mm' : '-0500' }} · {{ c.costo | number }} pts · Código
                  <b class="r-codigo">{{ c.codigo }}</b></small
                >
              </div>
              <span class="g-pill" [attr.data-tono]="tonos[c.estado]">{{ d.estados[c.estado] }}</span>
            </li>
          } @empty {
            <li>
              <div><strong>Aún no tienes canjes</strong><small>Elige un premio del catálogo para empezar.</small></div>
            </li>
          }
        </ul>
      }
    } @else if (cargando()) {
      <div class="s-loading" role="status"><span class="s-spinner"></span>Cargando premios…</div>
    }

    @if (elegido(); as p) {
      <app-modal [ocupado]="envio.ocupado()" (cerrar)="elegido.set(null)">
        <span class="s-feature-icon yellow"><app-icon name="lucide-regalo" /></span>
        <h2 id="dialogTitle">¿Canjear {{ p.nombre }}?</h2>
        <p>
          Usarás <strong>{{ p.costo | number }} puntos</strong> y te quedarán {{ (datos()?.saldo ?? 0) - p.costo | number }}. El canje no se
          puede deshacer.
        </p>
        <div class="s-form-actions">
          <button type="button" class="s-secondary" [disabled]="envio.ocupado()" (click)="elegido.set(null)">Cancelar</button>
          <button type="button" class="s-primary" [disabled]="envio.ocupado()" (click)="canjear(p)">
            {{ envio.ocupado() ? 'Canjeando…' : 'Confirmar canje' }}
          </button>
        </div>
      </app-modal>
    }
    @if (comprobante(); as c) {
      <app-modal (cerrar)="comprobante.set(null)">
        <span class="s-feature-icon yellow"><app-icon name="check" /></span>
        <h2 id="dialogTitle">¡Canje registrado!</h2>
        <p>{{ c.premio }} · {{ c.costo | number }} puntos</p>
        <p class="r-comprobante">
          <small>Código de retiro</small><strong class="r-codigo">{{ c.codigo }}</strong>
        </p>
        <p>Te avisaremos cuando esté listo. Lleva tu cédula y este código a tu agencia.</p>
        <div class="s-form-actions">
          <button type="button" class="s-primary" (click)="comprobante.set(null); ver.set('canjes')">Ver mis canjes</button>
        </div>
      </app-modal>
    }
  `,
})
export class RecompensasPage implements OnInit {
  private api = inject(RecompensasApi);
  readonly envio = new EnvioFormulario(inject(AvisoService));
  readonly tonos = TONO_CANJE;
  readonly datos = signal<Catalogo | null>(null);
  readonly canjes = signal<Canje[]>([]);
  readonly cargando = signal(true);
  readonly error = signal('');
  readonly ver = signal<'catalogo' | 'favoritos' | 'canjes'>('catalogo');
  readonly elegido = signal<Premio | null>(null);
  readonly comprobante = signal<Canje | null>(null);
  readonly premios = computed(() => (this.datos()?.items ?? []).filter((p) => this.ver() !== 'favoritos' || p.favorito));
  readonly pestanas = computed(() => [
    { id: 'catalogo' as const, etiqueta: 'Catálogo' },
    { id: 'favoritos' as const, etiqueta: `Favoritos (${this.datos()?.items.filter((p) => p.favorito).length ?? 0})` },
    { id: 'canjes' as const, etiqueta: `Mis canjes (${this.canjes().length})` },
  ]);

  ngOnInit(): void {
    void this.cargar();
  }
  async cargar(): Promise<void> {
    this.cargando.set(true);
    this.error.set('');
    try {
      const [d, c] = await Promise.all([firstValueFrom(this.api.catalogo()), firstValueFrom(this.api.misCanjes())]);
      this.datos.set(d);
      this.canjes.set(c.items);
    } catch (e) {
      this.error.set(leerError(e).mensaje);
    } finally {
      this.cargando.set(false);
    }
  }
  async canjear(p: Premio): Promise<void> {
    const c = await this.envio.enviar(this.api.canjear(p.id));
    this.elegido.set(null);
    if (c) this.comprobante.set(c);
    void this.cargar();
  }
  async alternarFavorito(p: Premio): Promise<void> {
    const r = await this.envio.enviar(this.api.favorito(p.id, !p.favorito));
    if (r) this.datos.update((d) => d && { ...d, items: d.items.map((x) => (x.id === p.id ? { ...x, ...r } : x)) });
  }
  async elegirMeta(p: Premio | null): Promise<void> {
    const r = await this.envio.enviar(
      this.api.meta(p?.id ?? null),
      p ? `Tu meta es ${p.nombre}. Te avisamos al alcanzarla.` : 'Quitamos tu meta.',
    );
    if (r) this.datos.update((d) => d && { ...d, meta: r.meta });
  }
}
