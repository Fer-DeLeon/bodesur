import { Component } from '@angular/core';
import { CommonModule } from '@angular/common';
import { Router } from '@angular/router';

@Component({
  selector: 'app-seleccion-empleado',
  standalone: true,
  imports: [CommonModule],
  templateUrl: './seleccion-empleado.html',
  styleUrls: ['./seleccion-empleado.css']
})
export class SeleccionEmpleadoComponent {

  constructor(private router: Router) {}

seleccionarRol(rol: string) {
    // Evaluamos qué rol llegó desde el HTML y navegamos a su pantalla específica
    switch (rol) {
      case 'dueno':
        this.router.navigate(['/menu-dueno']);
        break;
      case 'metre':
        this.router.navigate(['/menu-metre']);
        break;
      case 'mozo':
        this.router.navigate(['/menu-mozo']);
        break;
      case 'cocinero':
        this.router.navigate(['/menu-cocinero']);
        break;
      case 'cantinero':
        this.router.navigate(['/menu-cantinero']);
        break;
      case 'repartidor':
        this.router.navigate(['/menu-repartidor']);
        break;
    }
  }

  volverAlMenu() {
    this.router.navigate(['/ingreso-local']); // Ajustá a tu ruta de inicio
  }
}