import { Component, ChangeDetectorRef, inject, OnInit, OnDestroy } from '@angular/core';
import { CommonModule } from '@angular/common';
import { Router } from '@angular/router';
import { getFirestore, collection, query, where, onSnapshot, doc, updateDoc, getDoc, getDocs } from 'firebase/firestore';
import { SpinnerService } from '../../core/spinner/spinner.service';
import { enviarPush, tokensDeCliente, tokensDeEmpleados } from '../../core/utils/push';
import { numeroDeMesa } from '../../core/utils/textos';
import { formatearFecha, milisegundos } from '../../core/utils/fechas';
import { vibrarError } from '../../core/utils/vibracion';

import { ConfirmacionService } from '../../core/confirmacion/confirmacion.service';
import { DeslizarDirective } from '../../core/deslizar/deslizar';
import { EstadoVacioComponent } from '../../core/estado-vacio/estado-vacio';
@Component({
  selector: 'app-recibir-pedidos',
  standalone: true,
  imports: [EstadoVacioComponent, CommonModule, DeslizarDirective],
  templateUrl: './recibir-pedidos.html',
  styleUrls: ['./recibir-pedidos.css']
})
export class RecibirPedidos implements OnInit, OnDestroy {
  private confirmacion = inject(ConfirmacionService);
  pedidosNuevos: any[] = [];
  procesandoId: string | null = null; // Bloquea los botones del ticket tocado
  errorGeneral: string | null = null;

  mesasMap: Map<string, string> = new Map();

  private db = getFirestore();
  private cdr = inject(ChangeDetectorRef);
  private router = inject(Router);
  private spinner = inject(SpinnerService);
  private unsubscribe: any;
  private finCarga: (() => void) | null = null;

  paginaActual: number = 1;
  pedidosPorPagina: number = 1; // uno por página: así la pantalla nunca necesita scroll

  async ngOnInit() {
    this.finCarga = this.spinner.mostrar();
    try {
      const mesasSnap = await getDocs(collection(this.db, 'mesas'));
      mesasSnap.forEach(m => {
        this.mesasMap.set(m.id, String(m.data()['numero']));
      });
    } catch (error) {
      console.error('Error cargando mesas', error);
    }

    const q = query(collection(this.db, 'pedidos'), where('estado', '==', 'pendiente_mozo'));

    this.unsubscribe = onSnapshot(q, (snapshot) => {
      this.pedidosNuevos = snapshot.docs.map(d => {
        const data: any = d.data();
        return {
          id: d.id,
          ...data,
          numeroMesa: numeroDeMesa(data.mesa, this.mesasMap, data.numeroMesa),
          fechaFormateada: formatearFecha(data.fecha)
        };
      })
      .sort((a, b) => milisegundos(a.fecha) - milisegundos(b.fecha));

      if (this.paginaActual > this.totalPaginas && this.totalPaginas > 0) {
        this.paginaActual = this.totalPaginas;
      }
      this.finCarga?.();
      this.cdr.detectChanges();
    }, (error) => {
      console.error('Error al escuchar los pedidos:', error);
      this.finCarga?.();
      this.mostrarError('No se pudieron cargar los pedidos. Revisá tu conexión.');
    });
  }

  ngOnDestroy() {
    this.finCarga?.();
    if (this.unsubscribe) this.unsubscribe();
  }

  private mostrarError(mensaje: string) {
    this.errorGeneral = mensaje;
    vibrarError();
    this.cdr.detectChanges();
  }

  get pedidosPaginados() {
    const inicio = (this.paginaActual - 1) * this.pedidosPorPagina;
    const fin = inicio + this.pedidosPorPagina;
    return this.pedidosNuevos.slice(inicio, fin);
  }

  get totalPaginas(): number {
    return Math.ceil(this.pedidosNuevos.length / this.pedidosPorPagina);
  }

  cambiarPagina(direccion: number) {
    const nuevaPagina = this.paginaActual + direccion;
    if (nuevaPagina >= 1 && nuevaPagina <= this.totalPaginas) {
      this.paginaActual = nuevaPagina;
    }
  }

  // --- NOTIFICACIONES ---
  async enviarNotificacionCliente(clienteId: string, accion: 'aprobado' | 'rechazado') {
    try {
      const titulo = accion === 'aprobado' ? 'Pedido confirmado' : 'Pedido rechazado';
      const mensaje = accion === 'aprobado'
        ? 'Tu pedido fue enviado a la cocina y a la barra. Ya se está preparando.'
        : 'El mozo rechazó tu pedido. Entrá para modificarlo y volver a enviarlo.';
      await enviarPush(await tokensDeCliente(clienteId), titulo, mensaje, '/estado-pedido');
    } catch (error) {
      console.error(`Error notificando pedido ${accion}:`, error);
    }
  }

  async enviarNotificacionPersonal(roles: string[], mensaje: string, ruta: string) {
    try {
      await enviarPush(await tokensDeEmpleados(roles), 'Nuevo pedido', mensaje, ruta);
    } catch (error) {
      console.error('Error notificando a la cocina o a la barra:', error);
    }
  }

  // --- ACCIONES ---
  async aprobarPedido(pedidoId: string) {
    this.procesandoId = pedidoId;
    this.errorGeneral = null;
    this.cdr.detectChanges();
    const fin = this.spinner.mostrar();

    try {
      const pedidoDocRef = doc(this.db, 'pedidos/' + pedidoId);
      const pedidoSnap = await getDoc(pedidoDocRef);
      if (!pedidoSnap.exists()) return;

      const pedido = pedidoSnap.data();
      const mesa = numeroDeMesa(pedido['mesa'], this.mesasMap, pedido['numeroMesa']);

      const items: any[] = pedido['items'] || [];
      const itemsCocina = items.filter((item: any) => item.producto?.sector !== 'bar');
      const itemsBar = items.filter((item: any) => item.producto?.sector === 'bar');

      // Un solo documento: estado global + un estado por sector.
      // Recién acá el pedido se deriva a la cocina y a la barra.
      const cambios: any = { estado: 'pendiente' };
      if (itemsCocina.length > 0) cambios.estadoCocina = 'pendiente';
      if (itemsBar.length > 0) cambios.estadoBar = 'pendiente';
      if (itemsCocina.length === 0 && itemsBar.length === 0) cambios.estadoCocina = 'pendiente';
      await updateDoc(pedidoDocRef, cambios);

      if (pedido['clienteId']) {
        await this.enviarNotificacionCliente(pedido['clienteId'], 'aprobado');
      }
      if (itemsCocina.length > 0) {
        await this.enviarNotificacionPersonal(['cocinero', 'cocina'], `La mesa ${mesa} pidió platos para preparar.`, '/pedidos-cocina');
      }
      if (itemsBar.length > 0) {
        await this.enviarNotificacionPersonal(['cantinero', 'bartender', 'bar'], `La mesa ${mesa} pidió bebidas.`, '/pedidos-cantinero');
      }
    } catch (error) {
      console.error('Error al aprobar el pedido:', error);
      this.mostrarError('No se pudo confirmar el pedido. Intentá de nuevo.');
    } finally {
      fin();
      this.procesandoId = null;
      this.cdr.detectChanges();
    }
  }

  async rechazarPedido(pedidoId: string) {
    if (!(await this.confirmacion.preguntar('¿Querés rechazar este pedido? El cliente lo va a tener que modificar.'))) return;
    this.procesandoId = pedidoId;
    this.errorGeneral = null;
    this.cdr.detectChanges();
    const fin = this.spinner.mostrar();

    try {
      const pedidoDocRef = doc(this.db, 'pedidos/' + pedidoId);
      const pedidoSnap = await getDoc(pedidoDocRef);

      if (pedidoSnap.exists()) {
        await updateDoc(pedidoDocRef, { estado: 'rechazado' });
        const clienteId = pedidoSnap.data()['clienteId'];
        if (clienteId) {
          await this.enviarNotificacionCliente(clienteId, 'rechazado');
        }
      }
    } catch (error) {
      console.error('Error al rechazar:', error);
      this.mostrarError('No se pudo rechazar el pedido. Intentá de nuevo.');
    } finally {
      fin();
      this.procesandoId = null;
      this.cdr.detectChanges();
    }
  }

  volverAlMenu() {
    this.router.navigate(['/menu-mozo']);
  }
}
