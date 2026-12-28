import { Component, Input } from '@angular/core';

export type TipoVacio =
  | 'pedido' | 'bebida' | 'reserva' | 'cliente' | 'delivery'
  | 'mesa' | 'notificacion' | 'pago' | 'chat' | 'menu';

// Pantalla vacía: imagen alusiva grande + texto grande, ocupando el espacio libre.
// Uso: <app-estado-vacio tipo="pedido" texto="No hay pedidos pendientes."></app-estado-vacio>
@Component({
  selector: 'app-estado-vacio',
  standalone: true,
  template: `
    <div class="estado-vacio">
      <svg class="ilustracion" viewBox="0 0 120 120" aria-hidden="true">
        <circle cx="60" cy="60" r="56" fill="#2a1a10" stroke="#c78b4f" stroke-width="3"/>
        @switch (tipo) {
          @case ('pedido') {
            <!-- plato con cubiertos -->
            <circle cx="60" cy="62" r="26" fill="none" stroke="#ebdcc9" stroke-width="4"/>
            <circle cx="60" cy="62" r="17" fill="none" stroke="#c78b4f" stroke-width="3"/>
            <path d="M24 38v16a5 5 0 0 0 10 0V38M29 38v52" stroke="#ebdcc9" stroke-width="3.5" fill="none" stroke-linecap="round"/>
            <path d="M94 38c-7 4-8 16-8 22h8v30" stroke="#ebdcc9" stroke-width="3.5" fill="none" stroke-linecap="round" stroke-linejoin="round"/>
          }
          @case ('bebida') {
            <!-- copa de vino -->
            <path d="M42 30h36c0 22-6 32-18 32S42 52 42 30z" fill="none" stroke="#ebdcc9" stroke-width="4" stroke-linejoin="round"/>
            <path d="M45 44h30c-2 10-7 14-15 14s-13-4-15-14z" fill="#8b2232"/>
            <path d="M60 62v24M46 88h28" stroke="#ebdcc9" stroke-width="4" stroke-linecap="round"/>
          }
          @case ('reserva') {
            <!-- calendario -->
            <rect x="30" y="34" width="60" height="54" rx="6" fill="none" stroke="#ebdcc9" stroke-width="4"/>
            <path d="M30 50h60M44 26v14M76 26v14" stroke="#ebdcc9" stroke-width="4" stroke-linecap="round"/>
            <path d="M48 70l8 8 16-16" stroke="#c78b4f" stroke-width="5" fill="none" stroke-linecap="round" stroke-linejoin="round"/>
          }
          @case ('cliente') {
            <!-- personas -->
            <circle cx="50" cy="48" r="11" fill="none" stroke="#ebdcc9" stroke-width="4"/>
            <path d="M30 86c0-14 9-22 20-22s20 8 20 22" fill="none" stroke="#ebdcc9" stroke-width="4" stroke-linecap="round"/>
            <circle cx="77" cy="52" r="8" fill="none" stroke="#c78b4f" stroke-width="3.5"/>
            <path d="M70 70c3-2 5-3 7-3 9 0 15 7 15 19" fill="none" stroke="#c78b4f" stroke-width="3.5" stroke-linecap="round"/>
          }
          @case ('delivery') {
            <!-- moto con caja -->
            <circle cx="38" cy="80" r="10" fill="none" stroke="#ebdcc9" stroke-width="4"/>
            <circle cx="84" cy="80" r="10" fill="none" stroke="#ebdcc9" stroke-width="4"/>
            <path d="M48 80h24l8-20h-12M38 70l10-14h14" stroke="#ebdcc9" stroke-width="4" fill="none" stroke-linecap="round" stroke-linejoin="round"/>
            <rect x="30" y="36" width="24" height="20" rx="3" fill="#c78b4f"/>
          }
          @case ('mesa') {
            <!-- mesa con sillas -->
            <path d="M28 52h64M38 52v34M82 52v34" stroke="#ebdcc9" stroke-width="4.5" stroke-linecap="round"/>
            <ellipse cx="60" cy="48" rx="34" ry="8" fill="none" stroke="#c78b4f" stroke-width="3.5"/>
            <path d="M20 60v26M20 72h10M100 60v26M100 72H90" stroke="#ebdcc9" stroke-width="3.5" stroke-linecap="round"/>
          }
          @case ('notificacion') {
            <!-- campana -->
            <path d="M40 78V58a20 20 0 0 1 40 0v20l6 6H34z" fill="none" stroke="#ebdcc9" stroke-width="4" stroke-linejoin="round"/>
            <path d="M54 90a6 6 0 0 0 12 0" stroke="#c78b4f" stroke-width="4" fill="none" stroke-linecap="round"/>
            <circle cx="60" cy="34" r="4" fill="#c78b4f"/>
          }
          @case ('pago') {
            <!-- billetera / ticket de cobro -->
            <rect x="28" y="40" width="64" height="44" rx="7" fill="none" stroke="#ebdcc9" stroke-width="4"/>
            <path d="M28 54h64" stroke="#ebdcc9" stroke-width="4"/>
            <text x="60" y="78" text-anchor="middle" font-size="22" font-weight="bold" fill="#c78b4f" font-family="Arial">$</text>
          }
          @case ('chat') {
            <!-- globos de conversación -->
            <path d="M26 40h44a6 6 0 0 1 6 6v20a6 6 0 0 1-6 6H44l-12 10v-10h-6a6 6 0 0 1-6-6V46a6 6 0 0 1 6-6z" fill="none" stroke="#ebdcc9" stroke-width="4" stroke-linejoin="round"/>
            <path d="M82 56h12a6 6 0 0 1 6 6v16a6 6 0 0 1-6 6h-4v8l-10-8H70" fill="none" stroke="#c78b4f" stroke-width="3.5" stroke-linejoin="round"/>
          }
          @default {
            <!-- menú / carta -->
            <rect x="38" y="28" width="44" height="64" rx="5" fill="none" stroke="#ebdcc9" stroke-width="4"/>
            <path d="M48 46h24M48 58h24M48 70h16" stroke="#c78b4f" stroke-width="4" stroke-linecap="round"/>
          }
        }
      </svg>
      <p class="texto-vacio-grande">{{ texto }}</p>
      @if (subtexto) {
        <p class="subtexto-vacio">{{ subtexto }}</p>
      }
    </div>
  `,
  styles: [`
    :host { display: flex; flex: 1 1 auto; min-height: 0; width: 100%; }
    .estado-vacio {
      flex: 1;
      display: flex;
      flex-direction: column;
      align-items: center;
      justify-content: center;
      gap: clamp(0.6rem, 2vh, 1.2rem);
      padding: 1rem;
      text-align: center;
    }
    .ilustracion {
      width: clamp(120px, 24vh, 210px);
      height: clamp(120px, 24vh, 210px);
      filter: drop-shadow(0 6px 14px rgba(0, 0, 0, 0.5));
    }
    .texto-vacio-grande {
      margin: 0;
      color: #ebdcc9;
      font-size: clamp(1.4rem, 3.6vh, 2rem);
      font-weight: bold;
      line-height: 1.25;
      max-width: 22ch;
    }
    .subtexto-vacio {
      margin: 0;
      color: #b0a499;
      font-size: clamp(1rem, 2.4vh, 1.25rem);
      max-width: 26ch;
    }
  `]
})
export class EstadoVacioComponent {
  @Input() tipo: TipoVacio = 'pedido';
  @Input() texto = '';
  @Input() subtexto = '';
}
