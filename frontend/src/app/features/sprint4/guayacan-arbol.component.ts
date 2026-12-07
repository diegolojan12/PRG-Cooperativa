import { Component, computed, input } from '@angular/core';

/** Cantidad de etapas que tiene la ilustración del guayacán. */
export const ETAPAS_GUAYACAN = 5;

/** Reparte cualquier cantidad de niveles entre las 5 etapas del árbol. */
export const etapaDeNivel = (indice: number, total: number) =>
  total <= 1 ? ETAPAS_GUAYACAN - 1 : Math.round((indice * (ETAPAS_GUAYACAN - 1)) / (total - 1));

let secuencia = 0;

/** Encuadre de cerca para cada etapa: la planta llena la miniatura de «Tu nivel». */
const ENCUADRES = ['96 128 128 116', '92 112 136 124', '72 82 176 160', '52 36 216 204', '24 20 272 236'];

/**
 * Ilustración animada del guayacán en una de sus 5 etapas: semilla, brote, raíz, florece y bosque.
 * El movimiento es suave y se detiene si la persona pidió reducir animaciones.
 */
@Component({
  selector: 'app-guayacan-arbol',
  host: { class: 'ga' },
  template: `
    <svg [attr.viewBox]="caja()" preserveAspectRatio="xMidYMid slice" role="img" [attr.aria-label]="etiqueta()">
      <defs>
        <linearGradient [attr.id]="id + 'cielo'" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stop-color="#fff1bf" />
          <stop offset="1" stop-color="#fffdf6" />
        </linearGradient>
        <linearGradient [attr.id]="id + 'suelo'" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stop-color="#ead2a2" />
          <stop offset="1" stop-color="#d8b67c" />
        </linearGradient>
        <radialGradient [attr.id]="id + 'sol'">
          <stop offset="0" stop-color="#ffe680" />
          <stop offset="1" stop-color="#ffc400" />
        </radialGradient>
      </defs>

      <!-- Escena común -->
      <rect width="320" height="300" [attr.fill]="'url(#' + id + 'cielo)'" />
      <g class="ga-sol">
        <g class="ga-rayos" stroke="#ffcf33" stroke-width="3" stroke-linecap="round">
          <path d="M262 18v10 M262 88v10 M222 58h10 M292 58h10 M234 30l7 7 M283 79l7 7 M290 30l-7 7 M241 79l-7 7" />
        </g>
        <circle cx="262" cy="58" r="22" [attr.fill]="'url(#' + id + 'sol)'" />
      </g>
      <g class="ga-nube" fill="#fff">
        <ellipse cx="70" cy="58" rx="26" ry="11" /><ellipse cx="88" cy="50" rx="18" ry="12" /><ellipse cx="54" cy="54" rx="14" ry="9" />
      </g>
      <g class="ga-nube ga-nube--lenta" fill="#fff" opacity=".85">
        <ellipse cx="170" cy="34" rx="20" ry="8" /><ellipse cx="184" cy="28" rx="13" ry="9" />
      </g>
      <path d="M0 214 Q60 186 130 206 T260 196 T320 204 V240 H0Z" fill="#d6ebc3" />
      <path d="M0 232 Q80 222 160 232 T320 230 V242 H0Z" fill="#94c784" />
      <rect y="236" width="320" height="64" [attr.fill]="'url(#' + id + 'suelo)'" />
      <g fill="none" stroke="#6fae5e" stroke-width="2" stroke-linecap="round">
        <path d="M30 236 l-3 -8 M33 236 l1 -9 M36 236 l4 -7" />
        <path d="M286 236 l-3 -8 M289 236 l1 -9 M292 236 l4 -7" />
        <path d="M232 238 l-2 -6 M235 238 l2 -7" />
      </g>
      <g fill="#c9a26a" opacity=".6">
        <ellipse cx="60" cy="266" rx="5" ry="2.5" /><ellipse cx="250" cy="280" rx="6" ry="3" /><ellipse cx="120" cy="288" rx="4" ry="2" />
      </g>

      <!-- 1 · Semilla -->
      <g class="ga-etapa" [class.activa]="etapa() === 0">
        <path d="M118 238 Q160 212 202 238 Z" fill="#c99a5b" />
        <path d="M134 236 Q160 220 186 236" stroke="#b5864a" stroke-width="2" fill="none" />
        <g class="ga-late">
          <ellipse cx="160" cy="226" rx="11" ry="7" fill="#7a4a1f" transform="rotate(-18 160 226)" />
          <path d="M156 222 q4 -2 8 1" stroke="#a8743d" stroke-width="1.6" fill="none" stroke-linecap="round" />
          <path d="M163 220 q2 -8 8 -10" stroke="#3e9a5e" stroke-width="2.6" fill="none" stroke-linecap="round" />
        </g>
        <g class="ga-gotas" fill="#7cc4f2">
          <path d="M140 150 q4 7 0 10 q-4 -3 0 -10Z" /><path d="M162 138 q4 7 0 10 q-4 -3 0 -10Z" /><path d="M182 154 q4 7 0 10 q-4 -3 0 -10Z" />
        </g>
        <g class="ga-brillos" fill="#ffc400">
          <path d="M120 200 l2 5 5 2 -5 2 -2 5 -2 -5 -5 -2 5 -2Z" /><path d="M200 196 l2 5 5 2 -5 2 -2 5 -2 -5 -5 -2 5 -2Z" />
        </g>
      </g>

      <!-- 2 · Brote -->
      <g class="ga-etapa" [class.activa]="etapa() === 1">
        <path d="M128 238 Q160 224 192 238 Z" fill="#c99a5b" />
        <g class="ga-mece">
          <path d="M160 236 C160 214 156 198 160 176" stroke="#2f7d4f" stroke-width="4.5" fill="none" stroke-linecap="round" />
          <path d="M160 200 C143 197 134 184 137 172 C151 173 160 185 160 200Z" fill="#4caf6e" />
          <path d="M160 192 C177 186 186 173 183 161 C169 163 160 176 160 192Z" fill="#3e9a5e" />
          <path d="M160 178 C154 170 155 162 160 156 C165 162 166 170 160 178Z" fill="#6cc78b" />
          <path d="M148 188 l-6 -6 M172 178 l6 -6" stroke="#2f7d4f" stroke-width="1.2" opacity=".5" />
          <g transform="translate(176 170)">
            <circle r="4.5" fill="#d94a3a" /><path d="M0 -4.5 V4.5" stroke="#3b1d16" stroke-width="1" />
            <circle cx="-2" cy="-1" r="1" fill="#3b1d16" /><circle cx="2" cy="1.5" r="1" fill="#3b1d16" />
          </g>
          <circle class="ga-rocio" cx="141" cy="178" r="2.6" fill="#bfe6ff" stroke="#fff" stroke-width="1" />
        </g>
        <g class="ga-brillos" fill="#ffc400">
          <path d="M116 170 l2 5 5 2 -5 2 -2 5 -2 -5 -5 -2 5 -2Z" /><path d="M206 150 l2 5 5 2 -5 2 -2 5 -2 -5 -5 -2 5 -2Z" />
        </g>
      </g>

      <!-- 3 · Raíz -->
      <g class="ga-etapa" [class.activa]="etapa() === 2">
        <g class="ga-raices" stroke="#8a5a2b" stroke-width="3" fill="none" stroke-linecap="round">
          <path d="M160 238 C158 254 148 264 132 274" /><path d="M160 244 C168 258 180 266 198 270" />
          <path d="M159 252 C156 266 160 278 152 292" /><path d="M146 266 l-10 4 M184 266 l8 8" />
        </g>
        <path d="M160 238 L160 160" stroke="#6b4f2a" stroke-width="8" stroke-linecap="round" />
        <g class="ga-mece">
          <path d="M160 192 L138 172 M160 180 L182 162" stroke="#6b4f2a" stroke-width="4.5" stroke-linecap="round" />
          <circle cx="160" cy="146" r="25" fill="#4caf6e" />
          <circle cx="136" cy="164" r="16" fill="#3e9a5e" />
          <circle cx="184" cy="156" r="17" fill="#5bbd7b" />
          <circle cx="150" cy="138" r="7" fill="#7fd29b" opacity=".7" />
          <circle cx="178" cy="148" r="5" fill="#7fd29b" opacity=".7" />
        </g>
        <g class="ga-hojas" fill="#5bbd7b">
          <ellipse cx="196" cy="176" rx="4" ry="2.2" /><ellipse cx="124" cy="182" rx="4" ry="2.2" />
        </g>
      </g>

      <!-- 4 · Florece -->
      <g class="ga-etapa" [class.activa]="etapa() === 3">
        <path d="M160 238 L160 148" stroke="#6b4f2a" stroke-width="13" stroke-linecap="round" />
        <path d="M152 238 q8 -6 16 0" stroke="#5a4022" stroke-width="3" fill="none" />
        <g class="ga-mece">
          <path d="M160 176 L126 136 M160 162 L196 128 M160 150 L160 106" stroke="#6b4f2a" stroke-width="7" stroke-linecap="round" />
          <circle cx="126" cy="124" r="31" fill="#3e9a5e" />
          <circle cx="196" cy="120" r="31" fill="#4caf6e" />
          <circle cx="160" cy="92" r="35" fill="#5bbd7b" />
          <circle cx="160" cy="136" r="29" fill="#3e9a5e" />
          <g class="ga-flores" fill="#ffc400" stroke="#f2a900" stroke-width="1">
            <circle cx="142" cy="90" r="5.5" /><circle cx="180" cy="104" r="5.5" /><circle cx="116" cy="126" r="4.5" />
            <circle cx="204" cy="128" r="4.5" /><circle cx="160" cy="66" r="4.5" /><circle cx="174" cy="78" r="4" />
            <circle cx="132" cy="108" r="4" /><circle cx="190" cy="144" r="4" />
          </g>
        </g>
        <g class="ga-mariposa">
          <g transform="translate(232 150)">
            <ellipse class="ga-ala" cx="-5" cy="0" rx="6" ry="8" fill="#ffc400" stroke="#c99700" stroke-width="1" />
            <ellipse class="ga-ala" cx="5" cy="0" rx="6" ry="8" fill="#ffd54a" stroke="#c99700" stroke-width="1" />
            <rect x="-1" y="-7" width="2" height="14" rx="1" fill="#12315f" />
          </g>
        </g>
      </g>

      <!-- 5 · Bosque amarillo -->
      <g class="ga-etapa" [class.activa]="etapa() === 4">
        <g transform="translate(46 98) scale(.55)">
          <g class="ga-mece ga-mece--lento">
            <path d="M60 252 L60 170" stroke="#6b4f2a" stroke-width="12" stroke-linecap="round" />
            <circle cx="40" cy="150" r="32" fill="#f2b705" /><circle cx="82" cy="148" r="30" fill="#ffc400" /><circle cx="60" cy="122" r="32" fill="#ffd54a" />
          </g>
        </g>
        <g transform="translate(222 106) scale(.5)">
          <g class="ga-mece ga-mece--lento">
            <path d="M60 260 L60 170" stroke="#6b4f2a" stroke-width="12" stroke-linecap="round" />
            <circle cx="40" cy="150" r="32" fill="#ffc400" /><circle cx="82" cy="148" r="30" fill="#f2b705" /><circle cx="60" cy="122" r="32" fill="#ffd54a" />
          </g>
        </g>
        <path d="M160 238 L160 148" stroke="#6b4f2a" stroke-width="14" stroke-linecap="round" />
        <path d="M150 238 q10 -7 20 0" stroke="#5a4022" stroke-width="3" fill="none" />
        <g class="ga-mece">
          <path d="M160 176 L124 134 M160 162 L198 124 M160 150 L160 102" stroke="#6b4f2a" stroke-width="7" stroke-linecap="round" />
          <circle cx="124" cy="120" r="33" fill="#f2b705" />
          <circle cx="198" cy="116" r="33" fill="#ffc400" />
          <circle cx="160" cy="86" r="37" fill="#ffd54a" />
          <circle cx="160" cy="132" r="31" fill="#ffc400" />
          <g fill="#fff3b0" opacity=".8">
            <circle cx="146" cy="74" r="6" /><circle cx="186" cy="104" r="5" /><circle cx="112" cy="114" r="4" />
          </g>
          <circle cx="138" cy="98" r="8" fill="#4caf6e" opacity=".75" />
        </g>
        <g class="ga-petalos" fill="#ffc400">
          <ellipse cx="116" cy="168" rx="4" ry="2.5" /><ellipse cx="206" cy="158" rx="4" ry="2.5" />
          <ellipse cx="176" cy="184" rx="4" ry="2.5" /><ellipse cx="140" cy="176" rx="3.5" ry="2" />
        </g>
        <g fill="#f2b705">
          <ellipse cx="108" cy="240" rx="6" ry="2.5" /><ellipse cx="202" cy="242" rx="6" ry="2.5" /><ellipse cx="238" cy="238" rx="5" ry="2" />
          <ellipse cx="82" cy="242" rx="5" ry="2" />
        </g>
        <g class="ga-aves" stroke="#12315f" stroke-width="2" fill="none" stroke-linecap="round">
          <path d="M60 40 q5 -5 10 0 q5 -5 10 0" /><path d="M86 28 q4 -4 8 0 q4 -4 8 0" />
        </g>
      </g>
    </svg>
  `,
})
export class GuayacanArbolComponent {
  /** Etapa de 0 (semilla) a 4 (bosque amarillo). */
  readonly etapa = input(0);
  readonly etiqueta = input('Guayacán');
  /** De cerca: acerca la cámara a la planta (miniatura). Si no, muestra la escena completa. */
  readonly cerca = input(false);
  protected readonly caja = computed(() => (this.cerca() ? ENCUADRES[this.etapa()] ?? ENCUADRES[4] : '0 0 320 300'));
  protected readonly id = `ga${++secuencia}-`;
}
