import { DatePipe } from '@angular/common';
import { Component, OnInit, computed, inject, signal } from '@angular/core';
import { RouterLink } from '@angular/router';
import { firstValueFrom } from 'rxjs';
import { SessionStore } from '../../core/auth/session.store';
import { leerError } from '../../core/http/api-error';
import { IconComponent } from '../../shared/icon/icon.component';
import { ModalComponent } from '../../shared/modal/modal.component';
import { CertificadoComponent } from './certificado.component';
import { AprendizajeApi, MiCertificado } from './aprendizaje.api';

/** Mis certificados (RF-22-2): todos los certificados del socio en un solo lugar, para verlos o descargarlos. */
@Component({
  selector: 'app-certificados-page',
  imports: [DatePipe, RouterLink, IconComponent, ModalComponent, CertificadoComponent],
  template: `
    <a class="a-volver" routerLink="/panel/aprende"><app-icon name="lucide-volver" />Capacitaciones y talleres</a>
    <div class="s-page-heading">
      <div>
        <span class="s-eyebrow muted">APRENDE CON SUMA</span>
        <h1>Mis certificados</h1>
        <p>Cada capacitación que apruebas te da un certificado que cualquiera puede verificar con su código.</p>
      </div>
    </div>

    @if (error()) {
      <div class="s-inline-empty" role="alert">
        {{ error() }}
        <button type="button" class="s-secondary" (click)="cargar()">Volver a intentar</button>
      </div>
    }

    <section aria-labelledby="listaCert" [attr.aria-busy]="cargando()">
      <h2 id="listaCert" class="s-sr-only">Certificados obtenidos</h2>
      @if (items().length) {
        <p class="c-total">
          <app-icon name="lucide-medalla" />Tienes <strong>{{ items().length }} {{ items().length === 1 ? 'certificado' : 'certificados' }}</strong>
        </p>
      }
      <ul class="c-lista">
        @for (c of items(); track c.codigo) {
          <li class="c-cert">
            <div class="c-cert__portada">
              @if (c.portada) {
                <img [src]="c.portada" alt="" width="640" height="360" loading="lazy" />
              }
              <span class="c-cert__sello" aria-hidden="true"><app-icon name="lucide-medalla" /></span>
            </div>
            <div class="c-cert__cuerpo">
              <p class="c-cert__tema">{{ c.tema }}</p>
              <h3>{{ c.titulo }}</h3>
              <dl class="c-cert__datos">
                <div><dt>Fecha</dt><dd>{{ c.fecha | date: 'dd/MM/yyyy' : '-0500' }}</dd></div>
                <div><dt>Puntaje</dt><dd>{{ c.puntaje }} / 100</dd></div>
                <div><dt>Código</dt><dd class="c-cert__codigo">{{ c.codigo }}</dd></div>
              </dl>
              <div class="c-cert__acciones">
                <button type="button" class="s-primary" [id]="'ver-' + c.codigo" (click)="abrir(c)">
                  <app-icon name="lucide-graduacion" />Ver certificado
                </button>
                <a class="s-secondary" [href]="'/api/v1/certificados/' + c.codigo + '/pdf'" download [attr.aria-label]="'Descargar PDF del certificado de ' + c.titulo">
                  <app-icon name="download" />PDF
                </a>
              </div>
            </div>
          </li>
        } @empty {
          @if (!cargando() && !error()) {
            <li class="s-empty c-vacio">
              <app-icon name="lucide-medalla" />
              <h3>Aún no tienes certificados</h3>
              <p>Aprueba tu primera capacitación y tu certificado aparecerá aquí.</p>
              <a class="s-primary" routerLink="/panel/aprende">Ver capacitaciones</a>
            </li>
          }
        }
      </ul>
    </section>

    @if (abierto(); as c) {
      <app-modal class="g-cert-modal" idTitulo="certTitulo" (cerrar)="abierto.set(null)">
        <h2 id="certTitulo" tabindex="-1">Tu certificado</h2>
        <app-certificado [nombre]="nombre()" [capacitacion]="c.titulo" [codigo]="c.codigo" [puntaje]="c.puntaje" [fecha]="c.fecha" />
        <div class="s-form-actions">
          <a class="s-primary" [href]="'/api/v1/certificados/' + c.codigo + '/pdf'" download><app-icon name="download" />Descargar PDF</a>
          <a class="s-secondary" routerLink="/panel/perfil" (click)="abierto.set(null)">Cambiar el nombre</a>
        </div>
      </app-modal>
    }
  `,
})
export class CertificadosPage implements OnInit {
  private api = inject(AprendizajeApi);
  private session = inject(SessionStore);
  readonly items = signal<MiCertificado[]>([]);
  readonly cargando = signal(true);
  readonly error = signal('');
  readonly abierto = signal<MiCertificado | null>(null);
  readonly nombre = computed(() => this.session.usuario()?.nombreCertificado || this.session.usuario()?.nombre || '');

  ngOnInit(): void {
    void this.cargar();
  }

  async cargar(): Promise<void> {
    this.cargando.set(true);
    this.error.set('');
    try {
      this.items.set((await firstValueFrom(this.api.misCertificados())).items);
    } catch (e) {
      this.error.set(leerError(e).mensaje);
    } finally {
      this.cargando.set(false);
    }
  }

  abrir(c: MiCertificado): void {
    this.abierto.set(c);
    setTimeout(() => document.getElementById('certTitulo')?.focus(), 30);
  }
}
