import { Component, inject, ChangeDetectorRef } from '@angular/core';
import { CommonModule, Location } from '@angular/common';
import { BarcodeScanner, BarcodeFormat } from '@capacitor-mlkit/barcode-scanning';
import { Capacitor } from '@capacitor/core';
import { getFirestore, collection, query, where, getDocs, doc, getDoc } from 'firebase/firestore';
import { SpinnerService } from '../../core/spinner/spinner.service';
import { textoEstado } from '../../core/utils/textos';
import { vibrarError } from '../../core/utils/vibracion';

interface InfoMesa {
  numero: string;
  capacidad: string;
  tipo: string;
  disponibilidad: string;
  cliente: string | null;
}

// Lectura del QR de una mesa para el personal (metre, mozo, dueño, supervisor):
// muestra el número, la cantidad de lugares, el tipo y la disponibilidad.
// NO modifica la mesa.
@Component({
  selector: 'app-qr-mesa',
  standalone: true,
  imports: [CommonModule],
  templateUrl: './qr-mesa.html',
  styleUrls: ['./qr-mesa.css']
})
export class QrMesa {

  private location = inject(Location);
  private cdr = inject(ChangeDetectorRef);
  private spinner = inject(SpinnerService);
  private db = getFirestore();

  mensajeError: string | null = null;
  infoMesa: InfoMesa | null = null;
  textoEstado = textoEstado;

  private mostrarError(mensaje: string) {
    this.infoMesa = null;
    this.mensajeError = mensaje;
    vibrarError();
    this.cdr.detectChanges();
  }

  async procesarQR() {
    this.mensajeError = null;
    this.infoMesa = null;
    this.cdr.detectChanges();

    if (Capacitor.getPlatform() === 'web') {
      this.mostrarError('La lectura de códigos QR solo funciona en la aplicación del celular.');
      return;
    }

    let contenido = '';
    try {
      const { camera } = await BarcodeScanner.requestPermissions();
      if (camera !== 'granted') {
        this.mostrarError('Se necesitan permisos de cámara para escanear.');
        return;
      }
      const { barcodes } = await BarcodeScanner.scan({ formats: [BarcodeFormat.QrCode] });
      if (barcodes.length === 0) return;
      contenido = String(barcodes[0].rawValue ?? '').trim();
    } catch (error) {
      console.error('Error escaneando QR:', error);
      this.mostrarError('Se canceló el escaneo o hubo un problema con la cámara.');
      return;
    }

    if (!contenido.toUpperCase().startsWith('MESA-')) {
      this.mostrarError('El código QR no pertenece a una mesa.');
      return;
    }

    await this.cargarMesa(contenido.substring(5));
  }

  private async cargarMesa(numeroMesa: string) {
    const fin = this.spinner.mostrar();
    try {
      const snapshot = await getDocs(
        query(collection(this.db, 'mesas'), where('numero', '==', String(numeroMesa)))
      );

      if (snapshot.empty) {
        this.mostrarError(`La mesa ${numeroMesa} no existe.`);
        return;
      }

      const mesa = snapshot.docs[0].data();

      // Si está ocupada, mostramos quién está sentado
      let cliente: string | null = null;
      if (mesa['clienteId']) {
        const clienteSnap = await getDoc(doc(this.db, 'clientes', mesa['clienteId']));
        if (clienteSnap.exists()) {
          const c = clienteSnap.data();
          cliente = `${c['nombres'] || c['nombre'] || ''} ${c['apellidos'] || ''}`.trim() || null;
        }
      }

      this.infoMesa = {
        numero: String(mesa['numero']),
        capacidad: String(mesa['capacidad'] ?? ''),
        tipo: String(mesa['tipo'] ?? ''),
        disponibilidad: String(mesa['disponibilidad'] ?? ''),
        cliente
      };
    } catch (error) {
      console.error('Error consultando la mesa:', error);
      this.mostrarError('No se pudo consultar la mesa. Revisá tu conexión.');
    } finally {
      fin();
      this.cdr.detectChanges();
    }
  }

  volverAlMenu() {
    this.location.back();
  }
}
