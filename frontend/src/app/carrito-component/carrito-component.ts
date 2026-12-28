import { Component, inject, ChangeDetectorRef } from '@angular/core';
import { CommonModule } from '@angular/common';
import { Router } from '@angular/router';
import { CarritoService } from '../carrito-service/carrito-service';
import { Firestore, collection, getDocs, addDoc, doc, getDoc, query, where, updateDoc } from '@angular/fire/firestore';
import { getAuth } from 'firebase/auth';
import { ClienteService } from '../core/services/cliente.service';
import { vibrarError } from '../core/utils/vibracion';
import { SpinnerService } from '../core/spinner/spinner.service';
import { enviarPush, registrarNotificacion, tokensDeEmpleados } from '../core/utils/push';
import { DatosEntrega, borrarEntrega, leerEntrega } from '../core/utils/delivery';

import { ConfirmacionService } from '../core/confirmacion/confirmacion.service';
@Component({
  selector: 'app-carrito',
  standalone: true,
  imports: [CommonModule],
  templateUrl: './carrito-component.html',
  styleUrl: './carrito-component.css'
})
export class CarritoComponent {
  private confirmacion = inject(ConfirmacionService);
  public carritoService = inject(CarritoService);
  private router = inject(Router);
  private firestore = inject(Firestore);
  private clienteService = inject(ClienteService);
  private spinner = inject(SpinnerService);
  private cdr = inject(ChangeDetectorRef);

  items = this.carritoService.items;
  total = this.carritoService.precioTotal;
  cantidadTotal = this.carritoService.cantidadTotal;

  paginaActual = 0;
  itemsPorPagina = 4;
  confirmando = false;
  errorGeneral: string | null = null;

  aumentar(productoId: string): void {
    const item = this.items().find(i => i.producto.id === productoId);
    if (item) {
      this.carritoService.agregarProducto(item.producto);
    }
  }

  async disminuir(productoId: string): Promise<void> {
    const item = this.items().find(i => i.producto.id === productoId);
    if (item && item.cantidad === 1 && !(await this.confirmacion.preguntar(`¿Querés quitar ${item.producto.nombre} del pedido?`))) return;
    this.carritoService.removerProducto(productoId);
    if (this.itemsPaginados().length === 0 && this.paginaActual > 0) {
      this.paginaActual--;
    }
  }

  vaciar(): void {
    this.carritoService.vaciarCarrito();
    this.paginaActual = 0;
  }

  get esDelivery(): boolean {
    return !!leerEntrega();
  }

  volverAlMenu(): void {
    this.router.navigate(['/menu']);
  }

  itemsPaginados() {
    const inicio = this.paginaActual * this.itemsPorPagina;
    const fin = inicio + this.itemsPorPagina;
    return this.items().slice(inicio, fin);
  }

  totalPaginas(): number {
    return Math.ceil(this.items().length / this.itemsPorPagina);
  }

  cambiarPagina(direccion: number) {
    const nuevaPagina = this.paginaActual + direccion;
    if (nuevaPagina >= 0 && nuevaPagina < this.totalPaginas()) {
      this.paginaActual = nuevaPagina;
    }
  }

  // El pedido nuevo (o corregido) les llega a TODOS los mozos
  async enviarNotificacionAMozos(numeroMesa: string) {
    try {
      const mensaje = `La mesa ${numeroMesa} envió un pedido para confirmar.`;
      await registrarNotificacion({
        titulo: 'Nuevo pedido',
        mensaje,
        ruta: '/recibir-pedidos',
        destino: 'mozo'
      });
      const tokens = await tokensDeEmpleados(['mozo']);
      await enviarPush(tokens, 'Nuevo pedido', mensaje, '/recibir-pedidos');
    } catch (error) {
      console.error('Error notificando a los mozos:', error);
    }
  }

  // Lo que se guarda de cada producto en el pedido.
  // Las fotos NO se guardan: con varias el pedido supera el límite de tamaño de Firestore.
  private itemsParaGuardar(): any[] {
    return this.items().map(item => {
      const p: any = item.producto;
      return {
        cantidad: item.cantidad,
        producto: {
          id: p.id ?? null,
          nombre: p.nombre ?? '',
          descripcion: p.descripcion ?? '',
          precio: p.precio ?? 0,
          tiempoElaboracion: p.tiempoElaboracion ?? 0,
          sector: p.sector ?? 'cocina',
          categoria: p.categoria ?? null
        }
      };
    });
  }

  // ID del documento del cliente (registrado o anónimo)
  private async obtenerClienteId(): Promise<string | null> {
    const idLocal = localStorage.getItem('usuarioActivoId');
    if (idLocal) return idLocal;

    const uid = getAuth().currentUser?.uid;
    if (!uid) return null;
    const cliente = await this.clienteService.obtenerClientePorUid(uid);
    return cliente?.id ?? uid;
  }

  // ID y número de la mesa donde está sentado el cliente
  private async obtenerMesa(clienteId: string): Promise<{ id: string; numero: string } | null> {
    let mesaId = localStorage.getItem('mesaEscaneada') || '';
    let numero = localStorage.getItem('numeroMesaEscaneada') || '';

    // Si falta algún dato (por ejemplo, el cliente cerró y volvió a abrir la aplicación) lo buscamos
    if (!mesaId || mesaId.startsWith('MESA-') || !numero) {
      const cliente = await this.clienteService.obtenerClientePorId(clienteId);
      mesaId = cliente?.mesaId || '';
      if (!mesaId) return null;
      const mesaSnap = await getDoc(doc(this.firestore, 'mesas', mesaId));
      numero = mesaSnap.exists() ? String(mesaSnap.data()['numero'] ?? '') : '';
      localStorage.setItem('mesaEscaneada', mesaId);
      localStorage.setItem('numeroMesaEscaneada', numero);
    }
    return { id: mesaId, numero };
  }

  private async crearPedidoDelivery(clienteId: string, entrega: DatosEntrega) {
    const clienteSnap = await getDoc(doc(this.firestore, 'clientes', clienteId));
    const c: any = clienteSnap.data() ?? {};
    const nombre = `${c.nombres ?? c.nombre ?? ''} ${c.apellidos ?? ''}`.trim() || 'Cliente';

    await addDoc(collection(this.firestore, 'pedidos'), {
      tipo: 'delivery',
      clienteId,
      clienteNombre: nombre,
      clienteEmail: c.email ?? c.correo ?? '',
      mesa: 'DOMICILIO',
      numeroMesa: 'Domicilio',
      direccion: entrega.direccion,
      referencia: entrega.referencia,
      lat: entrega.lat,
      lng: entrega.lng,
      items: this.itemsParaGuardar(),
      total: this.total(),
      estado: 'delivery_pendiente',
      fecha: new Date().toISOString()
    });

    // Punto 28: el pedido les llega al dueño y al supervisor
    try {
      const mensaje = `${nombre} pidió a domicilio ($${this.total()}) a ${entrega.direccion}.`;
      await registrarNotificacion({ titulo: 'Pedido a domicilio', mensaje, ruta: '/gestion-delivery', destino: 'administracion' });
      await enviarPush(await tokensDeEmpleados(['dueno', 'supervisor']), 'Pedido a domicilio', mensaje, '/gestion-delivery');
    } catch (e) {
      console.error('No se pudo avisar el pedido a domicilio', e);
    }
  }

  async confirmarPedido(): Promise<void> {
    if (this.confirmando) return; // evita el doble toque
    if (this.items().length === 0) return;

    this.confirmando = true;
    this.errorGeneral = null;
    const fin = this.spinner.mostrar();

    try {
      const clienteId = await this.obtenerClienteId();
      if (!clienteId) {
        throw new Error('No se encontró tu sesión. Volvé a ingresar.');
      }

      // Pedido a domicilio (punto 27): va al dueño o supervisor, no al mozo
      const entrega = leerEntrega();
      if (entrega && localStorage.getItem('rolUsuario') === 'cliente') {
        await this.crearPedidoDelivery(clienteId, entrega);
        this.carritoService.vaciarCarrito();
        borrarEntrega();
        this.router.navigate(['/mi-delivery']);
        return;
      }

      const mesa = await this.obtenerMesa(clienteId);
      if (!mesa) {
        throw new Error('Todavía no tenés una mesa asignada.');
      }

      const pedidosRef = collection(this.firestore, 'pedidos');
      const ahora = new Date().toISOString();

      // 1. ¿El mozo le rechazó un pedido? Entonces lo corregimos en vez de crear otro
      const rechazados = await getDocs(query(
        pedidosRef,
        where('clienteId', '==', clienteId),
        where('estado', '==', 'rechazado')
      ));

      // 2. ¿Hay un pedido de esta mesa que el mozo todavía no confirmó?
      const pendientes = await getDocs(query(
        pedidosRef,
        where('mesa', '==', mesa.id),
        where('estado', '==', 'pendiente_mozo')
      ));

      if (!rechazados.empty) {
        // Reemplazamos el contenido por lo que el cliente dejó en el carrito
        await updateDoc(doc(this.firestore, 'pedidos', rechazados.docs[0].id), {
          items: this.itemsParaGuardar(),
          total: this.total(),
          estado: 'pendiente_mozo',
          mesa: mesa.id,
          numeroMesa: mesa.numero,
          fecha: ahora
        });

      } else if (!pendientes.empty) {
        // Sumamos los productos nuevos al pedido que está esperando al mozo
        const pedidoExistente = pendientes.docs[0];
        const itemsAnteriores: any[] = pedidoExistente.data()['items'] || [];

        const mapa = new Map<string, any>();
        for (const it of [...itemsAnteriores, ...this.itemsParaGuardar()]) {
          const clave = it.producto?.id ?? it.producto?.nombre;
          const previo = mapa.get(clave);
          if (previo) {
            previo.cantidad += it.cantidad;
          } else {
            mapa.set(clave, { ...it }); // copia, para no tocar el carrito
          }
        }
        const itemsCombinados = Array.from(mapa.values());
        const totalCombinado = itemsCombinados.reduce(
          (acc, i) => acc + (i.producto?.precio ?? 0) * i.cantidad, 0
        );

        await updateDoc(doc(this.firestore, 'pedidos', pedidoExistente.id), {
          items: itemsCombinados,
          total: totalCombinado,
          numeroMesa: mesa.numero,
          fechaActualizacion: ahora
        });

      } else {
        // 3. Pedido nuevo
        await addDoc(pedidosRef, {
          clienteId,
          mesa: mesa.id,           // ID del documento de la mesa
          numeroMesa: mesa.numero, // número visible, para los listados
          items: this.itemsParaGuardar(),
          total: this.total(),
          estado: 'pendiente_mozo',
          fecha: ahora
        });
      }

      await this.enviarNotificacionAMozos(mesa.numero);

      this.carritoService.vaciarCarrito();
      this.router.navigate(['/estado-pedido']);
    } catch (error: any) {
      console.error('Error al enviar el pedido', error);
      const propio = typeof error?.message === 'string' && (error.message.startsWith('No se encontró') || error.message.startsWith('Todavía'));
      this.errorGeneral = propio ? error.message : 'No se pudo enviar el pedido. Revisá tu conexión e intentá de nuevo.';
      vibrarError();
    } finally {
      fin();
      this.confirmando = false;
      this.cdr.detectChanges();
    }
  }

  get tiempoTotalEstimado(): number {
    return this.carritoService.tiempoTotalEstimado;
  }
}
