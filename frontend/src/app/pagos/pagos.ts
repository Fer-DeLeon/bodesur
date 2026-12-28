import { Component, ChangeDetectorRef, inject, OnInit, OnDestroy } from '@angular/core';
import { CommonModule } from '@angular/common';
import { ActivatedRoute, Router } from '@angular/router';
import { getDoc, getFirestore, collection, query, where, onSnapshot, doc, updateDoc, getDocs } from 'firebase/firestore';
import { FacturaEmailService } from '../core/services/factura-email.service';
import { armarFactura, DatosFactura, esClienteAnonimo } from '../core/utils/factura';
import { vibrarError } from '../core/utils/vibracion';
import { borrarConversacion } from '../core/utils/chat-limpieza';
import { SpinnerService } from '../core/spinner/spinner.service';
import { enviarPush, registrarNotificacion, tokensDeCliente, tokensDeEmpleados } from '../core/utils/push';
import { numeroDeMesa } from '../core/utils/textos';

// Valor que se escribe en mesas.disponibilidad al liberar una mesa
const MESA_LIBRE = 'vacia';

import { ConfirmacionService } from '../core/confirmacion/confirmacion.service';
import { DeslizarDirective } from '../core/deslizar/deslizar';
import { EstadoVacioComponent } from '../core/estado-vacio/estado-vacio';
@Component({
  selector: 'app-pagos',
  standalone: true,
  imports: [EstadoVacioComponent, CommonModule, DeslizarDirective],
  templateUrl: './pagos.html',
  styleUrls: ['./pagos.css']
})
export class Pagos implements OnInit, OnDestroy {
  private confirmacion = inject(ConfirmacionService);
  pedidosPorCobrar: any[] = [];
  mesasMap: Map<string, string> = new Map();

  // Variables de Paginación
  paginaActual: number = 1;
  itemsPorPagina: number = 1; // uno por página: así la pantalla nunca necesita scroll

  private db = getFirestore();
  private cdr = inject(ChangeDetectorRef);
  private router = inject(Router);
  private facturaEmail = inject(FacturaEmailService);
  private spinner = inject(SpinnerService);
  private unsubscribe: any;
  private finCarga: (() => void) | null = null;

  errorGeneral: string | null = null;
  // /pagos?modo=delivery -> lo usa el repartidor para confirmar el pago de un pedido a domicilio
  modoDelivery = inject(ActivatedRoute).snapshot.queryParamMap.get('modo') === 'delivery';
  mensajeExito: string | null = null;
  cobrandoId: string | null = null; // evita cobrar dos veces la misma mesa

  async ngOnInit() {
    this.finCarga = this.spinner.mostrar();
    try {
      const mesasRef = collection(this.db, 'mesas');
      const mesasSnap = await getDocs(mesasRef);
      mesasSnap.forEach(m => {
        this.mesasMap.set(m.id, String(m.data()['numero']));
      });
    } catch (error) {
      console.error("Error cargando mesas", error);
    }

    const pedidosRef = collection(this.db, 'pedidos');
    const q = query(pedidosRef, where('estado', '==', 'pagando'));

    this.unsubscribe = onSnapshot(q, async (snapshot) => {
      // El mozo cobra las mesas; el repartidor (modo delivery) cobra los pedidos a domicilio
      const pedidos: any[] = snapshot.docs
        .map(d => ({ id: d.id, ...(d.data() as any) }))
        .filter(p => this.modoDelivery ? p.tipo === 'delivery' : p.tipo !== 'delivery');

      const grupos = new Map<string, any[]>();
      for (const p of pedidos) {
        const clave = p.tipo === 'delivery' ? p.id : (p.clienteId || p.mesa || p.id);
        if (!grupos.has(clave)) grupos.set(clave, []);
        grupos.get(clave)!.push(p);
      }

      this.pedidosPorCobrar = await Promise.all(
        Array.from(grupos.values()).map(grupo => this.unificarPedidos(grupo))
      );
      this.finCarga?.();

      if (this.paginaActual > this.totalPaginas && this.totalPaginas > 0) {
        this.paginaActual = this.totalPaginas;
      }

      this.cdr.detectChanges();
    }, (error) => {
      console.error('Error al escuchar los pagos:', error);
      this.finCarga?.();
      this.mostrarError('No se pudieron cargar los pagos. Revisá tu conexión.');
    });
  }

  private mostrarError(mensaje: string) {
    this.mensajeExito = null;
    this.errorGeneral = mensaje;
    vibrarError();
    this.cdr.detectChanges();
  }

  ngOnDestroy() {
    this.finCarga?.();
    if (this.unsubscribe) {
      this.unsubscribe();
    }
  }

  private async unificarPedidos(grupo: any[]) {
    const items = grupo.flatMap(p => p.items || []);

    const total = items.reduce(
      (acc: number, i: any) => acc + (i.cantidad ?? 1) * (i.producto?.precio ?? 0), 0
    );

    const clienteId = grupo.find(p => p.clienteId)?.clienteId;
    let mesaCruda = grupo.find(p => p.mesa && p.mesa !== 'Sin asignar')?.mesa ?? grupo[0].mesa;

    const numeroMesaTraducido = numeroDeMesa(mesaCruda, this.mesasMap, grupo.find(p => p.numeroMesa)?.numeroMesa);

    const descuento = await this.obtenerDescuento(clienteId);

    // Obtenemos el nombre del cliente para la factura
    let clienteNombre = 'Consumidor Final';
    if (clienteId) {
      const cSnap = await getDoc(doc(this.db, 'clientes', clienteId));
      if (cSnap.exists()) {
        const d = cSnap.data() as any;
        clienteNombre = d['apellidos'] ? `${d['nombres'] || d['nombre']} ${d['apellidos']}` : (d['nombres'] || d['nombre'] || 'Cliente');
      }
    }

    const propinaElegida = grupo[0].propinaElegida || 'Sin propina';
    const montoPropina = grupo[0].montoPropina || 0;

    const montoDescuento = Math.round(total * descuento / 100);
    const totalFinal = total - montoDescuento + montoPropina;

    return {
      id: grupo[0].id,
      ids: grupo.map(p => p.id),
      tipo: grupo[0].tipo ?? 'mesa',
      direccion: grupo[0].direccion ?? '',
      clienteId,
      clienteNombre,
      mesaOriginal: mesaCruda,
      numeroMesa: numeroMesaTraducido,
      propinaElegida,
      montoPropina,
      items,
      total,
      descuento,
      montoDescuento,
      totalFinal
    };
  }

  private async obtenerDescuento(clienteId?: string): Promise<number> {
    if (!clienteId) return 0;
    const snap = await getDoc(doc(this.db, 'clientes', clienteId));
    const data = snap.data() as any;
    return data?.['descuentoAplicado'] ?? 0;
  }

  private async obtenerCliente(clienteId?: string): Promise<any | null> {
    if (!clienteId) return null;
    const snap = await getDoc(doc(this.db, 'clientes', clienteId));
    return snap.exists() ? snap.data() : null;
  }

  get pedidosPaginados() {
    const inicio = (this.paginaActual - 1) * this.itemsPorPagina;
    const fin = inicio + this.itemsPorPagina;
    return this.pedidosPorCobrar.slice(inicio, fin);
  }

  get totalPaginas() {
    return Math.ceil(this.pedidosPorCobrar.length / this.itemsPorPagina);
  }

  cambiarPagina(direccion: number) {
    this.paginaActual += direccion;
  }

  // Pago confirmado: les llega al dueño y al supervisor
  async enviarNotificacionCobro(numeroMesa: string, totalCobrado: number) {
    try {
      const mensaje = numeroMesa === 'Domicilio'
        ? `El pago de $${totalCobrado} de un pedido a domicilio fue confirmado.`
        : `El pago de $${totalCobrado} fue confirmado. La mesa ${numeroMesa} quedó libre.`;
      await registrarNotificacion({
        titulo: 'Mesa cobrada',
        mensaje,
        ruta: '/historial-notificaciones',
        destino: 'administracion'
      });
      const tokens = await tokensDeEmpleados(['dueno', 'supervisor']);
      await enviarPush(tokens, 'Mesa cobrada', mensaje, '/historial-notificaciones');
    } catch (error) {
      console.error('Error notificando cobro:', error);
    }
  }

  // Aviso al cliente de que el mozo confirmó su pago.
  // La notificación lleva a la descarga del PDF (el registrado además la recibe por correo).
  private async notificarClientePagoConfirmado(clienteId: string | undefined, cliente: any) {
    try {
      const tokens = await tokensDeCliente(clienteId);
      if (esClienteAnonimo(cliente)) {
        await enviarPush(
          tokens,
          'Tu factura está lista',
          '¡Gracias por visitar Bodesur! Tu pago fue confirmado. Tocá acá para descargar la factura en PDF.',
          '/factura?descargar=1'
        );
      } else {
        await enviarPush(
          tokens,
          'Pago confirmado',
          '¡Gracias por elegir Bodesur! Te enviamos la factura por correo. Tocá acá para descargarla también en PDF.',
          '/factura?descargar=1'
        );
      }
    } catch (error) {
      console.error('Error notificando al cliente:', error);
    }
  }

  private async enviarFacturaPorMail(cliente: any | null, factura: DatosFactura, pedidoId = '') {
    // La factura por correo es SOLO para clientes registrados (el anónimo la descarga en PDF)
    if (!cliente || esClienteAnonimo(cliente)) return;
    const correo = cliente.email ?? cliente.correo;
    if (!correo) return;
    try {
      await this.facturaEmail.enviar(correo, factura, pedidoId);
    } catch (e: any) {
      console.error('[factura] error EmailJS:', e?.status, e?.text ?? e);
      this.mostrarError('El pago se registró, pero no se pudo enviar la factura por correo.');
    }
  }

  // Deja la mesa libre. Primero prueba con el ID guardado en el pedido y si no, por número.
  private async liberarMesa(pedido: any): Promise<string[]> {
    const idsUsados: string[] = [];
    const idGuardado = String(pedido.mesaOriginal ?? '').replace('MESA-', '');

    if (idGuardado && idGuardado !== 'Sin asignar') {
      const ref = doc(this.db, 'mesas', idGuardado);
      if ((await getDoc(ref)).exists()) {
        await updateDoc(ref, { disponibilidad: MESA_LIBRE, clienteId: null });
        idsUsados.push(idGuardado);
        return idsUsados;
      }
    }

    const porNumero = await getDocs(
      query(collection(this.db, 'mesas'), where('numero', '==', String(pedido.numeroMesa)))
    );
    for (const mesaDoc of porNumero.docs) {
      await updateDoc(mesaDoc.ref, { disponibilidad: MESA_LIBRE, clienteId: null });
      idsUsados.push(mesaDoc.id);
    }
    return idsUsados;
  }

  async cobrarYLiberarMesa(pedido: any) {
    if (this.cobrandoId) return;
    if (!(await this.confirmacion.preguntar(`¿Confirmás el pago de $${pedido.totalFinal} de la mesa ${pedido.numeroMesa}? La mesa va a quedar libre.`))) return;
    this.cobrandoId = pedido.id;
    this.errorGeneral = null;
    this.mensajeExito = null;
    this.cdr.detectChanges();

    const fin = this.spinner.mostrar();
    try {
      const cliente = await this.obtenerCliente(pedido.clienteId);
      const factura = armarFactura(pedido, cliente);

      // 1. Registramos el pago (el pedido sale solo de la lista)
      const ids: string[] = pedido.ids ?? [pedido.id];
      await Promise.all(ids.map(id =>
        updateDoc(doc(this.db, 'pedidos/' + id), {
          estado: 'pagado',
          descuento: pedido.descuento ?? 0,
          totalFinal: pedido.totalFinal ?? pedido.total,
          factura
        })
      ));

      // 2. Liberamos la mesa
      // Los pedidos a domicilio no ocupan mesa
      const idsMesa = pedido.tipo === 'delivery' ? [] : await this.liberarMesa(pedido);

      // 3. Dejamos al cliente listo para una próxima visita
      if (pedido.clienteId && cliente) {
        await updateDoc(doc(this.db, 'clientes', pedido.clienteId), {
          descuentoAplicado: null,
          intentosJugados: { ruleta: false, dado: false, moneda: false },
          estadoMesa: 'sin_asignar',
          mesaId: null
        });
      }

      // 4. Borramos la conversación del chat de esa mesa
      try {
        await borrarConversacion(pedido.tipo === 'delivery'
          ? [`DELIVERY-${pedido.id}`]
          : [pedido.mesaOriginal, ...idsMesa, `MESA-${pedido.numeroMesa}`]);
      } catch (e) {
        console.error('No se pudo borrar la conversación', e);
      }

      // 5. Avisos: dueño y supervisor, cliente, y factura por correo
      await this.enviarNotificacionCobro(pedido.numeroMesa, pedido.totalFinal);
      await this.notificarClientePagoConfirmado(pedido.clienteId, cliente);
      await this.enviarFacturaPorMail(cliente, factura, pedido.id);

      fin();
      if (!this.errorGeneral) {
        this.mensajeExito = pedido.tipo === 'delivery' ? 'Pago del pedido a domicilio confirmado.' : `Mesa ${pedido.numeroMesa} cobrada y liberada.`;
      }
      this.cdr.detectChanges();
    } catch (error) {
      console.error('Error al procesar el pago: ', error);
      fin();
      this.mostrarError('No se pudo registrar el pago. Intentá de nuevo.');
    } finally {
      fin();
      this.cobrandoId = null;
      this.cdr.detectChanges();
    }
  }

  volverAlMenu() {
    this.router.navigate([this.modoDelivery ? '/repartidor-pedidos' : '/menu-mozo']);
  }
}