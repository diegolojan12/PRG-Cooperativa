import { Component, OnInit, computed, inject, input, signal } from '@angular/core';
import { RouterLink } from '@angular/router';
import { firstValueFrom } from 'rxjs';
import { leerError } from '../../core/http/api-error';
import { AvisoService } from '../../core/ui/aviso.service';
import { IconComponent } from '../../shared/icon/icon.component';
import { EncuestaComponent } from './encuesta.component';
import { AprendizajeApi, Taller } from './aprendizaje.api';
import { EnvioFormulario } from '../../shared/envio-formulario';
import { duracion, fechaLarga } from '../../shared/fechas';
import { enfocar } from './aprendizaje.util';
import { ValoracionComponent } from './valoracion.component';

/**
 * Resumen de un taller para el socio (HU-042): fecha, modalidad, lugar o sesión en línea,
 * agenda, facilitador, cupos y valoración. Inscripción, anulación (hasta 24 h antes) y encuesta
 * tras asistir (HU-061). El enlace de la sesión virtual solo aparece al inscribirse.
 */
@Component({
  selector: 'app-taller-page',
  imports: [RouterLink, IconComponent, EncuestaComponent, ValoracionComponent],
  template: `
    <a class="a-volver" routerLink="/panel/aprende" [queryParams]="{ ver: 'talleres' }"><app-icon name="lucide-volver" />Capacitaciones y talleres</a>

    @if (error()) {
      <div class="s-inline-empty" role="alert">
        {{ error() }}
        <button type="button" class="s-secondary" (click)="cargar()">Volver a intentar</button>
      </div>
    }

    @if (taller(); as t) {
      <section class="a-hero" aria-labelledby="tallerTitulo">
        <div class="a-hero__texto">
          <p class="a-eyebrow">Taller {{ t.modalidad === 'VIRTUAL' ? 'virtual' : 'presencial' }}</p>
          <h1 id="tallerTitulo" tabindex="-1">{{ t.titulo }}</h1>
          <p class="a-hero__desc">{{ t.descripcion }}</p>
          <ul class="a-datos" aria-label="Datos del taller">
            <li><app-valoracion [valoracion]="t.valoracion ?? { promedio: 0, total: 0 }" /></li>
            <li><app-icon name="lucide-calendario" />{{ fechaLarga(t.fecha) }}</li>
            <li><app-icon name="clock" />{{ duracion(t.duracionMin) }}</li>
            <li><app-icon [name]="t.modalidad === 'VIRTUAL' ? 'lucide-video' : 'lucide-ubicacion'" />{{ t.lugar }}</li>
          </ul>

          @switch (situacion()) {
            @case ('cancelado') {
              <p class="g-pill" data-tono="apagado">Este taller se canceló</p>
            }
            @case ('asistio') {
              <p class="g-pill" data-tono="ok"><app-icon name="check" />Asististe a este taller</p>
            }
            @case ('falto') {
              <p class="g-pill" data-tono="apagado">No registramos tu asistencia</p>
            }
            @case ('inscrito') {
              <p class="g-pill" data-tono="ok"><app-icon name="check" />Estás inscrito · te recordaremos un día antes</p>
              <div class="a-acciones">
                @if (t.enlace) {
                  <a class="s-primary" [href]="t.enlace" target="_blank" rel="noopener">
                    <app-icon name="lucide-video" />Unirme a la sesión<span class="s-sr-only"> (se abre en otra pestaña)</span>
                  </a>
                } @else {
                  <a class="s-primary" [href]="mapa(t.lugar)" target="_blank" rel="noopener">
                    <app-icon name="lucide-ubicacion" />Cómo llegar<span class="s-sr-only"> (se abre en otra pestaña)</span>
                  </a>
                }
                @if (t.puedeAnular) {
                  <button type="button" class="s-secondary" [disabled]="envio.ocupado()" (click)="anular(t)">Anular inscripción</button>
                }
              </div>
              @if (!t.puedeAnular) {
                <p class="a-nota">Ya no puedes anular: faltan menos de 24 horas.</p>
              }
            }
            @default {
              <p class="a-nota"><app-icon name="usuarios" />{{ t.libres }} de {{ t.cupos }} cupos disponibles</p>
              <div class="a-acciones">
                <button type="button" class="s-primary" [disabled]="!t.libres || envio.ocupado()" (click)="inscribir(t)">
                  {{ envio.ocupado() ? 'Inscribiendo…' : t.libres ? 'Inscribirme' : 'Sin cupos' }}
                </button>
              </div>
              @if (t.modalidad === 'VIRTUAL') {
                <p class="a-nota">Al inscribirte verás aquí el enlace de la sesión.</p>
              }
            }
          }
        </div>
        <div class="a-hero__portada">
          @if (t.portada) {
            <img [src]="t.portada" alt="" width="640" height="360" />
          }
        </div>
      </section>

      <div class="a-columnas">
        <div class="a-principal">
          @if (t.agenda?.length) {
            <section class="a-bloque" aria-labelledby="agendaTitulo">
              <h2 id="agendaTitulo">Agenda</h2>
              <ol class="a-agenda">
                @for (a of t.agenda; track $index) {
                  <li>{{ a }}</li>
                }
              </ol>
            </section>
          }
          @if (situacion() === 'asistio' && !t.valorado) {
            <section class="a-bloque" aria-labelledby="valorarTitulo">
              <h2 id="valorarTitulo">¿Qué te pareció el taller?</h2>
              <app-encuesta actividad="TALLER" [actividadId]="t.id" [preguntas]="t.encuesta ?? []" [pasos]="true" id="encTaller" (enviada)="valorado()" />
            </section>
          }
        </div>
        <aside class="a-lateral" aria-labelledby="detalleTitulo">
          <h2 id="detalleTitulo">Detalles</h2>
          <dl class="a-detalles">
            <div><dt>Modalidad</dt><dd>{{ t.modalidad === 'VIRTUAL' ? 'Virtual, en vivo' : 'Presencial' }}</dd></div>
            <div><dt>{{ t.modalidad === 'VIRTUAL' ? 'Plataforma' : 'Lugar' }}</dt><dd>{{ t.lugar }}</dd></div>
            @if (t.facilitador) {
              <div><dt>Facilita</dt><dd>{{ t.facilitador }}</dd></div>
            }
            <div><dt>Duración</dt><dd>{{ duracion(t.duracionMin) }}</dd></div>
            <div><dt>Cupos</dt><dd>{{ t.cupos }} en total</dd></div>
            <div><dt>Puntos</dt><dd>Ganas puntos al registrar tu asistencia</dd></div>
          </dl>
        </aside>
      </div>
    }
  `,
})
export class TallerPage implements OnInit {
  private api = inject(AprendizajeApi);
  readonly envio = new EnvioFormulario(inject(AvisoService));
  readonly id = input.required<string>();
  readonly taller = signal<Taller | null>(null);
  readonly error = signal('');
  readonly fechaLarga = fechaLarga;
  readonly duracion = duracion;
  readonly situacion = computed(() => {
    const t = this.taller();
    if (!t) return '';
    if (t.miAsistencia === 'ASISTIO') return 'asistio';
    if (t.miAsistencia === 'NO_ASISTIO') return 'falto';
    if (t.estado === 'CANCELADO') return 'cancelado';
    return t.miEstado === 'INSCRITO' ? 'inscrito' : 'libre';
  });
  mapa = (lugar: string) => 'https://www.google.com/maps/search/?api=1&query=' + encodeURIComponent('Cooperativa Padre Julián Lorente ' + lugar);

  ngOnInit(): void {
    void this.cargar(true);
  }

  async cargar(enfocarTitulo = false): Promise<void> {
    this.error.set('');
    try {
      this.taller.set(await firstValueFrom(this.api.taller(Number(this.id()))));
      if (enfocarTitulo) enfocar('tallerTitulo', false);
    } catch (e) {
      this.error.set(leerError(e).mensaje);
    }
  }

  async inscribir(t: Taller): Promise<void> {
    if (await this.envio.enviar(this.api.inscribirse(t.id), 'Inscripción confirmada. Te recordaremos un día antes.')) {
      await this.cargar();
      enfocar('tallerTitulo', false);
    }
  }

  async anular(t: Taller): Promise<void> {
    if (!confirm(`¿Anular tu inscripción a «${t.titulo}»? Liberarás tu cupo.`)) return;
    if (await this.envio.enviar(this.api.anularInscripcion(t.id), 'Inscripción anulada.')) {
      await this.cargar();
      enfocar('tallerTitulo', false);
    }
  }

  valorado(): void {
    this.taller.update((t) => (t ? { ...t, valorado: true } : t));
    enfocar('tallerTitulo', false);
  }
}
