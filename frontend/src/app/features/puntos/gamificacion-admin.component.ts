import { Component, OnInit, inject, signal } from '@angular/core';
import { firstValueFrom } from 'rxjs';
import { AvisoService } from '../../core/ui/aviso.service';
import { CampoComponent } from '../../shared/campo/campo.component';
import { IconComponent } from '../../shared/icon/icon.component';
import { InsigniaObtenida, Nivel, PuntosApi } from './puntos.api';
import { EnvioFormulario } from '../../shared/envio-formulario';

type InsigniaAdmin = InsigniaObtenida & { tipoLogro: string; meta: number; activa: boolean; otorgadas: number };

/**
 * Niveles e insignias (HU-030 escala de niveles · HU-033 crear insignias). Se muestra en
 * Configuración. El servidor valida de 2 a 10 niveles con umbrales crecientes desde 0.
 */
@Component({
  selector: 'app-gamificacion-admin',
  imports: [CampoComponent, IconComponent],
  template: `
    <div class="s-settings-grid">
      <section class="s-card s-settings" aria-labelledby="nivelesTitulo">
        <h2 id="nivelesTitulo">Niveles</h2>
        <p class="s-muted">Se alcanzan con los puntos acumulados (no vencen con la campaña).</p>
        <ol class="g-lista">
          @for (n of niveles(); track $index; let i = $index) {
            <li>
              <div class="g-fila" style="display: grid; grid-template-columns: 1fr 120px; gap: 8px">
                <input [value]="n.nombre" maxlength="30" (input)="cambiarNivel(i, 'nombre', $any($event.target).value)" [attr.aria-label]="'Nombre del nivel ' + (i + 1)" />
                <input type="number" min="0" [value]="n.umbral" [disabled]="i === 0" (input)="cambiarNivel(i, 'umbral', +$any($event.target).value)" [attr.aria-label]="'Puntos para el nivel ' + (i + 1)" />
              </div>
              @if (niveles().length > 2 && i > 0) {
                <button type="button" class="s-icon-button" [attr.aria-label]="'Quitar nivel ' + n.nombre" (click)="quitarNivel(i)"><app-icon name="trash" /></button>
              }
            </li>
          }
        </ol>
        <small class="s-help">De 2 a 10 niveles. El primero empieza en 0 y cada umbral debe ser mayor que el anterior.</small>
        @if (envioNiveles.mensaje(); as m) {
          <small class="s-error" role="alert">{{ m }}</small>
        }
        <div class="s-form-actions">
          @if (niveles().length < 10) {
            <button type="button" class="s-secondary" (click)="agregarNivel()"><app-icon name="plus" />Agregar nivel</button>
          }
          <button type="button" class="s-primary" [disabled]="envioNiveles.ocupado()" (click)="guardarNiveles()">Guardar niveles</button>
        </div>
      </section>

      <section class="s-card s-settings" aria-labelledby="insigniasTitulo">
        <h2 id="insigniasTitulo">Insignias</h2>
        <ul class="g-lista">
          @for (i of insignias(); track i.id) {
            <li>
              <span class="s-feature-icon yellow"><app-icon [name]="i.icono" /></span>
              <div>
                <strong>{{ i.nombre }}</strong>
                <small>{{ tipos()[i.tipoLogro] }}: {{ i.meta }} · {{ i.otorgadas }} socio(s) la tienen</small>
              </div>
              <button type="button" class="s-secondary" (click)="activar(i)">{{ i.activa ? 'Desactivar' : 'Activar' }}</button>
            </li>
          }
        </ul>
        <form class="g-form" (submit)="$event.preventDefault(); crear()" novalidate aria-label="Nueva insignia">
          <h3>Nueva insignia</h3>
          <app-campo para="insNombre" etiqueta="Nombre" ayuda="De 3 a 60 caracteres." [requerido]="true" [error]="envio.error('nombre')">
            <input id="insNombre" maxlength="60" [value]="nueva().nombre" (input)="cambiar('nombre', $any($event.target).value)" aria-describedby="insNombre-ayuda insNombre-error" />
          </app-campo>
          <app-campo para="insDesc" etiqueta="Descripción" ayuda="Cómo se gana. Hasta 200 caracteres." [opcional]="true" [error]="envio.error('descripcion')">
            <input id="insDesc" maxlength="200" [value]="nueva().descripcion" (input)="cambiar('descripcion', $any($event.target).value)" aria-describedby="insDesc-ayuda insDesc-error" />
          </app-campo>
          <div class="g-fila">
            <app-campo para="insTipo" etiqueta="Logro" ayuda="Qué se cuenta." [requerido]="true" [error]="envio.error('tipoLogro')">
              <select id="insTipo" (change)="cambiar('tipoLogro', $any($event.target).value)" aria-describedby="insTipo-ayuda insTipo-error">
                @for (t of claves(tipos()); track t) {
                  <option [value]="t" [selected]="nueva().tipoLogro === t">{{ tipos()[t] }}</option>
                }
              </select>
            </app-campo>
            <app-campo para="insMeta" etiqueta="Meta" ayuda="Cuántas veces." [requerido]="true" [error]="envio.error('meta')">
              <input id="insMeta" type="number" min="1" [value]="nueva().meta" (input)="cambiar('meta', +$any($event.target).value)" aria-describedby="insMeta-ayuda insMeta-error" />
            </app-campo>
          </div>
          <fieldset class="s-field">
            <legend>Ícono</legend>
            <div class="g-acciones" style="display: flex; flex-wrap: wrap; gap: 6px">
              @for (ic of iconos(); track ic) {
                <label class="g-opcion" [attr.data-estado]="nueva().icono === ic ? 'correcta' : null" style="padding: 8px">
                  <input type="radio" name="insIcono" [checked]="nueva().icono === ic" (change)="cambiar('icono', ic)" [attr.aria-label]="'Ícono ' + ic" />
                  <app-icon [name]="ic" />
                </label>
              }
            </div>
          </fieldset>
          <div class="s-form-actions">
            <button type="submit" class="s-primary" [disabled]="envio.ocupado()"><app-icon name="plus" />Crear insignia</button>
          </div>
        </form>
      </section>
    </div>
  `,
})
export class GamificacionAdminComponent implements OnInit {
  private api = inject(PuntosApi);
  private avisos = inject(AvisoService);
  readonly envio = new EnvioFormulario(this.avisos);
  readonly envioNiveles = new EnvioFormulario(this.avisos);

  readonly niveles = signal<Nivel[]>([]);
  readonly insignias = signal<InsigniaAdmin[]>([]);
  readonly tipos = signal<Record<string, string>>({});
  readonly iconos = signal<string[]>([]);
  readonly nueva = signal({ nombre: '', descripcion: '', tipoLogro: '', meta: 1, icono: 'lucide-medalla' });

  ngOnInit(): void {
    void this.cargar();
  }

  claves = (o: Record<string, string>) => Object.keys(o);

  async cargar(): Promise<void> {
    try {
      const [n, i] = await Promise.all([firstValueFrom(this.api.niveles()), firstValueFrom(this.api.insignias())]);
      this.niveles.set(n);
      this.insignias.set(i.items);
      this.tipos.set(i.tipos);
      this.iconos.set(i.iconos);
      if (!this.nueva().tipoLogro) this.cambiar('tipoLogro', Object.keys(i.tipos)[0] ?? '');
    } catch {
      this.avisos.error('No se pudieron cargar niveles e insignias.');
    }
  }

  cambiarNivel(i: number, campo: 'nombre' | 'umbral', valor: string | number): void {
    this.niveles.update((l) => l.map((n, j) => (j === i ? { ...n, [campo]: valor } : n)));
  }
  agregarNivel(): void {
    this.niveles.update((l) => [...l, { nombre: '', umbral: (l.at(-1)?.umbral ?? 0) + 500 }]);
  }
  quitarNivel(i: number): void {
    this.niveles.update((l) => l.filter((_, j) => j !== i));
  }
  async guardarNiveles(): Promise<void> {
    const r = await this.envioNiveles.enviar(
      this.api.guardarNiveles(this.niveles().map((n) => ({ nombre: n.nombre.trim(), umbral: Number(n.umbral) }))),
      'Niveles guardados.',
    );
    if (r) this.niveles.set(r);
  }

  cambiar(campo: string, valor: string | number): void {
    this.nueva.update((n) => ({ ...n, [campo]: valor }));
  }
  async crear(): Promise<void> {
    if (await this.envio.enviar(this.api.crearInsignia(this.nueva()), 'Insignia creada.')) {
      this.nueva.update((n) => ({ ...n, nombre: '', descripcion: '', meta: 1 }));
      void this.cargar();
    }
  }
  async activar(i: InsigniaAdmin): Promise<void> {
    if (await this.envio.enviar(this.api.activarInsignia(i.id, !i.activa), i.activa ? 'Insignia desactivada.' : 'Insignia activada.'))
      void this.cargar();
  }
}
