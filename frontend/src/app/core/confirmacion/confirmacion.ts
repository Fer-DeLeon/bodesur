import { Component, inject } from '@angular/core';
import { ConfirmacionService } from './confirmacion.service';

@Component({
  selector: 'app-confirmacion',
  standalone: true,
  template: `
    @if (servicio.pregunta(); as p) {
      <div class="confirmacion-fondo" (click)="servicio.responder(false)">
        <div class="confirmacion-caja" (click)="$event.stopPropagation()" role="dialog" aria-modal="true">
          <img src="assets/LogoCircular.png" alt="" class="confirmacion-logo">
          <p class="confirmacion-titulo">{{ p.titulo }}</p>
          <p class="confirmacion-texto">{{ p.mensaje }}</p>
          <div class="confirmacion-botones">
            <button type="button" class="confirmacion-no" (click)="servicio.responder(false)">{{ p.textoNo }}</button>
            <button type="button" class="confirmacion-si" (click)="servicio.responder(true)">{{ p.textoSi }}</button>
          </div>
        </div>
      </div>
    }
  `,
  styles: [`
    .confirmacion-fondo {
      position: fixed; inset: 0; z-index: 9500;
      background-color: rgba(20, 10, 5, 0.8);
      display: flex; align-items: center; justify-content: center;
      padding: 1.5rem;
    }
    .confirmacion-caja {
      width: 100%; max-width: 360px;
      background-color: var(--bodesur-tarjeta, #4a3324);
      border: 3px solid var(--bodesur-naranja, #c78b4f);
      border-radius: 14px;
      padding: 1.5rem 1.3rem;
      text-align: center; color: #ffffff;
      font-family: Arial, sans-serif;
      box-shadow: 0 0 24px rgba(0, 0, 0, 0.5);
    }
    .confirmacion-logo { width: 64px; height: 64px; border-radius: 50%; }
    .confirmacion-titulo { font-size: 1.5rem; font-weight: bold; color: var(--bodesur-naranja, #c78b4f); margin: 0.6rem 0; }
    .confirmacion-texto { font-size: 1.1rem; line-height: 1.4; margin: 0 0 1.6rem; }
    /* Botones grandes y bien separados para que no se toque el equivocado */
    .confirmacion-botones { display: flex; justify-content: space-between; gap: 2.5rem; }
    .confirmacion-botones button {
      flex: 1; min-height: 56px;
      border: none; border-radius: 10px;
      font-size: 1.2rem; font-weight: bold; cursor: pointer;
    }
    .confirmacion-no { background-color: var(--bodesur-tinto, #59221d); color: #ffffff; }
    .confirmacion-si { background-color: var(--bodesur-naranja, #c78b4f); color: #141414; }
    .confirmacion-botones button:active { transform: scale(0.95); }
  `]
})
export class ConfirmacionComponent {
  servicio = inject(ConfirmacionService);
}
