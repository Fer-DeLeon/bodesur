import { Component, OnInit, OnDestroy, ChangeDetectorRef } from '@angular/core';
import { CommonModule } from '@angular/common';
import { Router } from '@angular/router';
import { getFirestore, collection, query, where, onSnapshot, Unsubscribe, doc, getDoc } from 'firebase/firestore';
import { getAuth } from 'firebase/auth';
import { ClienteService } from '../../core/services/cliente.service';
import { DatosFactura, esClienteAnonimo } from '../../core/utils/factura';
import { descargarFactura } from '../../core/utils/factura-pdf';
import { SpinnerService } from '../../core/spinner/spinner.service';
import { vibrarError } from '../../core/utils/vibracion';

interface FacturaPantalla {
  fecha: string;
  mesa: string;
  cliente?: string;
  lineas: { nombre: string; cantidad: number; precioUnitario: number; importe: number }[];
  subtotal: number;
  descuentoPorc: number;
  descuento: number;
  propina: number;
  total: number;
}

import { PaginadorComponent, paginar, totalPaginas } from '../../core/paginador/paginador';
@Component({
  selector: 'app-espera-pago',
  standalone: true,
  imports: [CommonModule, PaginadorComponent],
  templateUrl: './espera-pago.html',
  styleUrls: ['./espera-pago.css']
})
export class EsperaPagoComponent implements OnInit, OnDestroy {
  private unsubscribePedido: Unsubscribe | null = null;
  private ultimoPedidoId: string | null = null;
  clienteUid: string = '';
  factura: FacturaPantalla | null = null;
  descargando = false;
  paginaLineas = 1;
  readonly LINEAS_POR_PAGINA = 4;
  paginar = paginar;
  totalPaginas = totalPaginas;
  esAnonimo = false; // solo el anónimo descarga el PDF; el registrado la recibe por correo
  errorFactura: string | null = null;

  constructor(
    private router: Router,
    private clienteService: ClienteService,
    private cdr: ChangeDetectorRef,
    private spinner: SpinnerService
  ) {}

  async ngOnInit() {
    const auth = getAuth();
    await auth.authStateReady();
    this.clienteUid = auth.currentUser?.uid || '';
    
    // 1. Primero el ID guardado en el dispositivo (registrados y anónimos)
    let idParaBuscar = localStorage.getItem('usuarioActivoId') || '';
    if (!idParaBuscar && this.clienteUid) {
      const cliente = await this.clienteService.obtenerClientePorUid(this.clienteUid);
      idParaBuscar = cliente?.id || this.clienteUid;
    }
    if (!idParaBuscar) {
      this.router.navigate(['/inicio']);
      return;
    }

    try {
      const clienteSnap = await getDoc(doc(getFirestore(), 'clientes', idParaBuscar));
      this.esAnonimo = esClienteAnonimo(clienteSnap.data()) || localStorage.getItem('rolUsuario') === 'anonimo';
    } catch {
      this.esAnonimo = localStorage.getItem('rolUsuario') === 'anonimo';
    }

    const q = query(
      collection(getFirestore(), 'pedidos'),
      where('clienteId', '==', idParaBuscar),
      where('estado', '==', 'pagando')
    );

    let inicializado = false;

    this.unsubscribePedido = onSnapshot(q, async (snap) => {
      if (snap.empty) {
        if (!inicializado) {
          // Entró a esta pantalla sin un pago pendiente (por ejemplo, el mozo ya cobró)
          await this.salir();
          return;
        }
        if (inicializado) {
          // El mozo cobró: si el pedido guardó la factura, se la mostramos
          await this.cargarFactura();
          if (!this.factura) {
            await this.salir(); // sin factura: comportamiento de siempre
          }
          this.cdr.detectChanges();
        }
      } else {
        inicializado = true;
        this.ultimoPedidoId = snap.docs[0].id;
      }
    });
  }

  private async cargarFactura() {
    if (!this.ultimoPedidoId) return;
    try {
      const snap = await getDoc(doc(getFirestore(), 'pedidos', this.ultimoPedidoId));
      this.factura = (snap.data()?.['factura'] as FacturaPantalla) ?? null;
    } catch (e) {
      console.error('No se pudo leer la factura', e);
    }
  }

  // El PDF se arma en el celular del cliente con los datos que guardó el mozo al cobrar
  async descargarFactura() {
    if (!this.factura || !this.ultimoPedidoId || this.descargando) return;
    this.descargando = true;
    this.errorFactura = null;
    const fin = this.spinner.mostrar();
    try {
      await descargarFactura(this.factura as DatosFactura, this.ultimoPedidoId);
    } catch (error) {
      console.error('Error al generar la factura:', error);
      this.errorFactura = 'No se pudo generar la factura en PDF.';
      vibrarError();
    } finally {
      fin();
      this.descargando = false;
      this.cdr.detectChanges();
    }
  }

  async salir() {
    // La estadía terminó: olvidamos la mesa y el pedido, pero NO cerramos la sesión.
    // Así el cliente puede volver a escanear el QR de la mesa (para ver que quedó libre)
    // y el QR de ingreso (para ver los resultados de las encuestas).
    localStorage.removeItem('mesaEscaneada');
    localStorage.removeItem('numeroMesaEscaneada');
    localStorage.removeItem('pedidoActivoIdParaEncuesta');

    this.router.navigate(['/ingreso-local']);
  }

  ngOnDestroy() {
    if (this.unsubscribePedido) {
      this.unsubscribePedido();
    }
  }
}