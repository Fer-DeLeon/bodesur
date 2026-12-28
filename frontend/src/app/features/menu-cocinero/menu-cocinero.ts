import { Component } from '@angular/core';
import { CommonModule } from '@angular/common';
import { Router } from '@angular/router';

@Component({
  selector: 'app-menu-cocinero',
  standalone: true,
  imports: [CommonModule],
  templateUrl: './menu-cocinero.html',
  styleUrls: ['./menu-cocinero.css']
})
export class MenuCocineroComponent {

  constructor(private router: Router) {}

  verNotificaciones() {
    console.log('Abrir panel de notificaciones');
  }

  irAgregarPlato() {
    // Te redirige a la ruta que ya tenés vinculada en app.routes.ts
    this.router.navigate(['/agregar-plato']);
  }

  irPedidos() {
    this.router.navigate(['/pedidos-cocina']);
    // this.router.navigate(['/pedidos-cocina']);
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