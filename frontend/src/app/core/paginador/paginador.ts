import { Component, EventEmitter, Input, Output } from '@angular/core';

// Devuelve la parte de la lista que va en la página pedida (las páginas empiezan en 1)
export function paginar<T = any>(lista: T[] | null | undefined, pagina: number, porPagina: number): T[] {
  const inicio = (pagina - 1) * porPagina;
  return (lista ?? []).slice(inicio, inicio + porPagina);
}

export function totalPaginas(lista: unknown[] | null | undefined, porPagina: number): number {
  return Math.max(1, Math.ceil((lista ?? []).length / porPagina));
}

// Flechas para pasar de página. Así ninguna pantalla necesita scroll.
@Component({
  selector: 'app-paginador',
  standalone: true,
  template: `
    @if (total > 1) {
      <div class="paginador">
        <button type="button" [disabled]="pagina <= 1" (click)="cambio.emit(pagina - 1)" aria-label="Página anterior">❮</button>
        <span>{{ texto }} {{ pagina }} de {{ total }}</span>
        <button type="button" [disabled]="pagina >= total" (click)="cambio.emit(pagina + 1)" aria-label="Página siguiente">❯</button>
      </div>
    }
  `,
  styles: [`
    .paginador {
      display: flex;
      align-items: center;
      justify-content: center;
      gap: 1.5rem;
      font-weight: bold;
      font-family: Arial, sans-serif;
      font-size: 0.95rem;
    }
    button {
      min-width: 48px;
      min-height: 42px;
      border-radius: 8px;
      border: 2px solid var(--bodesur-naranja, #c78b4f);
      background: transparent;
      color: inherit;
      font-size: 1.2rem;
      cursor: pointer;
    }
    button:disabled { opacity: 0.3; cursor: default; }
  `]
})
export class PaginadorComponent {
  @Input() pagina = 1;
  @Input() total = 1;
  @Input() texto = 'Página';
  @Output() cambio = new EventEmitter<number>();
}
