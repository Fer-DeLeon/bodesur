import { Component, OnInit, OnDestroy, ChangeDetectorRef, inject } from '@angular/core';
import { CommonModule } from '@angular/common';
import { Router } from '@angular/router';
import { getFirestore, collection, query, where, onSnapshot, doc, updateDoc, getDoc, Unsubscribe } from 'firebase/firestore';
import { Chat } from '../../chat/chat';
import { SpinnerService } from '../../../core/spinner/spinner.service';
import { ConfirmacionService } from '../../../core/confirmacion/confirmacion.service';
import { vibrarError } from '../../../core/utils/vibracion';
import { enviarPush, registrarNotificacion, tokensDeEmpleados } from '../../../core/utils/push';
import { milisegundos, formatearFecha } from '../../../core/utils/fechas';
import { textoEstadoDelivery } from '../../../core/utils/delivery';

// Seguimiento del pedido a domicilio del cliente (puntos 27 a 30)
import { PaginadorComponent, paginar, totalPaginas } from '../../../core/paginador/paginador';
import { EstadoVacioComponent } from '../../../core/estado-vacio/estado-vacio';
@Component({
  selector: 'app-mi-delivery',
  standalone: true,
  imports: [EstadoVacioComponent, CommonModule, Chat, PaginadorComponent],
  templateUrl: './mi-delivery.html',
  styleUrls: ['../../../core/estilos/pantalla-base.css', './mi-delivery.css']
})
export class MiDeliveryComponent implements OnInit, OnDestroy {
  private router = inject(Router);
  private cdr = inject(ChangeDetectorRef);
  private spinner = inject(SpinnerService);
  private confirmacion = inject(ConfirmacionService);
  private db = getFirestore();
  private unsub: Unsubscribe | null = null;
  private reloj: any;

  clienteId = '';
  nombreCliente = '';
  pedido: any = null;
  cargado = false;
  procesando = false;
  mostrarChat = false;
  paginaItems = 1;
  readonly ITEMS_POR_PAGINA = 3;
  paginar = paginar;
  totalPaginas = totalPaginas;
  minutosRestantes = 0;
  errorGeneral: string | null = null;

  textoEstado = textoEstadoDelivery;
  formatearFecha = formatearFecha;

  async ngOnInit() {
    this.clienteId = localStorage.getItem('usuarioActivoId') || '';
    if (!this.clienteId) {
      this.router.navigate(['/inicio']);
      return;
    }

    const fin = this.spinner.mostrar();
    try {
      const c = await getDoc(doc(this.db, 'clientes', this.clienteId));
      const d: any = c.data() ?? {};
      this.nombreCliente = `${d.nombres ?? d.nombre ?? ''}`.trim() || 'Cliente';
    } catch (e) {
      console.error(e);
    }

    this.unsub = onSnapshot(
      query(collection(this.db, 'pedidos'), where('clienteId', '==', this.clienteId)),
      snap => {
        const propios = snap.docs
          .map(x => ({ id: x.id, ...(x.data() as any) }))
          .filter(p => p.tipo === 'delivery')
          .sort((a, b) => milisegundos(b.fecha) - milisegundos(a.fecha));
        const ultimo = propios[0] ?? null;

        // Ya pagó: va a la espera de la confirmación del pago
        if (ultimo?.estado === 'pagando') {
          fin();
          this.router.navigate(['/espera-pago']);
          return;
        }

        // Un pedido pagado hace más de una hora ya no se muestra
        const viejo = ultimo?.estado === 'pagado' && Date.now() - milisegundos(ultimo.fecha) > 3 * 60 * 60000;
        this.pedido = viejo ? null : ultimo;
        this.actualizarReloj();
        fin();
        this.cargado = true;
        this.cdr.detectChanges();
      },
      err => {
        console.error(err);
        fin();
        this.cargado = true;
        this.error('No se pudo cargar tu pedido. Revisá tu conexión.');
      }
    );

    this.reloj = setInterval(() => this.actualizarReloj(), 30000);
  }

  ngOnDestroy() {
    this.unsub?.();
    clearInterval(this.reloj);
  }

  private error(mensaje: string) {
    this.errorGeneral = mensaje;
    vibrarError();
    this.cdr.detectChanges();
  }

  // Tiempo que falta: preparación + viaje, contado desde que el local confirmó
  private actualizarReloj() {
    const p = this.pedido;
    if (!p?.confirmadoEn || !p?.tiempoEstimadoTotal) {
      this.minutosRestantes = 0;
      return;
    }
    const llegada = p.confirmadoEn + p.tiempoEstimadoTotal * 60000;
    this.minutosRestantes = Math.max(0, Math.ceil((llegada - Date.now()) / 60000));
    this.cdr.detectChanges();
  }

  get enCurso(): boolean {
    return !!this.pedido && !['pagado', 'delivery_rechazado'].includes(this.pedido.estado);
  }

  get puedeChatear(): boolean {
    return ['en_camino', 'entregado', 'recibido', 'cuenta_pedida'].includes(this.pedido?.estado);
  }

  private async cambiarEstado(estado: string) {
    this.procesando = true;
    this.errorGeneral = null;
    const fin = this.spinner.mostrar();
    try {
      await updateDoc(doc(this.db, 'pedidos', this.pedido.id), { estado });
    } finally {
      fin();
      this.procesando = false;
      this.cdr.detectChanges();
    }
  }

  // Paso 19 adaptado: el cliente confirma que recibió el pedido
  async confirmarRecepcion() {
    try {
      await this.cambiarEstado('recibido');
    } catch (e) {
      console.error(e);
      this.error('No se pudo confirmar la recepción.');
    }
  }

  // Paso 21 adaptado: pide la cuenta (le llega al repartidor) y pasa a pagar con la propina
  async pedirCuenta() {
    if (!(await this.confirmacion.preguntar('¿Querés pedir la cuenta?', 'Pedir la cuenta'))) return;
    try {
      await this.cambiarEstado('cuenta_pedida');
      try {
        const mensaje = `${this.nombreCliente} (${this.pedido.direccion}) pidió la cuenta.`;
        await registrarNotificacion({ titulo: 'Pedido de cuenta', mensaje, ruta: '/repartidor-pedidos', destino: 'repartidor' });
        await enviarPush(await tokensDeEmpleados(['repartidor']), 'Pedido de cuenta', mensaje, '/repartidor-pedidos');
      } catch (e) { console.error(e); }
      this.router.navigate(['/propina']);
    } catch (e) {
      console.error(e);
      this.error('No se pudo pedir la cuenta.');
    }
  }

  irAPagar() { this.router.navigate(['/propina']); }
  irAJuegos() { this.router.navigate(['/juegos']); }

  irAEncuesta() {
    localStorage.setItem('pedidoActivoIdParaEncuesta', this.pedido.id);
    this.router.navigate(['/encuestas']);
  }

  nuevoPedido() { this.router.navigate(['/delivery-direccion']); }
  volver() { this.router.navigate(['/ingreso-local']); }
}
