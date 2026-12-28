import { Component, inject, OnInit, OnDestroy, ChangeDetectorRef } from '@angular/core';
import { CommonModule } from '@angular/common';
import { Router } from '@angular/router';
import { Firestore, collection, onSnapshot, doc, updateDoc } from '@angular/fire/firestore';
import { Capacitor } from '@capacitor/core';
import { Filesystem, Directory } from '@capacitor/filesystem';
import { Share } from '@capacitor/share';
import { SpinnerService } from '../../core/spinner/spinner.service';
import { vibrarError } from '../../core/utils/vibracion';
import { textoEstado } from '../../core/utils/textos';

import { ConfirmacionService } from '../../core/confirmacion/confirmacion.service';
import { EstadoVacioComponent } from '../../core/estado-vacio/estado-vacio';
@Component({
  selector: 'app-listado-mesas',
  standalone: true,
  imports: [EstadoVacioComponent, CommonModule],
  templateUrl: './listado-mesas.html',
  styleUrls: ['./listado-mesas.css']
})
export class ListadoMesasComponent implements OnInit, OnDestroy {
  private confirmacion = inject(ConfirmacionService);
  private firestore = inject(Firestore);
  private router = inject(Router);
  private cdr = inject(ChangeDetectorRef);
  private spinner = inject(SpinnerService);

  mesas: any[] = [];
  errorGeneral: string | null = null;
  mensajeExito: string | null = null;
  textoEstado = textoEstado;
  private unsubscribe: any;
  private finCarga: (() => void) | null = null;

  // Variables de paginación
  paginaActual: number = 1;
  mesasPorPagina: number = 4;

  ngOnInit() {
    const mesasRef = collection(this.firestore, 'mesas');
    this.finCarga = this.spinner.mostrar();

    // onSnapshot escucha los cambios en tiempo real
    this.unsubscribe = onSnapshot(mesasRef, (snapshot) => {
      // Conservamos qué QR estaba abierto para que no se cierre con cada actualización
      const abiertos = new Set(this.mesas.filter(m => m.mostrarQr).map(m => m.id));

      this.mesas = snapshot.docs.map(d => ({
        id: d.id,
        ...d.data(),
        mostrarQr: abiertos.has(d.id)
      }));

      // Ordena las mesas por número
      this.mesas.sort((a, b) => Number(a.numero) - Number(b.numero));

      // Si se borran mesas y la página quedó vacía, vuelve a la última disponible
      if (this.paginaActual > this.totalPaginas && this.totalPaginas > 0) {
        this.paginaActual = this.totalPaginas;
      }

      this.finCarga?.();
      this.cdr.detectChanges();
    }, (error) => {
      console.error('Error al escuchar las mesas:', error);
      this.finCarga?.();
      this.mostrarError('No se pudieron cargar las mesas. Revisá tu conexión.');
    });
  }

  ngOnDestroy() {
    this.finCarga?.();
    if (this.unsubscribe) {
      this.unsubscribe();
    }
  }

  private mostrarError(mensaje: string) {
    this.mensajeExito = null;
    this.errorGeneral = mensaje;
    vibrarError();
    this.cdr.detectChanges();
  }

  // --- LÓGICA DE PAGINACIÓN ---
  get mesasPaginadas() {
    const inicio = (this.paginaActual - 1) * this.mesasPorPagina;
    const fin = inicio + this.mesasPorPagina;
    return this.mesas.slice(inicio, fin);
  }

  get totalPaginas(): number {
    return Math.ceil(this.mesas.length / this.mesasPorPagina);
  }

  cambiarPagina(direccion: number) {
    const nuevaPagina = this.paginaActual + direccion;
    if (nuevaPagina >= 1 && nuevaPagina <= this.totalPaginas) {
      this.paginaActual = nuevaPagina;
    }
  }

  // --- ACCIONES DE LA MESA ---
  async liberarMesa(mesa: any) {
    if (!(await this.confirmacion.preguntar(`¿Querés liberar la mesa ${mesa.numero}?`))) return;
    this.errorGeneral = null;
    const mesaRef = doc(this.firestore, `mesas/${mesa.id}`);
    try {
      await this.spinner.envolver(updateDoc(mesaRef, { disponibilidad: 'vacia', clienteId: null }));
    } catch (error) {
      console.error('Error al liberar la mesa:', error);
      this.mostrarError('No se pudo liberar la mesa. Intentá de nuevo.');
    }
  }

  async ocuparMesa(mesa: any) {
    this.errorGeneral = null;
    const mesaRef = doc(this.firestore, `mesas/${mesa.id}`);
    try {
      await this.spinner.envolver(updateDoc(mesaRef, { disponibilidad: 'ocupada' }));
    } catch (error) {
      console.error('Error al ocupar la mesa:', error);
      this.mostrarError('No se pudo ocupar la mesa. Intentá de nuevo.');
    }
  }

  volver() {
    this.router.navigate(['/menu-dueno']);
  }

  async descargarQr(mesa: any) {
    if (!mesa.qrBase64) return;
    this.errorGeneral = null;
    this.mensajeExito = null;

    const nombreArchivo = `MESA_${mesa.numero}_BODESUR.png`;

    // En la computadora alcanza con un enlace de descarga
    if (!Capacitor.isNativePlatform()) {
      const enlaceDescarga = document.createElement('a');
      enlaceDescarga.href = mesa.qrBase64;
      enlaceDescarga.download = nombreArchivo;
      document.body.appendChild(enlaceDescarga);
      enlaceDescarga.click();
      document.body.removeChild(enlaceDescarga);
      return;
    }

    // En el celular el enlace no funciona: se guarda el archivo y se abre
    // el diálogo del sistema para guardarlo en Descargas, Drive, WhatsApp, etc.
    const fin = this.spinner.mostrar();
    try {
      const archivo = await Filesystem.writeFile({
        path: nombreArchivo,
        data: String(mesa.qrBase64).split(',')[1], // sin el encabezado "data:image/png;base64,"
        directory: Directory.Cache
      });
      fin();
      await Share.share({
        title: `Código QR de la mesa ${mesa.numero}`,
        url: archivo.uri,
        dialogTitle: 'Guardar o compartir el código QR'
      });
      this.mensajeExito = `Código QR de la mesa ${mesa.numero} listo.`;
      this.cdr.detectChanges();
    } catch (error: any) {
      fin();
      // Si el usuario cierra el diálogo no es un error
      const texto = String(error?.message ?? '').toLowerCase();
      if (texto.includes('cancel')) return;
      console.error('Error al descargar el QR:', error);
      this.mostrarError('No se pudo descargar el código QR.');
    }
  }
}
