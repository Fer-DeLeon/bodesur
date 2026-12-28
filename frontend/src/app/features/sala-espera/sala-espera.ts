import { Component, OnInit, OnDestroy, NgZone, ChangeDetectorRef, inject } from '@angular/core';
import { SpinnerService } from '../../core/spinner/spinner.service';
import { vibrarError } from '../../core/utils/vibracion';
import { CommonModule } from '@angular/common';
import { Router } from '@angular/router';
import { Firestore, doc, onSnapshot, updateDoc, collection, query, where, getDocs, deleteDoc, Unsubscribe } from '@angular/fire/firestore';

import { ConfirmacionService } from '../../core/confirmacion/confirmacion.service';
@Component({
  selector: 'app-sala-espera',
  standalone: true,
  imports: [CommonModule],
  templateUrl: './sala-espera.html',
  styleUrls: ['./sala-espera.css']
})
export class SalaEsperaComponent implements OnInit, OnDestroy {
  private confirmacion = inject(ConfirmacionService);
  private escuchaCliente!: Unsubscribe;
  private unsubscribe: (() => void) | null = null;
  errorGeneral: string | null = null;

  constructor(
    private firestore: Firestore,
    private router: Router,
    private ngZone: NgZone,
    private spinner: SpinnerService,
    private cdr: ChangeDetectorRef
  ) {}

  ngOnInit() {
    // Nueva espera: la mesa que se le asigne la tiene que volver a escanear
    localStorage.removeItem('mesaVerificada');
    const clienteId = localStorage.getItem('usuarioActivoId');
    if (!clienteId) {
      this.router.navigate(['/inicio']);
      return;
    }
    this.escucharEstadoMesa(clienteId);
  }

  escucharEstadoMesa(clienteId: string) {
    const referenciaCliente = doc(this.firestore, 'clientes', clienteId);

    this.unsubscribe = onSnapshot(referenciaCliente, (documento) => {
      const datos = documento.data();
      if (!datos) return;

      // NUEVO: Si el metre lo elimina (su estado vuelve a 'sin_asignar'), lo saca a la pantalla de escanear
      if (datos['estadoMesa'] === 'sin_asignar') {
        this.limpiarEspera();
        this.ngZone.run(() => {
          this.router.navigate(['/ingreso-local']); 
        });
        return;
      }

      // LÓGICA ANTERIOR: Si le asignan una mesa (estado diferente a en_espera y sin_asignar)
      if (datos['estadoMesa'] !== 'en_espera' && datos['estadoMesa'] !== 'sin_asignar' && datos['estadoMesa']) {
        this.limpiarEspera();
        this.ngZone.run(() => {
          this.router.navigate(['/cliente-en-mesa']); 
        });
      }
    });
  }

  irAEncuestas() {
    this.router.navigate(['/resultados-encuestas']);
  }

  // NUEVA FUNCIÓN: Actualiza Firestore y saca al cliente de la lista del metre
  async abandonarFila() {
    if (!(await this.confirmacion.preguntar('Vas a salir de la lista de espera y perder tu lugar.', '¿Está seguro?'))) return;
    const clienteId = localStorage.getItem('usuarioActivoId');
    this.errorGeneral = null;
    const fin = this.spinner.mostrar();
    if (clienteId) {
      try {
        // 1. Saca al cliente de la lista de espera
        const referenciaCliente = doc(this.firestore, 'clientes', clienteId);
        await updateDoc(referenciaCliente, { estadoMesa: 'sin_asignar' });

        // 2. Busca la notificación generada y LA BORRA por completo
        const qNotif = query(
          collection(this.firestore, 'notificaciones'),
          where('clienteId', '==', clienteId),
          where('destino', '==', 'metre')
        );
        const snap = await getDocs(qNotif);
        
        snap.forEach(async (documento) => {
          await deleteDoc(doc(this.firestore, 'notificaciones', documento.id));
        });

      } catch (error) {
        console.error('Error al abandonar la fila:', error);
        fin();
        this.errorGeneral = 'No se pudo salir de la fila. Intentá de nuevo.';
        vibrarError();
        this.cdr.detectChanges();
        return;
      }
    }
    fin();
    this.limpiarEspera();
    this.router.navigate(['/ingreso-local']);
  }

  limpiarEspera() {
    if (this.unsubscribe) {
      this.unsubscribe();
      this.unsubscribe = null;
    }
  }

  ngOnDestroy() {
    this.limpiarEspera();
  }
}