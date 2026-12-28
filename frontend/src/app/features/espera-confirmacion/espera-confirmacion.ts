import { Component, OnInit, OnDestroy, NgZone, ChangeDetectorRef } from '@angular/core';
import { CommonModule } from '@angular/common';
import { Router } from '@angular/router';
import { Firestore, doc, onSnapshot } from '@angular/fire/firestore';

@Component({
  selector: 'app-espera-confirmacion',
  standalone: true,
  imports: [CommonModule],
  templateUrl: './espera-confirmacion.html',
  styleUrls: ['./espera-confirmacion.css']
})
export class EsperaConfirmacionComponent implements OnInit, OnDestroy {
  
  registroRechazado = false;
  private unsubscribe: (() => void) | null = null;

  constructor(
    private firestore: Firestore,
    private router: Router,
    private ngZone: NgZone,
    private cdr: ChangeDetectorRef
  ) {}

  ngOnInit() {
    const clienteId = localStorage.getItem('clienteIdEnEspera');
    if (!clienteId) {
      this.router.navigate(['/inicio']);
      return;
    }
    this.escucharEstadoCliente(clienteId);
  }

  escucharEstadoCliente(clienteId: string) {
    const referenciaCliente = doc(this.firestore, 'clientes', clienteId);

    this.unsubscribe = onSnapshot(referenciaCliente, (documento) => {
      const datos = documento.data();
      if (!datos) return;

      if (datos['estadoAprobacion'] === 'rechazado') {
        this.limpiarEspera();
        this.ngZone.run(() => {
          this.registroRechazado = true; 
          this.cdr.detectChanges();
        });
        return;
      }

      if (datos['estadoAprobacion'] === 'aprobado') {
        this.limpiarEspera();
        
        // Iniciamos la sesión local
        localStorage.setItem('usuarioActivoId', clienteId);
        localStorage.setItem('rolUsuario', 'cliente');

        this.ngZone.run(() => {
          this.router.navigate(['/ingreso-local']); // Pasa a escanear el QR
        });
      }
    });
  }

  volverAlInicio() {
    this.router.navigate(['/inicio']);
  }

  limpiarEspera() {
    localStorage.removeItem('clienteIdEnEspera');
    if (this.unsubscribe) {
      this.unsubscribe();
      this.unsubscribe = null;
    }
  }

  ngOnDestroy() {
    this.limpiarEspera();
  }
}