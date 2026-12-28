import { Component, Input, Output, EventEmitter } from '@angular/core';
import { CommonModule } from '@angular/common';
import { Cliente } from '../../../core/models/estadia';
import { jugoAlguna } from '../reglas';

@Component({
  selector: 'app-ruleta',
  standalone: true,
  imports: [CommonModule],
  templateUrl: './ruleta.html',
  styleUrl: './ruleta.css' // Opcional, pero usaremos clases de Tailwind
})
export class RuletaComponent {
  @Input() cliente!: Cliente;
  @Output() resultadoJuego = new EventEmitter<boolean>(); // Avisamos si ganó o perdió

  girando = false;
  rotacionActual = 0;
  mensaje: string | null = null;
  juegoTerminado = false;

  // Ya jugó este juego antes?
  get yaJugo(): boolean {
    return jugoAlguna(this.cliente);
  }

  girarRuleta() {
    if (this.girando) return;

    this.girando = true;
    this.mensaje = null;

    // 1. Sorteo interno (30% de ganar como habíamos definido)
    const gano = Math.random() < 0.30;

    // 2. Calculamos los grados de giro
    // Damos 5 vueltas completas (1800 grados) de pura animación
    const vueltasExtra = 1800;

    // Si gana, forzamos a que frene en un ángulo ganador (ej. entre 0 y 60 grados)
    // Si pierde, forzamos a que frene en un ángulo perdedor (ej. entre 60 y 360 grados)
    const anguloRueda = gano
      ? Math.floor(Math.random() * 60)
      : 60 + Math.floor(Math.random() * 300);

    const vueltas = (Math.floor(this.rotacionActual / 360) + 5) * 360;
    this.rotacionActual = vueltas + ((360 - anguloRueda) % 360);

    // 3. Esperamos que termine la animación de CSS (3 segundos)
    setTimeout(() => {
      this.girando = false;
      this.juegoTerminado = true;

      const esPrimerIntento = !jugoAlguna(this.cliente);
      const yaTieneDescuento = !!this.cliente.descuentoAplicado;

      if (this.cliente.tipoCliente === 'anonimo') {
        this.mensaje = gano ? '¡Qué suerte! (Modo Anónimo)' : 'No hubo suerte esta vez.';
      }
      else if (gano && esPrimerIntento && !yaTieneDescuento) {
        this.mensaje = '¡GANASTE EL 20% DE DESCUENTO!';
      }
      else if (gano) {
        this.mensaje = yaTieneDescuento
          ? '¡Ganaste! (Ya tenés tu descuento, no se acumula)'
          : '¡Ganaste! Pero el descuento es solo para la primera partida.';
      }
      else {
        this.mensaje = '¡Mala suerte! Seguí participando.';
      }

      this.resultadoJuego.emit(gano);
    }, 3000);
  }
}