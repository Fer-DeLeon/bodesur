import { Component, OnInit, OnDestroy, ChangeDetectorRef, inject } from '@angular/core';
import { CommonModule } from '@angular/common';
import { Router } from '@angular/router';
import { getFirestore, collection, query, where, onSnapshot, doc, getDoc, runTransaction, Unsubscribe } from 'firebase/firestore';
import { Chat } from '../../chat/chat';
import { SpinnerService } from '../../../core/spinner/spinner.service';
import { ConfirmacionService } from '../../../core/confirmacion/confirmacion.service';
import { vibrarError } from '../../../core/utils/vibracion';
import { enviarPush, tokensDeCliente } from '../../../core/utils/push';
import { formatearFecha, milisegundos } from '../../../core/utils/fechas';
import { textoEstadoDelivery } from '../../../core/utils/delivery';

// Punto 29 y 30: listado del repartidor (con fecha, hora y dirección en lugar del número de mesa)
import { PaginadorComponent, paginar, totalPaginas } from '../../../core/paginador/paginador';
import { EstadoVacioComponent } from '../../../core/estado-vacio/estado-vacio';
@Component({
  selector: 'app-repartidor-pedidos',
  standalone: true,
  imports: [EstadoVacioComponent, CommonModule, Chat, PaginadorComponent],
  templateUrl: './repartidor-pedidos.html',
  styleUrls: ['../../../core/estilos/pantalla-base.css']
})
export class RepartidorPedidosComponent implements OnInit, OnDestroy {
  private router = inject(Router);
  private cdr = inject(ChangeDetectorRef);
  private spinner = inject(SpinnerService);
  private confirmacion = inject(ConfirmacionService);
  private db = getFirestore();
  private unsub: Unsubscribe | null = null;

  repartidorId = '';
  nombreRepartidor = 'Repartidor';
  pedidos: any[] = [];
  errorGeneral: string | null = null;
  mensajeExito: string | null = null;
  procesandoId: string | null = null;
  chatPedido: any = null;
  pagina = 1;
  readonly POR_PAGINA = 1; // uno por página: así la pantalla nunca necesita scroll
  paginar = paginar;
  totalPaginas = totalPaginas;

  textoEstado = textoEstadoDelivery;
  formatearFecha = formatearFecha;

  async ngOnInit() {
    this.repartidorId = localStorage.getItem('usuarioActivoId') || '';
    const fin = this.spinner.mostrar();
    try {
      const snap = await getDoc(doc(this.db, 'empleados', this.repartidorId));
      const d: any = snap.data() ?? {};
      this.nombreRepartidor = `${d.nombres ?? ''} ${d.apellidos ?? ''}`.trim() || 'Repartidor';
    } catch (e) {
      console.error(e);
    }

    this.unsub = onSnapshot(
      query(collection(this.db, 'pedidos'), where('estado', 'in', ['listo', 'en_camino', 'entregado', 'recibido', 'cuenta_pedida', 'pagando'])),
      snap => {
        const orden: Record<string, number> = { listo: 0, en_camino: 1, pagando: 2, cuenta_pedida: 3, entregado: 4, recibido: 5 };
        this.pedidos = snap.docs
          .map(x => ({ id: x.id, ...(x.data() as any) }))
          .filter(p => p.tipo === 'delivery')
          .sort((a, b) => (orden[a.estado] - orden[b.estado]) || (milisegundos(a.fecha) - milisegundos(b.fecha)));
        this.pagina = Math.min(this.pagina, totalPaginas(this.pedidos, this.POR_PAGINA));
        fin();
        this.cdr.detectChanges();
      },
      err => {
        console.error(err);
        fin();
        this.error('No se pudieron cargar los pedidos. Revisá tu conexión.');
      }
    );
  }

  ngOnDestroy() {
    this.unsub?.();
  }

  private error(mensaje: string) {
    this.mensajeExito = null;
    this.errorGeneral = mensaje;
    vibrarError();
    this.cdr.detectChanges();
  }

  private async pasarA(p: any, desde: string, hacia: string, extra: any = {}) {
    await runTransaction(this.db, async tx => {
      const ref = doc(this.db, 'pedidos', p.id);
      const snap = await tx.get(ref);
      if (!snap.exists() || snap.data()['estado'] !== desde) throw new Error('cambio');
      tx.update(ref, { estado: hacia, ...extra });
    });
  }

  // Punto 29: el repartidor confirma que recibió el pedido del local y sale
  async retirar(p: any) {
    if (!(await this.confirmacion.preguntar(`¿Retirás el pedido para ${p.direccion}?`))) return;
    this.procesandoId = p.id;
    this.errorGeneral = null;
    const fin = this.spinner.mostrar();
    try {
      await this.pasarA(p, 'listo', 'en_camino', {
        repartidorId: this.repartidorId,
        repartidorNombre: this.nombreRepartidor,
        salidaEn: Date.now()
      });
      try {
        await enviarPush(await tokensDeCliente(p.clienteId), 'Tu pedido está en camino',
          `${this.nombreRepartidor} ya salió con tu pedido. Podés escribirle desde la aplicación.`, '/mi-delivery');
      } catch (e) { console.error(e); }
      this.mensajeExito = 'Pedido retirado. Ya podés ver la ruta y hablar con el cliente.';
    } catch (e: any) {
      console.error(e);
      this.error(e?.message === 'cambio' ? 'Otro repartidor ya tomó este pedido.' : 'No se pudo confirmar el retiro.');
    } finally {
      fin();
      this.procesandoId = null;
      this.cdr.detectChanges();
    }
  }

  // Punto 30: el repartidor entrega el pedido
  async entregar(p: any) {
    if (!(await this.confirmacion.preguntar('¿Entregaste el pedido al cliente?'))) return;
    this.procesandoId = p.id;
    this.errorGeneral = null;
    const fin = this.spinner.mostrar();
    try {
      await this.pasarA(p, 'en_camino', 'entregado', { entregadoEn: Date.now() });
      try {
        await enviarPush(await tokensDeCliente(p.clienteId), 'Pedido entregado',
          'Confirmá en la aplicación que recibiste tu pedido.', '/mi-delivery');
      } catch (e) { console.error(e); }
      this.mensajeExito = 'Pedido marcado como entregado.';
    } catch (e: any) {
      console.error(e);
      this.error('No se pudo marcar como entregado.');
    } finally {
      fin();
      this.procesandoId = null;
      this.cdr.detectChanges();
    }
  }

  esMio(p: any): boolean {
    return !p.repartidorId || p.repartidorId === this.repartidorId;
  }

  verMapa(p: any) {
    this.router.navigate(['/repartidor-mapa'], { queryParams: { id: p.id } });
  }

  cobrar() {
    this.router.navigateByUrl('/pagos?modo=delivery');
  }

  volver() {
    this.router.navigate(['/menu-repartidor']);
  }
}
