import { vibrarError } from '../core/utils/vibracion';
import { Component, OnInit, ChangeDetectorRef } from '@angular/core';
import { CommonModule } from '@angular/common';
import { Router } from '@angular/router';
import { BarcodeScanner, BarcodeFormat } from '@capacitor-mlkit/barcode-scanning';
import { Capacitor } from '@capacitor/core';
import { getFirestore, collection, query, where, getDocs, doc, updateDoc, getDoc } from 'firebase/firestore';
import { getAuth } from 'firebase/auth';
import { ClienteService } from '../core/services/cliente.service';
import { SpinnerService } from '../core/spinner/spinner.service';
import { enviarPush, registrarNotificacion, tokensDeEmpleados } from '../core/utils/push';

interface LineaCuenta {
  nombre: string;
  cantidad: number;
  precioUnitario: number;
  importe: number;
}

import { PaginadorComponent, paginar, totalPaginas } from '../core/paginador/paginador';
@Component({
  selector: 'app-propina',
  standalone: true,
  imports: [CommonModule, PaginadorComponent],
  templateUrl: './propina.html',
  styleUrls: ['./propina.css']
})
export class Propina implements OnInit {
  pedidosIds: string[] = [];
  subtotal: number = 0;
  descuentoJuego: number = 0;
  porcentajePropina: number = 0;
  nivelPropina: string = 'Sin asignar';
  numeroMesa: string = 'N/A'; // Lo guardamos para la notificación
  paginaLineas = 1;
  readonly LINEAS_POR_PAGINA = 3;
  paginar = paginar;
  totalPaginas = totalPaginas;
  lineas: LineaCuenta[] = [];
  propinaEscaneada: boolean = false;
  procesandoPago: boolean = false;
  errorGeneral: string | null = null;
  yaPago = false;

  constructor(
    private router: Router,
    private cdr: ChangeDetectorRef,
    private clienteService: ClienteService,
    private spinner: SpinnerService
  ) { }

  async ngOnInit() {
    const fin = this.spinner.mostrar();
    try {
      const auth = getAuth();
      await auth.authStateReady();
      const clienteId = localStorage.getItem('usuarioActivoId');

      if (!clienteId) {
        fin();
        this.errorGeneral = 'No se encontró la sesión activa.';
        vibrarError();
        this.cdr.detectChanges();
        return;
      }

      // 1. Buscamos al cliente en Firestore para saber en qué mesa lo sentó el Metre
      const clienteSnap = await getDoc(doc(getFirestore(), 'clientes', clienteId));
      if (!clienteSnap.exists()) {
        fin();
        this.errorGeneral = 'No se encontraron tus datos de cliente.';
        vibrarError();
        this.cdr.detectChanges();
        return;
      }

      const clienteData = clienteSnap.data();
      this.descuentoJuego = clienteData['descuentoAplicado'] || 0;
      const mesaIdReal = clienteData['mesaId'];

      // 2. Número de la mesa. Sin mesa, es un pedido a domicilio (punto 30).
      let numeroMesaDB = 'Domicilio';
      this.numeroMesa = 'Domicilio';
      if (mesaIdReal) {
        const mesaSnap = await getDoc(doc(getFirestore(), 'mesas', mesaIdReal));
        if (mesaSnap.exists()) {
          numeroMesaDB = String(mesaSnap.data()['numero']);
          this.numeroMesa = numeroMesaDB;
        }
      }

    const q = query(
      collection(getFirestore(), 'pedidos'),
      where('estado', 'in', ['recibido', 'cuenta_pedida', 'pagando'])
    );

    const snap = await getDocs(q);
    const mapa = new Map<string, LineaCuenta>();
    const estados: string[] = [];
    let subtotalCalculado = 0;
    this.pedidosIds = [];
    let encontroPedidos = false;

    if (!snap.empty) {
      snap.forEach(docSnap => {
        const data = docSnap.data();

        // Comparamos con todas las variantes posibles en las que se pudo haber guardado la mesa
        const coincideMesa = 
          (!!mesaIdReal && data['mesa'] === mesaIdReal) || 
          data['mesa'] === numeroMesaDB || 
          data['mesa'] === `MESA-${numeroMesaDB}` ||
          data['clienteId'] === clienteId;

        if (coincideMesa) {
          encontroPedidos = true;
          estados.push(data['estado']);
          this.pedidosIds.push(docSnap.id);

          if (data['items'] && Array.isArray(data['items'])) {
            data['items'].forEach((item: any) => {
              const precio = item.precio ?? item.producto?.precio ?? 0;
              const cantidad = item.cantidad ?? 1;
              subtotalCalculado += precio * cantidad;
              
              const nombreItem = item.nombre ?? item.producto?.nombre ?? 'Producto';
              const clave = item.id ?? item.producto?.id ?? nombreItem;
              
              const previo = mapa.get(clave);
              if (previo) {
                previo.cantidad += cantidad;
                previo.importe += precio * cantidad;
              } else {
                mapa.set(clave, {
                  nombre: nombreItem,
                  cantidad: cantidad,
                  precioUnitario: precio,
                  importe: precio * cantidad
                });
              }
            });
          }
        }
      });

      this.subtotal = subtotalCalculado;
      this.lineas = Array.from(mapa.values());

      // Si ya pagó (por ejemplo, cerró la aplicación y volvió), va directo a la espera del mozo
      this.yaPago = encontroPedidos && estados.every(e => e === 'pagando');
      if (this.yaPago) {
        fin();
        this.router.navigate(['/espera-pago']);
        return;
      }

      if (!encontroPedidos) {
        this.errorGeneral = 'No hay pedidos pendientes de pago para esta mesa.';
      } else {
        this.errorGeneral = null;
      }
    } else {
      this.errorGeneral = 'No hay pedidos recibidos o pagando en el sistema.';
    }
    } catch (e) {
      console.error('Error cargando la cuenta:', e);
      this.errorGeneral = 'Error al cargar los consumos.';
      vibrarError();
    }
    fin();
    this.cdr.detectChanges();
  }

  get montoDescuento(): number {
    return Math.round((this.subtotal * this.descuentoJuego) / 100);
  }

  get montoPropina(): number {
    const base = this.subtotal - this.montoDescuento;
    return Math.round((base * this.porcentajePropina) / 100);
  }

  get totalFinal(): number {
    return this.subtotal - this.montoDescuento + this.montoPropina;
  }

  async escanearPropina() {
    this.errorGeneral = null;

    if (Capacitor.getPlatform() === 'web') {
      this.procesarQR('PROPINA-EXCELENTE');
      return;
    }

    try {
      const { barcodes } = await BarcodeScanner.scan({ formats: [BarcodeFormat.QrCode] });
      if (barcodes.length > 0 && barcodes[0].rawValue) {
        this.procesarQR(barcodes[0].rawValue);
      }
    } catch (error) {
      this.errorGeneral = 'No se pudo leer el código QR.';
      vibrarError();
      this.cdr.detectChanges();
    }
  }

  // Punto 21: una vez escaneado el QR, la propina se puede cambiar antes de pagar
  readonly NIVELES = [
    { codigo: 'PROPINA-MALO', nombre: 'Malo', porcentaje: 0 },
    { codigo: 'PROPINA-REGULAR', nombre: 'Regular', porcentaje: 5 },
    { codigo: 'PROPINA-BUENO', nombre: 'Bueno', porcentaje: 10 },
    { codigo: 'PROPINA-MUYBUENO', nombre: 'Muy bueno', porcentaje: 15 },
    { codigo: 'PROPINA-EXCELENTE', nombre: 'Excelente', porcentaje: 20 }
  ];

  cambiarPropina(codigo: string) {
    if (this.yaPago || this.procesandoPago) return;
    this.errorGeneral = null;
    this.procesarQR(codigo);
  }

  procesarQR(codigo: string) {
    const qrLimpiado = codigo.trim().toUpperCase();

    switch (qrLimpiado) {
      case 'PROPINA-EXCELENTE':
        this.nivelPropina = 'Excelente';
        this.porcentajePropina = 20;
        break;
      case 'PROPINA-MUYBUENO':
        this.nivelPropina = 'Muy Bueno';
        this.porcentajePropina = 15;
        break;
      case 'PROPINA-BUENO':
        this.nivelPropina = 'Bueno';
        this.porcentajePropina = 10;
        break;
      case 'PROPINA-REGULAR':
        this.nivelPropina = 'Regular';
        this.porcentajePropina = 5;
        break;
      case 'PROPINA-MALO':
        this.nivelPropina = 'Malo';
        this.porcentajePropina = 0;
        break;
      default:
        this.errorGeneral = 'Código QR no reconocido para propinas.';
        vibrarError();
        this.cdr.detectChanges();
        return;
    }

    this.propinaEscaneada = true;
    this.cdr.detectChanges();
  }

  // El pago les llega al mozo, al dueño y al supervisor
  async enviarNotificacionPago() {
    try {
      const delivery = this.numeroMesa === 'Domicilio';
      const mensaje = delivery
        ? `Un cliente pagó $${this.totalFinal} de su pedido a domicilio. Falta confirmar el pago.`
        : `La mesa ${this.numeroMesa} pagó $${this.totalFinal}. Falta confirmar el pago.`;
      const ruta = delivery ? '/pagos?modo=delivery' : '/pagos';
      await registrarNotificacion({
        titulo: '¡Pago a confirmar!',
        mensaje,
        ruta,
        destino: 'administracion_mozo'
      });
      // En un pedido a domicilio el pago lo confirma el repartidor
      const tokens = await tokensDeEmpleados(delivery ? ['repartidor', 'dueno', 'supervisor'] : ['mozo', 'dueno', 'supervisor']);
      await enviarPush(tokens, '¡Pago a confirmar!', mensaje, ruta);
    } catch (error) {
      console.error('Error notificando el pago:', error);
    }
  }

  async confirmarPago() {
    if (this.pedidosIds.length === 0 || !this.propinaEscaneada) return;
    this.procesandoPago = true;
    this.errorGeneral = null;
    this.cdr.detectChanges();
    const fin = this.spinner.mostrar();

    try {
      // 1. Marcamos el pago: recién ahora el mozo lo ve en su lista para cobrar
      for (const id of this.pedidosIds) {
        await updateDoc(doc(getFirestore(), 'pedidos', id), {
          estado: 'pagando',
          totalAbonado: this.totalFinal,
          propinaElegida: this.nivelPropina,
          porcentajePropina: this.porcentajePropina,
          montoPropina: this.montoPropina
        });
      }

      // 2. Avisamos al mozo, al dueño y al supervisor
      await this.enviarNotificacionPago();

      fin();
      this.router.navigate(['/espera-pago']);
    } catch (e) {
      fin();
      this.errorGeneral = 'Hubo un error al procesar el pago.';
      vibrarError();
      this.procesandoPago = false;
      this.cdr.detectChanges();
    }
  }

}