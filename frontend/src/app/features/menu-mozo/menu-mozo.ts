import { Component, inject, OnInit, OnDestroy, ChangeDetectorRef } from '@angular/core';
import { CommonModule } from '@angular/common';
import { Router } from '@angular/router';
import { Chat } from '../chat/chat';
import { Firestore, collection, onSnapshot, doc, getDoc } from '@angular/fire/firestore';
import { EstadoVacioComponent } from '../../core/estado-vacio/estado-vacio';

@Component({
  selector: 'app-menu-mozo',
  standalone: true,
  imports: [EstadoVacioComponent, CommonModule, Chat],
  templateUrl: './menu-mozo.html',
  styleUrls: ['./menu-mozo.css']
})
export class MenuMozoComponent implements OnInit, OnDestroy {

  private router = inject(Router);
  private firestore = inject(Firestore);
  private cdr = inject(ChangeDetectorRef);

  mostrarChat: boolean = false;
  mostrandoListaMesas: boolean = false;
  mesaSeleccionada: any = null;

  mesasActivas: any[] = [];

  // Datos del mozo que firma las respuestas del chat
  mozoId: string = '';
  nombreMozo: string = 'Mozo';
  private unsubMesas: (() => void) | null = null;

  ngOnInit() {
    this.cargarDatosMozo();

    const mesasRef = collection(this.firestore, 'mesas');

    this.unsubMesas = onSnapshot(
      mesasRef,
      (snapshot) => {
        const todas = snapshot.docs.map(d => ({ id: d.id, ...(d.data() as any) }));
        this.mesasActivas = todas
          .filter((m: any) => this.estaOcupada(m))
          .sort((a: any, b: any) => Number(a.numero) - Number(b.numero));
        this.cdr.detectChanges();
      },
      (error) => console.error('[MOZO] error de Firestore:', error)
    );
  }

  ngOnDestroy() {
    this.unsubMesas?.();
  }

  // Nombre real del empleado, para que el cliente vea quién le responde
  private async cargarDatosMozo() {
    this.mozoId = localStorage.getItem('usuarioActivoId') || '';
    if (!this.mozoId) return;
    try {
      const snap = await getDoc(doc(this.firestore, 'empleados', this.mozoId));
      if (snap.exists()) {
        const datos = snap.data();
        this.nombreMozo = `${datos['nombres'] ?? ''} ${datos['apellidos'] ?? ''}`.trim() || 'Mozo';
      }
    } catch (error) {
      console.error('No se pudo leer el nombre del mozo:', error);
    }
  }

  // Una mesa cuenta como ocupada si tiene cliente asignado
  // o si alguno de los campos típicos de estado lo indica
  private estaOcupada(m: any): boolean {
    const estado = String(m.estado ?? '').trim().toLowerCase();
    return !!m.clienteId
      || m.disponibilidad === 'ocupada'
      || m.ocupada === true
      || m.disponible === false
      || ['ocupada', 'ocupado'].includes(estado);
  }

  abrirListaMesas() {
    this.mostrandoListaMesas = true;
  }

  cerrarListaMesas() {
    this.mostrandoListaMesas = false;
  }

  abrirChatMesa(mesa: any) {
    this.mesaSeleccionada = mesa;
    this.mostrarChat = true;
  }

  cerrarChat() {
    this.mostrarChat = false;
    this.mesaSeleccionada = null;
  }

  irRecibirPedidos() {
    this.router.navigate(['/recibir-pedidos']);
  }

  irPagos() {
    this.router.navigate(['/pagos']);
  }

  irQrMesa() {
    this.router.navigate(['/qr-mesa']);
  }

  irPedidosListos() {
    this.router.navigate(['/pedidos-mozo']);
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
}