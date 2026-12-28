import { Component, ChangeDetectorRef, inject, OnInit, OnDestroy } from '@angular/core';
import { CommonModule } from '@angular/common';
import { Router } from '@angular/router';
import { getFirestore, collection, query, where, onSnapshot, doc, updateDoc, getDocs } from 'firebase/firestore';
import { SpinnerService } from '../../core/spinner/spinner.service';
import { enviarPush, tokensDeCliente } from '../../core/utils/push';
import { numeroDeMesa, textoEstado } from '../../core/utils/textos';
import { formatearFecha, milisegundos } from '../../core/utils/fechas';
import { vibrarError } from '../../core/utils/vibracion';
import { DeslizarDirective } from '../../core/deslizar/deslizar';
import { EstadoVacioComponent } from '../../core/estado-vacio/estado-vacio';

@Component({
  selector: 'app-pedidos-mozo',
  standalone: true,
  imports: [EstadoVacioComponent, CommonModule, DeslizarDirective],
  templateUrl: './pedidos-mozo.html',
  styleUrls: ['./pedidos-mozo.css']
})
export class PedidosMozoComponent implements OnInit, OnDestroy {
  // Todos los pedidos confirmados que todavía no se entregaron (completos o no)
  pedidosPendientes: any[] = [];
  mesasMap: Map<string, string> = new Map();
  errorGeneral: string | null = null;
  entregandoId: string | null = null;
  textoEstado = textoEstado;

  paginaActual: number = 1;
  itemsPorPagina: number = 1; // uno por página: así la pantalla nunca necesita scroll

  private db = getFirestore();
  private cdr = inject(ChangeDetectorRef);
  private router = inject(Router);
  private spinner = inject(SpinnerService);
  private unsubscribe: any;
  private finCarga: (() => void) | null = null;

  async ngOnInit() {
    this.finCarga = this.spinner.mostrar();

    // 1. Cargamos las mesas para mostrar el número
    try {
      const mesasSnap = await getDocs(collection(this.db, 'mesas'));
      mesasSnap.forEach(m => {
        this.mesasMap.set(m.id, String(m.data()['numero']));
      });
    } catch (error) {
      console.error('Error cargando mesas', error);
    }

    // 2. Pedidos que ya están en la cocina o en la barra y que el mozo aún no entregó
    const q = query(
      collection(this.db, 'pedidos'),
      where('estado', 'in', ['pendiente', 'en preparacion', 'listo'])
    );

    this.unsubscribe = onSnapshot(q, (snapshot) => {
      this.pedidosPendientes = snapshot.docs
        .filter(d => d.data()['tipo'] !== 'delivery')   // los pedidos a domicilio los lleva el repartidor
        .map(d => {
          const p: any = d.data();
          const items: any[] = p.items || [];
          const esBar = (item: any) => item?.producto?.sector === 'bar';

          // Cada parte del pedido con su propio estado
          const partes: { nombre: string; estado: string; items: any[] }[] = [];
          const itemsCocina = items.filter(i => !esBar(i));
          const itemsBar = items.filter(i => esBar(i));
          if (itemsCocina.length > 0) partes.push({ nombre: 'Cocina', estado: p.estadoCocina ?? p.estado, items: itemsCocina });
          if (itemsBar.length > 0) partes.push({ nombre: 'Bar', estado: p.estadoBar ?? p.estado, items: itemsBar });

          return {
            id: d.id,
            fecha: p.fecha,
            clienteId: p.clienteId,
            numeroMesa: numeroDeMesa(p.mesa, this.mesasMap, p.numeroMesa),
            fechaFormateada: formatearFecha(p.fecha),
            partes,
            completo: p.estado === 'listo'
          };
        })
        // Primero los que ya se pueden entregar; después, por orden de llegada
        .sort((a, b) => (Number(b.completo) - Number(a.completo)) || (milisegundos(a.fecha) - milisegundos(b.fecha)));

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
    if (this.unsubscribe) {
      this.unsubscribe();
    }
  }

  private mostrarError(mensaje: string) {
    this.errorGeneral = mensaje;
    vibrarError();
    this.cdr.detectChanges();
  }

  get pedidosPaginados() {
    const inicio = (this.paginaActual - 1) * this.itemsPorPagina;
    const fin = inicio + this.itemsPorPagina;
    return this.pedidosPendientes.slice(inicio, fin);
  }

  get totalPaginas() {
    return Math.ceil(this.pedidosPendientes.length / this.itemsPorPagina);
  }

  cambiarPagina(direccion: number) {
    const nuevaPagina = this.paginaActual + direccion;
    if (nuevaPagina >= 1 && nuevaPagina <= this.totalPaginas) {
      this.paginaActual = nuevaPagina;
    }
  }

  // Solo se puede entregar cuando TODAS las partes están listas
  async marcarComoEntregado(pedido: any) {
    if (!pedido.completo || this.entregandoId) return;
    this.entregandoId = pedido.id;
    this.errorGeneral = null;
    this.cdr.detectChanges();

    const fin = this.spinner.mostrar();
    try {
      await updateDoc(doc(this.db, 'pedidos/' + pedido.id), { estado: 'entregado' });
      try {
        await enviarPush(
          await tokensDeCliente(pedido.clienteId),
          'Tu pedido llegó a la mesa',
          'Confirmá la recepción desde la aplicación.',
          '/estado-pedido'
        );
      } catch (e) {
        console.error('Error notificando al cliente:', e);
      }
    } catch (error) {
      console.error('Error al entregar el pedido:', error);
      this.mostrarError('No se pudo marcar el pedido como entregado. Intentá de nuevo.');
    } finally {
      fin();
      this.entregandoId = null;
      this.cdr.detectChanges();
    }
  }

  volverAlMenu() {
    this.router.navigate(['/menu-mozo']);
  }
}
