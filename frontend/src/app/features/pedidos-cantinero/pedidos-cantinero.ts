import { Component, ChangeDetectorRef, inject, OnInit, OnDestroy } from '@angular/core';
import { CommonModule } from '@angular/common';
import { Router } from '@angular/router';
import { getFirestore, collection, query, where, onSnapshot, doc, getDocs, runTransaction } from 'firebase/firestore';
import { calcularEstadoGlobal } from '../../core/utils/estado-pedido';
import { SpinnerService } from '../../core/spinner/spinner.service';
import { enviarPush, registrarNotificacion, tokensDeEmpleados } from '../../core/utils/push';
import { numeroDeMesa, textoEstado } from '../../core/utils/textos';
import { formatearFecha, milisegundos } from '../../core/utils/fechas';
import { vibrarError } from '../../core/utils/vibracion';
import { DeslizarDirective } from '../../core/deslizar/deslizar';
import { EstadoVacioComponent } from '../../core/estado-vacio/estado-vacio';

@Component({
  selector: 'app-pedidos-cantinero',
  standalone: true,
  imports: [EstadoVacioComponent, CommonModule, DeslizarDirective],
  templateUrl: './pedidos-cantinero.html',
  styleUrls: ['./pedidos-cantinero.css']
})
export class PedidosCantineroComponent implements OnInit, OnDestroy {
  pedidos: any[] = [];
  mesasMap: Map<string, string> = new Map();
  procesandoId: string | null = null; // Bloquea los botones al tocar
  errorGeneral: string | null = null;
  textoEstado = textoEstado;

  // Campo del pedido donde este sector guarda su propio estado
  private readonly CAMPO_ESTADO: 'estadoCocina' | 'estadoBar' = 'estadoBar';
  private readonly CAMPO_OTRO_SECTOR: 'estadoCocina' | 'estadoBar' = 'estadoCocina';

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

    // Solo los pedidos que ESTE sector todavía no terminó
    const q = query(
      collection(this.db, 'pedidos'),
      where(this.CAMPO_ESTADO, 'in', ['pendiente', 'en preparacion'])
    );

    this.unsubscribe = onSnapshot(q, (snapshot) => {
      this.pedidos = snapshot.docs
        .map(d => {
          const data: any = d.data();
          return {
            id: d.id,
            ...data,
            items: (data.items || []).filter((item: any) => this.esDeMiSector(item)),
            estadoSector: data[this.CAMPO_ESTADO],
            numeroMesa: numeroDeMesa(data.mesa, this.mesasMap, data.numeroMesa),
            fechaFormateada: formatearFecha(data.fecha)
          };
        })
        .filter(p => p.items.length > 0)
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
    return this.pedidos.slice(inicio, fin);
  }

  get totalPaginas(): number {
    return Math.ceil(this.pedidos.length / this.pedidosPorPagina);
  }

  cambiarPagina(direccion: number) {
    const nuevaPagina = this.paginaActual + direccion;
    if (nuevaPagina >= 1 && nuevaPagina <= this.totalPaginas) {
      this.paginaActual = nuevaPagina;
    }
  }

  // Bebidas: todo lo que es del bar
  private esDeMiSector(item: any): boolean {
    const p = item?.producto ?? {};
    const valores = [p.sector, p.categoria, p.tipo]
      .filter(v => v != null)
      .map(v => String(v).toLowerCase());
    return valores.some(v => ['bar', 'bebida', 'bebidas', 'trago', 'tragos'].includes(v));
  }

  // Se avisa a los mozos recién cuando el pedido COMPLETO está listo
  async notificarMozoPedidoListo(numeroMesa: string) {
    try {
      const mensaje = `El pedido completo de la mesa ${numeroMesa} está listo para entregar.`;
      await registrarNotificacion({
        titulo: '¡Pedido listo!',
        mensaje,
        ruta: '/pedidos-mozo',
        destino: 'mozo'
      });
      await enviarPush(await tokensDeEmpleados(['mozo']), '¡Pedido listo!', mensaje, '/pedidos-mozo');
    } catch (error) {
      console.error('Error notificando a los mozos:', error);
    }
  }

  async notificarRepartidor() {
    try {
      const mensaje = 'Hay un pedido a domicilio listo para retirar.';
      await registrarNotificacion({ titulo: 'Pedido para entregar', mensaje, ruta: '/repartidor-pedidos', destino: 'repartidor' });
      await enviarPush(await tokensDeEmpleados(['repartidor']), 'Pedido para entregar', mensaje, '/repartidor-pedidos');
    } catch (error) {
      console.error('Error notificando al repartidor:', error);
    }
  }

  async cambiarEstado(pedidoId: string, nuevoEstado: string, numeroMesa: string) {
    this.procesandoId = pedidoId;
    this.errorGeneral = null;
    this.cdr.detectChanges();
    const fin = this.spinner.mostrar();

    try {
      const pedidoDocRef = doc(this.db, 'pedidos/' + pedidoId);

      // Transacción: la cocina y la barra pueden terminar casi a la vez
      const resultado = await runTransaction(this.db, async (tx) => {
        const snap = await tx.get(pedidoDocRef);
        if (!snap.exists()) return null;
        const estadoOtro = snap.data()[this.CAMPO_OTRO_SECTOR]; // undefined si el otro sector no participa
        const estadoCocina = this.CAMPO_ESTADO === 'estadoCocina' ? nuevoEstado : estadoOtro;
        const estadoBar = this.CAMPO_ESTADO === 'estadoBar' ? nuevoEstado : estadoOtro;
        tx.update(pedidoDocRef, {
          [this.CAMPO_ESTADO]: nuevoEstado,
          estado: calcularEstadoGlobal(estadoCocina, estadoBar)
        });
        return { otroListo: !estadoOtro || estadoOtro === 'listo', tipo: snap.data()['tipo'] };
      });

      if (resultado && nuevoEstado === 'listo' && resultado.otroListo) {
        if (resultado.tipo === 'delivery') {
          await this.notificarRepartidor();   // Punto 29: el pedido a domicilio va al repartidor
        } else {
          await this.notificarMozoPedidoListo(numeroMesa);
        }
      }
    } catch (error) {
      console.error('Error al actualizar estado:', error);
      this.mostrarError('No se pudo actualizar el pedido. Intentá de nuevo.');
    } finally {
      fin();
      this.procesandoId = null;
      this.cdr.detectChanges();
    }
  }

  volverAlMenu() {
    this.router.navigate(['/menu-cantinero']);
  }
}
