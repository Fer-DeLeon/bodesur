import { Component, OnInit, ChangeDetectorRef, inject } from '@angular/core';
import { CommonModule } from '@angular/common';
import { ActivatedRoute, Router } from '@angular/router';
import { getFirestore, collection, query, where, getDocs } from 'firebase/firestore';
import { DatosFactura } from '../../core/utils/factura';
import { descargarFactura } from '../../core/utils/factura-pdf';
import { milisegundos } from '../../core/utils/fechas';
import { SpinnerService } from '../../core/spinner/spinner.service';
import { vibrarError } from '../../core/utils/vibracion';

// Pantalla a la que lleva la notificación "Tu factura está lista".
// Muestra la última factura del cliente (registrado o anónimo) y la descarga en PDF.
import { PaginadorComponent, paginar, totalPaginas } from '../../core/paginador/paginador';
@Component({
  selector: 'app-factura',
  standalone: true,
  imports: [CommonModule, PaginadorComponent],
  templateUrl: './factura.html',
  styleUrls: ['./factura.css']
})
export class FacturaComponent implements OnInit {
  private router = inject(Router);
  private cdr = inject(ChangeDetectorRef);
  private spinner = inject(SpinnerService);
  // Desde la notificación (/factura?descargar=1) la descarga arranca sola
  private descargaDirecta = inject(ActivatedRoute).snapshot.queryParamMap.get('descargar') === '1';

  factura: DatosFactura | null = null;
  pedidoId = '';
  errorGeneral: string | null = null;
  mensajeExito: string | null = null;
  descargando = false;
  cargado = false;
  paginaLineas = 1;
  readonly LINEAS_POR_PAGINA = 4;
  paginar = paginar;
  totalPaginas = totalPaginas;

  async ngOnInit() {
    const clienteId = localStorage.getItem('usuarioActivoId');
    if (!clienteId) {
      this.router.navigate(['/inicio']);
      return;
    }

    const fin = this.spinner.mostrar();
    try {
      // Cualquier cliente puede descargar el PDF (el registrado además la recibe por correo)

      const snap = await getDocs(query(
        collection(getFirestore(), 'pedidos'),
        where('clienteId', '==', clienteId),
        where('estado', '==', 'pagado')
      ));
      const pagados = snap.docs
        .map(d => ({ id: d.id, ...(d.data() as any) }))
        .filter(p => p.factura)
        .sort((a, b) => milisegundos(b.fecha) - milisegundos(a.fecha));

      if (pagados.length > 0) {
        this.factura = pagados[0].factura as DatosFactura;
        this.pedidoId = pagados[0].id;
      } else {
        this.errorGeneral = 'No encontramos ninguna factura a tu nombre.';
        vibrarError();
      }
    } catch (error) {
      console.error('Error buscando la factura:', error);
      this.errorGeneral = 'No se pudo cargar la factura. Revisá tu conexión.';
      vibrarError();
    } finally {
      fin();
      this.cargado = true;
      this.cdr.detectChanges();
    }

    if (this.descargaDirecta && this.factura) {
      await this.descargar();
    }
  }

  async descargar() {
    if (!this.factura || !this.pedidoId || this.descargando) return;
    this.descargando = true;
    this.errorGeneral = null;
    this.mensajeExito = null;
    const fin = this.spinner.mostrar();
    try {
      const listo = await descargarFactura(this.factura, this.pedidoId);
      if (listo) this.mensajeExito = 'Factura generada.';
    } catch (error) {
      console.error('Error al generar la factura:', error);
      this.errorGeneral = 'No se pudo generar la factura en PDF.';
      vibrarError();
    } finally {
      fin();
      this.descargando = false;
      this.cdr.detectChanges();
    }
  }

  volver() {
    this.router.navigate(['/ingreso-local']);
  }
}
