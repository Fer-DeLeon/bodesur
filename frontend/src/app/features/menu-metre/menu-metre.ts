import { Component, OnInit, OnDestroy, ChangeDetectorRef } from '@angular/core';
import { CommonModule } from '@angular/common';
import { Router } from '@angular/router';
import { Firestore, collection, query, where, onSnapshot, Unsubscribe } from '@angular/fire/firestore';

@Component({
  selector: 'app-menu-metre',
  standalone: true,
  imports: [CommonModule],
  templateUrl: './menu-metre.html',
  styleUrls: ['./menu-metre.css']
})
export class MenuMetreComponent implements OnInit, OnDestroy {
  cantidadNoLeidas: number = 0;
  textoBadge: string = '';
  private unsubscribeNotificaciones!: Unsubscribe;

  constructor(private router: Router, private firestore: Firestore, private cdr: ChangeDetectorRef) {}

  ngOnInit() {
    this.escucharNotificaciones();
  }

  escucharNotificaciones() {
    const q = query(
      collection(this.firestore, 'notificaciones'),
      where('destino', '==', 'metre'),
      where('leido', '==', false)
    );

    this.unsubscribeNotificaciones = onSnapshot(q, (snapshot) => {
      this.cantidadNoLeidas = snapshot.docs.length;
      this.textoBadge = this.cantidadNoLeidas > 9 ? '+9' : this.cantidadNoLeidas.toString();
    this.cdr.detectChanges();
    });
  }

  ngOnDestroy() {
    if (this.unsubscribeNotificaciones) this.unsubscribeNotificaciones();
  }

  verNotificaciones() {
    localStorage.setItem('filtroNotificaciones', 'metre');
    this.router.navigate(['/historial-notificaciones']);
  }

  irRegistrarCliente() { this.router.navigate(['/alta-cliente']); }
  irAsignarMesa() { this.router.navigate(['/asignacion']); }
  irQrMesa() { this.router.navigate(['/qr-mesa']); }
  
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