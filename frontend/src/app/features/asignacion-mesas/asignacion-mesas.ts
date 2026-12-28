import { vibrarError } from '../../core/utils/vibracion';
import { Component, OnInit, OnDestroy, NgZone, ChangeDetectorRef, inject } from '@angular/core';
import { CommonModule } from '@angular/common'; 
import { Haptics, ImpactStyle } from '@capacitor/haptics';
import { MesaService } from '../../core/services/mesa.service';
import { Router } from '@angular/router';
import { BarcodeScanner } from '@capacitor-mlkit/barcode-scanning';
import { Firestore, doc, updateDoc, collection, query, where, getDocs, deleteDoc } from '@angular/fire/firestore';
import { SpinnerComponent } from '../../core/spinner/spinner';
import { enviarPush, tokensDeCliente } from '../../core/utils/push';

import { ConfirmacionService } from '../../core/confirmacion/confirmacion.service';
import { Reserva, mesaReservadaAhora, reservasConfirmadasVigentes } from '../../core/utils/reservas';
import { PaginadorComponent, paginar, totalPaginas } from '../../core/paginador/paginador';
import { DeslizarDirective } from '../../core/deslizar/deslizar';
import { EstadoVacioComponent } from '../../core/estado-vacio/estado-vacio';
@Component({
  selector: 'app-asignacion-mesas',
  standalone: true,
  imports: [EstadoVacioComponent, CommonModule, SpinnerComponent, PaginadorComponent, DeslizarDirective],
  templateUrl: './asignacion-mesas.html',
  styleUrls: ['./asignacion-mesas.css']
})
export class AsignacionMesasComponente implements OnInit, OnDestroy {
  private confirmacion = inject(ConfirmacionService);

  clientesPendientes: any[] = [];
  // Mesas vacías que llegan de Firestore (sin filtrar)
  private mesasVacias: any[] = [];
  // Reservas confirmadas vigentes: sus mesas no se pueden asignar (punto 26)
  private reservasVigentes: Reserva[] = [];
  private intervaloReservas: any;
  paginaMesas = 1;
  readonly MESAS_POR_PAGINA = 3;
  get totalPaginasMesas(): number {
    return totalPaginas(this.mesasLibres, this.MESAS_POR_PAGINA);
  }

  get mesasVisibles(): any[] {
    const total = totalPaginas(this.mesasLibres, this.MESAS_POR_PAGINA);
    if (this.paginaMesas > total) this.paginaMesas = total;
    return paginar(this.mesasLibres, this.paginaMesas, this.MESAS_POR_PAGINA);
  }

  // Mesas que el metre puede asignar: vacías y sin una reserva en curso
  get mesasLibres(): any[] {
    return this.mesasVacias.filter(m => !mesaReservadaAhora(m.id, this.reservasVigentes));
  }

  // Cuántas mesas vacías están apartadas por una reserva
  get mesasReservadas(): number {
    return this.mesasVacias.length - this.mesasLibres.length;
  }
  clienteSeleccionado: any = null;
  mesaSeleccionada: any = null;
  asignando: boolean = false;
  mensajeError: string | null = null; 

  // --- CONFIGURACIÓN PAGINACIÓN ---
  paginaActual: number = 1;
  itemsPorPagina: number = 1;

  cargandoClientes: boolean = true;
  cargandoMesas: boolean = true;

  private unsubClientes: (() => void) | null = null;
  private unsubMesas: (() => void) | null = null;

  constructor(
    private mesaService: MesaService,
    private ngZone: NgZone,
    private cdr: ChangeDetectorRef,
    private router: Router,
    private firestore: Firestore
  ) {}

  ngOnInit() {
    this.actualizarReservas();
    this.intervaloReservas = setInterval(() => this.actualizarReservas(), 60000);

    this.unsubClientes = this.mesaService.escucharClientesPendientes(
      (clientes) => this.ngZone.run(() => {
        this.clientesPendientes = clientes;
        this.cargandoClientes = false;
        
        if (this.paginaActual > this.totalPaginas && this.totalPaginas > 0) {
          this.paginaActual = this.totalPaginas;
        }
        this.cdr.detectChanges();
      })
    );
    this.unsubMesas = this.mesaService.escucharMesasLibres(
      (mesas) => this.ngZone.run(() => {
        this.mesasVacias = mesas;
        this.cargandoMesas = false;
        this.cdr.detectChanges();
      })
    );
  }

  get clientesPaginados() {
    const inicio = (this.paginaActual - 1) * this.itemsPorPagina;
    const fin = inicio + this.itemsPorPagina;
    return this.clientesPendientes.slice(inicio, fin);
  }

  get totalPaginas() {
    return Math.ceil(this.clientesPendientes.length / this.itemsPorPagina);
  }

  cambiarPagina(direccion: number) {
    const nuevaPagina = this.paginaActual + direccion;
    if (nuevaPagina >= 1 && nuevaPagina <= this.totalPaginas) {
      this.paginaActual = nuevaPagina;
    }
  }

  seleccionarCliente(cliente: any) {
    if (cliente.mesaAsignadaId) {
      this.mensajeError = `Este cliente ya tiene asignada la Mesa ${cliente.mesaAsignadaNumero}.`;
      this.vibrarError();
      return;
    }
    this.clienteSeleccionado = cliente;
    this.mensajeError = null;
  }

  seleccionarMesa(mesa: any) {
    this.mesaSeleccionada = mesa;
    this.mensajeError = null;
  }

  async escanearMesa() {
    if (!this.clienteSeleccionado) {
      this.mensajeError = 'Seleccioná un cliente antes de escanear.';
      await this.vibrarError();
      return;
    }

    try {
      const { camera } = await BarcodeScanner.requestPermissions();
      if (camera !== 'granted') {
        this.mensajeError = 'Se necesitan permisos de cámara.';
        vibrarError();
        return;
      }

      const { barcodes } = await BarcodeScanner.scan();
      if (barcodes.length > 0) {
        // El QR de la mesa dice "MESA-3": nos quedamos con el número
        const codigoLeido = String(barcodes[0].rawValue ?? '').trim();
        const idMesaEscaneada = codigoLeido.replace(/^MESA-/i, '');
        const mesaEncontrada = this.mesasLibres.find(
          m => m.id === codigoLeido || String(m.numero) === idMesaEscaneada
        );
        
        if (mesaEncontrada) {
          this.seleccionarMesa(mesaEncontrada);
        } else {
          this.mensajeError = `La mesa ${idMesaEscaneada} no está libre o no existe.`;
          await this.vibrarError();
        }
      }
    } catch (error: any) {
      this.mensajeError = 'No se pudo escanear el código QR.';
      await this.vibrarError();
    } finally {
      this.cdr.detectChanges();
    }
  }

  // Mesa asignada: le llega al cliente
  async enviarNotificacionMesa(clienteId: string, numeroMesa: number) {
    try {
      await enviarPush(
        await tokensDeCliente(clienteId),
        '¡Mesa asignada!',
        `Se te asignó la mesa número ${numeroMesa}. Podés acercarte y tomar asiento.`,
        '/cliente-en-mesa'
      );
    } catch (error) {
      console.error('Error notificando al cliente:', error);
    }
  }

  async confirmarAsignacion() {
    if (!this.clienteSeleccionado || !this.mesaSeleccionada) return;

    this.asignando = true;
    this.mensajeError = null;
    try {
      // Control final: la mesa no puede estar reservada (punto 26)
      await this.actualizarReservas();
      if (mesaReservadaAhora(this.mesaSeleccionada.id, this.reservasVigentes)) {
        throw new Error(`La mesa ${this.mesaSeleccionada.numero} está reservada. Elegí otra.`);
      }
      await this.mesaService.asignarMesa(this.clienteSeleccionado.id, this.mesaSeleccionada.id);
      
      // NUEVO: Disparamos notificación al cliente
      await this.enviarNotificacionMesa(this.clienteSeleccionado.id, this.mesaSeleccionada.numero);

      this.clienteSeleccionado = null;
      this.mesaSeleccionada = null;
    } catch (error: any) {
      this.mensajeError = error.message ?? 'No se pudo asignar la mesa.';
      await this.vibrarError(); 
    } finally {
      this.asignando = false;
      this.cdr.detectChanges();
    }
  }

  async eliminarDeLista(cliente: any, event: Event) {
    event.stopPropagation(); 
    const nombre = cliente.nombres || cliente.nombre || 'este cliente';
    if (!(await this.confirmacion.preguntar(`¿Querés sacar a ${nombre} de la lista de espera?`))) return;
    try {
      const referenciaCliente = doc(this.firestore, 'clientes', cliente.id);
      // 'sin_asignar' hace que el cliente salga de la sala de espera en su celular
      await updateDoc(referenciaCliente, { estadoMesa: 'sin_asignar' });

      const qNotif = query(
        collection(this.firestore, 'notificaciones'),
        where('clienteId', '==', cliente.id),
        where('destino', '==', 'metre')
      );
      const snap = await getDocs(qNotif);
      snap.forEach(async (documento) => {
        await deleteDoc(doc(this.firestore, 'notificaciones', documento.id));
      });

      if (this.clienteSeleccionado?.id === cliente.id) {
        this.clienteSeleccionado = null;
      }
    } catch (error) {
      this.mensajeError = 'Error al quitar al cliente.';
      await this.vibrarError();
    }
  } 

  private async vibrarError() {
    try {
      await Haptics.impact({ style: ImpactStyle.Heavy });
    } catch {}
  }

  volverAlMenu() {
    this.router.navigate(['/menu-metre']);
  }

  // Cada minuto se actualizan las reservas: así la mesa se libera sola a los 45 minutos
  private async actualizarReservas() {
    try {
      this.reservasVigentes = await reservasConfirmadasVigentes();
      this.cdr.detectChanges();
    } catch (e) {
      console.error('No se pudieron leer las reservas', e);
    }
  }

  ngOnDestroy() {
    this.unsubClientes?.();
    this.unsubMesas?.();
    clearInterval(this.intervaloReservas);
  }
}