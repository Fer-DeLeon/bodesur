import { Component, ChangeDetectorRef, OnInit, OnDestroy } from '@angular/core';
import { CommonModule } from '@angular/common';
import { Router } from '@angular/router';
import { Chat } from '../chat/chat';
import { getFirestore, doc, getDoc, collection, query, where, onSnapshot, updateDoc, Unsubscribe } from 'firebase/firestore';
import { getAuth } from 'firebase/auth';
import { ClienteService } from '../../core/services/cliente.service';
import { CarritoService } from '../../carrito-service/carrito-service';
import { SpinnerService } from '../../core/spinner/spinner.service';
import { ESTADOS_PEDIDO_ACTIVO } from '../../core/utils/sesion';
import { enviarPush, registrarNotificacion, tokensDeEmpleados } from '../../core/utils/push';
import { textoEstado } from '../../core/utils/textos';
import { vibrarError } from '../../core/utils/vibracion';

@Component({
  selector: 'app-estado-pedido',
  standalone: true,
  imports: [CommonModule, Chat],
  templateUrl: './estado-pedido.html',
  styleUrls: ['./estado-pedido.css']
})
export class EstadoPedidoComponent implements OnInit, OnDestroy {
  mostrarChat: boolean = false;
  pidiendoCuenta: boolean = false;
  errorGeneral: string | null = null;
  textoEstado = textoEstado;

  mesaIdDinamico: string = '';
  numeroMesa: string = '';
  nombreClienteDinamico: string = '';
  clienteUid: string = '';

  // Variables para rastrear el pedido
  estadoPedido: string | null = null;
  idsLoteActual: string[] = [];

  // Variables para el reloj dinámico
  tiempoEstimado: number = 0;
  fechaPedidoBase: Date | null = null;
  mayorTiempoElaboracion: number = 30;
  private intervaloReloj: any;

  private unsubscribePedido: Unsubscribe | null = null;
  private finCarga: (() => void) | null = null;

  encuestaCompletada: boolean = false;
  itemsRechazados: any[] = [];

  constructor(
    private router: Router,
    private cdr: ChangeDetectorRef,
    private clienteService: ClienteService,
    private carritoService: CarritoService,
    private spinner: SpinnerService
  ) {}

  async ngOnInit() {
    this.finCarga = this.spinner.mostrar();
    try {
      const auth = getAuth();
      await auth.authStateReady();

      let cliente: any = null;
      let idParaBuscar = '';

      // 1. Primero el ID guardado en el dispositivo (sirve para registrados y anónimos)
      const idLocal = localStorage.getItem('usuarioActivoId');
      if (idLocal) {
        cliente = await this.clienteService.obtenerClientePorId(idLocal);
        if (cliente) idParaBuscar = idLocal;
      }

      // 2. Si no está, lo buscamos por el usuario de Firebase
      if (!cliente && auth.currentUser?.uid) {
        cliente = await this.clienteService.obtenerClientePorUid(auth.currentUser.uid);
        idParaBuscar = cliente?.id || auth.currentUser.uid;
      }

      this.clienteUid = idParaBuscar;
      this.nombreClienteDinamico = cliente?.nombres || cliente?.nombre || 'Cliente';
      this.mesaIdDinamico = cliente?.mesaId || 'SIN_MESA';

      if (this.mesaIdDinamico !== 'SIN_MESA') {
        const cleanId = this.mesaIdDinamico.replace('MESA-', '');
        const mesaSnap = await getDoc(doc(getFirestore(), 'mesas', cleanId));
        if (mesaSnap.exists()) {
          this.numeroMesa = String(mesaSnap.data()?.['numero'] ?? '');
        }
      }

      if (!idParaBuscar) {
        this.finCarga?.();
        this.router.navigate(['/inicio']);
        return;
      }

      // 3. ESCUCHAR EL ESTADO DEL PEDIDO EN TIEMPO REAL
      const q = query(
        collection(getFirestore(), 'pedidos'),
        where('clienteId', '==', idParaBuscar),
        where('estado', 'in', ESTADOS_PEDIDO_ACTIVO)
      );

      this.unsubscribePedido = onSnapshot(q, (snap) => {
        this.finCarga?.();

        if (snap.empty) {
          this.router.navigate(['/cliente-en-mesa']);
          return;
        }

        const pedidosDelCliente = snap.docs.map(d => ({ id: d.id, ...d.data() as any }));

        if (pedidosDelCliente.some(p => p.tipo === 'delivery')) {
          this.router.navigate(['/mi-delivery']);
          return;
        }

        // Si pidió la cuenta o ya pagó, esta pantalla no corresponde:
        // lo llevamos a donde tiene que estar (sirve cuando el cliente sale y vuelve a entrar)
        if (pedidosDelCliente.some(p => p.estado === 'pagando')) {
          this.router.navigate(['/espera-pago']);
          return;
        }
        if (pedidosDelCliente.some(p => p.estado === 'cuenta_pedida')) {
          this.router.navigate(['/propina']);
          return;
        }

        pedidosDelCliente.sort((a, b) => new Date(b.fecha).getTime() - new Date(a.fecha).getTime());

        const fechaMasReciente = pedidosDelCliente[0].fecha;
        const loteActual = pedidosDelCliente.filter(p => p.fecha === fechaMasReciente);

        this.idsLoteActual = loteActual.map(p => p.id);
        this.fechaPedidoBase = new Date(fechaMasReciente);

        const estados = loteActual.map(p => p.estado);
        let estadoGlobal = 'pendiente_mozo';

        this.encuestaCompletada = pedidosDelCliente.some(p => p.encuestaCompletada === true);

        if (estados.includes('rechazado')) {
          estadoGlobal = 'rechazado';
        } else if (estados.includes('pendiente_mozo')) {
          estadoGlobal = 'pendiente_mozo';
        } else if (estados.every(e => e === 'recibido')) {
          estadoGlobal = 'recibido';
        } else if (estados.every(e => e === 'entregado' || e === 'recibido')) {
          estadoGlobal = 'entregado';
        } else if (estados.every(e => e === 'listo' || e === 'entregado' || e === 'recibido')) {
          estadoGlobal = 'listo';
        } else if (estados.every(e => e === 'pendiente' || e === 'recibido')) {
          estadoGlobal = 'pendiente';
        } else {
          estadoGlobal = 'en preparacion';
        }

        this.estadoPedido = estadoGlobal;

        // Guardamos lo que había pedido, para que no tenga que arrancar de cero si se lo rechazan
        this.itemsRechazados = estadoGlobal === 'rechazado'
          ? loteActual.filter(p => p.estado === 'rechazado').flatMap(p => p.items || [])
          : [];

        let mayorTiempo = 0;
        loteActual.forEach(p => {
          if (p.items && Array.isArray(p.items)) {
            p.items.forEach((item: any) => {
              const t = item.producto?.tiempoElaboracion || 0;
              if (t > mayorTiempo) mayorTiempo = t;
            });
          }
        });
        this.mayorTiempoElaboracion = mayorTiempo > 0 ? mayorTiempo : 30;

        this.actualizarReloj();
      }, (error) => {
        console.error('Error al escuchar el pedido:', error);
        this.finCarga?.();
        this.mostrarError('No se pudo consultar el estado del pedido. Revisá tu conexión.');
      });

      this.intervaloReloj = setInterval(() => {
        this.actualizarReloj();
      }, 10000);

    } catch (e) {
      console.error(e);
      this.finCarga?.();
      this.router.navigate(['/cliente-en-mesa']);
    }
  }

  ngOnDestroy() {
    this.finCarga?.();
    if (this.unsubscribePedido) {
      this.unsubscribePedido();
    }
    // Apagamos el reloj si el cliente se va de la pantalla para no consumir memoria
    if (this.intervaloReloj) {
      clearInterval(this.intervaloReloj);
    }
  }

  private mostrarError(mensaje: string) {
    this.errorGeneral = mensaje;
    vibrarError();
    this.cdr.detectChanges();
  }

  // --- LÓGICA DEL RELOJ DINÁMICO ---
  actualizarReloj() {
    if (!this.fechaPedidoBase) return;

    const tiempoFinMs = this.fechaPedidoBase.getTime() + (this.mayorTiempoElaboracion * 60000);
    const diferenciaMs = tiempoFinMs - new Date().getTime();

    let minutosRestantes = Math.ceil(diferenciaMs / 60000);

    // Si el tiempo ya pasó, o si ya está listo o entregado, queda en 0
    if (minutosRestantes < 0 || this.estadoPedido === 'listo' || this.estadoPedido === 'entregado') {
      minutosRestantes = 0;
    }

    this.tiempoEstimado = minutosRestantes;
    this.cdr.detectChanges();
  }

  // El mozo rechazó el pedido: el cliente vuelve al menú con lo que había pedido ya cargado
  irAMenuRechazado() {
    const items = this.itemsRechazados
      .filter(item => item?.producto)
      .map(item => ({ producto: item.producto, cantidad: item.cantidad || 1 }));
    this.carritoService.cargarPedidoRechazado(items);
    this.router.navigate(['/menu']);
  }

  async confirmarRecepcion() {
    if (this.idsLoteActual.length === 0) return;
    this.errorGeneral = null;

    const fin = this.spinner.mostrar();
    try {
      for (const id of this.idsLoteActual) {
        await updateDoc(doc(getFirestore(), 'pedidos', id), { estado: 'recibido' });
      }
    } catch (error) {
      console.error('Error al confirmar la recepción:', error);
      this.mostrarError('No se pudo confirmar la recepción. Intentá de nuevo.');
    } finally {
      fin();
      this.cdr.detectChanges();
    }
  }

  // El pedido de cuenta les llega a TODOS los mozos
  async notificarMozoCuenta() {
    try {
      const mensaje = `La mesa ${this.numeroMesa} solicitó la cuenta.`;
      await registrarNotificacion({
        titulo: '¡Mesa pidiendo la cuenta!',
        mensaje,
        ruta: '/pagos',
        destino: 'mozo'
      });
      const tokens = await tokensDeEmpleados(['mozo']);
      await enviarPush(tokens, '¡Mesa pidiendo la cuenta!', mensaje, '/pagos');
    } catch (error) {
      console.error('Error notificando la cuenta a los mozos:', error);
    }
  }

  async pedirCuenta() {
    if (this.pidiendoCuenta) return;
    this.pidiendoCuenta = true;
    this.errorGeneral = null;
    this.cdr.detectChanges();

    const fin = this.spinner.mostrar();
    try {
      await this.notificarMozoCuenta();

      // 'cuenta_pedida' = pidió la cuenta pero todavía no pagó.
      // Recién pasa a 'pagando' cuando elige la propina y paga (pantalla de la cuenta).
      // Al cambiar el estado, la escucha de arriba lo lleva solo a la pantalla de la cuenta.
      for (const id of this.idsLoteActual) {
        await updateDoc(doc(getFirestore(), 'pedidos', id), { estado: 'cuenta_pedida' });
      }
    } catch (error) {
      console.error('Error al pedir la cuenta:', error);
      this.mostrarError('No se pudo pedir la cuenta. Intentá de nuevo.');
    } finally {
      fin();
      this.pidiendoCuenta = false;
      this.cdr.detectChanges();
    }
  }

  irAJuegos() { this.router.navigate(['/juegos']); }

  irAEncuesta() {
    // Guardamos el ID en localStorage para que la encuesta sepa a quién actualizar
    if (this.idsLoteActual.length > 0) {
      localStorage.setItem('pedidoActivoIdParaEncuesta', this.idsLoteActual[0]);
    }
    this.router.navigate(['/encuestas']);
  }

  verEncuestas() { this.router.navigate(['/resultados-encuestas']); }
  abrirChat() { this.mostrarChat = true; }
}
