import { Component, OnInit, OnDestroy, ChangeDetectorRef } from '@angular/core';
import { CommonModule } from '@angular/common';
import { Router } from '@angular/router';
import { Firestore, collection, query, where, onSnapshot, Unsubscribe } from '@angular/fire/firestore';

@Component({
  selector: 'app-menu-dueno',
  standalone: true,
  imports: [CommonModule],
  templateUrl: './menu-dueno.html',
  styleUrls: ['./menu-dueno.css']
})
export class MenuDuenoComponent implements OnInit, OnDestroy {
  cantidadNoLeidas: number = 0;
  textoBadge: string = '';
  private unsubscribeNotificaciones!: Unsubscribe;

  constructor(
    private router: Router,
    private firestore: Firestore,
    private cdr: ChangeDetectorRef
  ) {}

  ngOnInit() {
    this.escucharNotificaciones();
  }

  escucharNotificaciones() {
    const q = query(
      collection(this.firestore, 'notificaciones'),
      where('destino', '==', 'administracion'),
      where('leido', '==', false)
    );

    // onSnapshot escucha los cambios en tiempo real
    this.unsubscribeNotificaciones = onSnapshot(q, (snapshot) => {
      this.cantidadNoLeidas = snapshot.docs.length;
      this.textoBadge = this.cantidadNoLeidas > 9 ? '+9' : this.cantidadNoLeidas.toString();
      this.cdr.detectChanges();
    });
  }

  ngOnDestroy() {
    if (this.unsubscribeNotificaciones) {
      this.unsubscribeNotificaciones(); // Corta la escucha al salir de la pantalla
    }
  }

  verNotificaciones() {
    localStorage.removeItem('filtroNotificaciones');
    this.router.navigate(['/historial-notificaciones']);
  }

  irAgregarEmpleado() {
    this.router.navigate(['/alta-empleados']);
  }

  irAgregarMesa() {
    this.router.navigate(['/mesas']);
  }

  irListadoClientes() {
    this.router.navigate(['/clientes-aprobar']); 
  }

  irNotificacionesPago() {
    localStorage.setItem('filtroNotificaciones', 'pagos');
    this.router.navigate(['/historial-notificaciones']);
  }

  volverAlMenu() {
    const rol = localStorage.getItem('rolUsuario');
    switch (rol) {
      case 'dueno':
      case 'supervisor':
        this.router.navigate(['/seleccion-empleado']);
        break;
      case 'metre':
      case 'cocinero':
      case 'cantinero':
      case 'mozo':
        this.router.navigate(['/ingreso-local']);
        break;
      default:
        this.router.navigate(['/inicio']);
        break;
    }
  }

  irListadoMesas() {
  this.router.navigate(['/gestion-mesas']); 
}

  irReservas() {
    this.router.navigate(['/gestion-reservas']);
  }

  irDelivery() {
    this.router.navigate(['/gestion-delivery']);
  }
}
