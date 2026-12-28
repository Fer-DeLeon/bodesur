import { Component, Input, Output, EventEmitter } from '@angular/core';
import { CommonModule } from '@angular/common';
import { Cliente } from '../../../core/models/estadia';
import { jugoAlguna } from '../reglas';

@Component({
  selector: 'app-moneda',
  standalone: true,
  imports: [CommonModule],
  templateUrl: './moneda.html',
  styleUrls: ['./moneda.css']
})
export class MonedaComponent {
  @Input() cliente!: Cliente;
  @Output() resultadoJuego = new EventEmitter<boolean>();

  lanzando = false;
  rotacionY = 0; // Controla el giro 3D
  mensaje: string | null = null;

  get yaJugo(): boolean {
    return jugoAlguna(this.cliente);
  }

  lanzarMoneda() {
    if (this.lanzando) return;

    this.lanzando = true;
    this.mensaje = null;

    // 1. Sorteo: 50% de probabilidad
    const gano = Math.random() < 0.50;

    // 2. Calculamos los giros
    // 1800 grados = 5 vueltas completas.
    // Si gana (Cara), frena en 0 grados extra. Si pierde (Ceca), suma 180 grados extra para quedar de espaldas.
    
    const base = Math.floor(this.rotacionY / 360) * 360;
    this.rotacionY = base + 1800 + (gano ? 0 : 180);

    // 3. Esperamos 2 segundos (lo que dura la transición CSS)
    setTimeout(() => {
      this.lanzando = false;

      const esPrimerIntento = !jugoAlguna(this.cliente);
      const yaTieneDescuento = !!this.cliente.descuentoAplicado;

      if (this.cliente.tipoCliente === 'anonimo') {
        this.mensaje = gano ? '¡Salió Cara! (Modo Anónimo)' : 'Salió Ceca.';
      }
      else if (gano && esPrimerIntento && !yaTieneDescuento) {
        this.mensaje = '¡GANASTE EL 10% DE DESCUENTO!';
      }
      else if (gano) {
        this.mensaje = yaTieneDescuento
          ? '¡Salió Cara! (Ya tenés tu descuento, no se acumula)'
          : '¡Salió Cara! Pero el descuento es solo para la primera partida.';
      }
      else {
        this.mensaje = 'Salió Ceca. ¡Mala suerte!';
      }

      this.resultadoJuego.emit(gano);
    }, 2000);
  }
}