import { Component, OnInit, OnDestroy, ChangeDetectorRef, inject } from '@angular/core';
import { CommonModule, Location } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { getFirestore, collection, query, where, onSnapshot, getDocs, doc, runTransaction, Unsubscribe } from 'firebase/firestore';
import { SpinnerService } from '../../../core/spinner/spinner.service';
import { ConfirmacionService } from '../../../core/confirmacion/confirmacion.service';
import { CorreoService, escaparHtml } from '../../../core/services/correo.service';
import { TonoCorreo, cajaDatos, cajaMotivo } from '../../../core/utils/correo-plantilla';
import { vibrarError } from '../../../core/utils/vibracion';
import { enviarPush, tokensDeCliente } from '../../../core/utils/push';
import { Reserva, mesaConConflicto, reservasConfirmadasVigentes, textoEstadoReserva, textoFechaHora } from '../../../core/utils/reservas';

// Punto 25: el dueño o el supervisor confirman o rechazan las reservas
import { PaginadorComponent, paginar, totalPaginas } from '../../../core/paginador/paginador';
import { EstadoVacioComponent } from '../../../core/estado-vacio/estado-vacio';
@Component({
  selector: 'app-gestion-reservas',
  standalone: true,
  imports: [EstadoVacioComponent, CommonModule, FormsModule, PaginadorComponent],
  templateUrl: './gestion-reservas.html',
  styleUrls: ['../../../core/estilos/pantalla-base.css', './gestion-reservas.css']
})
export class GestionReservasComponent implements OnInit, OnDestroy {
  private cdr = inject(ChangeDetectorRef);
  private location = inject(Location);
  private spinner = inject(SpinnerService);
  private confirmacion = inject(ConfirmacionService);
  private correo = inject(CorreoService);
  private db = getFirestore();
  private unsub: Unsubscribe | null = null;

  pendientes: Reserva[] = [];
  confirmadas: Reserva[] = [];
  mesas: any[] = [];
  errorGeneral: string | null = null;
  mensajeExito: string | null = null;

  // Tarjeta abierta para confirmar (elegir mesa) o rechazar (escribir el motivo)
  abiertaId: string | null = null;
  accion: 'confirmar' | 'rechazar' | null = null;
  mesaElegida = '';
  motivo = '';
  procesando = false;
  pestania: 'pendientes' | 'confirmadas' = 'pendientes';
  pagina = 1;
  readonly POR_PAGINA = 2;
  paginar = paginar;
  totalPaginas = totalPaginas;

  // Mientras se confirma o rechaza una reserva, se muestra solo esa (con el formulario abierto)
  get pendientesVisibles(): Reserva[] {
    if (this.abiertaId) return this.pendientes.filter(r => r.id === this.abiertaId);
    return paginar(this.pendientes, this.pagina, this.POR_PAGINA);
  }

  textoFecha = textoFechaHora;
  textoEstado = textoEstadoReserva;

  async ngOnInit() {
    const fin = this.spinner.mostrar();
    try {
      const mesasSnap = await getDocs(collection(this.db, 'mesas'));
      this.mesas = mesasSnap.docs
        .map(d => ({ id: d.id, ...(d.data() as any) }))
        .sort((a, b) => Number(a.numero) - Number(b.numero));
    } catch (e) {
      console.error(e);
    }

    this.unsub = onSnapshot(
      query(collection(this.db, 'reservas'), where('estado', 'in', ['pendiente', 'confirmada'])),
      snap => {
        const todas = snap.docs.map(d => ({ id: d.id, ...(d.data() as any) } as Reserva));
        const ahora = Date.now();
        this.pendientes = todas.filter(r => r.estado === 'pendiente').sort((a, b) => a.fechaHora - b.fechaHora);
        this.confirmadas = todas.filter(r => r.estado === 'confirmada' && r.fechaHora > ahora - 45 * 60000).sort((a, b) => a.fechaHora - b.fechaHora);
        fin();
        this.cdr.detectChanges();
      },
      err => {
        console.error(err);
        fin();
        this.error('No se pudieron cargar las reservas. Revisá tu conexión.');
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

  // Mesas que sirven para la reserva: con lugar suficiente y sin otra reserva cerca de ese horario.
  // Primero las del tipo pedido.
  mesasPara(r: Reserva): any[] {
    return this.mesas
      .filter(m => Number(m.capacidad) >= r.personas && !mesaConConflicto(m.id, r.fechaHora, this.confirmadas))
      .sort((a, b) => Number(b.tipo === r.tipoMesa) - Number(a.tipo === r.tipoMesa) || Number(a.capacidad) - Number(b.capacidad));
  }

  abrir(r: Reserva, accion: 'confirmar' | 'rechazar') {
    this.abiertaId = r.id;
    this.accion = accion;
    this.motivo = '';
    this.mesaElegida = accion === 'confirmar' ? (this.mesasPara(r)[0]?.id ?? '') : '';
    this.errorGeneral = null;
    this.mensajeExito = null;
  }

  cerrar() {
    this.abiertaId = null;
    this.accion = null;
    const total = totalPaginas(this.pendientes, this.POR_PAGINA);
    if (this.pagina > total) this.pagina = total;
  }

  async confirmar(r: Reserva) {
    const mesa = this.mesas.find(m => m.id === this.mesaElegida);
    if (!mesa) {
      this.error('Elegí una mesa para la reserva.');
      return;
    }
    if (!(await this.confirmacion.preguntar(`¿Confirmás la reserva de ${r.clienteNombre} en la mesa ${mesa.numero}?`))) return;

    this.procesando = true;
    const fin = this.spinner.mostrar();
    try {
      // Se vuelve a controlar contra las reservas confirmadas actuales (por si otro la tomó)
      const vigentes = await reservasConfirmadasVigentes();
      if (mesaConConflicto(mesa.id, r.fechaHora, vigentes)) {
        throw new Error('conflicto');
      }

      await runTransaction(this.db, async tx => {
        const ref = doc(this.db, 'reservas', r.id);
        const snap = await tx.get(ref);
        if (!snap.exists() || snap.data()['estado'] !== 'pendiente') throw new Error('ya-procesada');
        tx.update(ref, { estado: 'confirmada', mesaId: mesa.id, mesaNumero: String(mesa.numero) });
      });

      const fecha = textoFechaHora(r.fechaHora);
      await this.avisarCliente(r,
        'Reserva confirmada',
        `Tu reserva para el ${fecha} fue confirmada. Mesa ${mesa.numero}.`,
        `<p>¡Buenas noticias! Tu reserva en Bodesur fue <strong style="color:#2E7D32">aprobada</strong>. Ya tenemos todo listo para recibirte.</p>
         ${cajaDatos([
           ['Día y horario', fecha],
           ['Personas', r.personas],
           ['Mesa asignada', String(mesa.numero)]
         ])}
         <p>Al llegar, escaneá directamente el código QR de tu mesa (desde 30 minutos antes). Te esperamos hasta 45 minutos después del horario; pasado ese tiempo la mesa se libera.</p>`,
        'exito');

      this.mensajeExito = `Reserva confirmada en la mesa ${mesa.numero}. Se le avisó al cliente.`;
      this.cerrar();
    } catch (e: any) {
      console.error(e);
      this.error(e?.message === 'conflicto'
        ? 'Esa mesa ya tiene otra reserva cerca de ese horario. Elegí otra.'
        : e?.message === 'ya-procesada' ? 'La reserva ya fue procesada.' : 'No se pudo confirmar la reserva.');
    } finally {
      fin();
      this.procesando = false;
      this.cdr.detectChanges();
    }
  }

  async rechazar(r: Reserva) {
    const motivo = this.motivo.trim();
    if (motivo.length < 5 || motivo.length > 200) {
      this.error('Escribí el motivo del rechazo (entre 5 y 200 caracteres).');
      return;
    }
    if (!(await this.confirmacion.preguntar(`¿Rechazás la reserva de ${r.clienteNombre}?`))) return;

    this.procesando = true;
    const fin = this.spinner.mostrar();
    try {
      await runTransaction(this.db, async tx => {
        const ref = doc(this.db, 'reservas', r.id);
        const snap = await tx.get(ref);
        if (!snap.exists() || snap.data()['estado'] !== 'pendiente') throw new Error('ya-procesada');
        tx.update(ref, { estado: 'rechazada', motivoRechazo: motivo });
      });

      const fecha = textoFechaHora(r.fechaHora);
      await this.avisarCliente(r,
        'Reserva rechazada',
        `Tu reserva para el ${fecha} no pudo ser confirmada. Motivo: ${motivo}`,
        `<p>Lamentamos informarte que tu reserva para el <strong>${escaparHtml(fecha)}</strong> no pudo ser confirmada.</p>
         ${cajaMotivo(motivo)}
         <p>Podés hacer una nueva reserva para otro día u horario desde la aplicación. ¡Nos encantará recibirte!</p>`,
        'rechazo');

      this.mensajeExito = 'Reserva rechazada. Se le avisó al cliente con el motivo.';
      this.cerrar();
    } catch (e: any) {
      console.error(e);
      this.error(e?.message === 'ya-procesada' ? 'La reserva ya fue procesada.' : 'No se pudo rechazar la reserva.');
    } finally {
      fin();
      this.procesando = false;
      this.cdr.detectChanges();
    }
  }

  // Correo y notificación al cliente (si falla el aviso, la reserva igual queda procesada)
  private async avisarCliente(r: Reserva, titulo: string, textoPush: string, cuerpoCorreo: string, tono: TonoCorreo) {
    try {
      await this.correo.enviar(r.clienteEmail, r.clienteNombre, titulo, cuerpoCorreo, tono, undefined,
        tono === 'exito' ? 'invitacion' : 'aviso');
    } catch (e) {
      console.error('Error enviando el correo', e);
      this.error('La reserva se procesó, pero no se pudo enviar el correo.');
    }
    try {
      await enviarPush(await tokensDeCliente(r.clienteId), titulo, textoPush, '/reservar');
    } catch (e) {
      console.error('Error enviando la notificación', e);
    }
  }

  volver() {
    this.location.back();
  }
}
