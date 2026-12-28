import { Component, inject } from '@angular/core';
import { Router } from '@angular/router';

@Component({
  selector: 'app-menu-repartidor',
  standalone: true,
  templateUrl: './menu-repartidor.html',
  styleUrls: ['../../../core/estilos/pantalla-base.css', './menu-repartidor.css']
})
export class MenuRepartidorComponent {
  private router = inject(Router);

  irPedidos() { this.router.navigate(['/repartidor-pedidos']); }
  irCobros() { this.router.navigateByUrl('/pagos?modo=delivery'); }
  volver() { this.router.navigate(['/ingreso-local']); }
}
