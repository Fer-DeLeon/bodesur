import { Component, Input, Output, EventEmitter } from '@angular/core';
import { CommonModule } from '@angular/common';
import { Cliente } from '../../../core/models/estadia';
import { jugoAlguna } from '../reglas';

@Component({
  selector: 'app-dado',
  standalone: true,
  imports: [CommonModule],
  templateUrl: './dado.html',
  styleUrls: ['./dado.css']
})
export class DadoComponent {
  @Input() cliente!: Cliente;
  @Output() resultadoJuego = new EventEmitter<boolean>();

  tirando = false;
  caraActual = 1; // Empieza en 1
  mensaje: string | null = null;
  private intervaloAnimacion: any;

  // Verificamos si ya consumió su primer intento
  get yaJugo(): boolean {
    return jugoAlguna(this.cliente);
  }

  tirarDado() {
    if (this.tirando) return;

    this.tirando = true;
    this.mensaje = null;

    // 1. Sorteo interno (40% de probabilidad de ganar)
    const gano = Math.random() < 0.40;

    // 2. Animación: Cambiar el número rápido cada 100ms
    this.intervaloAnimacion = setInterval(() => {
      this.caraActual = Math.floor(Math.random() * 6) + 1;
    }, 100);

    // 3. Frenar el dado a los 2 segundos (2000ms)
    setTimeout(() => {
      clearInterval(this.intervaloAnimacion);
      this.tirando = false;
      this.caraActual = gano ? 6 : Math.floor(Math.random() * 5) + 1;

      // Verificamos el estado real del cliente ANTES de armar el mensaje
      const esPrimerIntento = !jugoAlguna(this.cliente);
      const yaTieneDescuento = !!this.cliente.descuentoAplicado;

      if (this.cliente.tipoCliente === 'anonimo') {
        this.mensaje = gano ? '¡Tiraste un 6! (Modo Anónimo)' : `Salió un ${this.caraActual}. ¡Seguí intentando!`;
      }
      // Gana por primera vez y NO tiene otros descuentos
      else if (gano && esPrimerIntento && !yaTieneDescuento) {
        this.mensaje = '¡GANASTE EL 15% DE DESCUENTO!';
      }
      // Gana, pero ya cobró un descuento antes o está jugando de nuevo
      else if (gano) {
        this.mensaje = yaTieneDescuento
          ? '¡Tiraste un 6! (Ya tenés tu descuento, no se acumula)'
          : '¡Tiraste un 6! Pero el descuento es solo para la primera partida.';
      }
      else {
        this.mensaje = '¡Mala suerte! Seguí participando.';
      }

      this.resultadoJuego.emit(gano);
    }, 2000);
  }
}