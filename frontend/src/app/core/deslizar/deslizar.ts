import { Directive, EventEmitter, HostListener, Output } from '@angular/core';

/**
 * Detecta cuando el usuario desliza el dedo hacia un costado.
 * No usa scroll: solo avisa la dirección para que la pantalla cambie de foto o de página.
 *   (siguiente) -> deslizó hacia la izquierda (como pasar página)
 *   (anterior)  -> deslizó hacia la derecha
 */
@Directive({
  selector: '[appDeslizar]',
  standalone: true,
  host: { style: 'touch-action: pan-y; user-select: none; -webkit-user-select: none;' }
})
export class DeslizarDirective {
  @Output() siguiente = new EventEmitter<void>();
  @Output() anterior = new EventEmitter<void>();

  private static readonly MINIMO = 40; // píxeles que hay que mover el dedo
  private inicioX = 0;
  private inicioY = 0;
  private activo = false;
  private recienDeslizo = false;

  @HostListener('pointerdown', ['$event'])
  alApoyar(e: PointerEvent) {
    this.inicioX = e.clientX;
    this.inicioY = e.clientY;
    this.activo = true;
  }

  @HostListener('pointerup', ['$event'])
  alSoltar(e: PointerEvent) {
    if (!this.activo) return;
    this.activo = false;
    const dx = e.clientX - this.inicioX;
    const dy = e.clientY - this.inicioY;
    if (Math.abs(dx) < DeslizarDirective.MINIMO || Math.abs(dx) < Math.abs(dy)) return;
    this.recienDeslizo = true;
    setTimeout(() => (this.recienDeslizo = false), 300);
    if (dx < 0) this.siguiente.emit();
    else this.anterior.emit();
  }

  @HostListener('pointercancel')
  alCancelar() {
    this.activo = false;
  }

  // Si fue un deslizamiento, que no cuente como toque sobre una tarjeta o botón
  @HostListener('click', ['$event'])
  alTocar(e: Event) {
    if (this.recienDeslizo) {
      e.stopPropagation();
      e.preventDefault();
    }
  }
}
