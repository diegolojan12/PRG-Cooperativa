import { DatePipe } from '@angular/common';
import { HttpClient } from '@angular/common/http';
import { Component, OnInit, inject, output, signal } from '@angular/core';
import { firstValueFrom } from 'rxjs';
import { leerError } from '../../core/http/api-error';
import { EstadoVerificaciones, VerificacionCooperativa } from '../../core/models/domain';

/**
 * Consultas de SUMA a la API de la Cooperativa: conexión, próximo turno y últimas revisiones.
 * Administración puede adelantar una revisión, pero el resultado lo decide la Cooperativa (RNF-12).
 */
@Component({
  selector: 'app-verificacion-cooperativa',
  imports: [DatePipe],
  template: `
    <section class="s-card s-settings vc" aria-labelledby="vcTitulo">
      <header>
        <div>
          <h2 id="vcTitulo">Verificación con la Cooperativa</h2>
          @if (estado(); as e) {
            <p>
              {{ e.conectada ? 'API conectada.' : 'La API de la Cooperativa no responde.' }}
              Revisión automática a las {{ horas(e) }}. Próxima:
              {{ e.proxima | date: 'dd/MM · HH:mm' : '-0500' }}.
            </p>
          }
        </div>
        <button type="button" class="s-primary" [disabled]="ocupado()" (click)="verificar()">
          {{ ocupado() ? 'Consultando…' : 'Verificar ahora' }}
        </button>
      </header>
      <p role="status" class="vc-mensaje">{{ mensaje() }}</p>
      @if (estado()?.ultimas?.length) {
        <div class="vc-tabla">
          <table>
            <thead>
              <tr>
                <th scope="col">Fecha</th>
                <th scope="col">Origen</th>
                <th scope="col">Personas consultadas</th>
                <th scope="col">Nuevos socios</th>
                <th scope="col">Resultado</th>
              </tr>
            </thead>
            <tbody>
              @for (v of estado()!.ultimas; track v.id) {
                <tr>
                  <td>{{ v.fecha | date: 'dd/MM/yyyy · HH:mm' : '-0500' }}</td>
                  <td>{{ v.origen === 'AUTOMATICA' ? 'Automática' : 'A pedido' }}</td>
                  <td>{{ v.consultadas }}</td>
                  <td>{{ v.nuevosSocios }}</td>
                  <td>{{ v.completa ? 'Completa' : 'Sin respuesta; se reintenta' }}</td>
                </tr>
              }
            </tbody>
          </table>
        </div>
      }
    </section>
  `,
  styles: `
    .vc {
      max-width: none;
      margin-bottom: 20px;
    }
    header {
      display: flex;
      flex-wrap: wrap;
      gap: 12px 20px;
      align-items: flex-start;
      justify-content: space-between;
    }
    h2,
    p {
      margin: 0;
    }
    .vc-mensaje:empty {
      display: none;
    }
    .vc-tabla {
      overflow-x: auto;
    }
    table {
      width: 100%;
      border-collapse: collapse;
      font-size: 14px;
    }
    th,
    td {
      text-align: left;
      padding: 8px 16px 8px 0;
      border-bottom: 1px solid #d5dde8;
      white-space: nowrap;
    }
  `,
})
export class VerificacionCooperativaComponent implements OnInit {
  private http = inject(HttpClient);
  readonly verificada = output<void>();
  readonly estado = signal<EstadoVerificaciones | null>(null);
  readonly ocupado = signal(false);
  readonly mensaje = signal('');

  horas = (e: EstadoVerificaciones) => e.horas.map((h) => String(h).padStart(2, '0') + ':00').join(', ');

  ngOnInit(): void {
    void this.cargar();
  }

  private async cargar(): Promise<void> {
    try {
      this.estado.set(await firstValueFrom(this.http.get<EstadoVerificaciones>('/api/cooperativa/verificaciones')));
    } catch (error) {
      this.mensaje.set(leerError(error).mensaje);
    }
  }

  async verificar(): Promise<void> {
    this.ocupado.set(true);
    this.mensaje.set('');
    try {
      const r = await firstValueFrom(
        this.http.post<VerificacionCooperativa>('/api/cooperativa/verificaciones', {}),
      );
      this.mensaje.set(
        !r.completa
          ? 'La Cooperativa no respondió por todas las personas. Nadie cambió de estado sin confirmación.'
          : r.nuevosSocios
            ? `Listo: ${r.nuevosSocios} ${r.nuevosSocios === 1 ? 'persona pasó' : 'personas pasaron'} de referido a socio.`
            : 'Listo: nadie más ha abierto su cuenta todavía.',
      );
      await this.cargar();
      this.verificada.emit();
    } catch (error) {
      this.mensaje.set(leerError(error).mensaje);
    } finally {
      this.ocupado.set(false);
    }
  }
}
