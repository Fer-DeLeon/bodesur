import { vibrarError } from '../../core/utils/vibracion';
import { Component, ChangeDetectorRef, OnInit } from '@angular/core';
import { CommonModule } from '@angular/common';
import { Router } from '@angular/router';
import { BarcodeScanner, BarcodeFormat } from '@capacitor-mlkit/barcode-scanning';
import { Haptics, NotificationType } from '@capacitor/haptics';
import { Capacitor } from '@capacitor/core';
import { Chat } from '../chat/chat';
import { getFirestore, doc, getDoc, collection, query, where, getDocs } from 'firebase/firestore';
import { ESTADOS_PEDIDO_ACTIVO } from '../../core/utils/sesion';
import { getAuth } from 'firebase/auth';
import { ClienteService } from '../../core/services/cliente.service';
import { SpinnerService } from '../../core/spinner/spinner.service';

@Component({
  selector: 'app-cliente-en-mesa',
  standalone: true,
  imports: [CommonModule, Chat],
  templateUrl: './cliente-en-mesa.html',
  styleUrls: ['./cliente-en-mesa.css']
})
export class ClienteEnMesaComponent implements OnInit {
  mostrarChat = false;
  errorGeneral: string | null = null;

  mesaIdDinamico = '';
  numeroMesa = '';
  nombreClienteDinamico = '';
  clienteUid = '';
  // Punto 10: hasta que no escanea el QR de SU mesa, no ve el menú, el chat ni el estado
  mesaVerificada = false;

  constructor(
    private router: Router,
    private cdr: ChangeDetectorRef,
    private clienteService: ClienteService,
    private spinner: SpinnerService
  ) { }

  async ngOnInit() {
    await this.cargarDatos();
  }

  // Busca al cliente probando primero el ID guardado en el dispositivo
  // (anónimos) y después el UID de Firebase Auth (registrados).
  private async cargarDatos() {
  const fin = this.spinner.mostrar();
  try {
    const auth = getAuth();
    await auth.authStateReady();

    let cliente: any = null;

    // Anónimos: el ID del documento está guardado en el dispositivo
    const idLocal = localStorage.getItem('usuarioActivoId');
    if (idLocal) {
      cliente = await this.clienteService.obtenerClientePorId(idLocal);
      if (cliente) this.clienteUid = idLocal;
    }

    // Registrados: se busca por el UID de Firebase Auth
    if (!cliente && auth.currentUser?.uid) {
      cliente = await this.clienteService.obtenerClientePorUid(auth.currentUser.uid);
      if (cliente) this.clienteUid = auth.currentUser.uid;
    }

    this.nombreClienteDinamico = cliente?.nombres || cliente?.nombre || 'Cliente';

    const mesaId = cliente?.mesaId || cliente?.mesaAsignadaId;
    this.mesaIdDinamico = mesaId || 'SIN_MESA';

    if (mesaId) {
      const mesaSnap = await getDoc(doc(getFirestore(), 'mesas', mesaId));
      this.numeroMesa = String(
        mesaSnap.data()?.['numero'] ?? cliente?.mesaAsignadaNumero ?? ''
      );
    }
    this.mesaVerificada = !!mesaId && localStorage.getItem('mesaVerificada') === mesaId;
  } catch (e) {
    console.error('Error al cargar los datos del cliente:', e);
    this.mesaIdDinamico = 'SIN_MESA';
    this.errorGeneral = 'No se pudieron cargar tus datos. Revisá tu conexión.';
    vibrarError();
  }
  fin();
  this.cdr.detectChanges();
}

  irAJuegos() { this.router.navigate(['/juegos']); }
  irAlMenu() { this.router.navigate(['/menu']); }
  abrirChat() { this.mostrarChat = true; }
  // Solo va al estado si el cliente ya hizo algún pedido
  async verEstadoPedido() {
    this.errorGeneral = null;
    const clienteId = localStorage.getItem('usuarioActivoId') || this.clienteUid;
    try {
      const pedidos = await this.spinner.envolver(getDocs(query(
        collection(getFirestore(), 'pedidos'),
        where('clienteId', '==', clienteId),
        where('estado', 'in', ESTADOS_PEDIDO_ACTIVO)
      )));
      if (pedidos.empty) {
        this.errorGeneral = 'Todavía no hiciste ningún pedido. Escaneá el QR de tu mesa para ver el menú.';
        vibrarError();
        this.cdr.detectChanges();
        return;
      }
      this.router.navigate(['/estado-pedido']);
    } catch (error) {
      console.error('Error al consultar el pedido:', error);
      this.errorGeneral = 'No se pudo consultar el estado del pedido.';
      vibrarError();
      this.cdr.detectChanges();
    }
  }

  async escanearQRMenu() {
    this.errorGeneral = null;
    this.cdr.detectChanges();

    if (Capacitor.getPlatform() === 'web') {
      await this.procesarQRMenu(this.mesaIdDinamico);
      return;
    }

    try {
      const { barcodes } = await BarcodeScanner.scan({ formats: [BarcodeFormat.QrCode] });
      if (barcodes.length > 0 && barcodes[0].rawValue) {
        await this.procesarQRMenu(barcodes[0].rawValue);
      }
    } catch (error) {
      this.errorGeneral = 'No se pudo abrir la cámara.';
      vibrarError();
      this.cdr.detectChanges();
    }
  }

  async procesarQRMenu(codigoMesa: string) {
    // Por si el metre asignó la mesa después de abrir esta pantalla
    if (!this.mesaIdDinamico || this.mesaIdDinamico === 'SIN_MESA') {
      await this.cargarDatos();
    }

    if (!this.mesaIdDinamico || this.mesaIdDinamico === 'SIN_MESA') {
      this.errorGeneral = 'Todavía no tenés una mesa asignada.';
    } else {
      const c = codigoMesa.trim();
      if (c === `MESA-${this.numeroMesa}` || c === this.mesaIdDinamico) {
        // Siempre guardamos el ID del documento de la mesa (no el texto del QR)
        localStorage.setItem('mesaEscaneada', this.mesaIdDinamico);
        localStorage.setItem('numeroMesaEscaneada', this.numeroMesa);
        localStorage.setItem('mesaVerificada', this.mesaIdDinamico);
        this.mesaVerificada = true;
        this.cdr.detectChanges();
        await Haptics.notification({ type: NotificationType.Success }).catch(() => {});
        return;
      }
      this.errorGeneral = `Esa no es tu mesa. Tu mesa asignada es la número ${this.numeroMesa}.`;
    }

    this.cdr.detectChanges();
    await Haptics.notification({ type: NotificationType.Error });
  }
}