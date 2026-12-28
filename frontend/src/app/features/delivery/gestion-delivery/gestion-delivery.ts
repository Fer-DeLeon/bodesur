import { Component, OnInit, OnDestroy, ChangeDetectorRef, inject } from '@angular/core';
import { CommonModule, Location } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { getFirestore, collection, query, where, onSnapshot, doc, runTransaction, Unsubscribe } from 'firebase/firestore';
import { SpinnerService } from '../../../core/spinner/spinner.service';
import { ConfirmacionService } from '../../../core/confirmacion/confirmacion.service';
import { CorreoService, escaparHtml } from '../../../core/services/correo.service';
import { cajaDatos, cajaMotivo } from '../../../core/utils/correo-plantilla';
import { vibrarError } from '../../../core/utils/vibracion';
import { enviarPush, tokensDeCliente, tokensDeEmpleados } from '../../../core/utils/push';
import { formatearFecha, milisegundos } from '../../../core/utils/fechas';
import { RESTAURANTE, calcularRuta } from '../../../core/utils/delivery';

// Punto 28: el dueño o el supervisor confirman o rechazan los pedidos a domicilio
import { PaginadorComponent, paginar, totalPaginas } from '../../../core/paginador/paginador';
import { EstadoVacioComponent } from '../../../core/estado-vacio/estado-vacio';
@Component({
  selector: 'app-gestion-delivery',
  standalone: true,
  imports: [EstadoVacioComponent, CommonModule, FormsModule, PaginadorComponent],
  templateUrl: './gestion-delivery.html',
  styleUrls: ['../../../core/estilos/pantalla-base.css']
})
export class GestionDeliveryComponent implements OnInit, OnDestroy {
  private cdr = inject(ChangeDetectorRef);
  private location = inject(Location);
  private spinner = inject(SpinnerService);
  private confirmacion = inject(ConfirmacionService);
  private correo = inject(CorreoService);
  private db = getFirestore();
  private unsub: Unsubscribe | null = null;

  pedidos: any[] = [];
  errorGeneral: string | null = null;
  mensajeExito: string | null = null;
  rechazandoId: string | null = null;
  motivo = '';
  procesando = false;
  pagina = 1;
  readonly POR_PAGINA = 1; // uno por página: así la pantalla nunca necesita scroll
  paginar = paginar;
  totalPaginas = totalPaginas;
  formatearFecha = formatearFecha;

  ngOnInit() {
    const fin = this.spinner.mostrar();
    this.unsub = onSnapshot(
      query(collection(this.db, 'pedidos'), where('estado', '==', 'delivery_pendiente')),
      snap => {
        this.pedidos = snap.docs
          .map(d => ({ id: d.id, ...(d.data() as any) }))
          .filter(p => p.tipo === 'delivery')
          .sort((a, b) => milisegundos(a.fecha) - milisegundos(b.fecha));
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

  private tiempoElaboracion(p: any): number {
    return Math.max(0, ...(p.items || []).map((i: any) => Number(i.producto?.tiempoElaboracion) || 0));
  }

  abrirRechazo(p: any) {
    this.rechazandoId = p.id;
    this.motivo = '';
    this.errorGeneral = null;
    this.mensajeExito = null;
  }

  async confirmar(p: any) {
    if (!(await this.confirmacion.preguntar(`¿Confirmás el pedido a domicilio de ${p.clienteNombre}?`))) return;
    this.procesando = true;
    this.errorGeneral = null;
    const fin = this.spinner.mostrar();
    try {
      // Tiempo de espera = preparación + viaje hasta la dirección
      const ruta = await calcularRuta(RESTAURANTE, { lat: p.lat, lng: p.lng });
      const elaboracion = this.tiempoElaboracion(p);
      const total = elaboracion + ruta.minutos;

      const items: any[] = p.items || [];
      const hayCocina = items.some(i => i.producto?.sector !== 'bar');
      const hayBar = items.some(i => i.producto?.sector === 'bar');

      await runTransaction(this.db, async tx => {
        const ref = doc(this.db, 'pedidos', p.id);
        const snap = await tx.get(ref);
        if (!snap.exists() || snap.data()['estado'] !== 'delivery_pendiente') throw new Error('ya-procesado');
        const cambios: any = {
          estado: 'pendiente',
          minutosElaboracion: elaboracion,
          minutosViaje: ruta.minutos,
          kmViaje: ruta.km,
          tiempoEstimadoTotal: total,
          confirmadoEn: Date.now()
        };
        if (hayCocina || !hayBar) cambios.estadoCocina = 'pendiente';
        if (hayBar) cambios.estadoBar = 'pendiente';
        tx.update(ref, cambios);
      });

      // Aviso al cliente con el tiempo de espera
      try {
        await enviarPush(await tokensDeCliente(p.clienteId), 'Pedido confirmado',
          `Tu pedido ya se está preparando. Llega en aproximadamente ${total} minutos.`, '/mi-delivery');
      } catch (e) { console.error(e); }

      // Pasos 14 y 16: a la cocina y a la barra
      try {
        if (hayCocina) await enviarPush(await tokensDeEmpleados(['cocinero']), 'Nuevo pedido', 'Hay un pedido a domicilio para preparar.', '/pedidos-cocina');
        if (hayBar) await enviarPush(await tokensDeEmpleados(['cantinero']), 'Nuevo pedido', 'Hay bebidas de un pedido a domicilio.', '/pedidos-cantinero');
      } catch (e) { console.error(e); }

      this.mensajeExito = `Pedido confirmado. Tiempo estimado: ${total} minutos (${elaboracion} de preparación y ${ruta.minutos} de viaje).`;
    } catch (e: any) {
      console.error(e);
      this.error(e?.message === 'ya-procesado' ? 'El pedido ya fue procesado.' : 'No se pudo confirmar el pedido.');
    } finally {
      fin();
      this.procesando = false;
      this.cdr.detectChanges();
    }
  }

  async rechazar(p: any) {
    const motivo = this.motivo.trim();
    if (motivo.length < 5 || motivo.length > 200) {
      this.error('Escribí el motivo del rechazo (entre 5 y 200 caracteres).');
      return;
    }
    if (!(await this.confirmacion.preguntar(`¿Rechazás el pedido de ${p.clienteNombre}?`))) return;

    this.procesando = true;
    const fin = this.spinner.mostrar();
    try {
      await runTransaction(this.db, async tx => {
        const ref = doc(this.db, 'pedidos', p.id);
        const snap = await tx.get(ref);
        if (!snap.exists() || snap.data()['estado'] !== 'delivery_pendiente') throw new Error('ya-procesado');
        tx.update(ref, { estado: 'delivery_rechazado', motivoRechazo: motivo });
      });

      try {
        await enviarPush(await tokensDeCliente(p.clienteId), 'Pedido rechazado', `No pudimos tomar tu pedido. Motivo: ${motivo}`, '/mi-delivery');
      } catch (e) { console.error(e); }

      try {
        const productos: [string, string][] = (p.items || []).map((i: any) => [i.producto?.nombre ?? '', `x ${i.cantidad}`]);
        await this.correo.enviar(p.clienteEmail, p.clienteNombre, 'Pedido a domicilio rechazado',
          `<p>Lamentamos informarte que no pudimos tomar tu pedido a domicilio a <strong>${escaparHtml(p.direccion)}</strong>.</p>
           ${cajaMotivo(motivo)}
           <p style="margin-bottom:0">Tu pedido era:</p>
           ${cajaDatos(productos)}
           <p>No se realizó ningún cobro. Podés volver a pedir desde la aplicación.</p>`,
          'rechazo', '¡Esperamos tu próximo pedido!', 'delivery');
      } catch (e) {
        console.error(e);
        this.error('El pedido se rechazó, pero no se pudo enviar el correo.');
      }

      if (!this.errorGeneral) this.mensajeExito = 'Pedido rechazado. Se le avisó al cliente con el motivo.';
      this.rechazandoId = null;
    } catch (e: any) {
      console.error(e);
      this.error(e?.message === 'ya-procesado' ? 'El pedido ya fue procesado.' : 'No se pudo rechazar el pedido.');
    } finally {
      fin();
      this.procesando = false;
      this.cdr.detectChanges();
    }
  }

  volver() {
    this.location.back();
  }
}
