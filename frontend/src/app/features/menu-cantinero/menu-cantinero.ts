import { Component, inject } from '@angular/core';
import { CommonModule } from '@angular/common';
import { Router } from '@angular/router';

@Component({
  selector: 'app-menu-cantinero',
  standalone: true,
  imports: [CommonModule],
  templateUrl: './menu-cantinero.html',
  styleUrls: ['./menu-cantinero.css']
})
export class MenuCantineroComponent {
  
  // Declaramos el router una sola vez y de forma limpia
  private router = inject(Router);

  verNotificaciones() {
    console.log('Abrir panel de notificaciones');
  }

  irAgregarBebida() {
    // Te lleva al componente de productos configurado para bebidas
    this.router.navigate(['/agregar-bebida']);
  }

  irPedidos() {
    console.log('Navegar a Pedidos de Barra');
    this.router.navigate(['/pedidos-cantinero']);
  }

  volverAlMenu() {
    const rol = localStorage.getItem('rolUsuario');

    switch (rol) {
      // Dueños y supervisores vuelven a la selección de empleado
      case 'dueno':
      case 'supervisor':
        this.router.navigate(['/seleccion-empleado']);
        break;

      // Todo el personal operativo vuelve a la puerta (ingreso-local)
      case 'metre':
      case 'cocinero':
      case 'cantinero':
      case 'mozo':
        this.router.navigate(['/ingreso-local']);
        break;

      // Clientes normales o usuarios sin sesión vuelven al inicio
      default:
        this.router.navigate(['/inicio']);
        break;
    }
  }
}